import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import { createRule, getValue } from '../utils/index.js'

function isComma(token: TSESTree.Token): token is TSESTree.PunctuatorToken {
  return token.type === 'Punctuator' && token.value === ','
}

function removeSpecifiers(
  fixes: TSESLint.RuleFix[],
  fixer: TSESLint.RuleFixer,
  sourceCode: Readonly<TSESLint.SourceCode>,
  specifiers: TSESTree.ImportSpecifier[],
) {
  for (const specifier of specifiers) {
    // remove the trailing comma
    const token = sourceCode.getTokenAfter(specifier)
    if (token && isComma(token)) {
      fixes.push(fixer.remove(token))
    }
    fixes.push(fixer.remove(specifier))
  }
}

function getImportText(
  node: TSESTree.ImportDeclaration,
  sourceCode: Readonly<TSESLint.SourceCode>,
  specifiers: TSESTree.ImportSpecifier[],
  kind: 'type' | 'typeof',
) {
  if (specifiers.length === 0) {
    return ''
  }

  const sourceString = sourceCode.getText(node.source)
  const names = specifiers.map(s => {
    const importedName = getValue(s.imported)
    if (importedName === s.local.name) {
      return importedName
    }
    // keep the quotes of a string name, e.g. `"a-b" as AB`
    return `${sourceCode.getText(s.imported)} as ${s.local.name}`
  })
  // insert a fresh top-level import
  return `import ${kind} {${names.join(', ')}} from ${sourceString};`
}

// https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-3.html#stable-support-resolution-mode-in-import-types
function hasResolutionModeAttribute(node: TSESTree.ImportDeclaration) {
  return node.attributes?.some(
    attr => attr.key.type === 'Literal' && attr.key.value === 'resolution-mode',
  )
}

export type Options =
  | 'inline'
  | 'prefer-inline'
  | 'prefer-top-level'
  | 'prefer-top-level-if-only-type-imports'
  | 'top-level'

type MessageId = 'inline' | 'topLevel' | 'topLevelIfOnlyType'

export default createRule<[Options?], MessageId>({
  name: 'consistent-type-specifier-style',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description:
        'Enforce or ban the use of inline type-only markers for named imports.',
    },
    fixable: 'code',
    schema: [
      {
        type: 'string',
        enum: [
          'prefer-top-level',
          'prefer-inline',
          'prefer-top-level-if-only-type-imports',
          'top-level',
          'inline',
        ],
        default: 'prefer-top-level',
      },
    ],
    messages: {
      inline:
        'Prefer using inline {{kind}} specifiers instead of a top-level {{kind}}-only import.',
      topLevel:
        'Prefer using a top-level {{kind}}-only import instead of inline {{kind}} specifiers.',
      topLevelIfOnlyType:
        'Prefer using a top-level {{kind}}-only import instead of inline {{kind}} specifiers when there are only type imports.',
    },
  },
  defaultOptions: [],
  create(context) {
    const { sourceCode } = context

    if (
      context.options[0] === 'prefer-inline' ||
      context.options[0] === 'inline'
    ) {
      return {
        ImportDeclaration(node) {
          if (node.importKind === 'value' || node.importKind == null) {
            // top-level value / unknown is valid
            return
          }

          if (hasResolutionModeAttribute(node)) {
            return
          }

          const [firstSpecifier] = node.specifiers
          const namedSpecifiers = node.specifiers.filter(
            specifier => specifier.type === 'ImportSpecifier',
          )

          if (
            // no specifiers (import type {} from '') have no specifiers to mark as inline,
            // default and namespace imports are both "inline" and "top-level"
            namedSpecifiers.length === 0
          ) {
            return
          }

          context.report({
            node,
            messageId: 'inline',
            data: {
              kind: node.importKind,
            },
            fix(fixer) {
              // Flow's `import type Foo, { Bar } from 'Foo'`: the default import can
              // only be a type at the top level, where inline markers are a syntax
              // error, so the named specifiers need their own import
              if (firstSpecifier.type === 'ImportDefaultSpecifier') {
                // Leave it to the user to handle comments, the import is rewritten.
                if (sourceCode.getCommentsInside(node).length > 0) {
                  return null
                }
                const names = namedSpecifiers.map(
                  specifier =>
                    `${node.importKind} ${sourceCode.getText(specifier)}`,
                )
                const fromToken = sourceCode.getTokenBefore(node.source)!
                const closeBrace = sourceCode.getTokenBefore(fromToken)!
                const fromText = sourceCode.text.slice(
                  fromToken.range[0],
                  node.range[1],
                )
                return [
                  fixer.removeRange([
                    firstSpecifier.range[1],
                    closeBrace.range[1],
                  ]),
                  fixer.insertTextAfter(
                    node,
                    `\nimport { ${names.join(', ')} } ${fromText}`,
                  ),
                ]
              }

              const kindToken = sourceCode.getFirstToken(node, { skip: 1 })

              return [
                kindToken ? fixer.remove(kindToken) : [],
                node.specifiers.map(specifier =>
                  fixer.insertTextBefore(specifier, `${node.importKind} `),
                ),
              ].flat()
            },
          })
        },
      }
    }

    const onlyTypeImports =
      context.options[0] === 'prefer-top-level-if-only-type-imports'

    // prefer-top-level or prefer-top-level-if-only-type-imports
    return {
      ImportDeclaration(node) {
        if (
          // already top-level is valid
          node.importKind === 'type' ||
          // @ts-expect-error - flow type
          node.importKind === 'typeof' ||
          // no specifiers (import {} from '') cannot have inline - so is valid
          node.specifiers.length === 0 ||
          (node.specifiers.length === 1 &&
            // default imports are both "inline" and "top-level"
            (node.specifiers[0].type === 'ImportDefaultSpecifier' ||
              // namespace imports are both "inline" and "top-level"
              node.specifiers[0].type === 'ImportNamespaceSpecifier'))
        ) {
          return
        }

        const typeSpecifiers: TSESTree.ImportSpecifier[] = []
        const typeofSpecifiers: TSESTree.ImportSpecifier[] = []
        const valueSpecifiers: TSESTree.ImportSpecifier[] = []

        let defaultSpecifier: TSESTree.ImportDefaultSpecifier | null = null

        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportDefaultSpecifier') {
            defaultSpecifier = specifier
            continue
          }

          if (!('importKind' in specifier)) {
            continue
          }

          if (specifier.importKind === 'type') {
            typeSpecifiers.push(specifier)
          } else if (
            // @ts-expect-error - flow type
            specifier.importKind === 'typeof'
          ) {
            typeofSpecifiers.push(specifier)
          } else if (
            specifier.importKind === 'value' ||
            specifier.importKind == null
          ) {
            valueSpecifiers.push(specifier)
          }
        }

        const typeImport = getImportText(
          node,
          sourceCode,
          typeSpecifiers,
          'type',
        )
        const typeofImport = getImportText(
          node,
          sourceCode,
          typeofSpecifiers,
          'typeof',
        )
        const newImports = `${typeImport}\n${typeofImport}`.trim()
        const hasComments = (n: TSESTree.Node) =>
          sourceCode.getCommentsInside(n).length > 0

        if (
          typeSpecifiers.length + typeofSpecifiers.length ===
          node.specifiers.length
        ) {
          // all specifiers have inline specifiers - so we replace the entire import
          const kind = [
            typeSpecifiers.length > 0 ? ('type' as const) : [],
            typeofSpecifiers.length > 0 ? ('typeof' as const) : [],
          ].flat()

          context.report({
            node,
            messageId: onlyTypeImports ? 'topLevelIfOnlyType' : 'topLevel',
            data: {
              kind: kind.join('/'),
            },
            fix(fixer) {
              // Leave it to the user to handle comments, the import is rewritten.
              if (hasComments(node)) {
                return null
              }
              return fixer.replaceText(node, newImports)
            },
          })
        } else if (!onlyTypeImports) {
          // remove specific specifiers and insert new imports for them
          for (const specifier of [...typeSpecifiers, ...typeofSpecifiers]) {
            context.report({
              node: specifier,
              messageId: 'topLevel',
              data: {
                kind: specifier.importKind,
              },
              fix(fixer) {
                const fixes: TSESLint.RuleFix[] = []

                // if there are no value specifiers, then the other report fixer will be called, not this one

                if (valueSpecifiers.length > 0) {
                  // import { Value, type Type } from 'mod';

                  if (
                    [...typeSpecifiers, ...typeofSpecifiers].some(hasComments)
                  ) {
                    return null
                  }

                  // we can just remove the type specifiers
                  removeSpecifiers(fixes, fixer, sourceCode, typeSpecifiers)
                  removeSpecifiers(fixes, fixer, sourceCode, typeofSpecifiers)

                  // make the import nicely formatted by also removing the trailing comma after the last value import
                  // eg
                  // import { Value, type Type } from 'mod';
                  // to
                  // import { Value  } from 'mod';
                  // not
                  // import { Value,  } from 'mod';
                  const maybeComma = sourceCode.getTokenAfter(
                    valueSpecifiers[valueSpecifiers.length - 1],
                  )!
                  if (isComma(maybeComma)) {
                    fixes.push(fixer.remove(maybeComma))
                  }
                } else if (defaultSpecifier) {
                  // import Default, { type Type } from 'mod';

                  // remove the entire curly block so we don't leave an empty one behind
                  // NOTE - the default specifier *must* be the first specifier always!
                  //        so a comma exists that we also have to clean up or else it's bad syntax
                  const comma = sourceCode.getTokenAfter(
                    defaultSpecifier,
                    isComma,
                  )
                  const closingBrace = sourceCode.getTokenAfter(
                    node.specifiers[node.specifiers.length - 1],
                    token => token.type === 'Punctuator' && token.value === '}',
                  )

                  if (sourceCode.commentsExistBetween(comma!, closingBrace!)) {
                    return null
                  }

                  fixes.push(
                    fixer.removeRange([
                      comma!.range[0],
                      closingBrace!.range[1],
                    ]),
                  )
                }

                return [
                  ...fixes,
                  // insert the new imports after the old declaration
                  fixer.insertTextAfter(node, `\n${newImports}`),
                ]
              },
            })
          }
        }
      },
    }
  },
})
