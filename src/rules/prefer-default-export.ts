import type { TSESTree } from '@typescript-eslint/utils'

import {
  createRule,
  getValue,
  isInTSModuleBlock,
  isTypeOnlyNamespace,
} from '../utils/index.js'

export interface Options {
  target?: 'single' | 'any'
}

export type MessageId = 'single' | 'any'

export default createRule<[Options?], MessageId>({
  name: 'prefer-default-export',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description:
        'Prefer a default export if module exports a single name, or multiple names when using the `any` target.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          target: {
            type: 'string',
            enum: ['single', 'any'],
            default: 'single',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      single: 'Prefer default export on a file with single export.',
      any: 'Prefer default export to be present on every file that has export.',
    },
  },
  defaultOptions: [],
  create(context) {
    let specifierExportCount = 0
    let typeSpecifierExportCount = 0
    let hasDefaultExport = false
    let hasStarExport = false
    let hasTypeExport = false

    let namedExportNode: TSESTree.Node

    // get options. by default we look into files with single export
    const { target = 'single' } = context.options[0] || {}

    function captureDeclaration(identifierOrPattern?: TSESTree.Node | null) {
      switch (identifierOrPattern?.type) {
        case 'ObjectPattern': {
          // recursively capture
          for (const property of identifierOrPattern.properties) {
            captureDeclaration(property.value)
          }

          break
        }
        case 'ArrayPattern': {
          for (const el of identifierOrPattern.elements) {
            // holes (`[, a]`) are `null` and don't export anything
            if (el) {
              captureDeclaration(el)
            }
          }

          break
        }
        case 'AssignmentPattern': {
          captureDeclaration(identifierOrPattern.left)

          break
        }
        case 'RestElement': {
          captureDeclaration(identifierOrPattern.argument)

          break
        }
        default: {
          // assume it's a single standard identifier
          specifierExportCount++
        }
      }
    }

    return {
      ExportDefaultSpecifier(node: TSESTree.Node) {
        if (!isInTSModuleBlock(node.parent)) {
          hasDefaultExport = true
        }
      },

      ExportSpecifier(node) {
        if (isInTSModuleBlock(node.parent)) {
          return
        }

        if (getValue(node.exported) === 'default') {
          hasDefaultExport = true
        } else {
          specifierExportCount++
          if (node.exportKind === 'type' || node.parent.exportKind === 'type') {
            typeSpecifierExportCount++
          }
          namedExportNode = node
        }
      },

      ExportNamedDeclaration(node) {
        // if there are specifiers, node.declaration should be null
        if (!node.declaration || isInTSModuleBlock(node)) {
          return
        }

        const { type } = node.declaration

        if (
          type === 'TSTypeAliasDeclaration' ||
          type === 'TSInterfaceDeclaration' ||
          // a namespace of types can't be a default export either
          (type === 'TSModuleDeclaration' &&
            isTypeOnlyNamespace(node.declaration)) ||
          // @ts-expect-error - legacy parser type
          type === 'TypeAlias' ||
          // @ts-expect-error - legacy parser type
          type === 'InterfaceDeclaration'
        ) {
          specifierExportCount++
          hasTypeExport = true
          return
        }

        if (
          'declarations' in node.declaration &&
          node.declaration.declarations
        ) {
          for (const declaration of node.declaration.declarations) {
            captureDeclaration(declaration.id)
          }
        } else {
          // captures 'export function foo() {}' syntax
          specifierExportCount++
        }

        namedExportNode = node
      },

      ExportDefaultDeclaration(node) {
        if (!isInTSModuleBlock(node)) {
          hasDefaultExport = true
        }
      },

      ExportAllDeclaration(node) {
        if (isInTSModuleBlock(node)) {
          return
        }

        // `export * from` exports names the rule can't count, but
        // `export * as ns from` exports exactly one name, like `export { ns }`
        if (!node.exported) {
          hasStarExport = true
        } else if (getValue(node.exported) === 'default') {
          hasDefaultExport = true
        } else if (node.exportKind === 'type') {
          hasTypeExport = true
        } else {
          specifierExportCount++
          namedExportNode = node
        }
      },

      'Program:exit'() {
        if (
          hasDefaultExport ||
          hasStarExport ||
          hasTypeExport ||
          // only type specifiers, like `export type { Foo }`
          specifierExportCount === typeSpecifierExportCount
        ) {
          return
        }
        if (target === 'single' && specifierExportCount === 1) {
          context.report({
            node: namedExportNode,
            messageId: 'single',
          })
        } else if (target === 'any' && specifierExportCount > 0) {
          context.report({
            node: namedExportNode,
            messageId: 'any',
          })
        }
      },
    }
  },
})
