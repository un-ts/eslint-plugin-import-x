---
"eslint-plugin-import-x": patch
---

fix(order): don't move `require('redis').createClient(config.redis)` before the import that declares `config`
