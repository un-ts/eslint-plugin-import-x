import { Minimatch } from 'minimatch'

import {
  importType,
  createRule,
  moduleVisitor,
  resolve,
} from '../utils/index.js'

// minimatch patterns are expected to use / path separators, like import
// statements, so normalize paths to use the same
function normalizeSep(somePath: string) {
  return somePath.replaceAll('\\', '/')
}

function toSteps(somePath: string) {
  return normalizeSep(somePath)
    .split('/')
    .filter(step => step && step !== '.')
    .reduce<string[]>((acc, step) => {
      if (step === '..') {
        return acc.slice(0, -1)
      }
      return [...acc, step]
    }, [])
}

// `Minimatch#match` doesn't let a trailing `/**` match the directory itself,
// as `lodash/**` should match `lodash`, so each brace alternative ending in
// `/**` also matches its directory. A negated pattern matches neither.
function toMatcher(pattern: string) {
  const mm = new Minimatch(pattern, { dot: true })
  const dirs: Minimatch[] = []
  for (const glob of mm.globSet) {
    const dir = glob.replace(/(\/\*\*)+$/, '')
    if (dir !== glob) {
      dirs.push(
        new Minimatch(dir, { dot: true, nocomment: true, nonegate: true }),
      )
    }
  }
  const inDir = (path: string) => dirs.some(dir => dir.match(path))
  return mm.negate
    ? // The empty path is what `.`, `./` and `..` normalize to; `makeRe` never
      // matched it, so a negated pattern must not either.
      (path: string) => path !== '' && mm.match(path) && !inDir(path)
    : (path: string) => mm.match(path) || inDir(path)
}

const matcherCache = new Map<string, ReturnType<typeof toMatcher>>()

function toMatchers(patterns: string[] = []) {
  const matchers = []
  for (const pattern of patterns) {
    // `new Minimatch('')` matches the empty path that `.`, `./` and `..`
    // normalize to, so drop empty patterns.
    if (!pattern) {
      continue
    }

    let matcher = matcherCache.get(pattern)
    if (!matcher) {
      matcher = toMatcher(pattern)
      matcherCache.set(pattern, matcher)
    }
    matchers.push(matcher)
  }
  return matchers
}

const potentialViolationTypes = new Set([
  'parent',
  'index',
  'sibling',
  'external',
  'internal',
])

export interface Options {
  allow?: string[]
  forbid?: string[]
}

export type MessageId = 'noAllowed'

export default createRule<[Options?], MessageId>({
  name: 'no-internal-modules',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Static analysis',
      description: 'Forbid importing the submodules of other modules.',
    },
    schema: [
      {
        anyOf: [
          {
            type: 'object',
            properties: {
              allow: {
                type: 'array',
                items: {
                  type: 'string',
                },
              },
            },
            additionalProperties: false,
          },
          {
            type: 'object',
            properties: {
              forbid: {
                type: 'array',
                items: {
                  type: 'string',
                },
              },
            },
            additionalProperties: false,
          },
        ],
      },
    ],
    messages: {
      noAllowed: `Reaching to "{{importPath}}" is not allowed.`,
    },
  },
  defaultOptions: [],
  create(context) {
    const options = context.options[0] || {}
    const allowMatchers = toMatchers(options.allow)
    const forbidMatchers = toMatchers(options.forbid)

    // test if reaching to this destination is allowed
    function reachingAllowed(importPath: string) {
      return allowMatchers.some(match => match(importPath))
    }

    // test if reaching to this destination is forbidden
    function reachingForbidden(importPath: string) {
      return forbidMatchers.some(match => match(importPath))
    }

    function isAllowViolation(importPath: string) {
      const steps = toSteps(importPath)

      const nonScopeSteps = steps.filter(step => step.indexOf('@') !== 0)
      if (nonScopeSteps.length <= 1) {
        return false
      }

      // before trying to resolve, see if the raw import (with relative
      // segments resolved) matches an allowed pattern
      const justSteps = steps.join('/')
      if (reachingAllowed(justSteps) || reachingAllowed(`/${justSteps}`)) {
        return false
      }

      // if the import statement doesn't match directly, try to match the
      // resolved path if the import is resolvable
      const resolved = resolve(importPath, context)

      // this import was not allowed by the allowed paths, and reaches
      // so it is a violation
      return resolved != null && !reachingAllowed(normalizeSep(resolved))
    }

    function isForbidViolation(importPath: string) {
      const steps = toSteps(importPath)

      // before trying to resolve, see if the raw import (with relative
      // segments resolved) matches a forbidden pattern
      const justSteps = steps.join('/')

      if (reachingForbidden(justSteps) || reachingForbidden(`/${justSteps}`)) {
        return true
      }

      // if the import statement doesn't match directly, try to match the
      // resolved path if the import is resolvable
      const resolved = resolve(importPath, context)

      // this import was not forbidden by the forbidden paths so it is not a violation
      return resolved != null && reachingForbidden(normalizeSep(resolved))
    }

    // find a directory that is being reached into, but which shouldn't be
    const isReachViolation = options.forbid
      ? isForbidViolation
      : isAllowViolation

    return moduleVisitor(
      source => {
        const importPath = source.value
        if (
          potentialViolationTypes.has(importType(importPath, context)) &&
          isReachViolation(importPath)
        ) {
          context.report({
            node: source,
            messageId: 'noAllowed',
            data: {
              importPath,
            },
          })
        }
      },
      { commonjs: true },
    )
  },
})
