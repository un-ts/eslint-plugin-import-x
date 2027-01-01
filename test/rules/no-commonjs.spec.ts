import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'

import { parsers } from '../utils.js'

import { cjsRequire } from 'eslint-plugin-import-x'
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
    // top-level declarations in script mode resolve to the global scope
    {
      code: 'const exports = {}; exports.x = 1',
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: 'const module = {}; module.exports = 1',
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    // an ambient declaration merged with a runtime one is still a local binding
    {
      code: 'declare var module: any; var module: any; declare var exports: any; var exports: any; module.exports = exports.x',
    },
    // a genuine (non-ambient) local binding nested in a namespace still shadows
    {
      code: 'namespace N { const module = { exports: {} }; export const x = module.exports }',
    },
    {
      code: 'namespace N { const exports = {}; export const x = exports.foo }',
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
    // `require` declared in the file is not the CommonJS one
    {
      code: 'import { createRequire } from "module"; const require = createRequire(import.meta.url); const x = require("x")',
    },
    {
      code: 'function require(id: string): any; function require(id: any) { return id } require("x")',
    },
    { code: 'import { require, type Y } from "y"; require("x")' },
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
    {
      code: 'require("x")',
      languageOptions: { globals: { require: 'readonly' } },
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    // ambient declarations only type the CommonJS `require`
    {
      code: 'declare const require: any; require("x")',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'declare function require(id: string): any; require("x")',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'declare function require(id: string): any; declare namespace require { const cache: any } require("x")',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    // type-only imports are erased
    {
      code: 'import type require from "y"; require("x")',
      output: null,
      errors: [{ messageId: IMPORT }],
    },
    {
      code: 'import { type require, y } from "y"; require("x")',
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
    {
      code: 'declare const module: any; module.exports = 1',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'declare const module: any; interface module { x: number }; declare const exports: any; interface exports { x: number }; exports.x = module.exports',
      output: null,
      errors: [{ messageId: EXPORT }, { messageId: EXPORT }],
    },
    // a nested ambient `declare` is type-only, so the access still hits the
    // CommonJS global (https://github.com/un-ts/eslint-plugin-import-x/issues/716)
    {
      code: 'namespace N {\n  declare const module: any\n  export const x = module.exports\n}',
      output: null,
      errors: [{ messageId: EXPORT }],
    },
    {
      code: 'namespace N {\n  declare const exports: any\n  exports.foo = 1\n}',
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

describe('Flow', () => {
  const flowRuleTester = new TSESLintRuleTester({
    languageOptions: {
      parser: cjsRequire(parsers.BABEL),
      parserOptions: {
        sourceType: 'module',
        requireConfigFile: false,
        babelOptions: {
          configFile: false,
          babelrc: false,
          presets: ['@babel/flow'],
          parserOpts: { plugins: ['flow'] },
        },
      },
    },
  })

  flowRuleTester.run('no-commonjs', rule, {
    valid: [{ code: 'const require: any = createRequire(url); require("x")' }],
    invalid: [
      // these only type the CommonJS `require` too
      {
        code: 'declare var require: any; require("x")',
        output: null,
        errors: [{ messageId: IMPORT }],
      },
      {
        code: 'declare function require(id: string): any; require("x")',
        output: null,
        errors: [{ messageId: IMPORT }],
      },
      {
        code: 'type require = string; require("x")',
        output: null,
        errors: [{ messageId: IMPORT }],
      },
      {
        code: 'import type require from "y"; require("x")',
        output: null,
        errors: [{ messageId: IMPORT }],
      },
      {
        code: 'import { typeof require, y } from "y"; require("x")',
        output: null,
        errors: [{ messageId: IMPORT }],
      },
    ],
  })
})
