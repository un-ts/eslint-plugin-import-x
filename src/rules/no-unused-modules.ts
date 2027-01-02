/**
 * Ensures that modules contain exports and/or all modules are consumed within
 * other modules.
 */

import path from 'node:path'

import type { JSONSchema, TSESLint, TSESTree } from '@typescript-eslint/utils'
// eslint-disable-next-line import-x/default -- incorrect types , commonjs actually
import eslintUnsupportedApi from 'eslint/use-at-your-own-risk'
import type * as ESLint9UnsupportedApi from 'eslint9/use-at-your-own-risk'

function isESLint9UnsupportedApi(
  input: unknown,
): input is typeof ESLint9UnsupportedApi {
  return (
    typeof input === 'object' &&
    input !== null &&
    'shouldUseFlatConfig' in input &&
    'FileEnumerator' in input
  )
}

import {
  getExportKind,
  getOwnExportNames,
  getReexports,
  getStarExportPaths,
  mayExposeValue,
  ModuleInfo,
} from '../core/index.js'
import type { FileExtension, RuleContext } from '../types.js'
import {
  recursivePatternCapture,
  createRule,
  resolve,
  getFileExtensions,
  isInTSModuleBlock,
  isTypeOnlyImportOrExport,
  readPkgUp,
  visit,
  getValue,
  getImportTypeUsage,
} from '../utils/index.js'
import { listFiles } from '../utils/list-files-with-node-fs.js'
import type { FileEnumeratorApi } from '../utils/list-files-with-node-fs.js'

function listFilesUsingFileEnumerator(
  src: string[],
  extensions: FileExtension[],
): string[] {
  // ESLint 10 removes `FileEnumerator`
  const unsupportedApi: unknown = eslintUnsupportedApi
  return listFiles(
    src,
    extensions,
    isESLint9UnsupportedApi(unsupportedApi)
      ? (unsupportedApi as unknown as FileEnumeratorApi)
      : undefined,
  )
}

const DEFAULT = 'default'

// Internal keys of `exportList` and `importList`. Symbols rather than strings,
// so that no export name (e.g. `ImportDefaultSpecifier`) can collide with them
const DEFAULT_KEY = Symbol('default')
const NAMESPACE_KEY = Symbol('namespace')
const EXPORT_ALL_KEY = Symbol('export all')
// `EXPORT_ALL_KEY` records which files `export * from` this one, so the file's
// own `export *` statements are tracked under a separate key
const OWN_EXPORT_ALL_KEY = Symbol('own export all')

type ExportKey = string | symbol

const toKey = (name: string): ExportKey =>
  name === DEFAULT ? DEFAULT_KEY : name

function forEachDeclarationIdentifier(
  declaration: TSESTree.Node | null,
  cb: (name: string, isTypeExport: boolean) => void,
) {
  if (declaration) {
    const isTypeDeclaration =
      declaration.type === 'TSInterfaceDeclaration' ||
      declaration.type === 'TSTypeAliasDeclaration' ||
      declaration.type === 'TSEnumDeclaration'

    if (
      declaration.type === 'FunctionDeclaration' ||
      declaration.type === 'ClassDeclaration' ||
      isTypeDeclaration
    ) {
      cb(declaration.id!.name, isTypeDeclaration)
    } else if (declaration.type === 'VariableDeclaration') {
      for (const { id } of declaration.declarations) {
        if (id.type === 'ObjectPattern') {
          recursivePatternCapture(id, pattern => {
            if (pattern.type === 'Identifier') {
              cb(pattern.name, false)
            }
          })
        } else if (id.type === 'ArrayPattern') {
          for (const el of id.elements) {
            if (el?.type === 'Identifier') {
              cb(el.name, false)
            }
          }
        } else {
          cb(id.name, false)
        }
      }
    }
  }
}

/**
 * List of imports per file.
 *
 * Represented by a two-level Map to a Set of identifiers. The upper-level Map
 * keys are the paths to the modules containing the imports, while the
 * lower-level Map keys are the paths to the files which are being imported
 * from. Lastly, the Set of identifiers contains either names being imported or
 * one of the symbol keys listed above (e.g DEFAULT_KEY).
 *
 * For example, if we have a file named foo.js containing:
 *
 * `import { o2 } from './bar.js';`
 *
 * Then we will have a structure that looks like:
 *
 * `Map { 'foo.js' => Map { 'bar.js' => Set { 'o2' } } }`
 */
const importList = new Map<string, Map<string, Set<ExportKey>>>()

/**
 * List of exports per file.
 *
 * Represented by a two-level Map to an object of metadata. The upper-level Map
 * keys are the paths to the modules containing the exports, while the
 * lower-level Map keys are the specific identifiers or symbol keys being
 * exported. The leaf-level metadata object at the moment only contains a
 * `whereUsed` property, which contains a Set of paths to modules that import
 * the name.
 *
 * For example, if we have a file named bar.js containing the following exports:
 *
 * `const o2 = 'bar'; export { o2 };`
 *
 * And a file named foo.js containing the following import:
 *
 * `import { o2 } from './bar.js';`
 *
 * Then we will have a structure that looks like:
 *
 * `Map { 'bar.js' => Map { 'o2' => { whereUsed: Set { 'foo.js' } } } }`
 */
const exportList = new Map<string, Map<ExportKey, { whereUsed: Set<string> }>>()

const ignoredFiles = new Set()
const filesOutsideSrc = new Set()

const isNodeModule = (path: string) => /([/\\])(node_modules)\1/.test(path)

/**
 * Read all files matching the patterns in src and ignoreExports
 *
 * Return all files matching src pattern, which are not matching the
 * ignoreExports pattern
 */
const resolveFiles = (
  src: string[],
  ignoreExports: string[],
  context: RuleContext,
) => {
  const extensions = [...getFileExtensions(context.settings)]

  const srcFileList = listFilesUsingFileEnumerator(src, extensions)

  // prepare list of ignored files
  for (const filename of listFilesUsingFileEnumerator(
    ignoreExports,
    extensions,
  )) {
    ignoredFiles.add(filename)
  }

  // prepare list of source files, don't consider files from node_modules

  return new Set(srcFileList.filter(filename => !isNodeModule(filename)))
}

/**
 * Parse all source files and build up 2 maps containing the existing imports
 * and exports
 */
const prepareImportsAndExports = (
  srcFiles: Set<string>,
  context: RuleContext,
) => {
  const exportAll = new Map<string, Set<string>>()
  for (const file of srcFiles) {
    const exports = new Map<ExportKey, { whereUsed: Set<string> }>()
    const imports = new Map<string, Set<ExportKey>>()
    const currentExports = ModuleInfo.get(file, context)
    if (currentExports) {
      // star-export paths === export * from
      exportAll.set(file, new Set(getStarExportPaths(currentExports)))

      for (const [key, value] of getReexports(currentExports)) {
        exports.set(toKey(key), { whereUsed: new Set() })
        const reexportPath = value.resolveTarget()?.path
        if (!reexportPath) {
          continue
        }
        let localImport = imports.get(reexportPath)
        const currentValue = toKey(value.local)
        localImport = new Set(
          localImport === undefined
            ? [currentValue]
            : [...localImport, currentValue],
        )
        imports.set(reexportPath, localImport)
      }

      // `export * as ns from` consumes its source like a namespace import
      for (const key of getOwnExportNames(currentExports)) {
        const namespacePath = currentExports
          .getExport(key)
          ?.getNamespace?.()?.path
        if (namespacePath) {
          const localImport = imports.get(namespacePath) ?? new Set()
          localImport.add(NAMESPACE_KEY)
          imports.set(namespacePath, localImport)
        }
      }

      for (const [key, value] of currentExports.getImports()) {
        if (isNodeModule(key)) {
          continue
        }
        const localImport = imports.get(key) || new Set()
        for (const { imported } of value.declarations) {
          if (!imported) {
            continue
          }
          for (const name of imported.names) {
            localImport.add(toKey(name))
          }
          if (imported.default) {
            localImport.add(DEFAULT_KEY)
          }
          if (imported.namespace) {
            localImport.add(NAMESPACE_KEY)
          }
        }
        imports.set(key, localImport)
      }

      for (const { path, name } of currentExports.importTypes) {
        if (isNodeModule(path)) {
          continue
        }
        const localImport = imports.get(path) || new Set()
        localImport.add(name === undefined ? NAMESPACE_KEY : toKey(name))
        imports.set(path, localImport)
      }
      importList.set(file, imports)

      // build up export list only, if file is not ignored
      if (ignoredFiles.has(file)) {
        continue
      }
      for (const key of getOwnExportNames(currentExports)) {
        exports.set(toKey(key), { whereUsed: new Set() })
      }
    }
    exports.set(EXPORT_ALL_KEY, { whereUsed: new Set() })
    exports.set(NAMESPACE_KEY, { whereUsed: new Set() })
    exportList.set(file, exports)
  }
  for (const [key, value] of exportAll) {
    for (const val of value) {
      const currentExports = exportList.get(val)
      if (currentExports) {
        const currentExport = currentExports.get(EXPORT_ALL_KEY)
        currentExport!.whereUsed.add(key)
      }
    }
  }
}

/**
 * Traverse through all imports and add the respective path to the
 * whereUsed-list of the corresponding export
 */
const determineUsage = () => {
  for (const [listKey, listValue] of importList) {
    for (const [key, value] of listValue.entries()) {
      const exports = exportList.get(key)
      if (exports !== undefined) {
        for (const currentImport of value) {
          const exportStatement = exports.get(currentImport)
          if (exportStatement !== undefined) {
            const { whereUsed } = exportStatement
            whereUsed.add(listKey)
            exports.set(currentImport, { whereUsed })
          }
        }
      }
    }
  }
}

/**
 * Prepare the lists of existing imports and exports - should only be executed
 * once at the start of a new eslint run
 */
let srcFiles: Set<string>
let lastPrepareKey: string

const doPreparation = (
  src: string[],
  ignoreExports: string[],
  context: RuleContext,
) => {
  const prepareKey = JSON.stringify({
    src: src.sort(),
    ignoreExports: (ignoreExports || []).sort(),
    extensions: [...getFileExtensions(context.settings)].sort(),
  })
  if (prepareKey === lastPrepareKey) {
    return
  }

  importList.clear()
  exportList.clear()
  ignoredFiles.clear()
  filesOutsideSrc.clear()

  srcFiles = resolveFiles(src, ignoreExports, context)
  prepareImportsAndExports(srcFiles, context)
  determineUsage()
  lastPrepareKey = prepareKey
}

const newNamespaceImportExists = (specifiers: TSESTree.Node[]) =>
  specifiers.some(({ type }) => type === 'ImportNamespaceSpecifier')

const newDefaultImportExists = (specifiers: TSESTree.Node[]) =>
  specifiers.some(({ type }) => type === 'ImportDefaultSpecifier')

const fileIsInPkg = (file: string) => {
  const { pkg, path: pkgPath } = readPkgUp({ cwd: file })

  if (!pkg) {
    return false
  }

  if (pkg.private === true) {
    return false
  }

  const basePath = path.dirname(pkgPath)

  const checkPkgFieldString = (pkgField: string) => {
    if (path.join(basePath, pkgField) === file) {
      return true
    }
  }

  const checkPkgFieldObject = (
    pkgField: string | Partial<Record<string, string | false>>,
  ) => {
    const pkgFieldFiles = Object.values(pkgField).flatMap(value =>
      typeof value === 'boolean' ? [] : path.join(basePath, value!),
    )

    if (pkgFieldFiles.includes(file)) {
      return true
    }
  }
  const checkPkgField = (
    pkgField: string | Partial<Record<string, string | false>>,
  ) => {
    if (typeof pkgField === 'string') {
      return checkPkgFieldString(pkgField)
    }

    if (typeof pkgField === 'object') {
      return checkPkgFieldObject(pkgField)
    }
  }

  if (pkg.bin && checkPkgField(pkg.bin)) {
    return true
  }

  if (pkg.browser && checkPkgField(pkg.browser)) {
    return true
  }

  if (pkg.main && checkPkgFieldString(pkg.main)) {
    return true
  }

  return false
}

export interface Options {
  src?: string[]
  ignoreExports?: string[]
  missingExports?: boolean
  unusedExports?: boolean
  ignoreUnusedTypeExports?: boolean
  /** @deprecated No longer has any effect */
  suppressMissingFileEnumeratorAPIWarning?: boolean
}

type MessageId = 'notFound' | 'unused'

const SHARED_OPTIONS_SCHEMA_PROPERTIES = {
  src: {
    description: 'files/paths to be analyzed (only for unused exports)',
    type: 'array',
    uniqueItems: true,
    items: {
      type: 'string',
      minLength: 1,
    },
  },
  ignoreExports: {
    description:
      'files/paths for which unused exports will not be reported (e.g module entry points)',
    type: 'array',
    uniqueItems: true,
    items: {
      type: 'string',
      minLength: 1,
    },
  },
  missingExports: {
    description: 'report modules without any exports',
    type: 'boolean',
  },
  unusedExports: {
    description: 'report exports without any usage',
    type: 'boolean',
  },
  ignoreUnusedTypeExports: {
    description: 'ignore type exports without any usage',
    type: 'boolean',
  },
  suppressMissingFileEnumeratorAPIWarning: {
    description: 'deprecated, no longer has any effect',
    type: 'boolean',
  },
} satisfies JSONSchema.JSONSchema4ObjectSchema['properties']

export default createRule<Options[], MessageId>({
  name: 'no-unused-modules',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Helpful warnings',
      description:
        'Forbid modules without exports, or exports without matching import in another module.',
    },
    schema: [
      {
        anyOf: [
          {
            type: 'object',
            properties: {
              ...SHARED_OPTIONS_SCHEMA_PROPERTIES,
              src: {
                ...SHARED_OPTIONS_SCHEMA_PROPERTIES.src,
                minItems: 1,
              },
            },
            required: ['unusedExports'],
            additionalProperties: false,
          },
          {
            type: 'object',
            properties: SHARED_OPTIONS_SCHEMA_PROPERTIES,
            required: ['missingExports'],
            additionalProperties: false,
          },
        ],
      },
    ],
    messages: {
      notFound: 'No exports found',
      unused: "exported declaration '{{value}}' not used within other modules",
    },
  },
  defaultOptions: [],
  create(context) {
    const {
      src = [process.cwd()],
      ignoreExports = [],
      missingExports,
      unusedExports,
      ignoreUnusedTypeExports,
    } = context.options[0] || {}

    if (unusedExports) {
      doPreparation(src, ignoreExports, context)
    }

    const filename = context.physicalFilename

    // `export = Foo` exports every member of the top-level `namespace Foo`,
    // so those members are exports of the file after all.
    const exportEqualsNames = new Set<string>()
    for (const statement of context.sourceCode.ast.body) {
      if (
        statement.type === 'TSExportAssignment' &&
        statement.expression.type === 'Identifier'
      ) {
        exportEqualsNames.add(statement.expression.name)
      }
    }

    const isExportEqualsMember = (node: TSESTree.Node) => {
      const block = node.parent
      if (block?.type !== 'TSModuleBlock') {
        return false
      }
      const namespace = block.parent
      return (
        namespace?.type === 'TSModuleDeclaration' &&
        namespace.parent?.type === 'Program' &&
        namespace.id.type === 'Identifier' &&
        exportEqualsNames.has(namespace.id.name)
      )
    }
    const isExportedFromFile = (node: TSESTree.Node) =>
      !isInTSModuleBlock(node) || isExportEqualsMember(node)

    const resolvesToType = (specifier: string, name: string) => {
      const target = resolve(specifier, context)
      if (target == null) {
        return false
      }
      // analyze the resolved target directly: resolving the absolute path again
      // could pick a different module or fail for resolvers that expect the
      // original specifier
      const info = ModuleInfo.getResolved(target, context)
      return (
        info != null &&
        getExportKind(info, name, false) === 'type' &&
        // an unanalyzable `export *` may still expose a value of this name
        !mayExposeValue(info, name)
      )
    }

    const isTypeOnlyDefinition = (def: TSESLint.Scope.Definition) => {
      if (
        def.node.type === 'TSInterfaceDeclaration' ||
        def.node.type === 'TSTypeAliasDeclaration'
      ) {
        return true
      }
      if (def.type !== 'ImportBinding') {
        return false
      }
      if (def.node.type === 'TSImportEqualsDeclaration') {
        return isTypeOnlyImportOrExport(def.node)
      }
      const importDecl = def.parent
      if (importDecl.type !== 'ImportDeclaration') {
        return false
      }
      if (
        isTypeOnlyImportOrExport(importDecl) ||
        isTypeOnlyImportOrExport(def.node)
      ) {
        return true
      }
      const importedName =
        def.node.type === 'ImportDefaultSpecifier'
          ? 'default'
          : def.node.type === 'ImportSpecifier'
            ? getValue(def.node.imported)
            : undefined
      return (
        importedName !== undefined &&
        resolvesToType(importDecl.source.value, importedName)
      )
    }

    // What the exported binding is: a type declaration, or a type imported
    // through a value import, is a type export even without `type` syntax.
    // A name that also has a value definition (`type T = …; const T = …`) is a
    // value export.
    const isTypeExportName = (
      specifier: TSESTree.ExportSpecifier,
      source: TSESTree.StringLiteral | null,
    ) => {
      if (!unusedExports || !ignoreUnusedTypeExports) {
        return false
      }
      if (source != null) {
        return resolvesToType(source.value, getValue(specifier.local))
      }
      const name = getValue(specifier.local)
      const variable = context.sourceCode.getScope(specifier).set.get(name)
      return (
        variable != null &&
        variable.defs.length > 0 &&
        variable.defs.every(isTypeOnlyDefinition)
      )
    }

    const checkExportPresence = (node: TSESTree.Program) => {
      if (!missingExports) {
        return
      }

      if (ignoreUnusedTypeExports) {
        return
      }

      if (ignoredFiles.has(filename)) {
        return
      }

      const exportCount = exportList.get(filename)!
      const exportAll = exportCount.get(EXPORT_ALL_KEY)!
      const namespaceImports = exportCount.get(NAMESPACE_KEY)!

      exportCount.delete(EXPORT_ALL_KEY)
      exportCount.delete(NAMESPACE_KEY)
      if (exportCount.size === 0) {
        // node.body[0] === 'undefined' only happens, if everything is commented out in the file
        // being linted
        context.report({
          node: node.body[0] ?? node,
          messageId: 'notFound',
        })
      }
      exportCount.set(EXPORT_ALL_KEY, exportAll)
      exportCount.set(NAMESPACE_KEY, namespaceImports)
    }

    const checkUsage = (
      node: TSESTree.Node,
      exportedValue: string,
      isTypeExport: boolean,
    ) => {
      if (!unusedExports) {
        return
      }

      if (isTypeExport && ignoreUnusedTypeExports) {
        return
      }

      if (ignoredFiles.has(filename)) {
        return
      }

      if (fileIsInPkg(filename)) {
        return
      }

      if (filesOutsideSrc.has(filename)) {
        return
      }

      // make sure file to be linted is included in source files
      if (!srcFiles.has(filename)) {
        srcFiles = resolveFiles(src, ignoreExports, context)
        if (!srcFiles.has(filename)) {
          filesOutsideSrc.add(filename)
          return
        }
      }

      const exports = exportList.get(filename)

      if (!exports) {
        console.error(
          `file \`${filename}\` has no exports. Please update to the latest, and if it still happens, report this on https://github.com/import-js/eslint-plugin-import/issues/2866!`,
        )
        return
      }

      const exportsKey = toKey(exportedValue)

      // special case: export * from
      const exportAll = exports.get(EXPORT_ALL_KEY)
      if (
        exportAll !== undefined &&
        exportsKey !== DEFAULT_KEY &&
        exportAll.whereUsed.size > 0
      ) {
        return
      }

      // special case: namespace import
      const namespaceImports = exports.get(NAMESPACE_KEY)
      if (
        namespaceImports !== undefined &&
        namespaceImports.whereUsed.size > 0
      ) {
        return
      }

      const exportStatement = exports.get(exportsKey)

      if (exportStatement === undefined) {
        context.report({
          node,
          messageId: 'unused',
          data: {
            value: exportedValue,
          },
        })
      } else {
        if (exportStatement.whereUsed.size === 0) {
          context.report({
            node,
            messageId: 'unused',
            data: {
              value: exportedValue,
            },
          })
        }
      }
    }

    /**
     * Only useful for tools like vscode-eslint
     *
     * Update lists of existing exports during runtime
     */
    const updateExportUsage = (node: TSESTree.Program) => {
      if (ignoredFiles.has(filename)) {
        return
      }

      // new module has been created during runtime
      // include it in further processing
      const exports =
        exportList.get(filename) ??
        new Map<ExportKey, { whereUsed: Set<string> }>()

      const newExports = new Map<ExportKey, { whereUsed: Set<string> }>()
      const newExportIdentifiers = new Set<ExportKey>()

      for (const s of node.body) {
        if (s.type === 'ExportDefaultDeclaration') {
          newExportIdentifiers.add(DEFAULT_KEY)
        }
        if (s.type === 'ExportNamedDeclaration') {
          for (const specifier of s.specifiers) {
            if (specifier.exported) {
              newExportIdentifiers.add(toKey(getValue(specifier.exported)))
            }
          }
          forEachDeclarationIdentifier(s.declaration!, name => {
            newExportIdentifiers.add(name)
          })
        }
        if (s.type === 'ExportAllDeclaration') {
          if (s.exported) {
            newExportIdentifiers.add(toKey(getValue(s.exported)))
          } else {
            newExportIdentifiers.add(OWN_EXPORT_ALL_KEY)
          }
        }
      }

      // old exports exist within list of new exports identifiers: add to map of new exports
      for (const [key, value] of exports.entries()) {
        if (newExportIdentifiers.has(key)) {
          newExports.set(key, value)
        }
      }

      // new export identifiers added: add to map of new exports
      for (const key of newExportIdentifiers) {
        if (!exports.has(key)) {
          newExports.set(key, { whereUsed: new Set() })
        }
      }

      // preserve information about namespace imports
      const exportAll = exports.get(EXPORT_ALL_KEY)!
      const namespaceImports = exports.get(NAMESPACE_KEY) ?? {
        whereUsed: new Set(),
      }

      newExports.set(EXPORT_ALL_KEY, exportAll)
      newExports.set(NAMESPACE_KEY, namespaceImports)
      exportList.set(filename, newExports)
    }

    /**
     * Only useful for tools like vscode-eslint
     *
     * Update lists of existing imports during runtime
     */
    const updateImportUsage = (node: TSESTree.Program) => {
      if (!unusedExports) {
        return
      }

      const oldImportPaths =
        importList.get(filename) ?? new Map<string, Set<ExportKey>>()

      const oldNamespaceImports = new Set<string>()
      const newNamespaceImports = new Set<string>()

      const oldExportAll = new Set<string>()
      const newExportAll = new Set<string>()

      const oldDefaultImports = new Set<string>()
      const newDefaultImports = new Set<string>()

      const oldImports = new Map<string, string>()
      const newImports = new Map<string, string>()
      for (const [key, value] of oldImportPaths.entries()) {
        if (value.has(EXPORT_ALL_KEY)) {
          oldExportAll.add(key)
        }
        if (value.has(NAMESPACE_KEY)) {
          oldNamespaceImports.add(key)
        }
        if (value.has(DEFAULT_KEY)) {
          oldDefaultImports.add(key)
        }
        for (const val of value) {
          if (typeof val === 'string') {
            oldImports.set(val, key)
          }
        }
      }

      function processDynamicImport(source: TSESTree.Node) {
        if (source.type !== 'Literal' || typeof source.value !== 'string') {
          return null
        }
        const p = resolve(source.value, context)
        if (p == null) {
          return null
        }
        newNamespaceImports.add(p)
      }

      // `node` is the current file's Program as parsed by ESLint itself, so
      // ESLint's own visitor keys are the matching ones
      visit(node, context.sourceCode.visitorKeys, {
        ImportExpression(child) {
          processDynamicImport((child as TSESTree.ImportExpression).source)
        },
        TSImportType(child) {
          const usage = getImportTypeUsage(child as TSESTree.TSImportType)
          if (usage === undefined) {
            return
          }
          const p = resolve(usage.source.value, context)
          if (p == null || isNodeModule(p)) {
            return
          }
          if (usage.name === undefined) {
            newNamespaceImports.add(p)
          } else if (usage.name === DEFAULT) {
            newDefaultImports.add(p)
          } else {
            newImports.set(usage.name, p)
          }
        },
        CallExpression(child_) {
          const child = child_ as TSESTree.CallExpression
          // @ts-expect-error - legacy parser type
          if (child.callee.type === 'Import') {
            processDynamicImport(child.arguments[0])
          }
        },
      })

      for (const astNode of node.body) {
        let resolvedPath: string | null | undefined

        // support for export { value } from 'module'
        if (astNode.type === 'ExportNamedDeclaration' && astNode.source) {
          resolvedPath = resolve(
            astNode.source.raw.replaceAll(/('|")/g, ''),
            context,
          )
          for (const specifier of astNode.specifiers) {
            const name = getValue(specifier.local)
            if (name === DEFAULT) {
              newDefaultImports.add(resolvedPath!)
            } else {
              newImports.set(name, resolvedPath!)
            }
          }
        }

        if (astNode.type === 'ExportAllDeclaration') {
          resolvedPath = resolve(
            astNode.source.raw.replaceAll(/('|")/g, ''),
            context,
          )
          if (astNode.exported) {
            newNamespaceImports.add(resolvedPath!)
          } else {
            newExportAll.add(resolvedPath!)
          }
        }

        if (astNode.type === 'ImportDeclaration') {
          resolvedPath = resolve(
            astNode.source.raw.replaceAll(/('|")/g, ''),
            context,
          )
          if (!resolvedPath) {
            continue
          }

          if (isNodeModule(resolvedPath)) {
            continue
          }

          if (newNamespaceImportExists(astNode.specifiers)) {
            newNamespaceImports.add(resolvedPath)
          }

          if (newDefaultImportExists(astNode.specifiers)) {
            newDefaultImports.add(resolvedPath)
          }

          for (const specifier of astNode.specifiers.filter(
            specifier =>
              specifier.type !== 'ImportDefaultSpecifier' &&
              specifier.type !== 'ImportNamespaceSpecifier',
          )) {
            if ('imported' in specifier) {
              const name = getValue(specifier.imported)
              if (name === DEFAULT) {
                newDefaultImports.add(resolvedPath)
              } else {
                newImports.set(name, resolvedPath)
              }
            }
          }
        }
      }

      for (const value of newExportAll) {
        if (!oldExportAll.has(value)) {
          const imports = oldImportPaths.get(value) ?? new Set()
          imports.add(EXPORT_ALL_KEY)
          oldImportPaths.set(value, imports)

          let exports = exportList.get(value)
          let currentExport: { whereUsed: Set<string> } | undefined
          if (exports === undefined) {
            exports = new Map()
            exportList.set(value, exports)
          } else {
            currentExport = exports.get(EXPORT_ALL_KEY)
          }

          if (currentExport === undefined) {
            const whereUsed = new Set<string>()
            whereUsed.add(filename)
            exports.set(EXPORT_ALL_KEY, { whereUsed })
          } else {
            currentExport.whereUsed.add(filename)
          }
        }
      }

      for (const value of oldExportAll) {
        if (!newExportAll.has(value)) {
          const imports = oldImportPaths.get(value)!
          imports.delete(EXPORT_ALL_KEY)

          const exports = exportList.get(value)
          if (exports !== undefined) {
            const currentExport = exports.get(EXPORT_ALL_KEY)
            if (currentExport !== undefined) {
              currentExport.whereUsed.delete(filename)
            }
          }
        }
      }

      for (const value of newDefaultImports) {
        if (!oldDefaultImports.has(value)) {
          let imports = oldImportPaths.get(value)
          if (imports === undefined) {
            imports = new Set()
          }
          imports.add(DEFAULT_KEY)
          oldImportPaths.set(value, imports)

          let exports = exportList.get(value)
          let currentExport
          if (exports === undefined) {
            exports = new Map()
            exportList.set(value, exports)
          } else {
            currentExport = exports.get(DEFAULT_KEY)
          }

          if (currentExport === undefined) {
            const whereUsed = new Set<string>()
            whereUsed.add(filename)
            exports.set(DEFAULT_KEY, { whereUsed })
          } else {
            currentExport.whereUsed.add(filename)
          }
        }
      }

      for (const value of oldDefaultImports) {
        if (!newDefaultImports.has(value)) {
          const imports = oldImportPaths.get(value)!
          imports.delete(DEFAULT_KEY)

          const exports = exportList.get(value)
          if (exports !== undefined) {
            const currentExport = exports.get(DEFAULT_KEY)
            if (currentExport !== undefined) {
              currentExport.whereUsed.delete(filename)
            }
          }
        }
      }

      for (const value of newNamespaceImports) {
        if (!oldNamespaceImports.has(value)) {
          let imports = oldImportPaths.get(value)
          if (imports === undefined) {
            imports = new Set()
          }
          imports.add(NAMESPACE_KEY)
          oldImportPaths.set(value, imports)

          let exports = exportList.get(value)
          let currentExport
          if (exports === undefined) {
            exports = new Map()
            exportList.set(value, exports)
          } else {
            currentExport = exports.get(NAMESPACE_KEY)
          }

          if (currentExport === undefined) {
            const whereUsed = new Set<string>()
            whereUsed.add(filename)
            exports.set(NAMESPACE_KEY, { whereUsed })
          } else {
            currentExport.whereUsed.add(filename)
          }
        }
      }

      for (const value of oldNamespaceImports) {
        if (!newNamespaceImports.has(value)) {
          const imports = oldImportPaths.get(value)!
          imports.delete(NAMESPACE_KEY)

          const exports = exportList.get(value)
          if (exports !== undefined) {
            const currentExport = exports.get(NAMESPACE_KEY)
            if (currentExport !== undefined) {
              currentExport.whereUsed.delete(filename)
            }
          }
        }
      }

      for (const [key, value] of newImports) {
        if (!oldImports.has(key)) {
          let imports = oldImportPaths.get(value)
          if (imports === undefined) {
            imports = new Set()
          }
          imports.add(key)
          oldImportPaths.set(value, imports)

          let exports = exportList.get(value)
          let currentExport
          if (exports === undefined) {
            exports = new Map()
            exportList.set(value, exports)
          } else {
            currentExport = exports.get(key)
          }

          if (currentExport === undefined) {
            const whereUsed = new Set<string>()
            whereUsed.add(filename)
            exports.set(key, { whereUsed })
          } else {
            currentExport.whereUsed.add(filename)
          }
        }
      }

      for (const [key, value] of oldImports) {
        if (!newImports.has(key)) {
          const imports = oldImportPaths.get(value)!
          imports.delete(key)

          const exports = exportList.get(value)
          if (exports !== undefined) {
            const currentExport = exports.get(key)
            if (currentExport !== undefined) {
              currentExport.whereUsed.delete(filename)
            }
          }
        }
      }
    }

    return {
      'Program:exit'(node: TSESTree.Program) {
        updateExportUsage(node)
        updateImportUsage(node)
        checkExportPresence(node)
      },
      ExportDefaultDeclaration(node) {
        if (!isExportedFromFile(node)) {
          return
        }

        checkUsage(
          node,
          DEFAULT,
          node.declaration.type === 'TSInterfaceDeclaration',
        )
      },
      ExportAllDeclaration(node) {
        if (node.exported && isExportedFromFile(node)) {
          checkUsage(node, getValue(node.exported), node.exportKind === 'type')
        }
      },
      ExportNamedDeclaration(node) {
        if (!isExportedFromFile(node)) {
          return
        }

        for (const specifier of node.specifiers) {
          const exported = getValue(specifier.exported)
          checkUsage(
            specifier,
            exported,
            // `export type { T }`, `export { type T }`, or a binding that is a
            // type: `interface T {}; export { T }`
            node.exportKind === 'type' ||
              specifier.exportKind === 'type' ||
              isTypeExportName(specifier, node.source),
          )
        }
        forEachDeclarationIdentifier(node.declaration, (name, isTypeExport) => {
          checkUsage(node, name, isTypeExport)
        })
      },
    }
  },
})
