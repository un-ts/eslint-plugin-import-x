---
"eslint-plugin-import-x": patch
---

fix(group-exports, no-anonymous-default-export, no-default-export, no-named-export, prefer-default-export): ignore `export` statements inside TypeScript `namespace` and `declare module` blocks, which don't export from the linted file
