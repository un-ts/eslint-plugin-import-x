---
"eslint-plugin-import-x": patch
---

`@typescript-eslint/types` is no longer a runtime dependency: AST node type checks now compare node type strings, so the package is only needed for its types and is declared as an optional peer instead of a dependency.
