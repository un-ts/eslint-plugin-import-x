# eslint-plugin-import-x

## 4.20.6

### Patch Changes

- [#744](https://github.com/un-ts/eslint-plugin-import-x/pull/744) [`0a9a7ac`](https://github.com/un-ts/eslint-plugin-import-x/commit/0a9a7aca8387b7aff182816c3546e342a635b44f) Thanks [@jomylak](https://github.com/jomylak)! - fix(consistent-type-specifier-style): don't write a syntax error when `prefer-inline` fixes Flow's `import type Foo, { Bar }`

- [#751](https://github.com/un-ts/eslint-plugin-import-x/pull/751) [`c8dd0e0`](https://github.com/un-ts/eslint-plugin-import-x/commit/c8dd0e0bb4259310bc679a0af6478ba994b79a19) Thanks [@himavanthkar](https://github.com/himavanthkar)! - fix(default): with `esModuleInterop` or `allowSyntheticDefaultImports`, don't report `import mysql from 'mysql2'`, a package whose declaration file only re-exports other files

- [#729](https://github.com/un-ts/eslint-plugin-import-x/pull/729) [`48c6630`](https://github.com/un-ts/eslint-plugin-import-x/commit/48c6630ea75f2fd449b7dfc45884092dd428048d) Thanks [@prem22k](https://github.com/prem22k)! - fix(no-deprecated): report a deprecated import used as a computed key

- [#736](https://github.com/un-ts/eslint-plugin-import-x/pull/736) [`6b2b03d`](https://github.com/un-ts/eslint-plugin-import-x/commit/6b2b03d5e9e95069565e96cd705a1d71949d2117) Thanks [@jomylak](https://github.com/jomylak)! - fix(dynamic-import-chunkname): don't ask for a chunk name on an import with `webpackIgnore: true`

- [#749](https://github.com/un-ts/eslint-plugin-import-x/pull/749) [`2f9e0d7`](https://github.com/un-ts/eslint-plugin-import-x/commit/2f9e0d7bb5bce6c4d30ce85cc86db49a0c116c4a) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(named, namespace, default): know the names in an `export { … }` list of an `export =` namespace, such as `BannerPlugin` of `webpack`

- [#733](https://github.com/un-ts/eslint-plugin-import-x/pull/733) [`54cd304`](https://github.com/un-ts/eslint-plugin-import-x/commit/54cd304ddea95887ea83db8b29ee16b6dafef704) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(named, namespace): don't report members of a variable or class exported with `export =` and merged with a namespace, such as `map` of `@types/lodash`

- [#731](https://github.com/un-ts/eslint-plugin-import-x/pull/731) [`d02e872`](https://github.com/un-ts/eslint-plugin-import-x/commit/d02e8720aad51ec66828621b02bf34b49906ffc2) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(export): don't report a name that several `export *` get from the same declaration

- [#747](https://github.com/un-ts/eslint-plugin-import-x/pull/747) [`44ff997`](https://github.com/un-ts/eslint-plugin-import-x/commit/44ff997dec45d13fe47d206139a6b0691de6faf7) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(export): don't report a name that several `export *` get from one variable, function or class that its module exports under different names

- [#757](https://github.com/un-ts/eslint-plugin-import-x/pull/757) [`c659150`](https://github.com/un-ts/eslint-plugin-import-x/commit/c65915090106042e5a52f91c1f2ba26652416323) Thanks [@xcscxr](https://github.com/xcscxr)! - fix(extensions): don't ask for an extension that the config forbids when an import resolves to a declaration file

- [#758](https://github.com/un-ts/eslint-plugin-import-x/pull/758) [`cbb9f29`](https://github.com/un-ts/eslint-plugin-import-x/commit/cbb9f29067da923c9946d73a2253c394f4782fa9) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(named): with the `commonjs` option, don't crash on a destructured call that isn't `require("…")`, and ignore computed keys

- [#732](https://github.com/un-ts/eslint-plugin-import-x/pull/732) [`25076cd`](https://github.com/un-ts/eslint-plugin-import-x/commit/25076cdc8702afcd2cd93a34acb27fe734a62ce1) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(namespace, export): don't report CommonJS files that use a dynamic `import()`, such as `prettier`

- [#741](https://github.com/un-ts/eslint-plugin-import-x/pull/741) [`7112a6c`](https://github.com/un-ts/eslint-plugin-import-x/commit/7112a6ccb7e0028a7c9c733fe13b6ae10d149194) Thanks [@jomylak](https://github.com/jomylak)! - fix(no-absolute-path): don't rewrite a path that is not a file on disk, such as Vite's `/vite.svg`

- [#728](https://github.com/un-ts/eslint-plugin-import-x/pull/728) [`cfb2f0b`](https://github.com/un-ts/eslint-plugin-import-x/commit/cfb2f0bf44324f47a12901d058d1ca81de871bf8) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(no-commonjs): ignore `require` declared in the file, such as `const require = createRequire(import.meta.url)`

- [#743](https://github.com/un-ts/eslint-plugin-import-x/pull/743) [`fb76f7d`](https://github.com/un-ts/eslint-plugin-import-x/commit/fb76f7d248b51f9d3aecae3f1e0e7efcc15891a6) Thanks [@jomylak](https://github.com/jomylak)! - fix(no-duplicates): don't merge Flow's `import typeof` with value or `import type` imports

- [#755](https://github.com/un-ts/eslint-plugin-import-x/pull/755) [`daf819b`](https://github.com/un-ts/eslint-plugin-import-x/commit/daf819bc95c1928370a6d0134d0e6fb5ddbbcc73) Thanks [@conorbronsdon](https://github.com/conorbronsdon)! - fix(no-duplicates): don't crash with `prefer-inline` on value or Flow `typeof` imports when TypeScript isn't installed, or with a prerelease of TypeScript

- [#759](https://github.com/un-ts/eslint-plugin-import-x/pull/759) [`f5af31a`](https://github.com/un-ts/eslint-plugin-import-x/commit/f5af31a6e277c311e8d8dc977e2ced5f336b9628) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(no-import-module-exports): only report `module.exports` and `exports`, not other `module` properties such as `module.hot`

- [#727](https://github.com/un-ts/eslint-plugin-import-x/pull/727) [`29a1d72`](https://github.com/un-ts/eslint-plugin-import-x/commit/29a1d72ca27ed00f123c39955ecbd3f2e4da3172) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(no-import-module-exports): ignore `import type` and Flow's `import typeof`, which are erased at runtime

- [#760](https://github.com/un-ts/eslint-plugin-import-x/pull/760) [`de453af`](https://github.com/un-ts/eslint-plugin-import-x/commit/de453af603e5dc0659e7bcc4c0cd8928ba04f338) Thanks [@baevm](https://github.com/baevm)! - perf(no-internal-modules): cache compiled glob matchers by pattern across files

- [#735](https://github.com/un-ts/eslint-plugin-import-x/pull/735) [`4e3bf21`](https://github.com/un-ts/eslint-plugin-import-x/commit/4e3bf214e5c1da6feefc00442884d399af1a3c1e) Thanks [@jomylak](https://github.com/jomylak)! - fix(no-named-export): don't report `export {}`, which exports nothing

- [#748](https://github.com/un-ts/eslint-plugin-import-x/pull/748) [`0e9f753`](https://github.com/un-ts/eslint-plugin-import-x/commit/0e9f7535d0a488da89614b166604eff2324c5c77) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(no-namespace): ignore `import defer * as ns`, which can't import names

- [#740](https://github.com/un-ts/eslint-plugin-import-x/pull/740) [`bb3efcd`](https://github.com/un-ts/eslint-plugin-import-x/commit/bb3efcd990f526d807dabc29bf606fa99c35cb3d) Thanks [@jomylak](https://github.com/jomylak)! - fix(no-nodejs-modules): ignore type-only imports and exports of Node.js builtin modules

- [#737](https://github.com/un-ts/eslint-plugin-import-x/pull/737) [`05d4ec4`](https://github.com/un-ts/eslint-plugin-import-x/commit/05d4ec4a89f4de9a59cc05360b8dc2bc8f93b6a9) Thanks [@jomylak](https://github.com/jomylak)! - fix(order): don't move a CommonJS export before another one that its value reads, such as `exports.a = exports.b`

- [#746](https://github.com/un-ts/eslint-plugin-import-x/pull/746) [`34682c4`](https://github.com/un-ts/eslint-plugin-import-x/commit/34682c409b7af3805a7acc32407cea979d682c39) Thanks [@jomylak](https://github.com/jomylak)! - fix(order): don't move `require('redis').createClient(config.redis)` before the import that declares `config`

- [#745](https://github.com/un-ts/eslint-plugin-import-x/pull/745) [`5a7d03b`](https://github.com/un-ts/eslint-plugin-import-x/commit/5a7d03b50a8b385ec48bb75cf46629653b77acef) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(export, namespace, named): don't report missing names when an `export *` leads to a module that can't be analyzed, such as a CommonJS file or a Node built-in

- [#752](https://github.com/un-ts/eslint-plugin-import-x/pull/752) [`8d64b79`](https://github.com/un-ts/eslint-plugin-import-x/commit/8d64b79c3203862f2a18cb41e2f0973dd6d7d903) Thanks [@himavanthkar](https://github.com/himavanthkar)! - fix(no-useless-path-segments): with `noUselessIndex`, don't shorten `../index` to `..` when that leads to another file, such as the `main` of a `package.json` in that directory

- [#763](https://github.com/un-ts/eslint-plugin-import-x/pull/763) [`a418794`](https://github.com/un-ts/eslint-plugin-import-x/commit/a418794f88cd89240e84eb77c9c0aa16c78dd6da) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(no-useless-path-segments): don't shorten `..` when `main` of `package.json` sends it to a file in the current directory and the shorter path leads elsewhere

## 4.20.5

### Patch Changes

- [#724](https://github.com/un-ts/eslint-plugin-import-x/pull/724) [`3c25cc6`](https://github.com/un-ts/eslint-plugin-import-x/commit/3c25cc605d46ec2d730679797c2983ee6a86ef70) Thanks [@liao-hao](https://github.com/liao-hao)! - fix(no-extraneous-dependencies): check the resolved `@types/*` package for imports in TypeScript declaration files

- [#726](https://github.com/un-ts/eslint-plugin-import-x/pull/726) [`74e7386`](https://github.com/un-ts/eslint-plugin-import-x/commit/74e73864d957da2ffa4fc8d64a0db8b591959f07) Thanks [@xcscxr](https://github.com/xcscxr)! - fix(default): don't report `import React from 'react'` when tsconfig turns on `allowSyntheticDefaultImports`, directly or through `moduleResolution: "bundler"`, without `esModuleInterop`

- [#725](https://github.com/un-ts/eslint-plugin-import-x/pull/725) [`0e06af2`](https://github.com/un-ts/eslint-plugin-import-x/commit/0e06af269b876770c4468bd9fb601721bdc3443e) Thanks [@metraflaxtech-png](https://github.com/metraflaxtech-png)! - fix(no-empty-named-blocks): preserve a default import binding named `from` or `type` when removing an empty named block

- [#704](https://github.com/un-ts/eslint-plugin-import-x/pull/704) [`1e81503`](https://github.com/un-ts/eslint-plugin-import-x/commit/1e81503a29842c8439d0fe74f225c1d60051881e) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(avoid-re-export-all, group-exports, no-anonymous-default-export, no-default-export, no-named-export, no-unused-modules, prefer-default-export): ignore `export` statements inside TypeScript `namespace` and `declare module` blocks, which don't export from the linted file

- [#720](https://github.com/un-ts/eslint-plugin-import-x/pull/720) [`c0de059`](https://github.com/un-ts/eslint-plugin-import-x/commit/c0de05957f26c4765315e1ff8efa4f6a9294bc1c) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(first): ignore TypeScript import aliases such as `import Foo = ns.Foo`, which the autofix could move above the namespace they refer to

- [#701](https://github.com/un-ts/eslint-plugin-import-x/pull/701) [`eb6572f`](https://github.com/un-ts/eslint-plugin-import-x/commit/eb6572f9cd1ea7da6679eaaf39146345da88379f) Thanks [@thekhegay](https://github.com/thekhegay)! - perf: hash each settings, parser options and parser object once per run instead of on every resolve

- [#710](https://github.com/un-ts/eslint-plugin-import-x/pull/710) [`9490c5d`](https://github.com/un-ts/eslint-plugin-import-x/commit/9490c5db92539e750b1a711882fef115d7a6e1b9) Thanks [@JounQin](https://github.com/JounQin)! - fix(namespace, no-named-as-default-member, no-deprecated, no-namespace): handle JSX tag names and members

- [#700](https://github.com/un-ts/eslint-plugin-import-x/pull/700) [`c9d928e`](https://github.com/un-ts/eslint-plugin-import-x/commit/c9d928e11225551267b86eae58b13edeb2250e80) Thanks [@thekhegay](https://github.com/thekhegay)! - perf: load `eslint-import-resolver-node` only when the built-in node resolver can't resolve an import

- [#709](https://github.com/un-ts/eslint-plugin-import-x/pull/709) [`8c1ef39`](https://github.com/un-ts/eslint-plugin-import-x/commit/8c1ef393c24fced73764932eb178e02c592125f6) Thanks [@acolasso](https://github.com/acolasso)! - fix(namespace): ignore JSX elements that use a variable shadowing the namespace

- [#721](https://github.com/un-ts/eslint-plugin-import-x/pull/721) [`101bda8`](https://github.com/un-ts/eslint-plugin-import-x/commit/101bda8b3e9795f62d78b9c1939d288c09f95155) Thanks [@AbrarKhan009](https://github.com/AbrarKhan009)! - fix(newline-after-import): ignore `require()` calls inside a class body, such as `static image = require('./logo.png')`

- [#713](https://github.com/un-ts/eslint-plugin-import-x/pull/713) [`8549a75`](https://github.com/un-ts/eslint-plugin-import-x/commit/8549a75eecf6cbe4a8ce4c8117f15f9d00dbcfef) Thanks [@acolasso](https://github.com/acolasso)! - fix(no-commonjs): ignore `exports` and `module` declared in the file

- [#715](https://github.com/un-ts/eslint-plugin-import-x/pull/715) [`6318b72`](https://github.com/un-ts/eslint-plugin-import-x/commit/6318b72fdb9add6a089eb84f19c138959c923499) Thanks [@KyleOps](https://github.com/KyleOps)! - perf(no-cycle): with `ignoreExternal`, resolve only bare and scoped specifiers, and each of them once per linted file

- [#707](https://github.com/un-ts/eslint-plugin-import-x/pull/707) [`dd6e1ba`](https://github.com/un-ts/eslint-plugin-import-x/commit/dd6e1ba85b46f7ec198b243005e6b767b677fab1) Thanks [@Tommkruix](https://github.com/Tommkruix)! - fix(no-cycle): report an import whose cycle runs through a module that an earlier import in the same file already walked, and one that a `maxDepth`-limited search reached too deep

- [#711](https://github.com/un-ts/eslint-plugin-import-x/pull/711) [`76d94a8`](https://github.com/un-ts/eslint-plugin-import-x/commit/76d94a87afa3e0724ec7f9371c63b9225f650eca) Thanks [@Kelpy2004](https://github.com/Kelpy2004)! - fix(no-duplicates): keep comments out of inline `type` markers and avoid extra commas for comments after trailing commas

- [#698](https://github.com/un-ts/eslint-plugin-import-x/pull/698) [`243c0f4`](https://github.com/un-ts/eslint-plugin-import-x/commit/243c0f4003cde22ae9af59aee898d799f37ea892) Thanks [@APX403](https://github.com/APX403)! - fix(no-duplicates): don't merge imports whose query strings differ, since a query such as Vite's `?raw` can make a bundler load something else

- [#705](https://github.com/un-ts/eslint-plugin-import-x/pull/705) [`d9fd2ec`](https://github.com/un-ts/eslint-plugin-import-x/commit/d9fd2ec898b6eca237ba93ec7b97e3337ce64237) Thanks [@acolasso](https://github.com/acolasso)! - fix(no-named-as-default-member): ignore variables that shadow the import and computed keys

- [#708](https://github.com/un-ts/eslint-plugin-import-x/pull/708) [`2e10ecf`](https://github.com/un-ts/eslint-plugin-import-x/commit/2e10ecf6d312db3c88a9d186df3a6e52ce9ce15b) Thanks [@mekkyz](https://github.com/mekkyz)! - fix(no-namespace): don't crash on TypeScript files linted with `sourceType: 'commonjs'` or `'script'`, or when an interface with the name of the namespace comes before the import

- [#714](https://github.com/un-ts/eslint-plugin-import-x/pull/714) [`bd3ee18`](https://github.com/un-ts/eslint-plugin-import-x/commit/bd3ee1846e5a325fdc7414bb11cfa47eed84a1f3) Thanks [@DaniilPak](https://github.com/DaniilPak)! - fix(order): don't add blank lines after a declaration of several requires, such as `var a = require('a'), b = require('./b')`, on every `--fix`

- [#699](https://github.com/un-ts/eslint-plugin-import-x/pull/699) [`f4b8590`](https://github.com/un-ts/eslint-plugin-import-x/commit/f4b8590eeb0f5a8da770740df709f456fd1ea03e) Thanks [@thekhegay](https://github.com/thekhegay)! - perf: look up the package path once per linted file instead of once per import

- [#719](https://github.com/un-ts/eslint-plugin-import-x/pull/719) [`ecb7498`](https://github.com/un-ts/eslint-plugin-import-x/commit/ecb749856552b0a028c24f2e43286cb21ebcd72b) Thanks [@TyronXBL](https://github.com/TyronXBL)! - fix(prefer-default-export): don't report a file that only exports types with `export type { Foo }` or `export { type Foo }`

- [#700](https://github.com/un-ts/eslint-plugin-import-x/pull/700) [`c9d928e`](https://github.com/un-ts/eslint-plugin-import-x/commit/c9d928e11225551267b86eae58b13edeb2250e80) Thanks [@thekhegay](https://github.com/thekhegay)! - fix: don't load resolvers disabled with `false` in the `import-x/resolver` setting

- [#712](https://github.com/un-ts/eslint-plugin-import-x/pull/712) [`cc16730`](https://github.com/un-ts/eslint-plugin-import-x/commit/cc16730ed3c50fb8a94003e947a6ff7bad6d09a1) Thanks [@Kelpy2004](https://github.com/Kelpy2004)! - fix(consistent-type-specifier-style): don't delete comments when hoisting type specifiers

## 4.20.4

### Patch Changes

- [#696](https://github.com/un-ts/eslint-plugin-import-x/pull/696) [`b40073e`](https://github.com/un-ts/eslint-plugin-import-x/commit/b40073ef19673f797285882d64ff786e62a9f725) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(dynamic-import-chunkname): accept a `webpackExports` array with a single name, and export names containing `$`

- [#695](https://github.com/un-ts/eslint-plugin-import-x/pull/695) [`545d841`](https://github.com/un-ts/eslint-plugin-import-x/commit/545d841def4607ad0cb7f8683a3cee7ed9829b47) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(max-dependencies): count `require()` calls, dynamic `import()` and value re-exports with `ignoreTypeImports`, and ignore Flow `import typeof` and inline type imports/exports as type-only

- [#692](https://github.com/un-ts/eslint-plugin-import-x/pull/692) [`8fad07f`](https://github.com/un-ts/eslint-plugin-import-x/commit/8fad07fb4e1445c88e9893c1a0fff06342de1db4) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(namespace): treat a computed key in destructuring (`const { [key]: value } = ns`) as a computed reference, check nested destructuring patterns with defaults, and report the full namespace path for nested computed member references

- [#688](https://github.com/un-ts/eslint-plugin-import-x/pull/688) [`76c5f7d`](https://github.com/un-ts/eslint-plugin-import-x/commit/76c5f7d2d7cc7d679a02e9cc8ab560a7d48abdd3) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(no-duplicates): with `prefer-inline`, keep a side-effect import next to type imports, and write valid syntax when merging a default import into `import type`

- [#689](https://github.com/un-ts/eslint-plugin-import-x/pull/689) [`c49d3fe`](https://github.com/un-ts/eslint-plugin-import-x/commit/c49d3fee848d51201c0590c7eb9ecdee688552fc) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(no-unused-modules): apply `ignoreUnusedTypeExports` to `export type { T }`, `export { type T }`, `export { T }` of type bindings and `export default interface`

- [#694](https://github.com/un-ts/eslint-plugin-import-x/pull/694) [`fe81244`](https://github.com/un-ts/eslint-plugin-import-x/commit/fe812442ddf8d4e93b4991535ac1b1f319f7574d) Thanks [@APX403](https://github.com/APX403)! - fix(order): only move a CommonJS export sorted by `named` past other exports, so the fix no longer moves it above the code it uses

- [#693](https://github.com/un-ts/eslint-plugin-import-x/pull/693) [`5b09426`](https://github.com/un-ts/eslint-plugin-import-x/commit/5b09426eeebf47abfefc8f12f108b59c58341396) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(core): re-check memoized export answers when only a dependency changes, so a long-running process (an editor server) no longer keeps answers derived from a re-exported file's old content

## 4.20.3

### Patch Changes

- [#686](https://github.com/un-ts/eslint-plugin-import-x/pull/686) [`f19512f`](https://github.com/un-ts/eslint-plugin-import-x/commit/f19512f79e68cf8895c7c1a06a49dda59c530e72) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix: count TypeScript `export import a = b` and `export import a = require('b')` as exports of `a`

- [#685](https://github.com/un-ts/eslint-plugin-import-x/pull/685) [`36ec146`](https://github.com/un-ts/eslint-plugin-import-x/commit/36ec146ffce229d2aacc60b3f91c1e0204dccafc) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(prefer-default-export): count `export * as ns from` as one named export instead of skipping the file

## 4.20.2

### Patch Changes

- [#682](https://github.com/un-ts/eslint-plugin-import-x/pull/682) [`263a04e`](https://github.com/un-ts/eslint-plugin-import-x/commit/263a04e4f7fa1ce30a2c09ebac26dbfe7e525fc4) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(avoid-barrel-files): count each name a destructuring declaration binds as a declaration

- [#684](https://github.com/un-ts/eslint-plugin-import-x/pull/684) [`e6eeb3d`](https://github.com/un-ts/eslint-plugin-import-x/commit/e6eeb3d865009b31e93e2ffff4d205d5e3829aee) Thanks [@sikhunit10](https://github.com/sikhunit10)! - fix(export): report a name exported by `export * as X from` that is also exported another way

- [#681](https://github.com/un-ts/eslint-plugin-import-x/pull/681) [`447d8d1`](https://github.com/un-ts/eslint-plugin-import-x/commit/447d8d1ae98fc8a7915cc3eff2a7756baa773c9d) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(avoid-barrel-files): don't treat a default-exported object of literal values as a barrel

## 4.20.1

### Patch Changes

- [#677](https://github.com/un-ts/eslint-plugin-import-x/pull/677) [`500f33c`](https://github.com/un-ts/eslint-plugin-import-x/commit/500f33cfc5b9de6b409d8a98118cf53925774767) Thanks [@JounQin](https://github.com/JounQin)! - `@typescript-eslint/types` is no longer a dependency: AST node type checks compare node type strings, and the remaining `TSESTree` type imports now come from the existing optional `@typescript-eslint/utils` peer.

- [#675](https://github.com/un-ts/eslint-plugin-import-x/pull/675) [`7509fa1`](https://github.com/un-ts/eslint-plugin-import-x/commit/7509fa18f70a0d98844a06b24c9e97b06364178a) Thanks [@JounQin](https://github.com/JounQin)! - Fix `no-internal-modules` to match dot segments in resolved paths (for example a worktree under `.dsh`) by passing `dot: true` to `Minimatch`.

## 4.20.0

### Minor Changes

- [#671](https://github.com/un-ts/eslint-plugin-import-x/pull/671) [`a72f554`](https://github.com/un-ts/eslint-plugin-import-x/commit/a72f55429c8b8077ce9afbda6e19faa036cb814e) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(order): add `forceFix` option to move `import` declarations past other code and unassigned imports

### Patch Changes

- [#673](https://github.com/un-ts/eslint-plugin-import-x/pull/673) [`fd205b5`](https://github.com/un-ts/eslint-plugin-import-x/commit/fd205b566077955e1ef0ee910fb9fcd36b967962) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(no-useless-path-segments): report `index` with an extension that is not configured, such as `./foo/index.vue`, when the resolver maps `./foo` to the same file

## 4.19.1

### Patch Changes

- [#662](https://github.com/un-ts/eslint-plugin-import-x/pull/662) [`8583ceb`](https://github.com/un-ts/eslint-plugin-import-x/commit/8583cebdd586397467c0d55d708e3e79aa560f02) Thanks [@itisrmk](https://github.com/itisrmk)! - fix(no-extraneous-dependencies, no-self-package-import, no-import-module-exports, no-unassigned-import): match file globs against paths inside folders whose name starts with a dot

- [#667](https://github.com/un-ts/eslint-plugin-import-x/pull/667) [`65aaaaf`](https://github.com/un-ts/eslint-plugin-import-x/commit/65aaaafe4578bdd83e1ab7dde7a0f2c8e9a4141a) Thanks [@thekhegay](https://github.com/thekhegay)! - fix: use the new node resolver when a `node` module beside `package.json` is not a resolver, instead of failing every import

- [#670](https://github.com/un-ts/eslint-plugin-import-x/pull/670) [`c4454fd`](https://github.com/un-ts/eslint-plugin-import-x/commit/c4454fd79824d982332760ace9201faae9949b41) Thanks [@bardrop](https://github.com/bardrop)! - fix(no-import-module-exports): look up `module` and `exports` from the scope where they are used, so a variable or parameter with that name elsewhere in the file no longer hides a real `module.exports`, and a variable declared in the file is not taken as CommonJS

- [#638](https://github.com/un-ts/eslint-plugin-import-x/pull/638) [`7190aaf`](https://github.com/un-ts/eslint-plugin-import-x/commit/7190aaf5aaf080880d4e55053431856547ec53c9) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(order): keep line breaks when the fix moves an import that shares its line with another statement

- [#635](https://github.com/un-ts/eslint-plugin-import-x/pull/635) [`5498a3d`](https://github.com/un-ts/eslint-plugin-import-x/commit/5498a3d176797b7512e028979e679ee0e3193de3) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(order): move the comments directly above an import, such as `// @ts-expect-error`, with the import

- [#668](https://github.com/un-ts/eslint-plugin-import-x/pull/668) [`98a57ba`](https://github.com/un-ts/eslint-plugin-import-x/commit/98a57ba38841457dc8a719a633d592f245db1af1) Thanks [@goul4rt](https://github.com/goul4rt)! - fix(prefer-default-export): count exports correctly for array destructuring holes (`export const [, a] = x`) and nested patterns behind a default or rest (`export const [{ a, b } = {}] = x`)

- [#661](https://github.com/un-ts/eslint-plugin-import-x/pull/661) [`8277214`](https://github.com/un-ts/eslint-plugin-import-x/commit/8277214b60a52793d8ba7a25588ea9dc9ce379ff) Thanks [@itisrmk](https://github.com/itisrmk)! - fix: treat a file as a possible module when `export`/`import` follows a closing block comment, `}` or `)` on the same line

- [#665](https://github.com/un-ts/eslint-plugin-import-x/pull/665) [`c294b88`](https://github.com/un-ts/eslint-plugin-import-x/commit/c294b88dae2918fe29cdfb197ca4618accde1490) Thanks [@JounQin](https://github.com/JounQin)! - fix: detect a module whose `import` binds a name that starts with `$` or a non-ASCII character, such as `import $ from 'jquery'`

## 4.19.0

### Minor Changes

- [#617](https://github.com/un-ts/eslint-plugin-import-x/pull/617) [`b9754a9`](https://github.com/un-ts/eslint-plugin-import-x/commit/b9754a9e261b38b116d68833dd1457ffa547d9f3) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(consistent-type-specifier-style): add `prefer-top-level-if-only-type-imports` option

- [#640](https://github.com/un-ts/eslint-plugin-import-x/pull/640) [`db3333c`](https://github.com/un-ts/eslint-plugin-import-x/commit/db3333cc82aa49f31eaccf4b181fe434e05eda3b) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(export): check the members exported by declarations of one namespace together, and let interfaces of one name merge

- [#632](https://github.com/un-ts/eslint-plugin-import-x/pull/632) [`42224c2`](https://github.com/un-ts/eslint-plugin-import-x/commit/42224c27891e9943bfb6a88f366165a5b173b42c) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(namespace): check heritage clauses against JSDoc `@typedef` and `@callback` names of local non-TypeScript modules

- [#653](https://github.com/un-ts/eslint-plugin-import-x/pull/653) [`b325bc7`](https://github.com/un-ts/eslint-plugin-import-x/commit/b325bc72f9a60a92c96ee663dfe9b2bbba9340e9) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(no-cycle): add `includeTypes` option to report cycles through type-only imports and re-exports

- [#616](https://github.com/un-ts/eslint-plugin-import-x/pull/616) [`3b37ef7`](https://github.com/un-ts/eslint-plugin-import-x/commit/3b37ef77d3ecf4629c8e80ba98407a4419d51abe) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(no-duplicates): add `considerReexports` option to report and merge repeated named re-exports from the same module

- [#628](https://github.com/un-ts/eslint-plugin-import-x/pull/628) [`5d7dc58`](https://github.com/un-ts/eslint-plugin-import-x/commit/5d7dc5865eca657230026aaa1bc1e0427a9ef130) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(no-extraneous-dependencies): add `transitiveDependencies` option to allow packages that a declared metapackage brings in

- [#623](https://github.com/un-ts/eslint-plugin-import-x/pull/623) [`6fd3ccb`](https://github.com/un-ts/eslint-plugin-import-x/commit/6fd3ccbebe9d08d0f7b9015ad3dff806ae4ac42f) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(no-relative-parent-imports): add `maxLevels` option to allow imports up to a number of parent directories

- [#625](https://github.com/un-ts/eslint-plugin-import-x/pull/625) [`3bc592e`](https://github.com/un-ts/eslint-plugin-import-x/commit/3bc592ef9b5e9cc453bc3dc977974271d8ba39f0) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(no-relative-parent-imports): add `ignorePrivateImports` option to skip subpath imports declared in `package.json` `imports`

- [#597](https://github.com/un-ts/eslint-plugin-import-x/pull/597) [`0ec4d59`](https://github.com/un-ts/eslint-plugin-import-x/commit/0ec4d599faf20ec09a3071232fac275360db9dcb) Thanks [@RClaudiuM](https://github.com/RClaudiuM)! - feat: add `no-self-package-import` rule to forbid a package from importing itself through its own `exports` map

- [#610](https://github.com/un-ts/eslint-plugin-import-x/pull/610) [`efd9228`](https://github.com/un-ts/eslint-plugin-import-x/commit/efd9228ac38b821cd01c0d91a8a6c886f331e6ef) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(no-unresolved): add `includeTypes` option to check type-only imports and exports

- [#619](https://github.com/un-ts/eslint-plugin-import-x/pull/619) [`ad03322`](https://github.com/un-ts/eslint-plugin-import-x/commit/ad03322564e44f9aea4946c2a834b8ccd1d8ec4d) Thanks [@thekhegay](https://github.com/thekhegay)! - feat(no-unused-modules): list files without `FileEnumerator`, so the rule works with flat config without an eslintrc and on ESLint 10. Note: on ESLint 10 the rule was a no-op before and now reports, and `suppressMissingFileEnumeratorAPIWarning` is deprecated and has no effect

- [#629](https://github.com/un-ts/eslint-plugin-import-x/pull/629) [`54f117b`](https://github.com/un-ts/eslint-plugin-import-x/commit/54f117ba6a1beac29aa1e03ae2f4ca60be851dbf) Thanks [@thekhegay](https://github.com/thekhegay)! - feat: add `import-x/parsers-next` setting that lists parser instances with the file extensions they parse, entries for the same extension are tried in order as fallbacks

- [#596](https://github.com/un-ts/eslint-plugin-import-x/pull/596) [`9afcfd9`](https://github.com/un-ts/eslint-plugin-import-x/commit/9afcfd9f17461524dfca536fa5597fc349731072) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - feat(no-useless-path-segments): report a useless `/index` in aliased imports of local files when `noUselessIndex` is enabled

- [#654](https://github.com/un-ts/eslint-plugin-import-x/pull/654) [`488c874`](https://github.com/un-ts/eslint-plugin-import-x/commit/488c8747d2a3dd96604d22d7ff88c9418706b401) Thanks [@thekhegay](https://github.com/thekhegay)! - feat: add `no-self-import` to the `recommended` config as a warning

- [#620](https://github.com/un-ts/eslint-plugin-import-x/pull/620) [`57f0024`](https://github.com/un-ts/eslint-plugin-import-x/commit/57f0024245c664b0f2d50c197146386809e9e3c2) Thanks [@thekhegay](https://github.com/thekhegay)! - consistent-type-specifier-style: add `top-level` and `inline` option aliases for `prefer-top-level` and `prefer-inline`

- [#634](https://github.com/un-ts/eslint-plugin-import-x/pull/634) [`5996d63`](https://github.com/un-ts/eslint-plugin-import-x/commit/5996d6322b87d53e6774c2149076af96844d51f5) Thanks [@SchroederSteffen](https://github.com/SchroederSteffen)! - feat(deps): add `@typescript-eslint/parser` as optional peer dependency

### Patch Changes

- [#613](https://github.com/un-ts/eslint-plugin-import-x/pull/613) [`66d3ca6`](https://github.com/un-ts/eslint-plugin-import-x/commit/66d3ca6e0363d604d9c5c9065dadcedaaac70e5f) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump `unrs-resolver` to `v1.13.0`

- [#618](https://github.com/un-ts/eslint-plugin-import-x/pull/618) [`23b3214`](https://github.com/un-ts/eslint-plugin-import-x/commit/23b321437c0bb6ccb900cf7fde125005e1d70fee) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(default): do not report default imports of files that only use dynamic `import()` and may be CommonJS, keep reporting `.mjs`, `.mts` and `type: module` files

- [#648](https://github.com/un-ts/eslint-plugin-import-x/pull/648) [`7eb388a`](https://github.com/un-ts/eslint-plugin-import-x/commit/7eb388af7e79678ab12d32afbca729666f63d2f7) Thanks [@anubhavlal07](https://github.com/anubhavlal07)! - fix(no-default-export, no-named-export): treat `export * as default from` as a default export

- [#651](https://github.com/un-ts/eslint-plugin-import-x/pull/651) [`d2641e8`](https://github.com/un-ts/eslint-plugin-import-x/commit/d2641e8ea4f20e6baca079beeb9e2d9fce627973) Thanks [@bardrop](https://github.com/bardrop)! - fix(exports-last): treat TypeScript `export =` and `export as namespace` as exports

- [#637](https://github.com/un-ts/eslint-plugin-import-x/pull/637) [`edb69dd`](https://github.com/un-ts/eslint-plugin-import-x/commit/edb69dd93338a5de786e426ec7ff85acd9226c1e) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(extensions): stop inferring an extension for an extensionless import of a declaration file that has no runtime file with that extension next to it, such as `jsx` for `#types/graphql` resolving to `types/graphql.d.ts`.

- [#659](https://github.com/un-ts/eslint-plugin-import-x/pull/659) [`c2015f6`](https://github.com/un-ts/eslint-plugin-import-x/commit/c2015f669379096b3c30bb66c7cfff1758e1b9b8) Thanks [@JounQin](https://github.com/JounQin)! - fix(extensions): don't report a missing extension when the resolved target has no extension and no runtime file to carry one

- [#656](https://github.com/un-ts/eslint-plugin-import-x/pull/656) [`e349170`](https://github.com/un-ts/eslint-plugin-import-x/commit/e3491701d5ea398ecd2e3c05889c85095c09b305) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(first): skip MDX front matter (`MDYaml`, `MDToml` from `eslint-mdx`) before the first import, and move imports after it, not before

- [#614](https://github.com/un-ts/eslint-plugin-import-x/pull/614) [`80cea17`](https://github.com/un-ts/eslint-plugin-import-x/commit/80cea171ed04b6c3fdea68ef2547671236241d11) Thanks [@JounQin](https://github.com/JounQin)! - fix(no-rename-default): derive the default export name from a parenthesized assignment, e.g. `export default (Foo = function () {})`, which is how prettier v3.9 formats such defaults

- [#631](https://github.com/un-ts/eslint-plugin-import-x/pull/631) [`b2e6f08`](https://github.com/un-ts/eslint-plugin-import-x/commit/b2e6f0869050d2d873a80aa3f9bbc59698f832cf) Thanks [@thekhegay](https://github.com/thekhegay)! - fix: classify a resolved path correctly when the linted file is reached through a symlink

- [#624](https://github.com/un-ts/eslint-plugin-import-x/pull/624) [`0398562`](https://github.com/un-ts/eslint-plugin-import-x/commit/039856216302c8937649860fc87de30c68e47c95) Thanks [@thekhegay](https://github.com/thekhegay)! - fix: match `ignore` patterns with `g` or `y` flags against every import, not only every other one

- [#622](https://github.com/un-ts/eslint-plugin-import-x/pull/622) [`110a135`](https://github.com/un-ts/eslint-plugin-import-x/commit/110a1357f9597e4a929ec96f11ede0ab5692a303) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(newline-after-import): count empty lines before a statement's leading `;` in semicolon-free code

- [#653](https://github.com/un-ts/eslint-plugin-import-x/pull/653) [`b325bc7`](https://github.com/un-ts/eslint-plugin-import-x/commit/b325bc72f9a60a92c96ee663dfe9b2bbba9340e9) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-cycle): ignore type-only re-exports such as `export type { Foo } from` when the cycle starts in the linted file

- [#627](https://github.com/un-ts/eslint-plugin-import-x/pull/627) [`9257464`](https://github.com/un-ts/eslint-plugin-import-x/commit/9257464f993b4abda94081be09baad5ed38ac8c9) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-duplicates): treat entry points that share one declaration file but have their own `declare module` blocks, like `svelte` and `svelte/transition`, as different modules

- [#647](https://github.com/un-ts/eslint-plugin-import-x/pull/647) [`deebda9`](https://github.com/un-ts/eslint-plugin-import-x/commit/deebda9125910daf970e241fa4199b3fec644897) Thanks [@bardrop](https://github.com/bardrop)! - fix(no-duplicates): don't merge a later import into a side-effect import like `import './setup'`, since `order` could then move it and run the module later

- [#643](https://github.com/un-ts/eslint-plugin-import-x/pull/643) [`8117fd1`](https://github.com/un-ts/eslint-plugin-import-x/commit/8117fd1e85ddee976db4c1db3cfefa0453212754) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-duplicates): keep the whole first import in the fix range, so `@typescript-eslint/consistent-type-imports` cannot turn merged value imports type-only in the same pass

- [#646](https://github.com/un-ts/eslint-plugin-import-x/pull/646) [`253ff7b`](https://github.com/un-ts/eslint-plugin-import-x/commit/253ff7b26dcaed262de33ee9458f6561e5c326cb) Thanks [@shivangithaker-0510](https://github.com/shivangithaker-0510)! - fix(no-empty-named-blocks): ignore the import attributes block, so `import Default from 'mod' with {}` is no longer reported and broken by the fix, and `import 'mod' with {}` no longer crashes the rule

- [#626](https://github.com/un-ts/eslint-plugin-import-x/pull/626) [`1a70ac8`](https://github.com/un-ts/eslint-plugin-import-x/commit/1a70ac849d43532f2cebd9ee8658d9f2bc876105) Thanks [@bardrop](https://github.com/bardrop)! - fix(no-restricted-paths): resolve glob `except` patterns against `basePath`, like `target` and `from`

- [#650](https://github.com/un-ts/eslint-plugin-import-x/pull/650) [`8188e1e`](https://github.com/un-ts/eslint-plugin-import-x/commit/8188e1ebbfd1d97ded9323228b9a3a47b1ff4833) Thanks [@thekhegay](https://github.com/thekhegay)! - fix: drop `docs.recommended` from rules that are not in the `recommended` config

- [#660](https://github.com/un-ts/eslint-plugin-import-x/pull/660) [`4819264`](https://github.com/un-ts/eslint-plugin-import-x/commit/481926408894fe0a4b0d92cf718da241517178ca) Thanks [@JounQin](https://github.com/JounQin)! - fix(deps): bump `eslint-import-context` to v0.2.2

## 4.18.1

### Patch Changes

- [#599](https://github.com/un-ts/eslint-plugin-import-x/pull/599) [`d9c8a4e`](https://github.com/un-ts/eslint-plugin-import-x/commit/d9c8a4efc64ba719b0698fef7fd867bcc434c0e6) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(core): don't load the optional `@typescript-eslint/utils` peer at runtime, so the plugin loads again without it

- [#604](https://github.com/un-ts/eslint-plugin-import-x/pull/604) [`28779e0`](https://github.com/un-ts/eslint-plugin-import-x/commit/28779e094ccbcb634f7ef0ac8e892fce07817eff) Thanks [@gilbarbara](https://github.com/gilbarbara)! - fix(extensions): stop requiring a `js` alias on extensionless imports that resolve to a file whose extension is `never`, such as `.ts` with `{ js: 'always', ts: 'never' }`.

- [#600](https://github.com/un-ts/eslint-plugin-import-x/pull/600) [`6172d1d`](https://github.com/un-ts/eslint-plugin-import-x/commit/6172d1dc68d7e31f184d208ea40e24c5b9f661e1) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(first): the autofix puts imports above the decorators of `@dec() export class` and on their own line when they have no semicolon, it could leave code that doesn't parse in both cases

## 4.18.0

### Minor Changes

- [#520](https://github.com/un-ts/eslint-plugin-import-x/pull/520) [`802441c`](https://github.com/un-ts/eslint-plugin-import-x/commit/802441c40eb4b630850011390dcc0236e73b1e0d) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Add a `checkSelfReference` option to the `extensions` rule. When set, a package's import of its own subpath export (e.g. `pkg/sub` from inside `pkg`) is treated as a package import, so `ignorePackages` applies to it.

- [#403](https://github.com/un-ts/eslint-plugin-import-x/pull/403) [`f4d0a4b`](https://github.com/un-ts/eslint-plugin-import-x/commit/f4d0a4b5927d7386a9a889c9581499d5e9ae7417) Thanks [@Zamiell](https://github.com/Zamiell)! - `extensions`: when an import has no extension and cannot be resolved as-is, try the extensions configured as `always` in `pattern` and use the unique one that resolves for the fix or suggestion. If several resolve, report the missing extension without guessing. When no extension can be determined automatically, explain that in the `missing` message instead of only reporting a bare missing extension.

- [#572](https://github.com/un-ts/eslint-plugin-import-x/pull/572) [`fc17206`](https://github.com/un-ts/eslint-plugin-import-x/commit/fc17206adca43658dae08f127e54ea8f5d201623) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - feat(no-duplicates): add a `whitelist` option listing entry points that share one declaration file but are different modules, such as `svelte` and `svelte/easing`

- [#504](https://github.com/un-ts/eslint-plugin-import-x/pull/504) [`f10dcc4`](https://github.com/un-ts/eslint-plugin-import-x/commit/f10dcc4a8250d432b47453cabe1f28af60a4c298) Thanks [@morgan-coded](https://github.com/morgan-coded)! - Add a `"top"` mode to the `order` rule's `warnOnUnassignedImports` option for requiring no-specifier ESM imports before assigned imports.

- [#502](https://github.com/un-ts/eslint-plugin-import-x/pull/502) [`9c85ced`](https://github.com/un-ts/eslint-plugin-import-x/commit/9c85ced6cb65536a598e3ae4228f4e5b5eb867bf) Thanks [@SukkaW](https://github.com/SukkaW)! - Rewrite the module analysis core for performance boosts. The speedup depends on your project, and we expect no performance regression in any setup — if you measure one, please report it.

  Rules like `named`, `default`, `namespace`, `no-cycle`, `no-deprecated`, and many more, need to know what the modules you import actually export. Until now, answering that meant running the full ESLint parser over every one of those files — including everything you pull in from `node_modules`.

  That core has been rewritten:
  - Plain JavaScript is now read with [`es-module-lexer`](https://github.com/guybedford/es-module-lexer) instead of being parsed. Anything it can't read faithfully — TypeScript, JSX, Flow — still goes through the ESLint parser exactly as before.
  - Analysis is lazy. Much of the work now happens when a rule actually asks for it, so enabling one rule no longer pays for what the others would have needed.
  - Results are cached and shared between rules.

  **There are no breaking changes: no configuration changes are needed, and no behavior changes are intended.** Every rule should report exactly what it reported before, with one known exception: an imported plain JavaScript file that has a syntax error no longer gets a "Parse errors in imported module" report. ESLint still reports the syntax error when it lints that file itself. The full test suite passes, but there could be some edge cases. If a rule starts reporting something it didn't before, or stops reporting something it should, please open an issue with a minimum reproduction — bug reports on this are very welcome.

- [#456](https://github.com/un-ts/eslint-plugin-import-x/pull/456) [`7b78aae`](https://github.com/un-ts/eslint-plugin-import-x/commit/7b78aae85bf85b7bc793a9254166c6cc73fd2e27) Thanks [@43081j](https://github.com/43081j)! - Add four barrel file detection rules ported from `eslint-plugin-barrel-files`: `avoid-barrel-files`, `avoid-importing-barrel-files`, `avoid-namespace-import` and `avoid-re-export-all`.

  `avoid-importing-barrel-files` checks every runtime way a module can be referenced — static imports, re-exports (`export … from`, `export * from`, `export * as ns from`), dynamic `import()` and CommonJS `require()` — with type-only statements exempt.

- [#157](https://github.com/un-ts/eslint-plugin-import-x/pull/157) [`89cfe42`](https://github.com/un-ts/eslint-plugin-import-x/commit/89cfe424d1cb37c4ada195ddbebe90260b7108cf) Thanks [@Zamiell](https://github.com/Zamiell)! - feat(no-rename-default): accept names derived from bare package paths and add a `whitelist` option for modules that mangle their default export names

### Patch Changes

- [#562](https://github.com/un-ts/eslint-plugin-import-x/pull/562) [`7cbe683`](https://github.com/un-ts/eslint-plugin-import-x/commit/7cbe683d228ed2baf88fe6307e2544f17d00af7d) Thanks [@JounQin](https://github.com/JounQin)! - perf(avoid-importing-barrel-files): skip the surface parse for a dependency that cannot be a barrel

  The rule sizes the runtime module graph behind every imported target, and a
  target only becomes a candidate once its export count passes
  `amountOfExportsToConsiderModuleAsBarrel`. A lexer-analyzed module already
  reports its export entries, so a count at or below the threshold settles the
  question without producing the exact export/declaration surface — one parse
  saved per small plain-JS dependency.

  Anything es-module-lexer does not read faithfully still goes through the parser,
  and a module whose source declares a default export is never ruled out: the
  properties of `export default { … }` are exports no entry count can see (a
  `default` that `esModuleInterop` synthesizes does not count).

  A declarator that binds no name — `export const {} = obj`, `export const
{ a: {} } = obj` — is no longer counted as an export by the barrel surface: it
  exports nothing, and counting it made the surface disagree with the lexer's
  entry count.

- [#568](https://github.com/un-ts/eslint-plugin-import-x/pull/568) [`225a5aa`](https://github.com/un-ts/eslint-plugin-import-x/commit/225a5aae4ef876e0cdd8c9b966178714efd2dc8e) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Fix `no-extraneous-dependencies` telling you to add a package that is already in `devDependencies` or `optionalDependencies` when its import resolves through `@types/*`

- [#579](https://github.com/un-ts/eslint-plugin-import-x/pull/579) [`db16385`](https://github.com/un-ts/eslint-plugin-import-x/commit/db16385a7f234186148a4fbaa515b63c79faee9b) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(core): keep the size of `settings` out of module and resolver cache keys

  Every key held the full `stableHash` text of `settings`, `parserOptions` and the parser. One large value in shared `settings`, like a custom alphabet from `eslint-plugin-perfectionist`, was copied into each key on every resolve, so `no-cycle` and any other rule that resolves imports could run out of memory. Keys now hold a short id per distinct hash.

- [#309](https://github.com/un-ts/eslint-plugin-import-x/pull/309) [`4b9ea02`](https://github.com/un-ts/eslint-plugin-import-x/commit/4b9ea02026781c4f1afd40859fb30a43722b4258) Thanks [@remcohaszing](https://github.com/remcohaszing)! - Allow packages to import themselves in `import-x/no-extraneous-dependencies` when the `exports` field is defined in `package.json`; importing a package's own name without `exports` is reported by the new `selfImport` message.

- [#565](https://github.com/un-ts/eslint-plugin-import-x/pull/565) [`3d0f5a9`](https://github.com/un-ts/eslint-plugin-import-x/commit/3d0f5a91583483a5c83e085b96420dda6c2d961e) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(namespace, no-deprecated): don't report members of a parameter that shadows a namespace import when the namespace is also used in the same scope, e.g. in a type annotation

- [#539](https://github.com/un-ts/eslint-plugin-import-x/pull/539) [`bb7b18b`](https://github.com/un-ts/eslint-plugin-import-x/commit/bb7b18b7885233699430f207cbcdd86bae7cdb87) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - chore(deps): upgrade `es-module-lexer` from v2 to v3. The v3 API is a complete redesign using discriminated union types (`StaticImport | DynamicImport | ImportMetaRef` for imports, `DirectExport | Reexport | ReexportAll` for exports) replacing numeric `d` fields and short property names. The lexer route now resolves `export { x }` where `x` comes from a non-namespace import as a reexport rather than an own export, which is more semantically accurate.

- [#566](https://github.com/un-ts/eslint-plugin-import-x/pull/566) [`4c66c87`](https://github.com/un-ts/eslint-plugin-import-x/commit/4c66c87332858df44ce9668b6666213e4e8acff0) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(export): don't report a namespace that only declares types as a duplicate of a value with the same name

- [#536](https://github.com/un-ts/eslint-plugin-import-x/pull/536) [`db674b5`](https://github.com/un-ts/eslint-plugin-import-x/commit/db674b5aed81ec8aad7d59d9dc895df7fc92eaa1) Thanks [@SukkaW](https://github.com/SukkaW)! - fix(export): check types and values separately

  `export type * from` only re-exports types, so it no longer conflicts with a value export of the same name, and a type reached through `export *` no longer conflicts with a value. Duplicate types among re-exports are now reported, as are a type-only export and a value export of the same name, and ambient function overloads that clash with another export. String-literal export names such as `"type:Foo"` are no longer mistaken for type exports. Fixes [#414](https://github.com/un-ts/eslint-plugin-import-x/issues/414).

- [#594](https://github.com/un-ts/eslint-plugin-import-x/pull/594) [`0c82c7e`](https://github.com/un-ts/eslint-plugin-import-x/commit/0c82c7e0f8bb8c5a5212fe2339539fe372ebecdd) Thanks [@i1stG](https://github.com/i1stG)! - fix(extensions): resolve directory imports to their index file in autofixes and suggestions, and only offer rewrites of resolved imports that point back to the same file.

- [#571](https://github.com/un-ts/eslint-plugin-import-x/pull/571) [`2bc321d`](https://github.com/un-ts/eslint-plugin-import-x/commit/2bc321dd56eb886857201689bab35b62006cdacd) Thanks [@TonyTech404](https://github.com/TonyTech404)! - Fix the `extensions` rule treating an extension alias as a missing extension. An import such as `./foo.js` that the resolver maps to `foo.ts` now keeps its own extension instead of being reported as missing `ts` and autofixed to `./foo.js.ts`. The `pattern` extension inference also recognizes an extension alias, so an extensionless `./foo` that resolves that way is fixed to `./foo.js`. The inference only accepts a candidate that resolves to the same file, and an ambiguous result is reported without a fix. Type-only imports and exports (including inline `type` specifiers) are ignored before the extension branches, so an aliased `.js` specifier is preserved when `checkTypeImports` is off.

- [#512](https://github.com/un-ts/eslint-plugin-import-x/pull/512) [`42dba04`](https://github.com/un-ts/eslint-plugin-import-x/commit/42dba0465ff440f1d1660608af322c390d0dcc0b) Thanks [@LeulTew](https://github.com/LeulTew)! - fix(extensions): honor `pathGroupOverrides` when no `pattern`, `ignorePackages`, or `checkTypeImports` option is provided.

- [#575](https://github.com/un-ts/eslint-plugin-import-x/pull/575) [`27112d6`](https://github.com/un-ts/eslint-plugin-import-x/commit/27112d671a78f1c6adfc6cd919bd06a9998993bc) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix: keep trailing comments and line-scoped directives with their targets. `first` inserts moved imports right after the directive/statement, before any trailing comment, and withholds the autofix for the whole group when a moved import has comments. `newline-after-import` inserts the blank before a single-line trailing comment (or after a multi-line one), so third-party directives such as `prettier-ignore` keep their target. Both rules share the `getTrailingComments` util.

- [#555](https://github.com/un-ts/eslint-plugin-import-x/pull/555) [`27876f2`](https://github.com/un-ts/eslint-plugin-import-x/commit/27876f2496556882be69245f3d85e5ea6c2f9a25) Thanks [@JounQin](https://github.com/JounQin)! - perf(core): memoize `getExportKind` per module and name

  Rules ask for an export kind once per imported specifier and once per
  namespace member access. Without a memo, every lookup re-walks all `export *`
  paths and re-resolves each target; on a 100-star barrel, 2,000 namespace
  member accesses took ~5.7 s instead of ~0.1 s. Answers are cached per
  `(module, name, typeOnly)`, so the type-only and value answers stay
  independent.

- [#519](https://github.com/un-ts/eslint-plugin-import-x/pull/519) [`f6a66a0`](https://github.com/un-ts/eslint-plugin-import-x/commit/f6a66a01b56381d2bdf4ba87aba978479d475958) Thanks [@Cherry](https://github.com/Cherry)! - perf: cache legacy resolver lookups per directory instead of re-resolving the resolver package on every import resolution.

- [#570](https://github.com/un-ts/eslint-plugin-import-x/pull/570) [`7254048`](https://github.com/un-ts/eslint-plugin-import-x/commit/72540485d12bea99039f30a636ace9ab8ce84ead) Thanks [@devon-scythe](https://github.com/devon-scythe)! - fix: support minimatch v9/v10/v11 and drop makeRe

  minimatch v11 is the only release line with the fix for GHSA-g3hv-75wg-m249.
  It removes `makeRe()`, so `no-internal-modules` now matches its `allow` and
  `forbid` globs with `Minimatch#match`.

- [#535](https://github.com/un-ts/eslint-plugin-import-x/pull/535) [`66632ec`](https://github.com/un-ts/eslint-plugin-import-x/commit/66632ec8738256c9df07b74849219e5a56f7ed0a) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(core): send a `.js` file to the AST route when es-module-lexer cannot read one of its exports. On the lexer fast path, an export the lexer does not read was dropped from the module's export set as soon as the file had any export it did read, so `hasExport`/`getExportNames` — and `named`, `namespace`, `default`, `no-named-as-default` with them — reported the name as missing. The lexer route now keeps only the declaration heads whose exported names are read faithfully by es-module-lexer v3 (`default`, `{`, `*`, `function`, `class`, `const`, `let`, `var`) and bails on every unrecognised head as a conservative fallback, including `module`, `using`, `await using`, `@dec class`, `abstract class`, `declare`, `enum`, `const enum`, `namespace`, and `interface` (v3 reads those, but they are not yet in the whitelist).

- [#534](https://github.com/un-ts/eslint-plugin-import-x/pull/534) [`595f2d7`](https://github.com/un-ts/eslint-plugin-import-x/commit/595f2d730f0a647f7a2a26fbb23680651f4ba753) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(module-visitor): treat `import x = require('y')` as a module reference, so every rule built on `moduleVisitor` (`no-unresolved`, `no-cycle`, `extensions`, `no-extraneous-dependencies`, `no-restricted-paths`, `no-absolute-path`, …) sees the specifier. `export import x = require('y')` was missed too, because its `ExportNamedDeclaration` has a `null` source. `no-cycle` and `avoid-importing-barrel-files` keep ignoring the type-only form, `import type x = require('y')`

- [#556](https://github.com/un-ts/eslint-plugin-import-x/pull/556) [`19ff6c5`](https://github.com/un-ts/eslint-plugin-import-x/commit/19ff6c5006ba5f1213366b20fa6ee0af07aa69b0) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(namespace): report member access in decorator expressions by walking up to the enclosing module scope.

- [#567](https://github.com/un-ts/eslint-plugin-import-x/pull/567) [`b2afa70`](https://github.com/un-ts/eslint-plugin-import-x/commit/b2afa70f839137b9b27e053b751389b3d1ea8226) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(namespace): don't report a heritage clause that names a type from a module resolved to JavaScript, which has no types to check against.

- [#526](https://github.com/un-ts/eslint-plugin-import-x/pull/526) [`8f4f6b9`](https://github.com/un-ts/eslint-plugin-import-x/commit/8f4f6b9922146d93168b1d17cd87c767659399f2) Thanks [@JounQin](https://github.com/JounQin)! - fix: count `export * as ns from '…'` as a runtime dependency in the module analysis core

  `export * as ns from 'x'` loads `x` at runtime, but both `ModuleInfo` construction paths omitted the edge, so graph traversal — and `avoid-importing-barrel-files` in particular — could undercount the modules an import pulls in. The namespace export metadata is unchanged, and `export type * as ns from` stays type-only. Fixes [#525](https://github.com/un-ts/eslint-plugin-import-x/issues/525).

- [#541](https://github.com/un-ts/eslint-plugin-import-x/pull/541) [`bbd0026`](https://github.com/un-ts/eslint-plugin-import-x/commit/bbd0026366bd4d1d19a9546450901e0d98c5f2a6) Thanks [@MFA-G](https://github.com/MFA-G)! - fix(namespace): report members exported only as types

  A name exported only as a type (`export type Foo`, `export interface Foo`, `export type { Foo }`, `export type * from`) is erased at runtime, so accessing it as a member of an imported namespace (`ns.Foo`, `const { Foo } = ns`, `<ns.Foo />`) is now reported. Classes, enums and names that are both a type and a value are still accepted, and unresolvable names still fail open. Fixes [#540](https://github.com/un-ts/eslint-plugin-import-x/issues/540).

- [#543](https://github.com/un-ts/eslint-plugin-import-x/pull/543) [`35fc9bf`](https://github.com/un-ts/eslint-plugin-import-x/commit/35fc9bf6f3fa069b578f9fbf8f5652428ca3cd18) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(newline-after-import): ignore comments between two imports when `considerComments` is enabled, matching `eslint-plugin-import`.

- [#577](https://github.com/un-ts/eslint-plugin-import-x/pull/577) [`5169813`](https://github.com/un-ts/eslint-plugin-import-x/commit/516981368694ddcad9f3e13ab239f39e7d77dcf4) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(newline-after-import): treat a comment on the import's own line as part of the import

  With `considerComments`, a trailing comment such as `import a from 'a' // why`
  was taken as the comment after the import, so the rule reported even with an
  empty line before the next statement. The autofix also inserted the new lines
  between the import and its trailing comment, moving the comment onto its own
  line. Both now skip comments that start on the statement's last line.

  The fix is withheld when any trailing comment is a line-scoped directive
  (`eslint-disable-next-line`, `@ts-ignore`, `@ts-expect-error`), so the directive
  keeps its target, and comments inside the following statement no longer satisfy
  the blank-line check.

- [#591](https://github.com/un-ts/eslint-plugin-import-x/pull/591) [`65ea15c`](https://github.com/un-ts/eslint-plugin-import-x/commit/65ea15c3201688543356b10ef23b79eed624072a) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(no-absolute-path): prefix `./` when the fixed path starts with a dot directory such as `.config/`, which would otherwise turn into a package import

- [#507](https://github.com/un-ts/eslint-plugin-import-x/pull/507) [`aa1071d`](https://github.com/un-ts/eslint-plugin-import-x/commit/aa1071d6eff519364a35573647c07593aec2da80) Thanks [@BridgeAR](https://github.com/BridgeAR)! - Reduce `no-cycle` CPU usage for converging dependency graphs.

- [#518](https://github.com/un-ts/eslint-plugin-import-x/pull/518) [`c45cfb9`](https://github.com/un-ts/eslint-plugin-import-x/commit/c45cfb9757c19e7e38dfeb40d1b4b701b22378b5) Thanks [@wimvanschandevijl](https://github.com/wimvanschandevijl)! - fix(no-cycle): `allowUnsafeDynamicCyclicDependency` no longer hides static-only cycles that happen to sit in the same module as an unrelated dynamic import

  Previously, `no-cycle`'s traversal bailed out of a module's **entire** remaining import list as soon as it found one path where any declaration was dynamic - `return` rather than `continue` inside the loop over `m.imports`. That meant:
  - a purely static cycle declared _after_ an unrelated dynamic import earlier in the same file went unreported, and
  - a path imported both statically and dynamically (the static declaration on its own closing a real cycle) was skipped entirely, because "any declaration to this path is dynamic" discarded the static declaration too.

  Both are now handled per-declaration: only the dynamic declarations for a path are dropped when `allowUnsafeDynamicCyclicDependency` is set, and only that one path is skipped when nothing traversable remains - the module's other, unrelated import paths (and any static declaration to the very same path) are still checked. See [#515](https://github.com/un-ts/eslint-plugin-import-x/issues/515) for the repro that found this.

- [#538](https://github.com/un-ts/eslint-plugin-import-x/pull/538) [`b6a674b`](https://github.com/un-ts/eslint-plugin-import-x/commit/b6a674b235327bede9e598ba2a60dfa23a5e103c) Thanks [@b84330808](https://github.com/b84330808)! - fix(no-cycle): report cycles through side-effect imports such as `import './foo'` and `import {} from './foo'`. They have no specifiers, so they were skipped as if they were type-only imports. The unambiguous-module prefilter also recognizes them now, so a file whose only module syntax is a side-effect import is analyzed on the AST route too, as it already was on the lexer route

- [#585](https://github.com/un-ts/eslint-plugin-import-x/pull/585) [`8777312`](https://github.com/un-ts/eslint-plugin-import-x/commit/87773128953307a62ca21b3eb87bc8008ce5bb1d) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-duplicates): do not treat commas inside comments as specifier separators in the autofix

- [#581](https://github.com/un-ts/eslint-plugin-import-x/pull/581) [`76e97db`](https://github.com/un-ts/eslint-plugin-import-x/commit/76e97db501b31ff52c35683ff3f7c31640ab6b0c) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-duplicates): imports of one path with different attributes are not duplicates, and the autofix no longer drops an attribute, mistakes the braces of `with {...}` for the braces of the specifiers, or takes a `resolution-mode` import out of `import type`

- [#584](https://github.com/un-ts/eslint-plugin-import-x/pull/584) [`85c1b88`](https://github.com/un-ts/eslint-plugin-import-x/commit/85c1b880a79ad12b110ad86a37c4ad3384f86357) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-duplicates): remove extra whitespace before the closing brace when merging import specifiers

- [#522](https://github.com/un-ts/eslint-plugin-import-x/pull/522) [`56b1c48`](https://github.com/un-ts/eslint-plugin-import-x/commit/56b1c48d4b94bb62c4d2d330b6af53fb5160e67b) Thanks [@giaBaoJS](https://github.com/giaBaoJS)! - fix(no-duplicates): the autofix no longer drops `x` when merging `import { x }` into an import of `x as y`, and `prefer-inline` no longer turns the `from` keyword or an alias into `type ...` when the first import is `import type { ... }`

- [#546](https://github.com/un-ts/eslint-plugin-import-x/pull/546) [`1eb95b0`](https://github.com/un-ts/eslint-plugin-import-x/commit/1eb95b0dd6f94a9a43f130b2f5028ff0e3571736) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-duplicates): report a module imported twice with `import type * as`, as it already does for `import * as` and `import type x`

- [#548](https://github.com/un-ts/eslint-plugin-import-x/pull/548) [`d565b2f`](https://github.com/un-ts/eslint-plugin-import-x/commit/d565b2f03e6088910f62b7b3fc02b31f807de94f) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-duplicates): without `prefer-inline`, the autofix moves inline `type` specifiers into the `import type { ... }` of the same module and leaves the value specifiers in their own import, instead of merging both into one import that is invalid or changes which specifiers are type-only.

- [#574](https://github.com/un-ts/eslint-plugin-import-x/pull/574) [`2fd859d`](https://github.com/un-ts/eslint-plugin-import-x/commit/2fd859d788ededd33e302c86e9af8d0b5256786d) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(no-empty-named-blocks): use the reported import's tokens in the side-effect suggestion

  The suggestion looked up `import` and `from` in the whole file, so an earlier import with a `from` clause, like `import a from 'a'`, supplied the tokens and the suggestion left the code unchanged. Earlier side-effect imports have no `from` and weren't affected.

- [#547](https://github.com/un-ts/eslint-plugin-import-x/pull/547) [`3598430`](https://github.com/un-ts/eslint-plugin-import-x/commit/3598430c17e472c600d24ea8cecb1b44e9803c7f) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-extraneous-dependencies): report the runtime package instead of its `@types/*` package when an import resolves to type definitions, matching `eslint-plugin-import`. A `@types/*` package in `dependencies` no longer counts as a declaration of its runtime package, and `whitelist` accepts either name. A type-only import checked with `includeTypes` still needs only the `@types/*` package.

- [#571](https://github.com/un-ts/eslint-plugin-import-x/pull/571) [`2bc321d`](https://github.com/un-ts/eslint-plugin-import-x/commit/2bc321dd56eb886857201689bab35b62006cdacd) Thanks [@TonyTech404](https://github.com/TonyTech404)! - fix(no-extraneous-dependencies): ignore inline type-only export specifiers when `verifyTypeImports` is off, as inline type imports already are

- [#580](https://github.com/un-ts/eslint-plugin-import-x/pull/580) [`059ca92`](https://github.com/un-ts/eslint-plugin-import-x/commit/059ca92f81812b91161e35f66d0debfadbcd33a1) Thanks [@thekhegay](https://github.com/thekhegay)! - fix: ignore type-only named exports for `no-named-as-default` and `no-named-as-default-member`

- [#573](https://github.com/un-ts/eslint-plugin-import-x/pull/573) [`a3553f3`](https://github.com/un-ts/eslint-plugin-import-x/commit/a3553f3cc069430dc852d17b030f673f4af1bc34) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(no-namespace): don't autofix computed member access on the namespace

  `foo[key]` was fixed as if it were `foo.key`, importing an export named `key` and dropping the lookup, `list[foo]` was rewritten the same way, and `foo[1]` produced `import { 1 }`, which doesn't parse. All of them keep the namespace import now, and the rule still reports them.

- [#561](https://github.com/un-ts/eslint-plugin-import-x/pull/561) [`981ada8`](https://github.com/un-ts/eslint-plugin-import-x/commit/981ada8afdab6cf49d991754ab8beef5b1e82697) Thanks [@wleeaf](https://github.com/wleeaf)! - fix(no-namespace): check all enclosing scopes for name conflicts in the autofix

  The autofix only looked at the innermost scope of each `ns.name` reference and its parent for names that would shadow the new import, so a variable declared further out (or an undeclared global used elsewhere in the module) changed what the rewritten reference pointed to. It also turned `ns.default` and `ns['some-key']` into named imports that aren't valid syntax; those are now reported without a fix.

- [#582](https://github.com/un-ts/eslint-plugin-import-x/pull/582) [`47c5419`](https://github.com/un-ts/eslint-plugin-import-x/commit/47c54191d72cd3a0c2b401cba84f5d4864b187ba) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(no-namespace): don't crash or write broken code on members named like `Object.prototype` ones, e.g. `_.toString`

- [#583](https://github.com/un-ts/eslint-plugin-import-x/pull/583) [`2538093`](https://github.com/un-ts/eslint-plugin-import-x/commit/253809325713a3d009f2feceafca4594243b3068) Thanks [@thekhegay](https://github.com/thekhegay)! - fix: don't crash with `The "path" argument must be of type string` when there is no `package.json` above the linted file. The directory ESLint runs in stands in for the root of the package, and `no-extraneous-dependencies` without `packageDir` lints nothing, as its documentation says

- [#560](https://github.com/un-ts/eslint-plugin-import-x/pull/560) [`4afef66`](https://github.com/un-ts/eslint-plugin-import-x/commit/4afef6638e8ebed86063ae0fa05e050be6c4b4a1) Thanks [@wleeaf](https://github.com/wleeaf)! - fix(no-relative-packages): keep the imported path when suggesting the package import

  The suggested package import was built from the directory of the resolved file plus the last segment of the import path. An extensionless import of a file named like its package directory (`../bar/src/bar`) became `bar/src`, which resolves to another module, and a directory import (`../bar/src`) became `bar/src/src`. The suffix is now taken from the resolved file below the package root: explicit import extensions are preserved, extensionless imports omit the resolved extension, directory index files collapse back to the directory, and `.d.ts` targets drop the `.d` marker. If the package name itself resolves to the original module, it is preferred (for example `../node_modules/nested-main` becomes `nested-main`). The autofix is only offered when the suggested package path resolves back to the original module; otherwise the rule reports without suggesting that path. Packages reached through symlinks (pnpm, workspaces) therefore keep their package name and path.

- [#524](https://github.com/un-ts/eslint-plugin-import-x/pull/524) [`2384a48`](https://github.com/un-ts/eslint-plugin-import-x/commit/2384a483d78b40d9c5258e9ad9b866a418244fcc) Thanks [@giaBaoJS](https://github.com/giaBaoJS)! - fix(no-unused-modules): `missingExports` no longer reports "No exports found" for a file whose only exports are `export * from` declarations, and `unusedExports` now checks `export * as ns from` as the export `ns` and counts its source module as namespace imported

- [#533](https://github.com/un-ts/eslint-plugin-import-x/pull/533) [`6ffa22e`](https://github.com/un-ts/eslint-plugin-import-x/commit/6ffa22ee19d78f2407a3a71e77be5bc0d5a33b3e) Thanks [@giaBaoJS](https://github.com/giaBaoJS)! - fix(no-unused-modules): exports named `ImportDefaultSpecifier`, `ImportNamespaceSpecifier` or `ExportAllDeclaration` no longer collide with the rule's internal bookkeeping keys, and `import { default as x }` now counts as a use of the default export

- [#593](https://github.com/un-ts/eslint-plugin-import-x/pull/593) [`9144c94`](https://github.com/un-ts/eslint-plugin-import-x/commit/9144c9477432738997c3051dc47987e60be2a245) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(order): move all out of order imports of a block in one fix, so one `--fix` is enough for a block with more than 10 of them

- [#544](https://github.com/un-ts/eslint-plugin-import-x/pull/544) [`1a2bf7a`](https://github.com/un-ts/eslint-plugin-import-x/commit/1a2bf7a7fde91069ed8f40f86bc8a0432f7cac15) Thanks [@thekhegay](https://github.com/thekhegay)! - fix(order): compare statement indexes as numbers, so the autofix no longer moves an import across a non-import statement when the indexes sort differently as strings, such as 2 and 10.

- [#517](https://github.com/un-ts/eslint-plugin-import-x/pull/517) [`d6808bd`](https://github.com/un-ts/eslint-plugin-import-x/commit/d6808bd4c83d281d748626a1b6aed587f2623040) Thanks [@Cherry](https://github.com/Cherry)! - fix(order): make the alphabetize comparator transitive, so parent imports now consistently sort before sibling imports in the same group (matching `eslint-plugin-import`) and results no longer depend on the Node version

- [#578](https://github.com/un-ts/eslint-plugin-import-x/pull/578) [`57729ae`](https://github.com/un-ts/eslint-plugin-import-x/commit/57729aecfc0d2232443ab47a168aa631141371a4) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(prefer-namespace-import): keep a namespace specifier when splitting the default import

  The autofix looked for `{` and `}` to find the other specifiers, so
  `import Foo, * as Bar from 'foo'` was rewritten into code that does not parse.
  It now takes the text between the comma after the default specifier and `from`,
  which also covers `* as Bar`.

- [#564](https://github.com/un-ts/eslint-plugin-import-x/pull/564) [`ba0b9f6`](https://github.com/un-ts/eslint-plugin-import-x/commit/ba0b9f68ac74030305f649d5b8e1a8d1b8d478a1) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(core): `declare namespace foo.bar.baz {}` behind `export = foo` now only adds `bar` to the module's exports. `baz` and the block's members were previously reported as direct exports, so `named` accepted `import { baz }` and `import { deep }`, and a qualified `declare module foo.qux {}` exposed its members too.

- [#482](https://github.com/un-ts/eslint-plugin-import-x/pull/482) [`53a88f3`](https://github.com/un-ts/eslint-plugin-import-x/commit/53a88f318071384d9c443a726ef3000dd9801a0d) Thanks [@B4nan](https://github.com/B4nan)! - Merge dependencies from the closest `package.json` in addition to `packageDir` in `no-extraneous-dependencies`, so workspace packages see the dependencies declared in their own manifest; `bundledDependencies` from every merged manifest are unioned instead of overwritten.

- [#492](https://github.com/un-ts/eslint-plugin-import-x/pull/492) [`9669829`](https://github.com/un-ts/eslint-plugin-import-x/commit/9669829e20b2d87af64359e51a8b28b9a2d4b4ed) Thanks [@andersk](https://github.com/andersk)! - Ignore TypeScript `namespace` members for `no-named-as-default`, `no-named-as-default-member` rules

- [#590](https://github.com/un-ts/eslint-plugin-import-x/pull/590) [`8c11eb7`](https://github.com/un-ts/eslint-plugin-import-x/commit/8c11eb7438fa0d0ebdf72e0f85bd64200347781b) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - fix(consistent-type-specifier-style): keep the quotes of a string specifier name, like `type "a-b" as AB`, when the `prefer-top-level` fix moves it into a new `import type`

## 4.17.1

### Patch Changes

- [#498](https://github.com/un-ts/eslint-plugin-import-x/pull/498) [`cf25a01`](https://github.com/un-ts/eslint-plugin-import-x/commit/cf25a01c08d75449aeae6c6b4ee2e2c9af774462) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(extensions): don't require an extension for package subpaths that resolve to a `.d.ts` (e.g. `vitest/config`)

## 4.17.0

### Minor Changes

- [#474](https://github.com/un-ts/eslint-plugin-import-x/pull/474) [`4b2c0c5`](https://github.com/un-ts/eslint-plugin-import-x/commit/4b2c0c50577ba5b38823fb6d2b1f7e0e2cb9b760) Thanks [@regseb](https://github.com/regseb)! - Support `RegExp` in the `import-x/ignore` setting and the `ignore` option of the `no-unresolved` rule.

### Patch Changes

- [#494](https://github.com/un-ts/eslint-plugin-import-x/pull/494) [`1c84235`](https://github.com/un-ts/eslint-plugin-import-x/commit/1c84235057e693f107352b2874c5e9bc6d974e75) Thanks [@morgan-coded](https://github.com/morgan-coded)! - Fixed `no-unresolved` crashing when case-sensitive path checks encounter `EACCES` or `EPERM` on an ancestor directory.

- [#481](https://github.com/un-ts/eslint-plugin-import-x/pull/481) [`3e13121`](https://github.com/un-ts/eslint-plugin-import-x/commit/3e131214f1a027858ce87d146576b243f6acad0c) Thanks [@B4nan](https://github.com/B4nan)! - fix: memoize legacyNodeResolve resolver to avoid native memory leak

- [#484](https://github.com/un-ts/eslint-plugin-import-x/pull/484) [`9a07009`](https://github.com/un-ts/eslint-plugin-import-x/commit/9a070094ac6e3c5891762acebe882281b022501d) Thanks [@sairus2k](https://github.com/sairus2k)! - Make the `extensions` rule check Node.js subpath imports (specifiers starting with `#`, e.g. `#utils/helper`). Previously `parsePath` treated a leading `#` as a URL hash fragment, so the rule skipped extension validation for these imports.

  Note: single-segment subpath imports without a slash (e.g. `#dep`) are still skipped by the existing external-root-module classification; fixing that is deferred to avoid expanding scope.

- [#468](https://github.com/un-ts/eslint-plugin-import-x/pull/468) [`240ed58`](https://github.com/un-ts/eslint-plugin-import-x/commit/240ed58cb3d699c5107af065d8482a5c902a2f95) Thanks [@silverwind](https://github.com/silverwind)! - Make `extensions` handle `.d.ts` correctly

- [#479](https://github.com/un-ts/eslint-plugin-import-x/pull/479) [`e3cc7e4`](https://github.com/un-ts/eslint-plugin-import-x/commit/e3cc7e458fe8440fdac291beba9f09ab216ec682) Thanks [@mrginglymus](https://github.com/mrginglymus)! - fix: strip querystrings and hash fragments when checking for file existence

- [#476](https://github.com/un-ts/eslint-plugin-import-x/pull/476) [`fce29b1`](https://github.com/un-ts/eslint-plugin-import-x/commit/fce29b1bb7c1f57f18beb5f0ac5636b14ab848dc) Thanks [@nbouvrette](https://github.com/nbouvrette)! - fix(deps): replace @package-json/types with an inline minimal type

## 4.16.2

### Patch Changes

- [#457](https://github.com/un-ts/eslint-plugin-import-x/pull/457) [`1da4043`](https://github.com/un-ts/eslint-plugin-import-x/commit/1da40431d2f0e53e2821d141b4be57a7b124f8d8) Thanks [@SukkaW](https://github.com/SukkaW)! - Make the `no-unused-modules` rule no-op on ESLint 10 or later for now before we can implement an alternative. A warning message about this behavior is added, and can be suppressed with the new `suppressMissingFileEnumeratorAPIWarning` rule option (`import-x/no-unused-modules: ['error', { suppressMissingFileEnumeratorAPIWarning: true }]`).

- [#450](https://github.com/un-ts/eslint-plugin-import-x/pull/450) [`a51be0f`](https://github.com/un-ts/eslint-plugin-import-x/commit/a51be0f1a5e3f72eed8fa33d409da51b2ac68932) Thanks [@andrewgaun](https://github.com/andrewgaun)! - fix(deps): Bumping minimatch _10_ version to avoid dependency with a critical vulnerability

  Updating the minimum `minimatch` _10_ version to _10.1.2_ which updates a dependency (@isaacs/brace-expansion) with a critical vulnerability. See <https://github.com/advisories/GHSA-7h2j-956f-4vf2>

- [#466](https://github.com/un-ts/eslint-plugin-import-x/pull/466) [`b669aca`](https://github.com/un-ts/eslint-plugin-import-x/commit/b669aca574daed016be55ab3310119bdea6c4d4f) Thanks [@SukkaW](https://github.com/SukkaW)! - Make `eslint-plugin-import-x` compatible with ESLint's `defineConfig`

- [#434](https://github.com/un-ts/eslint-plugin-import-x/pull/434) [`a3aae61`](https://github.com/un-ts/eslint-plugin-import-x/commit/a3aae6179f0a3417b46066dfe59b388865d1a2eb) Thanks [@stepankuzmin](https://github.com/stepankuzmin)! - fix(deps): replace type-fest with @package-json/types

  PackageJson types are imported in published declaration files (lib/rules/no-extraneous-dependencies.d.ts and lib/utils/read-pkg-up.d.ts), which causes TypeScript compilation errors for consumers who don't have skipLibCheck enabled. Replacing type-fest with the smaller @package-json/types package ensures the types are available to all consumers while reducing bundle size.

- [#458](https://github.com/un-ts/eslint-plugin-import-x/pull/458) [`60312ee`](https://github.com/un-ts/eslint-plugin-import-x/commit/60312eeb6f9c3ac28a94c5995ed43a95f6e77d2d) Thanks [@SukkaW](https://github.com/SukkaW)! - Bump peer deps version range to include ESLint 10 support

- [#443](https://github.com/un-ts/eslint-plugin-import-x/pull/443) [`b416a8a`](https://github.com/un-ts/eslint-plugin-import-x/commit/b416a8ac4efdef68e75dbf7dae8d3adbcb117d60) Thanks [@baevm](https://github.com/baevm)! - consistent-type-specifier-style: Add exception for TS resolution-mode import attributes

- [#454](https://github.com/un-ts/eslint-plugin-import-x/pull/454) [`d3f8d67`](https://github.com/un-ts/eslint-plugin-import-x/commit/d3f8d67781d17ebe2edfdab4014754fe2df5eede) Thanks [@SukkaW](https://github.com/SukkaW)! - First step toward ESLint 10 support:
  - `sourceType` determination now prefers `context.languageOptions` when possible
  - Ensure `context.parserOptions` no longer results in crashes with ESLint 10
  - Merge `getParser` and `getParserPath` implementations into one `getParserOrPath`

- [#406](https://github.com/un-ts/eslint-plugin-import-x/pull/406) [`d0a7816`](https://github.com/un-ts/eslint-plugin-import-x/commit/d0a78167791f41804e880356c9c69d7a45c4b45d) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(package): remove config and rules exports pointing to empty files

## 4.16.1

### Patch Changes

- [#399](https://github.com/un-ts/eslint-plugin-import-x/pull/399) [`33f07b4`](https://github.com/un-ts/eslint-plugin-import-x/commit/33f07b42a17813f8672e5f450eab68e9dffec67b) Thanks [@JounQin](https://github.com/JounQin)! - fix: should only use `context.physicalFilename` as fallback instead of main source

- [#400](https://github.com/un-ts/eslint-plugin-import-x/pull/400) [`34adb40`](https://github.com/un-ts/eslint-plugin-import-x/commit/34adb4025ef7bead7991752acf32ac3fd31ef16e) Thanks [@renovate](https://github.com/apps/renovate)! - chore(deps): bump `stable-hash-x` v0.2

## 4.16.0

### Minor Changes

- [#386](https://github.com/un-ts/eslint-plugin-import-x/pull/386) [`1c8b9ae`](https://github.com/un-ts/eslint-plugin-import-x/commit/1c8b9ae3a6f99f15d34c5be3d65d99582fba7c62) Thanks [@Rel1cx](https://github.com/Rel1cx) and [@JounQin](https://github.com/JounQin)! - feat: port [`react-x/prefer-react-namespace-import`](https://eslint-react.xyz/docs/rules/prefer-react-namespace-import) into `prefer-namespace-import`

### Patch Changes

- [#393](https://github.com/un-ts/eslint-plugin-import-x/pull/393) [`14cb948`](https://github.com/un-ts/eslint-plugin-import-x/commit/14cb9480c6c16806db21d0fa966e615ef3c1ecd7) Thanks [@lnhrdt](https://github.com/lnhrdt) and [@JounQin](https://github.com/JounQin)! - fix(extensions): always calculate `fix` option

- [#388](https://github.com/un-ts/eslint-plugin-import-x/pull/388) [`1089d9f`](https://github.com/un-ts/eslint-plugin-import-x/commit/1089d9ff44a49bbb6a23db54c8b4bef2478ee8c2) Thanks [@JounQin](https://github.com/JounQin)! - fix: take `context.cwd` into account for cache key

- [#390](https://github.com/un-ts/eslint-plugin-import-x/pull/390) [`8ca9272`](https://github.com/un-ts/eslint-plugin-import-x/commit/8ca92724e090ffdbdb660f308934a06affe095ce) Thanks [@JounQin](https://github.com/JounQin), [@scytacki](https://github.com/scytacki) and [@arcanis](https://github.com/arcanis)! - fix: pnp issue when used in a monorepo

## 4.15.2

### Patch Changes

- [#378](https://github.com/un-ts/eslint-plugin-import-x/pull/378) [`cdb95ba`](https://github.com/un-ts/eslint-plugin-import-x/commit/cdb95ba7799f2cdfd52dd123090fe10b6fd75415) Thanks [@error-four-o-four](https://github.com/error-four-o-four)! - chore: adopt new `deprecated: DeprecatedInfo` meta rule option

- [#383](https://github.com/un-ts/eslint-plugin-import-x/pull/383) [`738a7cf`](https://github.com/un-ts/eslint-plugin-import-x/commit/738a7cf5645742fab811b9bb916c7b08c2853526) Thanks [@JounQin](https://github.com/JounQin)! - fix: get npm client and install command correctly

- [#382](https://github.com/un-ts/eslint-plugin-import-x/pull/382) [`d536756`](https://github.com/un-ts/eslint-plugin-import-x/commit/d5367564c0308708caed38ced72b27b953cf1b97) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump `unrs-resolver` to `v1.9.0`, it'll fallback to `napi-postinstall` check at runtime

## 4.15.1

### Patch Changes

- [#373](https://github.com/un-ts/eslint-plugin-import-x/pull/373) [`90ec1f1`](https://github.com/un-ts/eslint-plugin-import-x/commit/90ec1f1f0eecc7ef566a14b5163cb7c1ec05e6de) Thanks [@JounQin](https://github.com/JounQin)! - chore: migrate `stable-hash` to `stable-hash-x`

- [#371](https://github.com/un-ts/eslint-plugin-import-x/pull/371) [`4f97a1a`](https://github.com/un-ts/eslint-plugin-import-x/commit/4f97a1a1419c15821ba1ab07e4038b715208ac7a) Thanks [@dword-design](https://github.com/dword-design) and [@JounQin](https://github.com/JounQin)! - fix: take `context.cwd` into account for glob options of rules `no-extraneous-dependencies` and `no-unassigned-import`

- [#371](https://github.com/un-ts/eslint-plugin-import-x/pull/371) [`4f97a1a`](https://github.com/un-ts/eslint-plugin-import-x/commit/4f97a1a1419c15821ba1ab07e4038b715208ac7a) Thanks [@JounQin](https://github.com/JounQin)! - fix: enable `nocomment: true` for glob options of rules `no-import-module-exports` and `no-namespace`

- [#368](https://github.com/un-ts/eslint-plugin-import-x/pull/368) [`74a16c5`](https://github.com/un-ts/eslint-plugin-import-x/commit/74a16c52bfba784ae44db7e200a3023d00dc82f3) Thanks [@JoseGoncalves](https://github.com/JoseGoncalves)! - fix: drop `languageOptions` config from `flat/recommended`

## 4.15.0

### Minor Changes

- [#362](https://github.com/un-ts/eslint-plugin-import-x/pull/362) [`8bd40d8`](https://github.com/un-ts/eslint-plugin-import-x/commit/8bd40d8554b3c517fad3f1128110783e404eace0) Thanks [@JounQin](https://github.com/JounQin)! - refactor: drop @typescript-eslint/utils on production

## 4.14.2

### Patch Changes

- [#360](https://github.com/un-ts/eslint-plugin-import-x/pull/360) [`3a3f5f8`](https://github.com/un-ts/eslint-plugin-import-x/commit/3a3f5f8755f96afe970f677ba2a9749a664c6757) Thanks [@JounQin](https://github.com/JounQin)! - fix: try/catch `enumerator.iterateFiles` gracefully

- [#357](https://github.com/un-ts/eslint-plugin-import-x/pull/357) [`46c8bc6`](https://github.com/un-ts/eslint-plugin-import-x/commit/46c8bc6ce8869236e9d7e741acbd4571a352d269) Thanks [@JounQin](https://github.com/JounQin)! - chore(deps): bump `@typescript-eslint/utils` and `unrs-resolver`

## 4.14.1

### Patch Changes

- [#355](https://github.com/un-ts/eslint-plugin-import-x/pull/355) [`81f3d31`](https://github.com/un-ts/eslint-plugin-import-x/commit/81f3d3159ba9a34d8ae880b58fbe03771bd33767) Thanks [@JounQin](https://github.com/JounQin)! - fix: tslib is no longer used because we're targeting ES2022

## 4.14.0

### Minor Changes

- [#272](https://github.com/un-ts/eslint-plugin-import-x/pull/272) [`43cdd21`](https://github.com/un-ts/eslint-plugin-import-x/commit/43cdd21485863292461fd640ba6da561be5e829f) Thanks [@SukkaW](https://github.com/SukkaW) and [@JounQin](https://github.com/JounQin)! - feat: map legacy node resolver to the new one with fallback support

- [#350](https://github.com/un-ts/eslint-plugin-import-x/pull/350) [`12a7cda`](https://github.com/un-ts/eslint-plugin-import-x/commit/12a7cdafe314a87709342eea6abbbcf3562c68e9) Thanks [@43081j](https://github.com/43081j)! - Expose flat configs in `configs` object to allow use of ESLint `extends`

### Patch Changes

- [#352](https://github.com/un-ts/eslint-plugin-import-x/pull/352) [`3bc48fc`](https://github.com/un-ts/eslint-plugin-import-x/commit/3bc48fcfab4bf5ddbabb4508cf5e63b8d8aaee04) Thanks [@JounQin](https://github.com/JounQin)! - fix: enable `nocomment` glob option for rule `no-unassigned-import`'s `allow` option

## 4.13.3

### Patch Changes

- [#348](https://github.com/un-ts/eslint-plugin-import-x/pull/348) [`f949929`](https://github.com/un-ts/eslint-plugin-import-x/commit/f9499298126d5f7a470f86a9c52f0f49ef4587d3) Thanks [@JounQin](https://github.com/JounQin)! - fix(types): exported `importX` should also have `flatConfigs` as property

## 4.13.2

### Patch Changes

- [#344](https://github.com/un-ts/eslint-plugin-import-x/pull/344) [`2c007d0`](https://github.com/un-ts/eslint-plugin-import-x/commit/2c007d0f7601c3bd71294d83d412710edadb034d) Thanks [@JounQin](https://github.com/JounQin)! - fix: share same plugin reference for default export

- [#346](https://github.com/un-ts/eslint-plugin-import-x/pull/346) [`2991f2e`](https://github.com/un-ts/eslint-plugin-import-x/commit/2991f2e839fc1cc4857a49c7270f91160437588c) Thanks [@JounQin](https://github.com/JounQin)! - fix: rule `dynamic-import-chunkname` crash due to ts migration

- [#342](https://github.com/un-ts/eslint-plugin-import-x/pull/342) [`a55dcc7`](https://github.com/un-ts/eslint-plugin-import-x/commit/a55dcc7a6d744ba8ab279e8d520e5f9fc5471da0) Thanks [@JounQin](https://github.com/JounQin)! - fix(deps): bump `eslint-import-context` to v0.1.5

## 4.13.1

### Patch Changes

- [#340](https://github.com/un-ts/eslint-plugin-import-x/pull/340) [`180785d`](https://github.com/un-ts/eslint-plugin-import-x/commit/180785d8a83fd8baaf48dd911e6d9617983b06d8) Thanks [@JounQin](https://github.com/JounQin)! - fix(deps): bump `eslint-import-context` to v0.1.4

## 4.13.0

### Minor Changes

- [#335](https://github.com/un-ts/eslint-plugin-import-x/pull/335) [`371ebee`](https://github.com/un-ts/eslint-plugin-import-x/commit/371ebee8f12b4f3758e56c147608222911806af6) Thanks [@JounQin](https://github.com/JounQin)! - feat: integrate `eslint-import-context` to get rule context without additional params

## 4.12.2

### Patch Changes

- [#332](https://github.com/un-ts/eslint-plugin-import-x/pull/332) [`0b3809b`](https://github.com/un-ts/eslint-plugin-import-x/commit/0b3809ba1fce501ad0d5559d5b5c1618d4fbf857) Thanks [@JounQin](https://github.com/JounQin)! - fix: remove buggy `module-sync` exports field

## 4.12.1

### Patch Changes

- [#329](https://github.com/un-ts/eslint-plugin-import-x/pull/329) [`4b284cb`](https://github.com/un-ts/eslint-plugin-import-x/commit/4b284cb39a8278fa314ff812487f932120ae4815) Thanks [@JounQin](https://github.com/JounQin)! - feat: add suggestions support for `extensions` `unexpected` case

## 4.12.0

### Minor Changes

- [#327](https://github.com/un-ts/eslint-plugin-import-x/pull/327) [`90c1cd0`](https://github.com/un-ts/eslint-plugin-import-x/commit/90c1cd01653d3387fb06af515b5881d3c070439a) Thanks [@JounQin](https://github.com/JounQin)! - feat(extensions): support `pathGroupOverrides` and `fix` options

## 4.11.1

### Patch Changes

- [#321](https://github.com/un-ts/eslint-plugin-import-x/pull/321) [`fc4c72c`](https://github.com/un-ts/eslint-plugin-import-x/commit/fc4c72c8aeb7ae2f876fa6efa04cd3d269bcebbe) Thanks [@SukkaW](https://github.com/SukkaW)! - fix: accept non-array resolver in `resolver-next` setting

## 4.11.0

### Minor Changes

- [#314](https://github.com/un-ts/eslint-plugin-import-x/pull/314) [`11ebfbd`](https://github.com/un-ts/eslint-plugin-import-x/commit/11ebfbddd5ece74eec427b5c9117387f63306f80) Thanks [@JounQin](https://github.com/JounQin)! - refactor: migrate deprecated `doctrine` to `comment-parser`

## 4.10.6

### Patch Changes

- [#310](https://github.com/un-ts/eslint-plugin-import-x/pull/310) [`d54302f`](https://github.com/un-ts/eslint-plugin-import-x/commit/d54302f8f4f4df00015b933a6b9b5eeaf01728d9) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump `unrs-resolver` to v1.6.0

## 4.10.5

### Patch Changes

- [#300](https://github.com/un-ts/eslint-plugin-import-x/pull/300) [`db1824b`](https://github.com/un-ts/eslint-plugin-import-x/commit/db1824b04ba3fc3b1d9849c542bd93966e797c7a) Thanks [@JounQin](https://github.com/JounQin)! - fix: support run with worker eval

## 4.10.4

### Patch Changes

- [#299](https://github.com/un-ts/eslint-plugin-import-x/pull/299) [`bf50a4d`](https://github.com/un-ts/eslint-plugin-import-x/commit/bf50a4d87f81f5a6a7ca15f47ed9cb293f2c5262) Thanks [@renovate](https://github.com/apps/renovate)! - chore(deps): bump `@typescript-eslint/utils` to v8.30

- [#297](https://github.com/un-ts/eslint-plugin-import-x/pull/297) [`9769f3c`](https://github.com/un-ts/eslint-plugin-import-x/commit/9769f3cb30e99f98fb67a05682b74164d1a87f41) Thanks [@JounQin](https://github.com/JounQin)! - fix: support run with `node --eval`

## 4.10.3

### Patch Changes

- [#292](https://github.com/un-ts/eslint-plugin-import-x/pull/292) [`1342127`](https://github.com/un-ts/eslint-plugin-import-x/commit/134212777b980fd9dea6a2dd3ead23fdee6e526f) Thanks [@JounQin](https://github.com/JounQin)! - refactor: remove unnecessary check for `pnpapi` because `unrs-resolver` already handles it

## 4.10.2

### Patch Changes

- [#282](https://github.com/un-ts/eslint-plugin-import-x/pull/282) [`9f4f213`](https://github.com/un-ts/eslint-plugin-import-x/commit/9f4f2132085fa8c4db41c14ae8c18bd7a72f67ec) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump `unrs-resolver` to v1.4.1

## 4.10.1

### Patch Changes

- [#280](https://github.com/un-ts/eslint-plugin-import-x/pull/280) [`4966857`](https://github.com/un-ts/eslint-plugin-import-x/commit/4966857262fba69b5f0cb25e3b34c2b646e55a4a) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump all (dev) deps

- [#280](https://github.com/un-ts/eslint-plugin-import-x/pull/280) [`4966857`](https://github.com/un-ts/eslint-plugin-import-x/commit/4966857262fba69b5f0cb25e3b34c2b646e55a4a) Thanks [@JounQin](https://github.com/JounQin)! - fix: incorrect top level `types` field for `cjs`

## 4.10.0

### Minor Changes

- [#271](https://github.com/un-ts/eslint-plugin-import-x/pull/271) [`6cba8eb`](https://github.com/un-ts/eslint-plugin-import-x/commit/6cba8eb6e920cc5bd04c54577cde0c77d9424819) Thanks [@JounQin](https://github.com/JounQin)! - feat: migrate to ESM primary

### Patch Changes

- [#276](https://github.com/un-ts/eslint-plugin-import-x/pull/276) [`e52168e`](https://github.com/un-ts/eslint-plugin-import-x/commit/e52168e7d234fa9485055640f39dded6a1124256) Thanks [@jribbens](https://github.com/jribbens)! - fix: allow `minimatch` 9 or 10

## 4.9.4

### Patch Changes

- [#267](https://github.com/un-ts/eslint-plugin-import-x/pull/267) [`e9e2300`](https://github.com/un-ts/eslint-plugin-import-x/commit/e9e23002c5d51b1bb4716c4ad793fb3f9133bc28) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump `unrs-resolver` to v1.3.3

## 4.9.3

### Patch Changes

- [#263](https://github.com/un-ts/eslint-plugin-import-x/pull/263) [`c0046a9`](https://github.com/un-ts/eslint-plugin-import-x/commit/c0046a9e85d6563920a5df4e8fbb3ecd977c47ab) Thanks [@JounQin](https://github.com/JounQin)! - chore: migrate to rebranding `unrs-resolver` with new targets supported:
  - `i686-pc-windows-msvc`
  - `armv7-unknown-linux-musleabihf`
  - `powerpc64le-unknown-linux-gnu`
  - `s390x-unknown-linux-gnu`

## 4.9.2

### Patch Changes

- [#259](https://github.com/un-ts/eslint-plugin-import-x/pull/259) [`baf7086`](https://github.com/un-ts/eslint-plugin-import-x/commit/baf70861889f43e775a372efabada2ec703f0dae) Thanks [@JounQin](https://github.com/JounQin)! - fix: `PluginConfig` should use classic config

## 4.9.1

### Patch Changes

- [#256](https://github.com/un-ts/eslint-plugin-import-x/pull/256) [`e66575f`](https://github.com/un-ts/eslint-plugin-import-x/commit/e66575fac3935ec2727d36f015e80772b5adf513) Thanks [@JounQin](https://github.com/JounQin)! - refactor: revert `picomatch` back to `minimatch`

## 4.9.0

### Minor Changes

- [#248](https://github.com/un-ts/eslint-plugin-import-x/pull/248) [`6940b14`](https://github.com/un-ts/eslint-plugin-import-x/commit/6940b14426e75f0b0b860c1dddfe6a928510b974) Thanks [@TrevorBurnham](https://github.com/TrevorBurnham)! - feat: port all `order` rule new options from upstream
  - [`newlines-between-types`](https://github.com/import-js/eslint-plugin-import/pull/3127)
  - [`named`](https://github.com/import-js/eslint-plugin-import/pull/3043)
  - [`consolidateIslands`](https://github.com/import-js/eslint-plugin-import/pull/3129)
  - [`sortTypesGroup`](https://github.com/import-js/eslint-plugin-import/pull/3104)

## 4.8.1

### Patch Changes

- [#251](https://github.com/un-ts/eslint-plugin-import-x/pull/251) [`af5de32`](https://github.com/un-ts/eslint-plugin-import-x/commit/af5de32c59827ccc7d6c574f76b4ac873c665138) Thanks [@JounQin](https://github.com/JounQin)! - chore: bump `rspack-resolver` to v1.2.0

## 4.8.0

### Minor Changes

- [#240](https://github.com/un-ts/eslint-plugin-import-x/pull/240) [`60eb443`](https://github.com/un-ts/eslint-plugin-import-x/commit/60eb4432c5420dcfa8c969b10bab62c339c963cd) Thanks [@JounQin](https://github.com/JounQin)! - feat: migrate `minimatch` to `picomatch`

## 4.7.2

### Patch Changes

- [#245](https://github.com/un-ts/eslint-plugin-import-x/pull/245) [`437db59`](https://github.com/un-ts/eslint-plugin-import-x/commit/437db59267c1cfb54147e340fe607a58509624e7) Thanks [@JounQin](https://github.com/JounQin)! - fix: align `pnpapi` resolved path with `enhanced-resolve`

## 4.7.1

### Patch Changes

- [#243](https://github.com/un-ts/eslint-plugin-import-x/pull/243) [`5bc8976`](https://github.com/un-ts/eslint-plugin-import-x/commit/5bc8976d55ea1626251f84cbbcd91ac59021da19) Thanks [@JounQin](https://github.com/JounQin)! - fix: use [`rspack-resolver`](https://github.com/unrs/rspack-resolver) fork for pnp support

## 4.7.0

### Minor Changes

- [#237](https://github.com/un-ts/eslint-plugin-import-x/pull/237) [`53b316c`](https://github.com/un-ts/eslint-plugin-import-x/commit/53b316cb0901e328f1b6529a05012dc67a17df46) Thanks [@JounQin](https://github.com/JounQin)! - feat: migrate `enhanced-resolve` to `oxc-resolver`

- [#214](https://github.com/un-ts/eslint-plugin-import-x/pull/214) [`091d2da`](https://github.com/un-ts/eslint-plugin-import-x/commit/091d2da9ee668e90ac7ee9aeb08437bc96871296) Thanks [@mrginglymus](https://github.com/mrginglymus)! - Improve windows support

### Patch Changes

- [#238](https://github.com/un-ts/eslint-plugin-import-x/pull/238) [`c8a388d`](https://github.com/un-ts/eslint-plugin-import-x/commit/c8a388dc4a0f801d697e6279043cfe6f81e512d5) Thanks [@JounQin](https://github.com/JounQin)! - fix: change default `conditions` and `mainFields`

  `default` should be last matched, `module` should be in `mainFields`.

  Reference https://github.com/isaacs/resolve-import/blob/03daf0a9649d183bea40975a7777ae72955f44b8/src/resolve-conditional-value.ts#L15

## 4.6.1

### Patch Changes

- [#211](https://github.com/un-ts/eslint-plugin-import-x/pull/211) [`be9c3e8`](https://github.com/un-ts/eslint-plugin-import-x/commit/be9c3e8c31426a50ac13f77ec8b797780f004e72) Thanks [@mrginglymus](https://github.com/mrginglymus)! - Fix enhanced-resolve dependency

## 4.6.0

### Minor Changes

- [#209](https://github.com/un-ts/eslint-plugin-import-x/pull/209) [`46d2360`](https://github.com/un-ts/eslint-plugin-import-x/commit/46d2360f5ebfbd79e74a0828ac7e280973510454) Thanks [@SukkaW](https://github.com/SukkaW)! - When `eslint-plugin-import-x` was forked from `eslint-plugin-import`, we copied over the default resolver (which is `eslint-import-resolver-node`) as well. However, this resolver doesn't supports `exports` in the `package.json` file, and the current maintainer of the `eslint-import-resolver-node` (ljharb) doesn't have the time implementing this feature and he locked the issue https://github.com/import-js/eslint-plugin-import/issues/1810.

  So we decided to implement our own resolver that "just works". The new resolver is built upon the [`enhanced-resolve`](https://www.npmjs.com/package/enhanced-resolve) that implements the full Node.js [Resolver Algorithm](https://nodejs.org/dist/v14.21.3/docs/api/esm.html#esm_resolver_algorithm). The new resolver only implements the import resolver interface v3, which means you can only use it with ESLint Flat config. For more details about the import resolver interface v3, please check out [#192](https://github.com/un-ts/eslint-plugin-import-x/pull/192).

  In the next major version of `eslint-plugin-import-x`, we will remove the `eslint-import-resolver-node` and use this new resolver by default. In the meantime, you can try out this new resolver by setting the `import-x/resolver-next` option in your `eslint.config.js` file:

  ```js
  // eslint.config.js
  const eslintPluginImportX = require('eslint-plugin-import-x');
  const { createNodeResolver } = eslintPluginImportX;

  module.exports = {
    plugins: {
      'import-x': eslintPluginImportX,
    },
    settings: {
      'import-x/resolver-next': [
        // This is the new resolver we are introducing
        createNodeResolver({
          /**
           * The allowed extensions the resolver will attempt to find when resolving a module
           * By default it uses a relaxed extension list to search for both ESM and CJS modules
           * You can customize this list to fit your needs
           *
           * @default ['.mjs', '.cjs', '.js', '.json', '.node']
           */
          extensions?: string[];
          /**
           * Optional, the import conditions the resolver will used when reading the exports map from "package.json"
           * By default it uses a relaxed condition list to search for both ESM and CJS modules
           * You can customize this list to fit your needs
           *
           * @default ['default', 'module', 'import', 'require']
           */
          conditions: ['default', 'module', 'import', 'require'],
          // You can pass more options here, see the enhanced-resolve documentation for more details
          // https://github.com/webpack/enhanced-resolve/tree/v5.17.1?tab=readme-ov-file#resolver-options
        }),
        // you can add more resolvers down below
        require('eslint-import-resolver-typescript').createTypeScriptImportResolver(
          /** options of eslint-import-resolver-typescript */
        )
      ],
    },
  };
  ```

  We do not plan to implement reading `baseUrl` and `paths` from the `tsconfig.json` file in this resolver. If you need this feature, please checkout [eslint-import-resolver-typescript](https://www.npmjs.com/package/eslint-import-resolver-typescript) (also powered by `enhanced-resolve`), [eslint-import-resolver-oxc](https://www.npmjs.com/package/eslint-import-resolver-oxc) (powered by `oxc-resolver`), [eslint-import-resolver-next](https://www.npmjs.com/package/eslint-import-resolver-next) (also powered by `oxc-resolver`), or other similar resolvers.

### Patch Changes

- [#206](https://github.com/un-ts/eslint-plugin-import-x/pull/206) [`449738f`](https://github.com/un-ts/eslint-plugin-import-x/commit/449738f4f4b84ff24c2748cdc86185cff5840442) Thanks [@privatenumber](https://github.com/privatenumber)! - insert type prefix without new line

## 4.5.1

### Patch Changes

- [#198](https://github.com/un-ts/eslint-plugin-import-x/pull/198) [`ac6d2e1`](https://github.com/un-ts/eslint-plugin-import-x/commit/ac6d2e1b39e2a0d01b981b98b58aad0eb7939c70) Thanks [@voxpelli](https://github.com/voxpelli)! - Fix [#197](https://github.com/un-ts/eslint-plugin-import-x/issues/197) with missing types

- [#204](https://github.com/un-ts/eslint-plugin-import-x/pull/204) [`32e9b55`](https://github.com/un-ts/eslint-plugin-import-x/commit/32e9b55aea0c8198c5e7f5cbbdb0bfbd3f71ff08) Thanks [@privatenumber](https://github.com/privatenumber)! - fix type-import and value-import merging when import-as is used

## 4.5.0

### Minor Changes

- [#192](https://github.com/un-ts/eslint-plugin-import-x/pull/192) [`fbf639b`](https://github.com/un-ts/eslint-plugin-import-x/commit/fbf639b85a6b22f7668c86c9ceaca5482ffc1045) Thanks [@SukkaW](https://github.com/SukkaW)! - The PR implements the new resolver design proposed in https://github.com/un-ts/eslint-plugin-import-x/issues/40#issuecomment-2381444266

  ### For `eslint-plugin-import-x` users

  Like the ESLint flat config allows you to use js objects (e.g. import and require) as ESLint plugins, the new `eslint-plugin-import-x` resolver settings allow you to use js objects as custom resolvers through the new setting `import-x/resolver-next`:

  ```js
  // eslint.config.js
  import { createTsResolver } from '#custom-resolver';
  const { createOxcResolver } = require('path/to/a/custom/resolver');

  const resolverInstance = new ResolverFactory({});
  const customResolverObject = {
    interfaceVersion: 3,
    name: 'my-custom-eslint-import-resolver',
    resolve(modPath, sourcePath) {
      const path = resolverInstance.resolve(modPath, sourcePath);
      if (path) {
        return {
          found: true,
          path
        };
      }

      return {
        found: false,
        path: null
      }
    };
  };

  module.exports = {
    settings: {
      // multiple resolvers
      'import-x/resolver-next': [
        customResolverObject,
        createTsResolver(enhancedResolverOptions),
        createOxcResolver(oxcOptions),
      ],
      // single resolver:
      'import-x/resolver-next': [createOxcResolver(oxcOptions)]
    }
  }
  ```

  The new `import-x/resolver-next` no longer accepts strings as the resolver, thus will not be compatible with the ESLint legacy config (a.k.a. `.eslintrc`). Those who are still using the ESLint legacy config should stick with `import-x/resolver`.

  In the next major version of `eslint-plugin-import-x` (v5), we will rename the currently existing `import-x/resolver` to `import-x/resolver-legacy` (which allows the existing ESLint legacy config users to use their existing resolver settings), and `import-x/resolver-next` will become the new `import-x/resolver`. When ESLint v9 (the last ESLint version with ESLint legacy config support) reaches EOL in the future, we will remove `import-x/resolver-legacy`.

  We have also made a few breaking changes to the new resolver API design, so you can't use existing custom resolvers directly with `import-x/resolver-next`:

  ```js
  // When migrating to `import-x/resolver-next`, you CAN'T use legacy versions of resolvers directly:
  module.exports = {
    settings: {
      // THIS WON'T WORK, the resolver interface required for `import-x/resolver-next` is different.
      'import-x/resolver-next': [
         require('eslint-import-resolver-node'),
         require('eslint-import-resolver-webpack'),
         require('some-custom-resolver')
      ];
    }
  }
  ```

  For easier migration, the PR also introduces a compat utility `importXResolverCompat` that you can use in your `eslint.config.js`:

  ```js
  // eslint.config.js
  import eslintPluginImportX, { importXResolverCompat } from 'eslint-plugin-import-x';
  // or
  const eslintPluginImportX = require('eslint-plugin-import-x');
  const { importXResolverCompat } = eslintPluginImportX;

  module.exports = {
    settings: {
      // THIS WILL WORK as you have wrapped the previous version of resolvers with the `importXResolverCompat`
      'import-x/resolver-next': [
         importXResolverCompat(require('eslint-import-resolver-node'), nodeResolveOptions),
         importXResolverCompat(require('eslint-import-resolver-webpack'), webpackResolveOptions),
         importXResolverCompat(require('some-custom-resolver'), { option1: true, option2: '' })
      ];
    }
  }
  ```

  ### For custom import resolver developers

  This is the new API design of the resolver interface:

  ```ts
  export interface NewResolver {
    interfaceVersion: 3
    name?: string // This will be included in the debug log
    resolve: (modulePath: string, sourceFile: string) => ResolvedResult
  }

  // The `ResultNotFound` (returned when not resolved) is the same, no changes
  export interface ResultNotFound {
    found: false
    path?: undefined
  }

  // The `ResultFound` (returned resolve result) is also the same, no changes
  export interface ResultFound {
    found: true
    path: string | null
  }

  export type ResolvedResult = ResultNotFound | ResultFound
  ```

  You will be able to import `NewResolver` from `eslint-plugin-import-x`.

  The most notable change is that `eslint-plugin-import-x` no longer passes the third argument (`options`) to the `resolve` function.

  We encourage custom resolvers' authors to consume the options outside the actual `resolve` function implementation. You can export a factory function to accept the options, this factory function will then be called inside the `eslint.config.js` to get the actual resolver:

  ```js
  // custom-resolver.js
  exports.createCustomResolver = (options) => {
    // The options are consumed outside the `resolve` function.
    const resolverInstance = new ResolverFactory(options);

    return {
      name: 'custom-resolver',
      interfaceVersion: 3,
      resolve(mod, source) {
        const found = resolverInstance.resolve(mod, {});

        // Of course, you still have access to the `options` variable here inside
        // the `resolve` function. That's the power of JavaScript Closures~
      }
    }
  };

  // eslint.config.js
  const { createCustomResolver } = require('custom-resolver')

  module.exports = {
    settings: {
      'import-x/resolver-next': [
         createCustomResolver(options)
      ];
    }
  }
  ```

  This allows you to create a reusable resolver instance to improve the performance. With the existing version of the resolver interface, because the options are passed to the `resolver` function, you will have to create a resolver instance every time the `resolve` function is called:

  ```js
  module.exports = {
    interfaceVersion: 2,
    resolve(mod, source) {
      // every time the `resolve` function is called, a new instance is created
      // This is very slow
      const resolverInstance = ResolverFactory.createResolver({})
      const found = resolverInstance.resolve(mod, {})
    },
  }
  ```

  With the factory function pattern, you can create a resolver instance beforehand:

  ```js
  exports.createCustomResolver = options => {
    // `enhance-resolve` allows you to create a reusable instance:
    const resolverInstance = ResolverFactory.createResolver({})
    const resolverInstance = enhanceResolve.create({})

    // `oxc-resolver` also allows you to create a reusable instance:
    const resolverInstance = new ResolverFactory({})

    return {
      name: 'custom-resolver',
      interfaceVersion: 3,
      resolve(mod, source) {
        // the same re-usable instance is shared across `resolve` invocations.
        // more performant
        const found = resolverInstance.resolve(mod, {})
      },
    }
  }
  ```

### Patch Changes

- [#184](https://github.com/un-ts/eslint-plugin-import-x/pull/184) [`bc4de89`](https://github.com/un-ts/eslint-plugin-import-x/commit/bc4de89dc425436461e87d7793ba4bc3b9ab386d) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(no-cycle): improves the type declaration of the rule `no-cycle`’s `maxDepth` option

- [#184](https://github.com/un-ts/eslint-plugin-import-x/pull/184) [`bc4de89`](https://github.com/un-ts/eslint-plugin-import-x/commit/bc4de89dc425436461e87d7793ba4bc3b9ab386d) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(first): improves the type declaration of the rule `first`'s option

- [#184](https://github.com/un-ts/eslint-plugin-import-x/pull/184) [`bc4de89`](https://github.com/un-ts/eslint-plugin-import-x/commit/bc4de89dc425436461e87d7793ba4bc3b9ab386d) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(no-unused-modules): improves the type declaration of the rule `no-unused-modules`’s `missingExports` option

- [#184](https://github.com/un-ts/eslint-plugin-import-x/pull/184) [`bc4de89`](https://github.com/un-ts/eslint-plugin-import-x/commit/bc4de89dc425436461e87d7793ba4bc3b9ab386d) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(no-deprecated): improve error message when no description is available

## 4.4.3

### Patch Changes

- [#187](https://github.com/un-ts/eslint-plugin-import-x/pull/187) [`a428f82`](https://github.com/un-ts/eslint-plugin-import-x/commit/a428f82b0663399ca66ac678e6a43a1e6187af2e) Thanks [@SukkaW](https://github.com/SukkaW)! - Attach `ecmaVersion` and `sourceType` to `parserOptions` during parse

## 4.4.2

### Patch Changes

- [#181](https://github.com/un-ts/eslint-plugin-import-x/pull/181) [`cc4ee65`](https://github.com/un-ts/eslint-plugin-import-x/commit/cc4ee650cf98d3d945fc4140483d02e51dcfd47d) Thanks [@SukkaW](https://github.com/SukkaW)! - Fix #144, read proper `sourceType` for both eslint flat config and legacy eslintrc config.

## 4.4.1

### Patch Changes

- [#175](https://github.com/un-ts/eslint-plugin-import-x/pull/175) [`acebd98`](https://github.com/un-ts/eslint-plugin-import-x/commit/acebd98893c78a1454445d868d91568d923297ac) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(extensions): correct `Options` type

- [#174](https://github.com/un-ts/eslint-plugin-import-x/pull/174) [`e01dce0`](https://github.com/un-ts/eslint-plugin-import-x/commit/e01dce016565128d8a78e9cf92ef29aed4c4bb1c) Thanks [@marcalexiei](https://github.com/marcalexiei)! - fix(no-extraneous-dependencies): correct some `Options` type properties

## 4.4.0

### Minor Changes

- [#169](https://github.com/un-ts/eslint-plugin-import-x/pull/169) [`9c58269`](https://github.com/un-ts/eslint-plugin-import-x/commit/9c582692a1f4c5ed9cb38a6fc7405dd17eb98bdb) Thanks [@teidesu](https://github.com/teidesu)! - Add new rule option `checkTypedImports` for `extensions`, backports https://github.com/import-js/eslint-plugin-import/pull/2817

### Patch Changes

- [#171](https://github.com/un-ts/eslint-plugin-import-x/pull/171) [`9715220`](https://github.com/un-ts/eslint-plugin-import-x/commit/9715220615e9f10d372ac7ad2d2c83b32b44a9eb) Thanks [@SukkaW](https://github.com/SukkaW)! - Perf: avoid regexp during parser choosing

- [#171](https://github.com/un-ts/eslint-plugin-import-x/pull/171) [`9715220`](https://github.com/un-ts/eslint-plugin-import-x/commit/9715220615e9f10d372ac7ad2d2c83b32b44a9eb) Thanks [@SukkaW](https://github.com/SukkaW)! - Add extra guard for rule `no-named-as-default`. A few guards are borrowed from https://github.com/import-js/eslint-plugin-import/pull/3032, but we don't sync the rest of changes from upstream since we have already implemented a way more performant check.

- [#171](https://github.com/un-ts/eslint-plugin-import-x/pull/171) [`9715220`](https://github.com/un-ts/eslint-plugin-import-x/commit/9715220615e9f10d372ac7ad2d2c83b32b44a9eb) Thanks [@SukkaW](https://github.com/SukkaW)! - More test cases for `no-named-export` and `no-defualt-export` rule specifically with non-module `sourceType`

- [#171](https://github.com/un-ts/eslint-plugin-import-x/pull/171) [`9715220`](https://github.com/un-ts/eslint-plugin-import-x/commit/9715220615e9f10d372ac7ad2d2c83b32b44a9eb) Thanks [@SukkaW](https://github.com/SukkaW)! - Fix `export` when there is only one `TSDeclareFunction` (https://github.com/import-js/eslint-plugin-import/pull/3065)

- [#171](https://github.com/un-ts/eslint-plugin-import-x/pull/171) [`9715220`](https://github.com/un-ts/eslint-plugin-import-x/commit/9715220615e9f10d372ac7ad2d2c83b32b44a9eb) Thanks [@SukkaW](https://github.com/SukkaW)! - Prevent `ExportMap`'s cache is being tainted by incompatible parser (e.g. old `babel-eslint`). The cache is now skipped w/ incompatible parsers, which might introduce performance impacts only for those who are using incompatible parsers. (https://github.com/import-js/eslint-plugin-import/pull/3062)

- [#171](https://github.com/un-ts/eslint-plugin-import-x/pull/171) [`9715220`](https://github.com/un-ts/eslint-plugin-import-x/commit/9715220615e9f10d372ac7ad2d2c83b32b44a9eb) Thanks [@SukkaW](https://github.com/SukkaW)! - Docs: fix a few typos here and there

- [#168](https://github.com/un-ts/eslint-plugin-import-x/pull/168) [`5de039c`](https://github.com/un-ts/eslint-plugin-import-x/commit/5de039c5ef7415c529445abcfbcca0494487a7a8) Thanks [@hyoban](https://github.com/hyoban)! - Fixes https://github.com/un-ts/eslint-plugin-import-x/issues/167, the `no-duplicates` rule now allows co-existing inline type imports and namespace imports.

- [#171](https://github.com/un-ts/eslint-plugin-import-x/pull/171) [`9715220`](https://github.com/un-ts/eslint-plugin-import-x/commit/9715220615e9f10d372ac7ad2d2c83b32b44a9eb) Thanks [@SukkaW](https://github.com/SukkaW)! - Properly fix espree parser w/ ESLint Flat Config

## 4.3.1

### Patch Changes

- [#162](https://github.com/un-ts/eslint-plugin-import-x/pull/162) [`38d0081`](https://github.com/un-ts/eslint-plugin-import-x/commit/38d0081a20adb877c77f8a873e7fd4194b86ecc1) Thanks [@AaronMoat](https://github.com/AaronMoat)! - Fix issue where `no-duplicates` rule with `prefer-inline` incorrectly marks default type and named type imports as duplicates

## 4.3.0

### Minor Changes

- [#159](https://github.com/un-ts/eslint-plugin-import-x/pull/159) [`4da5388`](https://github.com/un-ts/eslint-plugin-import-x/commit/4da5388d49ab457d22cb3eb846b0120f1914a0d1) Thanks [@GoodbyeNJN](https://github.com/GoodbyeNJN)! - feat: add support for using resolver object directly in settings

## 4.2.1

### Patch Changes

- [#148](https://github.com/un-ts/eslint-plugin-import-x/pull/148) [`d228129`](https://github.com/un-ts/eslint-plugin-import-x/commit/d228129e21804e35d68af9f3ac18864349f99a6f) Thanks [@SukkaW](https://github.com/SukkaW)! - Fix `newline-after-import`'s `considerComments` options when linting `require`, backports https://github.com/import-js/eslint-plugin-import/pull/2952

- [#147](https://github.com/un-ts/eslint-plugin-import-x/pull/147) [`eca73ed`](https://github.com/un-ts/eslint-plugin-import-x/commit/eca73edf9ce69ca2e07555a7f34702a5c1e2d75a) Thanks [@nchevsky](https://github.com/nchevsky)! - Fix regression in rule `no-unused-modules` which would incorrectly initialize option `src` to `[]` instead of `[process.cwd()]`, breaking file discovery.

- [#148](https://github.com/un-ts/eslint-plugin-import-x/pull/148) [`d228129`](https://github.com/un-ts/eslint-plugin-import-x/commit/d228129e21804e35d68af9f3ac18864349f99a6f) Thanks [@SukkaW](https://github.com/SukkaW)! - Fix `no-duplicates` for TypeScript, backports https://github.com/import-js/eslint-plugin-import/pull/3033

## 4.2.0

### Minor Changes

- [#142](https://github.com/un-ts/eslint-plugin-import-x/pull/142) [`f12447e`](https://github.com/un-ts/eslint-plugin-import-x/commit/f12447e72a1104305c852436577df2eadb4acd44) Thanks [@Zamiell](https://github.com/Zamiell)! - Add new option "whitelist" for rule "no-extraneous-dependencies"

### Patch Changes

- [#146](https://github.com/un-ts/eslint-plugin-import-x/pull/146) [`e5e4580`](https://github.com/un-ts/eslint-plugin-import-x/commit/e5e45805e64ebb49a0331b21785a5f9d03b5cc02) Thanks [@SukkaW](https://github.com/SukkaW)! - Fix https://github.com/nuxt/eslint/issues/494 by avoid importing from `@typescript-eslint/typescript-estree`.

## 4.1.1

### Patch Changes

- [#133](https://github.com/un-ts/eslint-plugin-import-x/pull/133) [`757ffa9`](https://github.com/un-ts/eslint-plugin-import-x/commit/757ffa9d4850d4decac467bf3b5e8c950a8a720e) Thanks [@SukkaW](https://github.com/SukkaW)! - Fix #123 where the rule `no-named-as-default` will confuse TypeScript namespace exports with actual exports.

## 4.1.0

### Minor Changes

- [#122](https://github.com/un-ts/eslint-plugin-import-x/pull/122) [`cd52e86`](https://github.com/un-ts/eslint-plugin-import-x/commit/cd52e86f44754b4dd0c1aae1e9fd5e952e90938f) Thanks [@michaelfaith](https://github.com/michaelfaith)! - Add ESLint flat configuration presets. You can access them with:

  ```ts
  import eslintPluginImportX from 'eslint-plugin-import-x'

  eslintPluginImportX.flatConfigs.recommended
  eslintPluginImportX.flatConfigs.react
  eslintPluginImportX.flatConfigs.typescript
  eslintPluginImportX.flatConfigs.electron
  ```

- [#132](https://github.com/un-ts/eslint-plugin-import-x/pull/132) [`9948c78`](https://github.com/un-ts/eslint-plugin-import-x/commit/9948c7894758dd461f6d75b89c6425fee304789a) Thanks [@SukkaW](https://github.com/SukkaW)! - Added `no-rename-default` that forbid importing a default export by a different name. Originally created by @whitneyit, ported by @SukkaW

## 4.0.0

### Major Changes

- [#112](https://github.com/un-ts/eslint-plugin-import-x/pull/112) [`4ba14da`](https://github.com/un-ts/eslint-plugin-import-x/commit/4ba14daa29100566d468872205c8e5415edb1b69) Thanks [@SukkaW](https://github.com/SukkaW)! - Use typescript-eslint v8. The minimum supported ESLint version is now >= 8.57.0 and the minimum required Node.js version is now 18.18.0.

## 3.1.0

### Minor Changes

- [#116](https://github.com/un-ts/eslint-plugin-import-x/pull/116) [`38aa4cb`](https://github.com/un-ts/eslint-plugin-import-x/commit/38aa4cb8433f24e5772fe1d224265acaedf67343) Thanks [@silverwind](https://github.com/silverwind)! - Add `ignoreUnusedTypeExports` option to `no-unused-modules`

### Patch Changes

- [#118](https://github.com/un-ts/eslint-plugin-import-x/pull/118) [`0307ff2`](https://github.com/un-ts/eslint-plugin-import-x/commit/0307ff2438f9255f95ee4f574f92c1c3b77fda60) Thanks [@SukkaW](https://github.com/SukkaW)! - Reverts #111. The introduction of SCC causes extra overhead that overcomes the early return it introduced.

  A new `no-cycle-next` rule is being implemented using the graph. It won't be backward compatible with the current rule `no-cycle`. The current `no-cycle` rule will become `no-cycle-legacy` in the next major version.

## 3.0.1

### Patch Changes

- [#109](https://github.com/un-ts/eslint-plugin-import-x/pull/109) [`fe3121a`](https://github.com/un-ts/eslint-plugin-import-x/commit/fe3121a2d74db1c2178d1ab189ef59b80c5b90c4) Thanks [@SukkaW](https://github.com/SukkaW)! - Make `eslint-plugin-import-x` overall faster by refactoring the `ExportMap` util

- [#111](https://github.com/un-ts/eslint-plugin-import-x/pull/111) [`5cce946`](https://github.com/un-ts/eslint-plugin-import-x/commit/5cce9461c2863c31af126afb7c59d67deb13a6e7) Thanks [@SukkaW](https://github.com/SukkaW)! - Drastically improve `no-cycle`'s performance by skipping unnecessary BFSes using [Tarjan's SCC](https://en.wikipedia.org/wiki/Tarjan%27s_strongly_connected_components_algorithm).

- [#109](https://github.com/un-ts/eslint-plugin-import-x/pull/109) [`fe3121a`](https://github.com/un-ts/eslint-plugin-import-x/commit/fe3121a2d74db1c2178d1ab189ef59b80c5b90c4) Thanks [@SukkaW](https://github.com/SukkaW)! - Make `no-cycle` rule faster

## 3.0.0

### Major Changes

- [#106](https://github.com/un-ts/eslint-plugin-import-x/pull/106) [`19f10aa`](https://github.com/un-ts/eslint-plugin-import-x/commit/19f10aac038db3764d2e0af464d7db9821355ea4) Thanks [@SukkaW](https://github.com/SukkaW)! - `eslint-plugin-import-x` is a fork of `eslint-plugin-import` that aims to provide a more performant and more lightweight version of the original plugin.

  Due to the nature of the fork, all `eslint-plugin-import`'s git tags and releases have been copied over to `eslint-plugin-import-x`. This causes version conflicts when publishing new versions of `eslint-plugin-import-x`.

  To prevent this, we have decided to publish a new major version of `eslint-plugin-import-x` that will not conflict with the original `eslint-plugin-import`'s versions.

  See also https://github.com/un-ts/eslint-plugin-import-x/issues/76

### Patch Changes

- [#104](https://github.com/un-ts/eslint-plugin-import-x/pull/104) [`2d45869`](https://github.com/un-ts/eslint-plugin-import-x/commit/2d458695949a3e02792c558dca3caeae7f760fc7) Thanks [@SukkaW](https://github.com/SukkaW)! - Make `no-duplicates` way faster

## 0.5.3

### Patch Changes

- [#101](https://github.com/un-ts/eslint-plugin-import-x/pull/101) [`c0cea7b`](https://github.com/un-ts/eslint-plugin-import-x/commit/c0cea7bd361c02197a9ddfc6cfcf787248df4eda) Thanks [@SukkaW](https://github.com/SukkaW)! - Allow incorrect file path in extraneous deps check

- [#100](https://github.com/un-ts/eslint-plugin-import-x/pull/100) [`293fcf4`](https://github.com/un-ts/eslint-plugin-import-x/commit/293fcf43f30b11b51a6ad320abed23d2139659ba) Thanks [@SukkaW](https://github.com/SukkaW)! - feat: webpack comment regex support `webpackFetchPriority`

- [#85](https://github.com/un-ts/eslint-plugin-import-x/pull/85) [`ded3e80`](https://github.com/un-ts/eslint-plugin-import-x/commit/ded3e80fbf6eb2b4d0211a33c46b63496ddaca07) Thanks [@kosmotema](https://github.com/kosmotema)! - add languageOptions to ChildContext

- [#100](https://github.com/un-ts/eslint-plugin-import-x/pull/100) [`293fcf4`](https://github.com/un-ts/eslint-plugin-import-x/commit/293fcf43f30b11b51a6ad320abed23d2139659ba) Thanks [@SukkaW](https://github.com/SukkaW)! - Allow empty chunk name when webpackMode: 'eager' is set; add suggestions to remove name in eager mode

## 0.5.2

### Patch Changes

- [#93](https://github.com/un-ts/eslint-plugin-import-x/pull/93) [`64bf1a6`](https://github.com/un-ts/eslint-plugin-import-x/commit/64bf1a6be90c54a34115e83894de8b4e57ce6a33) Thanks [@SukkaW](https://github.com/SukkaW)! - fix: enable isolation parsing w/ typescript-eslint v8

## 0.5.1

### Patch Changes

- [#82](https://github.com/un-ts/eslint-plugin-import-x/pull/82) [`e29ba7f`](https://github.com/un-ts/eslint-plugin-import-x/commit/e29ba7fbfadb877b386160d9ecab290ef15fb899) Thanks [@unzico](https://github.com/unzico)! - fix: cannot find module 'tslib'

## 0.5.0

### Minor Changes

- [#66](https://github.com/un-ts/eslint-plugin-import-x/pull/66) [`49418a0`](https://github.com/un-ts/eslint-plugin-import-x/commit/49418a0352e77a88e00c0f4cdb98f87b8d3ab5b1) Thanks [@JounQin](https://github.com/JounQin)! - chore(dep)!: drop eslint <8.56 support

- [#66](https://github.com/un-ts/eslint-plugin-import-x/pull/66) [`49418a0`](https://github.com/un-ts/eslint-plugin-import-x/commit/49418a0352e77a88e00c0f4cdb98f87b8d3ab5b1) Thanks [@JounQin](https://github.com/JounQin)! - feat!: upgrade @typescript-eslint/utils to v7

## 0.4.4

### Patch Changes

- [#67](https://github.com/un-ts/eslint-plugin-import-x/pull/67) [`7a6145c`](https://github.com/un-ts/eslint-plugin-import-x/commit/7a6145c1d6d7fdf8b9610756e6c0bc4aa65ad36d) Thanks [@JounQin](https://github.com/JounQin)! - fix: only add `dependencies` when no `exported` found

## 0.4.3

### Patch Changes

- [#64](https://github.com/un-ts/eslint-plugin-import-x/pull/64) [`b858aee`](https://github.com/un-ts/eslint-plugin-import-x/commit/b858aee6b664be076c2c543543f36e6d9b653497) Thanks [@JounQin](https://github.com/JounQin)! - fix(export-map): incorrect internal `namespaces` info

## 0.4.2

### Patch Changes

- [#62](https://github.com/un-ts/eslint-plugin-import-x/pull/62) [`1dbb323`](https://github.com/un-ts/eslint-plugin-import-x/commit/1dbb323945ffb14332f59c3d17034c11d5ec90fd) Thanks [@JounQin](https://github.com/JounQin)! - feat: use eslint-compat-utils to support eslint v9 (not flat config yet)

## 0.4.1

### Patch Changes

- [#56](https://github.com/un-ts/eslint-plugin-import-x/pull/56) [`843cf49`](https://github.com/un-ts/eslint-plugin-import-x/commit/843cf494e0c58279d310b052c591c6952a024172) Thanks [@JounQin](https://github.com/JounQin)! - fix: known compatibility issues

## 0.4.0

### Minor Changes

- [#54](https://github.com/un-ts/eslint-plugin-import-x/pull/54) [`54d0c95`](https://github.com/un-ts/eslint-plugin-import-x/commit/54d0c95a6543be85094a9d21d07d327dc42e4ab0) Thanks [@JounQin](https://github.com/JounQin)! - chore!: bump node requirement (>=16), enable more lint rules

## 0.3.1

### Patch Changes

- [#51](https://github.com/un-ts/eslint-plugin-import-x/pull/51) [`f4ca4b5`](https://github.com/un-ts/eslint-plugin-import-x/commit/f4ca4b503389ef6aa35bee50452042eee13cf66f) Thanks [@JounQin](https://github.com/JounQin)! - refactor: migrate all remaining rules

- [#48](https://github.com/un-ts/eslint-plugin-import-x/pull/48) [`3d7a551`](https://github.com/un-ts/eslint-plugin-import-x/commit/3d7a551de617188079bf99c9478158adace02fac) Thanks [@JounQin](https://github.com/JounQin)! - refactor: migrate more rules

- [#50](https://github.com/un-ts/eslint-plugin-import-x/pull/50) [`de896f4`](https://github.com/un-ts/eslint-plugin-import-x/commit/de896f46b1e3d3bcc51015d2e0269e6ae80dc87d) Thanks [@JounQin](https://github.com/JounQin)! - refactor: migrate several rules

## 0.3.0

### Minor Changes

- [#42](https://github.com/un-ts/eslint-plugin-import-x/pull/42) [`6ee88e8`](https://github.com/un-ts/eslint-plugin-import-x/commit/6ee88e8b648e6d5b434a5d56d8c04ad41aa3d491) Thanks [@JounQin](https://github.com/JounQin)! - feat!: start TypeScript migration

### Patch Changes

- [#44](https://github.com/un-ts/eslint-plugin-import-x/pull/44) [`bbf46c3`](https://github.com/un-ts/eslint-plugin-import-x/commit/bbf46c302f4f2632e1d4b76c52101c8ed8c469c2) Thanks [@JounQin](https://github.com/JounQin)! - feat: migrate named rule and related usage

- [#45](https://github.com/un-ts/eslint-plugin-import-x/pull/45) [`dc3d48b`](https://github.com/un-ts/eslint-plugin-import-x/commit/dc3d48bb1893d5094c68ed4189029fabe8fe8ef3) Thanks [@JounQin](https://github.com/JounQin)! - refactor: migrate core utils

## 0.2.0

### Minor Changes

- [#38](https://github.com/un-ts/eslint-plugin-import-x/pull/38) [`3a5dab4`](https://github.com/un-ts/eslint-plugin-import-x/commit/3a5dab4b8f79e013016ab51d13b1f220d47fc06b) Thanks [@JounQin](https://github.com/JounQin)! - chore!: bump all upgradable (dev)Dependencies

- [#36](https://github.com/un-ts/eslint-plugin-import-x/pull/36) [`49e3cd2`](https://github.com/un-ts/eslint-plugin-import-x/commit/49e3cd2b1a1448be4db0e645493b5363f9761026) Thanks [@JounQin](https://github.com/JounQin)! - feat!: replace tsconfig-paths with get-tsconfig

### Patch Changes

- [#39](https://github.com/un-ts/eslint-plugin-import-x/pull/39) [`d0d36de`](https://github.com/un-ts/eslint-plugin-import-x/commit/d0d36de6ff4e7a118472eed41c94cef862d1f372) Thanks [@JounQin](https://github.com/JounQin)! - docs: update repository url

## 0.1.1

### Patch Changes

- [#34](https://github.com/un-ts/eslint-plugin-import-x/pull/34) [`a615826`](https://github.com/un-ts/eslint-plugin-import-x/commit/a6158264ce3cba829fe2de51c42a5d5ea042440d) Thanks [@JounQin](https://github.com/JounQin)! - chore: cleanup npm package content

## 0.1.0

### Minor Changes

- [#32](https://github.com/un-ts/eslint-plugin-import-x/pull/32) [`46ee54d`](https://github.com/un-ts/eslint-plugin-import-x/commit/46ee54d04d0eefa3ca0cb15325f547a047172daf) Thanks [@JounQin](https://github.com/JounQin)! - feat!: cleanup deps, remove unnecessary ponyfills
