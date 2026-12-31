import path from 'node:path'

import type { TSESTree } from '@typescript-eslint/utils'
import { minimatch } from 'minimatch'

import { cjsRequire } from '../require.js'
import type { RuleContext } from '../types.js'
import { createRule, declaredScope, pkgUp } from '../utils/index.js'

function getEntryPoint(context: RuleContext) {
  const pkgPath = pkgUp({
    cwd: context.physicalFilename,
  })!
  try {
    return cjsRequire.resolve(path.dirname(pkgPath))
  } catch {
    // Assume the package has no entrypoint (e.g. CLI packages)
    // in which case `cjsRequire.resolve` would throw.
    return null
  }
}

function isExportsProperty({ computed, property }: TSESTree.MemberExpression) {
  return computed
    ? property.type !== 'Literal' || property.value === 'exports'
    : property.type === 'Identifier' && property.name === 'exports'
}

export interface Options {
  exceptions?: string[]
}

export type MessageId = 'notAllowed'

export default createRule<[Options?], MessageId>({
  name: 'no-import-module-exports',
  meta: {
    type: 'problem',
    docs: {
      category: 'Module systems',
      description: 'Forbid import statements with CommonJS module.exports.',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          exceptions: { type: 'array' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      notAllowed:
        "Cannot use import declarations in modules that export using CommonJS (module.exports = 'foo' or exports.bar = 'hi')",
    },
  },
  defaultOptions: [],
  create(context) {
    const importDeclarations: TSESTree.ImportDeclaration[] = []
    const entryPoint = getEntryPoint(context)
    const options = context.options[0] || {}

    let alreadyReported = false

    return {
      ImportDeclaration(node) {
        // `import type` and Flow's `import typeof` are erased at runtime.
        // The AST types only declare `'value' | 'type'`, so widen before
        // comparing.
        const importKind: string | undefined = node.importKind
        if (importKind !== 'type' && importKind !== 'typeof') {
          importDeclarations.push(node)
        }
      },
      MemberExpression(node) {
        if (alreadyReported) {
          return
        }

        if (
          node.object.type !== 'Identifier' ||
          !/^(module|exports)$/.test(node.object.name)
        ) {
          return
        }

        // `module.hot`, `module.id` and the like don't export anything
        if (node.object.name === 'module' && !isExportsProperty(node)) {
          return
        }

        const filename = context.physicalFilename
        const isEntryPoint = entryPoint === filename

        // `module` or `exports` declared in this file (an import, a variable or
        // a parameter) is not the CommonJS one, so check what this identifier
        // refers to from where it is used
        const scopeType = declaredScope(context, node.object)
        const hasCJSExportReference =
          scopeType === undefined || scopeType === 'global'

        if (
          hasCJSExportReference &&
          !isEntryPoint &&
          !options.exceptions?.some(glob =>
            minimatch(filename, glob, { dot: true, nocomment: true }),
          )
        ) {
          for (const importDeclaration of importDeclarations) {
            context.report({
              node: importDeclaration,
              messageId: 'notAllowed',
            })
          }
          alreadyReported = true
        }
      },
    }
  },
})
