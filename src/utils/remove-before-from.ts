import type { TSESLint } from '@typescript-eslint/utils'

/**
 * Removes the braces of `import def, {}from 'foo'`. A space stays where `from`
 * follows directly, so that it isn't joined to the default import.
 */
export function removeBeforeFrom(
  fixer: TSESLint.RuleFixer,
  sourceCode: Readonly<TSESLint.SourceCode>,
  range: readonly [number, number],
) {
  return fixer.replaceTextRange(
    range,
    sourceCode.getTokenByRangeStart(range[1]) ? ' ' : '',
  )
}
