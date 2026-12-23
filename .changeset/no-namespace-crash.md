---
"eslint-plugin-import-x": patch
---

fix(no-namespace): don't crash on TypeScript files linted with `sourceType: 'commonjs'` or `'script'`, or when an interface with the name of the namespace comes before the import
