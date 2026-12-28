---
"eslint-plugin-import-x": patch
---

fix(first): ignore TypeScript import aliases such as `import Foo = ns.Foo`, which the autofix could move above the namespace they refer to
