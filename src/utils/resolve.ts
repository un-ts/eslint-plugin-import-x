import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { setRuleContext } from 'eslint-import-context'
import { stableHash } from 'stable-hash-x'

import { createNodeResolver } from '../node-resolver.js'
import type { NodeResolver } from '../node-resolver.js'
import { cjsRequire } from '../require.js'
import type {
  ChildContext,
  LegacyResolver,
  NewResolver,
  NodeResolverOptions,
  NormalizedCacheSettings,
  PluginSettings,
  RuleContext,
} from '../types.js'

import { arraify } from './arraify.js'
import { hashId, makeContextCacheKey } from './child-context.js'
import { isExternalLookingName } from './import-type.js'
import {
  LEGACY_NODE_RESOLVERS,
  normalizeConfigResolvers,
  resolveWithLegacyResolver,
} from './legacy-resolver-settings.js'
import { ModuleCache } from './module-cache.js'

const importMetaUrl = import.meta.url

const _filename = importMetaUrl
  ? fileURLToPath(importMetaUrl)
  : /* istanbul ignore next */ __filename
const _dirname = path.dirname(_filename)

export const CASE_SENSITIVE_FS = !fs.existsSync(
  path.resolve(
    _dirname,
    path.basename(_filename).replace(/^resolve\./, 'reSOLVE.'),
  ),
)

export const IMPORT_RESOLVE_ERROR_NAME = 'EslintPluginImportResolveError'

export const fileExistsCache = new ModuleCache()

function isDirectoryAccessError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error != null &&
    'code' in error &&
    (error.code === 'EACCES' || error.code === 'EPERM')
  )
}

function stripLastQueryOrHash(filepath: string) {
  const index = Math.max(filepath.lastIndexOf('?'), filepath.lastIndexOf('#'))
  return index > 0 ? filepath.slice(0, index) : null
}

// https://stackoverflow.com/a/27382838
export function fileExistsWithCaseSync(
  filepath: string | null,
  cacheSettings: NormalizedCacheSettings,
  strict?: boolean,
  leaf: boolean = true,
): boolean {
  // don't care if the FS is case-sensitive
  if (CASE_SENSITIVE_FS) {
    return true
  }

  // null means it resolved to a builtin
  if (filepath === null) {
    return true
  }

  if (filepath.toLowerCase() === process.cwd().toLowerCase() && !strict) {
    return true
  }

  const parsedPath = path.parse(filepath)
  const dir = parsedPath.dir

  let result = fileExistsCache.get<boolean>(filepath, cacheSettings)
  if (result != null) {
    return result
  }

  // base case
  if (dir === '' || parsedPath.root === filepath) {
    result = true
  } else {
    try {
      const filenames = fs.readdirSync(dir)
      if (filenames.includes(parsedPath.base)) {
        result = fileExistsWithCaseSync(dir, cacheSettings, strict, false)
      } else {
        const baseLowerCase = parsedPath.base.toLowerCase()
        const hasCaseInsensitiveMatch = filenames.some(
          p => p.toLowerCase() === baseLowerCase,
        )

        const isMissing = !hasCaseInsensitiveMatch

        if (isMissing && leaf) {
          const strippedPath = stripLastQueryOrHash(filepath)

          result =
            strippedPath != null &&
            fileExistsWithCaseSync(strippedPath, cacheSettings, strict)
        } else {
          // We tolerate case-insensitive matches if there are no case-insensitive matches.
          // It'll fail anyway on the leaf node if the file truly doesn't exist (if it doesn't
          // fail it's that we're probably working with a virtual in-memory filesystem).
          result = isMissing && !leaf
        }
      }
    } catch (error) {
      if (isDirectoryAccessError(error)) {
        result = true
      } else if (leaf && /[#?]/.test(dir)) {
        // the slash is in the query or hash, e.g. `worker-loader?name=foo.js!./foo`
        result = fileExistsWithCaseSync(
          stripLastQueryOrHash(filepath),
          cacheSettings,
          strict,
        )
      } else {
        throw error
      }
    }
  }
  fileExistsCache.set(filepath, result)
  return result
}

let prevSettings: PluginSettings | null = null
let memoizedHash: number

function isNamedResolver(resolver: unknown): resolver is { name: string } {
  return !!(
    typeof resolver === 'object' &&
    resolver &&
    'name' in resolver &&
    typeof resolver.name === 'string' &&
    resolver.name
  )
}

function isValidNewResolver(resolver: unknown): resolver is NewResolver {
  if (typeof resolver !== 'object' || resolver == null) {
    return false
  }

  if (!('resolve' in resolver) || !('interfaceVersion' in resolver)) {
    return false
  }

  if (
    typeof resolver.interfaceVersion !== 'number' ||
    resolver.interfaceVersion !== 3
  ) {
    return false
  }

  if (typeof resolver.resolve !== 'function') {
    return false
  }

  return true
}

// Memoize resolver instances by their option signature.
//
// `createNodeResolver` constructs a fresh `unrs-resolver` `ResolverFactory` on
// every call. `unrs-resolver` is a Rust binding that allocates native memory
// not visible to V8's heap limits, so creating one per import resolution
// causes RSS to grow without bound over a lint run and eventually OOMs the
// worker — observed on a large lerna monorepo where a single ESLint worker
// peaked at >19 GB before the OOM killer fired. Bumping `--max-old-space-size`
// does not help because the leak is in native memory, not the JS heap.
//
// In practice the resolver options are constant across calls within a single
// lint run, so the cache is effectively a singleton. The `stable-hash-x` key
// is small and cheap to compute relative to constructing a new resolver, and
// matches the hashing already used for `fileExistsCache` elsewhere in this
// file.
const cachedNodeResolvers = new Map<string, NodeResolver>()

function getCachedNodeResolver(opts: Parameters<typeof createNodeResolver>[0]) {
  const key = stableHash(opts)
  let resolver = cachedNodeResolvers.get(key)
  if (!resolver) {
    resolver = createNodeResolver(opts)
    cachedNodeResolvers.set(key, resolver)
  }
  return resolver
}

/**
 * Clear all memoized `unrs-resolver` instances and their internal FS caches.
 *
 * This is primarily useful in tests where files are created, renamed, or
 * deleted between resolve calls. In production lint runs files don't change
 * mid-run, so the cache is safe to keep for the lifetime of the process.
 */
export function clearCachedNodeResolvers() {
  for (const resolver of cachedNodeResolvers.values()) {
    resolver.clearCache()
  }
  cachedNodeResolvers.clear()
}

function legacyNodeResolve(
  resolverOptions: NodeResolverOptions,
  context: ChildContext | RuleContext,
  modulePath: string,
  sourceFile: string,
) {
  const {
    extensions,
    includeCoreModules,
    moduleDirectory,
    paths,
    preserveSymlinks,
    package: packageJson,
    packageFilter,
    pathFilter,
    packageIterator,
    ...rest
  } = resolverOptions

  const normalizedExtensions = arraify(extensions)

  const modules = arraify(moduleDirectory)

  // TODO: change the default behavior to align node itself
  const symlinks = preserveSymlinks === false

  const resolver = getCachedNodeResolver({
    extensions: normalizedExtensions,
    builtinModules: includeCoreModules !== false,
    modules,
    symlinks,
    ...rest,
  })

  const resolved = setRuleContext(context, () =>
    resolver.resolve(modulePath, sourceFile),
  )

  if (resolved.found) {
    return resolved
  }

  const normalizedPaths = arraify(paths)

  if (normalizedPaths?.length) {
    const paths = modules?.length
      ? normalizedPaths.filter(p => !modules.includes(p))
      : normalizedPaths

    if (paths.length > 0) {
      const resolver = getCachedNodeResolver({
        extensions: normalizedExtensions,
        builtinModules: includeCoreModules !== false,
        modules: paths,
        symlinks,
        ...rest,
      })

      const resolved = setRuleContext(context, () =>
        resolver.resolve(modulePath, sourceFile),
      )

      if (resolved.found) {
        return resolved
      }
    }
  }

  if (
    [packageJson, packageFilter, pathFilter, packageIterator].some(
      it => it != null,
    )
  ) {
    let legacyNodeResolver: LegacyResolver
    try {
      legacyNodeResolver = cjsRequire<LegacyResolver>(
        'eslint-import-resolver-node',
      )
    } catch {
      throw new Error(
        [
          "You're using legacy resolver options which are not supported by the new resolver.",
          'Please either:',
          '1. Install `eslint-import-resolver-node` as a fallback, or',
          '2. Remove legacy options: `package`, `packageFilter`, `pathFilter`, `packageIterator`',
        ].join('\n'),
      )
    }
    const resolved = resolveWithLegacyResolver(
      legacyNodeResolver,
      resolverOptions,
      modulePath,
      sourceFile,
    )
    if (resolved.found) {
      return resolved
    }
  }
}

function fullResolve(
  modulePath: string,
  sourceFile: string,
  settings: PluginSettings,
  context: ChildContext | RuleContext,
) {
  // check if this is a bonus core module
  if (settings['import-x/core-modules']?.includes(modulePath)) {
    return {
      found: true,
      path: null,
    }
  }

  const childContextHashKey = makeContextCacheKey(context)

  const sourceDir = path.dirname(sourceFile)

  if (prevSettings !== settings) {
    memoizedHash = hashId(settings)
    prevSettings = settings
  }

  const cacheKey =
    sourceDir +
    '\0' +
    childContextHashKey +
    '\0' +
    memoizedHash +
    '\0' +
    modulePath

  const cacheSettings = ModuleCache.getSettings(settings)

  const cachedPath = fileExistsCache.get<string | null>(cacheKey, cacheSettings)
  if (cachedPath !== undefined) {
    return { found: true, path: cachedPath }
  }

  if (settings['import-x/resolver-next']) {
    let configResolvers = settings['import-x/resolver-next']

    if (!Array.isArray(configResolvers)) {
      configResolvers = [configResolvers]
    }

    for (let i = 0, len = configResolvers.length; i < len; i++) {
      const resolver = configResolvers[i]
      const resolverName = isNamedResolver(resolver)
        ? resolver.name
        : `settings['import-x/resolver-next'][${i}]`

      if (!isValidNewResolver(resolver)) {
        const err = new TypeError(
          `${resolverName} is not a valid import resolver for eslint-plugin-import-x!`,
        )
        err.name = IMPORT_RESOLVE_ERROR_NAME
        throw err
      }

      const resolved = setRuleContext(context, () =>
        resolver.resolve(modulePath, sourceFile),
      )

      if (!resolved.found) {
        continue
      }

      // else, counts
      fileExistsCache.set(cacheKey, resolved.path)
      return resolved
    }
  } else {
    const configResolvers = settings['import-x/resolver-legacy'] ||
      settings['import-x/resolver'] || {
        node: settings['import-x/resolve'],
      } // backward compatibility

    const sourceFiles =
      context.physicalFilename === sourceFile ||
      // only try to fallback for external packages
      !isExternalLookingName(modulePath)
        ? [sourceFile]
        : [sourceFile, context.physicalFilename]

    for (const sourceFile of sourceFiles) {
      for (const entry of normalizeConfigResolvers(
        configResolvers,
        sourceFile,
      )) {
        const { enable, name, options } = entry
        if (!enable) {
          continue
        }

        // if the resolver is `eslint-import-resolver-node`, we use the new `node` resolver first
        // and try `eslint-import-resolver-node` as fallback instead
        if (LEGACY_NODE_RESOLVERS.has(name)) {
          const resolverOptions = (options || {}) as NodeResolverOptions
          const resolved = legacyNodeResolve(
            resolverOptions,
            // TODO: enable the following in the next major
            // {
            //   ...resolverOptions,
            //   extensions:
            //     resolverOptions.extensions || settings['import-x/extensions'],
            // },
            context,
            modulePath,
            sourceFile,
          )

          if (resolved?.found) {
            fileExistsCache.set(cacheKey, resolved.path)
            return resolved
          }

          if (!entry.resolver) {
            continue
          }
        }

        const { resolver } = entry

        const resolved = setRuleContext(context, () =>
          resolveWithLegacyResolver(resolver, options, modulePath, sourceFile),
        )

        if (!resolved?.found) {
          continue
        }

        // else, counts
        fileExistsCache.set(cacheKey, resolved.path)
        return resolved
      }
    }
  }

  // failed
  // cache(undefined)
  return { found: false }
}

export function relative(
  modulePath: string,
  sourceFile: string,
  settings: PluginSettings,
  context: ChildContext | RuleContext,
) {
  return fullResolve(modulePath, sourceFile, settings, context).path
}

const erroredContexts = new Set<RuleContext>()

/**
 * Given
 *
 * @param modulePath - Module path
 * @param context - ESLint context
 * @returns - The full module filesystem path; null if package is core;
 *   undefined if not found
 */
export function resolve(modulePath: string, context: RuleContext) {
  try {
    return relative(
      modulePath,
      context.physicalFilename,
      context.settings,
      context,
    )
  } catch (error_) {
    const error = error_ as Error
    if (!erroredContexts.has(context)) {
      // The `err.stack` string starts with `err.name` followed by colon and `err.message`.
      // We're filtering out the default `err.name` because it adds little value to the message.
      let errMessage = error.message
      if (error.name !== IMPORT_RESOLVE_ERROR_NAME && error.stack) {
        errMessage = error.stack.replace(/^Error: /, '')
      }
      context.report({
        // @ts-expect-error - report without messageId
        message: `Resolve error: ${errMessage}`,
        loc: {
          line: 1,
          column: 0,
        },
      })
      erroredContexts.add(context)
    }
  }
}

export function importXResolverCompat(
  resolver: LegacyResolver | NewResolver,
  resolverOptions: unknown = {},
): NewResolver {
  // Somehow the resolver is already using v3 interface
  if (isValidNewResolver(resolver)) {
    return resolver
  }

  return {
    // deliberately not providing the name, because we can't get the name from legacy resolvers
    // By omitting the name, the log will use identifiable name like `settings['import-x/resolver-next'][0]`
    // name: 'import-x-resolver-compat',
    interfaceVersion: 3,
    resolve(modulePath, sourceFile) {
      return resolveWithLegacyResolver(
        resolver,
        resolverOptions,
        modulePath,
        sourceFile,
      )
    },
  }
}
