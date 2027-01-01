import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'

import {
  createRuleTestCaseFunctions,
  SYNTAX_VALID_CASES,
  parsers,
  testFilePath,
} from '../utils.js'
import type { RuleRunTests } from '../utils.js'

import { cjsRequire as require } from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/default'
import { CASE_SENSITIVE_FS } from 'eslint-plugin-import-x/utils'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

const _dirname =
  typeof __dirname === 'undefined'
    ? path.dirname(fileURLToPath(import.meta.url))
    : __dirname

ruleTester.run('default', rule, {
  valid: [
    tValid({
      code: 'import "./malformed.js"',
      languageOptions: { parser: require(parsers.ESPREE) },
    }),

    tValid({ code: 'import foo from "./empty-folder";' }),
    tValid({ code: 'import { foo } from "./default-export";' }),
    tValid({ code: 'import foo from "./default-export";' }),
    tValid({ code: 'import foo from "./mixed-exports";' }),
    tValid({ code: 'import bar from "./default-export";' }),
    tValid({ code: 'import CoolClass from "./default-class";' }),
    tValid({ code: 'import bar, { baz } from "./default-export";' }),

    // core modules always have a default
    tValid({ code: 'import crypto from "crypto";' }),

    tValid({
      code: 'import common from "./common";',
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    // es7 export syntax
    tValid({
      code: 'export bar from "./bar"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({ code: 'export { default as bar } from "./bar"' }),
    tValid({
      code: 'export bar, { foo } from "./bar"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({ code: 'export { default as bar, foo } from "./bar"' }),
    tValid({
      code: 'export bar, * as names from "./bar"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    // sanity check
    tValid({ code: 'export {a} from "./named-exports"' }),
    tValid({
      code: 'import twofer from "./trampoline"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    // jsx
    tValid({
      code: 'import MyCoolComponent from "./jsx/MyCoolComponent.jsx"',
      languageOptions: {
        parserOptions: {
          sourceType: 'module',
          ecmaVersion: 6,
          ecmaFeatures: { jsx: true },
        },
      },
    }),

    // #54: import of named export default
    tValid({ code: 'import foo from "./named-default-export"' }),

    // #94: redux export of execution result,
    tValid({ code: 'import connectedApp from "./redux"' }),
    tValid({
      code: 'import App from "./jsx/App"',
      languageOptions: {
        parserOptions: {
          ecmaFeatures: { jsx: true, modules: true },
        },
      },
    }),

    // from no-errors
    tValid({
      code: "import Foo from './jsx/FooES7.js';",
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    // #545: more ES7 cases
    tValid({
      code: "import bar from './default-export-from.js';",
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: "import bar from './default-export-from-named.js';",
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: "import bar from './default-export-from-ignored.js';",
      settings: { 'import-x/ignore': ['common'] },
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: "export bar from './default-export-from-ignored.js';",
      settings: { 'import-x/ignore': ['common'] },
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    tValid({
      code: 'export { "default" as bar } from "./bar"',
      languageOptions: {
        parser: require(parsers.ESPREE),
        parserOptions: {
          ecmaVersion: 2022,
        },
      },
    }),

    tValid({ code: 'import foo from "./dynamic-import-cjs-exports"' }),
    tValid({ code: 'import foo from "./dynamic-import-in-commonjs"' }),
    tValid({ code: 'import foo from "./dynamic-import-only"' }),
    tValid({ code: 'import foo from "./dynamic-import-cjs-ext.cjs"' }),
    tValid({ code: 'import foo from "./dynamic-import-cjs-ext-exports.cjs"' }),
    tValid({ code: 'import foo from "./dynamic-import-cjs-reexports"' }),
    tValid({
      code: 'export foo from "./dynamic-import-cjs-exports"',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: 'import foo from "./dynamic-import-cjs-exports"',
      settings: { 'import-x/parsers': { [parsers.BABEL]: ['.js'] } },
    }),

    ...(SYNTAX_VALID_CASES as RuleRunTests<typeof rule>['valid']),
  ],

  invalid: [
    tInvalid({
      code: 'import foo from "./malformed.js"',
      languageOptions: { parser: require(parsers.ESPREE) },
      errors: [
        {
          // @ts-expect-error testing parsing error
          message:
            "Parse errors in imported module './malformed.js': 'return' outside of function (1:1)",
        },
      ],
    }),
    tInvalid({
      code: 'import foo from "./dynamic-import-esm-ext.mjs"',
      errors: [{ messageId: 'noDefaultExport' }],
    }),
    tInvalid({
      code: 'import foo from "./dynamic-import-esm-pkg/only.js"',
      errors: [{ messageId: 'noDefaultExport' }],
    }),
    tInvalid({
      code: 'export foo from "./dynamic-import-esm-no-default"',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [{ messageId: 'noDefaultExport' }],
    }),
    tInvalid({
      code: 'import foo from "./dynamic-import-esm-no-default"',
      errors: [{ messageId: 'noDefaultExport' }],
    }),
    tInvalid({
      code: 'import foo from "./dynamic-import-esm-no-default"',
      settings: { 'import-x/parsers': { [parsers.BABEL]: ['.js'] } },
      errors: [{ messageId: 'noDefaultExport' }],
    }),

    // tInvalid({
    //   code: "import Foo from './jsx/FooES7.js';",
    //   errors: [
    //     "Parse errors in imported module './jsx/FooES7.js': Unexpected token = (6:14)",
    //   ],
    // }),

    tInvalid({
      code: 'import baz from "./named-exports";',
      errors: [
        {
          messageId: 'noDefaultExport',
          data: {
            module: './named-exports',
          },
        },
      ],
    }),

    // es7 export syntax
    tInvalid({
      code: 'export baz from "./named-exports"',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        {
          messageId: 'noDefaultExport',
          data: {
            module: './named-exports',
          },
        },
      ],
    }),
    tInvalid({
      code: 'export baz, { bar } from "./named-exports"',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        {
          messageId: 'noDefaultExport',
          data: {
            module: './named-exports',
          },
        },
      ],
    }),
    tInvalid({
      code: 'export baz, * as names from "./named-exports"',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        {
          messageId: 'noDefaultExport',
          data: {
            module: './named-exports',
          },
        },
      ],
    }),
    // exports default from a module with no default
    tInvalid({
      code: 'import twofer from "./broken-trampoline"',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        {
          messageId: 'noDefaultExport',
          data: {
            module: './broken-trampoline',
          },
        },
      ],
    }),

    // #328: * exports do not include default
    tInvalid({
      code: 'import barDefault from "./re-export"',
      errors: [
        {
          messageId: 'noDefaultExport',
          data: {
            module: './re-export',
          },
        },
      ],
    }),
  ],
})

// #311: import of mismatched case
if (!CASE_SENSITIVE_FS) {
  ruleTester.run('default (path case-insensitivity)', rule, {
    valid: [
      tValid({
        code: 'import foo from "./jsx/MyUncoolComponent.jsx"',
      }),
    ],
    invalid: [
      tInvalid({
        code: 'import bar from "./Named-Exports"',
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './Named-Exports',
            },
          },
        ],
      }),
    ],
  })
}

describe('TypeScript', () => {
  // knows `package/worker?query`, and leaves a further query to the bundler
  const packageQueryResolver = {
    name: 'package-query',
    interfaceVersion: 3 as const,
    resolve: (specifier: string) =>
      /^package\/worker\?query(?:\?|$)/.test(specifier)
        ? { found: true, path: testFilePath('import-query/worker.ts') }
        : { found: false },
  }

  ruleTester.run(`default`, rule, {
    valid: [
      tValid({
        code: `import foobar from "./typescript-default"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
      }),
      tValid({
        code: `import foobar from "package/worker?query?raw"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver-next': [packageQueryResolver],
        },
      }),
      // bundlers give an import with a query a default export of their own
      ...['raw', 'url', 'worker', 'worker&inline'].map(query =>
        tValid({
          code: `import foobar from "./import-query/worker?${query}"`,
          settings: {
            'import-x/parsers': { [parsers.TS]: ['.ts'] },
            'import-x/resolver': { 'eslint-import-resolver-typescript': true },
          },
        }),
      ),
      tValid({
        code: `import foobar from "./typescript-export-assign-default"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
      }),
      tValid({
        code: `import foobar from "./typescript-export-assign-function"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
      }),
      tValid({
        code: `import foobar from "./typescript-export-assign-mixed"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
      }),
      tValid({
        code: `import foobar from "./typescript-export-assign-namespace-list"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
      }),
      tValid({
        code: `import foobar from "./typescript-export-assign-default-reexport"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
      }),
      tValid({
        code: `import React from "./typescript-export-assign-default-namespace"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-assign-default-namespace/',
            ),
          },
        },
      }),
      tValid({
        code: `import Foo from "./typescript-export-as-default-namespace"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },

        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-as-default-namespace/',
            ),
          },
        },
      }),
      tValid({
        code: `import Foo from "./typescript-export-react-test-renderer"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-react-test-renderer/',
            ),
          },
        },
      }),
      tValid({
        code: `import Foo from "./typescript-extended-config"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-extended-config/',
            ),
          },
        },
      }),
      tValid({
        code: `import foobar from "./typescript-export-assign-property"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
      }),
      // `moduleResolution: "bundler"` implies `allowSyntheticDefaultImports`
      tValid({
        code: `import React from "./typescript-export-assign-default-namespace"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-module-resolution-bundler/',
            ),
          },
        },
      }),
      tValid({
        code: `import foobar from "./typescript-export-star"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-module-resolution-bundler/',
            ),
          },
        },
      }),
      // `esModuleInterop` also gives a default export to a declaration file
      // that only passes on what other files export, as in `mysql2`
      tValid({
        code: `import foobar from "./typescript-export-star"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-assign-default-namespace/',
            ),
          },
        },
      }),
      tValid({
        code: `import foobar from "./typescript-export-from"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-assign-default-namespace/',
            ),
          },
        },
      }),
    ],

    invalid: [
      // a package can list a name with its query in `exports`
      tInvalid({
        code: `import foobar from "package/worker?query"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver-next': [packageQueryResolver],
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: { module: 'package/worker?query' },
          },
        ],
      }),
      tInvalid({
        code: `import foobar from "./typescript"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript',
            },
          },
        ],
      }),
      tInvalid({
        code: `import React from "./typescript-export-assign-default-namespace"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-export-assign-default-namespace',
            },
          },
        ],
      }),
      tInvalid({
        code: `import FooBar from "./typescript-export-as-default-namespace"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-export-as-default-namespace',
            },
          },
        ],
      }),
      tInvalid({
        code: `import Foo from "./typescript-export-as-default-namespace"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-no-compiler-options/',
            ),
          },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-export-as-default-namespace',
            },
            line: 1,
            column: 8,
            endLine: 1,
            endColumn: 11,
          },
        ],
      }),
      // synthesized only for `export =`, not for a module with named exports
      tInvalid({
        code: `import foobar from "./typescript"`,
        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-module-resolution-bundler/',
            ),
          },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript',
            },
          },
        ],
      }),
      // without `esModuleInterop` or `allowSyntheticDefaultImports` it has none
      tInvalid({
        code: `import foobar from "./typescript-export-star"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-export-star',
            },
          },
        ],
      }),
      // a source file never gets one, as in TypeScript
      tInvalid({
        code: `import foobar from "./typescript-export-star-source"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-assign-default-namespace/',
            ),
          },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-export-star-source',
            },
          },
        ],
      }),
      // neither does an ES module
      tInvalid({
        code: `import foobar from "./typescript-declaration-esm-pkg"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-assign-default-namespace/',
            ),
          },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-declaration-esm-pkg',
            },
          },
        ],
      }),
      // `__esModule` says that there is no other default than an exported one
      tInvalid({
        code: `import foobar from "./typescript-export-from-es-module-marker"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-export-assign-default-namespace/',
            ),
          },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-export-from-es-module-marker',
            },
          },
        ],
      }),
      // `allowSyntheticDefaultImports: false` overrides `esModuleInterop`
      tInvalid({
        code: `import foobar from "./typescript-export-star"`,

        settings: {
          'import-x/parsers': { [parsers.TS]: ['.ts'] },
          'import-x/resolver': { 'eslint-import-resolver-typescript': true },
        },
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: path.resolve(
              _dirname,
              '../fixtures/typescript-no-synthetic-default-imports/',
            ),
          },
        },
        errors: [
          {
            messageId: 'noDefaultExport',
            data: {
              module: './typescript-export-star',
            },
          },
        ],
      }),
    ],
  })
})
