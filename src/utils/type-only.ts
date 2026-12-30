import type { TSESTree } from '@typescript-eslint/utils'

/**
 * Whether an import/export declaration or specifier is marked type-only itself:
 * `type`, or Flow's `typeof`. The specifiers of a declaration aren't checked.
 */
export function isNodeTypeOnlyImportOrExport(node: TSESTree.Node) {
  return (
    ('importKind' in node &&
      (node.importKind === 'type' ||
        // @ts-expect-error - flow type
        node.importKind === 'typeof')) ||
    ('exportKind' in node && node.exportKind === 'type')
  )
}

/**
 * Whether an import/export declaration is type-only. Inline `type` specifiers
 * count, so `import { type T }` is type-only while a mixed declaration is not.
 */
export function isTypeOnlyImportOrExport(node: TSESTree.Node) {
  return (
    isNodeTypeOnlyImportOrExport(node) ||
    ('specifiers' in node &&
      node.specifiers.length > 0 &&
      node.specifiers.every(specifier =>
        isNodeTypeOnlyImportOrExport(specifier),
      ))
  )
}
