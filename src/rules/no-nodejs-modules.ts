import { importType, createRule, moduleVisitor } from '../utils/index.js'

export interface Options {
  allow?: string[]
}

export type MessageId = 'builtin'

export default createRule<[Options?], MessageId>({
  name: 'no-nodejs-modules',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Module systems',
      description: 'Forbid Node.js builtin modules.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allow: {
            type: 'array',
            uniqueItems: true,
            items: {
              type: 'string',
            },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      builtin: 'Do not import Node.js builtin module "{{moduleName}}"',
    },
  },
  defaultOptions: [],
  create(context) {
    const options = context.options[0] || {}
    const allowed = options.allow || []

    return moduleVisitor(
      (source, node) => {
        // `import type` and `export type` are erased and never load the module.
        // Inline `type` specifiers are not: they can leave `import {} from 'x'`
        if (
          ('importKind' in node &&
            (node.importKind === 'type' ||
              // @ts-expect-error - flow type
              node.importKind === 'typeof')) ||
          ('exportKind' in node && node.exportKind === 'type')
        ) {
          return
        }
        const moduleName = source.value
        if (
          !allowed.includes(moduleName) &&
          importType(moduleName, context) === 'builtin'
        ) {
          context.report({
            node,
            messageId: 'builtin',
            data: {
              moduleName,
            },
          })
        }
      },
      { commonjs: true },
    )
  },
})
