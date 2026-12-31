import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'

import { declaredVariable, isTypeDefinition } from './declared-scope.js'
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
  const variable = declaredVariable(context, node)
  if (variable == null) return true
  if (variable.scope.type === 'global' && variable.defs.length === 0)
    return true
  if (variable.scope.type !== 'global' && variable.scope.type !== 'module') {
    return false
  }
  // Ignore type-only declarations merged into the same binding.
  const valueDefs = variable.defs.filter(def => def.type !== 'Type')
  return valueDefs.length > 0 && valueDefs.every(isAmbientDefinition)
}
