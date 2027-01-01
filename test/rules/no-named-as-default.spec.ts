import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'
import type { TestCaseError as TSESLintTestCaseError } from '@typescript-eslint/rule-tester'
import type { AST_NODE_TYPES } from '@typescript-eslint/utils'

import {
  createRuleTestCaseFunctions,
  SYNTAX_VALID_CASES,
  parsers,
  testFilePath,
} from '../utils.js'
import type { GetRuleModuleMessageIds, RuleRunTests } from '../utils.js'

import { cjsRequire as require } from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/no-named-as-default'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

function createDefaultError(
  name: string,
  type: `${AST_NODE_TYPES}`,
): TSESLintTestCaseError<GetRuleModuleMessageIds<typeof rule>> {
  return {
    messageId: 'default',
    data: { name },
    type: type as AST_NODE_TYPES,
  }
}

ruleTester.run('no-named-as-default', rule, {
  valid: [
    // https://github.com/un-ts/eslint-plugin-import-x/issues/123
    tValid({
      code: `/** TypeScript */ import klawSync from "klaw-sync";`,
      settings: {
        'import-x/extensions': [
          '.ts',
          '.cts',
          '.mts',
          '.tsx',
          '.js',
          '.cjs',
          '.mjs',
          '.jsx',
        ],
        'import-x/external-module-folders': [
          'node_modules',
          'node_modules/@types',
        ],
        'import-x/parsers': {
          '@typescript-eslint/parser': ['.ts', '.cts', '.mts', '.tsx'],
        },
        'import-x/resolver': {
          typescript: true,
          node: {
            extensions: [
              '.ts',
              '.cts',
              '.mts',
              '.tsx',
              '.js',
              '.cjs',
              '.mjs',
              '.jsx',
            ],
          },
        },
      },
    }),

    tValid({
      code: 'import "./malformed.js"',
      languageOptions: { parser: require(parsers.ESPREE) },
    }),

    'import bar, { foo } from "./bar";',
    'import bar, { foo } from "./empty-folder";',

    // es7
    tValid({
      code: 'export bar, { foo } from "./bar";',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: 'export bar from "./bar";',
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    // #566: don't false-positive on `default` itself
    tValid({
      code: 'export default from "./bar";',
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    tValid({
      code: 'import bar, { foo } from "./export-default-string-and-named"',
      languageOptions: {
        parser: require(parsers.ESPREE),
        parserOptions: { ecmaVersion: 2022 },
      },
    }),

    tValid({
      code: `import getFoo from "./typescript-export-assign-namespace"`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      languageOptions: { parserOptions: { tsconfigRootDir: testFilePath('') } },
    }),

    // https://github.com/un-ts/eslint-plugin-import-x/issues/128
    // https://github.com/un-ts/eslint-plugin-import-x/issues/312
    tValid({
      code: `import Foo from "./typescript-default-named-type"`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),
    // a type-only `export import` alias is not a value export
    tValid({
      code: `import TypeOnlyFs from "./typescript-export-import-equals"`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),

    // the default and the named export are the same thing
    tValid({ code: 'import styled from "./no-named-as-default/specifiers";' }),
    tValid({ code: 'import Foo from "./no-named-as-default/hoisted";' }),
    tValid({
      code: 'import Foo from "./no-named-as-default/hoisted-typescript";',
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),
    tValid({
      code: 'export styled from "./no-named-as-default/specifiers";',
      languageOptions: { parser: require(parsers.BABEL) },
    }),
    tValid({
      code: 'import styled from "./no-named-as-default/imported";',
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),
    tValid({
      code: `import figma from "./no-named-as-default/renamed"`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),
    tValid({ code: `import importX from 'eslint-plugin-import-x';` }),

    ...(SYNTAX_VALID_CASES as RuleRunTests<typeof rule>['valid']),
  ],

  invalid: [
    // the name is also a value
    tInvalid({
      code: `import Bar from "./typescript-default-named-type"`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [createDefaultError('Bar', 'ImportDefaultSpecifier')],
    }),
    // the default brings a type of its own, which a missed `{ Foo }` would use
    tInvalid({
      code: `import Foo from "./typescript-default-class-named-type"`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [createDefaultError('Foo', 'ImportDefaultSpecifier')],
    }),
    // a type import of the default can only be a missed `{ Foo }`
    tInvalid({
      code: `import type Foo from "./typescript-default-named-type"`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [createDefaultError('Foo', 'ImportDefaultSpecifier')],
    }),

    tInvalid({
      code: 'import foo from "./bar";',
      errors: [createDefaultError('foo', 'ImportDefaultSpecifier')],
    }),
    tInvalid({
      code: 'import foo, { foo as bar } from "./bar";',
      errors: [createDefaultError('foo', 'ImportDefaultSpecifier')],
    }),

    // es7
    tInvalid({
      code: 'export foo from "./bar";',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        // @ts-expect-error ExportDefaultSpecifier is unavailable yet
        createDefaultError('foo', 'ExportDefaultSpecifier'),
      ],
    }),
    tInvalid({
      code: 'export foo, { foo as bar } from "./bar";',
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        // @ts-expect-error ExportDefaultSpecifier is unavailable yet
        createDefaultError('foo', 'ExportDefaultSpecifier'),
      ],
    }),

    tInvalid({
      code: 'import foo from "./malformed.js"',
      languageOptions: { parser: require(parsers.ESPREE) },
      errors: [
        {
          // @ts-expect-error parsing error
          message:
            "Parse errors in imported module './malformed.js': 'return' outside of function (1:1)",
          type: 'Literal' as AST_NODE_TYPES,
        },
      ],
    }),

    tInvalid({
      code: 'import foo from "./export-default-string-and-named"',
      errors: [createDefaultError('foo', 'ImportDefaultSpecifier')],
      languageOptions: {
        parser: require(parsers.ESPREE),
        parserOptions: { ecmaVersion: 2022 },
      },
    }),
    tInvalid({
      code: 'import foo, { foo as bar } from "./export-default-string-and-named"',
      errors: [createDefaultError('foo', 'ImportDefaultSpecifier')],
      languageOptions: {
        parser: require(parsers.ESPREE),
        parserOptions: { ecmaVersion: 2022 },
      },
    }),

    // the default is made from the named export, but it is something else
    tInvalid({
      code: 'import Foo from "./no-named-as-default/wrapped";',
      errors: [createDefaultError('Foo', 'ImportDefaultSpecifier')],
    }),
    tInvalid({
      code: 'import Foo from "./no-named-as-default/namespace";',
      errors: [createDefaultError('Foo', 'ImportDefaultSpecifier')],
    }),
    tInvalid({
      code: 'import Foo from "./no-named-as-default/namespace-typescript";',
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [createDefaultError('Foo', 'ImportDefaultSpecifier')],
    }),
  ],
})
