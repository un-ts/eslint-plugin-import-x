---
"eslint-plugin-import-x": patch
---

fix(default, named, namespace, no-named-as-default, no-named-as-default-member, no-rename-default): don't compare an import with a query, such as Vite's `./foo?raw` or `./foo?worker`, with the exports of the file
