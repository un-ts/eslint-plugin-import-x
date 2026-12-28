import {
  createRule,
  getValue,
  isInTSModuleBlock,
  sourceType,
} from '../utils/index.js'

export default createRule({
  name: 'no-named-export',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description: 'Forbid named exports.',
    },
    schema: [],
    messages: {
      noAllowed: 'Named exports are not allowed.',
    },
  },
  defaultOptions: [],
  create(context) {
    // ignore non-modules
    if (sourceType(context) !== 'module') {
      return {}
    }

    return {
      ExportAllDeclaration(node) {
        if (isInTSModuleBlock(node)) {
          return
        }

        if (node.exported && getValue(node.exported) === 'default') {
          return
        }

        context.report({ node, messageId: 'noAllowed' })
      },

      ExportNamedDeclaration(node) {
        if (isInTSModuleBlock(node)) {
          return
        }

        if (node.specifiers.length === 0) {
          // `export {}` has no declaration and exports nothing
          if (node.declaration) {
            context.report({ node, messageId: 'noAllowed' })
          }
          return
        }

        const someNamed = node.specifiers.some(
          specifier => getValue(specifier.exported) !== 'default',
        )
        if (someNamed) {
          context.report({ node, messageId: 'noAllowed' })
        }
      },
    }
  },
})
