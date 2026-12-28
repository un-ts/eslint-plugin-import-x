---
"eslint-plugin-import-x": patch
---

fix(no-commonjs): ignore `require` declared in the file, such as `const require = createRequire(import.meta.url)`
