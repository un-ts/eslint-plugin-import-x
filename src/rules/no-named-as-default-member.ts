/** Rule to warn about potentially confused use of name exports */

import type { TSESTree } from '@typescript-eslint/utils'

import { getExportKind, hasExplicitExport, ModuleInfo } from '../core/index.js'
import {
  createRule,
  declaredScope,
  importDeclaration,
  isInJSXClosingElement,
} from '../utils/index.js'
import { reportModuleParseErrors } from '../utils/report-module-parse-errors.js'

type MessageId = 'member'

export default createRule<[], MessageId>({
  name: 'no-named-as-default-member',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Helpful warnings',
      description: 'Forbid use of exported name as property of default export.',
    },
    schema: [],
    messages: {
      member:
        "Caution: `{{objectName}}` also has a named export `{{propName}}`. Check if you meant to write `import {{{propName}}} from '{{sourcePath}}'` instead.",
    },
  },
  defaultOptions: [],
  create(context) {
    const fileImports = new Map<
      string,
      { moduleInfo: ModuleInfo; sourcePath: string }
    >()
    const allPropertyLookups = new Map<
      string,
      Array<{
        node: TSESTree.Node
        object: TSESTree.Identifier | TSESTree.JSXIdentifier
        propName: string
      }>
    >()

    function storePropertyLookup(
      object: TSESTree.Identifier | TSESTree.JSXIdentifier,
      propName: string,
      node: TSESTree.Node,
    ) {
      const lookups = allPropertyLookups.get(object.name) || []
      lookups.push({ node, object, propName })
      allPropertyLookups.set(object.name, lookups)
    }

    return {
      ImportDefaultSpecifier(node) {
        const declaration = importDeclaration(context, node)
        const moduleInfo = ModuleInfo.get(declaration.source.value, context)
        if (moduleInfo == null) {
          return
        }

        if (moduleInfo.parseError) {
          reportModuleParseErrors(context, moduleInfo, declaration)
          return
        }

        fileImports.set(node.local.name, {
          moduleInfo,
          sourcePath: declaration.source.value,
        })
      },

      MemberExpression(node) {
        // `foo[bar]` doesn't access a member named `bar`
        if (
          !node.computed &&
          node.object.type === 'Identifier' &&
          node.property.type === 'Identifier'
        ) {
          storePropertyLookup(node.object, node.property.name, node)
        }
      },

      JSXMemberExpression(node) {
        if (
          node.object.type === 'JSXIdentifier' &&
          !isInJSXClosingElement(node)
        ) {
          storePropertyLookup(node.object, node.property.name, node)
        }
      },

      VariableDeclarator(node) {
        if (
          node.id.type !== 'ObjectPattern' ||
          node.init?.type !== 'Identifier'
        ) {
          return
        }

        for (const prop of node.id.properties) {
          // true for rest properties and computed keys
          if (!('key' in prop) || prop.computed || !('name' in prop.key)) {
            continue
          }
          storePropertyLookup(node.init, prop.key.name, prop.key)
        }
      },

      'Program:exit'() {
        for (const [objectName, lookups] of allPropertyLookups) {
          const fileImport = fileImports.get(objectName)
          if (fileImport == null) {
            continue
          }

          for (const { propName, object, node } of lookups) {
            // the default import can have a "default" property
            if (propName === 'default') {
              continue
            }
            if (!hasExplicitExport(fileImport.moduleInfo, propName)) {
              continue
            }
            // an exported type can't be what a value member access was meant to be
            if (getExportKind(fileImport.moduleInfo, propName) === 'type') {
              continue
            }
            // a parameter or local variable may shadow the import
            if (declaredScope(context, object) !== 'module') {
              continue
            }

            context.report({
              node,
              messageId: 'member',
              data: {
                objectName,
                propName,
                sourcePath: fileImport.sourcePath,
              },
            })
          }
        }
      },
    }
  },
})
