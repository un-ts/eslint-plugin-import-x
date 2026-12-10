---
"eslint-plugin-import-x": patch
---

fix(prefer-default-export): count exports correctly for array destructuring holes (`export const [, a] = x`) and nested patterns behind a default or rest (`export const [{ a, b } = {}] = x`)
