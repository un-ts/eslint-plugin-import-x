import { RuleTester as TSESLintRuleTester } from '@typescript-eslint/rule-tester'
import type { TSESLint } from '@typescript-eslint/utils'

import { createRuleTestCaseFunctions, parsers, testFilePath } from '../utils.js'

import { cjsRequire as require } from 'eslint-plugin-import-x'
import rule from 'eslint-plugin-import-x/rules/no-unnecessary-rename'

const ruleTester = new TSESLintRuleTester()

const { tValid, tInvalid } = createRuleTestCaseFunctions<typeof rule>()

// Before ESLint 10, eslint-scope doesn't list JSX tags as references, and the
// Babel parser's scope manager never does.
const jsxParsers = [
  undefined,
  require<TSESLint.Parser.LooseParserModule>(parsers.ESPREE),
  require<TSESLint.Parser.LooseParserModule>(parsers.BABEL),
].map(parser => ({
  parser,
  parserOptions: { ecmaFeatures: { jsx: true } },
}))

const vueLanguageOptions = {
  parser: require<TSESLint.Parser.LooseParserModule>('vue-eslint-parser'),
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
} as const

ruleTester.run('no-unnecessary-rename', rule, {
  valid: [
    tValid({ code: `import { parse } from 'config-parser'` }),
    tValid({ code: `import { parse as parse } from 'config-parser'` }),

    // 1. the file declares the imported name, in any scope
    tValid({
      code: `
        import { parse as parseConfig } from 'config-parser'
        function parse() {}
      `,
    }),
    tValid({
      code: `
        import { parse as parseConfig } from 'config-parser'
        function load(parse) { return parseConfig(parse) }
      `,
    }),
    tValid({
      code: `
        import { parse as parseConfig } from 'config-parser'
        import parse from 'other-parser'
      `,
    }),
    tValid({
      code: `
        import { Options as ParserOptions } from 'config-parser'
        type Options = ParserOptions
      `,
    }),

    // 2. the file references the imported name without declaring it
    tValid({
      code: `
        import { fetch as fetchWithRetry } from 'retry-fetch'
        await fetch(url)
      `,
    }),
    tValid({
      code: `
        import { Map as ImmutableMap } from 'immutable'
        const cache: Map<string, number> = new ImmutableMap()
      `,
      languageOptions: { parserOptions: { lib: ['es2015'] } },
    }),

    // 3. another specifier imports the same name
    tValid({
      code: `
        import { Link as RouterLink } from 'router'
        import { Link as UiLink } from 'ui'
      `,
    }),
    tValid({
      code: `
        import { Link as RouterLink } from 'router'
        export { Link as UiLink } from 'ui'
        import { type Link as LinkType } from 'router'
      `,
    }),

    // 4. the local name is part of a shorthand property or export
    tValid({
      code: `
        import { value as current } from 'store'
        export const state = { current }
      `,
    }),
    tValid({
      code: `
        import { value as current } from 'store'
        export { current }
      `,
    }),

    // 5. the imported name can't be a binding
    tValid({ code: `import { 'a-b' as ab } from 'mod'` }),
    tValid({ code: `import { default as main } from 'mod'` }),
    tValid({ code: `import { delete as remove } from 'mod'` }),
    tValid({ code: `import { await as wait } from 'mod'` }),
    tValid({ code: `import { string as text } from 'mod'` }),

    // a component would become an intrinsic element
    ...jsxParsers.map(languageOptions =>
      tValid({
        code: `
          import { button as Button } from 'ui'
          export const App = () => <Button>OK</Button>
        `,
        languageOptions,
      }),
    ),

    // a Vue template uses the imported name
    tValid({
      code: `
        <script setup>
        import { parse as parseConfig } from 'config-parser'
        parseConfig(text)
        </script>
        <template>{{ parse(text) }}</template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
    }),
    tValid({
      code: `
        <script setup>
        import { UiCard as Card } from 'ui'
        Card.install()
        </script>
        <template><ui-card /></template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
    }),
    tValid({
      code: `
        <script setup>
        import { UiCard as Card } from 'ui'
        Card.install()
        </script>
        <template><UiCard /></template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
    }),
    tValid({
      code: `
        <script setup>
        import { Ui as Components } from 'ui'
        Components.install()
        </script>
        <template><Ui.Button /></template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
    }),
    tValid({
      code: `
        <script setup>
        import { vMyFocus as focusDirective } from 'ui'
        focusDirective.install()
        </script>
        <template><input v-my-focus /></template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
    }),
    tValid({
      code: `
        <script setup>
        import { parse as parseConfig } from 'config-parser'
        parseConfig(text)
        </script>
        <template><li v-for="parse in parsers">{{ text }}</li></template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
    }),
  ],

  invalid: [
    // TypeScript's predefined type names are free in JavaScript
    tInvalid({
      code: `import { string as text } from 'mod'`,
      output: `import { string } from 'mod'`,
      languageOptions: {
        parser: require<TSESLint.Parser.LooseParserModule>(parsers.ESPREE),
      },
      errors: [{ messageId: 'unnecessaryRename' }],
    }),

    // a reference spelled with an escape is replaced whole
    ...[
      undefined,
      require<TSESLint.Parser.LooseParserModule>(parsers.ESPREE),
    ].map(parser =>
      tInvalid({
        code: `
          import { parse as alias } from 'config-parser'
          ali\\u0061s(text)
        `,
        output: `
          import { parse } from 'config-parser'
          parse(text)
        `,
        languageOptions: { parser },
        errors: [{ messageId: 'unnecessaryRename' }],
      }),
    ),

    tInvalid({
      code: `
        import { parse as parseConfig } from 'config-parser'
        parseConfig(text)
      `,
      output: `
        import { parse } from 'config-parser'
        parse(text)
      `,
      errors: [
        {
          messageId: 'unnecessaryRename',
          data: { imported: 'parse', local: 'parseConfig' },
        },
      ],
    }),
    tInvalid({
      code: `import { parse as parseConfig } from 'config-parser'`,
      output: `import { parse } from 'config-parser'`,
      errors: [{ messageId: 'unnecessaryRename' }],
    }),
    tInvalid({
      code: `
        import { type Options as ParserOptions, parse as parseConfig } from 'config-parser'
        export const options: ParserOptions = { parser: parseConfig }
        export { parseConfig as parse }
      `,
      output: [
        `
        import { type Options, parse as parseConfig } from 'config-parser'
        export const options: Options = { parser: parseConfig }
        export { parseConfig as parse }
      `,
        `
        import { type Options, parse } from 'config-parser'
        export const options: Options = { parser: parse }
        export { parse as parse }
      `,
      ],
      errors: [
        {
          messageId: 'unnecessaryRename',
          data: { imported: 'Options', local: 'ParserOptions' },
        },
        {
          messageId: 'unnecessaryRename',
          data: { imported: 'parse', local: 'parseConfig' },
        },
      ],
    }),
    tInvalid({
      code: `
        import { value as current } from 'store'
        export const state = { value: current }
      `,
      output: `
        import { value } from 'store'
        export const state = { value: value }
      `,
      errors: [{ messageId: 'unnecessaryRename' }],
    }),

    // the closing tag of a JSX element is renamed with its opening tag
    ...jsxParsers.flatMap(languageOptions => [
      tInvalid({
        code: `
          import { Button as UiButton, components as ui } from 'ui'
          export const App = () => <ui.Form><UiButton>OK</UiButton></ui.Form>
        `,
        output: [
          `
          import { Button, components as ui } from 'ui'
          export const App = () => <ui.Form><Button>OK</Button></ui.Form>
        `,
          `
          import { Button, components } from 'ui'
          export const App = () => <components.Form><Button>OK</Button></components.Form>
        `,
        ],
        languageOptions,
        errors: [
          { messageId: 'unnecessaryRename' },
          { messageId: 'unnecessaryRename' },
        ],
      }),
      tInvalid({
        code: `
          import { Button as UiButton } from 'ui'
          export const App = () => <UiButton>OK</UiButton>
          export const render = UiButton => <UiButton>OK</UiButton>
        `,
        output: `
          import { Button } from 'ui'
          export const App = () => <Button>OK</Button>
          export const render = UiButton => <UiButton>OK</UiButton>
        `,
        languageOptions,
        errors: [{ messageId: 'unnecessaryRename' }],
      }),
      tInvalid({
        code: `
          import { Button as UiButton } from 'ui'
          export const App = () => <UiButton>OK</UiButton>
        `,
        output: `
          import { Button } from 'ui'
          export const App = () => <Button>OK</Button>
        `,
        languageOptions,
        errors: [{ messageId: 'unnecessaryRename' }],
      }),
      tInvalid({
        code: `
          import { components as ui } from 'ui'
          export const App = () => <ui.forms.Button>OK</ui.forms.Button>
        `,
        output: `
          import { components } from 'ui'
          export const App = () => <components.forms.Button>OK</components.forms.Button>
        `,
        languageOptions,
        errors: [{ messageId: 'unnecessaryRename' }],
      }),
    ]),

    // a `<script setup>` binding used in the template is reported without a fix
    tInvalid({
      code: `
        <script setup>
        import { Button as UiButton } from 'ui'
        </script>
        <template><UiButton>OK</UiButton></template>
      `,
      output: null,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
      errors: [{ messageId: 'unnecessaryRename' }],
    }),
    tInvalid({
      code: `
        <script setup>
        import { format as formatDate } from 'date-fns'
        const today = formatDate(new Date(), 'P')
        </script>
        <template>{{ formatDate(today, 'P') }}</template>
      `,
      output: null,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
      errors: [{ messageId: 'unnecessaryRename' }],
    }),
    tInvalid({
      code: `
        <script setup>
        import { format as formatDate } from 'date-fns'
        const today = formatDate(new Date(), 'P')
        </script>
        <template>{{ today }}</template>
      `,
      output: `
        <script setup>
        import { format } from 'date-fns'
        const today = format(new Date(), 'P')
        </script>
        <template>{{ today }}</template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
      errors: [{ messageId: 'unnecessaryRename' }],
    }),
    // a property name in a Vue template isn't a use of the name
    tInvalid({
      code: `
        <script setup>
        import { parse as parseConfig } from 'config-parser'
        parseConfig(text)
        </script>
        <template>{{ data.parse }}</template>
      `,
      output: `
        <script setup>
        import { parse } from 'config-parser'
        parse(text)
        </script>
        <template>{{ data.parse }}</template>
      `,
      filename: testFilePath('foo.vue'),
      languageOptions: vueLanguageOptions,
      errors: [{ messageId: 'unnecessaryRename' }],
    }),
  ],
})
