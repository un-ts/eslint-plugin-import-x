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
import rule from 'eslint-plugin-import-x/rules/no-deprecated'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

function createDeprecatedDescError(
  description: string,
  type?: `${AST_NODE_TYPES}`,
): TSESLintTestCaseError<GetRuleModuleMessageIds<typeof rule>> {
  return {
    messageId: 'deprecatedDesc',
    data: { description },
    type: type as AST_NODE_TYPES,
  }
}

ruleTester.run('no-deprecated', rule, {
  valid: [
    tValid({ code: "import { x } from './fake' " }),
    tValid({ code: "import bar from './bar'" }),

    tValid({ code: "import { fine } from './deprecated'" }),
    tValid({ code: "import { _undocumented } from './deprecated'" }),

    tValid({
      code: "import { fn } from './deprecated'",
      settings: { 'import-x/docstyle': ['tomdoc'] },
    }),

    tValid({
      code: "import { fine } from './tomdoc-deprecated'",
      settings: { 'import-x/docstyle': ['tomdoc'] },
    }),
    tValid({
      code: "import { _undocumented } from './tomdoc-deprecated'",
      settings: { 'import-x/docstyle': ['tomdoc'] },
    }),

    // naked namespace is fine
    tValid({ code: "import * as depd from './deprecated'" }),
    tValid({
      code: "import * as depd from './deprecated'; console.log(depd.fine())",
    }),
    tValid({ code: "import { deepDep } from './deep-deprecated'" }),
    tValid({
      code: "import { deepDep } from './deep-deprecated'; console.log(deepDep.fine())",
    }),

    // redefined
    tValid({
      code: "import { deepDep } from './deep-deprecated'; function x(deepDep) { console.log(deepDep.MY_TERRIBLE_ACTION) }",
    }),
    // a shadowing parameter typed by the namespace is still not checked
    tValid({
      code: `
        import * as depd from './deprecated'
        const f = (depd: depd.SomeType) => depd.MY_TERRIBLE_ACTION
      `,
    }),
    // a shadowed namespace component in JSX
    tValid({
      code: "import * as depd from './deprecated'; const X = ({ depd }) => <depd.MY_TERRIBLE_ACTION />",
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),

    ...(SYNTAX_VALID_CASES as RuleRunTests<typeof rule>['valid']),
  ],
  invalid: [
    // reports on parse errors even without specifiers
    tInvalid({
      code: "import './malformed.js'",
      // @ts-expect-error parsing error
      errors: 1,
    }),

    tInvalid({
      code: "import { _deprecatedNoDescription } from './deprecated'",
      errors: [{ messageId: 'deprecated' }],
    }),

    tInvalid({
      code: "import { fn } from './deprecated'",
      errors: [createDeprecatedDescError("Please use 'x' instead.")],
    }),

    tInvalid({
      code: "import TerribleClass from './deprecated'",
      errors: [createDeprecatedDescError('This is awful, use NotAsBadClass.')],
    }),

    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
        ),
      ],
    }),

    tInvalid({
      code: "import { fn } from './deprecated'",
      settings: { 'import-x/docstyle': ['jsdoc', 'tomdoc'] },
      errors: [createDeprecatedDescError("Please use 'x' instead.")],
    }),

    tInvalid({
      code: "import { fn } from './tomdoc-deprecated'",
      settings: { 'import-x/docstyle': ['tomdoc'] },
      errors: [createDeprecatedDescError('This function is terrible.')],
    }),

    tInvalid({
      code: "import TerribleClass from './tomdoc-deprecated'",
      settings: { 'import-x/docstyle': ['tomdoc'] },
      errors: [createDeprecatedDescError('this is awful, use NotAsBadClass.')],
    }),

    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './tomdoc-deprecated'",
      settings: { 'import-x/docstyle': ['tomdoc'] },
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
        ),
      ],
    }),

    // ignore redeclares
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; function shadow(MY_TERRIBLE_ACTION) { console.log(MY_TERRIBLE_ACTION); }",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
        ),
      ],
    }),

    // ignore non-deprecateds
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION, fine } from './deprecated'; console.log(fine)",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
        ),
      ],
    }),

    // reflag on subsequent usages
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; console.log(MY_TERRIBLE_ACTION)",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),

        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),
    // a deprecated binding used as a JSX component
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; const X = () => <MY_TERRIBLE_ACTION />",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'JSXIdentifier',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    // a lowercase bare tag is an intrinsic element, not the imported binding
    tInvalid({
      code: "import { fn as div } from './deprecated'; const X = () => <div />",
      errors: [
        createDeprecatedDescError("Please use 'x' instead.", 'ImportSpecifier'),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    // a lowercase root of a member tag still references the imported binding
    tInvalid({
      code: "import { fn as div } from './deprecated'; const X = () => <div.Component />",
      errors: [
        createDeprecatedDescError("Please use 'x' instead.", 'ImportSpecifier'),
        createDeprecatedDescError("Please use 'x' instead.", 'JSXIdentifier'),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    // a closing tag is not a second use
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; const X = () => <MY_TERRIBLE_ACTION></MY_TERRIBLE_ACTION>",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'JSXIdentifier',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    // attribute names are not variable references
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; const X = () => <div MY_TERRIBLE_ACTION />",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),

    // don't flag other members
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; console.log(someOther.MY_TERRIBLE_ACTION)",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),
      ],
    }),

    // a computed key is a use of the binding
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; handlers[MY_TERRIBLE_ACTION]()",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),

        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),

    // flag it even with members
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; console.log(MY_TERRIBLE_ACTION.whatever())",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),

        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),

    // works for function calls too
    tInvalid({
      code: "import { MY_TERRIBLE_ACTION } from './deprecated'; console.log(MY_TERRIBLE_ACTION(this, is, the, worst))",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),

        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),

    // deprecated full module
    tInvalid({
      code: "import Thing from './deprecated-file'",
      errors: [
        createDeprecatedDescError(
          'This module is the worst.',
          'ImportDeclaration',
        ),
      ],
    }),

    // module-level docs are JSDoc `@module` blocks whatever the docstyle
    tInvalid({
      code: "import Thing from './deprecated-file'",
      settings: { 'import-x/docstyle': ['tomdoc'] },
      errors: [
        createDeprecatedDescError(
          'This module is the worst.',
          'ImportDeclaration',
        ),
      ],
    }),

    // don't flag as part of other member expressions
    tInvalid({
      code: "import Thing from './deprecated-file'; console.log(other.Thing)",
      errors: [
        createDeprecatedDescError(
          'This module is the worst.',
          'ImportDeclaration',
        ),
      ],
    }),

    // namespace following
    tInvalid({
      code: "import * as depd from './deprecated'; console.log(depd.MY_TERRIBLE_ACTION)",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),
    // namespace members in JSX
    tInvalid({
      code: "import * as depd from './deprecated'; const X = () => <depd.MY_TERRIBLE_ACTION />",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'JSXIdentifier',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    tInvalid({
      code: "import * as depd from './deprecated'; const X = () => <depd.MY_TERRIBLE_ACTION></depd.MY_TERRIBLE_ACTION>",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'JSXIdentifier',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    tInvalid({
      code: "import * as deep from './deep-deprecated'; const X = () => <deep.deepDep.MY_TERRIBLE_ACTION />",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'JSXIdentifier',
        ),
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    }),
    tInvalid({
      code: "import * as deep from './deep-deprecated'; console.log(deep.deepDep.MY_TERRIBLE_ACTION)",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),
    tInvalid({
      code: "import { deepDep } from './deep-deprecated'; console.log(deepDep.MY_TERRIBLE_ACTION)",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),
    tInvalid({
      code: "import { deepDep } from './deep-deprecated'; function x(deepNDep) { console.log(deepDep.MY_TERRIBLE_ACTION) }",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),
    // namespace member access in a decorator is also reported
    tInvalid({
      code: "import * as depd from './deprecated'; @depd.MY_TERRIBLE_ACTION class X {}",
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
      ],
    }),
  ],
})

ruleTester.run('no-deprecated: hoisting', rule, {
  valid: [
    tValid({
      code: "function x(deepDep) { console.log(deepDep.MY_TERRIBLE_ACTION) } import { deepDep } from './deep-deprecated'",
    }),
  ],

  invalid: [
    tInvalid({
      code: "console.log(MY_TERRIBLE_ACTION); import { MY_TERRIBLE_ACTION } from './deprecated'",
      errors: [
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'Identifier',
        ),
        createDeprecatedDescError(
          'Please stop sending/handling this action type.',
          'ImportSpecifier',
        ),
      ],
    }),
  ],
})

describe('TypeScript', () => {
  const parserConfig = {
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }

  ruleTester.run('no-deprecated', rule, {
    valid: [
      tValid({
        code: "import * as hasDeprecated from './ts-deprecated.ts'",
        ...parserConfig,
      }),
    ],
    invalid: [
      tInvalid({
        code: "import { foo } from './ts-deprecated.ts'; console.log(foo())",
        errors: [
          createDeprecatedDescError("Don't use this!", 'ImportSpecifier'),
          createDeprecatedDescError("Don't use this!", 'Identifier'),
        ],
        ...parserConfig,
      }),
      // exported by a list in the namespace
      tInvalid({
        code: "import { Old, Merged, Mixed } from './typescript-export-assign-namespace-scopes'",
        errors: [
          createDeprecatedDescError('Use something else', 'ImportSpecifier'),
          createDeprecatedDescError('Use the other one', 'ImportSpecifier'),
          createDeprecatedDescError('Use the third one', 'ImportSpecifier'),
        ],
        ...parserConfig,
      }),
      // `export namespace foo.bar {}` adds to `foo`, which stays deprecated
      tInvalid({
        code: "import { foo } from './typescript-deprecated-qualified-namespace'",
        errors: [
          createDeprecatedDescError('Use something else', 'ImportSpecifier'),
        ],
        ...parserConfig,
      }),
      tInvalid({
        code: "import { quux } from './typescript-export-assign-deprecated-qualified-namespace'",
        errors: [
          createDeprecatedDescError('Use something else', 'ImportSpecifier'),
        ],
        ...parserConfig,
      }),
      // the listed `default` counts with `esModuleInterop`, too
      tInvalid({
        code: "import Old from './typescript-export-assign-namespace-scopes'",
        errors: [
          createDeprecatedDescError(
            'Use something else',
            'ImportDefaultSpecifier',
          ),
        ],
        ...parserConfig,
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: testFilePath(
              'typescript-export-assign-default-namespace',
            ),
          },
        },
      }),
    ],
  })
})
