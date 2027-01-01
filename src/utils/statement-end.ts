import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

/**
 * The node or token a statement ends with.
 *
 * Without semicolons the next statement may start with `;`, which the parser
 * attaches to this one, so that one ends before the `;`.
 */
export function getStatementEnd(
  sourceCode: Readonly<TSESLint.SourceCode>,
  node: TSESTree.Node,
): TSESTree.Node | TSESTree.Token {
  const lastToken = sourceCode.getLastToken(node)
  if (lastToken?.value !== ';') {
    return node
  }
  const tokenBefore = sourceCode.getTokenBefore(lastToken)
  const tokenAfter = sourceCode.getTokenAfter(lastToken)
  return tokenBefore &&
    tokenAfter &&
    tokenBefore.loc.end.line < lastToken.loc.start.line &&
    tokenAfter.loc.start.line === lastToken.loc.start.line
    ? tokenBefore
    : node
}
