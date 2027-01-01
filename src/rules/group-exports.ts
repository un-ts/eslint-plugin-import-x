import type { TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'
import {
  createRule,
  isCommonJSGlobal,
  isInTSModuleBlock,
} from '../utils/index.js'

export type Literal = string | number | bigint | boolean | RegExp | null

/**
 * Returns the property chain when the member expression starts at the CommonJS
 * `module` or `exports`, and `undefined` otherwise.
 *
 * Example:
 *
 * `module.exports = {}` => ['module', 'exports']
 *
 * `module.exports.property = true` => ['module', 'exports', 'property']
 */
function commonjsAccessorChain(
  context: RuleContext,
  node: TSESTree.MemberExpression,
): Array<Literal | undefined> | undefined {
  const chain: Array<Literal | undefined> = []

  let exp: TSESTree.Expression = node

  while (exp.type === 'MemberExpression') {
    if (!exp.computed && 'name' in exp.property) {
      chain.unshift(exp.property.name)
    } else if ('value' in exp.property) {
      chain.unshift(exp.property.value)
    } else {
      // A dynamic computed property still occupies a step in the chain
      chain.unshift(undefined)
    }

    const object = unwrapExpression(exp.object)
    if (object.type === 'Identifier') {
      if (
        (object.name === 'module' || object.name === 'exports') &&
        isCommonJSGlobal(context, object)
      ) {
        chain.unshift(object.name)
        return chain
      }

      return
    }

    exp = object
  }
}

/** `module as any` or `(module: any)` => `module` */
function unwrapExpression(node: TSESTree.Expression) {
  while (
    node.type === 'TSAsExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSTypeAssertion' ||
    // @ts-expect-error -- Flow type cast (module: any)
    node.type === 'TypeCastExpression' ||
    // @ts-expect-error -- Flow as cast (module as any)
    node.type === 'AsExpression'
  ) {
    node = node.expression
  }

  return node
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

        if (left.type !== 'MemberExpression') {
          return
        }

        const chain = commonjsAccessorChain(context, left)
        if (chain == null) {
          return
        }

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
