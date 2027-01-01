export interface ParsedPath {
  pathname: string
  query: string
  hash: string
}

export const parsePath = (path: string): ParsedPath => {
  const hashIndex = path.indexOf('#')
  const queryIndex = path.indexOf('?')
  // A `#` at index 0 is the sigil for a Node.js subpath import (e.g.
  // `#utils/helper`), not a URL hash fragment, so it must stay in `pathname`.
  const hasHash = hashIndex > 0
  const hash = hasHash ? path.slice(hashIndex) : ''
  const hasQuery = queryIndex !== -1 && (!hasHash || queryIndex < hashIndex)
  const query = hasQuery
    ? path.slice(queryIndex, hasHash ? hashIndex : undefined)
    : ''
  const pathname = hasQuery
    ? path.slice(0, queryIndex)
    : hasHash
      ? path.slice(0, hashIndex)
      : path
  return { pathname, query, hash }
}

/**
 * Whether a bundler handles the query of a specifier and can load something
 * else than what the file at `path` exports: `./foo?raw` gives the file as a
 * string, and `./foo?worker` a `Worker`.
 *
 * A package can also list a name with its query in `exports` or `imports`. Then
 * the name without the query leads to another file, or to none.
 */
export const hasBundlerQuery = (
  specifier: string,
  path: string | null | undefined,
  resolvePath: (specifier: string) => string | null | undefined,
) => {
  // like resolvers, from right to left: `#a?b?raw` can be `#a?b` with a query
  const queryIndex = specifier.lastIndexOf('?')
  return queryIndex > 0 && resolvePath(specifier.slice(0, queryIndex)) === path
}

export const stringifyPath = ({ pathname, query, hash }: ParsedPath) =>
  pathname + query + hash
