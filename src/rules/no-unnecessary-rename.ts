import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import { createRule, getValue } from '../utils/index.js'

/**
 * Names that can't be a binding in a module: reserved words and strict-mode
 * restrictions.
 */
const RESERVED_NAMES = new Set([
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
])

/** TypeScript's predefined type names, which a TypeScript import can't bind. */
const TYPESCRIPT_TYPE_NAMES = new Set([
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

/** The template visitor of vue-eslint-parser, as far as this rule uses it. */
interface VueParserServices {
  defineTemplateBodyVisitor?(
    templateVisitor: {
      VElement(node: {
        rawName: string
        variables: Array<{ id: { name: string } }>
      }): void
      VExpressionContainer(node: {
        references: Array<{ id: { name: string } }>
      }): void
    },
    scriptVisitor: TSESLint.RuleListener,
    options: { templateBodyTriggerSelector: string },
  ): TSESLint.RuleListener
}

/**
 * Whether the file declares a binding with the given name, or references one it
 * doesn't declare, such as a global or a name in a Vue template.
 *
 * @param scopeManager - The file's scope manager.
 * @param templateNames - The names a Vue template declares or references.
 * @param name - The name to look for.
 * @returns Whether the name is in use anywhere in the file.
 */
function isNameUsed(
  scopeManager: TSESLint.Scope.ScopeManager,
  templateNames: Set<string>,
  name: string,
) {
  return (
    scopeManager.scopes.some(scope => {
      const variable = scope.set.get(name)
      return (
        variable && (variable.defs.length > 0 || variable.references.length > 0)
      )
    }) ||
    scopeManager.globalScope!.through.some(
      reference => reference.identifier.name === name,
    ) ||
    templateNames.has(name)
  )
}

/**
 * Whether dropping the alias would only move it to this reference: `{ b }` or
 * `export { b }`, or would turn the component `<B>` into the intrinsic element
 * `<a>`.
 *
 * @param identifier - The referencing identifier.
 * @param imported - The imported name.
 * @returns Whether the reference relies on the local name.
 */
function needsAlias(identifier: TSESTree.Node, imported: string) {
  const { parent } = identifier
  return (
    (parent?.type === 'Property' &&
      parent.shorthand &&
      parent.value === identifier) ||
    (parent?.type === 'ExportSpecifier' &&
      parent.local === identifier &&
      parent.exported.range[0] === identifier.range[0]) ||
    ((parent?.type === 'JSXOpeningElement' ||
      parent?.type === 'JSXClosingElement') &&
      /^[a-z]/.test(imported))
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
    const templateNames = new Set<string>()

    const scriptVisitor: TSESLint.RuleListener = {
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
            RESERVED_NAMES.has(imported) ||
            // only the TypeScript parser and Babel set `importKind`
            (node.importKind != null && TYPESCRIPT_TYPE_NAMES.has(imported)) ||
            isNameUsed(sourceCode.scopeManager!, templateNames, imported) ||
            specifiers.some(
              other => other !== node && getValue(other.imported) === imported,
            )
          ) {
            continue
          }

          const [variable] = sourceCode.getDeclaredVariables(node)
          if (
            variable.references.some(reference =>
              needsAlias(reference.identifier, imported),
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
                  // A reference may spell the name with escapes, so its own
                  // range is replaced. eslint-scope lists only the opening tag
                  // of a JSX element and typescript-eslint lists both; the
                  // closing tag's name starts with the escape-free reference.
                  const ends = new Map<number, number>()
                  for (const { identifier } of variable.references) {
                    ends.set(identifier.range[0], identifier.range[1])
                    let name: TSESTree.Node = identifier
                    while (name.parent?.type === 'JSXMemberExpression') {
                      name = name.parent
                    }
                    if (name.parent?.type === 'JSXOpeningElement') {
                      const closing = name.parent.parent.closingElement
                      if (closing) {
                        const start = closing.name.range[0]
                        ends.set(start, start + local.length)
                      }
                    }
                  }
                  for (const [start, end] of ends) {
                    yield fixer.replaceTextRange([start, end], imported)
                  }
                },
          })
        }
      },
    }

    // A Vue template is walked on entering the program, before the imports are
    // checked. A component tag resolves to a binding of the same name, or of its
    // camel-case or Pascal-case spelling.
    return (
      (
        context.sourceCode.parserServices as VueParserServices | undefined
      )?.defineTemplateBodyVisitor?.(
        {
          VElement(node) {
            const camelName = node.rawName.replaceAll(
              /-(\w)/g,
              (_, char: string) => char.toUpperCase(),
            )
            templateNames
              .add(node.rawName)
              .add(camelName)
              .add(camelName.charAt(0).toUpperCase() + camelName.slice(1))
            for (const { id } of node.variables) {
              templateNames.add(id.name)
            }
          },
          VExpressionContainer(node) {
            for (const { id } of node.references) {
              templateNames.add(id.name)
            }
          },
        },
        scriptVisitor,
        { templateBodyTriggerSelector: 'Program' },
      ) ?? scriptVisitor
    )
  },
})
