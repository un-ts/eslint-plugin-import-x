import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'

import { createRuleTestCaseFunctions, testFilePath } from '../utils.js'

import { createNodeResolver } from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/extensions'

const ruleTester = new TSESLintRuleTester()
const ruleTesterWithTypeScriptImports = new TSESLintRuleTester({
  settings: {
    'import/resolver': {
      typescript: {
        alwaysTryTypes: true,
      },
    },
  },
})

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()
const conflictResolverSettings = {
  'import-x/resolver-next': [
    {
      name: 'conflict-resolver',
      interfaceVersion: 3 as const,
      resolve(modulePath: string) {
        if (modulePath === './extensions-inference/conflict') {
          return {
            found: true,
            path: testFilePath('extensions-inference/conflict.ts'),
          }
        }
        if (modulePath === './extensions-inference/conflict.js') {
          return {
            found: true,
            path: testFilePath('extensions-inference/conflict.js'),
          }
        }
        return { found: false }
      },
    },
  ],
}

const dtsRuntimeSiblingResolverSettings = {
  'import-x/resolver-next': [
    {
      name: 'dts-runtime-sibling',
      interfaceVersion: 3 as const,
      resolve(modulePath: string) {
        if (
          modulePath === './dist-import/index' ||
          modulePath === './dist-import/index.js'
        ) {
          return {
            found: true,
            path: testFilePath('dist-import/index.d.ts'),
          }
        }
        return { found: false }
      },
    },
  ],
}

ruleTester.run('extensions', rule, {
  valid: [
    tValid({ code: 'import a from "@/a"' }),
    tValid({ code: 'import a from "a"' }),
    tValid({ code: 'import dot from "./file.with.dot"' }),

    // URLs
    ...[
      'https://esm.sh/react@18.2.0',
      'https://esm.sh/react-dom@18.2.0/client?bundle',
      'https://unpkg.com/three@0.160.0/build/three.module.js',
      'data:text/javascript,export default 1.5',
      'file:/tmp/mod.mjs',
    ].flatMap(url => [
      tValid({ code: `import foo from "${url}"`, options: ['always'] }),
      tValid({ code: `import foo from "${url}"`, options: ['never'] }),
    ]),
    tValid({
      code: 'import a from "a/index.js"',
      options: ['always'],
    }),
    tValid({
      code: 'import dot from "./file.with.dot.js"',
      options: ['always'],
    }),
    tValid({
      code: [
        'import a from "a"',
        'import packageConfig from "./package.json"',
      ].join('\n'),
      options: [{ json: 'always', js: 'never' }],
    }),
    tValid({
      code: [
        'import lib from "./bar"',
        'import component from "./bar.jsx"',
        'import data from "./bar.json"',
      ].join('\n'),
      options: ['never'],
      settings: {
        'import-x/resolve': { extensions: ['.js', '.jsx', '.json'] },
      },
    }),

    tValid({
      code: [
        'import bar from "./bar"',
        'import barjson from "./bar.json"',
        'import barhbs from "./bar.hbs"',
      ].join('\n'),
      options: ['always', { js: 'never', jsx: 'never' }],
      settings: {
        'import-x/resolve': { extensions: ['.js', '.jsx', '.json', '.hbs'] },
      },
    }),

    tValid({
      code: ['import bar from "./bar.js"', 'import pack from "./package"'].join(
        '\n',
      ),
      options: ['never', { js: 'always', json: 'never' }],
      settings: { 'import-x/resolve': { extensions: ['.js', '.json'] } },
    }),

    // unresolved (#271/#295)
    tValid({ code: 'import path from "path"' }),
    tValid({ code: 'import path from "path"', options: ['never'] }),
    tValid({ code: 'import path from "path"', options: ['always'] }),
    tValid({ code: 'import thing from "./fake-file.js"', options: ['always'] }),
    tValid({ code: 'import thing from "non-package"', options: ['never'] }),

    // Node.js subpath imports (#437)
    tValid({
      code: 'import { helper } from "#utils/helper.js"',
      options: ['always'],
    }),
    tValid({
      code: 'import { helper } from "#utils/helper"',
      options: ['never'],
    }),
    // single-segment subpath imports (e.g. `#dep`) are skipped by the
    // existing external-root-module classification; deferred (see #437)
    tValid({ code: 'import dep from "#dep"', options: ['always'] }),

    tValid({
      code: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component.jsx'
        import express from 'express'
      `,
      options: ['ignorePackages'],
    }),

    tValid({
      code: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component.jsx'
        import express from 'express'
      `,
      options: ['always', { ignorePackages: true }],
    }),

    tValid({
      code: `
        import foo from './foo'
        import bar from './bar'
        import Component from './Component'
        import express from 'express'
      `,
      options: ['never', { ignorePackages: true }],
    }),

    // a package importing its own subpath export resolves through its
    // `exports` map without a `node_modules` hop; `checkSelfReference`
    // treats it as a package
    tValid({
      code: 'import { a } from "package-self-reference/sub"',
      options: [
        'ignorePackages',
        { pattern: { js: 'always' }, checkSelfReference: true },
      ],
      filename: testFilePath('./package-self-reference/src/main.js'),
    }),

    tValid({
      code: 'import { a } from "package-self-reference/sub"',
      options: ['always', { ignorePackages: true, checkSelfReference: true }],
      filename: testFilePath('./package-self-reference/src/main.js'),
    }),

    tValid({
      code: 'import exceljs from "exceljs"',
      options: ['always', { js: 'never', jsx: 'never' }],
      filename: testFilePath('./internal-modules/plugins/plugin.js'),
      settings: {
        'import-x/resolver': {
          node: { extensions: ['.js', '.jsx', '.json'] },
          webpack: { config: 'webpack.empty.config.js' },
        },
      },
    }),

    // export (#964)
    tValid({
      code: ['export { foo } from "./foo.js"', 'let bar; export { bar }'].join(
        '\n',
      ),
      options: ['always'],
    }),
    tValid({
      code: ['export { foo } from "./foo"', 'let bar; export { bar }'].join(
        '\n',
      ),
      options: ['never'],
    }),

    // Root packages should be ignored and they are names not files
    tValid({
      code: [
        'import lib from "pkg.js"',
        'import lib2 from "pgk/package"',
        'import lib3 from "@name/pkg.js"',
      ].join('\n'),
      options: ['never'],
    }),

    // Query strings.
    tValid({
      code: 'import bare from "./foo?a=True.ext"',
      options: ['never'],
    }),
    tValid({
      code: 'import bare from "./foo.js?a=True"',
      options: ['always'],
    }),

    tValid({
      code: [
        'import lib from "pkg"',
        'import lib2 from "pgk/package.js"',
        'import lib3 from "@name/pkg"',
      ].join('\n'),
      options: ['always'],
    }),

    tValid({
      code: "import foo from './foo';",
      options: [{ fix: true }],
    }),

    tValid({
      code: "import foo from './foo.js';",
      options: [{ fix: true, pattern: { js: 'always' } }],
    }),
  ],

  invalid: [
    ...[false, true].flatMap(fix =>
      [
        ['./test-module', './test-module/index.js'],
        ['@/renamed', '@/renamed/index.js'],
        ['./test-module/index', './test-module/index.js'],
        ['./test-module/index?query', './test-module/index.js?query'],
        ['./directory-index/index', './directory-index/index/index.js'],
      ].map(([importPath, fixedImportPath]) => {
        const output = `import foo from "${fixedImportPath}";`
        return tInvalid({
          name: `fixes resolved imports: ${importPath} (fix: ${fix})`,
          code: `import foo from "${importPath}";`,
          options: ['always', { fix }],
          settings: {
            'import-x/resolver-next': createNodeResolver({
              alias: { '@/renamed': [testFilePath('./test-module')] },
            }),
          },
          errors: [
            {
              messageId: 'missingKnown',
              data: { extension: 'js', importPath },
              suggestions: fix
                ? undefined
                : [
                    {
                      messageId: 'addMissing',
                      data: { extension: 'js', importPath, fixedImportPath },
                      output,
                    },
                  ],
            },
          ],
          output: fix ? output : null,
        })
      }),
    ),
    // `always` requires an extension on each subpath, but the exports map
    // points the rewritten paths at different files, so report without a fix
    ...[false, true].map(fix =>
      tInvalid({
        name: `reports exports subpaths that cannot be fixed (fix: ${fix})`,
        code: [
          'import sub from "exports-map/sub";',
          'import conflict from "exports-map/conflict";',
        ].join('\n'),
        options: ['always', { fix }],
        errors: [
          {
            messageId: 'missingKnown',
            data: { extension: 'js', importPath: 'exports-map/sub' },
          },
          {
            messageId: 'missingKnown',
            data: { extension: 'ts', importPath: 'exports-map/conflict' },
          },
        ],
        output: null,
      }),
    ),
    tInvalid({
      name: 'self-reference subpath imports are not packages unless checkSelfReference is set',
      code: 'import { a } from "package-self-reference/sub"',
      options: ['always', { ignorePackages: true }],
      filename: testFilePath('./package-self-reference/src/main.js'),
      errors: [
        {
          messageId: 'missingKnown',
          data: { extension: 'js', importPath: 'package-self-reference/sub' },
          line: 1,
          column: 19,
        },
      ],
    }),
    tInvalid({
      name: 'extensions should provide suggestions by default',
      code: 'import a from "./foo.js"',
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 15,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js',
                fixedImportPath: './foo',
              },
              output: 'import a from "./foo"',
            },
          ],
        },
      ],
    }),
    tInvalid({
      name: 'extensions should autofix when fix is set to true',
      code: 'import a from "./foo.js"',
      options: ['never', { fix: true }],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 15,
        },
      ],
      output: 'import a from "./foo"',
    }),
    tInvalid({
      name: 'extensions should autofix when fix is set to true and a pattern object is provided',
      code: 'import a from "./foo.js"',
      options: ['never', { fix: true, pattern: {} }],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 15,
        },
      ],
      output: 'import a from "./foo"',
    }),
    tInvalid({
      name: 'extensions should not autofix when fix is set to false',
      code: 'import a from "./foo.js"',
      options: ['never', { fix: false }],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 15,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js',
                fixedImportPath: './foo',
              },
              output: 'import a from "./foo"',
            },
          ],
        },
      ],
      output: null,
    }),
    tInvalid({
      code: 'import a from "a/index.js"',
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: 'a/index.js' },
          line: 1,
          column: 15,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: 'a/index.js',
                fixedImportPath: 'a',
              },
              output: 'import a from "a"',
            },
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: 'a/index.js',
                fixedImportPath: 'a/index',
              },
              output: 'import a from "a/index"',
            },
          ],
        },
      ],
    }),
    ...[false, true].map(fix =>
      tInvalid({
        name: `keeps the index path when shortening it resolves elsewhere (fix: ${fix})`,
        code: 'import a from "./index-conflict/dir/index.js"',
        options: ['never', { fix }],
        errors: [
          {
            messageId: 'unexpected',
            data: {
              extension: 'js',
              importPath: './index-conflict/dir/index.js',
            },
            suggestions: fix
              ? undefined
              : [
                  {
                    messageId: 'removeUnexpected',
                    data: {
                      extension: 'js',
                      importPath: './index-conflict/dir/index.js',
                      fixedImportPath: './index-conflict/dir/index',
                    },
                    output: 'import a from "./index-conflict/dir/index"',
                  },
                ],
          },
        ],
        output: fix ? 'import a from "./index-conflict/dir/index"' : null,
      }),
    ),
    tInvalid({
      code: 'import dot from "./file.with.dot"',
      options: ['always'],
      errors: [
        {
          messageId: 'missingKnown',
          data: { extension: 'js', importPath: './file.with.dot' },
          line: 1,
          column: 17,
          suggestions: [
            {
              messageId: 'addMissing',
              data: {
                extension: 'js',
                importPath: './file.with.dot',
                fixedImportPath: './file.with.dot.js',
              },
              output: 'import dot from "./file.with.dot.js"',
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: [
        'import a from "a/index.js"',
        'import packageConfig from "./package"',
      ].join('\n'),
      options: [{ json: 'always', js: 'never' }],
      settings: { 'import-x/resolve': { extensions: ['.js', '.json'] } },
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: 'a/index.js' },
          line: 1,
          column: 15,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: 'a/index.js',
                fixedImportPath: 'a',
              },
              output: [
                'import a from "a"',
                'import packageConfig from "./package"',
              ].join('\n'),
            },
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: 'a/index.js',
                fixedImportPath: 'a/index',
              },
              output: [
                'import a from "a/index"',
                'import packageConfig from "./package"',
              ].join('\n'),
            },
          ],
        },
        {
          messageId: 'missingKnown',
          data: { extension: 'json', importPath: './package' },
          line: 2,
          column: 27,
          suggestions: [
            {
              messageId: 'addMissing',
              data: {
                extension: 'json',
                importPath: './package',
                fixedImportPath: './package.json',
              },
              output: [
                'import a from "a/index.js"',
                'import packageConfig from "./package.json"',
              ].join('\n'),
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: [
        'import lib from "./bar.js"',
        'import component from "./bar.jsx"',
        'import data from "./bar.json"',
      ].join('\n'),
      options: ['never'],
      settings: {
        'import-x/resolve': { extensions: ['.js', '.jsx', '.json'] },
      },
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './bar.js' },
          line: 1,
          column: 17,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './bar.js',
                fixedImportPath: './bar',
              },
              output: [
                'import lib from "./bar"',
                'import component from "./bar.jsx"',
                'import data from "./bar.json"',
              ].join('\n'),
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: [
        'import lib from "./bar.js"',
        'import component from "./bar.jsx"',
        'import data from "./bar.json"',
      ].join('\n'),
      options: [{ json: 'always', js: 'never', jsx: 'never' }],
      settings: {
        'import-x/resolve': { extensions: ['.js', '.jsx', '.json'] },
      },
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './bar.js' },
          line: 1,
          column: 17,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './bar.js',
                fixedImportPath: './bar',
              },
              output: [
                'import lib from "./bar"',
                'import component from "./bar.jsx"',
                'import data from "./bar.json"',
              ].join('\n'),
            },
          ],
        },
      ],
    }),
    // extension resolve order (#583/#965)
    tInvalid({
      code: [
        'import component from "./bar.jsx"',
        'import data from "./bar.json"',
      ].join('\n'),
      options: [{ json: 'always', js: 'never', jsx: 'never' }],
      settings: {
        'import-x/resolve': { extensions: ['.jsx', '.json', '.js'] },
      },
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'jsx', importPath: './bar.jsx' },
          line: 1,
          column: 23,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'jsx',
                importPath: './bar.jsx',
                fixedImportPath: './bar',
              },
              output: [
                'import component from "./bar"',
                'import data from "./bar.json"',
              ].join('\n'),
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: 'import "./bar.coffee"',
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'coffee', importPath: './bar.coffee' },
          line: 1,
          column: 8,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'coffee',
                importPath: './bar.coffee',
                fixedImportPath: './bar',
              },
              output: 'import "./bar"',
            },
          ],
        },
      ],
      options: ['never', { js: 'always', jsx: 'always' }],
      settings: { 'import-x/resolve': { extensions: ['.coffee', '.js'] } },
    }),

    tInvalid({
      code: [
        'import barjs from "./bar.js"',
        'import barjson from "./bar.json"',
        'import barnone from "./bar"',
      ].join('\n'),
      options: ['always', { json: 'always', js: 'never', jsx: 'never' }],
      settings: {
        'import-x/resolve': { extensions: ['.js', '.jsx', '.json'] },
      },
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './bar.js' },
          line: 1,
          column: 19,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './bar.js',
                fixedImportPath: './bar',
              },
              output: [
                'import barjs from "./bar"',
                'import barjson from "./bar.json"',
                'import barnone from "./bar"',
              ].join('\n'),
            },
          ],
        },
      ],
    }),

    tInvalid({
      code: ['import barjs from "."', 'import barjs2 from ".."'].join('\n'),
      options: ['always'],
      errors: [
        {
          messageId: 'missingKnown',
          data: { extension: 'js', importPath: '.' },
          line: 1,
          column: 19,
          suggestions: [
            {
              messageId: 'addMissing',
              data: {
                extension: 'js',
                importPath: '.',
                fixedImportPath: './index.js',
              },
              output: [
                'import barjs from "./index.js"',
                'import barjs2 from ".."',
              ].join('\n'),
            },
          ],
        },
        {
          messageId: 'missingKnown',
          data: { extension: 'js', importPath: '..' },
          line: 2,
          column: 20,
          suggestions: [
            {
              messageId: 'addMissing',
              data: {
                extension: 'js',
                importPath: '..',
                fixedImportPath: '../index.js',
              },
              output: [
                'import barjs from "."',
                'import barjs2 from "../index.js"',
              ].join('\n'),
            },
          ],
        },
      ],
    }),

    tInvalid({
      code: [
        'import barjs from "./bar.js"',
        'import barjson from "./bar.json"',
        'import barnone from "./bar"',
      ].join('\n'),
      options: ['never', { json: 'always', js: 'never', jsx: 'never' }],
      settings: {
        'import-x/resolve': { extensions: ['.js', '.jsx', '.json'] },
      },
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './bar.js' },
          line: 1,
          column: 19,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './bar.js',
                fixedImportPath: './bar',
              },
              output: [
                'import barjs from "./bar"',
                'import barjson from "./bar.json"',
                'import barnone from "./bar"',
              ].join('\n'),
            },
          ],
        },
      ],
    }),

    // unresolved (#271/#295)
    tInvalid({
      code: 'import thing from "./fake-file.js"',
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './fake-file.js' },
          line: 1,
          column: 19,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './fake-file.js',
                fixedImportPath: './fake-file',
              },
              output: 'import thing from "./fake-file"',
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: 'import thing from "non-package/test"',
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: 'non-package/test' },
          line: 1,
          column: 19,
        },
      ],
    }),

    tInvalid({
      code: 'import thing from "@name/pkg/test"',
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: '@name/pkg/test' },
          line: 1,
          column: 19,
        },
      ],
    }),

    // Node.js subpath imports (#437)
    tInvalid({
      code: 'import { helper } from "#utils/helper"',
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: '#utils/helper' },
          line: 1,
          column: 24,
        },
      ],
    }),

    tInvalid({
      code: 'import thing from "@name/pkg/test.js"',
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: '@name/pkg/test.js' },
          line: 1,
          column: 19,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: '@name/pkg/test.js',
                fixedImportPath: '@name/pkg/test',
              },
              output: 'import thing from "@name/pkg/test"',
            },
          ],
        },
      ],
    }),

    tInvalid({
      code: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component'
        import baz from 'foo/baz'
        import baw from '@scoped/baw/import'
        import chart from '@/configs/chart'
        import express from 'express'
      `,
      options: ['always', { ignorePackages: true }],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: './Component' },
          line: 4,
          column: 31,
        },
        {
          messageId: 'missing',
          data: { importPath: '@/configs/chart' },
          line: 7,
          column: 27,
        },
      ],
    }),

    tInvalid({
      code: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component'
        import baz from 'foo/baz'
        import baw from '@scoped/baw/import'
        import chart from '@/configs/chart'
        import express from 'express'
      `,
      options: ['ignorePackages'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: './Component' },
          line: 4,
          column: 31,
        },
        {
          messageId: 'missing',
          data: { importPath: '@/configs/chart' },
          line: 7,
          column: 27,
        },
      ],
    }),

    tInvalid({
      code: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component.jsx'
        import express from 'express'
      `,
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 2,
          column: 25,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js',
                fixedImportPath: './foo',
              },
              output: `
        import foo from './foo'
        import bar from './bar.json'
        import Component from './Component.jsx'
        import express from 'express'
      `,
            },
          ],
        },
        {
          messageId: 'unexpected',
          data: { extension: 'jsx', importPath: './Component.jsx' },
          line: 4,
          column: 31,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'jsx',
                importPath: './Component.jsx',
                fixedImportPath: './Component',
              },
              output: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component'
        import express from 'express'
      `,
            },
          ],
        },
      ],
      options: ['never', { ignorePackages: true }],
    }),

    tInvalid({
      code: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component.jsx'
      `,
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'jsx', importPath: './Component.jsx' },
          line: 4,
          column: 31,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'jsx',
                importPath: './Component.jsx',
                fixedImportPath: './Component',
              },
              output: `
        import foo from './foo.js'
        import bar from './bar.json'
        import Component from './Component'
      `,
            },
          ],
        },
      ],
      options: ['always', { pattern: { jsx: 'never' } }],
    }),

    // export (#964)
    tInvalid({
      code: ['export { foo } from "./foo"', 'let bar; export { bar }'].join(
        '\n',
      ),
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: './foo' },
          line: 1,
          column: 21,
        },
      ],
    }),
    tInvalid({
      code: ['export { foo } from "./foo.js"', 'let bar; export { bar }'].join(
        '\n',
      ),
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 21,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js',
                fixedImportPath: './foo',
              },
              output: [
                'export { foo } from "./foo"',
                'let bar; export { bar }',
              ].join('\n'),
            },
          ],
        },
      ],
    }),

    // Query strings.
    tInvalid({
      code: 'import withExtension from "./foo.js?a=True"',
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js?a=True' },
          line: 1,
          column: 27,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js?a=True',
                fixedImportPath: './foo?a=True',
              },
              output: 'import withExtension from "./foo?a=True"',
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: 'import withoutExtension from "./foo?a=True.ext"',
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: './foo?a=True.ext' },
          line: 1,
          column: 30,
        },
      ],
    }),

    // require (#1230)
    tInvalid({
      code: ['const { foo } = require("./foo")', 'export { foo }'].join('\n'),
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: './foo' },
          line: 1,
          column: 25,
        },
      ],
    }),
    tInvalid({
      code: ['const { foo } = require("./foo.js")', 'export { foo }'].join(
        '\n',
      ),
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 25,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js',
                fixedImportPath: './foo',
              },
              output: [
                'const { foo } = require("./foo")',
                'export { foo }',
              ].join('\n'),
            },
          ],
        },
      ],
    }),

    // export { } from
    tInvalid({
      code: 'export { foo } from "./foo"',
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: './foo' },
          line: 1,
          column: 21,
        },
      ],
    }),
    tInvalid({
      code: `
        import foo from "@/ImNotAScopedModule";
        import chart from '@/configs/chart';
      `,
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: '@/ImNotAScopedModule' },
          line: 2,
        },
        {
          messageId: 'missing',
          data: { importPath: '@/configs/chart' },
          line: 3,
        },
      ],
    }),
    tInvalid({
      code: 'export { foo } from "./foo.js"',
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 21,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js',
                fixedImportPath: './foo',
              },
              output: 'export { foo } from "./foo"',
            },
          ],
        },
      ],
    }),

    // export * from
    tInvalid({
      code: 'export * from "./foo"',
      options: ['always'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: './foo' },
          line: 1,
          column: 15,
        },
      ],
    }),
    tInvalid({
      code: 'export * from "./foo.js"',
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: './foo.js' },
          line: 1,
          column: 15,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: './foo.js',
                fixedImportPath: './foo',
              },
              output: 'export * from "./foo"',
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: 'import foo from "@/ImNotAScopedModule.js"',
      options: ['never'],
      errors: [
        {
          messageId: 'unexpected',
          data: { extension: 'js', importPath: '@/ImNotAScopedModule.js' },
          line: 1,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: '@/ImNotAScopedModule.js',
                fixedImportPath: '@/ImNotAScopedModule',
              },
              output: 'import foo from "@/ImNotAScopedModule"',
            },
          ],
        },
      ],
    }),
    tInvalid({
      code: `
        import _ from 'lodash';
        import m from '@test-scope/some-module/index.js';

        import bar from './bar';
      `,
      options: ['never'],
      settings: {
        'import-x/resolver': 'webpack',
        'import-x/external-module-folders': [
          'node_modules',
          'symlinked-module',
        ],
      },
      errors: [
        {
          messageId: 'unexpected',
          data: {
            extension: 'js',
            importPath: '@test-scope/some-module/index.js',
          },
          line: 3,
          suggestions: [
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: '@test-scope/some-module/index.js',
                fixedImportPath: '@test-scope/some-module',
              },
              output: `
        import _ from 'lodash';
        import m from '@test-scope/some-module';

        import bar from './bar';
      `,
            },
            {
              messageId: 'removeUnexpected',
              data: {
                extension: 'js',
                importPath: '@test-scope/some-module/index.js',
                fixedImportPath: '@test-scope/some-module/index',
              },
              output: `
        import _ from 'lodash';
        import m from '@test-scope/some-module/index';

        import bar from './bar';
      `,
            },
          ],
        },
      ],
    }),

    // TODO: properly ignore packages resolved via relative imports
    tInvalid({
      code: ['import * as test from "."'].join('\n'),
      filename: testFilePath('./internal-modules/test.js'),
      options: ['ignorePackages'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: '.' },
          line: 1,
        },
      ],
    }),
    // TODO: properly ignore packages resolved via relative imports
    tInvalid({
      code: ['import * as test from ".."'].join('\n'),
      filename: testFilePath('./internal-modules/plugins/plugin.js'),
      options: ['ignorePackages'],
      errors: [
        {
          messageId: 'missing',
          data: { importPath: '..' },
          line: 1,
        },
      ],
    }),
  ],
})

ruleTester.run('extensions - pathGroupOverrides', rule, {
  valid: [
    tValid({
      name: 'ignores matching imports with object-only options',
      code: 'import bar from "./bar.js";',
      options: [
        {
          pathGroupOverrides: [{ pattern: './*', action: 'ignore' }],
        },
      ],
    }),
    tValid({
      name: 'ignores matching imports without a pattern property',
      code: 'import bar from "./bar";',
      options: [
        'always',
        {
          pathGroupOverrides: [{ pattern: './*', action: 'ignore' }],
        },
      ],
    }),
    tValid({
      name: 'preserves overrides alongside a nested extension pattern',
      code: 'import foo from "./foo.js"; import bar from "./bar";',
      options: [
        'always',
        {
          pattern: { js: 'never' },
          pathGroupOverrides: [{ pattern: './foo.js', action: 'ignore' }],
        },
      ],
    }),
    tValid({
      name: 'preserves legacy extension maps with an option-like extension name',
      code: 'import bar from "./bar";',
      options: ['always', { js: 'never', pathGroupOverrides: 'always' }],
    }),
    tValid({
      name: 'uses the first matching ignore override',
      code: 'import bar from "./bar";',
      options: [
        'always',
        {
          pathGroupOverrides: [
            { pattern: './*', action: 'ignore' },
            { pattern: './bar', action: 'enforce' },
          ],
        },
      ],
    }),
    tValid({
      name: 'treats hash-prefixed override patterns literally by default',
      code: 'import { helper } from "#utils/helper";',
      options: [
        'always',
        {
          pathGroupOverrides: [{ pattern: '#utils/*', action: 'ignore' }],
        },
      ],
    }),
  ],
  invalid: [
    tInvalid({
      name: 'uses the first matching enforce override for a built-in module',
      code: 'import path from "path";',
      options: [
        'always',
        {
          pathGroupOverrides: [
            { pattern: 'path', action: 'enforce' },
            { pattern: '*', action: 'ignore' },
          ],
        },
      ],
      errors: [{ messageId: 'missing', data: { importPath: 'path' } }],
      output: null,
    }),
    tInvalid({
      name: 'preserves explicit minimatch options instead of the default options',
      code: 'import { helper } from "#utils/helper";',
      options: [
        'always',
        {
          pathGroupOverrides: [
            {
              pattern: '#utils/*',
              patternOptions: {},
              action: 'ignore',
            },
          ],
        },
      ],
      errors: [{ messageId: 'missing', data: { importPath: '#utils/helper' } }],
      output: null,
    }),
    ...[false, true].map(fix =>
      tInvalid({
        name: `preserves ${fix ? 'autofixes' : 'suggestions'} for unmatched imports`,
        code: 'import foo from "./foo"; import bar from "./bar";',
        options: [
          'always',
          {
            fix,
            pathGroupOverrides: [{ pattern: './foo', action: 'ignore' }],
          },
        ],
        errors: [
          {
            messageId: 'missingKnown',
            data: { extension: 'js', importPath: './bar' },
            suggestions: fix
              ? undefined
              : [
                  {
                    messageId: 'addMissing',
                    data: {
                      extension: 'js',
                      importPath: './bar',
                      fixedImportPath: './bar.js',
                    },
                    output:
                      'import foo from "./foo"; import bar from "./bar.js";',
                  },
                ],
          },
        ],
        output: fix
          ? 'import foo from "./foo"; import bar from "./bar.js";'
          : null,
      }),
    ),
  ],
})

describe('TypeScript', () => {
  ruleTester.run(`typescript - extensions ignore type-only`, rule, {
    valid: [
      tValid({
        code: 'import type T from "./typescript-declare";',
        options: [
          'always',
          { ts: 'never', tsx: 'never', js: 'never', jsx: 'never' },
        ],
      }),
      tValid({
        code: 'export type { MyType } from "./typescript-declare";',
        options: [
          'always',
          { ts: 'never', tsx: 'never', js: 'never', jsx: 'never' },
        ],
      }),
    ],
    invalid: [
      tInvalid({
        code: 'import T from "./typescript-declare";',
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './typescript-declare' },
          },
        ],
        options: [
          'always',
          { ts: 'never', tsx: 'never', js: 'never', jsx: 'never' },
        ],
      }),
      tInvalid({
        code: 'export { MyType } from "./typescript-declare";',
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './typescript-declare' },
          },
        ],
        options: [
          'always',
          { ts: 'never', tsx: 'never', js: 'never', jsx: 'never' },
        ],
      }),
      tInvalid({
        code: 'import type T from "./typescript-declare";',
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './typescript-declare' },
          },
        ],
        options: [
          'always',
          {
            pattern: {
              ts: 'never',
              tsx: 'never',
              js: 'never',
              jsx: 'never',
            },
            checkTypeImports: true,
          },
        ],
      }),
      tInvalid({
        code: 'export type { MyType } from "./typescript-declare";',
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './typescript-declare' },
          },
        ],
        options: [
          'always',
          {
            pattern: {
              ts: 'never',
              tsx: 'never',
              js: 'never',
              jsx: 'never',
            },
            checkTypeImports: true,
          },
        ],
      }),
    ],
  })

  ruleTesterWithTypeScriptImports.run('extensions', rule, {
    valid: [
      tValid({
        code: 'import type { MyType } from "./typescript-declare.ts";',
        options: ['always', { checkTypeImports: true }],
      }),
      tValid({
        code: 'export type { MyType } from "./typescript-declare.ts";',
        options: ['always', { checkTypeImports: true }],
      }),

      // .js import that resolves to .d.ts should not demand .ts extension
      tValid({
        code: 'import { foo } from "./dist-import/index.js";',
        options: ['always'],
      }),

      // a `.js` specifier that the resolver maps to a `.ts` file is an extension
      // alias, so the specifier's own extension is authoritative
      ...(['always', 'ignorePackages'] as const).flatMap(modifier => [
        tValid({
          code: 'import foo from "./typescript-default.js";',
          filename: testFilePath('./foo.ts'),
          settings: {
            'import-x/resolver': { typescript: { extensions: ['.js'] } },
          },
          options: [modifier],
        }),
        tValid({
          code: 'import foo from "./typescript-default.js";',
          filename: testFilePath('./foo.ts'),
          settings: {
            'import-x/resolver': { typescript: { extensions: ['.js'] } },
          },
          options: [modifier, { checkTypeImports: true, fix: true }],
        }),
      ]),

      // an extensionless import that resolves to a `ts` file marked `never` is
      // valid, even though a `.js` alias of it also resolves
      tValid({
        code: 'import foo from "./typescript-default";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['ignorePackages', { js: 'always', ts: 'never' }],
      }),

      // same, when `never` for `ts` comes from the default
      tValid({
        code: 'import foo from "./typescript-default";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['never', { js: 'always' }],
      }),

      // type-only imports and exports keep the `.js` specifier (NodeNext style)
      // when checkTypeImports is off
      tValid({
        code: 'import type { T } from "./typescript-default.js";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['never'],
      }),
      tValid({
        code: 'export type { T } from "./typescript-default.js";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['never'],
      }),
      // inline type-only specifiers are type-only too
      tValid({
        code: 'import { type T } from "./typescript-default.js";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['never'],
      }),
      tValid({
        code: 'export { type T } from "./typescript-default.js";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['never'],
      }),

      // an extensionless package subpath that resolves to a `.d.ts` declaration
      // (via the TypeScript resolver's types-first conditions) has no runtime
      // extension to enforce (e.g. `vitest/config`) — #468 regression
      tValid({
        code: 'import { defineConfig } from "dts-subpath-package/config";',
        options: ['always'],
        settings: {
          'import-x/resolver': { typescript: { alwaysTryTypes: true } },
        },
      }),
      tValid({
        code: 'import { defineConfig } from "dts-subpath-package/config";',
        options: ['always', { ts: 'never' }],
        settings: {
          'import-x/resolver': { typescript: { alwaysTryTypes: true } },
        },
      }),

      // an extensionless import of a declaration file with no runtime file
      // next to it: the TypeScript resolver also maps a `.jsx` specifier to
      // the `.d.ts`, but that does not make `jsx` its extension (#636)
      tValid({
        code: 'import { Foo } from "./extensions-inference/types";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: [{ js: 'never', jsx: 'always', json: 'always' }],
      }),
      tValid({
        code: 'import { Foo } from "./extensions-inference/mts/types";',
        filename: testFilePath('./foo.ts'),
        settings: {
          'import-x/resolver': { typescript: { extensions: ['.d.mts'] } },
        },
        options: [{ mjs: 'always' }],
      }),

      // #658: an extensionless import of a declaration file with no runtime
      // file next to it has no extension to enforce, even when the default
      // modifier would require one
      tValid({
        code: 'import { Foo } from "./extensions-inference/types";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['ignorePackages', { ts: 'never', tsx: 'never' }],
      }),
      // #756: `index.js` is the runtime file of `index.d.ts`, and the config
      // forbids its extension
      tValid({
        code: 'import { foo } from "./dist-import/index";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['ignorePackages', { js: 'never', ts: 'never' }],
      }),
      tValid({
        code: 'import { foo } from "./dist-import/index";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['ignorePackages', { js: 'ignorePackages', ts: 'never' }],
      }),
      // #658: a resolved target with no extension has no extension to add
      tValid({
        code: 'import tool from "./extensions-inference/tool";',
        filename: testFilePath('./foo.ts'),
        settings: {
          'import-x/resolver-next': [
            {
              interfaceVersion: 3,
              name: 'extensionless',
              resolve: (modulePath: string) =>
                modulePath === './extensions-inference/tool'
                  ? {
                      found: true,
                      path: testFilePath('extensions-inference/tool'),
                    }
                  : { found: false },
            },
          ],
        },
        options: ['always'],
      }),

      // pathGroupOverrides: no patterns match good bespoke specifiers
      tValid({
        code: `
              import { ErrorMessage as UpstreamErrorMessage } from '@black-flag/core/util';

              import { $instances } from 'rootverse+debug:src.ts';
              import { $exists } from 'rootverse+bfe:src/symbols.ts';

              import type { Entries } from 'type-fest';
            `,
        options: [
          'always',
          {
            ignorePackages: true,
            checkTypeImports: true,
            pathGroupOverrides: [
              {
                pattern: 'multiverse{*,*/**}',
                action: 'enforce',
              },
            ],
          },
        ],
      }),
      // pathGroupOverrides: an enforce pattern matches good bespoke specifiers
      tValid({
        code: `
              import { ErrorMessage as UpstreamErrorMessage } from '@black-flag/core/util';

              import { $instances } from 'rootverse+debug:src.ts';
              import { $exists } from 'rootverse+bfe:src/symbols.ts';

              import type { Entries } from 'type-fest';
            `,
        options: [
          'always',
          {
            ignorePackages: true,
            checkTypeImports: true,
            pathGroupOverrides: [
              {
                pattern: 'rootverse{*,*/**}',
                action: 'enforce',
              },
            ],
          },
        ],
      }),
      // pathGroupOverrides: an ignore pattern matches bad bespoke specifiers
      tValid({
        code: `
              import { ErrorMessage as UpstreamErrorMessage } from '@black-flag/core/util';

              import { $instances } from 'rootverse+debug:src';
              import { $exists } from 'rootverse+bfe:src/symbols';

              import type { Entries } from 'type-fest';
            `,
        options: [
          'always',
          {
            ignorePackages: true,
            checkTypeImports: true,
            pathGroupOverrides: [
              {
                pattern: 'multiverse{*,*/**}',
                action: 'enforce',
              },
              {
                pattern: 'rootverse{*,*/**}',
                action: 'ignore',
              },
            ],
          },
        ],
      }),
    ],
    invalid: [
      tInvalid({
        code: 'import type { MyType } from "./typescript-declare";',
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './typescript-declare' },
          },
        ],
        options: ['always', { checkTypeImports: true }],
      }),
      tInvalid({
        code: 'export type { MyType } from "./typescript-declare";',
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './typescript-declare' },
          },
        ],
        options: ['always', { checkTypeImports: true }],
      }),

      // a declaration file with its runtime file next to it still gets the
      // runtime extension
      tInvalid({
        code: 'import { foo } from "./dist-import/index";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: [{ js: 'always' }],
        errors: [
          {
            messageId: 'missingKnown',
            data: { extension: 'js', importPath: './dist-import/index' },
            suggestions: [
              {
                messageId: 'addMissing',
                data: {
                  extension: 'js',
                  importPath: './dist-import/index',
                  fixedImportPath: './dist-import/index.js',
                },
                output: 'import { foo } from "./dist-import/index.js";',
              },
            ],
          },
        ],
      }),
      tInvalid({
        code: 'import { foo } from "./extensions-inference/mts/index";',
        filename: testFilePath('./foo.ts'),
        settings: {
          'import-x/resolver': { typescript: { extensions: ['.d.mts'] } },
        },
        options: [{ mjs: 'always' }],
        errors: [
          {
            messageId: 'missingKnown',
            data: {
              extension: 'mjs',
              importPath: './extensions-inference/mts/index',
            },
            suggestions: [
              {
                messageId: 'addMissing',
                data: {
                  extension: 'mjs',
                  importPath: './extensions-inference/mts/index',
                  fixedImportPath: './extensions-inference/mts/index.mjs',
                },
                output:
                  'import { foo } from "./extensions-inference/mts/index.mjs";',
              },
            ],
          },
        ],
      }),

      // an alias with a colon is not a URL
      tInvalid({
        code: "import { $exists } from 'rootverse+bfe:src/symbols';",
        options: ['always'],
        errors: [
          {
            messageId: 'missing',
            data: { importPath: 'rootverse+bfe:src/symbols' },
          },
        ],
      }),

      // pathGroupOverrides: an enforce pattern matches bad bespoke specifiers
      tInvalid({
        code: `
              import { ErrorMessage as UpstreamErrorMessage } from '@black-flag/core/util';

              import { $instances } from 'rootverse+debug:src';
              import { $exists } from 'rootverse+bfe:src/symbols';

              import type { Entries } from 'type-fest';
            `,
        options: [
          'always',
          {
            ignorePackages: true,
            checkTypeImports: true,
            pathGroupOverrides: [
              {
                pattern: 'rootverse{*,*/**}',
                action: 'enforce',
              },
              {
                pattern: 'universe{*,*/**}',
                action: 'ignore',
              },
            ],
          },
        ],
        errors: [
          {
            messageId: 'missing',
            data: { importPath: 'rootverse+debug:src' },
            line: 4,
          },
          {
            messageId: 'missing',
            data: { importPath: 'rootverse+bfe:src/symbols' },
            line: 5,
          },
        ],
      }),

      tInvalid({
        code: 'import foo from "./foo.js";',
        options: ['always', { pattern: { js: 'never' }, fix: true }],
        errors: [
          {
            messageId: 'unexpected',
            data: { extension: 'js', importPath: './foo.js' },
          },
        ],
        output: 'import foo from "./foo";',
      }),

      tInvalid({
        code: 'import foo from "./index.js?query#hash";',
        options: ['always', { pattern: { js: 'never' } }],
        errors: [
          {
            messageId: 'unexpected',
            data: { extension: 'js', importPath: './index.js?query#hash' },
            suggestions: [
              {
                messageId: 'removeUnexpected',
                data: {
                  extension: 'js',
                  importPath: './index.js?query#hash',
                  fixedImportPath: '.?query#hash',
                },
                output: 'import foo from ".?query#hash";',
              },
              {
                messageId: 'removeUnexpected',
                data: {
                  extension: 'js',
                  importPath: './index.js?query#hash',
                  fixedImportPath: './index?query#hash',
                },
                output: 'import foo from "./index?query#hash";',
              },
            ],
          },
        ],
      }),

      tInvalid({
        code: 'import foo from "./index.js?query#hash";',
        options: ['always', { pattern: { js: 'never' }, fix: true }],
        errors: [
          {
            messageId: 'unexpected',
            data: { extension: 'js', importPath: './index.js?query#hash' },
          },
        ],
        output: 'import foo from ".?query#hash";',
      }),

      tInvalid({
        code: 'import foo from "./?query#hash";',
        options: ['always', { pattern: { js: 'always' } }],
        errors: [
          {
            messageId: 'missingKnown',
            data: { extension: 'js', importPath: './?query#hash' },
            suggestions: [
              {
                messageId: 'addMissing',
                data: {
                  extension: 'js',
                  importPath: './?query#hash',
                  fixedImportPath: './index.js?query#hash',
                },
                output: 'import foo from "./index.js?query#hash";',
              },
            ],
          },
        ],
      }),

      tInvalid({
        code: 'import foo from "./?query#hash";',
        options: ['always', { pattern: { js: 'always' }, fix: true }],
        errors: [
          {
            messageId: 'missingKnown',
            data: { extension: 'js', importPath: './?query#hash' },
          },
        ],
        output: 'import foo from "./index.js?query#hash";',
      }),

      tInvalid({
        name: 'extensions should infer the unique configured extension that resolves',
        code: 'import icon from "./extensions-inference/unique"',
        options: ['always', { pattern: { svg: 'always' }, fix: true }],
        errors: [
          {
            messageId: 'missingKnown',
            data: {
              extension: 'svg',
              importPath: './extensions-inference/unique',
            },
          },
        ],
        output: 'import icon from "./extensions-inference/unique.svg"',
      }),

      tInvalid({
        name: 'extensions should keep the query string when inferring the extension',
        code: 'import icon from "./extensions-inference/unique?raw"',
        options: ['always', { pattern: { svg: 'always' }, fix: true }],
        errors: [
          {
            messageId: 'missingKnown',
            data: {
              extension: 'svg',
              importPath: './extensions-inference/unique?raw',
            },
          },
        ],
        output: 'import icon from "./extensions-inference/unique.svg?raw"',
      }),

      tInvalid({
        name: 'extensions should infer a multi-segment configured extension',
        code: 'import types from "./extensions-inference/types"',
        options: ['always', { pattern: { 'd.ts': 'always' }, fix: true }],
        errors: [
          {
            messageId: 'missingKnown',
            data: {
              extension: 'd.ts',
              importPath: './extensions-inference/types',
            },
          },
        ],
        output: 'import types from "./extensions-inference/types.d.ts"',
      }),

      tInvalid({
        // #658: a declaration file with a runtime sibling still misses the
        // extension carried by that sibling
        code: 'import { foo } from "./dist-import/index";',
        filename: testFilePath('./foo.ts'),
        settings: dtsRuntimeSiblingResolverSettings,
        options: ['always'],
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './dist-import/index' },
          },
        ],
      }),
      tInvalid({
        code: 'import { foo } from "./dist-import/index";',
        filename: testFilePath('./foo.ts'),
        settings: dtsRuntimeSiblingResolverSettings,
        options: ['always', { pattern: { js: 'always' }, fix: true }],
        errors: [
          {
            messageId: 'missingKnown',
            data: { extension: 'js', importPath: './dist-import/index' },
          },
        ],
        output: 'import { foo } from "./dist-import/index.js";',
      }),

      tInvalid({
        name: 'extensions should infer an extension when the resolver maps it to another extension',
        code: 'import alias from "./extensions-inference/alias"',
        options: ['always', { pattern: { js: 'always' }, fix: true }],
        settings: {
          'import-x/resolver': { typescript: { extensions: ['.js'] } },
        },
        errors: [
          {
            messageId: 'missingKnown',
            data: {
              extension: 'js',
              importPath: './extensions-inference/alias',
            },
          },
        ],
        output: 'import alias from "./extensions-inference/alias.js"',
      }),

      tInvalid({
        // the resolver resolves both ./typescript-default and ./typescript-default.js
        name: 'extensions should infer the .js alias for a resolved extensionless import',
        code: 'import foo from "./typescript-default";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['always', { pattern: { js: 'always' }, fix: true }],
        errors: [
          {
            messageId: 'missingKnown',
            data: {
              extension: 'js',
              importPath: './typescript-default',
            },
          },
        ],
        output: 'import foo from "./typescript-default.js";',
      }),

      ...[false, true].map(fix =>
        tInvalid({
          // the extensionless import resolves to conflict.ts, while the js candidate is a different file
          name: `extensions should not infer a candidate that resolves to a different file (fix: ${fix})`,
          code: 'import foo from "./extensions-inference/conflict";',
          filename: testFilePath('./foo.ts'),
          settings: conflictResolverSettings,
          options: ['always', { pattern: { js: 'always' }, fix }],
          errors: [
            {
              messageId: 'missingKnown',
              data: {
                extension: 'ts',
                importPath: './extensions-inference/conflict',
              },
            },
          ],
          // the resolver cannot resolve the .ts rewrite, so no fix is offered
          output: null,
        }),
      ),

      tInvalid({
        name: 'extensions should not fix an ambiguous resolved extension',
        code: 'import foo from "./typescript-default";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: [
          'always',
          { pattern: { js: 'always', ts: 'always' }, fix: true },
        ],
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './typescript-default' },
          },
        ],
        output: null,
      }),

      tInvalid({
        // mixed value/type declarations are still checked
        code: 'import { type T, value } from "./typescript-default.js";',
        filename: testFilePath('./foo.ts'),
        settings: { 'import-x/resolver': { typescript: true } },
        options: ['never', { fix: true }],
        errors: [
          {
            messageId: 'unexpected',
            data: {
              extension: 'js',
              importPath: './typescript-default.js',
            },
          },
        ],
        output: 'import { type T, value } from "./typescript-default";',
      }),

      tInvalid({
        name: 'extensions should not guess between multiple configured extensions that resolve',
        code: 'import thing from "./extensions-inference/ambiguous"',
        options: [
          'always',
          { pattern: { one: 'always', two: 'always' }, fix: true },
        ],
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './extensions-inference/ambiguous' },
          },
        ],
        output: null,
      }),

      tInvalid({
        name: 'extensions should report ambiguous required extensions even when the default is never',
        code: 'import thing from "./extensions-inference/ambiguous"',
        options: [
          'never',
          { pattern: { one: 'always', two: 'always' }, fix: true },
        ],
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './extensions-inference/ambiguous' },
          },
        ],
        output: null,
      }),

      tInvalid({
        name: 'extensions should not infer an extension that does not resolve',
        code: 'import foo from "./unresolved"',
        options: ['always', { pattern: { js: 'always' }, fix: true }],
        errors: [
          {
            messageId: 'missing',
            data: { importPath: './unresolved' },
          },
        ],
        output: null,
      }),

      tInvalid({
        name: 'extensions should suggest the unique configured extension that resolves',
        code: 'import icon from "./extensions-inference/unique"',
        options: ['always', { pattern: { svg: 'always' } }],
        errors: [
          {
            messageId: 'missingKnown',
            data: {
              extension: 'svg',
              importPath: './extensions-inference/unique',
            },
            suggestions: [
              {
                messageId: 'addMissing',
                data: {
                  extension: 'svg',
                  importPath: './extensions-inference/unique',
                  fixedImportPath: './extensions-inference/unique.svg',
                },
                output: 'import icon from "./extensions-inference/unique.svg"',
              },
            ],
          },
        ],
      }),
    ],
  })
})

describe('extensions message for an undeterminable extension', () => {
  it('explains why it cannot be determined automatically', () => {
    expect(rule.meta.messages.missing).toBe(
      'Missing file extension for "{{importPath}}", but it cannot be determined automatically. Add the extension manually or configure an import resolver.',
    )
  })
})
