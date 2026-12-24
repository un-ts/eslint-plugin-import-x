---
"eslint-plugin-import-x": patch
---

fix(order): don't add blank lines after a declaration of several requires, such as `var a = require('a'), b = require('./b')`, on every `--fix`
