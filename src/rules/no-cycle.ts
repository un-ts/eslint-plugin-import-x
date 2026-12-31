/** Ensures that no imported module imports the linted module. */

import type { ModuleImportDeclaration } from '../core/index.js'
import { ModuleInfo } from '../core/index.js'
import type { ModuleOptions } from '../utils/index.js'
import {
  isExternalModule,
  isExternalLookingName,
  createRule,
  moduleVisitor,
  makeOptionsSchema,
  resolve,
} from '../utils/index.js'

export interface Options extends ModuleOptions {
  allowUnsafeDynamicCyclicDependency?: boolean
  ignoreExternal?: boolean
  includeTypes?: boolean
  maxDepth?: number | '∞'
}

export type MessageId = 'cycle' | 'cycleSource'

export interface Traverser {
  mget(): ModuleInfo | null
  route: Array<ModuleImportDeclaration['source']>
}

interface QueuedTraverser extends Traverser {
  path: string
  paths: string[]
}

type Route = Traverser['route']

interface Cycle {
  route: Route
  paths: string[]
}

interface RouteTail {
  route: Route
  start: number
}

export default createRule<[Options?], MessageId>({
  name: 'no-cycle',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Static analysis',
      description:
        'Forbid a module from importing a module with a dependency path back to itself.',
    },
    schema: [
      makeOptionsSchema({
        maxDepth: {
          anyOf: [
            {
              description: 'maximum dependency depth to traverse',
              type: 'integer',
              minimum: 1,
            },
            {
              enum: ['∞'],
              type: 'string',
            },
          ],
        },
        ignoreExternal: {
          description: 'ignore external modules',
          type: 'boolean',
          default: false,
        },
        allowUnsafeDynamicCyclicDependency: {
          description:
            'Allow cyclic dependency if there is at least one dynamic import in the chain',
          type: 'boolean',
          default: false,
        },
        includeTypes: {
          description:
            'also report cycles through type-only imports and exports',
          type: 'boolean',
          default: false,
        },
      }),
    ],
    messages: {
      cycle: 'Dependency cycle detected',
      cycleSource: 'Dependency cycle via "{{source}}"',
    },
  },
  defaultOptions: [],
  create(context) {
    const filename = context.physicalFilename

    if (filename === '<text>') {
      return {}
    } // can't cycle-check a non-file

    const traversed = new Set<string>()
    const checkedImports = new Set<string>()
    const routesToFilename = new Map<string, RouteTail>()

    const options = context.options[0] || {}

    const maxDepth =
      typeof options.maxDepth === 'number' ? options.maxDepth : Infinity

    // `isExternalModule` is `false` for a name that is neither bare nor scoped,
    // whatever it resolves to, so only bare and scoped names are resolved. The
    // traversal asks about specifiers written in other modules, the same ones
    // many times over, and the answer for a name cannot change within one file.
    const externalByName = new Map<string, boolean>()
    const ignoreModule = options.ignoreExternal
      ? (name: string) => {
          if (!isExternalLookingName(name)) {
            return false
          }
          let external = externalByName.get(name)
          if (external === undefined) {
            external = isExternalModule(name, resolve(name, context)!, context)
            externalByName.set(name, external)
          }
          return external
        }
      : () => false

    return {
      ...moduleVisitor(function checkSourceValue(sourceNode, importer) {
        if (ignoreModule(sourceNode.value)) {
          return // ignore external modules
        }
        if (
          options.allowUnsafeDynamicCyclicDependency &&
          // Ignore `import()`
          (importer.type === 'ImportExpression' ||
            // `require()` calls are always checked (if possible)
            (importer.type === 'CallExpression' &&
              'name' in importer.callee &&
              importer.callee.name !== 'require'))
        ) {
          return // cycle via dynamic import allowed by config
        }

        if (
          !options.includeTypes &&
          // import type x = require('./foo')
          ((importer.type === 'TSImportEqualsDeclaration' &&
            importer.importKind === 'type') ||
            (importer.type === 'ImportDeclaration' &&
              // import type { Foo } (TS and Flow)
              (importer.importKind === 'type' ||
                // import { type Foo } (Flow)
                // `import './foo'` and `import {} from './foo'` have no
                // specifiers: they are side-effect imports, not type imports
                (importer.specifiers.length > 0 &&
                  importer.specifiers.every(
                    s => 'importKind' in s && s.importKind === 'type',
                  )))) ||
            // export type { Foo } from './foo', export type * from './foo'
            ((importer.type === 'ExportNamedDeclaration' ||
              importer.type === 'ExportAllDeclaration') &&
              importer.exportKind === 'type') ||
            // export { type Foo } from './foo'
            (importer.type === 'ExportNamedDeclaration' &&
              importer.specifiers.length > 0 &&
              importer.specifiers.every(s => s.exportKind === 'type')))
        ) {
          return // ignore type imports and re-exports
        }

        // `ModuleInfo.get` leaves out imports with a query for the bundler, but
        // the cycle check doesn't depend on what they export
        const importedPath = resolve(sourceNode.value, context)
        const imported =
          importedPath && ModuleInfo.getResolved(importedPath, context)

        if (!imported) {
          return // no-unresolved territory
        }

        if (imported.path === filename) {
          return // no-self-import territory
        }

        if (checkedImports.has(imported.path) || traversed.has(imported.path)) {
          return
        }

        checkedImports.add(imported.path)

        const knownTail = routesToFilename.get(imported.path)
        if (knownTail && tailLength(knownTail) + 1 <= maxDepth) {
          reportCycle(tailRoute(knownTail))
          return
        }

        traversed.add(imported.path)
        const queued = [imported.path]
        let truncated = false
        let shortest: Cycle | undefined

        const untraversed: QueuedTraverser[] = [
          {
            mget: () => imported,
            path: imported.path,
            paths: [imported.path],
            route: [],
          },
        ]

        function reportCycle(route: Route) {
          if (route.length > 0) {
            context.report({
              node: importer,
              messageId: 'cycleSource',
              data: {
                source: routeString(route),
              },
            })
          } else {
            context.report({
              node: importer,
              messageId: 'cycle',
            })
          }
        }

        function detectCycle({
          mget,
          route,
          paths,
        }: QueuedTraverser): Cycle | undefined {
          const m = mget()

          if (m == null) {
            return
          }

          for (const [
            path,
            { resolve: mget, declarations },
          ] of m.getImports()) {
            if (traversed.has(path)) {
              continue
            }
            const toTraverse = [...declarations].filter(
              ({ source, isOnlyImportingTypes, dynamic }) =>
                !ignoreModule(source.value as string) &&
                // Ignore only type imports
                (options.includeTypes || !isOnlyImportingTypes) &&
                /**
                 * If cyclic dependency is allowed via dynamic import, drop only
                 * the dynamic declarations for this path rather than the whole
                 * path: a path can be imported both statically and dynamically,
                 * and the static import alone can still close a real,
                 * static-only cycle back to `filename`. Bailing out of the
                 * entire module here (as this used to) also skipped every
                 * _other_, unrelated path still left to check on `m`, hiding
                 * static cycles declared after some unrelated dynamic import
                 * earlier in the same file.
                 */
                !(options.allowUnsafeDynamicCyclicDependency && dynamic),
            )

            if (toTraverse.length === 0) {
              continue // nothing left to traverse via this path
            }

            /**
             * Only report as a cycle if there are any import declarations that
             * are considered by the rule. For example:
             *
             * A.ts:
             *
             * `import { foo } from './b'` // should not be reported as a cycle
             *
             * B.ts: `import type { Bar } from './a'`
             */
            if (path === filename && toTraverse.length > 0) {
              return { route, paths }
            }
            followDependency(
              { route, paths },
              { mget, path },
              toTraverse[0].source,
            )
          }
        }

        function followDependency(
          { route, paths }: Pick<QueuedTraverser, 'route' | 'paths'>,
          { mget, path }: Pick<QueuedTraverser, 'mget' | 'path'>,
          source: Route[number],
        ) {
          const knownTail = routesToFilename.get(path)
          if (
            knownTail &&
            route.length + tailLength(knownTail) + 2 <= maxDepth
          ) {
            if (
              !shortest ||
              route.length + tailLength(knownTail) + 1 < shortest.route.length
            ) {
              shortest = {
                route: [...route, source, ...tailRoute(knownTail)],
                paths: [...paths, path],
              }
            }
            return
          }
          if (route.length + 1 < maxDepth) {
            traversed.add(path)
            queued.push(path)
            untraversed.push({
              mget,
              path,
              paths: [...paths, path],
              route: [...route, source],
            })
          } else {
            truncated = true
          }
        }

        // Only a complete, cycle-free search shows its modules don't lead back.
        function releaseQueued() {
          for (const path of queued) {
            traversed.delete(path)
          }
        }

        while (
          untraversed.length > 0 &&
          (!shortest || untraversed[0].route.length < shortest.route.length)
        ) {
          const next = untraversed.shift()! // bfs!
          const cycle = detectCycle(next)
          if (cycle) {
            shortest = cycle
            break
          }
        }

        if (shortest) {
          releaseQueued()
          for (const [index, path] of shortest.paths.entries()) {
            if (!routesToFilename.has(path)) {
              routesToFilename.set(path, {
                route: shortest.route,
                start: index,
              })
            }
          }
          reportCycle(shortest.route)
          return
        }

        if (truncated) {
          releaseQueued()
        }
      }, context.options[0]),
    }
  },
})

function routeString(route: Array<ModuleImportDeclaration['source']>) {
  return route.map(s => `${s.value}:${s.loc.start.line}`).join('=>')
}

function tailLength({ route, start }: RouteTail) {
  return route.length - start
}

function tailRoute({ route, start }: RouteTail) {
  return route.slice(start)
}
