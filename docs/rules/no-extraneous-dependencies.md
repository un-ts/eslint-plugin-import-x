# import-x/no-extraneous-dependencies

📝 Forbid the use of extraneous packages.

<!-- end auto-generated rule header -->

Forbid the import of external modules that are not declared in the `package.json`'s `dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies`, or `bundledDependencies`.
The closest parent `package.json` will be used. If no `package.json` is found, the rule will not lint anything. Additional manifests can be merged in with the rule option `packageDir`. Normally ignores imports of modules marked internal, but this can be changed with the rule option `includeInternal`. Type imports can be verified by specifying `includeTypes`.

A package may import itself by its own `name` only when the closest `package.json` defines a usable `exports` map — that is how Node.js resolves package self-references, and `main` does not enable them. If the name matches but `exports` is missing or `null`, the rule reports a `selfImport` error instead of `missing`.

Modules have to be installed for this rule to work, except for a package's own self-reference, which is checked against its `package.json`.

## Options

### Dependency Options

`devDependencies`: If set to `false`, then the rule will show an error when `devDependencies` are imported. Defaults to `true`.
Type imports are ignored by default.

`optionalDependencies`: If set to `false`, then the rule will show an error when `optionalDependencies` are imported. Defaults to `true`.

`peerDependencies`: If set to `false`, then the rule will show an error when `peerDependencies` are imported. Defaults to `true`.

`bundledDependencies`: If set to `false`, then the rule will show an error when `bundledDependencies` are imported. Defaults to `true`.

You can set the options like this:

```js
"import-x/no-extraneous-dependencies": ["error", {"devDependencies": false, "optionalDependencies": false, "peerDependencies": false}]
```

You can also use an array of globs instead of literal booleans:

```js
"import-x/no-extraneous-dependencies": ["error", {"devDependencies": ["**/*.test.js", "**/*.spec.js"]}]
```

When using an array of globs, the setting will be set to `true` (no errors reported) if the name of the file being linted (i.e. not the imported file/module) matches a single glob in the array, and `false` otherwise.

### Other Options

#### `includeInternal` & `includeTypes`

There are 2 boolean options to opt into checking extra imports that are normally ignored: `includeInternal`, which enables the checking of internal modules, and `includeTypes`, which enables checking of type imports in TypeScript.

```js
"import-x/no-extraneous-dependencies": ["error", {"includeInternal": true, "includeTypes": true}]
```

#### `packageDir`

The `packageDir` option is to specify the path to the folder containing package.json.

If provided as a relative path string, will be computed relative to the current working directory at linter execution time. If this is not ideal (does not work with some editor integrations), consider using `__dirname` to provide a path relative to your configuration.

```js
"import-x/no-extraneous-dependencies": ["error", {"packageDir": "./some-dir/"}]
// or
"import-x/no-extraneous-dependencies": ["error", {"packageDir": path.join(__dirname, "some-dir")}]
```

It may also be an array of multiple paths, to support monorepos or other novel project
folder layouts:

```js
"import-x/no-extraneous-dependencies": ["error", {"packageDir": ["./some-dir/", "./root-pkg"]}]
```

Dependency fields from the closest `package.json` relative to the linted file are always merged
in as well; the `packageDir` manifests are merged on top of them. This keeps workspace packages
aware of the dependencies declared in their own `package.json`.

#### `whitelist`

The `whitelist` option is an optional string array to specify the names of packages that this rule should ignore.

```js
"import-x/no-extraneous-dependencies": ["error", {"whitelist": ["foo", "bar"]}]
```

When an import resolves to a DefinitelyTyped package, the rule reports the runtime package (`qs` for `@types/qs`, `@babel/core` for `@types/babel__core`), and either name in `whitelist` ignores it. Imports in TypeScript declaration files (`.d.ts`, `.d.mts`, `.d.cts`) and type-only imports checked with `includeTypes` need only the `@types/*` package.

#### `transitiveDependencies`

The `transitiveDependencies` option maps a metapackage to the packages it brings in. When the metapackage is declared in `package.json`, imports of those packages are treated as declared in the same field, so a metapackage in `devDependencies` provides dev dependencies. Unlike `whitelist`, the packages are only allowed while the metapackage is declared.

```js
"import-x/no-extraneous-dependencies": ["error", {"transitiveDependencies": {"foo-metapackage": ["foo-1", "foo-2", "foo-3"]}}]
```

## Rule Details

Given the following `package.json`:

```json
{
  "name": "my-project",
  "...": "...",
  "dependencies": {
    "builtin-modules": "^1.1.1",
    "lodash.cond": "^4.2.0",
    "lodash.find": "^4.2.0",
    "pkg-up": "^1.0.0"
  },
  "devDependencies": {
    "ava": "^0.13.0",
    "eslint": "^2.4.0",
    "eslint-plugin-ava": "^1.3.0",
    "xo": "^0.13.0"
  },
  "optionalDependencies": {
    "lodash.isarray": "^4.0.0"
  },
  "peerDependencies": {
    "react": ">=15.0.0 <16.0.0"
  },
  "bundledDependencies": ["@generated/foo"]
}
```

## Fail

```js
var _ = require('lodash');
import _ from 'lodash';

import react from 'react';

/* eslint import-x/no-extraneous-dependencies: ["error", {"devDependencies": false}] */
import test from 'ava';
var test = require('ava');

/* eslint import-x/no-extraneous-dependencies: ["error", {"optionalDependencies": false}] */
import isArray from 'lodash.isarray';
var isArray = require('lodash.isarray');

/* eslint import-x/no-extraneous-dependencies: ["error", {"bundledDependencies": false}] */
import foo from '"@generated/foo"';
var foo = require('"@generated/foo"');

/* eslint import-x/no-extraneous-dependencies: ["error", {"includeInternal": true}] */
import foo from './foo';
var foo = require('./foo');

/* eslint import-x/no-extraneous-dependencies: ["error", {"includeTypes": true}] */
import type { MyType } from 'foo';
```

## Pass

```js
// Builtin and internal modules are fine
var path = require('path');
var foo = require('./foo');

import test from 'ava';
import find from 'lodash.find';
import isArray from 'lodash.isarray';
import foo from '"@generated/foo"';
import type { MyType } from 'foo';

/* eslint import-x/no-extraneous-dependencies: ["error", {"peerDependencies": true}] */
import react from 'react';
```

## When Not To Use It

If you do not have a `package.json` file in your project.
