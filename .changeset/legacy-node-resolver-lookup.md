---
"eslint-plugin-import-x": patch
---

fix: use the new node resolver when a `node` module beside `package.json` is not a resolver, instead of failing every import
