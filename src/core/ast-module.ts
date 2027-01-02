import type { TSESLint, TSESTree } from '@typescript-eslint/utils'
import type { AST } from 'eslint'
import { SourceCode } from 'eslint'
import { getTsconfigWithContext } from 'eslint-import-context'

import type {
  ChildContext,
  ExportDefaultSpecifier,
  ExportNamespaceSpecifier,
  ParseError,
} from '../types.js'
import { countModuleSurface } from '../utils/barrel-file.js'
import type { ModuleSurface } from '../utils/barrel-file.js'
import { getValue } from '../utils/get-value.js'
import { getImportTypeUsage } from '../utils/import-type-usage.js'
import { lazy } from '../utils/lazy-value.js'
import { parse } from '../utils/parse.js'
import { recursivePatternCapture } from '../utils/recursive-pattern-capture.js'
import { relative } from '../utils/resolve.js'
import { isUnambiguousModule } from '../utils/unambiguous.js'
import { visit } from '../utils/visit.js'

import type { DocCommentBlock } from './module-doc.js'
import { captureDoc, parseComment } from './module-doc.js'
import type { ExportMeta, ModuleImportDeclaration } from './module-info.js'
import type { DefaultExportSourceName } from './module-lexer.js'

/**
 * @file The AST-based module analysis — the fallback for what the lexers can't
 *   parse (TS/TSX/Flow, custom parsers, rejected files). The file is parsed
 *   with the configured ESLint parser and its AST walked once by
 *   {@link analyzeAstModule}, which dispatches each top-level statement to a
 *   named handler below. The output is plain {@link AstModuleFacts} — the same
 *   shape the lexer route produces — plus lazy doc-comment closures, the one
 *   thing only this route can provide.
 */

export type { DefaultExportSourceName } from './module-lexer.js'

/** One name exported by the module's own code. */
export interface AstOwnExport {
  /**
   * Resolved path of the module this export refers to, when the export is a
   * namespace object (`export * as ns from`, or a re-exported namespace
   * import). `null` when the target specifier does not resolve; absent when the
   * export is not a namespace object.
   */
  namespaceTargetPath?: string | null
  /** Lazily parse the doc comment block attached to the declaration. */
  getDoc?: () => DocCommentBlock | undefined
  /**
   * The name is only inferred from TS `export =` namespace analysis, not
   * written in an explicit export statement.
   */
  inferred?: boolean
  /** See `ExportMeta#kind`. */
  kind?: ExportMeta['kind']
  /** See `ExportMeta#typeOnly`. */
  typeOnly?: true
  /**
   * See `ExportMeta#alias` — by specifier: only resolved when followed.
   * `typeOnly` for `import type { a }`, `import { type a }`.
   */
  alias?: { local: string; specifier: string; typeOnly?: true }
  /** See `ExportMeta#localName`. */
  localName?: string
  /** See `ExportMeta#isExpression`. */
  isExpression?: true
}

/** A link to what the module at `targetPath` exports as `local`. */
export interface AstReexport {
  local: string
  targetPath: string | null
  typeOnly?: true
}

export interface AstModuleFacts {
  format: 'ambiguous' | 'Module'
  /** The parse error the analysis died on, if any. */
  parseError?: ParseError
  /**
   * Whether the parse produced reliable results (the parser exposed visitor
   * keys) — unreliable results must not be cached.
   */
  cacheable: boolean
  ownExports: Map<string, AstOwnExport>
  reexports: Map<string, AstReexport>
  /** `export * from '...'` targets by resolved path, `null` when unresolved. */
  starExports: Array<{ targetPath: string | null; typeOnly?: true }>
  /**
   * `export =` names a variable or a class merged with a namespace: the type of
   * the variable and the static members of the class are not followed.
   */
  hasUnknownMembers?: true
  /**
   * Runtime export entries the lexer reported (own exports, `export * as ns`,
   * named re-exports, `export * from`), counted **before** the name maps dedup
   * them. Set only for a lexer-analyzed module; the AST route carries an exact
   * {@link surface}.
   *
   * An **upper bound** on that surface's `exports`: at or below the threshold
   * the module cannot be a barrel, so `rules/avoid-importing-barrel-files.ts`
   * never produces its surface — one parse saved per small plain-JS dependency.
   * It stays an upper bound because the lexer route bails on whatever
   * es-module-lexer cannot read (`LEXABLE_EXPORT_HEAD_PATTERN`) and because
   * `countModuleSurface` counts a declarator by the names its pattern binds
   * (`countBindings`). The one undercount left, `export default { … }`
   * properties, is why the guard never rules out a source default. Pinned by
   * the invariant test in `test/utils/barrel-file.spec.ts`.
   */
  exportCount?: number
  /** Import declarations, keyed by resolved path. */
  imports: Map<string, ModuleImportDeclaration[]>
  /**
   * `import('…').Foo` types by resolved path. Kept apart from `imports`: they
   * are erased, so they never form a runtime edge.
   */
  importTypes: Array<{ path: string; name: string | undefined }>
  /** Analyzed only for its import types: no ESM syntax and no `import()`. */
  onlyImportTypes?: true
  defaultExportSourceName?: DefaultExportSourceName
  /** Lazily parse the module-level doc block (carrying an `@module` tag). */
  getModuleDoc?: () => DocCommentBlock | undefined
  /**
   * Exports and declarations counted over the top-level statements — the shape
   * `isBarrelFileSurface` reads (see `utils/barrel-file.ts`).
   *
   * It has to be recorded here, while the statements are in hand. The analysis
   * deliberately drops the AST once the walk is done so that no syntax tree is
   * pinned in the cache, which leaves a later consumer no way to count them
   * without reading and parsing the file again — the second parse the core
   * exists to avoid (`ModuleInfo.getSurface` returns this for the AST route and
   * escalates a lexer-analyzed module to its AST twin). Counting is nearly
   * free: one pass over `ast.body` that the walk already visits, and a
   * two-number result.
   *
   * Absent when the parse failed.
   */
  surface?: ModuleSurface
}

/** Shared state threaded through the per-statement handlers. */
interface Walk {
  facts: AstModuleFacts
  /**
   * Lazily capture the doc comment block attached to the first of `nodes` that
   * has leading comments — or `undefined` when the module cannot carry a
   * deprecation doc at all (see `needDocs` on {@link analyzeAstModule}), in
   * which case no closure is created and the AST stays collectable.
   */
  captureDoc(
    ...nodes: Array<TSESTree.Node | undefined>
  ): (() => DocCommentBlock | undefined) | undefined
  /**
   * `import * as ns from 'x'` / `export * as ns from 'x'` identifiers → source
   * specifier, for when a later statement exports the namespace object.
   */
  namespaces: Map<string, string>
  /** See {@link collectBindings}. */
  bindings(): Map<string, LocalBinding>
  remotePath(specifier: string): string | null
  /** Whether tsconfig lets an `export =` namespace be imported by default. */
  allowsSyntheticDefault(): boolean
  ast: TSESTree.Program
}

/**
 * Produce no doc getter — deliberately not a closure over the AST, which is the
 * entire point of `needDocs === false`.
 */
function noDocCapture(): undefined {}

/**
 * A necessary condition for a dynamic `import()` or an import type anywhere in
 * the file: the `import` keyword followed by `(`, with only trivia between.
 *
 * {@link scanDynamicImports} is the one part of extraction that walks the
 * _whole_ AST rather than just `Program.body`, and it costs about half of all
 * extraction work (~9% of this route) while almost always finding nothing —
 * only `no-cycle` and `no-unused-modules` ever read import edges at all. This
 * decides whether the traversal is worth running.
 *
 * False positives are harmless: `import('x')` inside a string or comment just
 * means the traversal runs and finds nothing. False negatives are impossible —
 * nothing but whitespace and comments may sit between the keyword and its
 * parenthesis. (`import.meta` has a `.`, and is not a dynamic import.)
 *
 * The block-comment branch must end at the _first_ `*\/`. A lazy `[\s\S]*?\*\/`
 * can stretch over later comments too, and on a failed match every way of
 * splitting a run of adjacent comments is retried: exponential, about 0.3 s for
 * one `import /* c *\/ './x'` plus 24 comment blocks below.
 */
const DYNAMIC_IMPORT_HINT_PATTERN =
  /\bimport\s*(?:\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/\s*|\/\/[^\n]*\n\s*)*\(/

/**
 * Whether tsconfig lets a CommonJS module be imported by default although its
 * types have no default export. `esModuleInterop` turns the option on, and an
 * explicit `false` wins, as in TypeScript.
 */
export function allowsSyntheticDefault(context: ChildContext): boolean {
  const options = getTsconfigWithContext(context)?.compilerOptions
  return (
    options?.allowSyntheticDefaultImports ?? options?.esModuleInterop ?? false
  )
}

/**
 * Parse `content` with the configured ESLint parser and extract the module's
 * facts from its AST.
 *
 * @param needDocs Whether doc-comment getters are worth producing. They are the
 *   only facts that must hold on to the AST, and `module-doc.ts` answers
 *   `undefined` for any module whose raw content carries no deprecation marker
 *   — so for those modules the getters can never be read, and building them
 *   would pin the whole AST (plus its tokens and source text) in
 *   `moduleInfoCache` for the life of the process. Pass `false` and the
 *   analysis retains nothing but its own extracted facts.
 * @returns `null` when the file is not unambiguously a module (and has no
 *   dynamic imports or import types) — CommonJS territory, unanalyzable to
 *   rules. Parse failures return facts carrying `errors` and no exports.
 */
export function analyzeAstModule(
  filepath: string,
  content: string,
  context: ChildContext,
  needDocs: boolean,
): AstModuleFacts | null {
  const facts: AstModuleFacts = {
    format: 'ambiguous',
    cacheable: false,
    ownExports: new Map(),
    reexports: new Map(),
    starExports: [],
    imports: new Map(),
    importTypes: [],
  }

  let ast: TSESTree.Program
  let visitorKeys: TSESLint.SourceCode.VisitorKeys | null
  try {
    ;({ ast, visitorKeys } = parse(filepath, content, context, needDocs))
  } catch (error) {
    facts.parseError = error as ParseError
    return facts // can't continue
  }

  facts.cacheable = !!visitorKeys

  /** For `getCommentsBefore` in doc capture — built only if a doc is read. */
  const getSource = lazy(
    () =>
      // ESLint's own class: `@typescript-eslint/utils` is an optional peer,
      // and its `TSESLint.SourceCode` is an empty subclass of this one
      new SourceCode({
        text: content,
        // parse() forces comments/tokens/loc/range onto the parser options
        // when `needDocs`, so the AST carries what SourceCode requires at
        // runtime — which is exactly when this is reachable
        ast: ast as unknown as AST.Program,
      }) as unknown as TSESLint.SourceCode,
  )

  const walk: Walk = {
    facts,
    captureDoc: needDocs
      ? (...nodes) => captureDoc(getSource, context.settings, ...nodes)
      : noDocCapture,
    namespaces: new Map(),
    bindings: lazy(() => collectBindings(ast.body)),
    remotePath: specifier =>
      relative(specifier, filepath, context.settings, context) ?? null,
    allowsSyntheticDefault: lazy(() => allowsSyntheticDefault(context)),
    ast,
  }

  // `import()` or an import type anywhere makes an otherwise-CJS file analyzable
  const { hasDynamicImports, hasImportTypes } =
    DYNAMIC_IMPORT_HINT_PATTERN.test(content)
      ? scanDynamicImports(walk, visitorKeys)
      : { hasDynamicImports: false, hasImportTypes: false }

  const unambiguouslyESM = lazy(() => isUnambiguousModule(ast))
  if (!hasDynamicImports && !unambiguouslyESM()) {
    if (!hasImportTypes) {
      return null
    }
    facts.onlyImportTypes = true
  }

  for (const n of ast.body) {
    switch (n.type) {
      case 'ImportDeclaration': {
        handleImport(walk, n)
        break
      }
      case 'ExportDefaultDeclaration': {
        handleExportDefault(walk, n)
        break
      }
      case 'ExportAllDeclaration': {
        handleExportAll(walk, n)
        break
      }
      case 'ExportNamedDeclaration': {
        handleExportNamed(walk, n)
        break
      }
      case 'TSExportAssignment': {
        handleTsExportAssignment(walk, n)
        break
      }
      // No default — every other statement kind is irrelevant here
    }
  }

  if (needDocs) {
    facts.getModuleDoc = lazy(() => collectModuleDoc(ast))
  }

  if (unambiguouslyESM()) {
    facts.format = 'Module'
  }

  // counted from the same AST walk every rule already pays for, so a barrel
  // check never needs to re-read and re-parse the file
  facts.surface = countModuleSurface(ast.body)

  return facts
}

// ─── statement handlers ────────────────────────────────────────────────────

/** `import a, { b, c as d } from './x'` — also tracks `import * as ns`. */
function handleImport(walk: Walk, n: TSESTree.ImportDeclaration) {
  captureEdge(walk, n)

  // remember the namespace object in case a later statement exports it
  const ns = n.specifiers.find(s => s.type === 'ImportNamespaceSpecifier')
  if (ns) {
    walk.namespaces.set(ns.local.name, n.source.value)
  }
}

/** `export default …` */
function handleExportDefault(walk: Walk, n: TSESTree.ExportDefaultDeclaration) {
  addOwnExport(walk, 'default', {
    getDoc: walk.captureDoc(n),
    ...(n.declaration.type === 'Identifier'
      ? {
          namespaceTargetPath: namespaceTargetOf(walk, n.declaration.name),
          ...walk.bindings().get(n.declaration.name),
          isExpression: true,
        }
      : {
          kind: declarationKind(n.declaration),
          localName: declaredName(n.declaration),
        }),
  })
  walk.facts.defaultExportSourceName ??= resolveDefaultName(n.declaration)
}

/** `export * from './x'` / `export * as ns from './x'` */
function handleExportAll(walk: Walk, n: TSESTree.ExportAllDeclaration) {
  // both forms load the source module at runtime
  const p = captureDependency(walk, n, n.exportKind === 'type')
  if (n.exported) {
    // `export * as ns from '...'` is both an own namespace export and an
    // ordinary runtime dependency on the source module (hence `p` above)
    const name = getValue(n.exported)
    walk.namespaces.set(name, n.source.value)
    addOwnExport(walk, name, {
      namespaceTargetPath: p,
      ...(n.exportKind === 'type' && { typeOnly: true }),
    })
    return
  }
  walk.facts.starExports.push({
    targetPath: p,
    ...(n.exportKind === 'type' && { typeOnly: true }),
  })
}

/**
 * Standard TSESTree only knows `ExportSpecifier`, but legacy
 * `@babel/eslint-parser` also emits the stage-1 export-extensions proposal
 * nodes at runtime — widened once here so the switch discriminates properly.
 */
type MaybeLegacyExportSpecifier =
  TSESTree.ExportSpecifier | ExportDefaultSpecifier | ExportNamespaceSpecifier

/** `export const/function/class …` / `export { a as b } [from './x']` */
function handleExportNamed(walk: Walk, n: TSESTree.ExportNamedDeclaration) {
  captureEdge(walk, n)

  if (n.declaration != null) {
    switch (n.declaration.type) {
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
      /* eslint-disable no-fallthrough */
      // @ts-expect-error - flowtype with @babel/eslint-parser
      case 'TypeAlias':
      // @ts-expect-error - legacy parser type
      case 'InterfaceDeclaration':
      // @ts-expect-error - legacy parser type
      case 'DeclareFunction':
      case 'TSDeclareFunction':
      case 'TSEnumDeclaration':
      case 'TSTypeAliasDeclaration':
      case 'TSInterfaceDeclaration':
      // @ts-expect-error - legacy parser type
      case 'TSAbstractClassDeclaration':
      case 'TSModuleDeclaration': {
        addOwnExport(walk, (n.declaration.id as TSESTree.Identifier).name, {
          getDoc: walk.captureDoc(n),
          kind: declarationKind(n.declaration),
        })
        break
      }
      /* eslint-enable no-fallthrough */
      case 'VariableDeclaration': {
        // `export const { a, b: [c] } = …` — every bound name is an export
        for (const decl of n.declaration.declarations) {
          recursivePatternCapture(decl.id, id => {
            addOwnExport(walk, (id as TSESTree.Identifier).name, {
              getDoc: walk.captureDoc(decl, n),
            })
          })
        }
        break
      }
      case 'TSImportEqualsDeclaration': {
        // `export import A = N.B`, `export import A = require('./a')`: what
        // `A` names is not followed, so it counts as a value, unless it is
        // `export import type A = require('./a')`
        addOwnExport(walk, n.declaration.id.name, {
          getDoc: walk.captureDoc(n),
          ...(n.declaration.importKind === 'type' && {
            typeOnly: true,
            kind: 'type',
          }),
        })
        break
      }
      // No default — other declaration kinds export no names
    }
  }

  const source = n.source?.value
  for (const s of n.specifiers as readonly MaybeLegacyExportSpecifier[]) {
    switch (s.type) {
      case 'ExportSpecifier': {
        processExportSpecifier(walk, s, source, n.exportKind === 'type')
        if (source === undefined && getValue(s.exported) === 'default') {
          // export { foo as default }
          walk.facts.defaultExportSourceName ??= resolveDefaultName(s)
        }
        break
      }
      // legacy @babel/eslint-parser nodes for the stage-1 export-extensions
      // proposal syntax:
      case 'ExportDefaultSpecifier': {
        // `export bar from './x'` — re-exports './x'’s default as `bar`
        if (source !== undefined) {
          walk.facts.reexports.set(getValue(s.exported), {
            local: 'default',
            targetPath: walk.remotePath(source),
          })
        }
        break
      }
      case 'ExportNamespaceSpecifier': {
        // `export * as ns from './x'` — the namespace object is an own export
        if (source !== undefined) {
          addOwnExport(walk, getValue(s.exported), {
            namespaceTargetPath: walk.remotePath(source),
          })
        }
        break
      }
    }
  }
}

/**
 * TS `export = X` — doesn't declare anything itself, but changes what's being
 * exported: the referenced declarations become the exports, together with the
 * members of a referenced `namespace`/`module` block, see
 * `inferNamespaceMembers`.
 */
function handleTsExportAssignment(
  walk: Walk,
  n: TSESTree.TSExportAssignment,
): void {
  const exportedName =
    ('expression' in n &&
      n.expression &&
      (('name' in n.expression && n.expression.name) ||
        ('id' in n.expression && n.expression.id && n.expression.id.name))) ||
    null

  const exportedDecls = walk.ast.body.filter(
    node =>
      declTypes.has(node.type) &&
      (('id' in node &&
        node.id &&
        ('name' in node.id
          ? node.id.name === exportedName
          : 'left' in node.id && getRoot(node.id).name === exportedName)) ||
        ('declarations' in node &&
          node.declarations.some(
            d => 'name' in d.id && d.id.name === exportedName,
          ))),
  )

  if (exportedDecls.length === 0) {
    // not referencing any local declaration, must be re-exporting
    addOwnExport(walk, 'default', {
      getDoc: walk.captureDoc(n),
    })
    return
  }

  // a namespace adds no default of its own, so the synthesized one carries
  // its value side; any other declaration provides the default itself
  if (
    walk.allowsSyntheticDefault() &&
    !walk.facts.ownExports.has('default') &&
    exportedDecls.some(decl => decl.type === 'TSModuleDeclaration')
  ) {
    addOwnExport(walk, 'default', {})
  }

  // `declare const _: _.LoDashStatic` or `declare class _ extends Base` with
  // `declare namespace _`
  if (
    exportedDecls.some(
      decl =>
        decl.type === 'VariableDeclaration' || decl.type === 'ClassDeclaration',
    ) &&
    exportedDecls.some(decl => decl.type === 'TSModuleDeclaration')
  ) {
    walk.facts.hasUnknownMembers = true
  }

  const blocks: NamespaceBlock[] = []
  for (const decl of exportedDecls) {
    if (decl.type === 'TSModuleDeclaration') {
      const block = inferNamespaceMembers(walk, decl)
      if (block) {
        blocks.push(block)
      }
    } else {
      // export as default
      addOwnExport(walk, 'default', {
        getDoc: walk.captureDoc(decl),
        kind: declarationKind(decl),
      })
    }
  }

  // the lists may name members of any block
  const members = new Map(walk.facts.ownExports)
  for (const block of blocks) {
    inferNamespaceSpecifiers(walk, block, members)
  }
}

/**
 * Every member of an `export =`-referenced `namespace N { … }` block is an
 * export, explicitly marked or not, unless the block has an `export { … }`
 * list: then the unmarked ones are private. These names are all inferred —
 * `hasExplicitExport` skips them.
 */
function inferNamespaceMembers(
  walk: Walk,
  decl: TSESTree.TSModuleDeclaration,
): NamespaceBlock | undefined {
  const type = decl.body?.type

  // @ts-expect-error - legacy parser type
  if (type === 'TSModuleDeclaration') {
    // @ts-expect-error - legacy parser type
    addOwnExport(walk, (decl.body.id as TSESTree.Identifier).name, {
      getDoc: walk.captureDoc(decl.body),
      inferred: true,
    })
    return
  } else if (decl.id.type === 'TSQualifiedName') {
    // `namespace foo.bar.baz { … }` only adds `bar` to `foo`; `baz` and the
    // block's members belong further down the chain
    let id = decl.id
    while (id.left.type === 'TSQualifiedName') {
      id = id.left
    }
    addOwnExport(walk, id.right.name, {
      getDoc: walk.captureDoc(decl.body),
      inferred: true,
    })
    return
  } else if (type === 'TSModuleBlock' && decl.kind === 'namespace') {
    addOwnExport(walk, decl.id.name, {
      getDoc: walk.captureDoc(decl.body),
      inferred: true,
    })
  }

  if (!decl.body?.body) {
    return
  }
  const lists = decl.body.body.filter(
    node => node.type === 'ExportNamedDeclaration' && !node.declaration,
  ) as TSESTree.ExportNamedDeclaration[]
  const privates: AstModuleFacts['ownExports'] = new Map()
  const privateWalk = {
    ...walk,
    facts: { ...walk.facts, ownExports: privates },
  }
  for (const moduleBlockNode of decl.body.body) {
    const target =
      lists.length > 0 && moduleBlockNode.type !== 'ExportNamedDeclaration'
        ? privateWalk
        : walk
    const namespaceDecl =
      moduleBlockNode.type === 'ExportNamedDeclaration'
        ? moduleBlockNode.declaration
        : moduleBlockNode

    if (!namespaceDecl) {
      // `export { … }`, see `inferNamespaceSpecifiers`
    } else if (namespaceDecl.type === 'VariableDeclaration') {
      for (const d of namespaceDecl.declarations) {
        recursivePatternCapture(d.id, id => {
          addOwnExport(target, (id as TSESTree.Identifier).name, {
            getDoc: walk.captureDoc(decl, namespaceDecl, moduleBlockNode),
            inferred: true,
          })
        })
      }
    } else if ('id' in namespaceDecl) {
      addOwnExport(target, (namespaceDecl.id as TSESTree.Identifier).name, {
        getDoc: walk.captureDoc(moduleBlockNode),
        inferred: true,
        kind: declarationKind(namespaceDecl),
      })
    }
  }
  return { lists, privates }
}

/** The `export { … }` lists of a namespace block and what is private in it. */
interface NamespaceBlock {
  lists: TSESTree.ExportNamedDeclaration[]
  privates: AstModuleFacts['ownExports']
}

/**
 * `export { Compiler, type Configuration }` in an `export =`-referenced
 * namespace, as in the types of webpack. A listed name is private in the block,
 * one of the `members` which the merged blocks declare as exports, or a binding
 * of the file, in this order.
 */
function inferNamespaceSpecifiers(
  walk: Walk,
  { lists, privates }: NamespaceBlock,
  members: AstModuleFacts['ownExports'],
) {
  for (const list of lists) {
    for (const s of list.specifiers) {
      const exported = getValue(s.exported)
      const local = getValue(s.local)
      const own: AstOwnExport = privates.get(local) ??
        members.get(local) ?? {
          namespaceTargetPath: namespaceTargetOf(walk, local),
          ...walk.bindings().get(local),
        }
      // a declaration that shares the name
      const sameName = walk.facts.ownExports.get(exported)
      const typeOnly = list.exportKind === 'type' || s.exportKind === 'type'
      addOwnExport(walk, exported, {
        ...own,
        getDoc: () => own.getDoc?.() ?? sameName?.getDoc?.(),
        ...(typeOnly && { typeOnly: true }),
        inferred: true,
      })
    }
  }
}

/**
 * What exporting a top-level binding by name exports: a declaration's kind, a
 * namespace import, or a link to where a named or default import comes from.
 */
type LocalBinding = Pick<AstOwnExport, 'kind' | 'typeOnly' | 'alias'>

/**
 * Top-level bindings by name, for exports that name a binding rather than
 * declare it. Collected over the whole body up front: `export { a }` may
 * precede the declaration of `a`.
 */
function collectBindings(
  body: TSESTree.ProgramStatement[],
): Map<string, LocalBinding> {
  const bindings = new Map<string, LocalBinding>()

  const declare = (name: string, kind?: AstOwnExport['kind']) => {
    const previous = bindings.get(name)
    bindings.set(name, {
      kind: previous ? unionKind(previous.kind, kind) : kind,
    })
  }

  for (const n of body) {
    if (n.type === 'ImportDeclaration') {
      const typeOnlyStatement =
        n.importKind === 'type' ||
        // @ts-expect-error - flow type
        n.importKind === 'typeof'
      for (const s of n.specifiers) {
        const typeOnly =
          typeOnlyStatement ||
          (s.type === 'ImportSpecifier' &&
            (s.importKind === 'type' ||
              // @ts-expect-error - flow type
              s.importKind === 'typeof'))
        bindings.set(
          s.local.name,
          s.type === 'ImportNamespaceSpecifier'
            ? { ...(typeOnly && { typeOnly: true }) }
            : {
                alias: {
                  local:
                    s.type === 'ImportDefaultSpecifier'
                      ? 'default'
                      : getValue(s.imported),
                  specifier: n.source.value,
                  ...(typeOnly && { typeOnly: true }),
                },
              },
        )
      }
      continue
    }

    if (n.type === 'TSImportEqualsDeclaration') {
      // `import A = require('./a')`, `import A = N.B`: what `A` names is not
      // followed, so it counts as a value
      bindings.set(n.id.name, n.importKind === 'type' ? { typeOnly: true } : {})
      continue
    }

    const declaration =
      n.type === 'ExportNamedDeclaration' ||
      n.type === 'ExportDefaultDeclaration'
        ? n.declaration
        : n
    if (declaration?.type === 'VariableDeclaration') {
      for (const d of declaration.declarations) {
        recursivePatternCapture(d.id, id => {
          declare((id as TSESTree.Identifier).name)
        })
      }
    } else if (declaration != null) {
      const name = declaredName(declaration)
      if (name != null) {
        declare(name, declarationKind(declaration))
      }
    }
  }

  return bindings
}

/** The name a declaration other than `const`, `let` or `var` binds. */
function declaredName(node: TSESTree.Node): string | undefined {
  // the name of `export default (class A {})` binds nothing in the module
  if (node.type === 'ClassExpression' || node.type === 'FunctionExpression') {
    return
  }
  return 'id' in node && node.id?.type === 'Identifier'
    ? node.id.name
    : undefined
}

/** Declarations occupying more than the value space, by node type. */
const declarationKinds = new Map<string, AstOwnExport['kind']>([
  ['TSTypeAliasDeclaration', 'type'],
  ['TSInterfaceDeclaration', 'type'],
  // flowtype with @babel/eslint-parser: Flow types and values are not told
  // apart, so a Flow type still collides with a value of the same name
  ['TypeAlias', 'both'],
  ['InterfaceDeclaration', 'both'],
  ['ClassDeclaration', 'both'],
  // legacy parser type
  ['TSAbstractClassDeclaration', 'both'],
  ['TSEnumDeclaration', 'both'],
])

export function declarationKind(node: TSESTree.Node): AstOwnExport['kind'] {
  return declarationKinds.get(node.type)
}

/**
 * A name declared twice (`class A {}` + `interface A {}`) spans both kinds;
 * `undefined` is a value, as everywhere.
 */
function unionKind(
  a: AstOwnExport['kind'],
  b: AstOwnExport['kind'],
): AstOwnExport['kind'] {
  return a === b ? a : 'both'
}

// ─── shared capture helpers ────────────────────────────────────────────────

/**
 * `export { a, b as c }` — own exports (a name may be a tracked namespace
 * object); `export { a as b } from './x'` — re-export records.
 */
function processExportSpecifier(
  walk: Walk,
  s: TSESTree.ExportSpecifier,
  source: string | undefined,
  typeOnlyStatement: boolean,
) {
  const exported = getValue(s.exported)
  const local = getValue(s.local)
  const typeOnly = typeOnlyStatement || s.exportKind === 'type'
  if (source === undefined) {
    addOwnExport(walk, exported, {
      namespaceTargetPath: namespaceTargetOf(walk, local),
      ...walk.bindings().get(local),
      ...(local !== exported && { localName: local }),
      ...(typeOnly && { typeOnly: true }),
    })
  } else {
    walk.facts.reexports.set(exported, {
      local,
      targetPath: walk.remotePath(source),
      ...(typeOnly && { typeOnly: true }),
    })
  }
}

/**
 * Record an import edge for a statement with specifiers, deriving the imported
 * names and type-only-ness (`import type { Foo }`, `import { type Foo }`,
 * Flow's `typeof`).
 */
function captureEdge(
  walk: Walk,
  n: TSESTree.ImportDeclaration | TSESTree.ExportNamedDeclaration,
) {
  // statement-level `import type` / Flow's `import typeof`, or
  // `export type { … } from` on a named re-export
  const declarationIsType =
    ('importKind' in n &&
      (n.importKind === 'type' ||
        // @ts-expect-error - flow type
        n.importKind === 'typeof')) ||
    ('exportKind' in n && n.exportKind === 'type')
  // import './foo' or import {} from './foo' (both 0 specifiers) is a side
  // effect and shouldn't be considered to be just importing types
  let specifiersOnlyImportingTypes = n.specifiers.length > 0
  const imported = {
    names: new Set<string>(),
    default: false,
    namespace: false,
  }
  for (const specifier of n.specifiers) {
    switch (specifier.type) {
      case 'ImportSpecifier': {
        imported.names.add(getValue(specifier.imported))

        break
      }
      case 'ImportDefaultSpecifier': {
        imported.default = true

        break
      }
      case 'ImportNamespaceSpecifier': {
        imported.namespace = true

        break
      }
      // No default
    }

    specifiersOnlyImportingTypes =
      specifiersOnlyImportingTypes &&
      (('importKind' in specifier &&
        (specifier.importKind === 'type' ||
          // @ts-expect-error - flow type
          specifier.importKind === 'typeof')) ||
        ('exportKind' in specifier && specifier.exportKind === 'type'))
  }
  return captureDependency(
    walk,
    n,
    declarationIsType || specifiersOnlyImportingTypes,
    imported,
  )
}

/** Record an import edge, keyed by resolved path. */
function captureDependency(
  walk: Walk,
  {
    source,
  }:
    | TSESTree.ExportAllDeclaration
    | TSESTree.ImportDeclaration
    | TSESTree.ExportNamedDeclaration,
  isOnlyImportingTypes: boolean,
  imported?: ModuleImportDeclaration['imported'],
): string | null {
  if (source == null) {
    return null
  }

  const p = walk.remotePath(source.value)
  if (p == null) {
    return null
  }

  addImportDeclaration(walk, p, {
    source: {
      // capturing actual node reference holds full AST in memory!
      value: source.value,
      loc: source.loc,
    },
    isOnlyImportingTypes,
    imported,
  })
  return p
}

function addImportDeclaration(
  walk: Walk,
  path: string,
  declaration: ModuleImportDeclaration,
) {
  const existing = walk.facts.imports.get(path)
  if (existing) {
    existing.push(declaration)
  } else {
    walk.facts.imports.set(path, [declaration])
  }
}

function addOwnExport(walk: Walk, name: string, meta: AstOwnExport): void {
  const previous = walk.facts.ownExports.get(name)
  if (previous === undefined) {
    walk.facts.ownExports.set(name, meta)
    return
  }
  // `export const A = …` + `export type A = …` is one export of both kinds.
  // A declaration may share its name with an alias only when the alias target
  // occupies the other space — TypeScript rejects any overlap — so that pair
  // spans both kinds too. A namespace holding only types is the exception: it
  // may share its name with a value alias, which this counts as both.
  // Neither the alias nor a type-only flag describes the merged export.
  const { alias, typeOnly: _typeOnly, ...declared } = meta
  let kind: AstOwnExport['kind'] = 'both'
  if (!previous.alias && !alias) {
    const a = contribution(previous)
    const b = contribution(meta)
    if (a === null) {
      kind = b ?? undefined
    } else if (b === null) {
      kind = a
    } else {
      kind = unionKind(a, b)
    }
  }
  walk.facts.ownExports.set(name, {
    ...declared,
    kind,
    // two different local names are joined, so neither of them is this export
    localName: [
      ...new Set([previous.localName ?? name, meta.localName ?? name]),
    ].join(','),
  })
}

/**
 * What one export statement adds to a merged export: a type-only export only
 * its type side, so `null` (nothing) for a value exported type-only.
 */
function contribution({
  kind,
  typeOnly,
}: AstOwnExport): AstOwnExport['kind'] | null {
  if (!typeOnly) {
    return kind
  }
  return kind ? 'type' : null
}

/** The re-export target when `identifier` is a tracked namespace object. */
function namespaceTargetOf(
  walk: Walk,
  identifier: string,
): string | null | undefined {
  const specifier = walk.namespaces.get(identifier)
  if (specifier === undefined) {
    return undefined
  }
  return walk.remotePath(specifier)
}

// ─── everything below is statement-independent ─────────────────────────────

/** Record `import('…')` edges and import types anywhere in the AST. */
function scanDynamicImports(
  walk: Walk,
  visitorKeys: TSESLint.SourceCode.VisitorKeys | null,
): { hasDynamicImports: boolean; hasImportTypes: boolean } {
  let hasDynamicImports = false
  let hasImportTypes = false

  function processDynamicImport(source: TSESTree.CallExpressionArgument) {
    hasDynamicImports = true
    // only a plain string specifier can be resolved: `import(42)`,
    // `import(tpl)` and friends carry no path
    if (source.type !== 'Literal' || typeof source.value !== 'string') {
      return
    }
    const p = walk.remotePath(source.value)
    if (p == null) {
      return
    }
    addImportDeclaration(walk, p, {
      source: {
        // capturing actual node reference holds full AST in memory!
        value: source.value,
        loc: source.loc,
      },
      // a dynamic import binds the whole namespace
      imported: { names: new Set(), default: false, namespace: true },
      dynamic: true,
    })
  }

  visit(walk.ast, visitorKeys, {
    ImportExpression(node) {
      processDynamicImport((node as TSESTree.ImportExpression).source)
    },
    CallExpression(_node) {
      const node = _node as TSESTree.CallExpression
      // @ts-expect-error - legacy parser type
      if (node.callee.type === 'Import') {
        processDynamicImport(node.arguments[0])
      }
    },
    TSImportType(node) {
      hasImportTypes = true
      const usage = getImportTypeUsage(node as TSESTree.TSImportType)
      if (usage === undefined) {
        return
      }
      const p = walk.remotePath(usage.source.value)
      if (p != null) {
        walk.facts.importTypes.push({ path: p, name: usage.name })
      }
    },
  })

  return { hasDynamicImports, hasImportTypes }
}

/** The AST-route counterpart of the lexer's `deriveDefaultExportSourceName`. */
function resolveDefaultName(
  node:
    | TSESTree.ExportSpecifier
    | TSESTree.DefaultExportDeclarations
    | TSESTree.CallExpressionArgument
    | undefined,
): DefaultExportSourceName | undefined {
  if (node == null) {
    return
  }
  switch (node.type) {
    case 'AssignmentExpression': {
      // export default Foo = 1;
      if (node.left.type !== 'Identifier') {
        return
      }
      return { name: node.left.name, isBoundName: true }
    }
    case 'CallExpression': {
      // export default withHoc(Foo)
      return resolveDefaultName(node.arguments[0])
    }
    case 'ClassDeclaration': {
      // anonymous classes have no name to preserve
      return node.id && typeof node.id.name === 'string'
        ? { name: node.id.name, isBoundName: false }
        : undefined
    }
    case 'ExportSpecifier': {
      // export { foo as default }
      return { name: getValue(node.local), isBoundName: false }
    }
    case 'FunctionDeclaration': {
      const name = node.id?.name
      return name == null ? undefined : { name, isBoundName: false }
    }
    case 'Identifier': {
      // const foo = 'foo'; export default foo;
      return { name: node.name, isBoundName: true }
    }
    default: {
      // unhandled node type: no name can be determined
      return
    }
  }
}

/** The first block comment carrying an `@module` tag. */
function collectModuleDoc(ast: TSESTree.Program): DocCommentBlock | undefined {
  if (!ast.comments?.length) {
    return
  }
  for (const c of ast.comments) {
    if (c.type !== 'Block') {
      continue
    }
    try {
      const doc = parseComment(c.value)
      if (doc.tags.some(t => t.tag === 'module')) {
        return doc
      }
    } catch {
      /* ignore */
    }
  }
}

/** Statement kinds a TS `export =` may reference. */
const declTypes = new Set([
  'VariableDeclaration',
  'ClassDeclaration',
  'TSDeclareFunction',
  'TSEnumDeclaration',
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'TSAbstractClassDeclaration',
  'TSModuleDeclaration',
])

/** `A.B.C` → `A` */
function getRoot(node: TSESTree.TSQualifiedName): TSESTree.Identifier {
  if (node.left.type === 'TSQualifiedName') {
    return getRoot(node.left)
  }
  return node.left as TSESTree.Identifier
}
