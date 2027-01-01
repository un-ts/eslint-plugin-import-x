import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'

import { createRuleTestCaseFunctions, isESLint10, parsers } from '../utils.js'

import { cjsRequire } from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/group-exports'

const ruleTester = new TSESLintRuleTester({
  languageOptions: {
    parser: cjsRequire(parsers.BABEL),
    parserOptions: {
      requireConfigFile: false,
      babelOptions: {
        configFile: false,
        babelrc: false,
        presets: ['@babel/preset-flow'],
        parserOpts: { plugins: ['flow'] },
      },
    },
  },
})

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

ruleTester.run('group-exports', rule, {
  valid: [
    tValid({ code: 'export const test = true' }),
    tValid({
      code: `
      export default {}
      export const test = true
    `,
    }),
    tValid({
      code: `
      const first = true
      const second = true
      export {
        first,
        second
      }
    `,
    }),
    tValid({
      code: `
      export default {}
      /* test */
      export const test = true
    `,
    }),
    tValid({
      code: `
      export default {}
      // test
      export const test = true
    `,
    }),
    tValid({
      code: `
      export const test = true
      /* test */
      export default {}
    `,
    }),
    tValid({
      code: `
      export const test = true
      // test
      export default {}
    `,
    }),
    tValid({
      code: `
      export { default as module1 } from './module-1'
      export { default as module2 } from './module-2'
    `,
    }),
    tValid({ code: 'module.exports = {} ' }),
    tValid({
      code: `
      module.exports = { test: true,
        another: false }
    `,
    }),
    tValid({ code: 'exports.test = true' }),

    tValid({
      code: `
      module.exports = {}
      const test = module.exports
    `,
    }),
    tValid({
      code: `
      exports.test = true
      const test = exports.test
    `,
    }),
    tValid({
      code: `
      module.exports = {}
      module.exports.too.deep = true
    `,
    }),
    tValid({
      code: `
      module.exports.deep.first = true
      module.exports.deep.second = true
    `,
    }),
    tValid({
      code: `
      module.exports = {}
      exports.too.deep = true
    `,
    }),
    tValid({
      code: `
      export default {}
      const test = true
      export { test }
    `,
    }),
    tValid({
      code: `
      const test = true
      export { test }
      const another = true
      export default {}
    `,
    }),
    tValid({
      code: `
      module.something.else = true
      module.something.different = true
    `,
    }),
    tValid({
      code: `
      module.exports.test = true
      module.something.different = true
    `,
    }),
    tValid({
      code: `
      exports.test = true
      module.something.different = true
    `,
    }),
    tValid({
      code: `
      unrelated = 'assignment'
      module.exports.test = true
    `,
    }),
    tValid({
      skip: isESLint10,
      code: `
      type firstType = {
        propType: string
      };
      const first = {};
      export type { firstType };
      export { first };
    `,
    }),
    tValid({
      skip: isESLint10,
      code: `
      type firstType = {
        propType: string
      };
      type secondType = {
        propType: string
      };
      export type { firstType, secondType };
    `,
    }),
    tValid({
      skip: isESLint10,
      code: `
      export type { type1A, type1B } from './module-1'
      export { method1 } from './module-1'
    `,
    }),

    // `exports` and `module` declared in the file are not the CommonJS ones
    tValid({
      code: `
        function setup(exports) {
          exports.first = true
          exports.second = true
        }
      `,
    }),
    tValid({
      code: `
        function setup(module) {
          module.exports = {}
          return () => { module.exports.first = true }
        }
      `,
    }),
    tValid({
      code: `
        function setup(module) {
          function inner() {
            type module = number
            module.exports.first = true
            module.exports.second = true
          }
        }
      `,
    }),
    tValid({
      code: `
        function setup(module) {
          function middle() {
            function inner() {
              type module = number
              module.exports.first = true
              module.exports.second = true
            }
          }
        }
      `,
    }),
    tValid({
      code: `
        import module from './module'
        module.exports.first = true
        module.exports.second = true
      `,
    }),
    // top-level declarations in script mode resolve to the global scope
    tValid({
      code: `
        const exports = {}
        exports.first = true
        exports.second = true
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
    }),

    // neither are properties of another object
    tValid({
      code: `
        class Plugin {
          constructor() {
            this.exports.first = true
            this.exports.second = true
          }
        }
      `,
    }),
    tValid({
      code: `
        load().module.exports = {}
        load().module.exports.first = true
      `,
    }),
    // dynamic computed properties keep their place, so nested mutations are ignored
    tValid({
      code: `
        exports[getKey()].first = true
        exports[getKey()].second = true
        module.exports[getKey()].first = true
        module.exports[getKey()].second = true
      `,
    }),
    // static nested properties are still ignored
    tValid({
      code: `
        exports.item.first = true
        exports.item.second = true
      `,
    }),
  ],
  invalid: [
    tInvalid({
      code: `
        export const test = true
        export const another = true
      `,
      errors: [
        { messageId: 'ExportNamedDeclaration' },
        { messageId: 'ExportNamedDeclaration' },
      ],
    }),
    tInvalid({
      code: `
        export { method1 } from './module-1'
        export { method2 } from './module-1'
      `,
      errors: [
        { messageId: 'ExportNamedDeclaration' },
        { messageId: 'ExportNamedDeclaration' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = {}
        module.exports.test = true
        module.exports.another = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = {}
        module.exports.test = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = { test: true }
        module.exports.another = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports.test = true
        module.exports.another = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        exports.test = true
        module.exports.another = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = () => {}
        module.exports.attached = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = function tInvalid() {}
        module.exports.attached = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = () => {}
        exports.test = true
        exports.another = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = "non-object"
        module.exports.attached = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      code: `
        module.exports = "non-object"
        module.exports.attached = true
        module.exports.another = true
      `,
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    tInvalid({
      skip: isESLint10,
      code: `
        type firstType = {
          propType: string
        };
        type secondType = {
          propType: string
        };
        const first = {};
        export type { firstType };
        export type { secondType };
        export { first };
      `,
      errors: [
        { messageId: 'ExportNamedDeclaration' },
        { messageId: 'ExportNamedDeclaration' },
      ],
    }),
    tInvalid({
      skip: isESLint10,
      code: `
        export type { type1 } from './module-1'
        export type { type2 } from './module-1'
      `,
      errors: [
        { messageId: 'ExportNamedDeclaration' },
        { messageId: 'ExportNamedDeclaration' },
      ],
    }),
    tInvalid({
      code: `
        function setup(exports, module) {
          exports.local = true
          module.exports = {}
        }
        exports.first = true
        module.exports.second = true
      `,
      errors: [
        { messageId: 'AssignmentExpression', line: 6 },
        { messageId: 'AssignmentExpression', line: 7 },
      ],
    }),
    tInvalid({
      code: `
        exports.first = true
        exports.second = true
      `,
      languageOptions: {
        globals: { exports: 'writable' },
        parserOptions: { sourceType: 'script' },
      },
      errors: [
        { messageId: 'AssignmentExpression' },
        { messageId: 'AssignmentExpression' },
      ],
    }),
    // an ambient Flow declaration doesn't shadow the CommonJS one
    tInvalid({
      code: `
        declare var exports: any
        exports.first = true
        exports.second = true
      `,
      errors: [
        { messageId: 'AssignmentExpression', line: 3 },
        { messageId: 'AssignmentExpression', line: 4 },
      ],
    }),
    // a nested Flow type alias doesn't shadow the CommonJS objects
    tInvalid({
      code: `
        function setup() {
          type module = number
          module.exports.first = true
          module.exports.second = true
        }
      `,
      errors: [
        { messageId: 'AssignmentExpression', line: 4 },
        { messageId: 'AssignmentExpression', line: 5 },
      ],
    }),
    tInvalid({
      code: `
        function setup() {
          type exports = number
          exports.first = true
          exports.second = true
        }
      `,
      errors: [
        { messageId: 'AssignmentExpression', line: 4 },
        { messageId: 'AssignmentExpression', line: 5 },
      ],
    }),
    // Flow casts don't hide the CommonJS object
    tInvalid({
      code: `
        (module: any).exports.first = true;
        (module: any).exports.second = true
      `,
      errors: [
        { messageId: 'AssignmentExpression', line: 2 },
        { messageId: 'AssignmentExpression', line: 3 },
      ],
    }),
    // direct dynamic computed exports are still exports
    tInvalid({
      code: `
        exports[getKey()] = true
        exports[otherKey()] = true
      `,
      errors: [
        { messageId: 'AssignmentExpression', line: 2 },
        { messageId: 'AssignmentExpression', line: 3 },
      ],
    }),
    tInvalid({
      code: `
        module.exports[getKey()] = true
        module.exports[otherKey()] = true
      `,
      errors: [
        { messageId: 'AssignmentExpression', line: 2 },
        { messageId: 'AssignmentExpression', line: 3 },
      ],
    }),
  ],
})

describe('TypeScript', () => {
  const tsRuleTester = new TSESLintRuleTester({
    languageOptions: { parser: cjsRequire(parsers.TS) },
  })

  tsRuleTester.run('group-exports', rule, {
    valid: [
      // `export` in a namespace or in a `declare module` block doesn't export from this file
      tValid({
        code: `
          export const test = true
          namespace Foo {
            export const foo = true
            export const bar = true
          }
        `,
        filename: 'foo.ts',
      }),
      tValid({
        code: `
          declare module 'foo' {
            export function foo(): void
            export function bar(): void
            export type Baz = string
            export type Qux = number
            export { a } from 'quux'
            export { b } from 'quux'
          }
        `,
        filename: 'foo.d.ts',
      }),
      tValid({
        code: `
          function setup(module: unknown) {
            (module as any).exports.first = true;
            (module as any).exports.second = true
          }
        `,
        filename: 'foo.ts',
      }),
      // a wrapped object that is not the CommonJS one
      tValid({
        code: `
          (module.x as any).exports.first = true;
          (module.x as any).exports.second = true
        `,
        filename: 'foo.ts',
      }),
      // a dynamic computed property keeps its depth when the target is wrapped
      tValid({
        code: `
          (exports[getKey()].first as any) = true;
          (exports[getKey()].second as any) = true
        `,
        filename: 'foo.ts',
      }),
      tValid({
        code: `
          (module.exports[getKey()].first as any) = true;
          (module.exports[getKey()].second as any) = true
        `,
        filename: 'foo.ts',
      }),
      // computed identifier keys are dynamic properties, not `module.exports`
      tValid({
        code: `
          module[exports].first = true;
          module[exports].second = true
        `,
        filename: 'foo.ts',
      }),
      tValid({
        code: `
          (module as any)[exports].first = true;
          (module as any)[exports].second = true
        `,
        filename: 'foo.ts',
      }),
    ],
    invalid: [
      tInvalid({
        code: `
          export const test = true
          export namespace Foo {
            export const foo = true
          }
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'ExportNamedDeclaration', line: 2 },
          { messageId: 'ExportNamedDeclaration', line: 3 },
        ],
      }),
      // ambient declarations and type-only imports only type the CommonJS one
      ...[
        'declare const module: any',
        'declare function module(): void',
        'declare class module { static exports: any }',
        'declare enum module { exports }',
        'declare namespace module { let exports: any }',
        "import type module from './types'",
        "import { type module } from './types'",
        "import type module = require('./types')",
      ].map(declaration =>
        tInvalid({
          code: `
            ${declaration}
            module.exports = {}
            module.exports.first = true
          `,
          filename: 'foo.ts',
          errors: [
            { messageId: 'AssignmentExpression', line: 3 },
            { messageId: 'AssignmentExpression', line: 4 },
          ],
        }),
      ),
      ...[
        '(module as any)',
        '(<any>module)',
        '(module satisfies any)',
        'module!',
      ].map(object =>
        tInvalid({
          code: `
              ${object}.exports.first = true;
              ${object}.exports.second = true
            `,
          filename: 'foo.ts',
          errors: [
            { messageId: 'AssignmentExpression', line: 2 },
            { messageId: 'AssignmentExpression', line: 3 },
          ],
        }),
      ),
      tInvalid({
        code: `
          (module as any).exports = {};
          (module as any).exports.a = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (exports as any).a = true;
          (exports as any).b = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (module.exports as any).a = true;
          (module.exports as any).b = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (exports.a as any) = true;
          (exports.b as any) = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          exports.a! = true;
          exports.b! = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (module.exports as any) = {};
          module.exports.a = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (exports[getKey()] as any) = true;
          exports[otherKey()] = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          module['exports'].first = true;
          module['exports'].second = true
        `,
        filename: 'foo.ts',
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
    ],
  })
})

describe('Flow as casts', () => {
  const hermesRuleTester = new TSESLintRuleTester({
    languageOptions: {
      parser: cjsRequire(parsers.HERMES),
      parserOptions: {
        ecmaVersion: 6,
        sourceType: 'module',
      },
    },
  })

  hermesRuleTester.run('group-exports', rule, {
    valid: [
      tValid({
        code: `
          (module as any).something.else = true;
          (module as any).something.different = true;
        `,
      }),
      tValid({
        code: `
          (this as any).exports.first = true;
          (this as any).exports.second = true;
        `,
      }),
      tValid({
        code: `
          (module as any)[exports].first = true;
          (module as any)[exports].second = true;
        `,
      }),
      tValid({
        code: `
          module[exports].first = true;
          module[exports].second = true;
        `,
      }),
    ],
    invalid: [
      tInvalid({
        code: `
          (module as any)['exports'].first = true;
          (module as any)['exports'].second = true;
        `,
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (module as any).exports.first = true;
          (module as any).exports.second = true;
        `,
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (exports as any).first = true;
          (exports as any).second = true;
        `,
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
      tInvalid({
        code: `
          (module.exports as any).first = true;
          (module.exports as any).second = true;
        `,
        errors: [
          { messageId: 'AssignmentExpression', line: 2 },
          { messageId: 'AssignmentExpression', line: 3 },
        ],
      }),
    ],
  })
})
