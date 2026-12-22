# import-x/no-unnecessary-rename

📝 Forbid renaming a named import when its imported name is free to use.

🔧 This rule is automatically fixable by the [`--fix` CLI option](https://eslint.org/docs/latest/user-guide/command-line-interface#--fix).

<!-- end auto-generated rule header -->

Reports a named import that is renamed when its imported name is free to use in the file. An export's name is the binding name its module chose, so an alias that no longer avoids a clash only adds a second name for the same thing.

This is the named-import counterpart to [`no-rename-default`](./no-rename-default.md). Core [`no-useless-rename`](https://eslint.org/docs/latest/rules/no-useless-rename) only reports an alias identical to the imported name, such as `import { a as a }`.

## Rule Details

An `import { a as b }` is reported unless one of these holds:

1. something in the file declares `a`, in any scope, so dropping the alias can't shadow anything or be shadowed;
2. the file references an `a` it doesn't declare, such as a global or a name in a Vue template, which dropping the alias would capture;
3. another specifier also imports an `a`, since only one of them could drop its alias;
4. `b` is used as a shorthand property (`{ b }`) or a bare export specifier (`export { b }`), where dropping the alias would only move it there, or as a JSX tag (`<B />`) while `a` starts with a lowercase letter, which would make it an intrinsic element;
5. `a` can't be a binding: a string name, a reserved word, or `default`, which is left to `no-rename-default`;
6. `a` is a TypeScript type keyword such as `string` or `keyof`, and `b` is used as a type, where `a` would mean the keyword;
7. a JSX pragma comment names `b` (`/** @jsx b */`), since the pragma isn't renamed along with the import.

The following patterns are considered problems:

```js
import { parse as parseConfig } from 'config-parser'

parseConfig(text)
```

The following patterns are not considered problems:

```js
import { parse } from 'config-parser'
```

```js
import { parse as parseConfig } from 'config-parser'

function parse() {}
```

```js
import { fetch as fetchWithRetry } from 'retry-fetch'

await fetch(url)
```

```js
import { Link as RouterLink } from 'router'
import { Link as UiLink } from 'ui'
```

```js
import { value as current } from 'store'

export const state = { current }
```

## Autofix

The fix renames the specifier and every reference to it, including the closing tags of JSX elements.

In a Vue `<script setup>` block, an import used in the template is reported without a fix, since the template isn't renamed along with the script.

The same goes for an import used as a type when the parser doesn't resolve that use, such as a TypeScript type annotation parsed by `@babel/eslint-parser`.

## When Not To Use It

If you use aliases to describe what an import means in a particular file, even when the original name is free.
