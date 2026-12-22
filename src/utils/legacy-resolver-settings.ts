// Although the new import resolver settings is still `import-x/resolver-next`, but it won't stop us from calling existing ones legacy~

import { createRequire } from 'node:module'
import path from 'node:path'

import type {
  LegacyImportResolver,
  LegacyResolver,
  LegacyResolverObject,
  LegacyResolverRecord,
  ResolvedResult,
} from 'eslint-import-context'

import { cjsRequire } from '../require.js'

import { pkgDir } from './pkg-dir.js'
import { IMPORT_RESOLVE_ERROR_NAME } from './resolve.js'

export function resolveWithLegacyResolver(
  resolver: LegacyResolver,
  config: unknown,
  modulePath: string,
  sourceFile: string,
): ResolvedResult {
  if (resolver.interfaceVersion === 2) {
    return resolver.resolve(modulePath, sourceFile, config)
  }

  try {
    const resolved = resolver.resolveImport(modulePath, sourceFile, config)
    if (resolved === undefined) {
      return {
        found: false,
      }
    }
    return {
      found: true,
      path: resolved,
    }
  } catch {
    return {
      found: false,
    }
  }
}

export function normalizeConfigResolvers(
  resolvers: LegacyImportResolver,
  sourceFile: string,
) {
  const resolverArray = Array.isArray(resolvers) ? resolvers : [resolvers]
  const map = new Map<string, Required<LegacyResolverObject>>()

  for (const nameOrRecordOrObject of resolverArray) {
    if (typeof nameOrRecordOrObject === 'string') {
      const name = nameOrRecordOrObject
      map.set(name, resolverEntry(name, true, undefined, sourceFile))
    } else if (typeof nameOrRecordOrObject === 'object') {
      if (nameOrRecordOrObject.name && nameOrRecordOrObject.resolver) {
        const object = nameOrRecordOrObject as LegacyResolverObject
        const { name, enable = true, options, resolver } = object
        map.set(name, { name, enable, options, resolver })
      } else {
        const record = nameOrRecordOrObject as LegacyResolverRecord
        for (const [name, enableOrOptions] of Object.entries(record)) {
          if (typeof enableOrOptions === 'boolean') {
            map.set(
              name,
              resolverEntry(name, enableOrOptions, undefined, sourceFile),
            )
          } else {
            map.set(
              name,
              resolverEntry(name, true, enableOrOptions, sourceFile),
            )
          }
        }
      }
    } else {
      const err = new Error('invalid resolver config')
      err.name = IMPORT_RESOLVE_ERROR_NAME
      throw err
    }
  }

  return [...map.values()]
}

// A disabled resolver is never loaded. The new `node` resolver goes first and
// `eslint-import-resolver-node` is only a fallback, so it is not loaded until a
// lookup gets that far
function resolverEntry(
  name: string,
  enable: boolean,
  options: unknown,
  sourceFile: string,
): Required<LegacyResolverObject> {
  if (enable && !LEGACY_NODE_RESOLVERS.has(name)) {
    return {
      name,
      enable,
      options,
      resolver: requireResolver(name, sourceFile),
    }
  }
  let loaded: LegacyResolver | undefined
  let isLoaded = false
  return {
    name,
    enable,
    options,
    get resolver() {
      if (!isLoaded) {
        loaded = requireResolver(name, sourceFile)
        isLoaded = true
      }
      return loaded!
    },
  }
}

export const LEGACY_NODE_RESOLVERS = new Set([
  'node',
  'eslint-import-resolver-node',
])

try {
  LEGACY_NODE_RESOLVERS.add(cjsRequire.resolve('eslint-import-resolver-node'))
} catch {
  // ignore
}

const resolverCache = new Map<string, LegacyResolver>()

// Loading walks node_modules for several candidate names on every call; cwd is keyed because package-less files resolve relative paths from it
function requireResolver(name: string, sourceFile: string): LegacyResolver {
  const cacheKey = `${name}\0${path.dirname(path.resolve(sourceFile))}\0${process.cwd()}`
  if (resolverCache.has(cacheKey)) {
    return resolverCache.get(cacheKey)!
  }
  const resolver = loadResolver(name, sourceFile)
  resolverCache.set(cacheKey, resolver)
  return resolver
}

function loadResolver(name: string, sourceFile: string) {
  // Try to resolve package with conventional name
  const resolver =
    tryRequire(`eslint-import-resolver-${name}`, sourceFile) ||
    tryRequire(name, sourceFile) ||
    tryRequire(path.resolve(getBaseDir(sourceFile), name))

  if (!resolver) {
    // ignore `node` resolver not found error, we'll use the new one instead
    if (LEGACY_NODE_RESOLVERS.has(name)) {
      return undefined!
    }

    const err = new Error(`unable to load resolver "${name}".`)
    err.name = IMPORT_RESOLVE_ERROR_NAME
    throw err
  }

  if (!isLegacyResolverValid(resolver)) {
    // a `node` module that is not a resolver, like `dist/esm/node/` of a
    // package, is not an error either, we'll use the new one instead
    if (name === 'node') {
      return undefined!
    }

    const err = new Error(`${name} with invalid interface loaded as resolver`)
    err.name = IMPORT_RESOLVE_ERROR_NAME
    throw err
  }

  return resolver
}

function isLegacyResolverValid(resolver: object): resolver is LegacyResolver {
  if ('interfaceVersion' in resolver && resolver.interfaceVersion === 2) {
    return (
      'resolve' in resolver &&
      !!resolver.resolve &&
      typeof resolver.resolve === 'function'
    )
  }
  return (
    'resolveImport' in resolver &&
    !!resolver.resolveImport &&
    typeof resolver.resolveImport === 'function'
  )
}

function tryRequire<T>(
  target: string,
  sourceFile?: string | null,
): undefined | T {
  let resolved
  try {
    // Check if the target exists
    if (sourceFile == null) {
      resolved = cjsRequire.resolve(target)
    } else {
      try {
        resolved = createRequire(path.resolve(sourceFile)).resolve(target)
      } catch {
        resolved = cjsRequire.resolve(target)
      }
    }
  } catch {
    // If the target does not exist then just return undefined
    return undefined
  }

  // If the target exists then return the loaded module
  return cjsRequire(resolved)
}

function getBaseDir(sourceFile: string): string {
  return pkgDir(sourceFile) || process.cwd()
}
