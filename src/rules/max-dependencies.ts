import type { TSESTree } from '@typescript-eslint/utils'

import {
  createRule,
  isTypeOnlyImportOrExport,
  moduleVisitor,
} from '../utils/index.js'

export interface Options {
  ignoreTypeImports?: boolean
  max?: number
}

export type MessageId = 'max'

export default createRule<[Options?], MessageId>({
  name: 'max-dependencies',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description:
        'Enforce the maximum number of dependencies a module can have.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: { type: 'number' },
          ignoreTypeImports: { type: 'boolean' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      max: 'Maximum number of dependencies ({{max}}) exceeded.',
    },
  },
  defaultOptions: [],
  create(context) {
    const { ignoreTypeImports } = context.options[0] || {}

    const dependencies = new Set<string>() // keep track of dependencies

    let lastNode: TSESTree.StringLiteral // keep track of the last node to report on

    return {
      'Program:exit'() {
        const { max = 10 } = context.options[0] || {}

        if (dependencies.size <= max) {
          return
        }

        context.report({
          node: lastNode,
          messageId: 'max',
          data: {
            max,
          },
        })
      },
      ...moduleVisitor(
        (source, node) => {
          // `require()`, `import()` and re-exports have no `importKind`, but
          // they are dependencies all the same; inline type specifiers and
          // Flow `import typeof` are type-only too.
          const isTypeOnly = isTypeOnlyImportOrExport(node)
          if (!ignoreTypeImports || !isTypeOnly) {
            dependencies.add(source.value)
          }
          lastNode = source
        },
        { commonjs: true },
      ),
    }
  },
})
