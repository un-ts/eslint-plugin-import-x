import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'

/**
 * Types don't shadow values. `@babel/eslint-parser` defines Flow types as
 * variables, so they are only recognized by their nodes.
 */
export function isTypeDefinition(def: TSESLint.Scope.Definition) {
  const defType: string = def.type
  const nodeType: string = def.node.type
  return (
    defType === 'Type' ||
    defType === 'TypeParameter' ||
    nodeType === 'TypeAlias' ||
    nodeType === 'InterfaceDeclaration'
  )
}

/**
 * Whether a definition in `scope` is visible to `identifier`. A parameter
 * default can't see what the function body declares.
 */
export function isVisibleDefinition(
  scope: TSESLint.Scope.Scope,
  identifier: TSESTree.Node,
  def: TSESLint.Scope.Definition,
) {
  const bodyStart =
    scope.type === 'function' && scope.block.type !== 'Program'
      ? scope.block.body?.range[0]
      : undefined
  return !(
    bodyStart !== undefined &&
    identifier.range[0] < bodyStart &&
    def.name.range[0] >= bodyStart
  )
}

/**
 * The type of the scope that declares the value a `JSXIdentifier` names.
 *
 * A JSX identifier isn't always recorded as a reference: never by
 * `@babel/eslint-parser`, and only for the opening tag by espree since ESLint
 * v10. So this looks the name up in the enclosing scopes instead.
 */
function declaredScopeOfJsxIdentifier(
  context: RuleContext,
  identifier: TSESTree.JSXIdentifier,
) {
  let scope: TSESLint.Scope.Scope | null =
    context.sourceCode.getScope(identifier)
  while (scope !== null) {
    const current: TSESLint.Scope.Scope = scope
    if (
      current.set
        .get(identifier.name)
        ?.defs.some(
          def =>
            !isTypeDefinition(def) &&
            isVisibleDefinition(current, identifier, def),
        )
    ) {
      return current.type
    }
    scope = current.upper
  }
}

export function declaredVariable(
  context: RuleContext,
  identifier: TSESTree.Identifier,
): TSESLint.Scope.Variable | null | undefined {
  // Look up the reference for this exact identifier: another reference with
  // the same name in this scope (e.g. a type annotation that names the module
  // namespace) can resolve to a different variable. Walk up because a reference
  // can be recorded in an enclosing scope (e.g. a decorator expression).
  let scope: ReturnType<typeof context.sourceCode.getScope> | null =
    context.sourceCode.getScope(identifier)
  while (scope != null) {
    const reference = scope.references.find(x => x.identifier === identifier)
    if (reference != null) return reference.resolved
    scope = scope.upper
  }
}

export function declaredScope(
  context: RuleContext,
  identifier: TSESTree.Identifier | TSESTree.JSXIdentifier,
) {
  if (identifier.type === 'JSXIdentifier') {
    return declaredScopeOfJsxIdentifier(context, identifier)
  }
  return declaredVariable(context, identifier)?.scope.type
}
