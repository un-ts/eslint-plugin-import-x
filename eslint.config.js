// @ts-check

import { cjsRequire } from '@pkgr/core'
import { configs } from 'typescript-eslint'
import js from '@eslint/js'
import eslintPlugin from 'eslint-plugin-eslint-plugin'
import { flatConfigs } from 'eslint-plugin-import-x'
import json from 'eslint-plugin-json'
import * as mdx from 'eslint-plugin-mdx'
import n from 'eslint-plugin-n'
import unicorn from 'eslint-plugin-unicorn'
import { configs as ymlConfigs } from 'eslint-plugin-yml'
import prettier from 'eslint-plugin-prettier/recommended'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import globals from 'globals'
import { defineConfig } from 'eslint/config'

const { version } = cjsRequire('eslint/package.json')

const noEslintrc = +version.split('.', 1)[0] > 8

export default defineConfig(
  {
    ignores: [
      '.yarn',
      'lib',
      'coverage',
      'test/fixtures',
      'CHANGELOG.md',
      '!.*.js',
    ],
  },
  js.configs.recommended,
  configs.recommended,
  flatConfigs.recommended,
  flatConfigs.typescript,
  // @ts-expect-error -- bad typings
  json.configs.recommended,
  mdx.configs.flat,
  mdx.configs.flatCodeBlocks,
  n.configs['flat/recommended'],
  ...ymlConfigs['flat/standard'],
  ...ymlConfigs['flat/prettier'],
  prettier,
  {
    files: ['**/*.{js,jsx,cjs,mjs,ts,tsx,cts,mts}'],
    languageOptions: {
      ...unicorn.configs.unopinionated.languageOptions,
      parserOptions: {
        sourceType: 'module',
        ecmaVersion: 2020,
      },
    },
    plugins: {
      ...unicorn.configs.unopinionated.plugins,
      'eslint-plugin': eslintPlugin,
    },
    settings: {
      'import-x/resolver-next': [
        createTypeScriptImportResolver({
          project: 'tsconfig.base.json',
        }),
      ],
    },
    rules: {
      ...unicorn.configs.unopinionated.rules,
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-require-imports': 'off',

      'no-constant-condition': noEslintrc ? 'error' : 'off',

      'eslint-plugin/consistent-output': ['error', 'always'],
      'eslint-plugin/meta-property-ordering': 'error',
      'eslint-plugin/no-deprecated-context-methods': 'error',
      'eslint-plugin/no-deprecated-report-api': 'off',
      'eslint-plugin/prefer-replace-text': 'error',
      'eslint-plugin/report-message-format': 'error',
      'eslint-plugin/require-meta-docs-description': [
        'error',
        { pattern: String.raw`^(Enforce|Ensure|Prefer|Forbid).+\.$` },
      ],
      'eslint-plugin/require-meta-schema': 'error',
      'eslint-plugin/require-meta-type': 'error',
      'n/no-extraneous-require': 'off',
      'n/no-missing-import': 'off',
      'n/no-missing-require': 'off',
      'n/no-unsupported-features/es-syntax': 'off',
      'unicorn/filename-case': [
        'error',
        {
          case: 'kebabCase',
          ignore: [String.raw`^(CONTRIBUTING|README)\.md$`],
        },
      ],
      'unicorn/no-array-reverse': 'off',
      'unicorn/no-array-sort': 'off',
      'unicorn/no-error-property-assignment': 'off',
      'unicorn/prefer-at': 'off',
      'unicorn/prefer-early-return': 'off',
      'unicorn/prefer-export-from': ['error', { checkUsedVariables: false }],
      'unicorn/prefer-iterator-helpers': 'off',
      'unicorn/prefer-module': 'off',
      'unicorn/prefer-string-raw': 'off',
      'unicorn/prefer-ternary': 'off',
      'unicorn/require-array-sort-compare': 'off',
      // dog fooding
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: ['test/**'],
          optionalDependencies: false,
          peerDependencies: true,
          bundledDependencies: false,
        },
      ],
      'import-x/unambiguous': 'off',
    },
  },
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/array-type': [
        2,
        {
          default: 'array-simple',
        },
      ],
      '@typescript-eslint/consistent-type-definitions': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          fixStyle: 'inline-type-imports',
        },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      'import-x/consistent-type-specifier-style': 'error',
      'import-x/order': [
        'error',
        {
          alphabetize: {
            order: 'asc',
          },
          'newlines-between': 'always',
        },
      ],
    },
  },
  {
    files: [
      'test/**/*',
      '.*.js',
      '**/*.d.ts',
      '**/.eslintrc.js',
      'test.local.*',
      'eslint.config.js',
      'jest.config.ts',
    ],
    rules: {
      'import-x/no-extraneous-dependencies': 'off',
      'n/no-extraneous-import': 'off',
    },
  },
  {
    files: ['**/*.{cjs,cts}'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['global.d.ts'],
    rules: {
      'import-x/no-extraneous-dependencies': 'off',
    },
  },
  {
    files: ['README.md'],
    rules: {
      // https://github.com/bmish/eslint-doc-generator/issues/655
      'no-irregular-whitespace': 'off',
    },
  },
)
