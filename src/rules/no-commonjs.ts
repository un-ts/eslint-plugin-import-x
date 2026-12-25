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

function getImportEqualsDeclaration(definition: TSESLint.Scope.Definition) {
  return definition.type === 'ImportBinding' &&
    definition.node.type === 'TSImportEqualsDeclaration'
    ? definition.node
    : null
}

function resolveNamespaceScopes(
  context: RuleContext,
  variable: TSESLint.Scope.Variable,
  seen = new Set<TSESLint.Scope.Variable>(),
): TSESLint.Scope.Scope[] {
  if (seen.has(variable)) {
    return []
  }
  seen.add(variable)
  const scopes: TSESLint.Scope.Scope[] = []
  const addScope = (scope: TSESLint.Scope.Scope) => {
    if (!scopes.includes(scope)) {
      scopes.push(scope)
    }
  }
  for (const definition of variable.defs) {
    if (definition.type === 'TSModuleName') {
      const scope = context.sourceCode.getScope(definition.node)
      if (scope.type === 'tsModule') {
        addScope(scope)
      }
      continue
    }
    const importEquals = getImportEqualsDeclaration(definition)
    if (
      importEquals != null &&
      importEquals.importKind !== 'type' &&
      importEquals.moduleReference.type !== 'TSExternalModuleReference'
    ) {
      const target = resolveEntityVariable(
        context,
        importEquals.moduleReference,
        seen,
      )
      if (target != null) {
        for (const scope of resolveNamespaceScopes(context, target, seen)) {
          addScope(scope)
        }
      }
    }
  }
  return scopes
}

function resolveEntityVariable(
  context: RuleContext,
  node: TSESTree.TSImportEqualsDeclaration['moduleReference'],
  seen = new Set<TSESLint.Scope.Variable>(),
): TSESLint.Scope.Variable | null {
  if (node.type === 'TSExternalModuleReference') {
    return null
  }
  const identifiers: TSESTree.Identifier[] = []
  let current: TSESTree.Node = node
  while (current.type === 'TSQualifiedName') {
    identifiers.unshift(current.right)
    current = current.left
  }
  if (current.type !== 'Identifier') {
    return null
  }
  identifiers.unshift(current)
  let variable = declaredVariable(context, identifiers[0]) ?? null
  for (let index = 1; index < identifiers.length && variable != null; index++) {
    let match: TSESLint.Scope.Variable | null = null
    let runtimeMatch: TSESLint.Scope.Variable | null = null
    for (const scope of resolveNamespaceScopes(context, variable, seen)) {
      const candidate = scope.set.get(identifiers[index].name)
      if (candidate == null) {
        continue
      }
      match ??= candidate
      if (variableHasValueMeaning(context, candidate, new Set())) {
        runtimeMatch = candidate
        break
      }
    }
    variable = runtimeMatch ?? match
  }
  return variable
}

function namespaceHasExecutableStatement(
  context: RuleContext,
  node: TSESTree.TSModuleDeclaration,
  seen: Set<TSESLint.Scope.Variable>,
): boolean {
  const body = node.body
  if (body == null) {
    return false
  }
  return body.body.some(statement => {
    switch (statement.type) {
      case 'BlockStatement':
      case 'DebuggerStatement':
      case 'DoWhileStatement':
      case 'ExpressionStatement':
      case 'ForInStatement':
      case 'ForOfStatement':
      case 'ForStatement':
      case 'IfStatement':
      case 'LabeledStatement':
      case 'ReturnStatement':
      case 'SwitchStatement':
      case 'ThrowStatement':
      case 'TryStatement':
      case 'WhileStatement':
      case 'WithStatement':
        return true
      case 'TSModuleDeclaration':
        return namespaceIsInstantiated(context, statement, seen)
      default:
        return false
    }
  })
}

function namespaceIsInstantiated(
  context: RuleContext,
  node: TSESTree.TSModuleDeclaration,
  seen: Set<TSESLint.Scope.Variable>,
): boolean {
  const scope = context.sourceCode.getScope(node)
  return (
    (scope.type === 'tsModule' &&
      [...scope.set.values()].some(variable =>
        variableHasValueMeaning(context, variable, new Set(seen)),
      )) ||
    namespaceHasExecutableStatement(context, node, seen)
  )
}

function variableHasValueMeaning(
  context: RuleContext,
  variable: TSESLint.Scope.Variable,
  seen: Set<TSESLint.Scope.Variable>,
): boolean {
  if (seen.has(variable)) {
    return false
  }
  seen.add(variable)
  return variable.defs.some(definition =>
    definitionHasValueMeaning(context, definition, seen),
  )
}

function definitionHasValueMeaning(
  context: RuleContext,
  definition: TSESLint.Scope.Definition,
  seen = new Set<TSESLint.Scope.Variable>(),
): boolean {
  if (definition.type === 'Type') {
    return false
  }
  if (definition.type === 'TSModuleName') {
    return namespaceIsInstantiated(context, definition.node, seen)
  }
  if (definition.type !== 'ImportBinding') {
    return definition.isVariableDefinition
  }
  const importEquals = getImportEqualsDeclaration(definition)
  if (importEquals != null) {
    if (importEquals.importKind === 'type') {
      return false
    }
    if (importEquals.moduleReference.type === 'TSExternalModuleReference') {
      return true
    }
    const target = resolveEntityVariable(context, importEquals.moduleReference)
    return target == null || variableHasValueMeaning(context, target, seen)
  }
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

/**
 * Whether a scope definition creates a runtime binding. Ambient and type-only
 * declarations share the name but do not replace the CommonJS globals.
 */
function isRuntimeDefinition(
  context: RuleContext,
  definition: TSESLint.Scope.Definition,
  seen = new Set<TSESLint.Scope.Variable>(),
) {
  if (definition.type === 'Type') {
    return false
  }

  if (definition.type === 'ImportBinding') {
    return definitionHasValueMeaning(context, definition, seen)
  }
  if (definition.type === 'TSModuleName') {
    return (
      !isAmbientDefinition(definition) &&
      definitionHasValueMeaning(context, definition, seen)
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
 * An exported variable or import-equals alias in a runtime namespace is emitted
 * as a property assignment (`N.module = ...`), not as a local binding in the
 * namespace's emitted IIFE. It therefore cannot satisfy a lookup for an
 * enclosing runtime binding.
 */
function isExportedNamespaceProperty(
  scope: TSESLint.Scope.Scope,
  definition: TSESLint.Scope.Definition,
) {
  if (scope.type !== 'tsModule') {
    return false
  }
  if (definition.type === 'ImportBinding') {
    return (
      definition.node.type === 'TSImportEqualsDeclaration' &&
      definition.node.parent?.type === 'ExportNamedDeclaration'
    )
  }
  return (
    definition.type === 'Variable' &&
    definition.parent.parent?.type === 'ExportNamedDeclaration'
  )
}

function hasRuntimeBinding(
  context: RuleContext,
  scope: TSESLint.Scope.Scope | null,
  name: string,
) {
  for (let current = scope; current != null; current = current.upper) {
    const currentScope = current
    if (
      currentScope.set
        .get(name)
        ?.defs.some(
          definition =>
            isRuntimeDefinition(context, definition) &&
            !isExportedNamespaceProperty(currentScope, definition),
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
  if (
    variable.defs.some(definition => isRuntimeDefinition(context, definition))
  ) {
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
  return !hasRuntimeBinding(context, variable.scope.upper, variable.name)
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
