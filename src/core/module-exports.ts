import path from 'node:path'

import { getTsconfigWithContext } from 'eslint-import-context'

import type { PluginSettings } from '../types.js'
import { ModuleCache } from '../utils/module-cache.js'
import { readPkgUp } from '../utils/read-pkg-up.js'

import type { DefaultExportSourceName } from './ast-module.js'
import type {
  ExportKind,
  ModuleInfo,
  ModuleReexportRecord,
} from './module-info.js'
import { memoize } from './module-info.js'
import {
  collectExportNames,
  deepResolveExport,
  mayReachUnresolvedStar,
  resolveExportKind,
  resolveExportOrigin,
} from './resolve-exports.js'

export type { DefaultExportSourceName } from './ast-module.js'

/**
 * Extended module queries, each needed by a single rule — kept off the minimal
 * `ModuleInfo` surface as standalone functions. A rule declares what it depends
 * on by importing it.
 */

/** The outcome of {@link resolveDeepExport}; treat as read-only. */
export interface DeepExportResult {
  found: boolean
  path: readonly string[]
}

/**
 * Module format of the analyzed file — `named` bails out on `'ambiguous'`
 * because it depends on exact export accounting.
 */
export function getModuleFormat(
  moduleInfo: ModuleInfo,
): 'ambiguous' | 'Module' {
  return moduleInfo.format
}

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
 * Whether the module's file may be CommonJS at runtime: `.cjs` and `.cts`
 * always, `.mjs` and `.mts` never, anything else unless the nearest
 * `package.json` has `"type": "module"`.
 */
export function mayBeCommonJS(
  moduleInfo: ModuleInfo,
  settings: PluginSettings,
): boolean {
  const filepath = moduleInfo.path
  if (/\.c[jt]s$/.test(filepath)) {
    return true
  }
  return !/\.m[jt]s$/.test(filepath) && !isInEsmPackage(filepath, settings)
}

const DECLARATION_FILE_PATTERN = /\.d\.[cm]?ts$/

/**
 * Whether TypeScript accepts a default import from the module although it only
 * re-exports other files, such as `mysql2` with its `export * from
 * './typings/mysql/index.js'`: with `esModuleInterop`, the declaration file of
 * a CommonJS module has a default. A module with exports of its own gets one
 * during analysis, see `ModuleInfo`.
 *
 * Not a part of the analysis: it depends on `package.json`, and a cached
 * analysis is only checked against the module's own file.
 */
export function mayHaveSyntheticDefault(
  moduleInfo: ModuleInfo,
  settings: PluginSettings,
): boolean {
  const { context, path: filepath, reexports, starExports } = moduleInfo
  if (
    !DECLARATION_FILE_PATTERN.test(filepath) ||
    (reexports.size === 0 && starExports.length === 0) ||
    reexports.has('default') ||
    reexports.has('__esModule')
  ) {
    return false
  }
  const options = getTsconfigWithContext(context)?.compilerOptions
  return (
    options?.esModuleInterop === true &&
    options.allowSyntheticDefaultImports !== false &&
    mayBeCommonJS(moduleInfo, settings)
  )
}

/** Whether the module has a default export (including re-exported ones). */
export function hasDefaultExport(moduleInfo: ModuleInfo): boolean {
  // through `getExport`, not `lookupExport` directly: it memoizes per name,
  // and `no-named-as-default` asks once per default-import specifier — each
  // miss walking the whole re-export and `export *` graph
  return moduleInfo.getExport('default') != null
}

/**
 * True if `name` is exported by this module's own code (including `export * as
 * ns` and names inferred from TS `export =` namespace analysis), i.e. not
 * counting re-export statements or `export * from` expansion.
 */
export function hasOwnExport(moduleInfo: ModuleInfo, name: string): boolean {
  return moduleInfo.ownExports.has(name)
}

/**
 * True if `name` is written in an explicit export statement of this module.
 * Unlike {@link hasOwnExport}, names only inferred from TS `export =` namespace
 * analysis do not count — they cannot be consumed via named import at runtime
 * (unless the consumer is transpiled to CommonJS), so importing such a
 * package's default under one of these names, or accessing them as members of
 * the default import, is the documented usage, not a mistake.
 */
export function hasExplicitExport(
  moduleInfo: ModuleInfo,
  name: string,
): boolean {
  const own = moduleInfo.ownExports.get(name)
  return own !== undefined && !own.inferred
}

/**
 * Ensure that an imported name fully resolves through re-export chains.
 *
 * Memoized per name: `named` asks once per import specifier, and each miss
 * walks the re-export and `export *` graph. The result is shared, so callers
 * must only read it.
 *
 * @returns `found`, plus the chain of module file paths that was followed
 *   (starting with this module). Paths use native separators, like
 *   `ModuleInfo#path`.
 */
export function resolveDeepExport(
  moduleInfo: ModuleInfo,
  name: string,
): DeepExportResult {
  return memoize(moduleInfo, `deepExport\0${name}`, () =>
    deepResolveExport(moduleInfo, name),
  )
}

/**
 * All exported names, expanding `export * from '...'` (whose `default` exports
 * are excluded, as they are not re-exported by `export *`).
 */
export function getExportNames(moduleInfo: ModuleInfo): ReadonlySet<string> {
  return memoize(moduleInfo, 'exportNames', () =>
    collectExportNames(moduleInfo),
  )
}

/**
 * The declaration spaces an exported name occupies — TypeScript lets a type and
 * a value share one name.
 *
 * Memoized per `(moduleInfo, name, typeOnly)`: rules ask once per imported
 * specifier and once per namespace member access, and a miss walks every
 * `export *` path, re-resolving each target. Answers (including negatives) are
 * reused while the modules they were derived from are unchanged, like
 * `hasExport`/`getExport`'s; a re-analysis of this module creates a new
 * instance and a fresh cache.
 *
 * @param typeOnly Whether the name is reached through a type-only export
 *   (`export type * from`), which lets only its type side through.
 * @returns `null` when no re-export or import leading to the name can be
 *   resolved; `undefined` when the name occupies no space — not exported, or a
 *   value exported type-only.
 */
export function getExportKind(
  moduleInfo: ModuleInfo,
  name: string,
  typeOnly = false,
): ExportKind | null | undefined {
  return memoize(
    moduleInfo,
    `exportKind\0${name}\0${typeOnly ? 't' : 'v'}`,
    () => resolveExportKind(moduleInfo, name, typeOnly),
  )
}

/**
 * Identifies the declaration an exported name leads to, through re-exports and
 * imports that are exported again: names with the same origin are one binding.
 *
 * @returns `undefined` when no declaration can be found.
 */
export function getExportOrigin(
  moduleInfo: ModuleInfo,
  name: string,
): string | undefined {
  return memoize(moduleInfo, `exportOrigin\0${name}`, () =>
    resolveExportOrigin(moduleInfo, name),
  )
}

/**
 * Whether an exported name may exist at runtime: its kind has a value side or
 * cannot be determined, or an `export *` that cannot be analyzed may provide a
 * value of that name. Fails open where {@link getExportKind} answers only for
 * the paths it can resolve.
 */
export function mayExposeValue(moduleInfo: ModuleInfo, name: string): boolean {
  const kind = getExportKind(moduleInfo, name)
  return (
    kind === null ||
    kind === 'value' ||
    kind === 'both' ||
    mayReachUnresolvedStar(moduleInfo, name)
  )
}

/** Names exported by this module's own code; see {@link hasOwnExport}. */
export function getOwnExportNames(moduleInfo: ModuleInfo): string[] {
  return [...moduleInfo.ownExports.keys()]
}

/** Re-exported names, keyed by the exported name. */
export function getReexports(
  moduleInfo: ModuleInfo,
): ReadonlyMap<string, ModuleReexportRecord> {
  return moduleInfo.reexports
}

/**
 * The name the module's default export is declared under inside the module
 * (e.g. `Foo` for `export default class Foo {}`) — needed only by
 * `no-rename-default`. Both routes derive it during analysis; the lexer's
 * verdict is deliberately final (no AST escalation — see the fail-open corners
 * documented on `LexedEsModule#defaultExportSourceName`).
 *
 * @returns `undefined` when there is no default export or no name can be
 *   determined (anonymous declarations, unhandled expressions, ...).
 */
export function getDefaultExportSourceName(
  moduleInfo: ModuleInfo,
): DefaultExportSourceName | undefined {
  return moduleInfo.defaultExportSourceName
}

/**
 * Resolved paths of `export * from '...'` targets that could be analyzed.
 * Cached: each call resolves every star target, which analyzes those modules.
 */
export function getStarExportPaths(moduleInfo: ModuleInfo): readonly string[] {
  return memoize(moduleInfo, 'starExportPaths', () => {
    const paths: string[] = []
    for (const star of moduleInfo.starExports) {
      const target = star.resolveTarget()
      if (target != null) {
        paths.push(target.path)
      }
    }
    return paths
  })
}
