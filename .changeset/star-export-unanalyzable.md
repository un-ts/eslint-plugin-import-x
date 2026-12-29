---
"eslint-plugin-import-x": patch
---

fix(export, namespace): don't report missing names when an `export *` leads to a module that can't be analyzed, such as a CommonJS file
