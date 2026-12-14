import type { TSESTree } from '@typescript-eslint/utils'

import {
  declarationKind,
  getExportKind,
  getExportNames,
  ModuleInfo,
} from '../core/index.js'
import {
  recursivePatternCapture,
  createRule,
  getValue,
} from '../utils/index.js'
import { reportModuleParseErrors } from '../utils/report-module-parse-errors.js'

/*
Notes on TypeScript namespaces aka TSModuleDeclaration:

There are two forms:
- active namespaces: namespace Foo {} / module Foo {}
- ambient modules; declare module "eslint-plugin-import" {}

active namespaces:
- cannot contain a default export
- cannot contain an export all
- cannot contain a multi name export (export { a, b })
- can have active namespaces nested within them

ambient namespaces:
- can only be defined in .d.ts files
- cannot be nested within active namespaces
- have no other restrictions
*/

const rootProgram = 'root'

/**
 * The exports of one name in one scope, by the declaration space each occupies:
 * TypeScript lets a type and a value share one name.
 */
interface NamedExports {
  value: Set<TSESTree.Node>
  type: Set<TSESTree.Node>
  /**
   * `export * from` contributions, placed into their spaces at `Program:exit`:
   * that takes resolving the name's kind, only worth doing when the name may
   * collide.
   */
  stars: Array<{ node: TSESTree.ExportAllDeclaration; remote: ModuleInfo }>
  /**
   * Type-only namespaces. They merge with value declarations, but a namespace
   * alias (`export * as X`) is an import declaration, which TypeScript rejects
   * even when the local declaration is type-only.
   */
  typeOnlyNamespaces: Set<TSESTree.Node>
}

function declarationType(node: TSESTree.Node) {
  return node.type === 'ExportDefaultDeclaration'
    ? node.declaration.type
    : node.parent?.type
}

/**
 * Remove function overloads like:
 *
 * ```ts
 * export function foo(a: number)
 * export function foo(a: string)
 * export function foo(a: number | string) {
 *   return a
 * }
 * ```
 *
 * Without an implementation (ambient declarations), the first signature stands
 * for the function.
 */
function removeTypescriptFunctionOverloads(nodes: Set<TSESTree.Node>) {
  const overloads = [...nodes].filter(
    node => declarationType(node) === 'TSDeclareFunction',
  )
  const hasImplementation = [...nodes].some(
    node => declarationType(node) === 'FunctionDeclaration',
  )
  for (const node of hasImplementation ? overloads : overloads.slice(1)) {
    nodes.delete(node)
  }
}

/**
 * Keep one of the interfaces of a name, as their declarations merge:
 *
 * ```ts
 * export interface Foo {
 *   a: string
 * }
 * export interface Foo {
 *   b: string
 * }
 * ```
 */
function removeMergedInterfaces(nodes: Set<TSESTree.Node>) {
  const interfaces = [...nodes].filter(
    node => declarationType(node) === 'TSInterfaceDeclaration',
  )
  for (const node of interfaces.slice(1)) {
    nodes.delete(node)
  }
}

/**
 * An export written out in this scope, other than an overload signature
 * (overload-only declarations may coexist with a type-only alias).
 */
function isExplicitValue(node: TSESTree.Node) {
  return (
    node.type !== 'ExportAllDeclaration' &&
    declarationType(node) !== 'TSDeclareFunction'
  )
}

/**
 * A namespace that only declares types is not instantiated, so it occupies no
 * value and merges with any other declaration of its name:
 *
 * ```ts
 * export const Foo = {}
 * export namespace Foo {
 *   export type Bar = string
 * }
 * ```
 */
function isTypeOnlyNamespace(node: TSESTree.TSModuleDeclaration): boolean {
  // Babel parses a dotted namespace (`namespace A.B {}`) as nested module
  // declarations rather than a qualified name + block; the typescript-eslint
  // parser always gives the block directly. Babel's shape is outside the
  // TSESTree types, hence the cast.
  const body = node.body as
    TSESTree.TSModuleBlock | TSESTree.TSModuleDeclaration | undefined
  if (body == null) {
    return false
  }
  if (body.type === 'TSModuleDeclaration') {
    return isTypeOnlyNamespace(body)
  }
  return body.body.every(statement => {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement
    switch (declaration?.type) {
      case 'TSInterfaceDeclaration':
      case 'TSTypeAliasDeclaration': {
        return true
      }
      case 'TSModuleDeclaration': {
        return isTypeOnlyNamespace(declaration)
      }
      case 'TSImportEqualsDeclaration': {
        // `import X = A.B` is erased, while `export import X = A.B` adds a
        // runtime property. (A module-reference alias is not allowed inside a
        // namespace, but treat it as instantiating if a parser accepts it.)
        if (declaration.moduleReference.type === 'TSExternalModuleReference') {
          return false
        }
        return (
          statement.type !== 'ExportNamedDeclaration' &&
          !(declaration as { isExport?: boolean }).isExport
        )
      }
      default: {
        return false
      }
    }
  })
}

/**
 * Detect merging Namespaces with Classes, Functions, or Enums like:
 *
 * ```ts
 * export class Foo {}
 * export namespace Foo {}
 * ```
 */
function isTypescriptNamespaceMerging(nodes: Set<TSESTree.Node>) {
  const types = new Set(
    Array.from(nodes, node => `${node.parent!.type}` as const),
  )
  const noNamespaceNodes = [...nodes].filter(
    node => node.parent!.type !== 'TSModuleDeclaration',
  )
  const implementations = noNamespaceNodes.filter(
    node => node.parent!.type === 'FunctionDeclaration',
  ).length
  // a namespace merges with overloads and at most one implementation
  const functionMerges =
    implementations <= 1 &&
    ((types.size === 2 &&
      (types.has('FunctionDeclaration') || types.has('TSDeclareFunction'))) ||
      (types.size === 3 &&
        types.has('FunctionDeclaration') &&
        types.has('TSDeclareFunction')))

  return (
    types.has('TSModuleDeclaration') &&
    (types.size === 1 ||
      functionMerges ||
      // Merging with classes or enums
      (types.size === 2 &&
        (types.has('ClassDeclaration') || types.has('TSEnumDeclaration')) &&
        noNamespaceNodes.length === 1))
  )
}

/**
 * Detect if a typescript namespace node should be reported as multiple export:
 *
 * ```ts
 * export class Foo {}
 * export function Foo()
 * export namespace Foo {}
 * ```
 */
function shouldSkipTypescriptNamespace(
  node: TSESTree.Node,
  nodes: Set<TSESTree.Node>,
) {
  const types = new Set(
    Array.from(nodes, node => `${node.parent!.type}` as const),
  )

  return (
    !isTypescriptNamespaceMerging(nodes) &&
    node.parent!.type === 'TSModuleDeclaration' &&
    (types.has('TSEnumDeclaration') ||
      types.has('ClassDeclaration') ||
      types.has('FunctionDeclaration') ||
      types.has('TSDeclareFunction'))
  )
}

function namespaceName(
  id: TSESTree.EntityName | TSESTree.StringLiteral,
): string {
  switch (id.type) {
    case 'Identifier': {
      return id.name
    }
    case 'Literal': {
      return JSON.stringify(id.value)
    }
    case 'TSQualifiedName': {
      return `${namespaceName(id.left)}/${id.right.name}`
    }
    // `this` is an entity name only in type queries, never in a namespace name
    default: {
      return 'this'
    }
  }
}

/**
 * Declarations of one namespace in one scope merge, so the members they export
 * share a key: the path of namespace names from the module root, the same for
 * `namespace A.B {}` and `namespace A { export namespace B {} }`.
 */
function namespaceKey(node: TSESTree.TSModuleDeclaration): string {
  // every global augmentation adds to the one global scope, wherever it sits
  if (node.kind === 'global') {
    return 'declare global'
  }
  let container = node.parent
  let exported = false
  if (container.type === 'ExportNamedDeclaration') {
    container = container.parent
    exported = true
  }
  let scope = rootProgram
  if (container.type === 'TSModuleDeclaration') {
    scope = namespaceKey(container)
  } else if (container.type === 'TSModuleBlock') {
    scope = namespaceKey(container.parent as TSESTree.TSModuleDeclaration)
    // an unexported child is local to its block, it does not merge across blocks
    if (!exported) {
      scope += `#${container.range[0]}`
    }
  }
  return `${scope}/${namespaceName(node.id)}`
}

export type MessageId = 'noNamed' | 'multiDefault' | 'multiNamed'

export default createRule<[], MessageId>({
  name: 'export',
  meta: {
    type: 'problem',
    docs: {
      category: 'Helpful warnings',
      description:
        'Forbid any invalid exports, i.e. re-export of the same name or duplicate local exports.',
    },
    schema: [],
    messages: {
      noNamed: "No named exports found in module '{{module}}'.",
      multiDefault: 'Multiple default exports.',
      multiNamed: "Multiple exports of name '{{name}}'.",
    },
  },
  defaultOptions: [],
  create(context) {
    const namespace = new Map<string, Map<string, NamedExports>>([
      [rootProgram, new Map()],
    ])

    function getNamed(name: string, parent: string) {
      if (!namespace.has(parent)) {
        namespace.set(parent, new Map())
      }

      const named = namespace.get(parent)!

      let exports = named.get(name)

      if (exports == null) {
        exports = {
          value: new Set(),
          type: new Set(),
          stars: [],
          typeOnlyNamespaces: new Set(),
        }
        named.set(name, exports)
      }

      return exports
    }

    function addNamed(
      name: string,
      node: TSESTree.Node,
      parent: string,
      isType?: boolean,
    ) {
      getNamed(name, parent)[isType ? 'type' : 'value'].add(node)
    }

    /**
     * Place each `export *` contribution into the spaces its kind occupies,
     * resolving the kind only when the name is exported more than once.
     */
    function placeStarExports(name: string, exports: NamedExports) {
      const { value, type, stars } = exports
      if (stars.length + value.size + type.size <= 1) {
        return
      }
      for (const { node, remote } of stars) {
        const kind = getExportKind(remote, name, node.exportKind === 'type')
        if (kind === undefined) {
          continue
        }
        // unresolvable (`null`) counts as a value
        if (kind !== 'type') {
          value.add(node)
        }
        if (kind === 'type' || kind === 'both') {
          type.add(node)
        }
      }
    }

    function getParent(node: TSESTree.Node) {
      if (node.parent?.type === 'TSModuleBlock') {
        return namespaceKey(node.parent.parent as TSESTree.TSModuleDeclaration)
      }

      // just in case somehow a non-ts namespace export declaration isn't directly
      // parented to the root Program node
      return rootProgram
    }

    return {
      ExportDefaultDeclaration(node) {
        addNamed('default', node, getParent(node))
      },

      ExportSpecifier(node) {
        addNamed(
          getValue(node.exported),
          node.exported,
          getParent(node.parent!),
          node.exportKind === 'type' || node.parent!.exportKind === 'type',
        )
      },

      ExportNamedDeclaration(node) {
        if (node.declaration == null) {
          return
        }

        if (
          node.declaration.type === 'TSModuleDeclaration' &&
          isTypeOnlyNamespace(node.declaration)
        ) {
          const { id } = node.declaration
          getNamed(
            id.type === 'TSQualifiedName'
              ? namespaceName(id).split('/', 1)[0]
              : namespaceName(id),
            getParent(node),
          ).typeOnlyNamespaces.add(id)
          return
        }

        const parent = getParent(node)

        const isTypeVariableDecl =
          'kind' in node.declaration &&
          // @ts-expect-error - support for old TypeScript versions
          node.declaration.kind === 'type'

        if ('id' in node.declaration && node.declaration.id != null) {
          const { id } = node.declaration
          addNamed(
            // `namespace B.C {}` declares `B` in this scope
            id.type === 'TSQualifiedName'
              ? namespaceName(id).split('/', 1)[0]
              : namespaceName(id),
            id,
            parent,
            declarationKind(node.declaration) === 'type' || isTypeVariableDecl,
          )
        }

        if (
          'declarations' in node.declaration &&
          node.declaration.declarations != null
        ) {
          for (const declaration of node.declaration.declarations) {
            recursivePatternCapture(declaration.id, v => {
              addNamed(
                (v as TSESTree.Identifier).name,
                v,
                parent,
                isTypeVariableDecl,
              )
            })
          }
        }
      },

      ExportAllDeclaration(node) {
        if (node.source == null) {
          return
        } // not sure if this is ever true

        // `export * as X from path` exports only the name X. Even with
        // `export type`, X is a namespace alias: it conflicts with a value
        // named X, but merges with a type named X
        if (node.exported) {
          addNamed(getValue(node.exported), node.exported, getParent(node))
          return
        }

        const remoteExports = ModuleInfo.get(node.source.value, context)
        if (remoteExports == null) {
          return
        }

        if (remoteExports.parseError) {
          reportModuleParseErrors(context, remoteExports, node)
          return
        }

        const parent = getParent(node)

        let any = false

        for (const name of getExportNames(remoteExports)) {
          if (name !== 'default') {
            any = true // poor man's filter
            getNamed(name, parent).stars.push({ node, remote: remoteExports })
          }
        }

        if (!any) {
          context.report({
            node: node.source,
            messageId: 'noNamed',
            data: { module: node.source.value },
          })
        }
      },

      'Program:exit'() {
        for (const [, named] of namespace) {
          for (const [name, exports] of named) {
            placeStarExports(name, exports)

            // `export * as X` is an import declaration; TypeScript rejects it
            // sharing a name with a type-only namespace, unlike value
            // declarations.
            if (
              [...exports.value].some(
                node =>
                  node.type !== 'ExportAllDeclaration' &&
                  node.parent?.type === 'ExportAllDeclaration',
              )
            ) {
              for (const node of exports.typeOnlyNamespaces) {
                exports.value.add(node)
              }
            }

            // a local class or enum declares a type as well: it collides with a
            // type an `export *` brings in, though it merges with a local
            // interface
            if (
              [...exports.type].some(
                node => node.type === 'ExportAllDeclaration',
              )
            ) {
              for (const node of exports.value) {
                if (node.parent && declarationKind(node.parent) === 'both') {
                  exports.type.add(node)
                }
              }
            }

            // a type-only specifier is an alias, which also conflicts with an
            // explicit value export of its name
            if ([...exports.value].some(isExplicitValue)) {
              for (const node of exports.type) {
                if (node.parent?.type === 'ExportSpecifier') {
                  exports.value.add(node)
                }
              }
            }

            // a node in both spaces is still one export
            const reported = new Set<TSESTree.Node>()

            for (const nodes of [exports.value, exports.type]) {
              if (nodes.size === 0) {
                continue
              }

              removeTypescriptFunctionOverloads(nodes)
              removeMergedInterfaces(nodes)

              if (nodes.size <= 1) {
                continue
              }

              if (isTypescriptNamespaceMerging(nodes)) {
                continue
              }

              for (const node of nodes) {
                if (
                  reported.has(node) ||
                  shouldSkipTypescriptNamespace(node, nodes)
                ) {
                  continue
                }
                reported.add(node)

                if (name === 'default') {
                  context.report({
                    node,
                    messageId: 'multiDefault',
                  })
                } else {
                  context.report({
                    node,
                    messageId: 'multiNamed',
                    data: { name },
                  })
                }
              }
            }
          }
        }
      },
    }
  },
})
