---
"eslint-plugin-import-x": patch
---

fix(no-unresolved): don't crash on Windows and macOS when there is a slash in the query of an import, for example `worker-loader?name=foo.js!./foo`
