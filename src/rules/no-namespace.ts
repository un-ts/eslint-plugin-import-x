/** Rule to disallow namespace import */

import type { TSESLint, TSESTree } from '@typescript-eslint/utils'
import { minimatch } from 'minimatch'

import {
  createRule,
  declaredScope,
  isIntrinsicElementTag,
  visit,
} from '../utils/index.js'

export type MessageId = 'noNamespace'

export interface Options {
  ignore?: string[]
}

export default createRule<[Options?], MessageId>({
  name: 'no-namespace',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description: 'Forbid namespace (a.k.a. "wildcard" `*`) imports.',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          ignore: {
            type: 'array',
            items: {
              type: 'string',
            },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      noNamespace: 'Unexpected namespace import.',
    },
  },
  defaultOptions: [],
  create(context) {
    const firstOption = context.options[0] || {}
    const ignoreGlobs = firstOption.ignore

    return {
      ImportNamespaceSpecifier(node) {
        if (
          // `import defer` only allows a namespace import
          node.parent.phase === 'defer' ||
          ignoreGlobs?.find(glob =>
            minimatch(node.parent.source.value, glob, {
              matchBase: true,
              nocomment: true,
            }),
          )
        ) {
          return
        }

        const scopeVariables = context.sourceCode.getScope(node).variables
        const namespaceVariable = scopeVariables.find(variable =>
          variable.defs.some(def => def.node === node),
        )!
        const namespaceIdentifiers = new Set<
          TSESTree.Identifier | TSESTree.JSXIdentifier
        >(
          namespaceVariable.references.map(
            reference => reference.identifier as TSESTree.Identifier,
          ),
        )
        const { roots: jsxTagRoots, hasJSX } = getJSXTagRoots(context)
        for (const { identifier, intrinsic } of jsxTagRoots) {
          if (
            !intrinsic &&
            identifier.name === namespaceVariable.name &&
            declaredScope(context, identifier) === 'module'
          ) {
            namespaceIdentifiers.add(identifier)
          }
        }
        const identifiers = [...namespaceIdentifiers]
        const jsxImportNames = new Set<string>()
        for (const identifier of identifiers) {
          const parent = identifier.parent
          if (parent?.type === 'JSXMemberExpression') {
            jsxImportNames.add(getMemberPropertyName(parent))
          }
        }
        const canFix =
          identifiers.length > 0 &&
          // The classic JSX factory (`React.createElement`) relies on this
          // binding; removing it would break JSX without a global `React`.
          !(hasJSX && namespaceVariable.name === 'React') &&
          !usesNamespaceAsObject(identifiers) &&
          identifiers.every(identifier =>
            isBindableName(
              getMemberPropertyName(
                identifier.parent as
                  TSESTree.MemberExpression | TSESTree.JSXMemberExpression,
              ),
            ),
          )

        context.report({
          node,
          messageId: `noNamespace`,
          fix: canFix
            ? fixer => {
                const scopeManager = context.sourceCode.scopeManager!
                const fixes: TSESLint.RuleFix[] = []

                // Pass 1: Collect variable names that are already in scope for each reference we want
                // to transform, so that we can be sure that we choose non-conflicting import names
                // No prototype: exports may be named like its members, e.g. `_.toString`
                const importNameConflicts: Record<
                  string,
                  Set<string>
                > = Object.create(null)
                for (const identifier of identifiers) {
                  const parent = identifier.parent
                  if (
                    parent &&
                    (parent.type === 'MemberExpression' ||
                      parent.type === 'JSXMemberExpression')
                  ) {
                    const importName = getMemberPropertyName(parent)
                    const localConflicts = getVariableNamesInScope(
                      scopeManager,
                      parent,
                      namespaceVariable.scope,
                    )
                    if (importNameConflicts[importName]) {
                      for (const c of localConflicts)
                        importNameConflicts[importName].add(c)
                    } else {
                      importNameConflicts[importName] = localConflicts
                    }
                  }
                }

                // Names in the module scope and above conflict for every reference, and a
                // global used anywhere in the module would be shadowed by the new import
                const outerNames = new Set(
                  scopeManager.globalScope!.through.map(
                    reference => reference.identifier.name,
                  ),
                )
                for (
                  let scope: TSESLint.Scope.Scope | null =
                    namespaceVariable.scope;
                  scope;
                  scope = scope.upper
                ) {
                  for (const variable of scope.variables) {
                    outerNames.add(variable.name)
                  }
                }
                // non-intrinsic JSX tag names aren't recorded as references by all parsers
                for (const { identifier, intrinsic } of jsxTagRoots) {
                  if (!intrinsic) {
                    outerNames.add(identifier.name)
                  }
                }

                // Choose new names for each import
                const importNames = Object.keys(importNameConflicts)
                const importLocalNames = generateLocalNames(
                  importNames,
                  importNameConflicts,
                  outerNames,
                  namespaceVariable.name,
                  jsxImportNames,
                )

                // Replace the ImportNamespaceSpecifier with a list of ImportSpecifiers
                const namedImportSpecifiers = importNames.map(importName =>
                  importName === importLocalNames[importName]
                    ? importName
                    : `${importName} as ${importLocalNames[importName]}`,
                )
                fixes.push(
                  fixer.replaceText(
                    node,
                    `{ ${namedImportSpecifiers.join(', ')} }`,
                  ),
                )

                // Pass 2: Replace references to the namespace with references to the named imports
                for (const identifier of identifiers) {
                  const parent = identifier.parent
                  if (
                    parent &&
                    (parent.type === 'MemberExpression' ||
                      parent.type === 'JSXMemberExpression')
                  ) {
                    const importName = getMemberPropertyName(parent)
                    fixes.push(
                      fixer.replaceText(parent, importLocalNames[importName]),
                    )
                  }
                }

                return fixes
              }
            : null,
        })
      },
    }
  },
})

function usesNamespaceAsObject(
  namespaceIdentifiers: Array<TSESTree.Identifier | TSESTree.JSXIdentifier>,
) {
  return !namespaceIdentifiers.every(identifier => {
    const parent = identifier.parent

    // `namespace.x` or `namespace['x']`, but not `namespace[x]` or `x[namespace]`
    return (
      (parent &&
        parent.type === 'MemberExpression' &&
        parent.object === identifier &&
        (parent.computed
          ? parent.property.type === 'Literal' &&
            typeof parent.property.value === 'string'
          : parent.property.type === 'Identifier')) ||
      (parent?.type === 'JSXMemberExpression' && parent.object === identifier)
    )
  })
}

function getMemberPropertyName(
  memberExpression: TSESTree.MemberExpression | TSESTree.JSXMemberExpression,
) {
  if (memberExpression.type === 'JSXMemberExpression') {
    return memberExpression.property.name
  }
  return memberExpression.property.type === 'Identifier'
    ? memberExpression.property.name
    : (memberExpression.property as TSESTree.StringLiteral).value
}

function getJSXTagRoots(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
) {
  const roots: Array<{
    identifier: TSESTree.JSXIdentifier
    intrinsic: boolean
  }> = []
  let hasJSX = false
  const addRoot = (tagName: TSESTree.JSXTagNameExpression) => {
    let current: TSESTree.Node = tagName
    while (current.type === 'JSXMemberExpression') {
      current = current.object
    }
    if (current.type === 'JSXIdentifier') {
      roots.push({
        identifier: current,
        intrinsic: isIntrinsicElementTag(tagName),
      })
    }
  }

  visit(context.sourceCode.ast, context.sourceCode.visitorKeys, {
    JSXOpeningElement(node) {
      hasJSX = true
      addRoot((node as TSESTree.JSXOpeningElement).name)
    },
    JSXClosingElement(node) {
      addRoot((node as TSESTree.JSXClosingElement).name)
    },
    JSXFragment() {
      hasJSX = true
    },
  })

  return { roots, hasJSX }
}

function getVariableNamesInScope(
  scopeManager: TSESLint.Scope.ScopeManager,
  node: TSESTree.Node,
  namespaceScope: TSESLint.Scope.Scope,
) {
  let currentNode: TSESTree.Node = node
  let scope = scopeManager.acquire(currentNode)
  while (scope == null) {
    currentNode = currentNode.parent!
    scope = scopeManager.acquire(currentNode, true)
  }
  // A name declared in any scope between this reference and the namespace import
  // would shadow the new import here
  const names = new Set<string>()
  for (
    let current: TSESLint.Scope.Scope | null = scope;
    current && current !== namespaceScope;
    current = current.upper
  ) {
    for (const variable of current.variables) {
      names.add(variable.name)
    }
  }
  return names
}

const RESERVED_WORDS = new Set([
  'arguments',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'eval',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'let',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
])

// `ns.default` or `ns['some-key']` can't become a plain named import
function isBindableName(name: string) {
  return /^[$A-Z_a-z][\w$]*$/.test(name) && !RESERVED_WORDS.has(name)
}

function generateLocalNames(
  names: string[],
  nameConflicts: Record<string, Set<string>>,
  outerNames: Set<string>,
  namespaceName: string,
  jsxImportNames: Set<string>,
) {
  const localNames: Record<string, string> = Object.create(null)
  // Names chosen for earlier imports are taken too, or two imports would
  // declare the same local name
  const usedNames = new Set(outerNames)
  const capitalize = (name: string) =>
    /^[a-z]/.test(name) ? `${name[0].toUpperCase()}${name.slice(1)}` : name
  for (const name of names) {
    const isTaken = (localName: string) =>
      nameConflicts[name].has(localName) || usedNames.has(localName)
    // a lowercase tag name is an intrinsic element, not the imported binding
    const isJSX = jsxImportNames.has(name)
    const preferredName = isJSX ? capitalize(name) : name
    let localName = preferredName
    if (isTaken(preferredName)) {
      const fallbackName = isJSX
        ? `${capitalize(namespaceName)}${preferredName}`
        : `${namespaceName}_${preferredName}`
      if (isTaken(fallbackName)) {
        let i = 1
        const numberedName = (index: number) =>
          isJSX ? `${fallbackName}${index}` : `${fallbackName}_${index}`
        while (isTaken(numberedName(i))) i++
        localName = numberedName(i)
      } else {
        localName = fallbackName
      }
    }
    localNames[name] = localName
    usedNames.add(localName)
  }
  return localNames
}
