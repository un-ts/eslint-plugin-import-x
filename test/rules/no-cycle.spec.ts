import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'
import type { TestCaseError as TSESLintTestCaseError } from '@typescript-eslint/rule-tester'

import { createRuleTestCaseFunctions, parsers, testFilePath } from '../utils.js'
import type { GetRuleModuleMessageIds } from '../utils.js'

import { cjsRequire as require } from 'eslint-plugin-import-x'
import { createNodeResolver } from 'eslint-plugin-import-x/node-resolver'
import rule from 'eslint-plugin-import-x/rules/no-cycle'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>({
  filename: testFilePath('./cycles/depth-zero.js'),
})

const nodeResolver = createNodeResolver()

// `depth-zero.js` imports only `./es6/depth-one`, so this resolver fails on any
// other specifier resolved against it, such as one written in a dependency.
const ownImportsOnlySettings = {
  'import-x/resolver-next': [
    {
      name: 'own-imports-only-resolver',
      interfaceVersion: 3,
      resolve(modulePath: string, sourceFile: string) {
        if (
          sourceFile === testFilePath('./cycles/depth-zero.js') &&
          modulePath !== './es6/depth-one'
        ) {
          throw new Error(`depth-zero.js does not import ${modulePath}`)
        }
        return nodeResolver.resolve(modulePath, sourceFile)
      },
    },
  ],
}

const createCycleSourceError = (
  source: string,
): TSESLintTestCaseError<GetRuleModuleMessageIds<typeof rule>> => ({
  messageId: 'cycleSource',
  data: { source },
})

ruleTester.run('no-cycle', rule, {
  valid: [
    // this rule doesn't care if the cycle length is 0
    tValid({ code: 'import foo from "./foo.js"' }),

    tValid({ code: 'import _ from "lodash"' }),
    tValid({ code: 'import foo from "@scope/foo"' }),
    tValid({ code: 'var _ = require("lodash")' }),
    tValid({ code: 'var find = require("lodash.find")' }),
    tValid({ code: 'var foo = require("./foo")' }),
    tValid({ code: 'var foo = require("../foo")' }),
    tValid({ code: 'var foo = require("foo")' }),
    tValid({ code: 'var foo = require("./")' }),
    tValid({ code: 'var foo = require("@scope/foo")' }),
    tValid({ code: 'var bar = require("./bar/index")' }),
    tValid({ code: 'var bar = require("./bar")' }),
    tValid({
      code: 'import { foo } from "cycles/external/depth-one"',
      options: [{ ignoreExternal: true }],
      settings: {
        'import-x/resolver': 'webpack',
        'import-x/external-module-folders': ['cycles/external'],
      },
    }),
    tValid({
      code: 'import { foo } from "./external-depth-two"',
      options: [{ ignoreExternal: true }],
      settings: {
        'import-x/resolver': 'webpack',
        'import-x/external-module-folders': ['cycles/external'],
      },
    }),

    tValid({
      code: `import { foo } from "./es6/depth-two"`,
      options: [{ maxDepth: 1 }],
    }),
    tValid({
      code: `import { foo, bar } from "./es6/depth-two"`,
      options: [{ maxDepth: 1 }],
    }),
    tValid({
      code: `import("./es6/depth-two").then(function({ foo }) {})`,
      options: [{ maxDepth: 1 }],
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: `import type { FooType } from "./es6/depth-one"`,
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: `import type { FooType, BarType } from "./es6/depth-one"`,
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    // a type-only import-equals declaration is erased before runtime
    tValid({
      code: `import type FooType = require("./es6/depth-one")`,
    }),
    // so are type-only re-exports
    tValid({
      code: `export type { FooType } from "./es6/depth-one"`,
    }),
    tValid({
      code: `export { type FooType, type BarType } from "./es6/depth-one"`,
    }),
    tValid({
      code: `export type * from "./es6/depth-one"`,
    }),
    tValid({
      code: `export type * as types from "./es6/depth-one"`,
    }),
    tValid({
      code: `function bar(){ return import("./es6/depth-one"); } // #2265 1`,
      options: [{ allowUnsafeDynamicCyclicDependency: true }],
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: `import { foo } from "./es6/depth-one-dynamic"; // #2265 2`,
      options: [{ allowUnsafeDynamicCyclicDependency: true }],
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: `function bar(){ return import("./es6/depth-one"); } // #2265 3`,
      options: [{ allowUnsafeDynamicCyclicDependency: true }],
    }),
    tValid({
      code: `import { foo } from "./es6/depth-one-dynamic"; // #2265 4`,
      options: [{ allowUnsafeDynamicCyclicDependency: true }],
    }),

    tValid({
      code: 'import { bar } from "./flow-types"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: 'import { bar } from "./flow-types-only-importing-type"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: 'import { bar } from "./flow-types-only-importing-multiple-types"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: 'import { bar } from "./flow-typeof"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
  ],

  invalid: [
    // a `.ts` file whose only module syntax is an import bound to `$` is
    // still a module, so the cycle through it is visible
    tInvalid({
      code: `import $b from './dollar-cycle-b'`,
      filename: testFilePath('cycles/dollar-cycle-a.ts'),
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [{ messageId: 'cycle' }],
    }),
    // a value import-equals declaration still closes the cycle
    // a query changes what is imported, not what depends on what
    tInvalid({
      code: 'import { foo } from "./es6/depth-one?custom"',
      settings: {
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'import depthOne = require("./es6/depth-one")',
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'export { type FooType, foo } from "./es6/depth-one"',
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'export * from "./es6/depth-one"',
      errors: [{ messageId: 'cycle' }],
    }),
    // `includeTypes` follows type-only imports and re-exports too
    tInvalid({
      code: 'import type { FooType } from "./es6/depth-one"',
      options: [{ includeTypes: true }],
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'import type FooType = require("./es6/depth-one")',
      options: [{ includeTypes: true }],
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'export type { FooType } from "./es6/depth-one"',
      options: [{ includeTypes: true }],
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'export type * from "./es6/depth-one"',
      options: [{ includeTypes: true }],
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'import { bar } from "./flow-types-only-importing-type"',
      options: [{ includeTypes: true }],
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'import { bar } from "./flow-typeof"',
      options: [{ includeTypes: true }],
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'import { bar } from "./flow-types"',
      options: [{ includeTypes: true }],
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        createCycleSourceError('./flow-types-depth-two:3=>./es6/depth-one:1'),
      ],
    }),
    tInvalid({
      code: 'import { bar } from "./flow-types-some-type-imports"',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: 'import { foo } from "cycles/external/depth-one"',
      errors: [{ messageId: 'cycle' }],
      settings: {
        'import-x/resolver': 'webpack',
        'import-x/external-module-folders': ['cycles/external'],
      },
    }),
    tInvalid({
      code: 'import { foo } from "./external-depth-two"',
      errors: [createCycleSourceError('cycles/external/depth-one:1')],
      settings: {
        'import-x/resolver': 'webpack',
        'import-x/external-module-folders': ['cycles/external'],
      },
    }),

    // with `ignoreExternal`, a relative specifier met during the traversal is
    // never external, so it is not resolved against the linted file
    tInvalid({
      code: 'import { foo } from "./es6/depth-one"',
      options: [{ ignoreExternal: true }],
      settings: ownImportsOnlySettings,
      errors: [{ messageId: 'cycle' }],
    }),

    // Ensure behavior does not change for those tests, with or without
    ...[{}, { allowUnsafeDynamicCyclicDependency: true }].flatMap(opts => [
      tInvalid({
        code: `import { foo } from "./es6/depth-one"`,
        options: [{ ...opts }],
        errors: [{ messageId: 'cycle' }],
      }),
      tInvalid({
        code: `import { foo } from "./es6/depth-one"`,
        options: [{ ...opts, maxDepth: 1 }],
        errors: [{ messageId: 'cycle' }],
      }),
      tInvalid({
        code: `const { foo } = require("./es6/depth-one")`,
        options: [{ ...opts, commonjs: true }],
        errors: [{ messageId: 'cycle' }],
      }),
      tInvalid({
        code: `require(["./es6/depth-one"], d1 => {})`,
        options: [{ ...opts, amd: true }],
        errors: [{ messageId: 'cycle' }],
      }),
      tInvalid({
        code: `define(["./es6/depth-one"], d1 => {})`,
        options: [{ ...opts, amd: true }],
        errors: [{ messageId: 'cycle' }],
      }),
      tInvalid({
        code: `import { foo } from "./es6/depth-one-reexport"`,
        options: [{ ...opts }],
        errors: [{ messageId: 'cycle' }],
      }),
      tInvalid({
        code: `import { foo } from "./es6/depth-two"`,
        options: [{ ...opts }],
        errors: [createCycleSourceError('./depth-one:1')],
      }),
      tInvalid({
        code: `import { foo } from "./es6/depth-two"`,
        options: [{ ...opts, maxDepth: 2 }],
        errors: [createCycleSourceError('./depth-one:1')],
      }),
      tInvalid({
        code: `const { foo } = require("./es6/depth-two")`,
        errors: [createCycleSourceError('./depth-one:1')],
        options: [{ ...opts, commonjs: true }],
      }),
      tInvalid({
        code: `import { two } from "./es6/depth-three-star"`,
        options: [{ ...opts }],
        errors: [createCycleSourceError('./depth-two:1=>./depth-one:1')],
      }),
      tInvalid({
        code: `import one, { two, three } from "./es6/depth-three-star"`,
        options: [{ ...opts }],
        errors: [createCycleSourceError('./depth-two:1=>./depth-one:1')],
      }),
      tInvalid({
        code: `import { bar } from "./es6/depth-three-indirect"`,
        options: [{ ...opts }],
        errors: [createCycleSourceError('./depth-two:1=>./depth-one:1')],
      }),
      tInvalid({
        code: `import { bar } from "./es6/depth-three-indirect"`,
        options: [{ ...opts }],
        errors: [createCycleSourceError('./depth-two:1=>./depth-one:1')],
        languageOptions: { parser: require(parsers.BABEL) },
      }),
      tInvalid({
        code: `import { foo } from "./es6/depth-two"`,
        options: [{ ...opts, maxDepth: Infinity }],
        errors: [createCycleSourceError('./depth-one:1')],
      }),
      tInvalid({
        code: `import { foo } from "./es6/depth-two"`,
        options: [{ ...opts, maxDepth: '∞' }],
        errors: [createCycleSourceError('./depth-one:1')],
      }),
    ]),

    tInvalid({
      code: `import("./es6/depth-three-star")`,
      errors: [createCycleSourceError('./depth-two:1=>./depth-one:1')],
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tInvalid({
      code: `import("./es6/depth-three-indirect")`,
      errors: [createCycleSourceError('./depth-two:1=>./depth-one:1')],
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tInvalid({
      code: `import("./es6/depth-two")`,
      options: [{ maxDepth: Infinity }],
      errors: [createCycleSourceError('./depth-one:1')],
    }),
    tInvalid({
      code: `import("./es6/depth-two")`,
      options: [{ maxDepth: '∞' }],
      errors: [createCycleSourceError('./depth-one:1')],
    }),
    tInvalid({
      code: `function bar(){ return import("./es6/depth-one"); } // #2265 5`,
      errors: [{ messageId: 'cycle' }],
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tInvalid({
      // Dynamic import is not properly caracterized with eslint < 4
      code: `import { foo } from "./es6/depth-one-dynamic"; // #2265 6`,
      errors: [{ messageId: 'cycle' }],
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tInvalid({
      code: `function bar(){ return import("./es6/depth-one"); } // #2265 7`,
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: `import { foo } from "./es6/depth-one-dynamic"; // #2265 8`,
      errors: [{ messageId: 'cycle' }],
    }),

    // Regression for #515: allowUnsafeDynamicCyclicDependency used to bail out of the whole
    // module's traversal on the first dynamic import it found, rather than only ignoring that one
    // edge - hiding a static-only cycle declared elsewhere in the same file. See
    // fixtures/cycles/es6/depth-one-mixed.js for the exact shape (a dynamic import to an unrelated,
    // non-cyclic file, followed by the static import that actually closes the cycle).
    tInvalid({
      code: `import { foo } from "./es6/depth-one-mixed"; // #515 1`,
      options: [{ allowUnsafeDynamicCyclicDependency: true }],
      errors: [createCycleSourceError('./depth-one:8')],
    }),
    // Regression for #515: the same path imported both dynamically and statically must still be
    // traversed via its static declaration - one dynamic declaration to a path must not license
    // ignoring a second, static declaration to that very same path.
    tInvalid({
      code: `import { foo } from "./es6/depth-one-mixed-same-path"; // #515 2`,
      options: [{ allowUnsafeDynamicCyclicDependency: true }],
      errors: [createCycleSourceError('./depth-one:5')],
    }),

    // Side-effect imports have no specifiers, but they still load the module,
    // so they are not type-only imports (#480)
    tInvalid({
      code: `import "./es6/depth-one"`,
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: `import {} from "./es6/depth-one"`,
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: `import "./es6/depth-one-side-effect"`,
      errors: [{ messageId: 'cycle' }],
    }),
    tInvalid({
      code: `import "./typescript-depth-one-side-effect"`,
      errors: [{ messageId: 'cycle' }],
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),
    tInvalid({
      code: `import "./typescript-depth-one-commented-side-effect"`,
      errors: [{ messageId: 'cycle' }],
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),

    tInvalid({
      code: 'import { bar } from "./flow-types-depth-one"',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        createCycleSourceError('./flow-types-depth-two:4=>./es6/depth-one:1'),
      ],
    }),
    tInvalid({
      code: 'import { foo } from "./intermediate-ignore"',
      errors: [{ ...createCycleSourceError('./ignore:1'), line: 1 }],
    }),
    tInvalid({
      code: 'import { foo } from "./ignore"',
      errors: [{ messageId: 'cycle', line: 1 }],
    }),
    tInvalid({
      code: [
        'import first from "./siblings/first"',
        'import second from "./siblings/second"',
        'import firstAgain from "./siblings/first"',
      ].join('\n'),
      errors: [
        { ...createCycleSourceError('./first-cycle:1'), line: 1 },
        { messageId: 'cycle', line: 2 },
      ],
    }),
    tInvalid({
      code: [
        'import direct from "./revisit/direct"',
        'import viaDirect from "./revisit/via-direct"',
      ].join('\n'),
      errors: [
        { messageId: 'cycle', line: 1 },
        { ...createCycleSourceError('./direct:1'), line: 2 },
      ],
    }),
    // #706's original order: the longer route is checked first, then the
    // shorter direct import reuses the route the first search reported.
    tInvalid({
      code: [
        'import viaDirect from "./revisit/via-direct"',
        'import direct from "./revisit/direct"',
      ].join('\n'),
      errors: [
        { ...createCycleSourceError('./direct:1'), line: 1 },
        { messageId: 'cycle', line: 2 },
      ],
    }),
    // A known route through `direct` is too long for maxDepth: 1, so the
    // second import must not report it.
    tInvalid({
      code: [
        'import direct from "./revisit/direct"',
        'import viaDirect from "./revisit/via-direct"',
      ].join('\n'),
      options: [{ maxDepth: 1 }],
      errors: [{ messageId: 'cycle', line: 1 }],
    }),
    tInvalid({
      code: [
        'import top from "./depth-limited/top"',
        'import middle from "./depth-limited/middle"',
      ].join('\n'),
      options: [{ maxDepth: 2 }],
      errors: [{ ...createCycleSourceError('./bottom:1'), line: 2 }],
    }),
  ],
})
