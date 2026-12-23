---
"eslint-plugin-import-x": patch
---

fix(no-cycle): report an import whose cycle runs through a module that an earlier import in the same file already walked, and one that a `maxDepth`-limited search reached too deep
