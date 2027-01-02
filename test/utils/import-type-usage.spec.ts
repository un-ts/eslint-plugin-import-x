import type { TSESTree } from '@typescript-eslint/utils'

import { getImportTypeUsage } from 'eslint-plugin-import-x/utils'

describe('getImportTypeUsage', () => {
  const literal = { type: 'Literal', value: './types' }
  const qualifier = { type: 'Identifier', name: 'Foo' }
  const usageOf = (node: object) =>
    getImportTypeUsage({
      type: 'TSImportType',
      qualifier,
      ...node,
    } as TSESTree.TSImportType)

  it('reads the path from `source`', () => {
    expect(usageOf({ source: literal })).toEqual({
      source: literal,
      name: 'Foo',
    })
  })

  it('reads the path from `argument` of an older parser', () => {
    expect(usageOf({ argument: { type: 'TSLiteralType', literal } })).toEqual({
      source: literal,
      name: 'Foo',
    })
  })

  it('ignores an import type without a literal path', () => {
    expect(usageOf({ argument: { type: 'TSStringKeyword' } })).toBeUndefined()
  })
})
