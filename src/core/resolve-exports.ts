import type {
  ExportKind,
  ExportMeta,
  ModuleInfo,
  ModuleReexportRecord,
} from './module-info.js'

/**
 * The core's export-resolution algorithms — star expansion, re-export chain
 * following, deep lookups — over `ModuleInfo`'s raw data. Semantics are
 * load-bearing for rules; see the per-function contracts.
 *
 * All recursion is cycle-guarded with visited sets — `export * from` and
 * re-export cycles terminate instead of overflowing the stack.
 */

/** Whether the module exports anything at all (`export *` included). */
export function hasAnyExports(
  moduleInfo: ModuleInfo,
  seen = new Set<string>(),
): boolean {
  if (moduleInfo.ownExports.size > 0 || moduleInfo.reexports.size > 0) {
    return true
  }
  if (seen.has(moduleInfo.path)) {
    return false
  }
  seen.add(moduleInfo.path)
  for (const star of moduleInfo.starExports) {
    const inner = star.resolveTarget()
    if (inner != null && hasAnyExports(inner, seen)) {
      return true
    }
  }
  return false
}

/** Whether an `export *` leads to a module that can't be analyzed. */
export function reachesUnresolvedStar(
  moduleInfo: ModuleInfo,
  seen = new Set<string>(),
): boolean {
  if (seen.has(moduleInfo.path)) {
    return false
  }
  seen.add(moduleInfo.path)
  return moduleInfo.starExports.some(star => {
    const target = star.resolveTarget()
    return target == null || reachesUnresolvedStar(target, seen)
  })
}

/**
 * True if `name` is exported, expanding `export * from` — but a `default`
 * export must be explicitly re-exported, `export *` never forwards it. Note
 * that re-exported names count by key alone; whether the chain actually
 * resolves is {@link deepResolveExport}'s job.
 */
export function hasExport(
  moduleInfo: ModuleInfo,
  name: string,
  seen = new Set<string>(),
): boolean {
  if (moduleInfo.ownExports.has(name) || moduleInfo.reexports.has(name)) {
    return true
  }
  if (seen.has(moduleInfo.path)) {
    return false
  }
  seen.add(moduleInfo.path)
  if (name !== 'default') {
    for (const star of moduleInfo.starExports) {
      const inner = star.resolveTarget()
      if (inner != null && hasExport(inner, name, seen)) {
        return true
      }
    }
  }
  return false
}

/** A resolved export: the module that declares it and the local name there. */
export interface DeclaredExport {
  declaring: ModuleInfo
  local: string
  meta: ExportMeta
}

/**
 * Tri-state lookup of an exported name, following re-export chains.
 *
 * @returns The declaring module's entry when found; `null` when the export
 *   exists but resolves into an unanalyzable module; `undefined` when `name` is
 *   not exported.
 */
export function lookupExport(
  moduleInfo: ModuleInfo,
  name: string,
  seen = new Set<string>(),
): DeclaredExport | null | undefined {
  const own = moduleInfo.ownExports.get(name)
  if (own !== undefined) {
    return { declaring: moduleInfo, local: name, meta: own }
  }

  const visitKey = `${moduleInfo.path}\0${name}`
  if (seen.has(visitKey)) {
    return undefined
  }
  seen.add(visitKey)

  const reexport = moduleInfo.reexports.get(name)
  if (reexport !== undefined) {
    const target = reexport.resolveTarget()
    // the export exists, but its source cannot be analyzed
    if (target == null) {
      return null
    }
    return lookupExport(target, reexport.local, seen)
  }

  // default exports must be explicitly re-exported
  if (name !== 'default') {
    for (const star of moduleInfo.starExports) {
      const inner = star.resolveTarget()
      if (inner == null || inner.path === moduleInfo.path) {
        continue
      }
      const found = lookupExport(inner, name, seen)
      if (found !== undefined) {
        return found
      }
    }
  }
}

/**
 * Where an exported name is declared, following re-export chains and names that
 * are imported and then exported.
 *
 * @returns `undefined` when that is not one known declaration: a named link
 *   leads to an unanalyzable module, or `export *` paths lead to different
 *   declarations. An `export *` that can't be analyzed is skipped.
 */
export function resolveExportOrigin(
  moduleInfo: ModuleInfo,
  name: string,
  seen = new Map<string, string | undefined>(),
): string | undefined {
  const visitKey = `${moduleInfo.path}\0${name}`
  // `undefined` while it is being resolved, so a cycle has no origin
  if (!seen.has(visitKey)) {
    seen.set(visitKey, undefined)
    seen.set(visitKey, findExportOrigin(moduleInfo, name, seen))
  }
  return seen.get(visitKey)
}

function findExportOrigin(
  moduleInfo: ModuleInfo,
  name: string,
  seen: Map<string, string | undefined>,
): string | undefined {
  const own = moduleInfo.ownExports.get(name)
  if (own?.getNamespace && !own.isExpression) {
    const target = own.getNamespace()
    // without a name, as any name may be exported, even `*`
    return target?.path
  }
  if (own !== undefined && (own.alias === undefined || own.isExpression)) {
    return `${moduleInfo.path}\0${own.localName ?? name}`
  }

  const link = own?.alias ?? moduleInfo.reexports.get(name)
  if (link !== undefined) {
    const target = link.resolveTarget()
    return target ? resolveExportOrigin(target, link.local, seen) : undefined
  }

  // default exports must be explicitly re-exported
  if (name === 'default') {
    return
  }

  let origin: string | undefined
  for (const star of moduleInfo.starExports) {
    const target = star.resolveTarget()
    // an unanalyzable target may export the name too, but that can't be proven
    if (!target?.hasExport(name)) {
      continue
    }
    const found = resolveExportOrigin(target, name, seen)
    if (found === undefined || (origin !== undefined && origin !== found)) {
      return
    }
    origin = found
  }
  return origin
}

/**
 * Ensure that an exported name fully resolves through re-export chains,
 * collecting the chain of module paths followed (starting with `moduleInfo`).
 *
 * A chain ending in an unanalyzable module counts as found — the core cannot
 * verify further, and rules must not report what they cannot disprove.
 */
export function deepResolveExport(
  moduleInfo: ModuleInfo,
  name: string,
  seen = new Set<string>(),
): { found: boolean; path: string[] } {
  if (moduleInfo.ownExports.has(name)) {
    return { found: true, path: [moduleInfo.path] }
  }

  const visitKey = `${moduleInfo.path}\0${name}`
  if (seen.has(visitKey)) {
    return { found: false, path: [moduleInfo.path] }
  }
  seen.add(visitKey)

  const reexport = moduleInfo.reexports.get(name)
  if (reexport !== undefined) {
    const target = reexport.resolveTarget()
    if (target == null) {
      return { found: true, path: [moduleInfo.path] }
    }
    const deep = deepResolveExport(target, reexport.local, seen)
    deep.path.unshift(moduleInfo.path)
    return deep
  }

  if (name !== 'default') {
    for (const star of moduleInfo.starExports) {
      const inner = star.resolveTarget()
      // an unanalyzable star-export target could provide the name
      if (inner == null) {
        return { found: true, path: [moduleInfo.path] }
      }
      if (inner.path === moduleInfo.path) {
        continue
      }
      const deep = deepResolveExport(inner, name, seen)
      if (deep.found) {
        deep.path.unshift(moduleInfo.path)
        return deep
      }
    }
  }

  return { found: false, path: [moduleInfo.path] }
}

/**
 * Collect all exported names, expanding `export * from '...'` (whose `default`
 * exports are excluded, as `export *` never forwards them).
 */
export function collectExportNames(
  moduleInfo: ModuleInfo,
  names = new Set<string>(),
  seen = new Set<string>(),
): ReadonlySet<string> {
  if (seen.has(moduleInfo.path)) {
    return names
  }
  seen.add(moduleInfo.path)

  const topLevel = seen.size === 1

  for (const name of moduleInfo.ownExports.keys()) {
    if (topLevel || name !== 'default') {
      names.add(name)
    }
  }
  for (const name of moduleInfo.reexports.keys()) {
    if (topLevel || name !== 'default') {
      names.add(name)
    }
  }
  for (const star of moduleInfo.starExports) {
    const inner = star.resolveTarget()
    if (inner != null) {
      collectExportNames(inner, names, seen)
    }
  }
  return names
}

/**
 * The declaration spaces `name` occupies, following re-export chains and import
 * aliases, and merging every `export *` path that provides it.
 *
 * A type-only link (`export type`, `import type`, `export type *`) lets only
 * the type side through: a value exported that way occupies no space, and a
 * type-only link to what cannot be resolved is taken to carry a type.
 *
 * @param typeOnly Whether `name` is reached through a type-only link.
 * @returns `null` when no path resolves the name — a link's module is
 *   unanalyzable or does not export the linked name; `undefined` when the name
 *   occupies no space — not exported, or a value exported type-only.
 */
export function resolveExportKind(
  moduleInfo: ModuleInfo,
  name: string,
  typeOnly: boolean,
  seen = new Set<string>(),
): ExportKind | null | undefined {
  // a repeat visit adds nothing to the merge, but the same module reached
  // through a link of the other kind may
  const visitKey = `${moduleInfo.path}\0${name}\0${typeOnly}`
  if (seen.has(visitKey)) {
    return
  }
  seen.add(visitKey)

  const own = moduleInfo.ownExports.get(name)
  if (own !== undefined) {
    typeOnly ||= !!own.typeOnly
    if (own.alias) {
      return resolveLinkedKind(own.alias, typeOnly, seen)
    }
    const kind = own.kind ?? 'value'
    return typeOnly ? typeSide(kind) : kind
  }

  const reexport = moduleInfo.reexports.get(name)
  if (reexport !== undefined) {
    return resolveLinkedKind(reexport, typeOnly, seen)
  }

  // default exports must be explicitly re-exported
  if (name === 'default') {
    return
  }

  let kind: ExportKind | null | undefined
  for (const star of moduleInfo.starExports) {
    const inner = star.resolveTarget()
    if (inner == null) {
      continue
    }
    kind = mergeKinds(
      kind,
      resolveExportKind(inner, name, typeOnly || !!star.typeOnly, seen),
    )
  }
  return kind
}

function resolveLinkedKind(
  link: ModuleReexportRecord,
  typeOnly: boolean,
  seen: Set<string>,
): ExportKind | null | undefined {
  typeOnly ||= !!link.typeOnly
  const target = link.resolveTarget()
  if (target == null || !target.hasExport(link.local)) {
    return typeOnly ? 'type' : null
  }
  return resolveExportKind(target, link.local, typeOnly, seen)
}

function typeSide(kind: ExportKind): ExportKind | undefined {
  return kind === 'value' ? undefined : 'type'
}

/**
 * Two `export *` paths' answers. Next to a resolved kind, an unresolvable path
 * counts as a value, so it adds that side instead of hiding the other.
 */
function mergeKinds(
  a: ExportKind | null | undefined,
  b: ExportKind | null | undefined,
): ExportKind | null | undefined {
  if (a === undefined || a === b) {
    return b
  }
  if (b === undefined) {
    return a
  }
  const resolvedA = a ?? 'value'
  return resolvedA === (b ?? 'value') ? resolvedA : 'both'
}

/**
 * Whether an unanalyzable `export *` may provide `name`, directly or through a
 * named link: an explicit re-export or an imported-binding alias. A definite
 * own declaration, or a type-only link, exposes what its own kind says and
 * stops the search. {@link resolveExportKind} skips unanalyzable star targets,
 * so a type found through another path would hide a value they might export.
 */
export function mayReachUnresolvedStar(
  moduleInfo: ModuleInfo,
  name: string,
  seen = new Set<string>(),
): boolean {
  const visitKey = `${moduleInfo.path}\0${name}`
  if (seen.has(visitKey)) {
    return false
  }
  seen.add(visitKey)

  const own = moduleInfo.ownExports.get(name)
  if (own !== undefined) {
    if (own.typeOnly) {
      return false
    }
    return own.alias != null && mayReachLinkedStar(own.alias, seen)
  }
  const reexport = moduleInfo.reexports.get(name)
  if (reexport !== undefined) {
    return mayReachLinkedStar(reexport, seen)
  }
  // default exports must be explicitly linked, never through `export *`
  if (name === 'default') {
    return false
  }
  for (const star of moduleInfo.starExports) {
    // `export type *` lets no value through
    if (star.typeOnly) {
      continue
    }
    const target = star.resolveTarget()
    if (target == null || mayReachUnresolvedStar(target, name, seen)) {
      return true
    }
  }
  return false
}

function mayReachLinkedStar(
  link: ModuleReexportRecord,
  seen: Set<string>,
): boolean {
  if (link.typeOnly) {
    return false
  }
  const target = link.resolveTarget()
  return target == null || mayReachUnresolvedStar(target, link.local, seen)
}
