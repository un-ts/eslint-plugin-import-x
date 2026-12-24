import { RuleTester } from '@typescript-eslint/rule-tester'

import { createRuleTestCaseFunctions } from '../utils.js'

import rule from 'eslint-plugin-import-x/rules/avoid-re-export-all'

const ruleTester = new RuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

ruleTester.run('avoid-re-export-all', rule, {
  valid: [
    tValid({ code: 'export { foo } from "foo";' }),
    tValid({ code: 'export { foo as bar } from "foo";' }),
    tValid({ code: 'export type { foo } from "foo";' }),
    tValid({ code: 'export type * from "foo";' }),
    tValid({ code: 'export type * as foo from "foo";' }),
    // a `declare module` block describes another module's exports
    tValid({ code: `declare module 'foo' { export * from 'bar' }` }),
    tValid({ code: `declare module 'foo' { export * as bar from 'bar' }` }),
  ],

  invalid: [
    tInvalid({
      code: 'export * from "foo";',
      errors: [{ messageId: 'avoidReExport' }],
    }),
    tInvalid({
      code: 'export * as foo from "foo";',
      errors: [{ messageId: 'avoidReExport' }],
    }),
    tInvalid({
      code: `
        export * from 'foo'
        declare module 'foo' {
          export * from 'bar'
        }
      `,
      errors: [{ messageId: 'avoidReExport', line: 2 }],
    }),
  ],
})
