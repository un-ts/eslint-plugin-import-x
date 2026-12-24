import type { TSESTree } from '@typescript-eslint/utils'

/**
 * Whether a JSX identifier or member expression is part of a closing tag name
 * (`</Foo.Bar>`), which mirrors the opening tag and is checked there.
 */
export function isInJSXClosingElement(node: TSESTree.Node) {
  let current = node
  while (current.parent?.type === 'JSXMemberExpression') {
    current = current.parent
  }
  return current.parent?.type === 'JSXClosingElement'
}
