---
"eslint-plugin-import-x": patch
---

`@typescript-eslint/types` is no longer a dependency: AST node type checks compare node type strings, and the remaining `TSESTree` type imports now come from the existing optional `@typescript-eslint/utils` peer.
