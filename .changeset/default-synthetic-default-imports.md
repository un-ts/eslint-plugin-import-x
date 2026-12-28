---
"eslint-plugin-import-x": patch
---

fix(default): don't report `import React from 'react'` when tsconfig turns on `allowSyntheticDefaultImports`, directly or through `moduleResolution: "bundler"`, without `esModuleInterop`
