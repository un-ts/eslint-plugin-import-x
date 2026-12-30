---
"eslint-plugin-import-x": patch
---

fix(no-useless-path-segments): with `noUselessIndex`, don't shorten `../index` to `..` when that leads to another file, such as the `main` of a `package.json` in that directory
