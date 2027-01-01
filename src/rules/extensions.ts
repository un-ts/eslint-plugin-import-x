import fs from 'node:fs'
import path from 'node:path'

import type { JSONSchema, TSESLint } from '@typescript-eslint/utils'
import { minimatch } from 'minimatch'
import type { MinimatchOptions } from 'minimatch'

import type { RuleContext } from '../types.js'
import {
  getFilePackageName,
  isBuiltIn,
  isExternalModule,
  isScoped,
  isTypeOnlyImportOrExport,
  createRule,
  moduleVisitor,
  resolve,
  parsePath,
  stringifyPath,
} from '../utils/index.js'

const dtsRe = /\.d\.[cm]?ts$/

// not every `name:`, because that can be an alias, too
const urlRe = /^(?:[a-z][\d+.a-z-]+:\/\/|(?:data|file):)/i

const runtimeExtensions = ['js', 'jsx', 'mjs', 'cjs'] as const

const modifierValues = ['always', 'ignorePackages', 'never'] as const

const modifierSchema = {
  type: 'string',
  enum: [...modifierValues],
} satisfies JSONSchema.JSONSchema4

const modifierByFileExtensionSchema = {
  type: 'object',
  patternProperties: { '.*': modifierSchema },
} satisfies JSONSchema.JSONSchema4

const properties = {
  type: 'object',
  properties: {
    pattern: modifierByFileExtensionSchema,
    ignorePackages: {
      type: 'boolean',
    },
    checkTypeImports: {
      type: 'boolean',
    },
    checkSelfReference: {
      type: 'boolean',
    },
    pathGroupOverrides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pattern: { type: 'string' },
          patternOptions: { type: 'object' },
          action: {
            type: 'string',
            enum: ['enforce', 'ignore'],
          },
        },
        additionalProperties: false,
        required: ['pattern', 'action'],
      },
    },
    fix: {
      type: 'boolean',
    },
  },
  additionalProperties: false,
} satisfies JSONSchema.JSONSchema4

export type Modifier = (typeof modifierValues)[number]

export type ModifierByFileExtension = Partial<Record<string, Modifier>>

export interface OptionsItemWithPatternProperty {
  ignorePackages?: boolean
  checkTypeImports?: boolean
  checkSelfReference?: boolean
  pattern: ModifierByFileExtension
  pathGroupOverrides?: PathGroupOverride[]
  fix?: boolean
}

export interface PathGroupOverride {
  pattern: string
  patternOptions?: Record<string, MinimatchOptions>
  action: 'enforce' | 'ignore'
}

export interface OptionsItemWithoutPatternProperty {
  ignorePackages?: boolean
  checkTypeImports?: boolean
  checkSelfReference?: boolean
  pathGroupOverrides?: PathGroupOverride[]
  fix?: boolean
}

export type Options =
  | []
  | [OptionsItemWithoutPatternProperty]
  | [OptionsItemWithPatternProperty]
  | [Modifier]
  | [Modifier, OptionsItemWithoutPatternProperty]
  | [Modifier, OptionsItemWithPatternProperty]
  | [Modifier, ModifierByFileExtension]
  | [ModifierByFileExtension]

export interface NormalizedOptions {
  defaultConfig?: Modifier
  pattern?: Record<string, Modifier>
  ignorePackages?: boolean
  checkTypeImports?: boolean
  checkSelfReference?: boolean
  pathGroupOverrides?: PathGroupOverride[]
  fix?: boolean
}

export type MessageId =
  'missing' | 'missingKnown' | 'unexpected' | 'addMissing' | 'removeUnexpected'

function buildProperties(context: RuleContext<MessageId, Options>) {
  const result: Required<NormalizedOptions> = {
    defaultConfig: 'never',
    pattern: {},
    ignorePackages: false,
    checkTypeImports: false,
    checkSelfReference: false,
    pathGroupOverrides: [],
    fix: false,
  }

  for (const obj of context.options) {
    // If this is a string, set defaultConfig to its value
    if (typeof obj === 'string') {
      result.defaultConfig = obj
      continue
    }

    if (typeof obj !== 'object' || !obj) {
      continue
    }

    if (obj.fix != null) {
      result.fix = Boolean(obj.fix)
    }

    // If this is not the new structure, transfer all props to result.pattern
    if (
      (!('pattern' in obj) || obj.pattern == null) &&
      obj.ignorePackages == null &&
      obj.checkTypeImports == null &&
      obj.checkSelfReference == null &&
      !Array.isArray(obj.pathGroupOverrides)
    ) {
      Object.assign(result.pattern, obj)
      continue
    }

    // If pattern is provided, transfer all props
    if ('pattern' in obj && obj.pattern != null) {
      Object.assign(result.pattern, obj.pattern)
    }

    // If ignorePackages is provided, transfer it to result
    if (typeof obj.ignorePackages === 'boolean') {
      result.ignorePackages = obj.ignorePackages
    }

    if (typeof obj.checkTypeImports === 'boolean') {
      result.checkTypeImports = obj.checkTypeImports
    }

    if (typeof obj.checkSelfReference === 'boolean') {
      result.checkSelfReference = obj.checkSelfReference
    }

    if (Array.isArray(obj.pathGroupOverrides)) {
      result.pathGroupOverrides = obj.pathGroupOverrides
    }
  }

  if (result.defaultConfig === 'ignorePackages') {
    result.defaultConfig = 'always'
    result.ignorePackages = true
  }

  return result
}

function isExternalRootModule(file: string) {
  if (file === '.' || file === '..') {
    return false
  }
  const slashCount = file.split('/').length - 1
  return slashCount === 0 || (isScoped(file) && slashCount <= 1)
}

function computeOverrideAction(
  pathGroupOverrides: PathGroupOverride[],
  path: string,
) {
  for (const {
    pattern,
    patternOptions = { nocomment: true },
    action,
  } of pathGroupOverrides) {
    if (minimatch(path, pattern, patternOptions)) {
      return action
    }
  }
}

/**
 * Appends an extension to an import path, using the directory index form when
 * the path ends with a slash or dot (e.g. `./dir/` → `./dir/index.js`).
 *
 * @param importPath - The import path to append the extension to.
 * @param extension - The extension without a leading dot.
 * @returns The import path with the extension appended.
 */
function appendExtension(importPath: string, extension: string) {
  return /([\\/]|[\\/]?\.?\.)$/.test(importPath)
    ? `${importPath.endsWith('/') ? importPath.slice(0, -1) : importPath}/index.${extension}`
    : `${importPath}.${extension}`
}

/**
 * Computes the import path a fix should use for a missing extension.
 *
 * `foo` resolving to `foo/index.js` is a directory import, while `foo.js` wins
 * over `foo/index.js` when both exist. For a resolved import, a rewrite is only
 * offered when it resolves back to the original file.
 *
 * @param importPath - The import path as written.
 * @param extension - The missing extension without a leading dot.
 * @param resolvedPath - The result of resolving the import path.
 * @param context - The rule context, used to verify rewritten paths.
 * @returns The pathname to use in a fix or suggestion, or an empty string.
 */
function computeFixedPathname(
  importPath: string,
  extension: string,
  resolvedPath: string | null | undefined,
  context: RuleContext,
) {
  if (!extension) {
    return ''
  }
  if (!resolvedPath) {
    return appendExtension(importPath, extension)
  }

  const indexPathname =
    path.basename(resolvedPath, `.${extension}`) === 'index'
      ? `${importPath.endsWith('/') ? importPath.slice(0, -1) : importPath}/index.${extension}`
      : ''
  if (indexPathname && resolve(indexPathname, context) === resolvedPath) {
    return indexPathname
  }

  const appendedPathname = appendExtension(importPath, extension)
  // An exports map can point `pkg/sub` at `dist/index.js`, and a rewrite may
  // resolve elsewhere or not at all. Only offer a rewrite that resolves to the
  // original file.
  return resolve(appendedPathname, context) === resolvedPath
    ? appendedPathname
    : ''
}

/**
 * Whether the resolved file is the import path with another extension, e.g.
 * `./foo.js` resolved to `foo.ts` (a resolver extension alias).
 *
 * @param importPath - The import path as written.
 * @param resolvedPath - The result of resolving the import path.
 * @returns Whether the resolved path is an extension alias of the import path.
 */
function isExtensionAlias(
  importPath: string,
  resolvedPath: string | null | undefined,
) {
  if (!resolvedPath) {
    return false
  }
  const importPathExtension = path.extname(importPath)
  const resolvedPathExtension = path.extname(resolvedPath)
  return (
    !!importPathExtension &&
    !!resolvedPathExtension &&
    importPathExtension !== resolvedPathExtension &&
    path.basename(importPath, importPathExtension) ===
      path.basename(resolvedPath, resolvedPathExtension)
  )
}

/**
 * Infers the extension of an unresolved import by probing the extensions the
 * rule explicitly requires.
 *
 * @param extension - The extension already derived from the resolved path, used
 *   as a fallback.
 * @param resolvedPath - The result of resolving the import path as-is.
 * @param candidates - The extensions the rule requires, without leading dots.
 * @param importPath - The import path as written, for extension aliases.
 * @param resolveCandidate - Resolves a candidate import path.
 * @returns The inferred extension and whether several candidates resolved.
 */
function inferExtension(
  extension: string,
  resolvedPath: string | null | undefined,
  candidates: readonly string[],
  importPath: string,
  resolveCandidate: (candidate: string) => string | null | undefined,
) {
  // An import path extension (including an alias) is authoritative.
  if (path.extname(importPath)) {
    return { extension, ambiguous: false }
  }
  const resolvedCandidates = candidates.filter(candidate => {
    const candidateResolved = resolveCandidate(candidate)
    if (!candidateResolved) {
      return false
    }
    // A resolved import must keep resolving to the same file.
    if (resolvedPath) {
      return (
        candidateResolved === resolvedPath &&
        hasRuntimeFile(resolvedPath, candidate)
      )
    }
    return (
      path.basename(candidateResolved).endsWith(`.${candidate}`) ||
      isExtensionAlias(
        appendExtension(importPath, candidate),
        candidateResolved,
      )
    )
  })
  return resolvedCandidates.length > 1
    ? { extension: '', ambiguous: true }
    : { extension: resolvedCandidates[0] || extension, ambiguous: false }
}

/**
 * Whether a candidate extension has a real file behind it. The TypeScript
 * resolver maps script extensions to a declaration file, so for one only a
 * runtime file next to it counts.
 */
function hasRuntimeFile(resolvedPath: string, candidate: string) {
  return (
    !dtsRe.test(resolvedPath) ||
    fs.existsSync(resolvedPath.replace(dtsRe, `.${candidate}`))
  )
}

/**
 * Whether a missing extension should be reported. An ambiguous extension is
 * always reported, even when the default modifier is `never`.
 */
function shouldReportMissing(
  ambiguous: boolean,
  extensionRequired: boolean,
  extensionForbidden: boolean,
) {
  return ambiguous || (extensionRequired && !extensionForbidden)
}

/**
 * Replaces the import path in a source string with a new import path.
 *
 * @param source - The original source string containing the import statement.
 * @param importPath - The new import path to replace the existing one.
 * @returns The updated source string with the replaced import path.
 */
function replaceImportPath(source: string, importPath: string) {
  return source.replace(
    /^(['"])(.+)\1$/,
    (_, quote: string) => `${quote}${importPath}${quote}`,
  )
}

export default createRule<Options, MessageId>({
  name: 'extensions',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description:
        'Ensure consistent use of file extension within the import path.',
    },
    fixable: 'code',
    hasSuggestions: true,
    schema: {
      anyOf: [
        {
          type: 'array',
          items: [modifierSchema],
          additionalItems: false,
        },
        {
          type: 'array',
          items: [modifierSchema, properties],
          additionalItems: false,
        },
        {
          type: 'array',
          items: [properties],
          additionalItems: false,
        },
        {
          type: 'array',
          items: [modifierSchema, modifierByFileExtensionSchema],
          additionalItems: false,
        },
        {
          type: 'array',
          items: [modifierByFileExtensionSchema],
          additionalItems: false,
        },
      ],
    },
    messages: {
      missing:
        'Missing file extension for "{{importPath}}", but it cannot be determined automatically. Add the extension manually or configure an import resolver.',
      missingKnown:
        'Missing file extension "{{extension}}" for "{{importPath}}"',
      unexpected:
        'Unexpected use of file extension "{{extension}}" for "{{importPath}}"',
      addMissing:
        'Add "{{extension}}" file extension from "{{importPath}}" into "{{fixedImportPath}}"',
      removeUnexpected:
        'Remove unexpected "{{extension}}" file extension from "{{importPath}}" into "{{fixedImportPath}}"',
    },
  },
  defaultOptions: [],
  create(context) {
    const props = buildProperties(context)

    function getModifier(extension: string) {
      return props.pattern[extension] || props.defaultConfig
    }

    function isUseOfExtensionRequired(extension: string, isPackage: boolean) {
      return (
        getModifier(extension) === 'always' &&
        (!props.ignorePackages || !isPackage)
      )
    }

    function isUseOfExtensionForbidden(extension: string) {
      return getModifier(extension) === 'never'
    }

    let ownPackageName: string | null | undefined

    // A package importing its own subpath export (`pkg/sub` from inside `pkg`)
    // resolves through its `exports` map without a `node_modules` hop, so it
    // is not classified as external.
    function isSelfReference(importPath: string) {
      if (!/^\w/.test(importPath)) {
        return false
      }
      if (ownPackageName === undefined) {
        ownPackageName = getFilePackageName(context.physicalFilename)
      }
      return importPath.split('/', 1)[0] === ownPackageName
    }

    function isResolvableWithoutExtension(file: string) {
      const extension = path.extname(file)
      const fileWithoutExtension = file.slice(0, -extension.length)
      const resolvedFileWithoutExtension = resolve(
        fileWithoutExtension,
        context,
      )
      return resolvedFileWithoutExtension === resolve(file, context)
    }

    return moduleVisitor(
      (source, node) => {
        // bail if the declaration doesn't have a source, e.g. "export { foo };", or if it's only partially typed like in an editor
        if (!source || !source.value) {
          return
        }

        const importPathWithQueryString = source.value

        // If not undefined, the user decided if rules are enforced on this import
        const overrideAction = computeOverrideAction(
          props.pathGroupOverrides || [],
          importPathWithQueryString,
        )

        if (overrideAction === 'ignore') {
          return
        }

        // don't enforce anything on builtins and URLs, a URL is never completed
        // with an extension
        if (
          !overrideAction &&
          (isBuiltIn(importPathWithQueryString, context.settings) ||
            urlRe.test(importPathWithQueryString))
        ) {
          return
        }

        const {
          pathname: importPath,
          query,
          hash,
        } = parsePath(importPathWithQueryString)

        // don't enforce in root external packages as they may have names with `.js`.
        // Like `import Decimal from decimal.js`)
        if (!overrideAction && isExternalRootModule(importPath)) {
          return
        }

        const resolvedPath = resolve(importPath, context)
        const resolvedToDts = !!resolvedPath && dtsRe.test(resolvedPath)

        // get extension from resolved path, or source value if unresolved.
        // for .d.ts/.d.mts/.d.cts and extension aliases, use the import path
        // extension instead.
        let extension = path
          .extname(
            resolvedToDts || isExtensionAlias(importPath, resolvedPath)
              ? importPath
              : resolvedPath || importPath,
          )
          .slice(1)

        // determine if this is a module
        const isPackage =
          isExternalModule(
            importPath,
            resolve(importPath, context)!,
            context,
          ) ||
          isScoped(importPath) ||
          (props.checkSelfReference && isSelfReference(importPath))

        // ignore type-only imports and exports, including inline `type` specifiers
        if (!props.checkTypeImports && isTypeOnlyImportOrExport(node)) {
          return
        }

        if (!extension || !importPath.endsWith(`.${extension}`)) {
          // A package subpath that resolves to a type declaration
          // (.d.ts/.d.mts/.d.cts) has no runtime extension to enforce — the
          // entry point is governed by the package's "exports" map
          // (e.g. `vitest/config`, `eslint/config`).
          if (resolvedToDts && !extension && isPackage) {
            return
          }
          // Probe the extensions the rule explicitly requires: an unresolved
          // import has no extension to read, and a resolved one may also be
          // reachable through a required alias (`.js` for a `.ts` file).
          // A resolved extension the config forbids, explicitly or through the
          // default, wins over that alias. An empty extension means unresolved,
          // which must still be probed.
          const inference =
            extension && isUseOfExtensionForbidden(extension)
              ? { extension, ambiguous: false }
              : inferExtension(
                  extension,
                  resolvedPath,
                  Object.keys(props.pattern).filter(candidate =>
                    isUseOfExtensionRequired(
                      candidate,
                      !overrideAction && isPackage,
                    ),
                  ),
                  importPath,
                  candidate =>
                    resolve(appendExtension(importPath, candidate), context),
                )
          // A resolved target with no extension has no runtime extension to
          // carry when inference found no required candidate with a runtime
          // file (#658). For a declaration file this branch is only reached
          // when the import path has no extension (its extension would be
          // authoritative otherwise); for a plain extensionless file the same
          // applies. A declaration file still needs an extension when a
          // runtime sibling exists, since that sibling carries it, but only if
          // the config requires the sibling's extension (#756).
          if (
            resolvedPath &&
            !extension &&
            !inference.ambiguous &&
            !inference.extension
          ) {
            const runtimeExtension =
              resolvedToDts &&
              runtimeExtensions.find(candidate =>
                hasRuntimeFile(resolvedPath, candidate),
              )
            if (
              !runtimeExtension ||
              !isUseOfExtensionRequired(runtimeExtension, isPackage)
            ) {
              return
            }
          }
          extension = inference.extension
          const extensionRequired = isUseOfExtensionRequired(
            extension,
            !overrideAction && isPackage,
          )
          const extensionForbidden = isUseOfExtensionForbidden(extension)
          if (
            shouldReportMissing(
              inference.ambiguous,
              extensionRequired,
              extensionForbidden,
            )
          ) {
            const fixedPathname = computeFixedPathname(
              importPath,
              extension,
              resolvedPath,
              context,
            )
            const fixedImportPath = fixedPathname
              ? stringifyPath({ pathname: fixedPathname, query, hash })
              : ''
            const fixOrSuggest = {
              fix(fixer: TSESLint.RuleFixer) {
                return fixer.replaceText(
                  source,
                  replaceImportPath(source.raw, fixedImportPath),
                )
              },
            }
            context.report({
              node: source,
              messageId: extension ? 'missingKnown' : 'missing',
              data: {
                extension,
                importPath: importPathWithQueryString,
              },
              ...(fixedImportPath &&
                (props.fix
                  ? fixOrSuggest
                  : {
                      suggest: [
                        {
                          ...fixOrSuggest,
                          messageId: 'addMissing',
                          data: {
                            extension,
                            importPath: importPathWithQueryString,
                            fixedImportPath,
                          },
                        },
                      ],
                    })),
            })
          }
        } else if (
          extension &&
          isUseOfExtensionForbidden(extension) &&
          isResolvableWithoutExtension(importPath)
        ) {
          const fixedPathname = importPath.slice(0, -(extension.length + 1))
          const isIndex = fixedPathname.endsWith('/index')
          const indexDirectoryPathname = isIndex
            ? fixedPathname.slice(0, -6)
            : fixedPathname
          const canShortenIndex =
            isIndex && resolve(indexDirectoryPathname, context) === resolvedPath
          const fixedImportPath = stringifyPath({
            pathname: canShortenIndex ? indexDirectoryPathname : fixedPathname,
            query,
            hash,
          })
          const fixOrSuggest = {
            fix(fixer: TSESLint.RuleFixer) {
              return fixer.replaceText(
                source,
                replaceImportPath(source.raw, fixedImportPath),
              )
            },
          }
          const commonSuggestion = {
            ...fixOrSuggest,
            messageId: 'removeUnexpected' as const,
            data: {
              extension,
              importPath: importPathWithQueryString,
              fixedImportPath,
            },
          }
          context.report({
            node: source,
            messageId: 'unexpected',
            data: {
              extension,
              importPath: importPathWithQueryString,
            },
            ...(props.fix
              ? fixOrSuggest
              : {
                  suggest: [
                    commonSuggestion,
                    canShortenIndex && {
                      ...commonSuggestion,
                      fix(fixer: TSESLint.RuleFixer) {
                        return fixer.replaceText(
                          source,
                          replaceImportPath(
                            source.raw,
                            stringifyPath({
                              pathname: fixedPathname,
                              query,
                              hash,
                            }),
                          ),
                        )
                      },
                      data: {
                        ...commonSuggestion.data,
                        fixedImportPath: stringifyPath({
                          pathname: fixedPathname,
                          query,
                          hash,
                        }),
                      },
                    },
                  ].filter(Boolean),
                }),
          })
        }
      },
      { commonjs: true },
    )
  },
})
