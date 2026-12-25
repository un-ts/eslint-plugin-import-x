import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'

import rule from 'eslint-plugin-import-x/rules/no-commonjs'

const EXPORT = 'export'
const IMPORT = 'import'

const ruleTester = new TSESLintRuleTester({
  languageOptions: {
    parserOptions: {
      ecmaVersion: 2015,
      sourceType: 'module',
    },
  },
})

ruleTester.run('no-commonjs', rule, {
  valid: [
    // imports
    { code: 'import "x";' },
    { code: 'import x from "x"' },
    { code: 'import { x } from "x"' },

    // exports
    { code: 'export default "x"' },
    { code: 'export function house() {}' },
    {
      code: `  function someFunc() {    const exports = someComputation();    expect(exports.someProp).toEqual({ a: 'value' });  }`,
    },

    // `exports` and `module` declared in the file are not the CommonJS ones
    { code: 'function f(exports) { return () => exports.x }' },
    { code: 'function f(exports) { if (a) { const b = 1; exports.x = b } }' },
    { code: 'const exports = {}; const f = () => exports.x' },
    { code: 'function f(module) { return module.exports }' },
    { code: 'import module from "x"; const f = () => module.exports' },
    { code: 'function module() {}; module.exports = 1' },
    // ambient declarations in a namespace either export a property or are erased
    {
      code: `
        const module = { exports: 1 };
        namespace N {
          export declare const module: any;
          export const x = module.exports;
        }
      `,
    },
    {
      code: `
        const exports = { x: 1 };
        namespace N {
          export declare const exports: any;
          export const x = exports.x;
        }
      `,
    },
    {
      code: `
        namespace N {
          export declare const module: any;
          export const x = module.exports;
        }
      `,
    },
    {
      code: `
        const module = { exports: 1 };
        namespace N {
          declare const module: any;
          export const x = module.exports;
        }
      `,
    },
    {
      code: `
        const exports = { x: 1 };
        namespace N {
          declare const exports: any;
          export const x = exports.x;
        }
      `,
    },
    {
      code: `
        namespace N {
          export function module() {}
          namespace M {
            declare const module: any;
            export const x = module.exports;
          }
        }
      `,
    },
    {
      code: `
        namespace N {
          const module = { exports: 1 };
          namespace M {
            declare const module: any;
            export const x = module.exports;
          }
        }
      `,
    },
    {
      code: `
        namespace Q {
          export const value = { exports: 1 };
        }
        namespace N {
          export import module = Q.value;
          export const x = module.exports;
        }
      `,
    },
    {
      code: `
        namespace Q {
          export const value = { exports: 1 };
        }
        namespace N {
          import module = Q.value;
          namespace M {
            declare const module: any;
            export const x = module.exports;
          }
        }
      `,
    },
    {
      code: `
        namespace N {
          export const value = { exports: 1 };
        }
        import module = N;
        module.exports = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: `
        namespace module {
          export const value = 1;
        }
        module.exports = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: `
        namespace module {
          console.log(1);
        }
        module.exports = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: `
        namespace exports {
          console.log(1);
        }
        exports.x = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: `
        namespace N {
          export interface T {}
        }
        namespace N {
          export const T = 1;
        }
        import exports = N.T;
        exports.x = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: `
        declare namespace N {
          export const value: any;
        }
        import module = N;
        module.exports = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    // top-level declarations in script mode resolve to the global scope
    {
      code: 'const exports = {}; exports.x = 1',
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: 'const module = {}; module.exports = 1',
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },

    // allowed requires
    { code: 'function a() { var x = require("y"); }' }, // nested requires allowed
    { code: 'var a = c && require("b")' }, // conditional requires allowed
    { code: 'require.resolve("help")' }, // methods of require are allowed
    { code: 'require.ensure([])' }, // webpack specific require.ensure is allowed
    { code: 'require([], function(a, b, c) {})' }, // AMD require is allowed
    { code: "var bar = require('./bar', true);" },
    { code: "var bar = proxyquire('./bar');" },
    { code: "var bar = require('./ba' + 'r');" },
    { code: 'var bar = require(`x${1}`);' },
    { code: 'var zero = require(0);' },
    { code: 'require("x")', options: [{ allowRequire: true }] },

    // commonJS doesn't care how the path is built. You can use a function to
    // dynamically build the module path.t st
    { code: 'require(rootRequire("x"))', options: [{ allowRequire: true }] },
    { code: 'require(String("x"))', options: [{ allowRequire: true }] },
    {
      code: 'require(["x", "y", "z"].join("/"))',
      options: [{ allowRequire: true }],
    },

    // commonJS rules should be scoped to commonJS spec. `rootRequire` is not
    // recognized by this commonJS plugin.
    { code: 'rootRequire("x")', options: [{ allowRequire: true }] },
    { code: 'rootRequire("x")', options: [{ allowRequire: false }] },

    {
      code: 'module.exports = function () {}',
      options: ['allow-primitive-modules'],
    },
    {
      code: 'module.exports = function () {}',
      options: [{ allowPrimitiveModules: true }],
    },
    { code: 'module.exports = "foo"', options: ['allow-primitive-modules'] },
    {
      code: 'module.exports = "foo"',
      options: [{ allowPrimitiveModules: true }],
    },

    {
      code: 'if (typeof window !== "undefined") require("x")',
      options: [{ allowRequire: true }],
    },
    {
      code: 'if (typeof window !== "undefined") require("x")',
      options: [{ allowRequire: false }],
    },
    {
      code: 'if (typeof window !== "undefined") { require("x") }',
      options: [{ allowRequire: true }],
    },
    {
      code: 'if (typeof window !== "undefined") { require("x") }',
      options: [{ allowRequire: false }],
    },

    { code: 'try { require("x") } catch (error) {}' },
  ],

  invalid: [
    // imports
    {
      code: 'var x = require("x")',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'x = require("x")',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'require("x")',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'require(`x`)',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'if (typeof window !== "undefined") require("x")',
      options: [{ allowConditionalRequire: false }],
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'if (typeof window !== "undefined") { require("x") }',
      options: [{ allowConditionalRequire: false }],
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'try { require("x") } catch (error) {}',
      options: [{ allowConditionalRequire: false }],
      output: null,
      errors: [{ messageId: IMPORT }],
    },

    // exports
    {
      code: 'exports.face = "palm"',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'module.exports.face = "palm"',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'module.exports = face',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'function f(exports, module) {} function g() { exports.x = module.exports }',
      output: null,
      errors: [{ messageId: EXPORT }, { messageId: EXPORT }],
    },
    {
      code: 'exports = module.exports = {}',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'exports.x = 1',
      languageOptions: {
        globals: { exports: 'writable' },
        parserOptions: { sourceType: 'script' },
      },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    // ambient and type-only declarations do not replace the CommonJS globals
    {
      code: 'declare const module: any; module.exports = 1',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'declare function module(): void; module.exports = 1',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'interface module {}; module.exports = 1',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'import type module from "x"; module.exports = 1',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'import { type module } from "x"; module.exports = 1',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace N {
          declare const module: any;
          export const x = module.exports;
        }
      `,
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace N {
          declare const exports: any;
          export const x = exports.x;
        }
      `,
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace N {
          export const module = { exports: 1 };
          namespace M {
            declare const module: any;
            export const x = module.exports;
          }
        }
      `,
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace N {
          export const exports = { x: 1 };
          namespace M {
            declare const exports: any;
            export const x = exports.x;
          }
        }
      `,
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace Q {
          export const value = { exports: 1 };
        }
        namespace N {
          export import module = Q.value;
          namespace M {
            declare const module: any;
            export const x = module.exports;
          }
        }
      `,
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace Q {
          export const value = { x: 1 };
        }
        namespace N {
          export import exports = Q.value;
          namespace M {
            declare const exports: any;
            export const x = exports.x;
          }
        }
      `,
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace N {
          export interface T {}
        }
        import exports = N.T;
        namespace M {
          declare const exports: any;
          export const x = exports.x;
        }
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace N {
          export interface T {}
        }
        import exports = N;
        exports.x = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace module {
          export interface T {}
        }
        module.exports = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace module {}
        module.exports = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        declare namespace module {
          export const value: any;
        }
        module.exports = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        declare namespace exports {
          export const value: any;
        }
        exports.x = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: `
        namespace N {
          export const value = 1;
        }
        namespace N {
          export interface T {}
        }
        import exports = N.T;
        exports.x = 1;
      `,
      languageOptions: { parserOptions: { sourceType: 'script' } },
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'var x = module.exports = {}',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'module.exports = {}',
      options: ['allow-primitive-modules'],
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'var x = module.exports',
      options: ['allow-primitive-modules'],
      output: null,
      errors: [{ messageId: EXPORT }],
    },
  ],
})
