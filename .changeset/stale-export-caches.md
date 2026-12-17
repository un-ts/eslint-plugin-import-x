---
"eslint-plugin-import-x": patch
---

fix(core): re-check memoized export answers when only a dependency changes, so a long-running process (an editor server) no longer keeps answers derived from a re-exported file's old content
