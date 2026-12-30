---
"eslint-plugin-import-x": patch
---

fix(default): with `esModuleInterop` or `allowSyntheticDefaultImports`, don't report `import mysql from 'mysql2'`, a package whose declaration file only re-exports other files
