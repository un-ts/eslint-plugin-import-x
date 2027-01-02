import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'
import type { TestCaseError as TSESLintTestCaseError } from '@typescript-eslint/rule-tester'
import { AST_NODE_TYPES } from '@typescript-eslint/utils'

import {
  createRuleTestCaseFunctions,
  SYNTAX_VALID_CASES,
  testFilePath,
  parsers,
} from '../utils.js'
import type { GetRuleModuleMessageIds, RuleRunTests } from '../utils.js'

import { cjsRequire as require } from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/namespace'

const ruleTester = new TSESLintRuleTester({
  languageOptions: {
    parserOptions: { env: { es6: true } },
  },
})

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

function createNotFoundInNamespaceError(
  name: string,
  namespace: string,
  type?: `${AST_NODE_TYPES}`,
): TSESLintTestCaseError<GetRuleModuleMessageIds<typeof rule>> {
  return {
    messageId: 'notFoundInNamespace',
    data: { name, namepath: namespace },
    type: type as AST_NODE_TYPES,
  }
}

function createNotFoundInNamespaceDeepError(
  name: string,
  namespace: string,
): TSESLintTestCaseError<GetRuleModuleMessageIds<typeof rule>> {
  return {
    messageId: 'notFoundInNamespaceDeep',
    data: { name, namepath: namespace },
  }
}

let valid: RuleRunTests<typeof rule>['valid'] = [
  tValid({
    code: 'import "./malformed.js"',
    languageOptions: { parser: require(parsers.ESPREE) },
  }),

  tValid({ code: "import * as foo from './empty-folder';" }),
  // CommonJS with a dynamic `import()`: what it exports is unknown
  tValid({
    code: 'import * as foo from "./dynamic-import-in-commonjs"; console.log(foo.something);',
  }),
  tValid({
    code: 'import * as foo from "./dynamic-import-cjs-ext.cjs"; const { p } = foo;',
  }),
  tValid({
    code: 'import { ns } from "./dynamic-import-cjs-reexports"; console.log(ns.p);',
  }),
  tValid({
    code: 'export defport, * as names from "./dynamic-import-in-commonjs"',
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tValid({
    code: 'import * as names from "./named-exports"; console.log((names.b).c); ',
  }),

  tValid({
    code: 'import * as names from "./named-exports"; console.log(names.a);',
  }),
  tValid({
    code: 'import * as names from "./re-export-names"; console.log(names.foo);',
  }),
  // #742: an `export *` that can't be analyzed may provide any name
  tValid({
    code: 'import * as names from "./re-export-common-star"; console.log(names.a); const { b } = names',
  }),
  tValid({
    code: 'export defport, * as names from "./re-export-common-star"',
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tValid({
    code: 'import * as names from "./re-export-missing-star"; console.log(names.a)',
  }),
  tValid({
    code: 'import * as names from "./re-export-malformed-star"; console.log(names.a)',
  }),
  tValid({
    code: 'import * as names from "./re-export-dynamic-import-cjs-star"; console.log(names.a)',
  }),
  tValid({
    code: "import * as elements from './jsx';",
    languageOptions: {
      parserOptions: {
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
        ecmaVersion: 2015,
      },
    },
  }),
  // import re-exported jsx files, where jsx file exports a string
  tValid({
    code: `
      import * as foo from "./jsx/re-export.js";
      console.log(foo.jsxFoo);
    `,
    settings: {
      'import-x/extensions': ['.js', '.jsx'],
    },
  }),
  // import re-exported jsx files, where jsx files export functions that return html tags
  tValid({
    code: `
      import * as foo from "./jsx/bar/index.js";
      console.log(foo.Baz1);
      console.log(foo.Baz2);
      console.log(foo.Qux1);
      console.log(foo.Qux2);
    `,
    settings: {
      'import-x/extensions': ['.js', '.jsx'],
    },
    languageOptions: {
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
  }),

  tValid({ code: "import * as foo from './common';" }),

  // destructuring namespaces
  tValid({
    code: 'import * as names from "./named-exports"; const { a } = names',
  }),
  tValid({
    code: 'import * as names from "./named-exports"; const { d: c } = names',
  }),
  tValid({
    code: `
      import * as names from "./named-exports";
      const { c } = foo,
        { length } = "names",
        alt = names;
      `,
  }),
  // deep destructuring only cares about top level
  tValid({
    code: 'import * as names from "./named-exports"; const { ExportedClass: { length } } = names',
  }),
  tValid({
    code: 'import { "b" as b } from "./deep/a"; function f() { const { c: { d } = {} } = b; }',
  }),

  // detect scope redefinition
  tValid({
    code: 'import * as names from "./named-exports"; function b(names) { const { c } = names }',
  }),
  tValid({
    code: 'import * as names from "./named-exports"; function b() { let names = null; const { c } = names }',
  }),
  tValid({
    code: 'import * as names from "./named-exports"; const x = function names() { const { c } = names }',
  }),

  /////////
  // es7 //
  /////////

  // decorator expressions with valid namespace members should not be reported
  tValid({
    code: `import * as names from './named-exports'; @names.a class X {}`,
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tValid({
    code: `import * as names from './named-exports'; class X { @names.a method() {} }`,
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tValid({
    code: `import * as names from './named-exports'; class X { @names.a prop = 1; }`,
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  // a locally shadowed binding is not treated as the module namespace import
  tValid({
    code: `import * as names from './named-exports'; function f() { const names = {}; @names.Nope class X {} }`,
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  // TS parser: valid namespace member in a decorator (bug was reported with TS parser)
  tValid({
    code: `import * as names from './named-exports'; @names.a class X {}`,
  }),

  tValid({
    code: 'export * as names from "./named-exports"',
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tValid({
    code: 'export defport, * as names from "./named-exports"',
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  // non-existent is handled by no-unresolved
  tValid({
    code: 'export * as names from "./does-not-exist"',
    languageOptions: { parser: require(parsers.BABEL) },
  }),

  tValid({
    code: 'import * as Endpoints from "./issue-195/Endpoints"; console.log(Endpoints.Users)',
    languageOptions: { parser: require(parsers.BABEL) },
  }),

  // respect hoisting
  tValid({
    code: 'function x() { console.log((names.b).c); } import * as names from "./named-exports"; ',
  }),

  // names.default is valid export
  tValid({ code: "import * as names from './default-export';" }),
  tValid({
    code: "import * as names from './default-export'; console.log(names.default)",
    languageOptions: { parser: require(parsers.ESPREE) },
  }),
  tValid({
    code: 'export * as names from "./default-export"',
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tValid({
    code: 'export defport, * as names from "./default-export"',
    languageOptions: { parser: require(parsers.BABEL) },
  }),

  // #456: optionally ignore computed references
  tValid({
    code: `import * as names from './named-exports'; console.log(names['a']);`,
    options: [{ allowComputed: true }],
  }),
  tValid({
    code: `import * as names from './named-exports'; function f(key) { const { [key]: value } = names; }`,
    options: [{ allowComputed: true }],
  }),
  tValid({
    code: `import { "b" as b } from "./deep/a"; function f(key) { const { c: { [key]: value } } = b; }`,
    options: [{ allowComputed: true }],
  }),

  // #656: should handle object-rest properties
  tValid({
    code: `import * as names from './named-exports'; const {a, b, ...rest} = names;`,
    languageOptions: {
      parserOptions: {
        ecmaVersion: 2018,
      },
    },
  }),
  tValid({
    code: `import * as names from './named-exports'; const {a, b, ...rest} = names;`,
    languageOptions: { parser: require(parsers.BABEL) },
  }),

  // #1144: should handle re-export CommonJS as namespace
  tValid({
    code: `import * as ns from './re-export-common'; const {foo} = ns;`,
  }),

  // JSX
  tValid({
    code: 'import * as Names from "./named-exports"; const Foo = <Names.a/>',
    languageOptions: {
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
  }),

  // JSX that uses a variable shadowing the namespace
  tValid({
    code: `
      import * as Names from './named-exports'
      const Foo = ({ Names }) => <Names.e />
    `,
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),
  tValid({
    code: `
      import * as Names from './named-exports'
      const Foo = ({ Names }) => <Names.e />
    `,
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022, ecmaFeatures: { jsx: true } },
    },
  }),
  tValid({
    code: `
      import * as Names from './named-exports'
      function Foo() { const Names = useNames(); return () => <Names.e></Names.e> }
    `,
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),

  // a parameter is visible in the default of another one
  tValid({
    code: `
      import * as Names from './named-exports'
      function Foo(Names, el = <Names.e />) { return el }
    `,
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),
  tValid({
    code: `
      import * as Names from './named-exports'
      function Foo(Names, el = <Names.e />) { return el }
    `,
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022, ecmaFeatures: { jsx: true } },
    },
  }),

  // a parameter that shadows the namespace is not checked, even when the
  // namespace is also referenced in the same scope by a type annotation
  tValid({
    code: `
      import type * as names from './named-exports'
      const f = (names: names.ExportedClass) => names.nope()
    `,
  }),
  tValid({
    code: `
      import type * as names from './named-exports'
      const f = (names: names.ExportedClass) => {
        const { nope } = names
      }
    `,
  }),

  // Typescript
  tValid({
    code: `
      import * as foo from "./typescript-declare-nested"
      foo.bar.MyFunction()
    `,
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }),

  tValid({
    code: `import { foobar } from "./typescript-declare-interface"`,
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }),

  // an ESM declaration file with only import types may declare anything
  tValid({
    code: 'import * as ns from "./typescript-declaration-esm-pkg/import-types-only"; ns.foo',
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }),

  tValid({
    code: 'export * from "typescript/lib/typescript.d"',
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }),

  tValid({
    code: 'export = function name() {}',
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }),

  // `export import a = b` and `export import a = require('b')` export `a`
  tValid({
    code: `
      import * as ns from "./typescript-export-import-equals"
      ns.v4()
      ns.fs.readFileSync
    `,
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }),

  ...(SYNTAX_VALID_CASES as RuleRunTests<typeof rule>['valid']),

  tValid({
    code: `
    import * as color from './color';
    export const getBackgroundFromColor = (color) => color.bg;
    export const getExampleColor = () => color.example
    `,
  }),

  tValid({
    code: `
    import * as middle from './middle';

    console.log(middle.myName);
  `,
    filename: testFilePath('export-star-2/downstream.js'),
    languageOptions: {
      parserOptions: {
        ecmaVersion: 2020,
      },
    },
  }),

  tValid({
    code: "import * as names from './default-export-string';",
    languageOptions: {
      parser: require(parsers.BABEL),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
  tValid({
    code: "import * as names from './default-export-string'; console.log(names.default)",
    languageOptions: {
      parser: require(parsers.BABEL),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
  tValid({
    code: "import * as names from './default-export-namespace-string';",
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
  tValid({
    code: "import * as names from './default-export-namespace-string'; console.log(names.default)",
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
  tValid({
    code: `import { "b" as b } from "./deep/a"; console.log(b.c.d.e)`,
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
  tValid({
    code: `import { "b" as b } from "./deep/a"; var {c:{d:{e}}} = b`,
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
]

let invalid: RuleRunTests<typeof rule>['invalid'] = [
  // an ES module with only a dynamic `import()` exports nothing
  tInvalid({
    code: 'import * as foo from "./dynamic-import-esm-ext.mjs"; console.log(foo.p);',
    errors: [
      {
        messageId: 'noNamesFound',
        data: { module: './dynamic-import-esm-ext.mjs' },
      },
      createNotFoundInNamespaceError('p', 'foo'),
    ],
  }),
  tInvalid({
    code: `
      import * as names from './named-exports'
      const f = (x: names.ExportedClass) => names.nope()
    `,
    errors: [createNotFoundInNamespaceError('nope', 'names')],
  }),

  tInvalid({
    code: "import * as names from './named-exports'; console.log(names.c)",
    errors: [createNotFoundInNamespaceError('c', 'names')],
  }),

  // every `export *` can be analyzed, and none provides a name
  tInvalid({
    code: 'import * as names from "./cycles/star/empty-a"; console.log(names.a)',
    errors: [
      { messageId: 'noNamesFound', data: { module: './cycles/star/empty-a' } },
      createNotFoundInNamespaceError('a', 'names'),
    ],
  }),

  tInvalid({
    code: `import * as ns from "./typescript-export-import-equals"; ns.v5()`,
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
    errors: [createNotFoundInNamespaceError('v5', 'ns')],
  }),
  tInvalid({
    code: `import * as ns from "./typescript-export-import-equals"; ns.TypeOnlyFs`,
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
    errors: [createNotFoundInNamespaceError('TypeOnlyFs', 'ns')],
  }),

  // `export` on the same line as a closing block comment or brace
  ...[
    'typescript-export-after-block-comment',
    'typescript-export-after-closing-brace',
  ].map(file =>
    tInvalid({
      code: `import * as ns from './${file}'; ns.helloWorld()`,
      settings: {
        'import-x/parsers': { [parsers.TS]: ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
      errors: [createNotFoundInNamespaceError('helloWorld', 'ns')],
    }),
  ),

  tInvalid({
    code: "import * as names from './named-exports'; console.log(names['a']);",
    errors: [{ messageId: 'computedReference', data: { namespace: 'names' } }],
  }),
  tInvalid({
    code: 'import * as names from "./named-exports"; function f(key) { const { [key]: value } = names; }',
    errors: [{ messageId: 'computedReference', data: { namespace: 'names' } }],
  }),
  // the key's value names the member, not the key's identifier
  tInvalid({
    code: 'import * as names from "./named-exports"; const a = "nope"; const { [a]: value } = names;',
    errors: [{ messageId: 'computedReference', data: { namespace: 'names' } }],
  }),
  tInvalid({
    code: 'import { "b" as b } from "./deep/a"; function f(key) { const { c: { [key]: value } } = b; }',
    errors: [{ messageId: 'computedReference', data: { namespace: 'b.c' } }],
  }),
  // a nested computed member reports the full namespace path
  tInvalid({
    code: 'import { "b" as b } from "./deep/a"; function f(key) { console.log(b.c[key]); }',
    errors: [{ messageId: 'computedReference', data: { namespace: 'b.c' } }],
  }),
  tInvalid({
    code: 'import { "b" as b } from "./deep/a"; function f(key) { const { c: { [key]: value } = {} } = b; }',
    errors: [{ messageId: 'computedReference', data: { namespace: 'b.c' } }],
  }),
  tInvalid({
    code: 'import { "b" as b } from "./deep/a"; function f() { const { c: { nope } = {} } = b; }',
    errors: [createNotFoundInNamespaceDeepError('nope', 'b.c')],
  }),

  // assignment warning (from no-reassign)
  tInvalid({
    code: "import * as foo from './bar'; foo.foo = 'y';",
    errors: [{ messageId: 'namespaceMember', data: { namespace: 'foo' } }],
  }),
  tInvalid({
    code: "import * as foo from './bar'; foo.x = 'y';",
    errors: [
      { messageId: 'namespaceMember', data: { namespace: 'foo' } },
      createNotFoundInNamespaceError('x', 'foo'),
    ],
  }),

  // invalid destructuring
  tInvalid({
    code: 'import * as names from "./named-exports"; const { c } = names',
    errors: [createNotFoundInNamespaceError('c', 'names', 'Property')],
  }),
  tInvalid({
    code: 'import * as names from "./named-exports"; function b() { const { c } = names }',
    errors: [createNotFoundInNamespaceError('c', 'names', 'Property')],
  }),
  tInvalid({
    code: 'import * as names from "./named-exports"; const { c: d } = names',
    errors: [createNotFoundInNamespaceError('c', 'names', 'Property')],
  }),
  tInvalid({
    code: 'import * as names from "./named-exports"; const { c: { d } } = names',
    errors: [createNotFoundInNamespaceError('c', 'names', 'Property')],
  }),

  /////////
  // es7 //
  /////////

  // decorator expressions must be reported when the member does not exist
  tInvalid({
    code: `import * as names from './named-exports'; @names.Nope class X {}`,
    languageOptions: { parser: require(parsers.BABEL) },
    errors: [createNotFoundInNamespaceError('Nope', 'names')],
  }),
  tInvalid({
    code: `import * as names from './named-exports'; class X { @names.Nope method() {} }`,
    languageOptions: { parser: require(parsers.BABEL) },
    errors: [createNotFoundInNamespaceError('Nope', 'names')],
  }),
  tInvalid({
    code: `import * as names from './named-exports'; class X { @names.Nope prop = 1; }`,
    languageOptions: { parser: require(parsers.BABEL) },
    errors: [createNotFoundInNamespaceError('Nope', 'names')],
  }),
  // TS parser: missing member in a decorator is reported (bug was reported with TS parser)
  tInvalid({
    code: `import * as names from './named-exports'; @names.Nope class X {}`,
    errors: [createNotFoundInNamespaceError('Nope', 'names')],
  }),

  tInvalid({
    code: 'import * as Endpoints from "./issue-195/Endpoints"; console.log(Endpoints.Foo)',
    languageOptions: { parser: require(parsers.BABEL) },
    errors: [createNotFoundInNamespaceError('Foo', 'Endpoints')],
  }),

  // parse errors
  tInvalid({
    code: "import * as namespace from './malformed.js';",
    languageOptions: {
      parser: require(parsers.ESPREE),
    },
    errors: [
      {
        // @ts-expect-error testing parsing error
        message:
          "Parse errors in imported module './malformed.js': 'return' outside of function (1:1)",
        type: AST_NODE_TYPES.Literal,
      },
    ],
  }),

  tInvalid({
    code: "import b from './deep/default'; console.log(b.e)",
    errors: [createNotFoundInNamespaceError('e', 'b')],
  }),

  // respect hoisting
  tInvalid({
    code: `console.log(names.c); import * as names from './named-exports';`,
    errors: [createNotFoundInNamespaceError('c', 'names')],
  }),
  tInvalid({
    code: `function x() { console.log(names.c) } import * as names from './named-exports';`,
    errors: [createNotFoundInNamespaceError('c', 'names')],
  }),

  // #328: * exports do not include default
  tInvalid({
    code: 'import * as ree from "./re-export"; console.log(ree.default)',
    errors: [createNotFoundInNamespaceError('default', 'ree')],
  }),

  // JSX
  tInvalid({
    code: 'import * as Names from "./named-exports"; const Foo = <Names.e/>',
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: {
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
  }),

  // the closing tag mirrors the opening tag, so it is reported once
  tInvalid({
    code: 'import * as Names from "./named-exports"; const Foo = () => <Names.e></Names.e>',
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: {
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
  }),

  // a member of a nested namespace
  tInvalid({
    code: 'import { "b" as b } from "./deep/a"; const Foo = () => <b.c.nope />',
    errors: [createNotFoundInNamespaceDeepError('nope', 'b.c')],
    languageOptions: {
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
  }),

  tInvalid({
    code: `
      import * as Names from './named-exports'
      const Foo = ({ Other }) => <Names.e />
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),
  tInvalid({
    code: `
      import * as Names from './named-exports'
      const Foo = ({ Other }) => <Names.e />
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022, ecmaFeatures: { jsx: true } },
    },
  }),

  // types don't shadow the namespace
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo() { type Names = {}; return <Names.e /> }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo() { interface Names {} return <Names.e /> }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo<Names>() { return <Names.e /> }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),
  // neither do Flow types
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo() { type Names = {}; return <Names.e /> }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo() { interface Names {} return <Names.e /> }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parser: require(parsers.BABEL) },
  }),
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo<Names>() { return <Names.e /> }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parser: require(parsers.BABEL) },
  }),

  // a parameter default doesn't see what the function body declares
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo(el = <Names.e />) { const Names = {}; return el }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  }),
  tInvalid({
    code: `
      import * as Names from './named-exports'
      function Foo(el = <Names.e />) { const Names = {}; return el }
    `,
    errors: [createNotFoundInNamespaceError('e', 'Names')],
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022, ecmaFeatures: { jsx: true } },
    },
  }),

  tInvalid({
    code: `import { "b" as b } from "./deep/a"; console.log(b.e)`,
    errors: [createNotFoundInNamespaceError('e', 'b')],
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
  tInvalid({
    code: `import { "b" as b } from "./deep/a"; console.log(b.c.e)`,
    errors: [createNotFoundInNamespaceDeepError('e', 'b.c')],
    languageOptions: {
      parser: require(parsers.ESPREE),
      parserOptions: { ecmaVersion: 2022 },
    },
  }),
]

///////////////////////
// deep dereferences //
//////////////////////
for (const [folder, parser] of [['deep'], ['deep-es7', parsers.BABEL]]) {
  // close over params
  valid = [
    ...valid,
    tValid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; console.log(a.b.c.d.e)`,
    }),
    tValid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import { b } from "./${folder}/a"; console.log(b.c.d.e)`,
    }),
    tValid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; console.log(a.b.c.d.e.f)`,
    }),
    tValid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; var {b:{c:{d:{e}}}} = a`,
    }),
    tValid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import { b } from "./${folder}/a"; var {c:{d:{e}}} = b`,
    }),
    // deep namespaces should include explicitly exported defaults
    tValid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; console.log(a.b.default)`,
    }),
  ]

  invalid = [
    ...invalid,
    tInvalid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; console.log(a.b.e)`,
      errors: [createNotFoundInNamespaceDeepError('e', 'a.b')],
    }),
    tInvalid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import { b } from "./${folder}/a"; console.log(b.e)`,
      errors: [createNotFoundInNamespaceError('e', 'b')],
    }),
    tInvalid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; console.log(a.b.c.e)`,
      errors: [createNotFoundInNamespaceDeepError('e', 'a.b.c')],
    }),
    tInvalid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import { b } from "./${folder}/a"; console.log(b.c.e)`,
      errors: [createNotFoundInNamespaceDeepError('e', 'b.c')],
    }),
    tInvalid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; var {b:{ e }} = a`,
      errors: [createNotFoundInNamespaceDeepError('e', 'a.b')],
    }),
    tInvalid({
      languageOptions: { ...(parser && { parser: require(parser) }) },
      code: `import * as a from "./${folder}/a"; var {b:{c:{ e }}} = a`,
      errors: [createNotFoundInNamespaceDeepError('e', 'a.b.c')],
    }),
  ]
}

ruleTester.run('namespace', rule, { valid, invalid })

describe('TypeScript type-only exports', () => {
  const settings = {
    'import-x/parsers': { [parsers.TS]: ['.ts'] },
    'import-x/resolver': { 'eslint-import-resolver-typescript': true },
  }

  ruleTester.run('namespace', rule, {
    valid: [
      // values, and names occupying both spaces (class, enum)
      ...['foo', 'fn', 'C', 'E', 'N'].map(name =>
        tValid({
          code: `import * as ns from "./export-type-star/mixed"; console.log(ns.${name})`,
          settings,
        }),
      ),
      tValid({
        code: 'import * as ns from "./export-type-star/mixed"; const { foo, C, E } = ns',
        settings,
      }),
      tValid({
        code: 'import * as ns from "./export-type-star/mixed"; const el = <ns.C />',
        languageOptions: {
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        settings,
      }),
      // a type and a value sharing a name
      tValid({
        code: 'import * as ns from "./export-type-star/merged"; console.log(ns.ValueFirst, ns.TypeFirst)',
        settings,
      }),
      // a value reached through another path than `export type *`
      tValid({
        code: 'import * as ns from "./export-type-star/type-and-value-paths"; console.log(ns.foo)',
        settings,
      }),
      // #742: an unresolved `export *` may provide any name
      tValid({
        code: 'import * as ns from "./export-type-star/unresolved-star"; console.log(ns.other); class Y extends ns.Other implements ns.Type {}',
        settings,
      }),
      tValid({
        code: 'import * as ns from "./export-type-star/star-cycle-a"; const { other } = ns; const el = <ns.Other />',
        languageOptions: {
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        settings,
      }),
      tValid({
        code: 'import * as ns from "./export-type-star/unresolved-type-star"; interface X extends ns.Other {}',
        settings,
      }),
      tValid({
        code: 'import * as ns from "./export-type-star/missing-star"; console.log(ns.other)',
        settings,
      }),
      // an unresolved `export *` may provide a value of the same name
      tValid({
        code: 'import * as ns from "./export-type-star/unresolved-star"; console.log(ns.missing)',
        settings,
      }),
      // the type of the variable has more members than the namespace
      tValid({
        code: 'import * as ns from "./typescript-export-assign-variable-merged"; ns.method(); const { method } = ns',
        settings,
      }),
      // so do the static members of the class
      tValid({
        code: 'import * as ns from "./typescript-export-assign-class-merged"; ns.method(); const { inherited } = ns',
        settings,
      }),
      // `export { Plugin, type Options, … }` in the namespace
      tValid({
        code: 'import * as ns from "./typescript-export-assign-namespace-list"; ns.imported(); const { Plugin } = ns',
        settings,
      }),
      // `export { Plugin as Hooks, Plugin as Replaced }`, values next to
      // interfaces of these names
      tValid({
        code: 'import * as ns from "./typescript-export-assign-namespace-list"; new ns.Hooks(); new ns.Replaced()',
        settings,
      }),
      // names of one block hide those of the file, and `Merged` is a type and a
      // namespace
      tValid({
        code: 'import * as ns from "./typescript-export-assign-namespace-scopes"; new ns.Private(); console.log(ns.shadowed.inner, ns.Merged.inner)',
        settings,
      }),
      // used as types only
      tValid({
        code: 'import * as ns from "./export-type-star/types"; let x: ns.MyType',
        settings,
      }),
      tValid({
        code: 'import * as ns from "./export-type-star/mixed"; let x: ns.T; let y: ns.I',
        settings,
      }),
      // heritage clauses are type positions, so a type-only export is fine
      tValid({
        code: 'import * as ns from "./export-type-star/mixed"; interface X extends ns.I {}; class Y implements ns.I { value = 1 }',
        settings,
      }),
      // #592: a JavaScript module declares types with JSDoc
      tValid({
        code: 'import * as ns from "./jsdoc-typedefs"; interface X extends ns.MyTypedef {}; class Y implements ns.MyCallback { value = 1 }',
        settings,
      }),
      tValid({
        code: 'import * as ns from "./jsdoc-typedefs"; interface X extends ns.InlineTypedef {}; interface Y extends ns.AfterTemplate {}',
        settings,
      }),
      // #592: types of a package may come from its declaration files or `@types`
      tValid({
        code: 'import * as ns from "es6-module"; interface X extends ns.Missing {}',
        settings,
      }),
      // value member used in a decorator is fine
      tValid({
        code: `import * as ns from './export-type-star/mixed'; @ns.C class X {}`,
        languageOptions: { parser: require(parsers.BABEL) },
        settings,
      }),
    ],
    invalid: [
      // #592: a heritage clause naming nothing in a JavaScript module
      tInvalid({
        code: 'import * as ns from "./jsdoc-typedefs"; interface X extends ns.Missing {}',
        settings,
        errors: [createNotFoundInNamespaceError('Missing', 'ns')],
      }),
      tInvalid({
        code: 'import * as ns from "./jsdoc-typedefs"; interface X extends ns.InString {}',
        settings,
        errors: [createNotFoundInNamespaceError('InString', 'ns')],
      }),
      tInvalid({
        code: 'import * as ns from "./jsdoc-typedefs"; interface X extends ns.InTemplate {}',
        settings,
        errors: [createNotFoundInNamespaceError('InTemplate', 'ns')],
      }),
      tInvalid({
        code: 'import * as ns from "./jsdoc-typedefs.mdx"; interface X extends ns.Props {}; interface Y extends ns.Missing {}',
        settings: {
          ...settings,
          'import-x/parsers': {
            ...settings['import-x/parsers'],
            'eslint-mdx': ['.mdx'],
          },
        },
        errors: [createNotFoundInNamespaceError('Missing', 'ns')],
      }),
      tInvalid({
        code: 'import * as ns from "./typescript-export-assign-variable-merged"; console.log(ns.Assigned)',
        settings,
        errors: [createNotFoundInNamespaceError('Assigned', 'ns')],
      }),
      tInvalid({
        code: 'import * as ns from "./typescript-export-assign-class-merged"; console.log(ns.Options)',
        settings,
        errors: [createNotFoundInNamespaceError('Options', 'ns')],
      }),
      // types only
      tInvalid({
        code: 'import * as ns from "./typescript-export-assign-namespace-list"; console.log(ns.Options, ns.Renamed)',
        settings,
        errors: [
          createNotFoundInNamespaceError('Options', 'ns'),
          createNotFoundInNamespaceError('Renamed', 'ns'),
        ],
      }),
      // `Hooks` is the interface of the file, not `Plugin as Hooks`, and `Later`
      // is an interface of the next block
      tInvalid({
        code: 'import * as ns from "./typescript-export-assign-namespace-list"; console.log(ns.PluginHooks, ns.Earlier)',
        settings,
        errors: [
          createNotFoundInNamespaceError('PluginHooks', 'ns'),
          createNotFoundInNamespaceError('Earlier', 'ns'),
        ],
      }),
      // the other block does not see the private class `Shape`
      tInvalid({
        code: 'import * as ns from "./typescript-export-assign-namespace-scopes"; new ns.Outer()',
        settings,
        errors: [createNotFoundInNamespaceError('Outer', 'ns')],
      }),
      tInvalid({
        code: 'import { b } from "./deep/a"; interface X extends b.T {}',
        settings,
        errors: [createNotFoundInNamespaceError('T', 'b')],
      }),
      tInvalid({
        code: 'import * as ns from "./named-exports"; interface X extends ns.T {}; class Y implements ns.T { value = 1 }',
        settings,
        errors: [
          createNotFoundInNamespaceError('T', 'ns'),
          createNotFoundInNamespaceError('T', 'ns'),
        ],
      }),
      // a TypeScript module reached through a JavaScript one is still checked
      tInvalid({
        code: 'import * as barrel from "./export-type-star/js-barrel"; interface X extends barrel.types.Missing {}',
        settings,
        errors: [createNotFoundInNamespaceDeepError('Missing', 'barrel.types')],
      }),
      // a heritage clause naming nothing in a TypeScript module
      tInvalid({
        code: 'import * as ns from "./export-type-star/mixed"; interface X extends ns.Missing {}',
        settings,
        errors: [createNotFoundInNamespaceError('Missing', 'ns')],
      }),
      // `export type Foo`
      tInvalid({
        code: 'import * as ns from "./export-type-star/types"; console.log(ns.MyType)',
        settings,
        errors: [createNotFoundInNamespaceError('MyType', 'ns')],
      }),
      // `export type` and `export interface` next to values
      tInvalid({
        code: 'import * as ns from "./export-type-star/mixed"; console.log(ns.T, ns.I)',
        settings,
        errors: [
          createNotFoundInNamespaceError('T', 'ns'),
          createNotFoundInNamespaceError('I', 'ns'),
        ],
      }),
      // `export type { foo }`: a value exported type-only
      tInvalid({
        code: 'import * as ns from "./export-type-star/aliases"; console.log(ns.TypeValue, ns.TypeClass)',
        settings,
        errors: [
          createNotFoundInNamespaceError('TypeValue', 'ns'),
          createNotFoundInNamespaceError('TypeClass', 'ns'),
        ],
      }),
      // `export type * from`
      tInvalid({
        code: 'import * as ns from "./export-type-star/type-star"; console.log(ns.foo, ns.C)',
        settings,
        errors: [
          createNotFoundInNamespaceError('foo', 'ns'),
          createNotFoundInNamespaceError('C', 'ns'),
        ],
      }),
      // an unresolved `export type *` provides no value
      tInvalid({
        code: 'import * as ns from "./export-type-star/unresolved-type-star"; console.log(ns.missing)',
        settings,
        errors: [createNotFoundInNamespaceError('missing', 'ns')],
      }),
      // `export *` never provides a default
      tInvalid({
        code: 'import * as ns from "./export-type-star/unresolved-star"; console.log(ns.default)',
        settings,
        errors: [createNotFoundInNamespaceError('default', 'ns')],
      }),
      // destructuring
      tInvalid({
        code: 'import * as ns from "./export-type-star/mixed"; const { foo, T } = ns',
        settings,
        errors: [createNotFoundInNamespaceError('T', 'ns')],
      }),
      // JSX
      tInvalid({
        code: 'import * as ns from "./export-type-star/mixed"; const el = <ns.I />',
        languageOptions: {
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        settings,
        errors: [createNotFoundInNamespaceError('I', 'ns')],
      }),
      // type-only member used in a decorator is reported (erased at runtime)
      tInvalid({
        code: `import * as ns from './export-type-star/mixed'; @ns.T class X {}`,
        languageOptions: { parser: require(parsers.BABEL) },
        settings,
        errors: [createNotFoundInNamespaceError('T', 'ns')],
      }),
    ],
  })
})
