---
"eslint-plugin-import-x": patch
---

fix(namespace): treat a computed key in destructuring (`const { [key]: value } = ns`) as a computed reference, so `allowComputed` applies to it and the key's identifier is no longer looked up as an export name
