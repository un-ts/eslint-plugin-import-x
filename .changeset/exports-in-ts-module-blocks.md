---
"eslint-plugin-import-x": patch
---

fix(avoid-re-export-all, group-exports, no-anonymous-default-export, no-default-export, no-named-export, no-unused-modules, prefer-default-export): ignore `export` statements inside TypeScript `namespace` and `declare module` blocks, which don't export from the linted file
