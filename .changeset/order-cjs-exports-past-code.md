---
"eslint-plugin-import-x": patch
---

fix(order): only move a CommonJS export sorted by `named` past other exports, so the fix no longer moves it above the code it uses
