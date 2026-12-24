import type { TSESTree } from '@typescript-eslint/utils'

/**
 * Whether an export statement is inside a TypeScript `namespace` or `declare
 * module` block. It exports a member of that namespace or module there, not a
 * name of the file being linted.
 */
export const isInTSModuleBlock = (node?: TSESTree.Node) =>
  node?.parent?.type === 'TSModuleBlock'

/**
 * A namespace that only declares types is not instantiated, so it occupies no
 * value and merges with any other declaration of its name:
 *
 * ```ts
 * export const Foo = {}
 * export namespace Foo {
 *   export type Bar = string
 * }
 * ```
 */
export function isTypeOnlyNamespace(
  node: TSESTree.TSModuleDeclaration,
): boolean {
  // Babel parses a dotted namespace (`namespace A.B {}`) as nested module
  // declarations rather than a qualified name + block; the typescript-eslint
  // parser always gives the block directly. Babel's shape is outside the
  // TSESTree types, hence the cast.
  const body = node.body as
    TSESTree.TSModuleBlock | TSESTree.TSModuleDeclaration | undefined
  if (body == null) {
    return false
  }
  if (body.type === 'TSModuleDeclaration') {
    return isTypeOnlyNamespace(body)
  }
  return body.body.every(statement => {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement
    switch (declaration?.type) {
      case 'TSInterfaceDeclaration':
      case 'TSTypeAliasDeclaration': {
        return true
      }
      case 'TSModuleDeclaration': {
        return isTypeOnlyNamespace(declaration)
      }
      case 'TSImportEqualsDeclaration': {
        // `import X = A.B` is erased, while `export import X = A.B` adds a
        // runtime property. (A module-reference alias is not allowed inside a
        // namespace, but treat it as instantiating if a parser accepts it.)
        if (declaration.moduleReference.type === 'TSExternalModuleReference') {
          return false
        }
        return (
          statement.type !== 'ExportNamedDeclaration' &&
          !(declaration as { isExport?: boolean }).isExport
        )
      }
      default: {
        return false
      }
    }
  })
}
