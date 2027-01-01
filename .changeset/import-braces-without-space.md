---
"eslint-plugin-import-x": patch
---

fix(no-duplicates, no-empty-named-blocks, consistent-type-specifier-style): don't write a syntax error for imports without a space around the braces, like `import foo, {}from 'foo'`
