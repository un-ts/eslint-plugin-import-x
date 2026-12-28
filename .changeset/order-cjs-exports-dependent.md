---
"eslint-plugin-import-x": patch
---

fix(order): don't move a CommonJS export before another one that its value reads, such as `exports.a = exports.b`
