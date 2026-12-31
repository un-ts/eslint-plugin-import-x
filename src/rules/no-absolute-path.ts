import path from 'node:path'

import {
  isAbsolute,
  createRule,
  moduleVisitor,
  makeOptionsSchema,
  resolve,
} from '../utils/index.js'
import type { ModuleOptions } from '../utils/index.js'

export type MessageId = 'absolute'

export default createRule<[ModuleOptions?], MessageId>({
  name: 'no-absolute-path',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Static analysis',
      description: 'Forbid import of modules using absolute paths.',
    },
    fixable: 'code',
    schema: [makeOptionsSchema()],
    messages: {
      absolute: 'Do not import modules using an absolute path',
    },
  },
  defaultOptions: [],
  create(context) {
    const options = { esmodule: true, commonjs: true, ...context.options[0] }
    return moduleVisitor(source => {
      if (!isAbsolute(source.value)) {
        return
      }
      context.report({
        node: source,
        messageId: 'absolute',
        fix(fixer) {
          // node.js and web imports work with posix style paths ("/")
          let relativePath = path.posix.relative(
            path.dirname(context.physicalFilename),
            source.value,
          )
          // `.config/x` would be a package name, so only `..` paths are left as is
          if (relativePath !== '..' && !relativePath.startsWith('../')) {
            relativePath = `./${relativePath}`
          }
          // `/logo.svg` can also be a URL from the root of a dev server, such as
          // Vite's `public` directory, so check that both paths are the same file
          const resolvedPath = resolve(source.value, context)
          if (
            !resolvedPath ||
            resolve(relativePath, context) !== resolvedPath
          ) {
            return null
          }
          return fixer.replaceText(source, JSON.stringify(relativePath))
        },
      })
    }, options)
  },
})
