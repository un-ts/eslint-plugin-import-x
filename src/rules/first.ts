import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import type { RuleContext } from '../types.js'
import { createRule, getTrailingComments } from '../utils/index.js'

function getImportValue(node: TSESTree.ProgramStatement) {
  return node.type === 'ImportDeclaration'
    ? node.source.value
    : 'moduleReference' in node &&
        'expression' in node.moduleReference &&
        'value' in node.moduleReference.expression &&
        node.moduleReference.expression.value
}

function isPossibleDirective(node: TSESTree.ProgramStatement) {
  return (
    node.type === 'ExpressionStatement' &&
    node.expression.type === 'Literal' &&
    typeof node.expression.value === 'string'
  )
}

// `eslint-mdx` with `remark-frontmatter` parses front matter into a node that
// always comes first, before any code
function isFrontMatter(node: TSESTree.ProgramStatement) {
  const type: string = node.type
  return type === 'MDYaml' || type === 'MDToml'
}

// `@dec() export class A {}` starts at `export`, after its decorators
function getStartWithDecorators(node: TSESTree.ProgramStatement) {
  const declaration =
    (node.type === 'ExportNamedDeclaration' ||
      node.type === 'ExportDefaultDeclaration') &&
    node.declaration
  const decorators =
    declaration && 'decorators' in declaration ? declaration.decorators : []
  return decorators.length > 0
    ? Math.min(node.range[0], decorators[0].range[0])
    : node.range[0]
}

export type Options = 'absolute-first' | 'disable-absolute-first'

export type MessageId = 'absolute' | 'order'

export default createRule<[Options?], MessageId>({
  name: 'first',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description: 'Ensure all imports appear before other statements.',
    },
    fixable: 'code',
    schema: [
      {
        type: 'string',
        enum: ['absolute-first', 'disable-absolute-first'],
      },
    ],
    messages: {
      absolute: 'Absolute imports should come before relative imports.',
      order: 'Import in body of module; reorder to top.',
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      Program(n) {
        const body = n.body
        if (!body?.length) {
          return
        }

        const absoluteFirst = context.options[0] === 'absolute-first'
        const { sourceCode } = context
        const originSourceCode = sourceCode.getText()

        let nonImportCount = 0
        let anyExpressions = false
        let anyRelative = false

        let lastLegalImp: TSESTree.ProgramStatement | null = null
        let lastDirective: TSESTree.ProgramStatement | null = null

        const errorInfos: Array<{
          node: TSESTree.ProgramStatement
          range: [number, number]
        }> = []

        let shouldSort = true
        let lastSortNodesIndex = 0

        for (const [index, node] of body.entries()) {
          if (
            !anyExpressions &&
            (isPossibleDirective(node) || isFrontMatter(node))
          ) {
            lastDirective = node
            continue
          }

          anyExpressions = true

          // `import Foo = ns.Foo` is an alias that runs in place, not an import
          // of a module
          if (
            node.type === 'TSImportEqualsDeclaration' &&
            node.moduleReference.type !== 'TSExternalModuleReference'
          ) {
            continue
          }

          if (
            node.type === 'ImportDeclaration' ||
            node.type === 'TSImportEqualsDeclaration'
          ) {
            if (absoluteFirst) {
              const importValue = getImportValue(node)
              if (typeof importValue === 'string' && /^\./.test(importValue)) {
                anyRelative = true
              } else if (anyRelative) {
                context.report({
                  node:
                    node.type === 'ImportDeclaration'
                      ? node.source
                      : node.moduleReference,
                  messageId: 'absolute',
                })
              }
            }

            if (nonImportCount > 0) {
              /** @see https://eslint.org/docs/next/use/migrate-to-9.0.0#-removed-multiple-context-methods */
              for (const variable of (
                sourceCode as unknown as RuleContext
              ).getDeclaredVariables(node)) {
                if (!shouldSort) {
                  break
                }

                for (const reference of variable.references) {
                  if (reference.identifier.range[0] < node.range[1]) {
                    shouldSort = false
                    break
                  }
                }
              }

              if (shouldSort) {
                lastSortNodesIndex = errorInfos.length
              }

              errorInfos.push({
                node,
                range: [body[index - 1].range[1], node.range[1]],
              })
            } else {
              lastLegalImp = node
            }
          } else {
            nonImportCount++
          }
        }

        if (errorInfos.length === 0) {
          return
        }

        const sortNodes = errorInfos.slice(0, lastSortNodesIndex + 1)
        // A comment on a moved import would be left behind, so the whole
        // group is left without an autofix; the rule still reports.
        const insertTarget = lastLegalImp ?? lastDirective
        const canFix =
          (!insertTarget ||
            getTrailingComments(sourceCode, insertTarget).length === 0) &&
          sortNodes.every(
            ({ node: sortNode }) =>
              sourceCode.getCommentsBefore(sortNode).length === 0 &&
              getTrailingComments(sourceCode, sortNode).length === 0,
          )

        for (const [index, { node }] of errorInfos.entries()) {
          let fix: TSESLint.ReportFixFunction | undefined

          if (index < lastSortNodesIndex) {
            fix = canFix
              ? (fixer: TSESLint.RuleFixer) => fixer.insertTextAfter(node, '')
              : undefined
          } else if (index === lastSortNodesIndex) {
            fix = canFix
              ? (fixer: TSESLint.RuleFixer) => {
                  const movedNodes = new Set(sortNodes.map(info => info.node))
                  let previousKept: TSESTree.ProgramStatement
                  const removeFixers = sortNodes.map(({ node, range }) => {
                    const index = body.indexOf(node)
                    if (!movedNodes.has(body[index - 1])) {
                      previousKept = body[index - 1]
                    }
                    const next = body[index + 1]
                    // Without the import between them, the statements around
                    // it can run together, as in `const a = b` and `(c)()`
                    const needsSemicolon =
                      next &&
                      !movedNodes.has(next) &&
                      !sourceCode.getText(previousKept).endsWith(';') &&
                      (/^[(+/[`-]/.test(sourceCode.getText(next)) ||
                        !originSourceCode
                          .slice(node.range[1], next.range[0])
                          .includes('\n'))
                    return fixer.replaceTextRange(
                      range,
                      needsSemicolon ? ';' : '',
                    )
                  })
                  const range = [
                    0,
                    removeFixers[removeFixers.length - 1].range[1],
                  ] as const

                  // Directives such as `'use client'` only work at the very top,
                  // and front matter must stay first, so imports moved up go
                  // after them
                  const insertAfterNode = lastLegalImp ?? lastDirective

                  // Without a semicolon only a line break ends an import, so one
                  // moved from the line of another statement starts a new line
                  // unless the code it now follows ends with `;`
                  let insertSourceCode = ''
                  for (const { range } of sortNodes) {
                    const nodeSourceCode = originSourceCode.slice(...range)
                    const previous =
                      insertSourceCode ||
                      (insertAfterNode
                        ? sourceCode.getText(insertAfterNode)
                        : ';')
                    insertSourceCode +=
                      /^\s*\n/.test(nodeSourceCode) ||
                      (/^\s/.test(nodeSourceCode) && previous.endsWith(';'))
                        ? nodeSourceCode
                        : `\n${nodeSourceCode.trimStart()}`
                  }

                  let replaceSourceCode = ''

                  if (!insertAfterNode) {
                    const separator = insertSourceCode.match(/^(\s+)/)![0]
                    insertSourceCode = insertSourceCode.trim()
                    insertSourceCode +=
                      separator.includes('\n') || insertSourceCode.endsWith(';')
                        ? separator
                        : '\n'
                  }

                  // When inserting after a directive with no trailing newline, add one
                  // to prevent the moved import from being glued to the next statement.
                  const insertingAfterDirective =
                    !lastLegalImp && !!lastDirective
                  // A moved import that shared a line with the statement before it
                  // keeps its leading space; start it on its own line instead, so a
                  // directive without a semicolon doesn't become `'use client' import`
                  if (insertingAfterDirective) {
                    insertSourceCode = `\n${insertSourceCode.trimStart()}`
                  }

                  // Insert right after the statement: any trailing same-line
                  // comment, including `prettier-ignore` and third-party
                  // directives, then follows the moved imports and keeps its
                  // target, instead of being skipped over.
                  const insertFixer = insertAfterNode
                    ? fixer.insertTextAfter(
                        insertAfterNode,
                        (insertingAfterDirective ||
                          !insertSourceCode.endsWith(';')) &&
                          !/^[^\S\n]*\n/.test(
                            originSourceCode.slice(insertAfterNode.range[1]),
                          )
                          ? `${insertSourceCode}\n`
                          : insertSourceCode,
                      )
                    : fixer.insertTextBeforeRange(
                        [getStartWithDecorators(body[0]), body[0].range[1]],
                        insertSourceCode,
                      )

                  const fixers = [insertFixer, ...removeFixers]
                  for (const [i, computedFixer] of fixers.entries()) {
                    replaceSourceCode +=
                      originSourceCode.slice(
                        fixers[i - 1] ? fixers[i - 1].range[1] : 0,
                        computedFixer.range[0],
                      ) + computedFixer.text
                  }

                  return fixer.replaceTextRange(range, replaceSourceCode)
                }
              : undefined
          }
          context.report({
            node,
            messageId: 'order',
            fix,
          })
        }
      },
    }
  },
})
