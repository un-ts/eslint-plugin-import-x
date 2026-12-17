---
"eslint-plugin-import-x": patch
---

fix(namespace): treat a computed key in destructuring (`const { [key]: value } = ns`) as a computed reference, check nested destructuring patterns with defaults, and report the full namespace path for nested computed member references
