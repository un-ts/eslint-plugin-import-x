import type { JSONSchema, TSESLint, TSESTree } from '@typescript-eslint/utils'

export type Importer =
  | TSESTree.ImportDeclaration
  | TSESTree.ExportNamedDeclaration
  | TSESTree.ExportAllDeclaration
  | TSESTree.TSImportEqualsDeclaration
  | TSESTree.CallExpression
  | TSESTree.ImportExpression
  | TSESTree.StringLiteral

export type Visitor = (
  source: TSESTree.StringLiteral,
  importer: Importer,
) => void

export interface ModuleOptions {
  amd?: boolean
  commonjs?: boolean
  esmodule?: boolean
  ignore?: Array<RegExp | string>
}

/**
 * Returns an object of node visitors that will call 'visitor' with every
 * discovered module path.
 */
export function moduleVisitor(visitor: Visitor, options?: ModuleOptions) {
  const ignore = options?.ignore
  const amd = !!options?.amd
  const commonjs = !!options?.commonjs
  // if esmodule is not explicitly disabled, it is assumed to be enabled
  const esmodule = !!{ esmodule: true, ...options }.esmodule

  const ignoreRegExps = ignore == null ? [] : ignore.map(p => new RegExp(p))

  function checkSourceValue(
    source: TSESTree.StringLiteral | null | undefined,
    importer: Importer,
  ) {
    if (source == null) {
      return
    }

    // handle ignore, `search` starts at 0 every time, unlike `test` with `g` or `y` flags
    // eslint-disable-next-line unicorn/prefer-regexp-test -- `test` is stateful with `g`/`y` flags
    if (ignoreRegExps.some(re => String(source.value).search(re) !== -1)) {
      return
    }

    // fire visitor
    visitor(source, importer)
  }

  // for import-y declarations
  function checkSource(
    node:
      | TSESTree.ImportDeclaration
      | TSESTree.ExportNamedDeclaration
      | TSESTree.ExportAllDeclaration,
  ) {
    checkSourceValue(node.source, node)
  }

  // for esmodule dynamic `import()` calls
  function checkImportCall(node: TSESTree.Node) {
    let modulePath
    // refs https://github.com/estree/estree/blob/HEAD/es2020.md#importexpression
    if (node.type === 'ImportExpression') {
      modulePath = node.source
    } else if (node.type === 'CallExpression') {
      // @ts-expect-error this structure is from an older version of eslint
      if (node.callee.type !== 'Import') {
        return
      }
      if (node.arguments.length !== 1) {
        return
      }

      modulePath = node.arguments[0]
    } else {
      throw new TypeError('this should be unreachable')
    }

    if (modulePath.type !== 'Literal') {
      return
    }

    if (typeof modulePath.value !== 'string') {
      return
    }

    checkSourceValue(modulePath, node)
  }

  // for CommonJS `require` calls
  // adapted from @mctep: https://git.io/v4rAu
  function checkCommon(call: TSESTree.CallExpression) {
    if (call.callee.type !== 'Identifier') {
      return
    }
    if (call.callee.name !== 'require') {
      return
    }
    if (call.arguments.length !== 1) {
      return
    }

    const modulePath = call.arguments[0]

    if (modulePath.type !== 'Literal') {
      return
    }
    if (typeof modulePath.value !== 'string') {
      return
    }

    checkSourceValue(modulePath, call)
  }

  // for TypeScript's `import x = require('y')`
  function checkTsImportEquals(node: TSESTree.TSImportEqualsDeclaration) {
    const reference = node.moduleReference
    // `import x = N.M` aliases a namespace, not a module
    if (reference.type !== 'TSExternalModuleReference') {
      return
    }
    checkSourceValue(reference.expression, node)
  }

  function checkAMD(call: TSESTree.CallExpression) {
    if (call.callee.type !== 'Identifier') {
      return
    }
    if (call.callee.name !== 'require' && call.callee.name !== 'define') {
      return
    }
    if (call.arguments.length !== 2) {
      return
    }

    const modules = call.arguments[0]
    if (modules.type !== 'ArrayExpression') {
      return
    }

    for (const element of modules.elements) {
      if (!element) {
        continue
      }

      if (element.type !== 'Literal') {
        continue
      }

      if (typeof element.value !== 'string') {
        continue
      }

      if (element.value === 'require' || element.value === 'exports') {
        continue // magic modules: https://github.com/requirejs/requirejs/wiki/Differences-between-the-simplified-CommonJS-wrapper-and-standard-AMD-define#magic-modules
      }

      checkSourceValue(element, element)
    }
  }

  const visitors = {} as TSESLint.RuleListener

  if (esmodule) {
    Object.assign(visitors, {
      ImportDeclaration: checkSource,
      ExportNamedDeclaration: checkSource,
      ExportAllDeclaration: checkSource,
      CallExpression: checkImportCall,
      ImportExpression: checkImportCall,
    })
  }

  // `import x = require('y')` is a static import declaration written with
  // `require`, so it belongs to both worlds
  if (esmodule || commonjs) {
    visitors.TSImportEqualsDeclaration = checkTsImportEquals
  }

  if (commonjs || amd) {
    const currentCallExpression = visitors.CallExpression
    visitors.CallExpression = function (call) {
      if (currentCallExpression) {
        currentCallExpression(call)
      }
      if (commonjs) {
        checkCommon(call)
      }
      if (amd) {
        checkAMD(call)
      }
    }
  }

  return visitors
}

/**
 * Make an options schema for the module visitor, optionally adding extra
 * fields.
 */
export function makeOptionsSchema(
  additionalProperties?: Record<string, JSONSchema.JSONSchema4>,
) {
  const base: JSONSchema.JSONSchema4 = {
    type: 'object',
    properties: {
      commonjs: { type: 'boolean' },
      amd: { type: 'boolean' },
      esmodule: { type: 'boolean' },
      ignore: {
        type: 'array',
        minItems: 1,
        items: { type: ['string', 'object'] }, // `object` is for `RegExp`s
        uniqueItems: true,
      },
    },
    additionalProperties: false,
  }

  if (additionalProperties) {
    for (const key in additionalProperties) {
      base.properties![key] = additionalProperties[key]
    }
  }

  return base
}

/**
 * Json schema object for options parameter. can be used to build rule options
 * schema object.
 */
export const optionsSchema = makeOptionsSchema()
