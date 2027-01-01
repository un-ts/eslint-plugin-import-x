import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'

import {
  declaredVariable,
  isTypeDefinition,
  isVisibleDefinition,
} from './declared-scope.js'
import { isTypeOnlyImportOrExport } from './type-only.js'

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
export function isCommonJSGlobal(
  context: RuleContext,
  node: TSESTree.Identifier,
) {
  let scope: TSESLint.Scope.Scope | null | undefined = declaredVariable(
    context,
    node,
  )?.scope
  while (scope != null) {
    const current: TSESLint.Scope.Scope = scope
    const variable = current.set.get(node.name)
    // Ignore type-only declarations merged into the same binding, and keep
    // looking outward for a runtime binding that shadows the CommonJS one.
    if (
      variable?.defs.some(
        def =>
          !isAmbientDefinition(def) && isVisibleDefinition(current, node, def),
      )
    ) {
      return false
    }
    scope = current.upper
  }
  return true
}
