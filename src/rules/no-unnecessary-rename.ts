import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import { createRule, getValue } from '../utils/index.js'

/**
 * Names that can't be the local binding of an import in a module: reserved
 * words, strict-mode restrictions, and TypeScript's predefined type names.
 */
const UNBINDABLE_NAMES = new Set([
  'arguments',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'eval',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'let',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',

  'any',
  'bigint',
  'boolean',
  'never',
  'number',
  'object',
  'string',
  'symbol',
  'undefined',
  'unknown',
])

/**
 * Whether the file declares a binding with the given name, or references one it
 * doesn't declare, such as a global.
 *
 * @param scopeManager - The file's scope manager.
 * @param name - The name to look for.
 * @returns Whether the name is in use anywhere in the file.
 */
function isNameUsed(scopeManager: TSESLint.Scope.ScopeManager, name: string) {
  return (
    scopeManager.scopes.some(scope => {
      const variable = scope.set.get(name)
      return (
        variable && (variable.defs.length > 0 || variable.references.length > 0)
      )
    }) ||
    scopeManager.globalScope!.through.some(
      reference => reference.identifier.name === name,
    )
  )
}

/**
 * Whether dropping the alias would only move it to this reference: `{ b }` or
 * `export { b }`.
 *
 * @param identifier - The referencing identifier.
 * @returns Whether the reference relies on the local name.
 */
function isShorthandReference(identifier: TSESTree.Node) {
  const { parent } = identifier
  return (
    (parent?.type === 'Property' &&
      parent.shorthand &&
      parent.value === identifier) ||
    (parent?.type === 'ExportSpecifier' &&
      parent.local === identifier &&
      parent.exported.range[0] === identifier.range[0])
  )
}

export type MessageId = 'unnecessaryRename'

export default createRule<[], MessageId>({
  name: 'no-unnecessary-rename',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description:
        'Forbid renaming a named import when its imported name is free to use.',
    },
    fixable: 'code',
    schema: [],
    messages: {
      unnecessaryRename:
        '`{{imported}}` is imported as `{{local}}`, but `{{imported}}` is free to use in this file.',
    },
  },
  defaultOptions: [],
  create(context) {
    const specifiers: TSESTree.ImportSpecifier[] = []

    return {
      ImportSpecifier(node) {
        specifiers.push(node)
      },

      'Program:exit'() {
        const { sourceCode } = context
        for (const node of specifiers) {
          const imported = getValue(node.imported)
          const local = node.local.name
          if (
            node.imported.type !== 'Identifier' ||
            imported === local ||
            UNBINDABLE_NAMES.has(imported) ||
            isNameUsed(sourceCode.scopeManager!, imported) ||
            specifiers.some(
              other => other !== node && getValue(other.imported) === imported,
            )
          ) {
            continue
          }

          const [variable] = sourceCode.getDeclaredVariables(node)
          if (
            variable.references.some(reference =>
              isShorthandReference(reference.identifier),
            )
          ) {
            continue
          }

          context.report({
            node,
            messageId: 'unnecessaryRename',
            data: { imported, local },
            // vue-eslint-parser marks a `<script setup>` binding used in the
            // template with a reference to the declaration itself, and the
            // template can't be renamed along with it.
            fix: variable.references.some(
              reference => reference.identifier === node.local,
            )
              ? null
              : function* (fixer) {
                  yield fixer.removeRange([
                    node.imported.range[1],
                    node.local.range[1],
                  ])
                  const renamed = new Set<number>()
                  for (const { identifier } of variable.references) {
                    // eslint-scope lists only the opening tag of a JSX element,
                    // typescript-eslint lists both, and the name starts with the
                    // reference in each of them.
                    let name: TSESTree.Node = identifier
                    while (name.parent?.type === 'JSXMemberExpression') {
                      name = name.parent
                    }
                    const element =
                      name.parent?.type === 'JSXOpeningElement'
                        ? name.parent.parent
                        : undefined
                    for (const start of [
                      identifier.range[0],
                      element?.closingElement?.name.range[0],
                    ]) {
                      if (start !== undefined && !renamed.has(start)) {
                        renamed.add(start)
                        yield fixer.replaceTextRange(
                          [start, start + local.length],
                          imported,
                        )
                      }
                    }
                  }
                },
          })
        }
      },
    }
  },
})
