---
"eslint-plugin-import-x": patch
---

fix(order): leave a `;` that starts the next line there when moving the import above it, so the autofix no longer turns `require('./foo')` into a call
