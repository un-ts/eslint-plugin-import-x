import type { TSESTree } from '@typescript-eslint/utils'

/** Older versions of `@typescript-eslint/parser` only have `argument`. */
function getSource(node: TSESTree.TSImportType) {
  const source = (node.source ??
    (node.argument as TSESTree.TSLiteralType | undefined)?.literal) as
    TSESTree.StringLiteral | undefined
  return typeof source?.value === 'string' ? source : undefined
}

/**
 * What `import('./x').Foo.Bar` in a type position uses of `./x`: `Foo`. `name`
 * is `undefined` for `typeof import('./x')`, which uses the whole module.
 */
export function getImportTypeUsage(node: TSESTree.TSImportType) {
  const source = getSource(node)
  if (source === undefined) {
    return
  }
  let qualifier = node.qualifier
  while (qualifier?.type === 'TSQualifiedName') {
    qualifier = qualifier.left
  }
  return {
    source,
    name: qualifier?.type === 'Identifier' ? qualifier.name : undefined,
  }
}
