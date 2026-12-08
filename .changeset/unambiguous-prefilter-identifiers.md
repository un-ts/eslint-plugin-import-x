---
"eslint-plugin-import-x": patch
---

fix: detect a module whose `import` binds a name that starts with `$` or a non-ASCII character, such as `import $ from 'jquery'`
