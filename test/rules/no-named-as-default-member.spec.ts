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
import rule from 'eslint-plugin-import-x/rules/no-named-as-default-member'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

function createMemberError(
  data: { objectName: string; propName: string; sourcePath: string },
  type: `${AST_NODE_TYPES}`,
): TSESLintTestCaseError<GetRuleModuleMessageIds<typeof rule>> {
  return { messageId: 'member', data, type: type as AST_NODE_TYPES }
}

ruleTester.run('no-named-as-default-member', rule, {
  valid: [
    tValid({ code: 'import bar, {foo} from "./bar";' }),
    tValid({ code: 'import bar from "./bar"; const baz = bar.baz' }),
    tValid({ code: 'import {foo} from "./bar"; const baz = foo.baz;' }),
    tValid({
      code: 'import * as named from "./named-exports"; const a = named.a',
    }),
    tValid({
      code: 'import foo from "./default-export-default-property"; const a = foo.default',
    }),
    // `export { type T }` must not read as an export named `type`
    tValid({
      code: 'import foo from "./inline-type-export"; const a = foo.type',
    }),
    tValid({
      code: 'import bar, { foo } from "./export-default-string-and-named"',
      languageOptions: {
        parser: require(parsers.ESPREE),
        parserOptions: { ecmaVersion: 2022 },
      },
    }),
    tValid({
      code: `import ns from "./typescript-export-assign-namespace"; ns.getFoo();`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      languageOptions: { parserOptions: { tsconfigRootDir: testFilePath('') } },
    }),

    // https://github.com/un-ts/eslint-plugin-import-x/issues/312
    tValid({
      code: 'import foo from "./typescript-default-named-type"; const a = foo.Foo; const { Foo } = foo;',
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),
    // bundlers give an import with a query a default export of their own
    tValid({
      code: 'import main from "./import-query/main?custom"; main.named;',
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),
    // a type-only `export import` alias is not a value member
    tValid({
      code: 'import obj from "./typescript-export-import-equals"; obj.TypeOnlyFs;',
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    }),

    // the import is shadowed
    tValid({
      code: 'import bar from "./bar"; list.map(bar => bar.foo);',
    }),
    tValid({
      code: 'import bar from "./bar"; function f(bar) { const { foo } = bar; }',
    }),
    // a computed key is not a member name
    tValid({
      code: 'import bar from "./bar"; const foo = "x"; bar[foo];',
    }),
    tValid({
      code: 'import bar from "./bar"; const foo = "x"; const { [foo]: baz } = bar;',
    }),
    // the import is shadowed in JSX
    tValid({
      code: 'import bar from "./bar"; const X = ({ bar }) => <bar.foo />',
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),

    ...(SYNTAX_VALID_CASES as RuleRunTests<typeof rule>['valid']),
  ],

  invalid: [
    // the name is also a value
    tInvalid({
      code: 'import foo from "./typescript-default-named-type"; const a = foo.Bar;',
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [
        createMemberError(
          {
            objectName: 'foo',
            propName: 'Bar',
            sourcePath: './typescript-default-named-type',
          },
          'MemberExpression',
        ),
      ],
    }),

    tInvalid({
      code: 'import bar from "./bar"; const foo = bar.foo;',
      errors: [
        createMemberError(
          { objectName: 'bar', propName: 'foo', sourcePath: './bar' },
          'MemberExpression',
        ),
      ],
    }),
    tInvalid({
      code: 'import bar from "./bar"; const X = () => <bar.foo />',
      errors: [
        createMemberError(
          { objectName: 'bar', propName: 'foo', sourcePath: './bar' },
          'JSXMemberExpression',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    tInvalid({
      code: 'import bar from "./bar"; const X = () => <bar.foo></bar.foo>',
      errors: [
        createMemberError(
          { objectName: 'bar', propName: 'foo', sourcePath: './bar' },
          'JSXMemberExpression',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    tInvalid({
      code: 'import bar from "./bar"; bar.foo();',
      errors: [
        createMemberError(
          { objectName: 'bar', propName: 'foo', sourcePath: './bar' },
          'MemberExpression',
        ),
      ],
    }),
    // only the use of the import is reported, not the shadowed one
    tInvalid({
      code: 'import bar from "./bar"; list.map(bar => bar.foo); function f() { return bar.foo; }',
      errors: [
        {
          ...createMemberError(
            { objectName: 'bar', propName: 'foo', sourcePath: './bar' },
            'MemberExpression',
          ),
          column: 74,
        },
      ],
    }),
    tInvalid({
      code: 'import bar from "./bar"; const {foo} = bar;',
      errors: [
        createMemberError(
          { objectName: 'bar', propName: 'foo', sourcePath: './bar' },
          'Identifier',
        ),
      ],
    }),
    tInvalid({
      code: 'import bar from "./bar"; const {foo: foo2, baz} = bar;',
      errors: [
        createMemberError(
          { objectName: 'bar', propName: 'foo', sourcePath: './bar' },
          'Identifier',
        ),
      ],
    }),
    tInvalid({
      code: 'import bar from "./export-default-string-and-named"; const foo = bar.foo;',
      errors: [
        createMemberError(
          {
            objectName: 'bar',
            propName: 'foo',
            sourcePath: './export-default-string-and-named',
          },
          'MemberExpression',
        ),
      ],
      languageOptions: {
        parser: require(parsers.ESPREE),
        parserOptions: { ecmaVersion: 2022 },
      },
    }),
  ],
})
