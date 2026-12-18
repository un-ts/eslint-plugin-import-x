import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'

import { parsers, createRuleTestCaseFunctions } from '../utils.js'

import { cjsRequire as require } from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/max-dependencies'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

ruleTester.run('max-dependencies', rule, {
  valid: [
    tValid({ code: 'import "./foo.js"' }),

    tValid({
      code: 'import "./foo.js"; import "./bar.js";',
      options: [
        {
          max: 2,
        },
      ],
    }),

    tValid({
      code: 'import "./foo.js"; import "./bar.js"; const a = require("./foo.js"); const b = require("./bar.js");',
      options: [
        {
          max: 2,
        },
      ],
    }),

    tValid({ code: 'import {x, y, z} from "./foo"' }),

    // Flow `import typeof` is type-only and only the value import counts
    tValid({
      code: "import typeof x from './foo'; import { y } from './bar'",
      languageOptions: { parser: require(parsers.BABEL) },
      options: [
        {
          max: 1,
          ignoreTypeImports: true,
        },
      ],
    }),

    // Flow inline `typeof` specifiers are type-only too
    tValid({
      code: "import { typeof a } from './foo'; import { b } from './bar'",
      languageOptions: { parser: require(parsers.BABEL) },
      options: [
        {
          max: 1,
          ignoreTypeImports: true,
        },
      ],
    }),
  ],
  invalid: [
    tInvalid({
      code: "import { x } from './foo'; import { y } from './foo'; import {z} from './bar';",
      options: [
        {
          max: 1,
        },
      ],
      errors: [{ messageId: 'max', data: { max: 1 } }],
    }),

    tInvalid({
      code: "import { x } from './foo'; import { y } from './bar'; import { z } from './baz';",
      options: [
        {
          max: 2,
        },
      ],
      errors: [{ messageId: 'max', data: { max: 2 } }],
    }),

    tInvalid({
      code: "import { x } from './foo'; require(\"./bar\"); import { z } from './baz';",
      options: [
        {
          max: 2,
        },
      ],
      errors: [{ messageId: 'max', data: { max: 2 } }],
    }),

    tInvalid({
      code: 'import { x } from \'./foo\'; import { z } from \'./foo\'; require("./bar"); const path = require("path");',
      options: [
        {
          max: 2,
        },
      ],
      errors: [{ messageId: 'max', data: { max: 2 } }],
    }),

    tInvalid({
      code: "import type { x } from './foo'; import type { y } from './bar'",
      languageOptions: { parser: require(parsers.BABEL) },
      options: [
        {
          max: 1,
        },
      ],
      errors: [{ messageId: 'max', data: { max: 1 } }],
    }),

    tInvalid({
      code: "import type { x } from './foo'; import type { y } from './bar'; import type { z } from './baz'",
      languageOptions: { parser: require(parsers.BABEL) },
      options: [
        {
          max: 2,
          ignoreTypeImports: false,
        },
      ],
      errors: [{ messageId: 'max', data: { max: 2 } }],
    }),
  ],
})

describe('TypeScript', () => {
  ruleTester.run('max-dependencies', rule, {
    valid: [
      tValid({
        code: "import type { x } from './foo'; import { y } from './bar';",

        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
      }),

      tValid({
        code: "import { a } from './foo'; import type { b } from './bar'; export type { c } from './baz'; export type * from './qux'; import type d = require('./quux')",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
      }),

      // inline type imports and exports are type-only and don't count
      tValid({
        code: "import { type a } from './foo'; export { type b } from './bar'; import { c } from './baz'",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
      }),
    ],
    invalid: [
      tInvalid({
        code: "const a = require('./foo'); const b = require('./bar')",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
        errors: [{ messageId: 'max', data: { max: 1 } }],
      }),

      tInvalid({
        code: "import { a } from './foo'; export { b } from './bar'",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
        errors: [{ messageId: 'max', data: { max: 1 } }],
      }),

      tInvalid({
        code: "import { a } from './foo'; export * from './bar'",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
        errors: [{ messageId: 'max', data: { max: 1 } }],
      }),

      tInvalid({
        code: "import { a } from './foo'; import('./bar')",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
        errors: [{ messageId: 'max', data: { max: 1 } }],
      }),

      // a mixed import still has a value, so it counts
      tInvalid({
        code: "import { type a, b } from './foo'; import { c } from './bar'",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
        errors: [{ messageId: 'max', data: { max: 1 } }],
      }),

      // report on the last counted dependency, not a trailing ignored type import
      tInvalid({
        code: "import { a } from './foo'\nimport { b } from './bar'\nimport type { c } from './baz'",
        options: [
          {
            max: 1,
            ignoreTypeImports: true,
          },
        ],
        errors: [
          {
            messageId: 'max',
            data: { max: 1 },
            line: 2,
            column: 19,
          },
        ],
      }),

      tInvalid({
        code: "import type { x } from './foo'; import type { y } from './bar'",

        options: [
          {
            max: 1,
          },
        ],
        errors: [{ messageId: 'max', data: { max: 1 } }],
      }),

      tInvalid({
        code: "import type { x } from './foo'; import type { y } from './bar'; import type { z } from './baz'",

        options: [
          {
            max: 2,
            ignoreTypeImports: false,
          },
        ],
        errors: [{ messageId: 'max', data: { max: 2 } }],
      }),
    ],
  })
})
