import type { TSESTree } from '@typescript-eslint/utils'

/**
 * What `import('./x').Foo.Bar` in a type position uses of `./x`: `Foo`. `name`
 * is `undefined` for `typeof import('./x')`, which uses the whole module.
 */
export function getImportTypeUsage(node: TSESTree.TSImportType) {
  // old parsers have no `source`
  const source = node.source as TSESTree.StringLiteral | undefined
  if (typeof source?.value !== 'string') {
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
