import type { TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'
import {
  createRule,
  isCommonJSGlobal,
  isInTSModuleBlock,
} from '../utils/index.js'

export type Literal = string | number | bigint | boolean | RegExp | null

/**
 * Returns an array with names of the properties in the accessor chain for
 * MemberExpression nodes
 *
 * Example:
 *
 * `module.exports = {}` => ['module', 'exports']
 *
 * `module.exports.property = true` => ['module', 'exports', 'property']
 */
function accessorChain(node: TSESTree.MemberExpression) {
  const chain: Array<Literal | undefined> = []

  let exp: TSESTree.Expression = node

  while (exp.type === 'MemberExpression') {
    if ('name' in exp.property) {
      chain.unshift(exp.property.name)
    } else if ('value' in exp.property) {
      chain.unshift(exp.property.value)
    } else {
      // A dynamic computed property still occupies a step in the chain
      chain.unshift(undefined)
    }

    const object = unwrapExpression(exp.object)
    if (object.type === 'Identifier') {
      chain.unshift(object.name)
      break
    }

    exp = object
  }

  return chain
}

type TypeCastExpression = TSESTree.Expression & {
  type: 'TypeCastExpression'
  expression: TSESTree.Expression
}

function isTypeCastExpression(
  node: TSESTree.Expression,
): node is TypeCastExpression {
  return (node.type as string) === 'TypeCastExpression'
}

/** `module as any` or `(module: any)` => `module` */
function unwrapExpression(node: TSESTree.Expression) {
  while (
    node.type === 'TSAsExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSTypeAssertion' ||
    isTypeCastExpression(node)
  ) {
    node = node.expression
  }

  return node
}

/**
 * Whether the accessor chain starts at the CommonJS `module` or `exports`, and
 * not at another object (e.g. `this.exports`) or at an import, a variable or a
 * parameter declared in this file.
 */
function startsAtCommonJSGlobal(
  context: RuleContext,
  node: TSESTree.MemberExpression,
) {
  let object = unwrapExpression(node.object)

  while (object.type === 'MemberExpression') {
    object = unwrapExpression(object.object)
  }

  return (
    object.type === 'Identifier' &&
    (object.name === 'module' || object.name === 'exports') &&
    isCommonJSGlobal(context, object)
  )
}

export type MessageId = 'ExportNamedDeclaration' | 'AssignmentExpression'

export default createRule<[], MessageId>({
  name: 'group-exports',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description:
        'Prefer named exports to be grouped together in a single export declaration.',
    },
    schema: [],
    messages: {
      ExportNamedDeclaration:
        'Multiple named export declarations; consolidate all named exports into a single export declaration',
      AssignmentExpression:
        'Multiple CommonJS exports; consolidate all exports into a single assignment to `module.exports`',
    },
  },
  defaultOptions: [],
  create(context) {
    const nodes = {
      modules: {
        set: new Set<
          | TSESTree.ExportNamedDeclarationWithoutSourceWithMultiple
          | TSESTree.ExportNamedDeclarationWithoutSourceWithSingle
        >(),
        sources: {} as Record<string, TSESTree.ExportNamedDeclaration[]>,
      },
      types: {
        set: new Set<
          | TSESTree.ExportNamedDeclarationWithoutSourceWithMultiple
          | TSESTree.ExportNamedDeclarationWithoutSourceWithSingle
        >(),
        sources: {} as Record<string, TSESTree.ExportNamedDeclaration[]>,
      },
      commonjs: {
        set: new Set<TSESTree.AssignmentExpression>(),
      },
    }

    return {
      ExportNamedDeclaration(node) {
        if (isInTSModuleBlock(node)) {
          return
        }

        const target = node.exportKind === 'type' ? nodes.types : nodes.modules
        if (!node.source) {
          target.set.add(node)
        } else if (Array.isArray(target.sources[node.source.value])) {
          target.sources[node.source.value].push(node)
        } else {
          target.sources[node.source.value] = [node]
        }
      },

      AssignmentExpression(node) {
        const left = unwrapExpression(node.left)

        if (
          left.type !== 'MemberExpression' ||
          !startsAtCommonJSGlobal(context, left)
        ) {
          return
        }

        const chain = accessorChain(left)

        // Assignments to module.exports
        // Deeper assignments are ignored since they just modify what's already being exported
        // (ie. module.exports.exported.prop = true is ignored)
        if (
          chain[0] === 'module' &&
          chain[1] === 'exports' &&
          chain.length <= 3
        ) {
          nodes.commonjs.set.add(node)
          return
        }

        // Assignments to exports (exports.* = *)
        if (chain[0] === 'exports' && chain.length === 2) {
          nodes.commonjs.set.add(node)
          return
        }
      },

      'Program:exit'() {
        // Report multiple `export` declarations (ES2015 modules)
        if (nodes.modules.set.size > 1) {
          for (const node of nodes.modules.set) {
            context.report({
              node,
              messageId: node.type,
            })
          }
        }

        // Report multiple `aggregated exports` from the same module (ES2015 modules)
        for (const node of Object.values(nodes.modules.sources)
          .filter(
            nodesWithSource =>
              Array.isArray(nodesWithSource) && nodesWithSource.length > 1,
          )
          .flat()) {
          context.report({
            node,
            messageId: node.type,
          })
        }

        // Report multiple `export type` declarations (FLOW ES2015 modules)
        if (nodes.types.set.size > 1) {
          for (const node of nodes.types.set) {
            context.report({
              node,
              messageId: node.type,
            })
          }
        }

        // Report multiple `aggregated type exports` from the same module (FLOW ES2015 modules)
        for (const node of Object.values(nodes.types.sources)
          .filter(
            nodesWithSource =>
              Array.isArray(nodesWithSource) && nodesWithSource.length > 1,
          )
          .flat()) {
          context.report({
            node,
            messageId: node.type,
          })
        }

        // Report multiple `module.exports` assignments (CommonJS)
        if (nodes.commonjs.set.size > 1) {
          for (const node of nodes.commonjs.set) {
            context.report({
              node,
              messageId: node.type,
            })
          }
        }
      },
    }
  },
})
