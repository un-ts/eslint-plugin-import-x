import type { TSESTree } from '@typescript-eslint/types'

export const getValue = (
  node: TSESTree.Identifier | TSESTree.StringLiteral,
) => {
  switch (node.type) {
    case 'Identifier': {
      return node.name
    }
    case 'Literal': {
      return node.value
    }
    default: {
      throw new Error(`Unsupported node type: ${(node as TSESTree.Node).type}`)
    }
  }
}
