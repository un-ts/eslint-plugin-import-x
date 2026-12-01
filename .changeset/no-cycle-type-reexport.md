---
"eslint-plugin-import-x": patch
---

fix(no-cycle): ignore type-only re-exports such as `export type { Foo } from` when the cycle starts in the linted file
