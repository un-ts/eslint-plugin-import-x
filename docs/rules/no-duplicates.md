# import-x/no-duplicates

📝 Forbid repeated import of the same module in multiple places.

⚠️ This rule _warns_ in the following configs: ☑️ `flat/recommended`, 🚸 `flat/warnings`, ☑️ `recommended`, 🚸 `warnings`.

🔧 This rule is automatically fixable by the [`--fix` CLI option](https://eslint.org/docs/latest/user-guide/command-line-interface#--fix).

<!-- end auto-generated rule header -->

Reports if a resolved path is imported more than once.

ESLint core has a similar rule ([`no-duplicate-imports`](https://eslint.org/docs/rules/no-duplicate-imports)), but this version
is different in two key ways:

1. the paths in the source code don't have to exactly match, they just have to point to the same module on the filesystem. (i.e. `./foo` and `./foo.js`)
2. this version distinguishes Flow `type` imports from standard imports. ([#334](https://github.com/import-js/eslint-plugin-import/pull/334))

## Rule Details

Valid:

```js
import SomeDefaultClass, * as names from './mod'
// Flow `type` import from same module is fine
import type SomeType from './mod'
// and so is Flow `typeof` import
import typeof SomeClass from './mod'
```

...whereas here, both `./mod` imports will be reported:

```js
import SomeDefaultClass from './mod'

// oops, some other import separated these lines
import foo from './some-other-mod'

import * as names from './mod'

// will catch this too, assuming it is the same target module
import { something } from './mod.js'
```

The motivation is that this is likely a result of two developers importing different
names from the same module at different times (and potentially largely different
locations in the file.) This rule brings both (or n-many) to attention.

The fix does not merge an import into a side-effect import such as `import './setup'`. [`import-x/order`](./order.md) keeps side-effect imports where they are, but it could move the merged import, so `./setup` would run later. These duplicates are reported, but left to you:

```js
import './setup'
import { readFileSync } from 'node:fs'
import { stop } from './setup'
```

### Import Attributes

Imports of one path with different [import attributes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import/with) can load different modules, so they are not duplicates. Imports with the same attributes are, whatever the order of the attributes:

```js
// Valid
import { compile } from './macro.ts' with { type: 'macro' }
import { compile as compileNoMacro } from './macro.ts'

// Invalid
import { a } from './data' with { type: 'json', mode: 'strict' }
import { b } from './data' with { mode: 'strict', type: 'json' }
```

### Query Strings

Whether imports that differ only in their query string are duplicates depends on the configured resolver. With the default node resolver, the query is kept in the resolved path, so `./mod?a` and `./mod?b` resolve to different modules and are not reported. Resolvers that drop the query from the resolved path (for example, the webpack resolver or some TypeScript resolver setups) resolve both to the same path, so the rule reports them as duplicates by default. Set `considerQueryString: true` to append the query to the resolved path and treat imports with different query strings as different modules even when the resolver drops it.

Because a query can make a bundler load something else, such as Vite's `?raw` returning the file contents as a string, the autofix does not merge a duplicate group when its imports have differing query strings. If the resolver has grouped imports from `./utils` and `./utils?raw`, the default configuration reports them but leaves the group unfixed:

```js
// Reported, but not autofixed, with the default configuration
import { extract } from './utils'
import utilsContent from './utils?raw'
```

If the resolver drops the query and you want query-distinct imports to be valid, enable `considerQueryString: true`:

```json
"import-x/no-duplicates": ["error", {"considerQueryString": true}]
```

Then imports that differ only in their query strings are valid:

```js
// Valid
import minifiedMod from './mod?minify'
import noCommentsMod from './mod?comments=0'
import originalMod from './mod'
```

It will still catch duplicates when using the same module and the exact same query string. Same-query duplicates are autofixed only when the whole duplicate group has that same query string and the other fix preconditions are met; a differing query anywhere in the group causes the group to be reported without a fix.

```js
import SomeDefaultClass from './mod?minify'

// This is invalid, assuming `./mod` and `./mod.js` are the same target:
import * from './mod.js?minify'
```

### Whitelist

This rule compares imports by the path they resolve to. A package can declare the types of several entry points in one file, so with a TypeScript resolver they look like the same module. Merging them would break the code. When that file declares each entry point in its own `declare module` block, as `svelte/types/index.d.ts` does for `svelte`, `svelte/easing` and the rest, the entry points are told apart by their specifiers. For other packages, use the `whitelist` option.

The `whitelist` option is an optional array of groups, each listing the exact specifiers of entry points that are different modules. Specifiers in the same group are never duplicates of each other, unless they are the same specifier:

```js
"import-x/no-duplicates": ["error", {"whitelist": [["ui-kit", "ui-kit/easing", "ui-kit/transition"]]}]
```

✅ Valid with the option above

```js
import { onMount } from 'ui-kit'
import { quintOut } from 'ui-kit/easing'
import { scale } from 'ui-kit/transition'
```

❌ Invalid with the option above

```js
import { quintOut } from 'ui-kit/easing'
import { linear } from 'ui-kit/easing'
```

Specifiers must match exactly, there are no wildcards. Everything else is still compared by resolved path, so an entry point that isn't listed, or that is only listed in another group, is a duplicate of the others:

```js
// "ui-kit/store" is not listed, so it is reported along with "ui-kit"
import { onMount } from 'ui-kit'
import { writable } from 'ui-kit/store'
```

### Re-exports

By default only imports are checked. With `considerReexports`, named re-exports from the same module are checked too, and fixed into one statement. `export * from` and `export * as ns from` are skipped, a repeated `export * from` is reported by [`import-x/export`](./export.md).

Config:

```json
"import-x/no-duplicates": ["error", {"considerReexports": true}]
```

❌ Invalid with the option above

```js
export { foo } from './foo'
export { bar as baz } from './foo'
```

✅ Valid with the option above

```js
export { foo, bar as baz } from './foo'
// `export type` is a separate group, like `import type`
export type { Foo } from './foo'
```

`considerQueryString`, `whitelist` and import attributes work the same as for imports. The fix is skipped when it would drop a comment.

### Inline Type imports

TypeScript 4.5 introduced a new [feature](https://devblogs.microsoft.com/typescript/announcing-typescript-4-5/#type-on-import-names) that allows mixing of named value and type imports. In order to support fixing to an inline type import when duplicate imports are detected, `prefer-inline` can be set to true.

Config:

```json
"import-x/no-duplicates": ["error", {"prefer-inline": true}]
```

<!--tabs-->

❌ Invalid `["error", {"prefer-inline": true}]`

```js
import { AValue, type AType } from './mama-mia'
import type { BType } from './mama-mia'

import { CValue } from './papa-mia'
import type { CType } from './papa-mia'
```

✅ Valid with `["error", {"prefer-inline": true}]`

```js
import { AValue, type AType, type BType } from './mama-mia'

import { CValue, type CType } from './papa-mia'
```

<!--tabs-->

A side-effect import next to nothing but type imports is not a duplicate. TypeScript erases the type imports, so it is what loads the module:

```js
import type { AType } from './mama-mia'
import './mama-mia'
```

## When Not To Use It

If the core ESLint version is good enough (i.e. you're _not_ using Flow and you _are_ using [`import-x/extensions`](./extensions.md)), keep it and don't use this.

If you like to split up imports across lines or may need to import a default and a namespace,
you may not want to enable this rule.
