import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

/**
 * The comments that start on the node's final line, including comments chained
 * onto the line where a previous one ends.
 */
export function getTrailingComments(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node | TSESTree.Token,
) {
  const comments: TSESTree.Comment[] = []
  let last: TSESTree.Node | TSESTree.Token = node
  let next = sourceCode.getTokenAfter(node, { includeComments: true })
  while (
    next &&
    (next.type === 'Line' || next.type === 'Block') &&
    next.loc.start.line === last.loc.end.line
  ) {
    comments.push(next)
    last = next
    next = sourceCode.getTokenAfter(next, { includeComments: true })
  }
  return comments
}

// Also matches the triple-slash and block forms TypeScript accepts
const TS_CHECK_PRAGMA = /^[/*\s]*@ts-(?:no)?check([\s:]|$)/i

// Directives about the line below them, so they belong to it, not to a header.
// @ts-* directives use (?!\w) to allow trailing hyphens (e.g. @ts-expect-error--),
// while other directives use (?![\w-]) to block e.g. biome-ignore-all.
const NEXT_LINE_DIRECTIVE =
  /^[ \t/*]*(?:@ts-(?:expect-error|ignore)(?!\w)|(?:(?:eslint|oxlint)-disable-next-line|biome-ignore|prettier-ignore|type-coverage:ignore-next-line)(?![\w-]))/i

/**
 * The comments on the lines right above the node, each alone on its line, with
 * no blank line between them and the node, in source order.
 */
export function getLeadingComments(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node | TSESTree.Token,
) {
  const comments: TSESTree.Comment[] = []
  let below: TSESTree.Node | TSESTree.Token = node
  let prev = sourceCode.getTokenBefore(node, { includeComments: true })
  while (
    prev &&
    (prev.type === 'Line' || prev.type === 'Block') &&
    prev.loc.end.line === below.loc.start.line - 1
  ) {
    const before = sourceCode.getTokenBefore(prev, { includeComments: true })
    if (before && before.loc.end.line === prev.loc.start.line) {
      break
    }
    // A @ts-nocheck or @ts-check that sits after code would turn on for the
    // whole file if it moved to the top, so it stays where it is
    if (TS_CHECK_PRAGMA.test(prev.value)) {
      break
    }
    // Triple-slash directives are ignored by TypeScript after the first
    // statement, so moving them to the top would change their semantics
    if (
      prev.type === 'Line' &&
      /^\s*\/\s*<(reference|amd-module|amd-dependency)/.test(prev.value)
    ) {
      break
    }
    comments.unshift(prev)
    below = prev
    prev = before
  }
  // A run that reaches the start of the file is its header (a license, a
  // docblock pragma...), not part of the node below it, and stays above every
  // statement. Next-line directives (`@ts-expect-error`,
  // `eslint-disable-next-line`...) are not header, so they and the comments
  // after them still move with the import they sit above.
  if (comments.length > 0 && !sourceCode.getTokenBefore(comments[0])) {
    const directive = comments.findIndex(comment =>
      NEXT_LINE_DIRECTIVE.test(comment.value),
    )
    return directive === -1 ? [] : comments.slice(directive)
  }
  return comments
}
