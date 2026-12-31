import path from 'node:path'

import type { TSESTree } from '@typescript-eslint/utils'

import {
  getModuleFormat,
  ModuleInfo,
  resolveDeepExport,
} from '../core/index.js'
import { createRule } from '../utils/index.js'
import type { ModuleOptions } from '../utils/index.js'
import { reportModuleParseErrors } from '../utils/report-module-parse-errors.js'

export type MessageId = 'notFound' | 'notFoundDeep'

export default createRule<[ModuleOptions?], MessageId>({
  name: 'named',
  meta: {
    type: 'problem',
    docs: {
      category: 'Static analysis',
      description:
        'Ensure named imports correspond to a named export in the remote file.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          commonjs: {
            type: 'boolean',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      notFound: "{{name}} not found in '{{path}}'",
      notFoundDeep: '{{name}} not found via {{deepPath}}',
    },
  },
  defaultOptions: [],
  create(context) {
    const options = context.options[0] || {}

    function checkSpecifiers(
      key: 'imported' | 'local',
      type: 'ImportSpecifier' | 'ExportSpecifier',
      node: TSESTree.ImportDeclaration | TSESTree.ExportNamedDeclaration,
    ) {
      // ignore local exports and type imports/exports
      if (
        node.source == null ||
        ('importKind' in node &&
          (node.importKind === 'type' ||
            // @ts-expect-error - flow type
            node.importKind === 'typeof')) ||
        ('exportKind' in node && node.exportKind === 'type')
      ) {
        return
      }

      if (node.specifiers.every(im => im.type !== type)) {
        return // no named imports/exports
      }

      const imports = ModuleInfo.get(node.source.value, context)
      if (imports == null || getModuleFormat(imports) === 'ambiguous') {
        return
      }

      if (imports.parseError) {
        reportModuleParseErrors(context, imports, node)
        return
      }

      for (const im of node.specifiers) {
        if (
          im.type !== type ||
          // ignore type imports
          ('importKind' in im &&
            (im.importKind === 'type' ||
              // @ts-expect-error - flow type
              im.importKind === 'typeof'))
        ) {
          continue
        }

        /** @see im is @see TSESTree.ExportSpecifier or @see TSESTree.ImportSpecifier */
        // @ts-expect-error - it sucks, see above
        const imNode = im[key] as TSESTree.Identifier

        const name =
          imNode.name ||
          // @ts-expect-error - old version ast
          (imNode.value as string)

        const deepLookup = resolveDeepExport(imports, name)

        if (!deepLookup.found) {
          if (deepLookup.path.length > 1) {
            const deepPath = deepLookup.path
              .map(i =>
                path.relative(path.dirname(context.physicalFilename), i),
              )
              .join(' -> ')

            context.report({
              node: imNode,
              messageId: 'notFoundDeep',
              data: {
                name,
                deepPath,
              },
            })
          } else {
            context.report({
              node: imNode,
              messageId: 'notFound',
              data: {
                name,
                path: node.source.value,
              },
            })
          }
        }
      }
    }

    return {
      ImportDeclaration: checkSpecifiers.bind(
        null,
        'imported',
        'ImportSpecifier',
      ),

      ExportNamedDeclaration: checkSpecifiers.bind(
        null,
        'local',
        'ExportSpecifier',
      ),

      VariableDeclarator(node) {
        if (
          !options.commonjs ||
          node.type !== 'VariableDeclarator' ||
          // return if it's not an object destructure or it's an empty object destructure
          !node.id ||
          node.id.type !== 'ObjectPattern' ||
          node.id.properties.length === 0 ||
          // return if there is no call expression on the right side
          !node.init ||
          node.init.type !== 'CallExpression'
        ) {
          return
        }

        const call = node.init
        const [source] = call.arguments

        // return if it's not a commonjs require statement with a string source
        if (
          call.callee.type !== 'Identifier' ||
          call.callee.name !== 'require' ||
          call.arguments.length !== 1 ||
          source.type !== 'Literal' ||
          typeof source.value !== 'string'
        ) {
          return
        }

        const variableImports = node.id.properties
        const variableExports = ModuleInfo.get(source.value, context)

        if (
          variableExports == null ||
          getModuleFormat(variableExports) === 'ambiguous'
        ) {
          return
        }

        if (variableExports.parseError) {
          reportModuleParseErrors(
            context,
            variableExports,
            // @ts-expect-error - FIXME: no idea yet
            node,
          )
          return
        }

        for (const im of variableImports) {
          if (
            im.type !== 'Property' ||
            im.computed ||
            !im.key ||
            im.key.type !== 'Identifier'
          ) {
            continue
          }

          const deepLookup = resolveDeepExport(variableExports, im.key.name)

          if (!deepLookup.found) {
            if (deepLookup.path.length > 1) {
              const deepPath = deepLookup.path
                .map(i => path.relative(path.dirname(context.filename), i))
                .join(' -> ')

              context.report({
                node: im.key,
                messageId: 'notFoundDeep',
                data: {
                  name: im.key.name,
                  deepPath,
                },
              })
            } else {
              context.report({
                node: im.key,
                messageId: 'notFound',
                data: {
                  name: im.key.name,
                  path: source.value,
                },
              })
            }
          }
        }
      },
    }
  },
})
