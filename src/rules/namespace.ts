import fs from 'node:fs'
import path from 'node:path'

import type { TSESTree, TSESLint } from '@typescript-eslint/utils'

import { mayExposeValue, ModuleInfo } from '../core/index.js'
import { parseComment } from '../core/module-doc.js'
import {
  importDeclaration,
  createRule,
  declaredScope,
  getValue,
  parse,
} from '../utils/index.js'
import { reportModuleParseErrors } from '../utils/report-module-parse-errors.js'

export type MessageId =
  | 'noNamesFound'
  | 'computedReference'
  | 'namespaceMember'
  | 'topLevelNames'
  | 'notFoundInNamespace'
  | 'notFoundInNamespaceDeep'

export interface Options {
  allowComputed?: boolean
}

function processBodyStatement(
  context: TSESLint.RuleContext<MessageId, [Options]>,
  namespaces: Map<string, ModuleInfo | null>,
  declaration: TSESTree.ProgramStatement,
) {
  if (declaration.type !== 'ImportDeclaration') {
    return
  }

  if (declaration.specifiers.length === 0) {
    return
  }

  const imports = ModuleInfo.get(declaration.source.value, context)

  if (imports == null) {
    return
  }

  if (imports.parseError) {
    reportModuleParseErrors(context, imports, declaration)
    return
  }

  for (const specifier of declaration.specifiers) {
    switch (specifier.type) {
      case 'ImportNamespaceSpecifier': {
        if (!imports.hasExports) {
          context.report({
            node: specifier,
            messageId: 'noNamesFound',
            data: {
              module: declaration.source.value,
            },
          })
        }
        namespaces.set(specifier.local.name, imports)
        break
      }
      case 'ImportDefaultSpecifier':
      case 'ImportSpecifier': {
        const meta = imports.getExport(
          'imported' in specifier
            ? getValue(specifier.imported)
            : // default to 'default' for default
              'default',
        )
        const metaNamespace = meta?.getNamespace?.()
        if (!metaNamespace) {
          break
        }
        namespaces.set(specifier.local.name, metaNamespace)
        break
      }
      default:
    }
  }
}

/**
 * Whether `name` exists on the namespace object at runtime. A name exported
 * only as a type (`export type Foo`, `export type { Foo }`, `export type *
 * from`) is erased, so accessing it is as wrong as accessing a missing name.
 */
function hasValueExport(namespace: ModuleInfo, name: string) {
  return namespace.hasExport(name) && mayExposeValue(namespace, name)
}

const TYPESCRIPT_FILE = /\.[cm]?tsx?$/

const jsdocTypeNames = new WeakMap<ModuleInfo, Set<string> | null>()

/**
 * The types a non-TypeScript module declares with JSDoc `@typedef` and
 * `@callback`, or `null` when its types may also come from elsewhere: a
 * package's own declaration files or `@types`, `export *`.
 */
function getJsdocTypeNames(namespace: ModuleInfo) {
  let names = jsdocTypeNames.get(namespace)
  if (names === undefined) {
    names = readJsdocTypeNames(namespace)
    jsdocTypeNames.set(namespace, names)
  }
  return names
}

function readJsdocTypeNames({
  path: filePath,
  starExports,
  context,
}: ModuleInfo) {
  if (
    starExports.length > 0 ||
    filePath.split(path.sep).includes('node_modules')
  ) {
    return null
  }
  try {
    const { comments } = parse(
      filePath,
      fs.readFileSync(filePath, 'utf8'),
      context,
    ).ast
    return comments
      ? new Set(
          comments
            .filter(c => c.type === 'Block' && c.value.startsWith('*'))
            .flatMap(c => parseComment(c.value).tags)
            .filter(tag => tag.tag === 'typedef' || tag.tag === 'callback')
            .map(tag => tag.name),
        )
      : null
  } catch {
    return null
  }
}

/**
 * Whether a member expression is a heritage clause (`class X implements ns.I`,
 * `interface X extends ns.I`). Those are type positions that the parser turns
 * into a `MemberExpression`, so only the existence of the export matters there,
 * not whether it survives to runtime.
 */
function inTypePosition(node: TSESTree.Node) {
  let current = node

  while (
    current.parent?.type === 'MemberExpression' &&
    current.parent.object === current
  ) {
    current = current.parent
  }

  const { parent } = current

  return (
    parent?.type === 'TSClassImplements' ||
    parent?.type === 'TSInterfaceHeritage'
  )
}

/**
 * Types don't shadow values. `@babel/eslint-parser` defines Flow types as
 * variables, so they are only recognized by their nodes.
 */
function isTypeDefinition(def: TSESLint.Scope.Definition) {
  const defType: string = def.type
  const nodeType: string = def.node.type
  return (
    defType === 'Type' ||
    defType === 'TypeParameter' ||
    nodeType === 'TypeAlias' ||
    nodeType === 'InterfaceDeclaration'
  )
}

/**
 * The type of the scope that declares the value `name`, as seen from `node`.
 *
 * `declaredScope()` needs a reference for the identifier, which isn't always
 * recorded for a `JSXIdentifier`: never by `@babel/eslint-parser` or by espree
 * before ESLint v10, and only for the opening tag by espree since v10.
 */
function declaredScopeByName(
  context: TSESLint.RuleContext<MessageId, [Options]>,
  node: TSESTree.Node,
  name: string,
) {
  let scope: TSESLint.Scope.Scope | null = context.sourceCode.getScope(node)
  while (scope !== null) {
    // a parameter default can't see what the function body declares
    const bodyStart =
      scope.type === 'function' && scope.block.type !== 'Program'
        ? scope.block.body?.range[0]
        : undefined
    const inParams = bodyStart !== undefined && node.range[0] < bodyStart

    if (
      scope.set
        .get(name)
        ?.defs.some(
          def =>
            !isTypeDefinition(def) &&
            !(inParams && def.name.range[0] >= bodyStart),
        )
    ) {
      return scope.type
    }
    scope = scope.upper
  }
  return
}

function makeMessage(
  last:
    TSESTree.Identifier | TSESTree.PrivateIdentifier | TSESTree.JSXIdentifier,
  namepath: string[],
  node: TSESTree.Node = last,
) {
  const messageId =
    namepath.length > 1 ? 'notFoundInNamespaceDeep' : 'notFoundInNamespace'
  return {
    node,
    messageId,
    data: {
      name: last.name,
      namepath: namepath.join('.'),
    },
  } as const
}

export default createRule<[Options], MessageId>({
  name: 'namespace',
  meta: {
    type: 'problem',
    docs: {
      category: 'Static analysis',
      description:
        'Ensure imported namespaces contain dereferenced properties as they are dereferenced.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowComputed: {
            description:
              'If `false`, will report computed (and thus, un-lintable) references to namespace members.',
            type: 'boolean',
            default: false,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      noNamesFound: "No exported names found in module '{{module}}'.",
      computedReference:
        "Unable to validate computed reference to imported namespace '{{namespace}}'.",
      namespaceMember: "Assignment to member of namespace '{{namespace}}'.",
      topLevelNames: 'Only destructure top-level names.',
      notFoundInNamespace:
        "'{{name}}' not found in imported namespace '{{namepath}}'.",
      notFoundInNamespaceDeep:
        "'{{name}}' not found in deeply imported namespace '{{namepath}}'.",
    },
  },
  defaultOptions: [
    {
      allowComputed: false,
    },
  ],
  create(context) {
    // read options
    const { allowComputed } = context.options[0] || {}

    const namespaces = new Map<string, ModuleInfo | null>()

    return {
      // pick up all imports at body entry time, to properly respect hoisting
      Program({ body }) {
        for (const x of body) {
          processBodyStatement(context, namespaces, x)
        }
      },

      // same as above, but does not add names to local map
      ExportNamespaceSpecifier(namespace) {
        const declaration = importDeclaration(
          context,
          namespace as TSESTree.ImportDefaultSpecifier,
        )

        const imports = ModuleInfo.get(declaration.source.value, context)
        if (imports == null) {
          return null
        }

        if (imports.parseError) {
          reportModuleParseErrors(context, imports, declaration)
          return
        }

        if (!imports.hasExports) {
          context.report({
            node: namespace,
            messageId: 'noNamesFound',
            data: {
              module: declaration.source.value,
            },
          })
        }
      },

      // todo: check for possible redefinition

      MemberExpression(dereference) {
        if (dereference.object.type !== 'Identifier') {
          return
        }

        if (!namespaces.has(dereference.object.name)) {
          return
        }

        if (declaredScope(context, dereference.object) !== 'module') {
          return
        }

        const parent = dereference!.parent

        if (
          parent?.type === 'AssignmentExpression' &&
          parent.left === dereference
        ) {
          context.report({
            node: parent,
            messageId: 'namespaceMember',
            data: {
              namespace: dereference.object.name,
            },
          })
        }

        // go deep
        let namespace = namespaces.get(dereference.object.name)

        const namepath = [dereference.object.name]

        let deref: TSESTree.Node | undefined = dereference

        // heritage clauses reference types, so a type-only export is fine there
        const typePosition = inTypePosition(dereference)

        // while property is namespace and parent is member expression, keep validating
        while (
          namespace instanceof ModuleInfo &&
          deref?.type === 'MemberExpression'
        ) {
          if (deref.computed) {
            if (!allowComputed) {
              context.report({
                node: deref.property,
                messageId: 'computedReference',
                data: { namespace: namepath.join('.') },
              })
            }
            return
          }

          if (
            !(typePosition
              ? namespace.hasExport(deref.property.name) ||
                (!TYPESCRIPT_FILE.test(namespace.path) &&
                  (getJsdocTypeNames(namespace)?.has(deref.property.name) ??
                    true))
              : hasValueExport(namespace, deref.property.name))
          ) {
            context.report(makeMessage(deref.property, namepath))
            break
          }

          const exported = namespace.getExport(deref.property.name)

          if (exported == null) {
            return
          }

          // stash and pop
          namepath.push(deref.property.name)
          namespace = exported.getNamespace?.()

          deref = deref.parent
        }
      },

      VariableDeclarator(node) {
        const { id, init } = node

        if (init == null) {
          return
        }
        if (init.type !== 'Identifier') {
          return
        }
        if (!namespaces.has(init.name)) {
          return
        }

        // check for redefinition in intermediate scopes
        if (declaredScope(context, init) !== 'module') {
          return
        }

        const initName = init.name

        // DFS traverse child namespaces
        function testKey(
          pattern: TSESTree.Node,
          namespace?: ModuleInfo | null,
          path: string[] = [initName],
        ) {
          if (!(namespace instanceof ModuleInfo)) {
            return
          }

          // `const { a: { b } = {} } = ns`: a default wraps the nested pattern
          if (pattern.type === 'AssignmentPattern') {
            pattern = pattern.left
          }

          if (pattern.type !== 'ObjectPattern') {
            return
          }

          for (const property of pattern.properties) {
            if (
              // @ts-expect-error - experimental type
              property.type === 'ExperimentalRestProperty' ||
              property.type === 'RestElement' ||
              !property.key
            ) {
              continue
            }

            // `const { [key]: value } = ns` reads the member named by the value
            // of `key`, which can't be checked statically
            if (property.computed) {
              if (!allowComputed) {
                context.report({
                  node: property.key,
                  messageId: 'computedReference',
                  data: { namespace: path.join('.') },
                })
              }
              continue
            }

            if (property.key.type !== 'Identifier') {
              context.report({
                node: property,
                messageId: 'topLevelNames',
              })
              continue
            }

            if (!hasValueExport(namespace, property.key.name)) {
              context.report(makeMessage(property.key, path, property))
              continue
            }

            path.push(property.key.name)

            const dependencyExport = namespace.getExport(property.key.name)

            // could be null when ignored or ambiguous
            if (dependencyExport != null) {
              testKey(property.value, dependencyExport.getNamespace?.(), path)
            }

            path.pop()
          }
        }

        testKey(id, namespaces.get(init.name))
      },

      JSXMemberExpression({ object, property }) {
        if (
          !('name' in object) ||
          typeof object.name !== 'string' ||
          !namespaces.has(object.name)
        ) {
          return
        }

        if (declaredScopeByName(context, object, object.name) !== 'module') {
          return
        }

        const namespace = namespaces.get(object.name)!

        if (!hasValueExport(namespace, property.name)) {
          context.report(makeMessage(property, [object.name]))
        }
      },
    }
  },
})
