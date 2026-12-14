import { RuleTester } from '@typescript-eslint/rule-tester'

import { createRuleTestCaseFunctions } from '../utils.js'

import rule from 'eslint-plugin-import-x/rules/avoid-barrel-files'

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

const ruleTester = new RuleTester()

ruleTester.run('avoid-barrel-files', rule, {
  valid: [
    tValid({
      code: `
        const [name, bem, t] = createNamespace('calendar');
        export { name, bem, t };
        export const cloneDate = (date) => new Date(date);
        export function compareDay(a, b) {}
        `,
      }),
      tValid({
        code: `
        export default {
          name: 'Name',
          tel: 'Phone',
          save() {},
          cancel: () => {},
        };
      `,
    }),
    tValid({
      code: `
        let foo;
        export { foo };
      `,
    }),
    tValid({
      code: `
        let foo, bar;
        export { foo, bar };
      `,
    }),
    tValid({
      code: `
        let foo, bar, baz;
        export { foo, bar, baz };
      `,
    }),
    tValid({
      code: `
        let foo, bar, baz, qux;
        export { foo, bar, baz, qux };
      `,
    }),
    tValid({
      code: `
        let foo, bar, baz, qux, quux;
        export { foo, bar, baz, qux };
      `,
    }),
    tValid({
      code: `
        export default function Foo() {
          return 'bar';
        }
      `,
      options: [
        {
          amountOfExportsToConsiderModuleAsBarrel: 0,
        },
      ],
    }),
    tValid({
      code: `
        export default function bar() {}
      `,
      options: [
        {
          amountOfExportsToConsiderModuleAsBarrel: 0,
        },
      ],
    }),
    tValid({
      code: `
        export default class Foo {}
      `,
      options: [
        {
          amountOfExportsToConsiderModuleAsBarrel: 0,
        },
      ],
    }),
    tValid({
      code: `
        export default defineFoo({});
      `,
      options: [
        {
          amountOfExportsToConsiderModuleAsBarrel: 0,
        },
      ],
    }),
    tValid({
      code: `
        class Foo {}
        export { Foo };
      `,
      options: [
        {
          amountOfExportsToConsiderModuleAsBarrel: 0,
        },
      ],
    }),
    tValid({
      code: `export default foo;`,
    }),
  ],

  invalid: [
    tInvalid({
      code: `
        import { bar, baz, qux} from 'foo';
        let foo;
        export { foo, bar, baz, qux,  };
      `,
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      // inline exports count as declarations on both sides, so the one
      // re-export is what tips this module over the threshold
      code: `
        export const a = 1;
        export const b = 2;
        export const c = 3;
        export { d } from 'foo';
      `,
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      // destructured names count as declarations, but the two re-exports still
      // make this a barrel
      code: `
        const [a, b, c] = f();
        export { a, b, c };
        export { d, e } from 'foo';
      `,
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      code: `
        export * from 'foo';
        export * from 'bar';
        export * from 'baz';
        export * from 'qux';
      `,
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      code: `export { foo, bar, baz } from 'foo';`,
      errors: [{ messageId: 'avoidBarrel' }],
      options: [
        {
          amountOfExportsToConsiderModuleAsBarrel: 2,
        },
      ],
    }),
    tInvalid({
      code: 'export default { var1, var2, var3, var4 };',
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      code: 'export default { a: var1, b: var2, c: var3, d: var4 };',
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      code: 'export default { ...var1, ...var2, ...var3, ...var4 };',
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      code: `
        class Foo {}
        class Bar {}
        class Baz {}
        export { Foo, Bar, Baz, Qux };
      `,
      errors: [{ messageId: 'avoidBarrel' }],
    }),
    tInvalid({
      code: `export default foo;`,
      errors: [{ messageId: 'avoidBarrel' }],
      options: [
        {
          amountOfExportsToConsiderModuleAsBarrel: 0,
        },
      ],
    }),
    tInvalid({
      // a named default export counts as an export alongside three re-exports
      code: `
        export default class Foo {}
        export { x } from 'x';
        export { y } from 'y';
        export { z } from 'z';
      `,
      errors: [{ messageId: 'avoidBarrel' }],
    }),
  ],
})
