/**
 * @file `ModuleInfo` — the module analysis core: rules talk to it and to
 *   nothing else for module analysis. It is lexer-based (plain-JS modules,
 *   third-party or project-internal, need no parser; see `module-lexer.ts`) and
 *   falls back to parsing with the configured ESLint parser and walking the AST
 *   itself (see `ast-module.ts`). Queries needed by a single rule are
 *   standalone functions in `module-exports.ts`/`module-doc.ts` instead of
 *   members here.
 */

import fs from 'node:fs'

import type { TSESTree } from '@typescript-eslint/utils'
import debug from 'debug'
import { getTsconfigWithContext } from 'eslint-import-context'

import type { ChildContext, ParseError, RuleContext } from '../types.js'
import type { ModuleSurface } from '../utils/barrel-file.js'
import { childContext } from '../utils/child-context.js'
import { hasValidExtension, ignore } from '../utils/ignore.js'
import { hasBundlerQuery } from '../utils/parse-path.js'
import { hasAlternateParser, stripUnicodeBOM } from '../utils/parse.js'
import { relative, resolve } from '../utils/resolve.js'
import { isMaybeUnambiguousModule } from '../utils/unambiguous.js'

import type { AstModuleFacts, DefaultExportSourceName } from './ast-module.js'
import { analyzeAstModule } from './ast-module.js'
import type { DocCommentBlock } from './module-doc.js'
import { hasDeprecationMarker } from './module-doc.js'
import { mayBeCommonJS } from './module-format.js'
import type { LexedEsModule } from './module-lexer.js'
import { LEXABLE_EXTENSIONS_PATTERN, lexModule } from './module-lexer.js'
import {
  hasAnyExports,
  hasExport,
  lookupExport,
  reachesUnresolvedStar,
} from './resolve-exports.js'

const log = debug('eslint-plugin-import-x:core:module-info')

/**
 * Whether the lexers should be tried on the file: plain JavaScript, whether
 * third-party or project-internal. Everything the lexers cannot faithfully read
 * still reaches the AST route — TS and JSX by extension, Flow and TS-in-JS type
 * imports by detection inside {@link lexModule}, and any lexer error by its
 * `null` return.
 *
 * An alternate parser configured for the extension also opts the file out: the
 * user is declaring that these files are not plain JavaScript (Flow,
 * decorators, `@babel/eslint-parser`'s stage-1 export proposals), and the
 * lexers would read them under ordinary ESM rules.
 */
function isLexableModule(filepath: string, context: ChildContext) {
  return (
    LEXABLE_EXTENSIONS_PATTERN.test(filepath) &&
    // ask `parse` itself what it would pick, rather than re-reading the
    // setting: this gate exists to predict that answer, so a second copy of
    // the lookup drifting would silently lex the very files it must not
    !hasAlternateParser(filepath, context)
  )
}

/**
 * Wrap a lexed import declaration so that `imported` — which bindings the
 * statement introduces — is recovered on first access by escalating to the AST
 * route. No lexer reports it, and only `no-unused-modules` reads it, so a run
 * without that rule never pays for the parse.
 *
 * The twin's declarations are joined on specifier location, which is exact by
 * construction: the lexer builds `loc` from the specifier offsets _including
 * the quotes_, precisely a string-literal node's own `loc`. Joining on position
 * within the list would not work — `scanDynamicImports` is a pre-pass, so the
 * AST route lists a path's dynamic edges ahead of its static ones.
 */
function withLazyImported(
  info: ModuleInfo,
  path: string,
  declaration: ModuleImportDeclaration,
): ModuleImportDeclaration {
  let imported: ModuleImportDeclaration['imported']
  let escalated = false
  return {
    ...declaration,
    get imported() {
      if (!escalated) {
        escalated = true
        imported = info
          .astAnalysis()
          ?.findImportDeclaration(path, declaration.source.loc)?.imported
      }
      return imported
    },
  }
}

/**
 * Per-declaration metadata of an import found in a module. AST-free: only the
 * source literal value/loc and a few flags survive analysis.
 */
export interface ModuleImportDeclaration {
  source: Pick<TSESTree.Literal, 'value' | 'loc'>
  /**
   * What the declaration imports from the target. Absent when the analysis did
   * not determine bindings — the lexer route reports module links but not what
   * each statement binds, so consumers must treat `undefined` as "unknown",
   * never as "imports nothing".
   */
  imported?: {
    names: ReadonlySet<string>
    default: boolean
    namespace: boolean
  }
  dynamic?: boolean
  isOnlyImportingTypes?: boolean
}

/** One name exported by a module's own code. */
export interface ExportMeta {
  /**
   * Present when the export is a namespace object (`export * as ns from`, or a
   * re-exported namespace import): lazily resolves the module the namespace
   * refers to. `null` when the target is unanalyzable.
   */
  getNamespace?: () => ModuleInfo | null
  /**
   * @internal Lazily parse the doc comment block at the declaration site.
   *   Only produced by the AST route; consumed via `module-doc.ts`.
   */
  getDoc?: () => DocCommentBlock | undefined
  /**
   * The name is only inferred from TS `export =` namespace analysis, not
   * written in an explicit export statement.
   */
  inferred?: boolean
  /**
   * The declaration spaces the exported binding occupies — TypeScript lets a
   * type and a value share one name. Absent: a value, the only kind plain
   * JavaScript has. Meaningless when {@link alias} is present.
   */
  kind?: Exclude<ExportKind, 'value'>
  /**
   * Exported through a type-only form (`export type { a }`, `export { type a
   * }`), or names a namespace imported through one (`import type * as ns`).
   */
  typeOnly?: true
  /**
   * Present when the export names an imported binding (`import { a } from
   * './x'; export { a }`): where that binding comes from.
   */
  alias?: ModuleReexportRecord
  /**
   * The name of the exported binding inside the module, when that is another
   * one: `a` for `export { a as b }` and `export default function a() {}`. An
   * export that merges two bindings, such as a variable and a type, has both
   * names, joined by a comma.
   */
  localName?: string
  /**
   * `export default a`: a new binding with the value of `a`, unlike `export { a
   * as default }`.
   */
  isExpression?: true
}

/**
 * The declaration spaces a name occupies: `'both'` for classes and enums,
 * `'type'` for type aliases and interfaces. A namespace is a value: TypeScript
 * rejects a namespace name used as a type.
 */
export type ExportKind = 'type' | 'value' | 'both'

/** One `export { local as exported } from '...'` record. */
export interface ModuleReexportRecord {
  local: string
  /** Lazily analyze the source module; `null` when unanalyzable. */
  resolveTarget: () => ModuleInfo | null
  /** Where the source module is, also when it is unanalyzable. */
  targetPath?: string | null
  /**
   * `export type { a } from`, `export { type a } from`; for an
   * {@link ExportMeta.alias}, `import type { a }`, `import { type a }`.
   */
  typeOnly?: true
}

/**
 * One imported module (keyed by resolved path) and how it is imported. The
 * declarations are plain edge data; `resolve()` is kept separable so graph
 * algorithms can work on paths alone (a future core `ModuleGraph` will build on
 * this without another rule rewrite).
 */
export interface ModuleInfoImport {
  resolve(): ModuleInfo | null
  declarations: ReadonlySet<ModuleImportDeclaration>
}

interface CacheEntry {
  /**
   * The file mtime the result was derived from, or `null` when the result does
   * not depend on file content at all (it follows from settings, which are part
   * of the cache key) and therefore never needs revalidating.
   */
  mtime: number | null
  value: ModuleInfo | null
  /** Set once the file is found changed: answers derived from it are stale. */
  stale?: true
  /** The snapshot the file was last found unchanged in. */
  checked?: number
}

const moduleInfoCache = new Map<string, CacheEntry>()

/** A module that memoized answers were derived from. */
interface Dependency {
  cacheKey: string
  path: string
  /**
   * Its cache entry when analyzing it gave the cached result. `undefined` never
   * counts as unchanged: a result that was not cached cannot be told to be the
   * same later, and answers that read two versions of the file are stale.
   */
  entry: CacheEntry | undefined
}

/** The dependencies of the answers being computed, keyed by cache key. */
let recording: Map<string, Dependency> | undefined

/**
 * Bumped when a file starts being linted (see {@link ModuleInfo.getResolved}):
 * within one snapshot each module's dependencies are checked against the disk
 * once.
 */
let snapshot = 0

/** The lints a snapshot was started for, one `SourceCode` each. */
const lints = new WeakSet<object>()

function statMtime(filepath: string) {
  try {
    return fs.statSync(filepath).mtimeMs
  } catch {
    // unreadable — treated as unanalyzable
  }
}

function isUnchanged({ path, entry }: Dependency) {
  if (entry === undefined || entry.stale) {
    return false
  }
  if (entry.mtime === null || entry.checked === snapshot) {
    return true
  }
  if (statMtime(path) !== entry.mtime) {
    entry.stale = true
    return false
  }
  entry.checked = snapshot
  return true
}

function allUnchanged(dependencies: Map<string, Dependency>) {
  for (const dependency of dependencies.values()) {
    if (!isUnchanged(dependency)) {
      return false
    }
  }
  return true
}

/**
 * Two different entries of one module mean the file changed mid-snapshot and
 * some answers came from its old content, whichever entry is recorded first.
 */
function record(dependency: Dependency) {
  if (recording === undefined) {
    return
  }
  const recorded = recording.get(dependency.cacheKey)
  if (recorded === undefined) {
    recording.set(dependency.cacheKey, dependency)
  } else if (recorded.entry !== dependency.entry) {
    recording.set(dependency.cacheKey, { ...dependency, entry: undefined })
  }
}

/** Memoized answers about one module's exports. */
interface Memo {
  answers: Map<string, unknown>
  /** All modules the answers were derived from. */
  dependencies: Map<string, Dependency>
  /** The snapshot the dependencies were last found unchanged in. */
  checked: number
}

const memos = new WeakMap<ModuleInfo, Memo>()

/**
 * @param key Identifies the query and its arguments.
 * @internal Memoize an answer about `moduleInfo` that may read other modules.
 *
 *   Every module a computation reaches comes through {@link ModuleInfo.for},
 *   which records it. Answers are reused only while none of those files
 *   changed: the module's own mtime says nothing about a re-exported file, so a
 *   long-running process (an editor server) would otherwise keep answers
 *   derived from a dependency's old content. The modules are kept per
 *   `moduleInfo`, not per answer, so they are checked once per snapshot
 *   whatever the number of answers, and a change drops all its answers. An
 *   answer computed or reused inside another computation passes the modules on
 *   to it.
 */
export function memoize<T>(
  moduleInfo: ModuleInfo,
  key: string,
  compute: () => T,
): T {
  let memo = memos.get(moduleInfo)
  if (memo === undefined) {
    memo = { answers: new Map(), dependencies: new Map(), checked: snapshot }
    memos.set(moduleInfo, memo)
  } else if (memo.checked !== snapshot) {
    if (!allUnchanged(memo.dependencies)) {
      memo.answers.clear()
      memo.dependencies.clear()
    }
    memo.checked = snapshot
  }

  let answer: T
  if (memo.answers.has(key)) {
    answer = memo.answers.get(key) as T
  } else {
    const outer = recording
    recording = memo.dependencies
    try {
      answer = compute()
    } finally {
      recording = outer
    }
    memo.answers.set(key, answer)
  }

  if (recording !== undefined && recording !== memo.dependencies) {
    for (const dependency of memo.dependencies.values()) {
      record(dependency)
    }
  }
  return answer
}

/**
 * The module analysis core — what a rule may ask about another module, and the
 * only thing rules talk to.
 *
 * A `ModuleInfo` is lexer-based: for plain-JS modules (`.js`/`.mjs`/`.cjs`,
 * third-party or project-internal) it extracts its data with
 * `es-module-lexer`/`cjs-module-lexer` and no parser ever runs. Everything else
 * (TS, JSX, Flow, extensions with an alternate parser configured, files the
 * lexers reject or detect as non-plain JS) falls back to the AST route: the
 * file is parsed with the configured ESLint parser and its AST walked once
 * (`ast-module.ts`), producing the same fields. All cross-module links resolve
 * `ModuleInfo → ModuleInfo` by re-entering {@link ModuleInfo.for}.
 *
 * Contract: accessing a member may trigger computation; results are cached for
 * the lifetime of the instance, and instances are cached per settings-context
 * and invalidated by file mtime — including negative results, so a file that
 * becomes analyzable is picked up. Results that read other modules are reused
 * only while those modules are unchanged (see {@link memoize}).
 *
 * This class carries only the queries shared by several rules. Everything
 * needed by a single rule is a standalone function instead (see
 * `module-exports.ts` and `module-doc.ts`) — each rule declares what it depends
 * on by importing it.
 */
export class ModuleInfo {
  /**
   * Resolve `source` (an import specifier appearing in the file being linted)
   * and analyze the target module.
   *
   * @returns `null` when the target cannot be resolved, is ignored, or is not
   *   unambiguously a module, and when a bundler decides what it exports: see
   *   {@link hasBundlerQuery}.
   */
  static get(source: string, context: RuleContext): ModuleInfo | null {
    const path = resolve(source, context)
    if (
      path == null ||
      hasBundlerQuery(source, path, pathname => resolve(pathname, context))
    ) {
      return null
    }
    return ModuleInfo.getResolved(path, context)
  }

  /**
   * Analyze the module at `path`, already resolved from the file being linted.
   * Rules fetch modules through this or {@link get}, which is where a new lint
   * is noticed.
   */
  static getResolved(path: string, context: RuleContext): ModuleInfo | null {
    // a context without `sourceCode` (a test double) stands for its own lint
    const lint: object = context.sourceCode ?? context
    if (!lints.has(lint)) {
      lints.add(lint)
      snapshot += 1
    }
    return ModuleInfo.for(childContext(path, context))
  }

  /** Analyze (or return the cached analysis of) the module at `context.path`. */
  static for(context: ChildContext): ModuleInfo | null {
    const info = ModuleInfo.analyze(context)
    if (recording !== undefined) {
      const { cacheKey, path } = context
      const entry = moduleInfoCache.get(cacheKey)
      record({
        cacheKey,
        path,
        entry: entry?.value === info ? entry : undefined,
      })
    }
    return info
  }

  private static analyze(context: ChildContext): ModuleInfo | null {
    const filepath = context.path
    const cacheKey = context.cacheKey

    let mtime: number | undefined
    const fileMtime = () => (mtime ??= statMtime(filepath))

    const cached = moduleInfoCache.get(cacheKey)
    if (cached) {
      if (cached.mtime === null) {
        return cached.value
      }
      if (cached.mtime === fileMtime()) {
        cached.checked = snapshot
        return cached.value
      }
      cached.stale = true
    }

    /**
     * Cache a content-derived result — including a negative one, so a file that
     * becomes analyzable (CommonJS rewritten as ESM, a syntax error fixed) is
     * picked up on its next mtime change instead of staying unanalyzable for
     * the life of the process. Skipped when the file cannot be stat'd, since
     * there is nothing to revalidate against.
     */
    const remember = (value: ModuleInfo | null) => {
      const stamp = fileMtime()
      if (stamp !== undefined) {
        moduleInfoCache.set(cacheKey, { mtime: stamp, value })
      }
      return value
    }

    if (
      !hasValidExtension(filepath, context) ||
      ignore(filepath, context, true)
    ) {
      // settings-derived, and settings are part of the cache key
      moduleInfoCache.set(cacheKey, { mtime: null, value: null })
      return null
    }

    let content: string
    try {
      content = fs.readFileSync(filepath, { encoding: 'utf8' })
    } catch {
      // the file vanished (or became unreadable) between resolution and
      // analysis — unanalyzable, and not cached: the failure may be transient
      return null
    }

    // Normalize once, above the route split, so both routes and every content
    // scan below see the same string ESLint would. `parse` strips the BOM
    // before parsing, so leaving it on shifted every lexer offset by one
    // against the AST's — which silently broke the `withLazyImported` join —
    // and made es-module-lexer misread the first statement outright.
    content = stripUnicodeBOM(content)

    if (isLexableModule(filepath, context)) {
      const lexed = lexModule(content, filepath)
      if (lexed != null) {
        if (lexed.format === 'script') {
          // CommonJS is unanalyzable to rules — same as the AST route below
          log('lexed as non-module script:', filepath)
          return remember(null)
        }
        log('lexed module:', filepath)
        const info = ModuleInfo.fromFacts(
          filepath,
          context,
          ModuleInfo.lexedToFacts(filepath, context, lexed),
          false,
        )
        info.maybeHasDeprecationDoc = hasDeprecationMarker(
          content,
          context.settings,
        )
        return remember(info)
      }
      // the lexers could not handle the file — fall back to the AST route
      log('lexer fallback to AST parse:', filepath)
    }

    // cheap prefilter: don't parse large CJS files that can't be modules
    if (!isMaybeUnambiguousModule(content)) {
      log('ignored path due to unambiguous regex:', filepath)
      return remember(null)
    }

    // Decided before parsing: a module with no deprecation marker can never
    // answer a doc query, so the analysis must not build the doc getters that
    // would pin its AST in this cache — nor ask the parser for the comments
    // and tokens they need. See `needDocs` on `analyzeAstModule`.
    const maybeHasDeprecationDoc = hasDeprecationMarker(
      content,
      context.settings,
    )

    const facts = analyzeAstModule(
      filepath,
      content,
      context,
      maybeHasDeprecationDoc,
    )
    if (facts == null) {
      log('ignored path due to ambiguous parse:', filepath)
      return remember(null)
    }

    const info = ModuleInfo.fromFacts(filepath, context, facts, true)
    info.maybeHasDeprecationDoc = maybeHasDeprecationDoc
    // an unreliable parse (no visitor keys) must not be cached
    return facts.cacheable ? remember(info) : info
  }

  /** Normalize lexer output to the facts shape the AST route produces. */
  private static lexedToFacts(
    filepath: string,
    context: ChildContext,
    lexed: LexedEsModule,
  ): AstModuleFacts {
    const resolvePath = (specifier: string) =>
      relative(specifier, filepath, context.settings, context) ?? null

    const ownExports: AstModuleFacts['ownExports'] = new Map()
    for (const name of lexed.ownExports) {
      const localName = lexed.localNames.get(name)
      ownExports.set(name, { ...(localName != null && { localName }) })
    }
    for (const {
      exported,
      specifier,
      isExpression,
    } of lexed.namespaceExports) {
      ownExports.set(exported, {
        namespaceTargetPath: resolvePath(specifier),
        ...(isExpression && { isExpression }),
      })
    }

    const reexports: AstModuleFacts['reexports'] = new Map()
    for (const { exported, local, specifier } of lexed.reexports) {
      const targetPath = resolvePath(specifier)
      reexports.set(exported, {
        local,
        targetPath,
        ...(hasBundlerQuery(specifier, targetPath, resolvePath) && {
          withBundlerQuery: true,
        }),
      })
    }

    const imports = new Map<string, ModuleImportDeclaration[]>()
    const starExports: AstModuleFacts['starExports'] = []
    let starReexportCount = 0
    for (const imp of lexed.imports) {
      const p = resolvePath(imp.specifier)
      if (imp.starReexport) {
        // also when it can't be resolved: such a target still exports
        starReexportCount += 1
        starExports.push({ targetPath: p })
      }
      if (p == null) {
        continue
      }
      const declaration: ModuleImportDeclaration = {
        source: { value: imp.specifier, loc: imp.loc },
        isOnlyImportingTypes: false,
        ...(imp.dynamic && { dynamic: true }),
      }
      const list = imports.get(p)
      if (list) {
        list.push(declaration)
      } else {
        imports.set(p, [declaration])
      }
    }

    return {
      format: lexed.format === 'module' ? 'Module' : 'ambiguous',
      cacheable: true,
      ownExports,
      reexports,
      starExports,
      // counted before the maps above dedup them, so a repeated export name
      // (TypeScript overloads, declaration merging) is not lost — see
      // `AstModuleFacts.exportCount`
      exportCount:
        lexed.ownExports.length +
        lexed.namespaceExports.length +
        lexed.reexports.length +
        starReexportCount,
      imports,
      defaultExportSourceName: lexed.defaultExportSourceName,
    }
  }

  /** Populate from extracted facts — the single factory for both routes. */
  private static fromFacts(
    filepath: string,
    context: ChildContext,
    facts: AstModuleFacts,
    builtFromAst: boolean,
  ): ModuleInfo {
    const info = new ModuleInfo(
      filepath,
      context,
      facts.format,
      facts.parseError,
    )
    info.builtFromAst = builtFromAst
    info.moduleDocGetter = facts.getModuleDoc
    info.defaultExportSourceName = facts.defaultExportSourceName
    info.surface = facts.surface
    info.exportCount = facts.exportCount
    // captured before the `esModuleInterop` synthesis below, so a default only
    // that block added is not mistaken for one the source declares
    info.hasSourceDefaultExport = facts.ownExports.has('default')

    // `null` for CommonJS, also when it was analyzed for a dynamic `import()`
    const resolveExports = (path: string) => {
      const target = info.resolvePath(path)
      return target?.hasUnknownExports ? null : target
    }

    const link = (
      local: string,
      targetPath: () => string | null | undefined,
      typeOnly: true | undefined,
    ): ModuleReexportRecord => ({
      local,
      resolveTarget: () => {
        const path = targetPath()
        return path == null ? null : resolveExports(path)
      },
      ...(typeOnly && { typeOnly }),
    })

    for (const [name, own] of facts.ownExports) {
      const { namespaceTargetPath: targetPath, alias } = own
      info.ownExports.set(name, {
        ...(own.getDoc && { getDoc: own.getDoc }),
        ...(own.inferred && { inferred: true }),
        ...(targetPath !== undefined && {
          getNamespace: () =>
            targetPath == null ? null : resolveExports(targetPath),
        }),
        ...(own.kind && { kind: own.kind }),
        ...(own.localName != null && { localName: own.localName }),
        ...(own.isExpression && { isExpression: true }),
        ...(own.typeOnly && { typeOnly: true }),
        ...(alias && {
          // resolved only when followed: just kind lookups do
          alias: link(
            alias.local,
            () =>
              relative(alias.specifier, filepath, context.settings, context),
            alias.typeOnly,
          ),
        }),
      })
    }

    // tsconfig `esModuleInterop` synthesizes a default export when anything is
    // exported and no default exists yet — applied here, once, for both routes
    if (
      info.ownExports.size > 0 &&
      !info.hasSourceDefaultExport &&
      (getTsconfigWithContext(context)?.compilerOptions?.esModuleInterop ??
        false)
    ) {
      info.ownExports.set('default', {})
    }

    for (const [name, reexport] of facts.reexports) {
      const { local, targetPath, typeOnly, withBundlerQuery } = reexport
      info.reexports.set(name, {
        ...link(local, () => (withBundlerQuery ? null : targetPath), typeOnly),
        targetPath,
      })
    }

    for (const { targetPath, typeOnly } of facts.starExports) {
      info.starExports.push({
        resolveTarget: () => {
          const target = targetPath == null ? null : resolveExports(targetPath)
          // a file with a syntax error may export any name
          return target?.parseError ? null : target
        },
        ...(typeOnly && { typeOnly }),
      })
    }

    if (facts.hasUnknownMembers) {
      // like an `export *` that cannot be analyzed: it may provide any name
      info.starExports.push({ resolveTarget: () => null })
    }

    for (const [p, declarations] of facts.imports) {
      info.imports.set(p, {
        resolve: () => info.resolvePath(p),
        declarations: new Set(
          // the lexer route cannot report bindings; recover them on demand
          builtFromAst
            ? declarations
            : declarations.map(d => withLazyImported(info, p, d)),
        ),
      })
    }

    return info
  }

  /**
   * @internal Own exported names (including `default` and names inferred
   *   from TS `export =` namespace analysis). Raw data for
   *   `module-exports.ts` and `resolve-exports.ts` — rules use the public
   *   queries.
   */
  readonly ownExports = new Map<string, ExportMeta>()
  /** @internal Re-exported names (`export { local as exported } from`). */
  readonly reexports = new Map<string, ModuleReexportRecord>()
  /**
   * @internal `export * from '...'` targets, lazily resolved; `typeOnly` for
   *   `export type * from`.
   */
  readonly starExports: Array<Omit<ModuleReexportRecord, 'local'>> = []
  /** @internal Imported modules, keyed by resolved path. */
  readonly imports = new Map<string, ModuleInfoImport>()

  /** @internal Lazily parse the module-level doc block (AST route only). */
  declare moduleDocGetter?: () => DocCommentBlock | undefined
  /** @internal The default export's declared name (both routes). */
  declare defaultExportSourceName?: DefaultExportSourceName
  /** @internal The barrel heuristic's surface (AST route only). */
  declare private surface?: ModuleSurface
  /**
   * @internal Runtime export entries the lexer reported — the barrel guard's
   *   upper bound on {@link surface}. See `AstModuleFacts.exportCount`.
   */
  declare exportCount?: number
  /**
   * @internal Whether the module's own source declares a default export,
   *   captured before `esModuleInterop` synthesizes one: the guard's
   *   "`export default { … }` may hide properties" exception keys off it.
   */
  declare hasSourceDefaultExport: boolean
  /**
   * @internal Fast path for `module-doc.ts`: whether the raw content
   *   mentions a deprecation marker at all — when it doesn't, doc queries
   *   answer `undefined` without any parsing.
   */
  declare maybeHasDeprecationDoc: boolean

  declare private builtFromAst?: boolean
  declare private astTwin?: ModuleInfo | null

  private constructor(
    /**
     * Absolute path of the analyzed module, with native path separators — the
     * same convention as `context.physicalFilename` and the resolvers, so rules
     * can compare and combine paths without normalization.
     */
    readonly path: string,
    /** @internal The context this analysis was built under. */
    readonly context: ChildContext,
    /**
     * @internal Module format: `'Module'` — unambiguously an ES module;
     *   `'ambiguous'` — could be either (rules that depend on exact export
     *   accounting should bail out). Single-rule consumer, exposed via
     *   `getModuleFormat`.
     */
    readonly format: 'ambiguous' | 'Module',
    /**
     * The parse error the analysis died on, as data. The core never reports:
     * rules own `context.report` (see `utils/report-module-parse-errors.ts`).
     */
    readonly parseError: ParseError | undefined,
  ) {}

  /**
   * Whether the module is only analyzed for its dynamic `import()` calls and
   * may be CommonJS, so that nothing is known about what it exports.
   */
  get hasUnknownExports(): boolean {
    return (
      this.parseError === undefined &&
      this.format === 'ambiguous' &&
      mayBeCommonJS(this)
    )
  }

  /** Whether the module exports anything at all (`export *` included). */
  get hasExports(): boolean {
    return memoize(this, 'hasExports', () => hasAnyExports(this))
  }

  /**
   * Whether an `export *` leads to a module that can't be analyzed (CommonJS,
   * ignored or missing), so the module may export more names than are known.
   */
  get hasUnresolvedStar(): boolean {
    return memoize(this, 'hasUnresolvedStar', () => reachesUnresolvedStar(this))
  }

  /**
   * True if `name` is exported by this module, expanding `export * from` (but
   * default exports must be explicitly re-exported).
   *
   * Memoized per name: `namespace` asks once per member access and
   * `no-named-as-default` once per specifier, and each miss walks the whole
   * `export *` graph.
   */
  hasExport(name: string): boolean {
    return memoize(this, `hasExport\0${name}`, () => hasExport(this, name))
  }

  /**
   * Look up an exported name, following re-export chains.
   *
   * @returns Tri-state: the export's {@link ExportMeta} when found, `null` when
   *   the export exists but resolves into an unanalyzable module, `undefined`
   *   when the module does not export `name`.
   */
  getExport(name: string): ExportMeta | null | undefined {
    return memoize(this, `getExport\0${name}`, () => {
      const found = lookupExport(this, name)
      return found == null ? found : found.meta
    })
  }

  /**
   * The module's dependencies, keyed by resolved path: direct imports _and_
   * re-exports (`export * from`, `export { … } from`, `export * as ns from`).
   * Each entry is plain edge data — the target module is analyzed only when
   * {@link ModuleInfoImport.resolve} is called.
   */
  getImports(): ReadonlyMap<string, ModuleInfoImport> {
    return this.imports
  }

  /**
   * The module's export/declaration surface — the shape the barrel heuristic
   * reads (`isBarrelFileSurface` in `utils/barrel-file.ts`).
   *
   * The AST route counted it during the walk it already performed, so no file
   * is read or parsed a second time. A lexer-analyzed module escalates to
   * {@link astAnalysis}, which parses the file once and memoizes the twin, so
   * repeated queries never re-parse.
   *
   * @returns `null` when the module could not be parsed.
   */
  getSurface(): ModuleSurface | null {
    if (this.builtFromAst) {
      return this.surface ?? null
    }
    return this.astAnalysis()?.surface ?? null
  }

  /**
   * @internal The declaration importing `path` whose specifier sits at `loc`.
   *   Used to join a lexed declaration to its AST twin — see
   *   {@link withLazyImported} for why location is the right key.
   */
  findImportDeclaration(
    path: string,
    loc: TSESTree.SourceLocation,
  ): ModuleImportDeclaration | undefined {
    const edge = this.imports.get(path)
    if (edge === undefined) {
      return
    }
    for (const declaration of edge.declarations) {
      const { start } = declaration.source.loc
      if (start.line === loc.start.line && start.column === loc.start.column) {
        return declaration
      }
    }
  }

  /** Analyze the module at an already-resolved path, under this context. */
  private resolvePath(path: string): ModuleInfo | null {
    return ModuleInfo.for(childContext(path, this.context))
  }

  /**
   * @internal Escalation to the AST route for data no lexer can produce: doc
   *   comments (`module-doc.ts`) and per-declaration import bindings
   *   ({@link withLazyImported}). Runs and memoizes one parse of this file.
   *
   *   Doc callers must check {@link maybeHasDeprecationDoc} first, as
   *   `module-doc.ts` does. An AST-built module without a marker returns
   *   itself carrying no doc getters — the analysis skipped them precisely
   *   because no doc can exist — so calling this unguarded would silently
   *   answer `undefined` rather than escalate.
   */
  astAnalysis(): ModuleInfo | null {
    if (this.builtFromAst) {
      return this
    }
    if (this.astTwin !== undefined) {
      return this.astTwin
    }

    let facts = null
    try {
      const content = fs.readFileSync(this.path, { encoding: 'utf8' })
      // The same rule `for` applies: only a module carrying a marker can
      // answer a doc query. Note this is deliberately *not* narrowed to the
      // caller's needs — an `imported` escalation wants no docs, but the twin
      // is memoized and shared, so building it docless would silently starve a
      // later doc query on the same module. One twin, with docs iff docs are
      // possible; the marker keeps that rare.
      facts = analyzeAstModule(
        this.path,
        content,
        this.context,
        this.maybeHasDeprecationDoc,
      )
    } catch {
      // unreadable file — nothing more to know
    }
    if (facts == null) {
      this.astTwin = null
      return null
    }

    const twin = ModuleInfo.fromFacts(this.path, this.context, facts, true)
    twin.maybeHasDeprecationDoc = this.maybeHasDeprecationDoc
    // An unreliable parse (no visitor keys) must not be memoized — the same
    // rule `for` applies to its own result. It matters more here: this
    // instance came from the lexer, so it *is* in `moduleInfoCache`, and a
    // twin pinned to it would outlive the parser problem for the whole
    // process instead of being retried on the next mtime change.
    if (facts.cacheable) {
      this.astTwin = twin
    }
    return twin
  }
}
