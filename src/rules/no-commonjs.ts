/** Rule to prefer ES6 to CJS */

import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'
import {
  createRule,
  declaredVariable,
  isTypeDefinition,
  isTypeOnlyImportOrExport,
} from '../utils/index.js'

export interface NormalizedOptions {
  allowPrimitiveModules?: boolean
  allowRequire?: boolean
  allowConditionalRequire?: boolean
}

export type Options = 'allow-primitive-modules' | NormalizedOptions

type MessageId = 'export' | 'import'

function normalizeLegacyOptions(options: [Options?]): NormalizedOptions {
  if (options.includes('allow-primitive-modules')) {
    return { allowPrimitiveModules: true }
  }
  return (options[0] as NormalizedOptions) || {}
}

function allowPrimitive(
  node: TSESTree.MemberExpression,
  options: NormalizedOptions,
) {
  if (!options.allowPrimitiveModules) {
    return false
  }
  if (node.parent!.type !== 'AssignmentExpression') {
    return false
  }
  return node.parent!.right.type !== 'ObjectExpression'
}

function validateScope(scope: TSESLint.Scope.Scope) {
  return scope.variableScope.type === 'module'
}

// https://github.com/estree/estree/blob/HEAD/es5.md
function isConditional(node: TSESTree.Node) {
  if (
    node.type === 'IfStatement' ||
    node.type === 'TryStatement' ||
    node.type === 'LogicalExpression' ||
    node.type === 'ConditionalExpression'
  ) {
    return true
  }
  if (node.parent) {
    return isConditional(node.parent)
  }
  return false
}

/**
 * Whether a definition only describes a value, like `declare const`, Flow's
 * `declare var` or `import type`, and doesn't create one at runtime.
 */
function isAmbientDefinition(def: TSESLint.Scope.Definition) {
  const nodeType: string = def.node.type
  const declaration = def.parent ?? def.node
  return (
    ('declare' in declaration && declaration.declare) ||
    nodeType.startsWith('Declare') ||
    isTypeDefinition(def) ||
    isTypeOnlyImportOrExport(def.node) ||
    isTypeOnlyImportOrExport(declaration)
  )
}

/**
 * Whether `require`, `module` or `exports` is the CommonJS one, and not an
 * import, a variable or a parameter declared in this file.
 */
function isCommonJSGlobal(context: RuleContext, node: TSESTree.Identifier) {
  const variable = declaredVariable(context, node)
  if (variable == null) return true
  if (variable.scope.type === 'global' && variable.defs.length === 0)
    return true
  // Ignore type-only declarations merged into the same binding, and ambient
  // `declare` declarations: both are type-only and emit no runtime value, so
  // the access still hits the CommonJS global. This holds at any scope depth,
  // e.g. a `declare const module` nested inside a `namespace`.
  const valueDefs = variable.defs.filter(def => def.type !== 'Type')
  return valueDefs.length > 0 && valueDefs.every(isAmbientDefinition)
}

function isLiteralString(node: TSESTree.CallExpressionArgument) {
  return (
    (node.type === 'Literal' && typeof node.value === 'string') ||
    (node.type === 'TemplateLiteral' && node.expressions.length === 0)
  )
}

export default createRule<[Options?], MessageId>({
  name: 'no-commonjs',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Module systems',
      description:
        'Forbid CommonJS `require` calls and `module.exports` or `exports.*`.',
    },
    schema: {
      anyOf: [
        {
          type: 'array',
          items: [
            {
              type: 'string',
              enum: ['allow-primitive-modules'],
            },
          ],
          additionalItems: false,
        },
        {
          type: 'array',
          items: [
            {
              type: 'object',
              properties: {
                allowPrimitiveModules: { type: 'boolean' },
                allowRequire: { type: 'boolean' },
                allowConditionalRequire: { type: 'boolean' },
              },
              additionalProperties: false,
            },
          ],
          additionalItems: false,
        },
      ],
    },
    messages: {
      export: 'Expected "export" or "export default"',
      import: 'Expected "import" instead of "require()"',
    },
  },
  defaultOptions: [],
  create(context) {
    const options = normalizeLegacyOptions(context.options)

    return {
      MemberExpression(node) {
        if (node.object.type !== 'Identifier') {
          return
        }

        // module.exports
        if (
          node.object.name === 'module' &&
          'name' in node.property &&
          node.property.name === 'exports' &&
          !allowPrimitive(node, options) &&
          isCommonJSGlobal(context, node.object)
        ) {
          context.report({ node, messageId: 'export' })
        }

        // exports.
        if (
          node.object.name === 'exports' &&
          isCommonJSGlobal(context, node.object)
        ) {
          context.report({ node, messageId: 'export' })
        }
      },
      CallExpression(call) {
        if (!validateScope(context.sourceCode.getScope(call))) {
          return
        }

        if (call.callee.type !== 'Identifier') {
          return
        }
        if (
          call.callee.name !== 'require' ||
          !isCommonJSGlobal(context, call.callee)
        ) {
          return
        }

        if (call.arguments.length !== 1) {
          return
        }
        if (!isLiteralString(call.arguments[0])) {
          return
        }

        if (options.allowRequire) {
          return
        }

        if (
          options.allowConditionalRequire !== false &&
          isConditional(call.parent!)
        ) {
          return
        }

        // keeping it simple: all 1-string-arg `require` calls are reported
        context.report({
          node: call.callee,
          messageId: 'import',
        })
      },
    }
  },
})
