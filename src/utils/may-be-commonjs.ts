import path from 'node:path'

import type { PluginSettings } from '../types.js'

import { ModuleCache } from './module-cache.js'
import { readPkgUp } from './read-pkg-up.js'

const esmPackageCache = new ModuleCache()

function isInEsmPackage(filepath: string, settings: PluginSettings) {
  const cacheSettings = ModuleCache.getSettings(settings)
  const key = `type-module:${path.dirname(filepath)}`
  let result = esmPackageCache.get<boolean>(key, cacheSettings)
  if (result === undefined) {
    result = readPkgUp({ cwd: filepath }).pkg?.type === 'module'
    esmPackageCache.set(key, result)
  }
  return result
}

/**
 * Whether the file may be CommonJS at runtime: `.cjs` and `.cts` always, `.mjs`
 * and `.mts` never, anything else unless the nearest `package.json` has
 * `"type": "module"`. A declaration file counts like the file it describes.
 */
export function mayBeCommonJSFile(
  filepath: string,
  settings: PluginSettings,
): boolean {
  if (/\.c[jt]s$/.test(filepath)) {
    return true
  }
  return !/\.m[jt]s$/.test(filepath) && !isInEsmPackage(filepath, settings)
}
