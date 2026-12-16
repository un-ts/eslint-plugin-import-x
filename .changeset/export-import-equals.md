---
"eslint-plugin-import-x": patch
---

fix: count TypeScript `export import a = b` and `export import a = require('b')` as exports of `a`
