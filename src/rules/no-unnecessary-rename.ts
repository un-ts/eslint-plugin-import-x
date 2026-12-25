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

/**
 * TypeScript's predefined type names and type operators. An import can bind
 * them, but a type reference can't use them.
 */
const TYPESCRIPT_TYPE_KEYWORDS = new Set([
  'any',
  'asserts',
  'bigint',
  'boolean',
  'infer',
  'intrinsic',
  'keyof',
  'never',
  'number',
  'object',
  'readonly',
  'string',
  'symbol',
  'undefined',
  'unique',
  'unknown',
])

/**
 * Whether the file declares a binding with the given name, or references one it
 * doesn't declare, such as a global, a JSX tag or a type.
 *
 * @param scopeManager - The file's scope manager.
 * @param unscopedNames - The names JSX tags and types use.
 * @param name - The name to look for.
 * @returns Whether the name is in use anywhere in the file.
 */
function isNameUsed(
  scopeManager: TSESLint.Scope.ScopeManager,
  unscopedNames: Set<string>,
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
    unscopedNames.has(name)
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

/**
 * Whether the identifier is the name of a type reference or the root of one, as
 * opposed to the operand of `typeof` or an `extends` or `implements` clause.
 *
 * @param identifier - The identifier.
 * @returns Whether it is part of a type reference.
 */
function isInTypeReference(identifier: TSESTree.Identifier) {
  let { parent } = identifier
  while (parent.type === 'TSQualifiedName') {
    parent = parent.parent
  }
  return parent.type === 'TSTypeReference'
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
    const unscopedNames = new Set<string>()
    // Only ESLint 10's eslint-scope and typescript-eslint list JSX tags as
    // references, so they are resolved here for every parser.
    const jsxIdentifiers: TSESTree.JSXIdentifier[] = []
    // The Babel parser doesn't list most uses of a TypeScript type as
    // references.
    const typeIdentifiers: TSESTree.Identifier[] = []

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
        unscopedNames.add(name.name)
      }
    }

    return {
      ImportSpecifier(node) {
        specifiers.push(node)
      },

      JSXOpeningElement: collectJSXTag,
      JSXClosingElement: collectJSXTag,

      // Babel 7 has `TSExpressionWithTypeArguments` for both kinds of heritage.
      ':matches(TSTypeReference, TSTypeQuery, TSInterfaceHeritage, TSClassImplements, TSExpressionWithTypeArguments) > Identifier, TSQualifiedName > Identifier.left'(
        node: TSESTree.Identifier,
      ) {
        typeIdentifiers.push(node)
        unscopedNames.add(node.name)
      },

      // The Babel parser doesn't declare type parameters in a scope either. Their
      // name is a string in Babel 7 and an identifier in every other parser.
      'TSTypeParameter, TSTypeParameter > Identifier, TSMappedType > Identifier'(
        node: TSESTree.Identifier | TSESTree.TSTypeParameter,
      ) {
        if (typeof node.name === 'string') {
          unscopedNames.add(node.name)
        }
      },

      'Program:exit'() {
        const { sourceCode } = context
        // `/** @jsx h */` calls `h` for every tag without a reference to it
        const pragmaNames = new Set(
          sourceCode
            .getAllComments()
            .flatMap(({ value }) => [
              ...value.matchAll(/@jsx(?:Frag)?\s+([\w$]+)/g),
            ])
            .map(match => match[1]),
        )
        for (const node of specifiers) {
          const imported = getValue(node.imported)
          const local = node.local.name
          const localTypes = typeIdentifiers.filter(
            identifier => identifier.name === local,
          )
          if (
            node.imported.type !== 'Identifier' ||
            imported === local ||
            RESERVED_NAMES.has(imported) ||
            pragmaNames.has(imported) ||
            pragmaNames.has(local) ||
            (TYPESCRIPT_TYPE_KEYWORDS.has(imported) &&
              localTypes.some(isInTypeReference)) ||
            isNameUsed(sourceCode.scopeManager!, unscopedNames, imported) ||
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
            // A parser may mark a binding as used with a reference to the
            // declaration itself, which would overlap the removed range. A type
            // that the parser doesn't resolve isn't renamed either, since a type
            // parameter may shadow it.
            fix:
              variable.references.some(
                reference => reference.identifier === node.local,
              ) ||
              localTypes.some(identifier =>
                sourceCode.scopeManager!.scopes.every(scope =>
                  scope.references.every(
                    reference => reference.identifier !== identifier,
                  ),
                ),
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
  },
})
