---
"eslint-plugin-import-x": patch
---

Fix `no-internal-modules` to match dot segments in resolved paths (for example a worktree under `.dsh`) by passing `dot: true` to `Minimatch`.
