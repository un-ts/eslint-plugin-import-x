import fs from 'node:fs'
import path from 'node:path'

import { jest } from '@jest/globals'
import type {
  ValidTestCase as TSESLintValidTestCase,
  InvalidTestCase as TSESLintInvalidTestCase,
  RunTests as TSESLintRunTests,
} from '@typescript-eslint/rule-tester'
import type { TSESLint } from '@typescript-eslint/utils'
import eslintPkg from 'eslint/package.json' with { type: 'json' }
import * as semver from 'semver'
import typescriptPkg from 'typescript/package.json' with { type: 'json' }

import { cjsRequire as require } from 'eslint-plugin-import-x'
import type { PluginSettings, RuleContext } from 'eslint-plugin-import-x'

// A package.json lookup walks up to the root of the file system, which is outside
// of a test's control, so hide all of them from the tests of the enclosing `describe`.
export function hidePackageJsonFiles() {
  beforeAll(() => {
    const { existsSync } = fs
    jest
      .spyOn(fs, 'existsSync')
      .mockImplementation(
        file =>
          path.basename(String(file)) !== 'package.json' && existsSync(file),
      )
  })

  afterAll(() => {
    jest.restoreAllMocks()
  })
}

export const isESLint9 =
  semver.satisfies(eslintPkg.version, '>=9') &&
  semver.satisfies(eslintPkg.version, '<10')
export const isESLint10 = semver.satisfies(eslintPkg.version, '>=10')

// Jest can only sync-require ESM from Node.js 24.9, the CommonJS build of the
// Babel 8 parser is needed below that on ESLint 10 (Babel 7 does not support it).
const supportsRequireEsm = semver.satisfies(process.version, '>=24.9.0')

export const babelParserPath =
  isESLint10 && !supportsRequireEsm
    ? 'babel-eslint-parser-8-cjs'
    : '@babel/eslint-parser'

export const parsers = {
  ESPREE: require.resolve('espree'),
  TS: require.resolve('@typescript-eslint/parser'),
  BABEL: require.resolve(babelParserPath),
  HERMES: require.resolve('hermes-eslint'),
}

export function tsVersionSatisfies(specifier: string) {
  return semver.satisfies(typescriptPkg.version, specifier)
}

export function typescriptEslintParserSatisfies(specifier: string) {
  return semver.satisfies(
    require<{ version: string }>('@typescript-eslint/parser/package.json')
      .version,
    specifier,
  )
}

export const FIXTURES_PATH = path.resolve('test/fixtures')

export function testFilePath(relativePath = 'foo.js') {
  return path.resolve(FIXTURES_PATH, relativePath)
}

export function getNonDefaultParsers() {
  return [parsers.TS, parsers.BABEL] as const
}

export const TEST_FILENAME = testFilePath()

/** @warning DO NOT EXPORT THIS. Use {@link createRuleTestCaseFunctions} instead */
function createRuleTestCase<TTestCase extends TSESLintValidTestCase<unknown[]>>(
  t: TTestCase,
): TTestCase {
  return {
    filename: TEST_FILENAME,
    ...t,
  }
}

type GetRuleModuleTypes<TRule> =
  TRule extends TSESLint.RuleModule<infer MessageIds, infer Options>
    ? {
        messageIds: MessageIds
        options: Options
      }
    : never

export type GetRuleModuleMessageIds<TRule> =
  TRule extends TSESLint.RuleModule<infer MessageIds, infer _>
    ? MessageIds
    : never

export type GetRuleModuleOptions<TRule> =
  TRule extends TSESLint.RuleModule<infer _, infer Options> ? Options : never

/**
 * Type helper to build {@link TSESLintRuleTester.run} test parameters from a
 * given {@link TSESLint.RuleModule}
 *
 * @example
 *   const COMMON_TESTS: RunTests<typeof rule> = {
 *     valid: [
 *       {
 *         code: "import Foo from 'Foo';",
 *         options: [],
 *       },
 *     ],
 *     invalid: [
 *       {
 *         code: "import Foo from 'Foo';",
 *         options: ['prefer-top-level'],
 *         errors: [],
 *       },
 *     ],
 *   }
 */
export type RuleRunTests<
  TRule extends TSESLint.RuleModule<string, readonly unknown[]>,
  TRuleType extends GetRuleModuleTypes<TRule> = GetRuleModuleTypes<TRule>,
> = TSESLintRunTests<TRuleType['messageIds'], TRuleType['options']>

/**
 * Create two functions that can be used to create both valid and invalid test
 * case to be provided to {@link TSESLintRuleTester}. This function accepts one
 * type parameter that should extend a {@link TSESLint.RuleModule} to be able to
 * provide the result with typed `MessageIds` and `Options` properties
 *
 * @example
 *   import { createRuleTestCaseFunction } from '../utils'
 *
 *   const ruleTester = new TSESLintRuleTester()
 *
 *   const { tValid, tInvalid } = createRuleTestCaseFunction<typeof rule>()
 *
 *   ruleTester.run(`no-useless-path-segments (${resolver})`, rule, {
 *     valid: [
 *       tValid({
 *         code: '...',
 *       }),
 *     ],
 *     invalid: [
 *       tInvalid({
 *         code: '...',
 *       }),
 *     ],
 *   })
 *
 * @param defaultOptions If you have a specific set of options that need to be
 *   passed to each test case you can supply them directly to this function.
 *
 *   If the `TRule` parameter is omitted default types are used.
 */
export function createRuleTestCaseFunctions<
  TRule extends TSESLint.RuleModule<string, unknown[]>,
  TData extends GetRuleModuleTypes<TRule> = GetRuleModuleTypes<TRule>,
  Valid = TSESLintValidTestCase<TData['options']>,
  Invalid = TSESLintInvalidTestCase<TData['messageIds'], TData['options']>,
>(
  defaultOptions: Pick<
    TSESLintValidTestCase<TData['options']>,
    'filename' | 'languageOptions' | 'settings'
  > = {},
): { tValid: (t: Valid) => Valid; tInvalid: (t: Invalid) => Invalid } {
  return {
    tValid: t => createRuleTestCase({ ...defaultOptions, ...t } as never),
    tInvalid: t => createRuleTestCase({ ...defaultOptions, ...t } as never),
  }
}

export function testContext(settings?: PluginSettings) {
  return {
    cwd: FIXTURES_PATH,
    physicalFilename: TEST_FILENAME,
    settings: settings || {},
  } as RuleContext
}

/**
 * To be added as valid cases just to ensure no nullable fields are going to
 * crash at runtime
 */
export const SYNTAX_VALID_CASES: TSESLintRunTests<string, unknown[]>['valid'] =
  [
    'for (let { foo, bar } of baz) {}',
    'for (let [ foo, bar ] of baz) {}',

    'const { x, y } = bar',
    createRuleTestCase({
      code: 'const { x, y, ...z } = bar',
      languageOptions: { parser: require(parsers.BABEL) },
    }),

    // all the exports
    'let x; export { x }',
    'let x; export { x as y }',

    // not sure about these since they reference a file
    // 'export { x } from "./y.js"'}),
    // 'export * as y from "./y.js"', languageOptions: { parser: require(parsers.BABEL) } }),

    'export const x = null',
    'export var x = null',
    'export let x = null',

    'export default x',
    'export default class x {}',

    // issue #267: parser opt-in extension list
    createRuleTestCase({
      code: 'import json from "./data.json"',
      settings: { 'import-x/extensions': ['.js'] }, // breaking: remove for v2
    }),

    // JSON
    createRuleTestCase({
      code: 'import foo from "./foobar.json";',
      settings: { 'import-x/extensions': ['.js'] }, // breaking: remove for v2
    }),
    createRuleTestCase({
      code: 'import foo from "./foobar";',
      settings: { 'import-x/extensions': ['.js'] }, // breaking: remove for v2
    }),

    // issue #370: deep commonjs import
    createRuleTestCase({
      code: 'import { foo } from "./issue-370-commonjs-namespace/bar"',
      settings: { 'import-x/ignore': ['foo'] },
    }),

    // issue #348: deep commonjs re-export
    createRuleTestCase({
      code: 'export * from "./issue-370-commonjs-namespace/bar"',
      settings: { 'import-x/ignore': ['foo'] },
    }),

    createRuleTestCase({
      code: 'import * as a from "./commonjs-namespace/a"; a.b',
    }),

    // ignore invalid extensions
    createRuleTestCase({
      code: 'import { foo } from "./ignore.invalid.extension"',
    }),
  ]

export const testCompiled = process.env.TEST_COMPILED === '1'

export const srcDir = testCompiled ? 'lib' : 'src'
