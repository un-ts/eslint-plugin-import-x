import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'

import { parsers, createRuleTestCaseFunctions, testFilePath } from '../utils.js'

import {
  cjsRequire as require,
  createNodeResolver,
} from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/no-useless-path-segments'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

const aliasSettings = {
  'import-x/resolver-next': [
    createNodeResolver({
      alias: {
        '@': [testFilePath('.')],
        '~a': [testFilePath('node_modules/a')],
      },
    }),
  ],
}

const vueSettings = {
  'import-x/resolver-next': [
    createNodeResolver({ extensions: ['.js', '.vue'] }),
  ],
}

function runResolverTests(resolver: 'node' | 'webpack') {
  ruleTester.run(`no-useless-path-segments (${resolver})`, rule, {
    valid: [
      // CommonJS modules with default options
      tValid({
        code: 'require("./../fixtures/malformed.js")',
        languageOptions: { parser: require(parsers.ESPREE) },
      }),

      // ES modules with default options
      tValid({
        code: 'import "./malformed.js"',
        languageOptions: { parser: require(parsers.ESPREE) },
      }),
      tValid({ code: 'import "./test-module"' }),
      tValid({ code: 'import "./bar/"' }),
      tValid({ code: 'import "."' }),
      tValid({ code: 'import ".."' }),
      // `main` in `package.json` leads back into the folder of the file, and the
      // shorter path would lead nowhere
      tValid({
        code: 'import ".."',
        filename: testFilePath('package-with-named-entry/src/cli.js'),
      }),
      tValid({
        code: 'import "../.."',
        filename: testFilePath('package-with-named-entry/src/tests/main.js'),
      }),
      tValid({ code: 'import fs from "fs"' }),

      // ES modules + noUselessIndex
      tValid({ code: 'import "../index"' }), // noUselessIndex is false by default
      tValid({
        code: 'import "../my-custom-index"',
        options: [{ noUselessIndex: true }],
      }),
      // `package.json` sends an import of the directory to another file
      tValid({
        code: 'import "./package-with-other-entry/index"',
        options: [{ noUselessIndex: true }],
      }),
      tValid({
        code: 'import "../index.js"',
        filename: testFilePath('package-with-other-entry/tests/index.test.js'),
        options: [{ noUselessIndex: true }],
      }),
      tValid({
        code: 'import "./index"',
        filename: testFilePath('package-with-other-entry/cli.js'),
        options: [{ noUselessIndex: true }],
      }),
      tValid({
        code: 'import "./bar.js"',
        options: [{ noUselessIndex: true }],
      }), // ./bar/index.js exists
      tValid({ code: 'import "./bar"', options: [{ noUselessIndex: true }] }),
      tValid({ code: 'import "./bar/"', options: [{ noUselessIndex: true }] }), // ./bar.js exists
      tValid({
        code: 'import "./malformed.js"',
        languageOptions: { parser: require(parsers.BABEL) },
        options: [{ noUselessIndex: true }],
      }), // ./malformed directory does not exist
      tValid({
        code: 'import "./malformed"',
        options: [{ noUselessIndex: true }],
      }), // ./malformed directory does not exist
      tValid({
        code: 'import "./importType"',
        options: [{ noUselessIndex: true }],
      }), // ./importType.js does not exist

      // aliased imports + noUselessIndex
      tValid({
        code: 'import "@/importType"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
      }),
      tValid({
        code: 'import "@/importType/index"',
        settings: aliasSettings,
      }), // noUselessIndex is false by default
      tValid({
        code: 'import "@/bar/index.js"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
      }), // `@/bar` resolves to ./bar.js instead
      tValid({
        code: 'import "@/missing/index"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
      }), // does not resolve
      tValid({
        code: 'import "@/index"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
      }), // would leave only the alias root `@`
      tValid({
        code: 'import "a/index"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
      }), // external package
      tValid({
        code: 'import "~a/index"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
      }), // alias to an external package
      tValid({
        code: 'import "#app/importType/index"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/internal-regex': '^#app/',
          'import-x/resolver-next': [
            createNodeResolver({
              alias: { '#app': [testFilePath('.')] },
            }),
          ],
        },
      }), // Node subpath import -- not touched (ESM rejects bare directory paths)
      tValid({
        code: 'import "~a/sub/index"',
        options: [{ noUselessIndex: true }],
        settings: {
          ...aliasSettings,
          'import-x/internal-regex': '^~a',
        },
      }), // internal-regex matches alias but alias points into node_modules -- don't report
      tValid({
        code: 'import "@scope/lib/index"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/resolver-next': [
            createNodeResolver({
              alias: { '@scope/lib': [testFilePath('importType')] },
            }),
          ],
        },
      }), // scoped alias root -- @scope/lib/* does not guarantee a bare @scope/lib mapping
      tValid({
        code: 'import "app/importType/index"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/internal-regex': '^app/',
          'import-x/resolver-next': [
            createNodeResolver({
              alias: { 'app/importType': [testFilePath('importType')] },
            }),
          ],
        },
      }), // unscoped alias root -- a wildcard `app/importType/*` mapping does not cover `app/importType`

      tValid({
        code: 'import "./vue-index/index.vue"',
        options: [{ noUselessIndex: true }],
      }), // the resolver does not map ./vue-index to index.vue
      tValid({
        // `/index.vue` is part of the query; dropping it would only change the query value
        code: 'import "./vue-index/index.vue?raw=/index.vue"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/resolver-next': [
            {
              interfaceVersion: 3,
              name: 'strip-query',
              resolve: (source: string, file: string) =>
                createNodeResolver({ extensions: ['.js', '.vue'] }).resolve(
                  source.replace(/[?#].*$/, ''),
                  file,
                ),
            },
          ],
        },
      }),
      tValid({
        // `/index.js` (a configured extension) is part of the query; dropping it would only change the query value
        code: 'import "./vue-index/index.vue?raw=/index.js"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/resolver-next': [
            {
              interfaceVersion: 3,
              name: 'strip-query',
              resolve: (source: string, file: string) =>
                createNodeResolver({ extensions: ['.js', '.vue'] }).resolve(
                  source.replace(/[?#].*$/, ''),
                  file,
                ),
            },
          ],
        },
      }),
      tValid({
        code: 'import(".")',
        languageOptions: { parser: require(parsers.BABEL) },
      }),
      tValid({
        code: 'import("..")',
        languageOptions: { parser: require(parsers.BABEL) },
      }),
      tValid({
        code: 'import("fs").then(function(fs) {})',
        languageOptions: { parser: require(parsers.BABEL) },
      }),
    ],

    invalid: [
      tInvalid({
        code: 'import "./package-with-index-entry/index"',
        output: 'import "./package-with-index-entry"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './package-with-index-entry/index',
              proposedPath: './package-with-index-entry',
            },
          },
        ],
      }),

      // `bar.js` is next to `bar/`, and the resolvers read `..` as `bar.js`
      tInvalid({
        code: 'import "../index"',
        filename: testFilePath('bar/tests/index.test.js'),
        output: 'import "../"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../index', proposedPath: '../' },
          },
        ],
      }),
      tInvalid({
        code: 'import "../../index"',
        filename: testFilePath('bar/tests/unit/index.test.js'),
        output: 'import "../../"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../../index', proposedPath: '../../' },
          },
        ],
      }),

      // CommonJS modules
      tInvalid({
        code: 'require("./../fixtures/malformed.js")',
        output: [
          'require("../fixtures/malformed.js")',
          'require("./malformed.js")',
        ],
        options: [{ commonjs: true }],
        languageOptions: { parser: require(parsers.ESPREE) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './../fixtures/malformed.js',
              proposedPath: '../fixtures/malformed.js',
            },
          },
        ],
      }),
      tInvalid({
        code: 'require("./../fixtures/malformed")',
        output: ['require("../fixtures/malformed")', 'require("./malformed")'],
        options: [{ commonjs: true }],
        languageOptions: { parser: require(parsers.ESPREE) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './../fixtures/malformed',
              proposedPath: '../fixtures/malformed',
            },
          },
        ],
      }),
      tInvalid({
        code: 'require("../fixtures/malformed.js")',
        output: 'require("./malformed.js")',
        options: [{ commonjs: true }],
        languageOptions: { parser: require(parsers.BABEL) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: '../fixtures/malformed.js',
              proposedPath: './malformed.js',
            },
          },
        ],
      }),
      tInvalid({
        code: 'require("../fixtures/malformed")',
        output: 'require("./malformed")',
        options: [{ commonjs: true }],
        languageOptions: { parser: require(parsers.ESPREE) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: '../fixtures/malformed',
              proposedPath: './malformed',
            },
          },
        ],
      }),
      tInvalid({
        code: 'require("./test-module/")',
        output: 'require("./test-module")',
        options: [{ commonjs: true }],
        languageOptions: { parser: require(parsers.ESPREE) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './test-module/',
              proposedPath: './test-module',
            },
          },
        ],
      }),
      tInvalid({
        code: 'require("./")',
        output: 'require(".")',
        options: [{ commonjs: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './', proposedPath: '.' },
          },
        ],
      }),
      tInvalid({
        code: 'require("../")',
        output: 'require("..")',
        options: [{ commonjs: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../', proposedPath: '..' },
          },
        ],
      }),
      tInvalid({
        code: 'require("./deep//a")',
        output: 'require("./deep/a")',
        options: [{ commonjs: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './deep//a', proposedPath: './deep/a' },
          },
        ],
      }),

      // CommonJS modules + noUselessIndex
      tInvalid({
        code: 'require("./bar/index.js")',
        output: 'require("./bar/")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './bar/index.js', proposedPath: './bar/' },
          },
        ], // ./bar.js exists
      }),
      tInvalid({
        code: 'require("./bar/index")',
        output: 'require("./bar/")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './bar/index', proposedPath: './bar/' },
          },
        ], // ./bar.js exists
      }),
      tInvalid({
        code: 'require("./importPath/")',
        output: 'require("./importPath")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './importPath/', proposedPath: './importPath' },
          },
        ], // ./importPath.js does not exist
      }),
      tInvalid({
        code: 'require("./importPath/index.js")',
        output: 'require("./importPath")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './importPath/index.js',
              proposedPath: './importPath',
            },
          },
        ], // ./importPath.js does not exist
      }),
      tInvalid({
        code: 'require("./importType/index")',
        output: 'require("./importType")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './importType/index',
              proposedPath: './importType',
            },
          },
        ], // ./importPath.js does not exist
      }),
      tInvalid({
        code: 'require("./index")',
        output: 'require(".")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './index', proposedPath: '.' },
          },
        ],
      }),
      tInvalid({
        code: 'require("../index")',
        output: 'require("..")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../index', proposedPath: '..' },
          },
        ],
      }),
      tInvalid({
        code: 'require("../index.js")',
        output: 'require("..")',
        options: [{ commonjs: true, noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../index.js', proposedPath: '..' },
          },
        ],
      }),

      // ES modules
      tInvalid({
        code: 'import "./../fixtures/malformed.js"',
        output: [
          'import "../fixtures/malformed.js"',
          'import "./malformed.js"',
        ],
        languageOptions: { parser: require(parsers.ESPREE) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './../fixtures/malformed.js',
              proposedPath: '../fixtures/malformed.js',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "./../fixtures/malformed"',
        output: ['import "../fixtures/malformed"', 'import "./malformed"'],
        languageOptions: { parser: require(parsers.ESPREE) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './../fixtures/malformed',
              proposedPath: '../fixtures/malformed',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "../fixtures/malformed.js"',
        output: 'import "./malformed.js"',
        languageOptions: { parser: require(parsers.BABEL) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: '../fixtures/malformed.js',
              proposedPath: './malformed.js',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "../fixtures/malformed"',
        output: 'import "./malformed"',
        languageOptions: { parser: require(parsers.ESPREE) },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: '../fixtures/malformed',
              proposedPath: './malformed',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "./test-module/"',
        output: 'import "./test-module"',
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './test-module/',
              proposedPath: './test-module',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "./"',
        output: 'import "."',
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './', proposedPath: '.' },
          },
        ],
      }),
      tInvalid({
        code: 'import "../"',
        output: 'import ".."',
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../', proposedPath: '..' },
          },
        ],
      }),
      tInvalid({
        code: 'import "./deep//a"',
        output: 'import "./deep/a"',
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './deep//a', proposedPath: './deep/a' },
          },
        ],
      }),

      // ES modules + noUselessIndex
      tInvalid({
        code: 'import "./bar/index.js"',
        output: 'import "./bar/"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './bar/index.js', proposedPath: './bar/' },
          },
        ], // ./bar.js exists
      }),
      tInvalid({
        code: 'import "./bar/index"',
        output: 'import "./bar/"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './bar/index', proposedPath: './bar/' },
          },
        ], // ./bar.js exists
      }),
      tInvalid({
        code: 'import "./importPath/"',
        output: 'import "./importPath"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './importPath/', proposedPath: './importPath' },
          },
        ], // ./importPath.js does not exist
      }),
      tInvalid({
        code: 'import "./importPath/index.js"',
        output: 'import "./importPath"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './importPath/index.js',
              proposedPath: './importPath',
            },
          },
        ], // ./importPath.js does not exist
      }),
      tInvalid({
        code: 'import "./importPath/index"',
        output: 'import "./importPath"',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './importPath/index',
              proposedPath: './importPath',
            },
          },
        ], // ./importPath.js does not exist
      }),

      // index with an extension the resolver maps the directory to
      tInvalid({
        code: 'import "./vue-index/index.vue"',
        output: 'import "./vue-index"',
        options: [{ noUselessIndex: true }],
        settings: vueSettings,
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './vue-index/index.vue',
              proposedPath: './vue-index',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "@/vue-index/index.vue"',
        output: 'import "@/vue-index"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/resolver-next': [
            createNodeResolver({
              alias: { '@': [testFilePath('.')] },
              extensions: ['.js', '.vue'],
            }),
          ],
        },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: '@/vue-index/index.vue',
              proposedPath: '@/vue-index',
            },
          },
        ],
      }),

      tInvalid({
        code: 'import "./dts-index/index.d.ts"',
        output: 'import "./dts-index"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/resolver-next': [
            createNodeResolver({ extensions: ['.js', '.d.ts'] }),
          ],
        },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: './dts-index/index.d.ts',
              proposedPath: './dts-index',
            },
          },
        ],
      }),

      // aliased imports + noUselessIndex
      tInvalid({
        code: 'import "@/importType/index"',
        output: 'import "@/importType"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: '@/importType/index',
              proposedPath: '@/importType',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "@/importType/index.js"',
        output: 'import "@/importType"',
        options: [{ noUselessIndex: true }],
        settings: aliasSettings,
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: '@/importType/index.js',
              proposedPath: '@/importType',
            },
          },
        ],
      }),
      tInvalid({
        code: 'import "app/fixtures/importType/index"',
        output: 'import "app/fixtures/importType"',
        options: [{ noUselessIndex: true }],
        settings: {
          'import-x/internal-regex': '^app/',
          'import-x/resolver-next': [
            createNodeResolver({
              alias: { 'app/fixtures': [testFilePath('.')] },
            }),
          ],
        },
        errors: [
          {
            messageId: 'useless',
            data: {
              importPath: 'app/fixtures/importType/index',
              proposedPath: 'app/fixtures/importType',
            },
          },
        ],
      }), // the alias root `app/fixtures` sits above the shortened path
      tInvalid({
        code: 'import "./index"',
        output: 'import "."',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './index', proposedPath: '.' },
          },
        ],
      }),
      tInvalid({
        code: 'import "../index"',
        output: 'import ".."',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../index', proposedPath: '..' },
          },
        ],
      }),
      tInvalid({
        code: 'import "../index.js"',
        output: 'import ".."',
        options: [{ noUselessIndex: true }],
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../index.js', proposedPath: '..' },
          },
        ],
      }),
      tInvalid({
        code: 'import("./")',
        output: 'import(".")',
        languageOptions: { parser: require(parsers.BABEL) },
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './', proposedPath: '.' },
          },
        ],
      }),
      tInvalid({
        code: 'import("../")',
        output: 'import("..")',
        languageOptions: { parser: require(parsers.BABEL) },
        errors: [
          {
            messageId: 'useless',
            data: { importPath: '../', proposedPath: '..' },
          },
        ],
      }),
      tInvalid({
        code: 'import("./deep//a")',
        output: 'import("./deep/a")',
        languageOptions: { parser: require(parsers.BABEL) },
        errors: [
          {
            messageId: 'useless',
            data: { importPath: './deep//a', proposedPath: './deep/a' },
          },
        ],
      }),
    ],
  })
}

for (const resolver of ['node', 'webpack'] as const) {
  runResolverTests(resolver)
}
