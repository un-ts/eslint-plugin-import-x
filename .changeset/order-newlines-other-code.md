---
"eslint-plugin-import-x": patch
---

fix(order): with `newlines-between`, don't report empty lines when there is other code between two imports, for example `vi.mock('./foo')`
