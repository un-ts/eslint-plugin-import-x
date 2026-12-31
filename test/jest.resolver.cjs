// minimatch@11 exposes an ESM entry under `module-sync`, so Jest loads it as
// ESM even from CJS requires; that triggers the require(esm) cycle in Jest's
// synchronous ESM loader (jestjs/jest#16975). Redirect that ESM entry to the
// CJS build, but only after resolving normally so ESLint 9 keeps the nested
// minimatch v3 its FileEnumerator relies on for Windows paths.
module.exports = function resolveModule(request, options) {
  const resolved = options.defaultResolver(request, options)
  if (request !== 'minimatch' || resolved == null) {
    return resolved
  }
  const match = resolved.match(
    /^(.*[\\/]minimatch[\\/]dist[\\/])esm([\\/]index(?:\.min)?\.js)$/,
  )
  return match ? `${match[1]}commonjs${match[2]}` : resolved
}
