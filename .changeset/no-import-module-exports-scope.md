---
"eslint-plugin-import-x": patch
---

fix(no-import-module-exports): look up `module` and `exports` from the scope where they are used, so a variable or parameter with that name elsewhere in the file no longer hides a real `module.exports`, and a variable declared in the file is not taken as CommonJS
