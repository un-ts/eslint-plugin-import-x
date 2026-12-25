/** Rule to prefer ES6 to CJS */

import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'
import { createRule, declaredVariable } from '../utils/index.js'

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

function getDefinitionDeclaration(definition: TSESLint.Scope.Definition) {
  return definition.type === 'Variable' ? definition.parent : definition.node
}

function isAmbientDefinition(definition: TSESLint.Scope.Definition) {
  if (definition.type === 'Type' || definition.type === 'ImportBinding') {
    return false
  }
  const declaration = getDefinitionDeclaration(definition)
  return (
    declaration != null &&
    'declare' in declaration &&
    declaration.declare === true
  )
}

/**
 * Whether a scope definition creates a runtime binding. Ambient and type-only
 * declarations share the name but do not replace the CommonJS globals.
 */
function isRuntimeDefinition(definition: TSESLint.Scope.Definition) {
  if (definition.type === 'Type') {
    return false
  }

  if (definition.type === 'ImportBinding') {
    const importKind =
      'importKind' in definition.node ? definition.node.importKind : null
    const parentImportKind =
      definition.parent != null && 'importKind' in definition.parent
        ? definition.parent.importKind
        : null
    return (
      (importKind == null || importKind === 'value') &&
      (parentImportKind == null || parentImportKind === 'value')
    )
  }

  return !isAmbientDefinition(definition)
}

function isExportedAmbientDefinition(definition: TSESLint.Scope.Definition) {
  if (!isAmbientDefinition(definition)) {
    return false
  }
  const parentType = getDefinitionDeclaration(definition)?.parent?.type
  return (
    parentType === 'ExportNamedDeclaration' ||
    parentType === 'ExportDefaultDeclaration'
  )
}

/**
 * An exported variable in a runtime namespace is emitted as a property
 * assignment (`N.module = ...`), not as a local binding in the namespace's
 * emitted IIFE. It therefore cannot satisfy a lookup for an enclosing runtime
 * binding.
 */
function isExportedNamespaceVariable(
  scope: TSESLint.Scope.Scope,
  definition: TSESLint.Scope.Definition,
) {
  return (
    scope.type === 'tsModule' &&
    definition.type === 'Variable' &&
    definition.parent.parent?.type === 'ExportNamedDeclaration'
  )
}

function hasRuntimeBinding(scope: TSESLint.Scope.Scope | null, name: string) {
  for (let current = scope; current != null; current = current.upper) {
    const currentScope = current
    if (
      currentScope.set
        .get(name)
        ?.defs.some(
          definition =>
            isRuntimeDefinition(definition) &&
            !isExportedNamespaceVariable(currentScope, definition),
        )
    ) {
      return true
    }
  }
  return false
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
 * Whether `module` or `exports` is the CommonJS one, and not an import, a
 * variable or a parameter declared in this file.
 */
function isCommonJSGlobal(context: RuleContext, node: TSESTree.Identifier) {
  const variable = declaredVariable(context, node)
  if (variable == null) {
    return true
  }
  if (variable.defs.some(isRuntimeDefinition)) {
    return false
  }
  // Exported ambient members are accessed as properties of the namespace
  // object at runtime, so they do not refer to the CommonJS globals.
  if (
    variable.scope.type === 'tsModule' &&
    variable.defs.some(isExportedAmbientDefinition)
  ) {
    return false
  }
  // Other ambient and type-only declarations are erased, so an unqualified
  // reference falls through to an enclosing runtime binding if one exists.
  return !hasRuntimeBinding(variable.scope.upper, variable.name)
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
        else if (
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
        if (call.callee.name !== 'require') {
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
