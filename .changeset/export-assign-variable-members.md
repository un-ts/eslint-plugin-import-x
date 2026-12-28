---
"eslint-plugin-import-x": patch
---

fix(named, namespace): don't report members of a variable exported with `export =` and merged with a namespace, such as `map` of `@types/lodash`
