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
      VDirectiveKey(node: { name: { name: string } }): void
      VExpressionContainer(node: {
        references: Array<{ id: { name: string } }>
      }): void
    },
    scriptVisitor: TSESLint.RuleListener,
    options: { templateBodyTriggerSelector: string },
  ): TSESLint.RuleListener
}

/**
 * Converts a kebab-case name to camel case, as Vue does when it resolves a
 * component or directive to a binding.
 *
 * @param name - The kebab-case name.
 * @returns The camel-case name.
 */
function toCamelCase(name: string) {
  return name.replaceAll(/-(\w)/g, (_, char: string) => char.toUpperCase())
}

/**
 * Whether the file declares a binding with the given name, or references one it
 * doesn't declare, such as a global, a JSX tag or a name in a Vue template.
 *
 * @param scopeManager - The file's scope manager.
 * @param markupNames - The names JSX tags or a Vue template use.
 * @param name - The name to look for.
 * @returns Whether the name is in use anywhere in the file.
 */
function isNameUsed(
  scopeManager: TSESLint.Scope.ScopeManager,
  markupNames: Set<string>,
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
    markupNames.has(name)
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
    const markupNames = new Set<string>()
    // Only ESLint 10's eslint-scope and typescript-eslint list JSX tags as
    // references, so they are resolved here for every parser.
    const jsxIdentifiers: TSESTree.JSXIdentifier[] = []

    const collectJSXTag = (
      node: TSESTree.JSXOpeningElement | TSESTree.JSXClosingElement,
    ) => {
      let name = node.name
      while (name.type === 'JSXMemberExpression') {
        name = name.object
      }
      if (
        name.type === 'JSXIdentifier' &&
        (name !== node.name || !/^[a-z]/.test(name.name))
      ) {
        jsxIdentifiers.push(name)
        markupNames.add(name.name)
      }
    }

    const scriptVisitor: TSESLint.RuleListener = {
      ImportSpecifier(node) {
        specifiers.push(node)
      },

      JSXOpeningElement: collectJSXTag,
      JSXClosingElement: collectJSXTag,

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
            isNameUsed(sourceCode.scopeManager!, markupNames, imported) ||
            specifiers.some(
              other => other !== node && getValue(other.imported) === imported,
            )
          ) {
            continue
          }

          const [variable] = sourceCode.getDeclaredVariables(node)
          const identifiers = new Map<number, TSESTree.Node>()
          for (const { identifier } of variable.references) {
            identifiers.set(identifier.range[0], identifier)
          }
          for (const identifier of jsxIdentifiers.filter(
            identifier => identifier.name === local,
          )) {
            let scope: TSESLint.Scope.Scope | null =
              sourceCode.getScope(identifier)
            while (scope && !scope.set.has(local)) {
              scope = scope.upper
            }
            if (scope?.set.get(local) === variable) {
              identifiers.set(identifier.range[0], identifier)
            }
          }
          if (
            [...identifiers.values()].some(identifier =>
              needsAlias(identifier, imported),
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
                  // A reference may spell the name with escapes, so it is
                  // replaced whole.
                  for (const identifier of identifiers.values()) {
                    yield fixer.replaceText(identifier, imported)
                  }
                },
          })
        }
      },
    }

    // A Vue template is walked on entering the program, before the imports are
    // checked. A component tag resolves to a binding of the same name, or of its
    // camel-case or Pascal-case spelling, and `<Ui.Button>` to `Ui`. A custom
    // directive `v-my-dir` resolves to `vMyDir`.
    return (
      (
        context.sourceCode.parserServices as VueParserServices | undefined
      )?.defineTemplateBodyVisitor?.(
        {
          VElement(node) {
            const [rootName] = node.rawName.split('.', 1)
            const camelName = toCamelCase(rootName)
            markupNames
              .add(rootName)
              .add(camelName)
              .add(camelName.charAt(0).toUpperCase() + camelName.slice(1))
            for (const { id } of node.variables) {
              markupNames.add(id.name)
            }
          },
          VDirectiveKey(node) {
            markupNames.add(toCamelCase(`v-${node.name.name}`))
          },
          VExpressionContainer(node) {
            for (const { id } of node.references) {
              markupNames.add(id.name)
            }
          },
        },
        scriptVisitor,
        { templateBodyTriggerSelector: 'Program' },
      ) ?? scriptVisitor
    )
  },
})
