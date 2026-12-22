---
"eslint-plugin-import-x": patch
---

fix(no-duplicates): don't merge imports whose query strings differ, since a query such as Vite's `?raw` can make a bundler load something else
