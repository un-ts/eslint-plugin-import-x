import fs from 'node:fs'
import path from 'node:path'

import { jest } from '@jest/globals'
import tsEslintPlugin from '@typescript-eslint/eslint-plugin'
import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'
import type { TestCaseError as TSESLintTestCaseError } from '@typescript-eslint/rule-tester'
import { TSESLint } from '@typescript-eslint/utils'

import {
  createRuleTestCaseFunctions,
  parsers,
  tsVersionSatisfies,
  typescriptEslintParserSatisfies,
} from '../utils.js'
import type { GetRuleModuleMessageIds, RuleRunTests } from '../utils.js'

import { cjsRequire as require } from 'eslint-plugin-import-x'
import jsxConfig from 'eslint-plugin-import-x/config/flat/react'
import consistentTypeSpecifierStyle from 'eslint-plugin-import-x/rules/consistent-type-specifier-style'
import rule from 'eslint-plugin-import-x/rules/no-duplicates'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

function createDuplicatedError(
  module: string,
): TSESLintTestCaseError<GetRuleModuleMessageIds<typeof rule>> {
  return {
    messageId: 'duplicate',
    data: { module },
  }
}

const sharedDeclarationPath = path.resolve(
  'test/fixtures/node_modules/svelte/types/index.d.ts',
)

const sharedDeclarationSettings = {
  'import-x/resolver-next': [
    {
      name: 'shared-declaration-resolver',
      interfaceVersion: 3,
      resolve(modulePath: string) {
        return /^(svelte|@scope\/pkg)(\/|$)/.test(modulePath)
          ? { found: true, path: sharedDeclarationPath }
          : { found: false }
      },
    },
  ],
}

// one declaration file with a `declare module` block per entry point, like svelte
const bundledDeclarationPath = path.resolve(
  'test/fixtures/bundled-declarations/index.d.ts',
)
const inlineDeclarationPath = path.resolve(
  'test/fixtures/bundled-declarations/inline.d.ts',
)

const bundledDeclarationSettings = {
  'import-x/resolver-next': [
    {
      name: 'bundled-declaration-resolver',
      interfaceVersion: 3,
      resolve(modulePath: string) {
        if (/^bundled(\/|$)/.test(modulePath)) {
          return { found: true, path: bundledDeclarationPath }
        }
        return /^inline(\/|$)/.test(modulePath)
          ? { found: true, path: inlineDeclarationPath }
          : { found: false }
      },
    },
  ],
}

const sharedDeclarationCollisionSettings = {
  'import-x/resolver-next': [
    {
      name: 'shared-declaration-collision-resolver',
      interfaceVersion: 3,
      resolve(modulePath: string) {
        if (modulePath === './a') {
          return { found: true, path: '/app/a' }
        }
        return /^(\/app\/a|pkg\/b)$/.test(modulePath)
          ? { found: true, path: sharedDeclarationPath }
          : { found: false }
      },
    },
  ],
}

ruleTester.run('no-duplicates', rule, {
  valid: [
    // #308: entry points declared with `declare module` in one shared
    // declaration file are different modules
    tValid({
      code: "import { a } from 'bundled'; import { b } from 'bundled/sub'",
      settings: bundledDeclarationSettings,
    }),
    tValid({
      code: "import type { a } from 'bundled'; import type { b } from 'bundled/sub'",
      settings: bundledDeclarationSettings,
    }),
    tValid({
      code: "import { a } from 'inline'; import { b } from 'inline/sub'",
      settings: bundledDeclarationSettings,
    }),
    tValid({
      code: "import { c } from 'inline/odd'; import { d } from 'inline/odd2'",
      settings: bundledDeclarationSettings,
    }),
    tValid({
      code: "import { a } from 'bundled?raw'; import { b } from 'bundled/sub?raw'",
      options: [{ considerQueryString: true }],
      settings: bundledDeclarationSettings,
    }),

    // #505: entry points of a whitelisted package are different modules
    tValid({
      code: "import { onMount } from 'svelte'; import { quintOut } from 'svelte/easing'; import { scale } from 'svelte/transition'",
      options: [
        { whitelist: [['svelte', 'svelte/easing', 'svelte/transition']] },
      ],
      settings: sharedDeclarationSettings,
    }),
    tValid({
      code: "import { a } from '@scope/pkg/a'; import { b } from '@scope/pkg/b'",
      options: [{ whitelist: [['svelte'], ['@scope/pkg/a', '@scope/pkg/b']] }],
      settings: sharedDeclarationSettings,
    }),
    tValid({
      code: "import { a } from 'svelte/easing?raw'; import { b } from 'svelte/motion?raw'",
      options: [{ whitelist: [['svelte/easing?raw', 'svelte/motion?raw']] }],
      settings: sharedDeclarationSettings,
    }),
    tValid({
      code: "import a from 'svelte/easing?raw'; import b from 'svelte/easing?url'",
      options: [{ whitelist: [['svelte/easing?raw', 'svelte/easing?url']] }],
      settings: sharedDeclarationSettings,
    }),
    tValid({
      code: "import { a } from 'svelte/easing?a'; import { b } from 'svelte/easing?b'",
      options: [{ whitelist: [['svelte/easing']], considerQueryString: true }],
      settings: sharedDeclarationSettings,
    }),

    tValid({
      code: 'import "./malformed.js"',
      languageOptions: { parser: require(parsers.ESPREE) },
    }),

    tValid({ code: "import { x } from './foo'; import { y } from './bar'" }),

    // #86: every unresolved module should not show up as 'null' and duplicate
    tValid({
      code: 'import foo from "234artaf"; import { shoop } from "234q25ad"',
    }),

    // #225: ignore duplicate if is a flow type import
    tValid({
      code: "import { x } from './foo'; import type { y } from './foo'",
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    // #1107: Using different query strings that trigger different webpack loaders.
    tValid({
      code: "import x from './bar?optionX'; import y from './bar?optionY';",
      options: [{ considerQueryString: true }],
      settings: { 'import-x/resolver': 'webpack' },
    }),
    tValid({
      code: "import x from './foo'; import y from './bar';",
      options: [{ considerQueryString: true }],
      settings: { 'import-x/resolver': 'webpack' },
    }),

    // #1538: It is impossible to import namespace and other in one line, so allow this.
    tValid({
      code: "import * as ns from './foo'; import {y} from './foo'",
    }),
    tValid({
      code: "import {y} from './foo'; import * as ns from './foo'",
    }),

    // Babel's default and namespace re-exports are left alone
    ...[
      "export { a } from './foo'; export bar from './foo'",
      "export bar from './foo'; export { a } from './foo'",
      "export bar, * as names from './foo'; export { a } from './foo'",
    ].map(code =>
      tValid({
        code,
        options: [{ considerReexports: true }],
        languageOptions: { parser: require(parsers.BABEL) },
      }),
    ),
    // whitelisted entry points are different modules for re-exports too
    tValid({
      code: "export { onMount } from 'svelte'; export { quintOut } from 'svelte/easing'",
      options: [
        { considerReexports: true, whitelist: [['svelte', 'svelte/easing']] },
      ],
      settings: sharedDeclarationSettings,
    }),
    // re-exports are not checked without considerReexports
    tValid({
      code: "export { a } from './foo'; export { b } from './foo'",
    }),
    tValid({
      code: "export { a } from './foo'; export { b } from './foo'",
      options: [{ considerReexports: false }],
    }),
    tValid({
      code: "export * from './foo'; export * as ns from './foo'; export { a } from './foo'",
      options: [{ considerReexports: true }],
    }),
    tValid({
      code: "export { a } from './foo'; export type { B } from './foo'",
      options: [{ considerReexports: true }],
    }),
    tValid({
      code: "export { a } from './foo'; export { b } from './bar'; export { c }",
      options: [{ considerReexports: true }],
    }),
    tValid({
      code: "export { a } from './foo?a'; export { b } from './foo?b'",
      options: [{ considerReexports: true, considerQueryString: true }],
      settings: { 'import-x/resolver': 'webpack' },
    }),
    tValid({
      code: "export { a } from './data' with { type: 'json' }; export { b } from './data'",
      options: [{ considerReexports: true }],
    }),
  ],
  invalid: [
    // #308: the same declared entry point is still a duplicate
    tInvalid({
      code: "import { a } from 'bundled'; import { b } from 'bundled/sub'; import { c } from 'bundled'",
      output:
        "import { a, c } from 'bundled'; import { b } from 'bundled/sub'; ",
      settings: bundledDeclarationSettings,
      errors: [
        createDuplicatedError('bundled'),
        createDuplicatedError('bundled'),
      ],
    }),
    tInvalid({
      code: "import { b } from 'bundled/sub'; import { a } from 'bundled'; import { c } from 'bundled/sub?raw'",
      output: null,
      settings: bundledDeclarationSettings,
      errors: [
        createDuplicatedError('bundled/sub'),
        createDuplicatedError('bundled/sub'),
      ],
    }),

    // #505: without the whitelist these share a resolved path, so they are duplicates
    tInvalid({
      code: "import { onMount } from 'svelte'; import { quintOut } from 'svelte/easing'",
      output: "import { onMount, quintOut } from 'svelte'; ",
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError(sharedDeclarationPath),
        createDuplicatedError(sharedDeclarationPath),
      ],
    }),

    // #505: the same entry point of a whitelisted package is still a duplicate
    tInvalid({
      code: "import { quintOut } from 'svelte/easing'; import { onMount } from 'svelte'; import { linear } from 'svelte/easing?a'",
      output: null,
      options: [{ whitelist: [['svelte', 'svelte/easing']] }],
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError('svelte/easing'),
        createDuplicatedError('svelte/easing'),
      ],
    }),
    tInvalid({
      code: "import { onMount } from 'svelte'; import { quintOut } from 'svelte/easing'; import { linear } from 'svelte/easing'",
      output:
        "import { onMount } from 'svelte'; import { quintOut, linear } from 'svelte/easing'; ",
      options: [{ whitelist: [['svelte', 'svelte/easing']] }],
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError('svelte/easing'),
        createDuplicatedError('svelte/easing'),
      ],
    }),

    // #505: an entry point that isn't listed is compared by resolved path
    tInvalid({
      code: "import { onMount } from 'svelte'; import { writable } from 'svelte/store'",
      output: "import { onMount, writable } from 'svelte'; ",
      options: [{ whitelist: [['svelte', 'svelte/easing']] }],
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError(sharedDeclarationPath),
        createDuplicatedError(sharedDeclarationPath),
      ],
    }),
    tInvalid({
      code: "import { writable } from 'svelte/store'; import { onMount } from 'svelte'",
      output: " import { onMount, writable } from 'svelte'",
      options: [{ whitelist: [['svelte', 'svelte/easing']] }],
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError(sharedDeclarationPath),
        createDuplicatedError(sharedDeclarationPath),
      ],
    }),

    // #505: an unlisted entry point joins the same module whatever the import order
    ...[
      [
        "import { onMount } from 'svelte'; import { writable } from 'svelte/store'; import { quintOut } from 'svelte/easing'",
        "import { onMount, writable } from 'svelte';  import { quintOut } from 'svelte/easing'",
      ],
      [
        "import { quintOut } from 'svelte/easing'; import { writable } from 'svelte/store'; import { onMount } from 'svelte'",
        "import { quintOut } from 'svelte/easing';  import { onMount, writable } from 'svelte'",
      ],
    ].map(([code, output]) =>
      tInvalid({
        code,
        output,
        options: [{ whitelist: [['svelte', 'svelte/easing']] }],
        settings: sharedDeclarationSettings,
        errors: [
          createDuplicatedError('svelte'),
          createDuplicatedError('svelte'),
        ],
      }),
    ),

    // #505: no autofix that would run 'svelte/store' after an import in between
    tInvalid({
      code: "import { writable } from 'svelte/store'; import { x } from './foo'; import { onMount } from 'svelte'",
      output: null,
      options: [{ whitelist: [['svelte', 'svelte/easing']] }],
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError(sharedDeclarationPath),
        createDuplicatedError(sharedDeclarationPath),
      ],
    }),

    // #505: only specifiers in the same group are kept apart
    tInvalid({
      code: "import { onMount } from 'svelte'; import { a } from '@scope/pkg/a'",
      output: "import { onMount, a } from 'svelte'; ",
      options: [
        {
          whitelist: [
            ['svelte', 'svelte/easing'],
            ['@scope/pkg/a', '@scope/pkg/b'],
          ],
        },
      ],
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError(sharedDeclarationPath),
        createDuplicatedError(sharedDeclarationPath),
      ],
    }),

    // a split group key may collide with another resolved path
    tInvalid({
      code: [
        "import { a1 } from '/app/a'",
        "import { a2 } from '/app/a'",
        "import { b } from 'pkg/b'",
        "import { c } from './a'",
      ].join('\n'),
      output: [
        "import { a1, a2 } from '/app/a'",
        "import { b } from 'pkg/b'",
        "import { c } from './a'",
      ].join('\n'),
      options: [{ whitelist: [['/app/a', 'pkg/b']] }],
      settings: sharedDeclarationCollisionSettings,
      errors: [
        createDuplicatedError('/app/a'),
        createDuplicatedError('/app/a'),
      ],
    }),
    tInvalid({
      code: "import { x } from './foo'; import { y } from './foo'",
      output: "import { x, y } from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import {x} from './foo'; import {y} from './foo'; import { z } from './foo'",
      output: "import {x,y, z} from './foo';  ",
      errors: [
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
      ],
    }),

    // ensure resolved path results in warnings
    tInvalid({
      code: "import { x } from './bar'; import { y } from 'bar';",
      output: "import { x, y } from './bar'; ",
      settings: {
        'import-x/resolve': {
          paths: [path.resolve('test/fixtures')],
        },
      },
      // @ts-expect-error path ends up hardcoded
      errors: 2,
    }),

    // #1107: Using different query strings that trigger different webpack loaders.
    tInvalid({
      code: "import x from './bar.js?optionX'; import y from './bar?optionX';",
      settings: { 'import-x/resolver': 'webpack' },
      // @ts-expect-error path ends up hardcoded
      errors: 2,
    }),
    tInvalid({
      code: "import x from './bar?optionX'; import y from './bar?optionY';",
      settings: { 'import-x/resolver': 'webpack' },
      // @ts-expect-error path ends up hardcoded
      errors: 2,
    }),

    // #1107: Using same query strings that trigger the same loader.
    tInvalid({
      code: "import x from './bar?optionX'; import y from './bar.js?optionX';",
      options: [{ considerQueryString: true }],
      settings: { 'import-x/resolver': 'webpack' },
      // @ts-expect-error path ends up hardcoded
      errors: 2,
    }),

    // a query can make a bundler load something else, so the fix doesn't drop it
    tInvalid({
      code: "import { x } from './bar'; import raw from './bar?raw';",
      output: null,
      settings: { 'import-x/resolver': 'webpack' },
      // @ts-expect-error path ends up hardcoded
      errors: 2,
    }),

    // #86: duplicate unresolved modules should be flagged
    tInvalid({
      // Autofix bail because of different default import names.
      code: "import foo from 'non-existent'; import bar from 'non-existent';",
      languageOptions: { parser: require(parsers.ESPREE) },
      errors: [
        createDuplicatedError('non-existent'),
        createDuplicatedError('non-existent'),
      ],
    }),

    tInvalid({
      code: "import type { x } from './foo'; import type { y } from './foo'",
      output: "import type { x, y } from './foo'; ",
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import './foo'; import './foo'",
      output: "import './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import { x, /* x */ } from './foo'; import {//y\ny//y2\n} from './foo'",
      output: "import { x,//y\ny//y2\n /* x */ } from './foo'; ",
      languageOptions: { parser: require(parsers.ESPREE) },
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import {x} from './foo'; import {} from './foo'",
      output: "import {x} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // #2347: duplicate identifiers should be removed
    tInvalid({
      code: "import {a} from './foo'; import { a } from './foo'",
      output: "import {a} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // #2347: duplicate identifiers should be removed
    tInvalid({
      code: "import {a,b} from './foo'; import { b, c } from './foo'; import {b,c,d} from './foo'",
      output: "import {a,b, c,d} from './foo';  ",
      errors: [
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
      ],
    }),

    // #2347: duplicate identifiers should be removed, but not if they are adjacent to comments
    tInvalid({
      code: "import {a} from './foo'; import { a/*,b*/ } from './foo'",
      output: "import {a, a/*,b*/} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // a name after a comma in a comment is not a specifier, so the comment stays whole
    tInvalid({
      code: "import {a} from './foo'\nimport {b, // note, a, rest\nc} from './foo'\n",
      output: "import {a,b, // note, a, rest\nc} from './foo'\n",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // a specifier named after a comment that mentions it stays below that comment
    tInvalid({
      code: "import {a} from './foo'\nimport {// x, c,\nc, d} from './foo'\n",
      output: "import {a,// x, c,\nc, d} from './foo'\n",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // a name mentioned in a comment of the first import is not imported yet
    tInvalid({
      code: "import {a, // x, b,\n} from './foo'\nimport {b} from './foo'\n",
      output: "import {a,b // x, b,\n} from './foo'\n",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // an aliased specifier must not swallow an unaliased one of the same name
    tInvalid({
      code: "import { x as y } from './foo'; import { x } from './foo'",
      output: "import { x as y, x } from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import { x as y } from './foo'; import { x as y, z } from './foo'",
      output: "import { x as y, z } from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import { x as x } from './foo'; import { x } from './foo'",
      output: "import { x as x } from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import { x } from './foo'; import { x as x, y } from './foo'",
      output: "import { x, y } from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import {x} from './foo'; import {} from './foo'; import {/*c*/} from './foo'; import {y} from './foo'",
      output: "import {x/*c*/,y} from './foo';   ",
      errors: [
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
      ],
    }),

    tInvalid({
      code: "import { x } from './foo'; import def, { y } from './foo'",
      output: "import def, { x, y } from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import {\n  a,\n} from './foo'\nimport { b } from './foo'\n",
      output: "import {\n  a, b\n} from './foo'\n",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // a comma inside a line comment is not a specifier separator
    tInvalid({
      code: "import { a } from './foo'\nimport {\n  b, // used by c, d\n  e,\n} from './foo'\n",
      output: "import { a,\n  b, // used by c, d\n  e } from './foo'\n",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // a line comment keeps its line break, or it would comment out `}`
    tInvalid({
      code: "import {\n  a\n} from './foo'\nimport {\n  b // note\n} from './foo'\n",
      output: "import {\n  a,\n  b // note\n\n} from './foo'\n",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // line endings of a merged list stay as they are
    tInvalid({
      code: "import {\r\n  a\r\n} from './foo'\r\nimport {\r\n  b\r\n} from './foo'",
      output: "import {\r\n  a,\r\n  b\r\n} from './foo'\r\n",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import { } from './foo'; import {x} from './foo'",
      output: null,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import './foo'; import {x} from './foo'",
      output: null,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import'./foo'; import {x} from './foo'",
      output: null,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import './foo'; import { /*x*/} from './foo'; import {//y\n} from './foo'; import {z} from './foo'",
      output: null,
      errors: [
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
      ],
    }),

    tInvalid({
      code: "import './foo'; import def, {x} from './foo'",
      output: null,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import './foo'; import def from './foo'",
      output: null,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // #642: `order` leaves side-effect imports in place, but would move the
    // merged import, so './setup' would no longer run first
    tInvalid({
      code: "import './setup'; import { readFileSync } from 'node:fs'; import { stop } from './setup'",
      output: null,
      errors: [
        createDuplicatedError('./setup'),
        createDuplicatedError('./setup'),
      ],
    }),

    tInvalid({
      code: "import { stop } from './setup'; import { readFileSync } from 'node:fs'; import './setup'",
      output:
        "import { stop } from './setup'; import { readFileSync } from 'node:fs'; ",
      errors: [
        createDuplicatedError('./setup'),
        createDuplicatedError('./setup'),
      ],
    }),

    tInvalid({
      code: "import def from './foo'; import {x} from './foo'",
      output: "import def, {x} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import {x} from './foo'; import def from './foo'",
      output: "import def, {x} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import{x} from './foo'; import def from './foo'",
      output: "import def,{x} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import {x} from './foo'; import def, {y} from './foo'",
      output: "import def, {x,y} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because cannot merge namespace imports.
      code: "import * as ns1 from './foo'; import * as ns2 from './foo'",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import * as ns from './foo'; import {x} from './foo'; import {y} from './foo'",
      // Autofix could merge some imports, but not the namespace import.
      output: "import * as ns from './foo'; import {x,y} from './foo'; ",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: "import {x} from './foo'; import * as ns from './foo'; import {y} from './foo'; import './foo'",
      // Autofix could merge some imports, but not the namespace import.
      output: "import {x,y} from './foo'; import * as ns from './foo';  ",
      errors: [
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
      ],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        // some-tool-disable-next-line
        import {x} from './foo'
        import {//y\ny} from './foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        // some-tool-disable-next-line
        import {y} from './foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo' // some-tool-disable-line
        import {y} from './foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        import {y} from './foo' // some-tool-disable-line
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        /* comment */ import {y} from './foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        import {y} from './foo' /* comment
        multiline */
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: `
import {x} from './foo'
import {y} from './foo'
// some-tool-disable-next-line
      `,
      // Not autofix bail.
      output: `
import {x,y} from './foo'
// some-tool-disable-next-line
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: `
import {x} from './foo'
// comment

import {y} from './foo'
      `,
      // Not autofix bail.
      output: `
import {x,y} from './foo'
// comment

      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        import/* comment */{y} from './foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        import/* comment */'./foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        import{y}/* comment */from './foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from './foo'
        import{y}from/* comment */'./foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      // Autofix bail because of comment.
      code: `
        import {x} from
        // some-tool-disable-next-line
        './foo'
        import {y} from './foo'
      `,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // #2027 long import list generate empty lines
    tInvalid({
      code: "import { Foo } from './foo';\nimport { Bar } from './foo';\nexport const value = {}",
      output: "import { Foo, Bar } from './foo';\nexport const value = {}",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    // #2027 long import list generate empty lines
    tInvalid({
      code: "import { Foo } from './foo';\nimport Bar from './foo';\nexport const value = {}",
      output: "import Bar, { Foo } from './foo';\nexport const value = {}",
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),

    tInvalid({
      code: `
import {
  DEFAULT_FILTER_KEYS,
  BULK_DISABLED,
} from '../constants';
import React from 'react';
import {
  BULK_ACTIONS_ENABLED
} from '../constants';

const TestComponent = () => {
  return <div>
  </div>;
}

export default TestComponent;
      `,
      output: `
import {
  DEFAULT_FILTER_KEYS,
  BULK_DISABLED,
  BULK_ACTIONS_ENABLED
} from '../constants';
import React from 'react';

const TestComponent = () => {
  return <div>
  </div>;
}

export default TestComponent;
      `,
      errors: [
        createDuplicatedError('../constants'),
        createDuplicatedError('../constants'),
      ],
      ...jsxConfig,
    }),

    tInvalid({
      code: `
        import {A1,} from 'foo';
        import {B1,} from 'foo';
        import {C1,} from 'foo';

        import {
          A2,
        } from 'bar';
        import {
          B2,
        } from 'bar';
        import {
          C2,
        } from 'bar';

      `,
      output: `
        import {A1,B1,C1} from 'foo';
                
        import {
          A2,
          B2,
          C2
        } from 'bar';
                
      `,
      errors: [
        {
          ...createDuplicatedError('foo'),
          line: 2,
          column: 27,
        },
        {
          ...createDuplicatedError('foo'),
          line: 3,
          column: 27,
        },
        {
          ...createDuplicatedError('foo'),
          line: 4,
          column: 27,
        },
        {
          ...createDuplicatedError('bar'),
          line: 8,
          column: 16,
        },
        {
          ...createDuplicatedError('bar'),
          line: 11,
          column: 16,
        },
        {
          ...createDuplicatedError('bar'),
          line: 14,
          column: 16,
        },
      ],
      ...jsxConfig,
    }),
    tInvalid({
      code: "export { foo } from './foo'\nexport { bar } from './foo'\n",
      output: "export { foo, bar } from './foo'\n",
      options: [{ considerReexports: true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "export { a as b } from './foo'; export { c as d, e } from './foo'",
      output: "export { a as b, c as d, e } from './foo'; ",
      options: [{ considerReexports: true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "export { a } from './foo'; export { a, b } from './foo'",
      output: "export { a, b } from './foo'; ",
      options: [{ considerReexports: true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "export {\n  a,\n} from './foo'; export { b } from './foo'",
      output: "export {\n  a, b,\n} from './foo'; ",
      options: [{ considerReexports: true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    // types are kept apart from values
    tInvalid({
      code: "export { a } from './foo'; export type { B } from './foo'; export { c } from './foo'; export type { D } from './foo'",
      output: [
        "export { a, c } from './foo'; export type { B } from './foo';  export type { D } from './foo'",
        "export { a, c } from './foo'; export type { B, D } from './foo';  ",
      ],
      options: [{ considerReexports: true }],
      errors: [
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
        createDuplicatedError('./foo'),
      ],
    }),
    tInvalid({
      code: "export { a } from './attrs' with { type: 'json' }; export { b } from './attrs' with { type: 'json' }",
      output: "export { a, b } from './attrs' with { type: 'json' }; ",
      options: [{ considerReexports: true }],
      errors: [
        createDuplicatedError('./attrs'),
        createDuplicatedError('./attrs'),
      ],
    }),
    tInvalid({
      code: "export { a } from './foo?x'; export { b } from './foo?x'",
      output: "export { a, b } from './foo?x'; ",
      options: [{ considerReexports: true, considerQueryString: true }],
      errors: [
        createDuplicatedError('./foo?x'),
        createDuplicatedError('./foo?x'),
      ],
    }),
    // no autofix that would run 'svelte/store' after a re-export in between
    tInvalid({
      code: "export { writable } from 'svelte/store'; export { x } from './foo'; export { onMount } from 'svelte'",
      output: null,
      options: [
        { considerReexports: true, whitelist: [['svelte', 'svelte/easing']] },
      ],
      settings: sharedDeclarationSettings,
      errors: [
        createDuplicatedError(sharedDeclarationPath),
        createDuplicatedError(sharedDeclarationPath),
      ],
    }),
    // the fix is withheld when comments would be lost
    tInvalid({
      code: "// keep\nexport { a } from './foo'\nexport { b } from './foo'",
      output: null,
      options: [{ considerReexports: true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "export { a } from './foo'\nexport { b } from './foo' // keep",
      output: null,
      options: [{ considerReexports: true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "export { a } from './foo'; export { /* keep */ b } from './foo'",
      output: null,
      options: [{ considerReexports: true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
  ],
})

// Sets only the legacy `assertions` property, like older parsers
const legacyAssertionsParser = {
  parseForESLint(code: string, options: TSESLint.ParserOptions) {
    const result = require<{
      parseForESLint(
        code: string,
        options: TSESLint.ParserOptions,
      ): { ast: { body: Array<{ type: string; attributes?: unknown }> } }
    }>(parsers.TS).parseForESLint(code, options)
    for (const node of result.ast.body) {
      if (node.type === 'ImportDeclaration') {
        const attributes = node.attributes
        delete node.attributes
        Object.defineProperty(node, 'assertions', { value: attributes })
      }
    }
    return result
  },
}

describe('TypeScript', () => {
  const parserConfig = {
    settings: {
      'import-x/parsers': { [parsers.TS]: ['.ts'] },
      'import-x/resolver': { 'eslint-import-resolver-typescript': true },
    },
  }

  const valid: RuleRunTests<typeof rule>['valid'] = [
    // #1667: ignore duplicate if is a typescript type import
    tValid({
      code: "import type { x } from './foo'; import y from './foo'",
      ...parserConfig,
    }),
    tValid({
      code: "import type { x } from './foo'; import type * as y from './foo'",
      ...parserConfig,
    }),
    tValid({
      code: "import type * as x from './foo'; import * as y from './foo'",
      ...parserConfig,
    }),
    tValid({
      code: "import type x from './foo'; import type y from './bar'",
      ...parserConfig,
    }),
    tValid({
      code: "import type {x} from './foo'; import type {y} from './bar'",
      ...parserConfig,
    }),
    tValid({
      code: "import type x from './foo'; import type {y} from './foo'",
      ...parserConfig,
    }),
    tValid({
      code: `
        import type {} from './module';
        import {} from './module2';
      `,
      ...parserConfig,
    }),
    tValid({
      code: `
        import type { Identifier } from 'module';

        declare module 'module2' {
          import type { Identifier } from 'module';
        }

        declare module 'module3' {
          import type { Identifier } from 'module';
        }
      `,
      ...parserConfig,
    }),
    ...(tsVersionSatisfies('>= 4.5') &&
    typescriptEslintParserSatisfies('>= 5.7.0')
      ? [
          // imports with different attributes can load different modules
          tValid({
            code: "import { compile } from './macro' with { type: 'macro' }; import { compile as compileNoMacro } from './macro'",
            ...parserConfig,
          }),
          tValid({
            code: "import { x } from './foo' with { type: 'macro', mode: 'strict' }; import { y } from './foo' with { mode: 'strict', type: 'json' }",
            ...parserConfig,
          }),
          tValid({
            code: "import x from './foo.json' with { 'type': 'json' }; import y from './foo.json' with { 'type': 'text' }",
            ...parserConfig,
          }),
          tValid({
            code: "import './foo.css' with { type: 'css' }; import { x } from './foo.css'",
            ...parserConfig,
          }),
          tValid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import type {y} from './foo' with { 'resolution-mode': 'require' }",
            ...parserConfig,
          }),
          tValid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import {type y, z} from './foo'",
            ...parserConfig,
          }),
          tValid({
            code: "import type {x} from './foo'; import {type y, z} from './foo' with { 'resolution-mode': 'import' }",
            ...parserConfig,
          }),
          tValid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import {type y, z} from './foo' with { 'resolution-mode': 'require' }",
            ...parserConfig,
          }),
          tValid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import {type y, z} from './foo'",
            ...parserConfig,
            languageOptions: { parser: legacyAssertionsParser },
          }),
          tValid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import type {y} from './foo' with { 'resolution-mode': 'require' }",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
          }),
          tValid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import {y} from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
          }),
          tValid({
            code: "import x from './foo?a' with { type: 'json' }; import y from './foo?a'",
            ...parserConfig,
            options: [{ considerQueryString: true }],
          }),
          tValid({
            code: "import type x from './foo' with { 'resolution-mode': 'import' }; import type y from './foo' with { 'resolution-mode': 'require' }",
            ...parserConfig,
          }),
          tValid({
            code: "import type * as x from './foo' with { 'resolution-mode': 'import' }; import type * as y from './foo' with { 'resolution-mode': 'require' }",
            ...parserConfig,
          }),
          tValid({
            code: "import * as x from './foo.json' with { type: 'json' }; import * as y from './foo.json' with { type: 'text' }",
            ...parserConfig,
          }),
          // #2470: ignore duplicate if is a typescript inline type import
          tValid({
            code: "import { type x } from './foo'; import y from './foo'",
            ...parserConfig,
          }),
          tValid({
            code: "import { type x } from './foo'; import { y } from './foo'",
            ...parserConfig,
          }),
          tValid({
            code: "import { type x } from './foo'; import type y from 'foo'",
            ...parserConfig,
          }),
        ]
      : []),
    tValid({
      code: "import type { A } from 'foo';import type B from 'foo';",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
    }),
    tValid({
      code: "import { type A } from 'foo';import type B from 'foo';",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
    }),
    tValid({
      code: "import type A from 'foo';import { B } from 'foo';",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
    }),
    // import-js/eslint-plugin-import#3130: types are erased, so `import './foo'`
    // is the only import that loads the module
    tValid({
      code: "import type { A } from './foo'; import './foo'",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
    }),
    tValid({
      code: "import './foo'; import type { A } from './foo'",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
    }),
    tValid({
      code: "import type { A } from './foo'; import {} from './foo'",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
    }),
    tValid({
      code: "import type { A } from './foo'; import './foo'",
      ...parserConfig,
    }),
    // `import type * as ns` is erased too
    tValid({
      code: "import type * as NS from './foo'; import type { A } from './foo'; import './foo'",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
    }),
    tValid({
      code: "import typeof * as NS from './foo'; import type { A } from './foo'; import './foo'",
      languageOptions: { parser: require(parsers.BABEL) },
      options: [{ 'prefer-inline': true }],
    }),
    // Flow's `import typeof` only imports types
    ...[
      "import typeof { A } from './foo'; import { b } from './foo'",
      "import { b } from './foo'; import typeof { A } from './foo'",
      "import typeof A from './foo'; import B from './foo'",
      "import typeof { A } from './foo'; import type { B } from './foo'",
      "import typeof { A } from './foo'; import './foo'",
      "import { typeof A } from './foo'; import './foo'",
    ].flatMap(code =>
      [false, true].map(preferInline =>
        tValid({
          code,
          languageOptions: { parser: require(parsers.BABEL) },
          options: [{ 'prefer-inline': preferInline }],
        }),
      ),
    ),
    // the namespace import loads another entry point of the same file
    tValid({
      code: "import * as NS from 'svelte'; import type { A } from 'svelte/easing'; import 'svelte/easing'",
      options: [
        { 'prefer-inline': true, whitelist: [['svelte', 'svelte/easing']] },
      ],
      settings: { ...parserConfig.settings, ...sharedDeclarationSettings },
    }),
    ...(tsVersionSatisfies('>= 4.5') &&
    typescriptEslintParserSatisfies('>= 5.7.0')
      ? [
          tValid({
            code: "import { type A } from './foo'; import './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
          }),
          tValid({
            code: "import './foo'; import { type A, type B } from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
          }),
        ]
      : []),
  ]

  const invalid: RuleRunTests<typeof rule>['invalid'] = [
    // no space around the braces
    tInvalid({
      code: "import type {x} from './foo'; import def, {type y}from './foo'",
      output: "import type {x,y} from './foo'; import def from './foo'",
      ...parserConfig,
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "import type{x} from './foo'; import {y} from './foo'",
      output: "import {type x,y} from './foo'; ",
      ...parserConfig,
      options: [{ 'prefer-inline': true }],
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "import typeof { A } from './foo'; import typeof { B } from './foo'",
      output: "import typeof { A, B } from './foo'; ",
      languageOptions: { parser: require(parsers.BABEL) },
      errors: [createDuplicatedError('./foo'), createDuplicatedError('./foo')],
    }),
    tInvalid({
      code: "import type * as x from './foo'; import type * as y from './foo'",
      ...parserConfig,
      errors: [
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 25,
        },
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 58,
        },
      ],
    }),
    tInvalid({
      code: "import type x from './foo'; import type y from './foo'",
      ...parserConfig,
      errors: [
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 20,
        },
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 48,
        },
      ],
    }),
    tInvalid({
      code: "import type x from './foo'; import type x from './foo'",
      output: "import type x from './foo'; ",
      ...parserConfig,
      errors: [
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 20,
        },
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 48,
        },
      ],
    }),
    tInvalid({
      code: "import type {x} from './foo'; import type {y} from './foo'",
      ...parserConfig,
      output: `import type {x,y} from './foo'; `,
      errors: [
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 22,
        },
        {
          ...createDuplicatedError('./foo'),
          line: 1,
          column: 52,
        },
      ],
    }),
    ...(tsVersionSatisfies('>= 4.5') &&
    typescriptEslintParserSatisfies('>= 5.7.0')
      ? [
          tInvalid({
            code: "import {type x} from './foo'; import type {y} from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': false }],
            output: ` import type {y,x} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 52,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from 'foo'; import {type y} from 'foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import {type x,type y} from 'foo'; `,
            errors: [
              {
                ...createDuplicatedError('foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('foo'),
                line: 1,
                column: 50,
              },
            ],
          }),
          tInvalid({
            code: "import {type x} from 'foo'; import type {y} from 'foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import {type x,type y} from 'foo'; `,
            errors: [
              {
                ...createDuplicatedError('foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('foo'),
                line: 1,
                column: 50,
              },
            ],
          }),
          tInvalid({
            code: "import {type x} from 'foo'; import type {y} from 'foo'",
            ...parserConfig,
            output: ` import type {y,x} from 'foo'`,
            errors: [
              {
                ...createDuplicatedError('foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('foo'),
                line: 1,
                column: 50,
              },
            ],
          }),
          tInvalid({
            code: "import {type x} from './foo'; import {type y} from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import {type x,type y} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 52,
              },
            ],
          }),
          tInvalid({
            code: "import {type x} from './foo'; import {type y} from './foo'",
            ...parserConfig,
            output: `import {type x,type y} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 52,
              },
            ],
          }),
          tInvalid({
            code: "import {AValue, type x, BValue} from './foo'; import {type y} from './foo'",
            ...parserConfig,
            output: `import {AValue, type x, BValue,type y} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 38,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 68,
              },
            ],
          }),
          // #231
          tInvalid({
            code: "import type {x} from './foo'; import {type y, z} from './foo'",
            ...parserConfig,
            output: `import type {x,y} from './foo'; import {z} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 55,
              },
            ],
          }),
          tInvalid({
            code: "import {type x, z} from './foo'; import type {y} from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': false }],
            output: `import {z} from './foo'; import type {y,x} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 25,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 55,
              },
            ],
          }),
          tInvalid({
            code: "import def, {type y} from './foo'; import type {x} from './foo'",
            ...parserConfig,
            output: `import def from './foo'; import type {x,y} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 27,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 57,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo'; import def, {type y, z} from './foo'",
            ...parserConfig,
            output: `import type {x,y} from './foo'; import def, {z} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 60,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo'; import {type y as w, z} from './foo'",
            ...parserConfig,
            output: `import type {x,y as w} from './foo'; import {z} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 60,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo';\nimport {type y, type z} from './foo';\nexport const value = {}",
            ...parserConfig,
            output:
              "import type {x,y, z} from './foo';\nexport const value = {}",
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 2,
                column: 30,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo'; import {type x, z} from './foo'",
            ...parserConfig,
            output: `import type {x} from './foo'; import {z} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 55,
              },
            ],
          }),
          // equal attributes in another order are still duplicates
          tInvalid({
            code: "import {x} from './foo.json' with { type: 'json', mode: 'strict' }; import {y} from './foo.json' with { mode: 'strict', type: 'json' }",
            ...parserConfig,
            output:
              "import {x,y} from './foo.json' with { type: 'json', mode: 'strict' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 17,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 85,
              },
            ],
          }),
          tInvalid({
            code: "import {x} from './foo.json' with { 'type': 'json' }; import {y} from './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: "import {x,y} from './foo.json' with { 'type': 'json' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 17,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 71,
              },
            ],
          }),
          // keys and values with a comma don't break the comparison
          tInvalid({
            code: "import {x} from './foo' with { 'a,b': 'c', a: 'b,c' }; import {y} from './foo' with { a: 'b,c', 'a,b': 'c' }",
            ...parserConfig,
            output: "import {x,y} from './foo' with { 'a,b': 'c', a: 'b,c' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 17,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 72,
              },
            ],
          }),
          // an empty `with {}` is no attributes at all
          tInvalid({
            code: "import x from './foo' with {}; import {y} from './foo'",
            ...parserConfig,
            output: "import x, {y} from './foo' with {}; ",
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 15,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 48,
              },
            ],
          }),
          // `resolution-mode` is only allowed on `import type`
          tInvalid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import type {y} from './foo' with { 'resolution-mode': 'import' }",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: null,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 89,
              },
            ],
          }),
          // the braces of `with {...}` aren't the braces of the specifiers
          tInvalid({
            code: "import x from './foo.json' with { type: 'json' }; import { y } from './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: "import x, { y } from './foo.json' with { type: 'json' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 15,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 69,
              },
            ],
          }),
          tInvalid({
            code: "import { y } from './foo.json' with { type: 'json' }; import x from './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: "import x, { y } from './foo.json' with { type: 'json' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 19,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 69,
              },
            ],
          }),
          tInvalid({
            code: "import './foo.json' with { type: 'json' }; import { y } from './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: null,
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 8,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 62,
              },
            ],
          }),
          tInvalid({
            code: "import { y } from './foo.json' with { type: 'json' }; import './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: "import { y } from './foo.json' with { type: 'json' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 19,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 62,
              },
            ],
          }),
          tInvalid({
            code: "import x from './foo.json' with { type: 'json' }; import './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: "import x from './foo.json' with { type: 'json' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 15,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 58,
              },
            ],
          }),
          tInvalid({
            code: "import './foo.json' with { type: 'json' }; import x from './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: null,
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 8,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 58,
              },
            ],
          }),
          tInvalid({
            code: "import './foo.json' with { type: 'json' }; import './foo.json' with { type: 'json' }",
            ...parserConfig,
            output: "import './foo.json' with { type: 'json' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 8,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 51,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo.json' with { 'resolution-mode': 'import' }; import type {y} from './foo.json' with { 'resolution-mode': 'import' }",
            ...parserConfig,
            output:
              "import type {x,y} from './foo.json' with { 'resolution-mode': 'import' }; ",
            errors: [
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo.json'),
                line: 1,
                column: 94,
              },
            ],
          }),
          // matching legacy assertions still merge (positive coverage)
          tInvalid({
            code: "import type {x} from './foo' with { 'resolution-mode': 'import' }; import {type y, z} from './foo' with { 'resolution-mode': 'import' }",
            ...parserConfig,
            languageOptions: { parser: legacyAssertionsParser },
            output:
              "import type {x,y} from './foo' with { 'resolution-mode': 'import' }; import {z} from './foo' with { 'resolution-mode': 'import' }",
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 92,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo'; import {type y, z} from './foo'; import type {w} from './foo'",
            ...parserConfig,
            output: `import type {x,y,w} from './foo'; import {z} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 55,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 85,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo'; import {type y, a} from './foo'; import {type z, b} from './foo'",
            ...parserConfig,
            // The value imports are merged by the next fix pass.
            output: [
              `import type {x,y,z} from './foo'; import {a} from './foo'; import {b} from './foo'`,
              `import type {x,y,z} from './foo'; import {a,b} from './foo'; `,
            ],
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 55,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 88,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo'; import {type y, a,} from './foo'; import {type z, a} from './foo'; import {b} from './foo'",
            ...parserConfig,
            output: [
              `import type {x,y,z} from './foo'; import {a,} from './foo'; import {a} from './foo'; import {b} from './foo'`,
              `import type {x,y,z} from './foo'; import {a,b} from './foo';  `,
            ],
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 56,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 89,
              },
            ],
          }),
          tInvalid({
            // The default import is not taken from an import with a comment.
            code: "import type {x} from './foo';\nimport {type y, a} from './foo';\n// comment\nimport def, {b} from './foo';\n",
            ...parserConfig,
            output:
              "import type {x,y} from './foo';\nimport {a} from './foo';\n// comment\nimport def, {b} from './foo';\n",
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 2,
                column: 25,
              },
            ],
          }),
          tInvalid({
            code: "import type {'a,b,c' as abc} from './foo'; import {type b, d} from './foo'",
            ...parserConfig,
            output: `import type {'a,b,c' as abc,b} from './foo'; import {d} from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 35,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 68,
              },
            ],
          }),
          tInvalid({
            code: `
            import type {
              a,
            } from './foo';
            import {
              type b,
              c,
            } from './foo';`,
            ...parserConfig,
            output: `
            import type {
              a,
              b
            } from './foo';
            import {
              c,
            } from './foo';`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 4,
                column: 20,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 8,
                column: 20,
              },
            ],
          }),
          tInvalid({
            // Autofix bail because of comment.
            code: "import type {x} from './foo'; import {type y, /* c */ z} from './foo'",
            ...parserConfig,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 63,
              },
            ],
          }),
          tInvalid({
            code: "import type {x} from './foo'; import {type y, z} from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import {type x,type y, z} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 55,
              },
            ],
          }),
          // #2834 Detect duplicates across type and regular imports
          tInvalid({
            code: "import {AValue} from './foo'; import type {AType} from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import {AValue,type AType} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 22,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 56,
              },
            ],
          }),
          tInvalid({
            code: "import type { AType as BType } from './foo'; import { CValue } from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import { type AType as BType, CValue } from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 37,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 69,
              },
            ],
          }),
          // import-js/eslint-plugin-import#3224
          tInvalid({
            code: "import type {Observable} from './foo'; import {from} from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import {type Observable,from} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 31,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 59,
              },
            ],
          }),
          tInvalid({
            code: "import type { A as B, B as C } from './foo'; import { D } from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import { type A as B, type B as C, D } from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 37,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 64,
              },
            ],
          }),
          tInvalid({
            code: "import type { A } from './foo'; import B from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import B, { type A } from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 24,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 47,
              },
            ],
          }),
          tInvalid({
            code: "import type { A, B as C } from './foo'; import D from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import D, { type A, type B as C } from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 32,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 55,
              },
            ],
          }),
          // a value import loads the module too, so the side-effect import is redundant
          tInvalid({
            code: "import type { A } from './foo'; import './foo'; import { B } from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import { type A, B } from './foo';  `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 24,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 40,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 67,
              },
            ],
          }),
          tInvalid({
            code: "import { type A, B } from './foo'; import './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import { type A, B } from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 27,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 43,
              },
            ],
          }),
          // so does a namespace import, although it can't be merged
          ...[
            {
              code: "import { type A } from './foo'; import './foo'",
              output: "import { type A } from './foo'; ",
            },
            {
              code: "import type { A } from './foo'; import './foo'",
              output: "import type { A } from './foo'; ",
            },
            {
              code: "import { type A } from './foo'; import {} from './foo'",
              output: "import { type A } from './foo'; ",
            },
            {
              code: "import type { A } from './foo'; import {} from './foo'",
              output: "import { type A } from './foo'; ",
            },
          ].map(({ code, output }) =>
            tInvalid({
              code: `import * as NS from './foo'; ${code}`,
              ...parserConfig,
              options: [{ 'prefer-inline': true }],
              output: `import * as NS from './foo'; ${output}`,
              errors: [
                createDuplicatedError('./foo'),
                createDuplicatedError('./foo'),
              ],
            }),
          ),
          // a comment after a trailing comma isn't a specifier, so nothing is added to it
          ...[true, false].map(preferInline =>
            tInvalid({
              code: "import { x } from './foo'; import { A, /* a */ } from './foo'; import { B, // b\n} from './foo'; import { C } from './foo'",
              ...parserConfig,
              options: [{ 'prefer-inline': preferInline }],
              output: "import { x, A /* a */, B // b\n, C } from './foo';   ",
              errors: Array.from({ length: 4 }, () =>
                createDuplicatedError('./foo'),
              ),
            }),
          ),
          tInvalid({
            code: "import { x } from './foo'; import type { A, /* a */ } from './foo'; import { B } from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: "import { x, type A /* a */, B } from './foo';  ",
            errors: Array.from({ length: 3 }, () =>
              createDuplicatedError('./foo'),
            ),
          }),
          tInvalid({
            code: "import { x } from './foo'; import { x, // x\n} from './foo'; import { B } from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: "import { x // x\n, B } from './foo';  ",
            errors: Array.from({ length: 3 }, () =>
              createDuplicatedError('./foo'),
            ),
          }),
          // a comment around a type import isn't a specifier and gets no `type`
          ...[
            {
              code: "import { x } from './foo';\nimport type {\n  A, // a\n} from './foo'",
              output: "import { x,\n  type A // a\n } from './foo';\n",
            },
            {
              code: "import { x } from './foo';\nimport type {\n  A, // a\n  /* b */ B,\n} from './foo'",
              output:
                "import { x,\n  type A, // a\n  /* b */ type B } from './foo';\n",
            },
          ].map(({ code, output }) =>
            tInvalid({
              code,
              ...parserConfig,
              options: [{ 'prefer-inline': true }],
              output,
              errors: [
                createDuplicatedError('./foo'),
                createDuplicatedError('./foo'),
              ],
            }),
          ),
          tInvalid({
            code: "import { type A } from './foo'; import './foo'; import D, * as NS from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import { type A } from './foo';  import D, * as NS from './foo'`,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 24,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 40,
              },
            ],
          }),
          tInvalid({
            code: "import { x } from 'bundled'; import * as NS from 'bundled/sub'; import { type A } from 'bundled/sub'; import 'bundled/sub'",
            options: [{ 'prefer-inline': true }],
            settings: {
              ...parserConfig.settings,
              ...bundledDeclarationSettings,
            },
            output: `import { x } from 'bundled'; import * as NS from 'bundled/sub'; import { type A } from 'bundled/sub'; `,
            errors: [
              createDuplicatedError('bundled/sub'),
              createDuplicatedError('bundled/sub'),
            ],
          }),
          // the type imports and the side-effect imports are still checked on their own
          tInvalid({
            code: "import type { A } from './foo'; import './foo'; import type { B } from './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import { type A, type B } from './foo'; import './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 24,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 72,
              },
            ],
          }),
          tInvalid({
            code: "import type { A } from './foo'; import './foo'; import './foo'",
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `import type { A } from './foo'; import './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 40,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 56,
              },
            ],
          }),
          tInvalid({
            code: "import {type x as x} from './foo'; import {type x} from './foo'",
            ...parserConfig,
            output: `import {type x as x} from './foo'; `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 27,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 1,
                column: 57,
              },
            ],
          }),
          tInvalid({
            code: `
            import {
              a
            } from './foo';
            import type {
              b,
              c,
            } from './foo';`,
            ...parserConfig,
            options: [{ 'prefer-inline': true }],
            output: `
            import {
              a,
              type b,
              type c
            } from './foo';
            `,
            errors: [
              {
                ...createDuplicatedError('./foo'),
                line: 4,
                column: 20,
              },
              {
                ...createDuplicatedError('./foo'),
                line: 8,
                column: 20,
              },
            ],
          }),
          // #505: mixed-type fix does not redirect imports to a different entry point
          tInvalid({
            code: "import { type A } from 'svelte'; import type { B } from 'svelte/store'",
            ...parserConfig,
            options: [{ whitelist: [['svelte', 'svelte/easing']] }],
            settings: {
              ...parserConfig.settings,
              ...sharedDeclarationSettings,
            },
            output: null,
            errors: [
              createDuplicatedError(sharedDeclarationPath),
              createDuplicatedError(sharedDeclarationPath),
            ],
          }),
          tInvalid({
            code: "import type { B } from 'svelte/store'; import { type A } from 'svelte'",
            ...parserConfig,
            options: [{ whitelist: [['svelte', 'svelte/easing']] }],
            settings: {
              ...parserConfig.settings,
              ...sharedDeclarationSettings,
            },
            output: null,
            errors: [
              createDuplicatedError(sharedDeclarationPath),
              createDuplicatedError(sharedDeclarationPath),
            ],
          }),
          tInvalid({
            code: "import { type A } from 'svelte'; import type { X } from 'svelte'; import type { B } from 'svelte/store'; import type { C } from 'svelte/easing'",
            ...parserConfig,
            options: [{ whitelist: [['svelte', 'svelte/easing']] }],
            settings: {
              ...parserConfig.settings,
              ...sharedDeclarationSettings,
            },
            output: null,
            errors: [
              createDuplicatedError('svelte'),
              createDuplicatedError('svelte'),
              createDuplicatedError('svelte'),
            ],
          }),
        ]
      : []),
  ]

  ruleTester.run('no-duplicates', rule, {
    valid,
    invalid,
  })

  it('keeps moved types type-only with consistent-type-specifier-style', () => {
    const linter = new TSESLint.Linter({ configType: 'flat' })
    const { output } = linter.verifyAndFix(
      "import type {x} from './foo'; import {type y, z} from './foo'",
      [
        {
          files: ['**/*.ts'],
          languageOptions: { parser: require(parsers.TS) },
          plugins: {
            'import-x': {
              rules: {
                'consistent-type-specifier-style': consistentTypeSpecifierStyle,
                'no-duplicates': rule,
              },
            },
          },
          rules: {
            'import-x/consistent-type-specifier-style': [
              'error',
              'prefer-inline',
            ],
            'import-x/no-duplicates': 'error',
          },
        },
      ],
      { filename: 'foo.ts' },
    )
    expect(output).toBe("import  {type x,type y, z} from './foo'; ")
  })

  it('keeps merged values value imports with consistent-type-imports', () => {
    const linter = new TSESLint.Linter({ configType: 'flat' })
    const { output } = linter.verifyAndFix(
      "import {A} from './foo';\nimport {b} from './foo';\nexport const a: A = b;\n",
      [
        {
          files: ['**/*.ts'],
          languageOptions: { parser: require(parsers.TS) },
          plugins: {
            '@typescript-eslint': {
              rules: {
                'consistent-type-imports':
                  tsEslintPlugin.rules['consistent-type-imports'],
              },
            },
            'import-x': { rules: { 'no-duplicates': rule } },
          },
          rules: {
            '@typescript-eslint/consistent-type-imports': 'error',
            'import-x/no-duplicates': 'error',
          },
        },
      ],
      { filename: 'foo.ts' },
    )
    expect(output).toBe(
      "import type {A} from './foo';\nimport {b} from './foo';\nexport const a: A = b;\n",
    )
  })
})

it('does not read a declaration file whose imports the whitelist splits', () => {
  const declarationPath = path.resolve(
    'test/fixtures/bundled-declarations/whitelisted.d.ts',
  )
  const readFileSync = jest.spyOn(fs, 'readFileSync')
  try {
    const linter = new TSESLint.Linter({ configType: 'flat' })
    const messages = linter.verify(
      "import { a } from 'whitelisted'; import { b } from 'whitelisted/sub'; import { c } from 'whitelisted'",
      [
        {
          plugins: { 'import-x': { rules: { 'no-duplicates': rule } } },
          rules: {
            'import-x/no-duplicates': [
              'error',
              { whitelist: [['whitelisted', 'whitelisted/sub']] },
            ],
          },
          settings: {
            'import-x/resolver-next': [
              {
                name: 'whitelisted-declaration-resolver',
                interfaceVersion: 3,
                resolve: (modulePath: string) =>
                  /^whitelisted(\/|$)/.test(modulePath)
                    ? { found: true, path: declarationPath }
                    : { found: false },
              },
            ],
          },
        },
      ],
      { filename: 'foo.js' },
    )
    expect(messages.map(({ message }) => message)).toEqual([
      "'whitelisted' imported multiple times.",
      "'whitelisted' imported multiple times.",
    ])
    expect(readFileSync).not.toHaveBeenCalledWith(declarationPath, 'utf8')
  } finally {
    readFileSync.mockRestore()
  }
})

describe('with `prefer-inline`, the installed TypeScript', () => {
  const valueImports = "import { a } from 'foo'; import { b } from 'foo'"
  const typeImports = "import { a } from 'foo'; import type { B } from 'foo'"

  async function fix(code: string, version?: string, parser = parsers.TS) {
    jest.resetModules()
    jest.doMock('typescript/package.json', () => {
      if (!version) {
        throw new Error("Cannot find module 'typescript/package.json'")
      }
      return { version }
    })
    try {
      // The rule reads the version once, so load it anew
      const { default: freshRule } =
        await import('eslint-plugin-import-x/rules/no-duplicates')
      const linter = new TSESLint.Linter({ configType: 'flat' })
      return linter.verifyAndFix(
        code,
        [
          {
            files: ['**/*.ts'],
            languageOptions: { parser: require(parser) },
            plugins: { 'import-x': { rules: { 'no-duplicates': freshRule } } },
            rules: {
              'import-x/no-duplicates': ['error', { 'prefer-inline': true }],
            },
          },
        ],
        { filename: 'foo.ts' },
      ).output
    } finally {
      jest.dontMock('typescript/package.json')
      jest.resetModules()
    }
  }

  it.each([undefined, '4.4.4'])(
    'does not matter for value imports (%s)',
    async version => {
      await expect(fix(valueImports, version)).resolves.toBe(
        "import { a, b } from 'foo'; ",
      )
    },
  )

  it.each(['4.5.0-beta', '6.0.1-rc', '7.0.0-dev.20260101', '4.5.0'])(
    'can be %s for type imports',
    async version => {
      await expect(fix(typeImports, version)).resolves.toBe(
        "import { a, type B } from 'foo'; ",
      )
    },
  )

  it.each([undefined, '4.4.4'])(
    'has to know inline types for type imports (%s)',
    async version => {
      const message = /does not support inline type imports/
      await expect(fix(typeImports, version)).rejects.toThrow(message)
      await expect(
        fix("import type { B } from 'foo'; import { a } from 'foo'", version),
      ).rejects.toThrow(message)
    },
  )

  it('does not matter for Flow `typeof` imports', async () => {
    await expect(
      fix(
        "import typeof { A } from 'foo'; import typeof { B } from 'foo'",
        undefined,
        parsers.BABEL,
      ),
    ).resolves.toBe("import typeof { A, B } from 'foo'; ")
  })
})
