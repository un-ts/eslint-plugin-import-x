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

/**
 * Whether a JSX tag name is an intrinsic element (`<div>`), rather than a
 * reference to a binding. A lowercase root of a member expression
 * (`<div.Component>`) does reference a binding.
 */
export function isIntrinsicElementTag(tagName: TSESTree.JSXTagNameExpression) {
  return tagName.type === 'JSXIdentifier' && /^[a-z]/.test(tagName.name)
}
