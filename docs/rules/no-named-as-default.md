# import-x/no-named-as-default

📝 Forbid use of exported name as identifier of default export.

⚠️ This rule _warns_ in the following configs: ☑️ `flat/recommended`, 🚸 `flat/warnings`, ☑️ `recommended`, 🚸 `warnings`.

<!-- end auto-generated rule header -->

Reports use of an exported name as the locally imported name of a default export.

Rationale: using an exported name as the name of the default export is likely...

- _misleading_: others familiar with `foo.js` probably expect the name to be `foo`
- _a mistake_: only needed to import `bar` and forgot the brackets (the case that is prompting this)

## Rule Details

Given:

```js
// foo.js
export default 'foo'
export const bar = 'baz'
```

...this would be valid:

```js
import foo from './foo.js'
```

...and this would be reported:

```js
// message: Using exported name 'bar' as identifier for default export.
import bar from './foo.js'
```

If a module exports the same thing both ways, both imports are valid, as they get the same value:

```js
// foo.js
const foo = 'foo'
export { foo, foo as default }

// valid:
import foo from './foo.js'
```

A type and a value can share a name in TypeScript, so a default that is only a value, imported under the name of an exported type, is valid. A default that also declares a type, like `export default class`, is still reported:

```ts
// foo.ts
export type Foo = string
export default 'foo'

// valid:
import Foo from './foo'

// message: Using exported name 'Foo' as identifier for default export.
import type Foo from './foo'
```

For post-ES2015 `export` extensions, this also prevents exporting the default from a referenced module as a name within that module, for the same reasons:

```js
// valid:
export foo from './foo.js'

// message: Using exported name 'bar' as identifier for default export.
export bar from './foo.js'
```

## Further Reading

- ECMAScript Proposal: [export ns from]
- ECMAScript Proposal: [export default from]

[export ns from]: https://github.com/leebyron/ecmascript-export-ns-from
[export default from]: https://github.com/leebyron/ecmascript-export-default-from
