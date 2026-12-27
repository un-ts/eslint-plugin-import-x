import fs from 'node:fs'
import path from 'node:path'

import type { TSESTree } from '@typescript-eslint/utils'
import { minimatch } from 'minimatch'

import type { PackageJson, RuleContext } from '../types.js'
import {
  createRule,
  moduleVisitor,
  resolve,
  pkgUp,
  importType,
  getFilePackageName,
  getNpmInstallCommand,
  isTypeOnlyImportOrExport,
} from '../utils/index.js'

export type PackageDeps = ReturnType<typeof extractDepFields>

const depFieldCache = new Map<string, PackageDeps>()

function hasKeys(obj: object = {}) {
  return Object.keys(obj).length > 0
}

function arrayOrKeys(arrayOrObject: object | string[]) {
  return Array.isArray(arrayOrObject)
    ? (arrayOrObject as string[])
    : Object.keys(arrayOrObject)
}

function readJSON<T>(jsonPath: string, throwException: boolean) {
  try {
    return JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as T
  } catch (error) {
    if (throwException) {
      throw error
    }
  }
}

function extractDepFields(pkg: PackageJson) {
  return {
    dependencies: pkg.dependencies || {},
    devDependencies: pkg.devDependencies || {},
    optionalDependencies: pkg.optionalDependencies || {},
    peerDependencies: pkg.peerDependencies || {},
    // bundleDependencies is an array per npm spec; this rule also accepts an object form for backward compatibility, which is not part of the npm spec
    bundledDependencies: arrayOrKeys(
      pkg.bundleDependencies || pkg.bundledDependencies || [],
    ),
  }
}

function getPackageDepFields(packageJsonPath: string, throwAtRead: boolean) {
  if (!depFieldCache.has(packageJsonPath)) {
    const packageJson = readJSON<PackageJson>(packageJsonPath, throwAtRead)
    if (packageJson) {
      const depFields = extractDepFields(packageJson)
      depFieldCache.set(packageJsonPath, depFields)
    }
  }
  return depFieldCache.get(packageJsonPath)
}

function mergeDependencyFields(target: PackageDeps, source: PackageDeps) {
  Object.assign(target.dependencies, source.dependencies)
  Object.assign(target.devDependencies, source.devDependencies)
  Object.assign(target.optionalDependencies, source.optionalDependencies)
  Object.assign(target.peerDependencies, source.peerDependencies)
  target.bundledDependencies = [
    ...new Set([...target.bundledDependencies, ...source.bundledDependencies]),
  ]
}

function getDependencies(
  context: RuleContext,
  closestPackageJsonPath: string | null,
  packageDir?: string | string[],
) {
  let paths: string[] = []

  try {
    const packageContent: PackageDeps = {
      dependencies: {},
      devDependencies: {},
      optionalDependencies: {},
      peerDependencies: {},
      bundledDependencies: [],
    }

    // Always merge the closest `package.json` too: in a workspace the linted
    // file's own manifest declares its dependencies, even when `packageDir`
    // points at the shared root manifest.
    if (closestPackageJsonPath) {
      const closestPackageContent = getPackageDepFields(
        closestPackageJsonPath,
        false,
      )
      if (closestPackageContent) {
        mergeDependencyFields(packageContent, closestPackageContent)
      }
    }

    if (packageDir && packageDir.length > 0) {
      paths = Array.isArray(packageDir)
        ? packageDir.map(dir => path.resolve(dir))
        : [path.resolve(packageDir)]
    }

    // Layer in any deps from `packageDir` on top of the closest match.
    for (const dir of paths) {
      const packageJsonPath = path.resolve(dir, 'package.json')
      const packageContent_ = getPackageDepFields(
        packageJsonPath,
        paths.length === 1,
      )
      if (packageContent_) {
        mergeDependencyFields(packageContent, packageContent_)
      }
    }

    if (
      ![
        packageContent.dependencies,
        packageContent.devDependencies,
        packageContent.optionalDependencies,
        packageContent.peerDependencies,
        packageContent.bundledDependencies,
      ].some(hasKeys)
    ) {
      return
    }

    return packageContent
  } catch (error_) {
    const error = error_ as Error & { code: string }

    if (paths.length > 0 && error.code === 'ENOENT') {
      context.report({
        messageId: 'pkgNotFound',
        loc: { line: 0, column: 0 },
      })
    }
    if (error.name === 'JSONError' || error instanceof SyntaxError) {
      context.report({
        messageId: 'pkgUnparsable',
        data: { error: error.message },
        loc: { line: 0, column: 0 },
      })
    }
  }
}

function getModuleOriginalName(name: string) {
  const [first, second] = name.split('/', 2)
  return first.startsWith('@') ? `${first}/${second}` : first
}

interface PackageIdentity {
  name?: string
  exports?: PackageJson['exports']
}

// Node.js resolves a package self-reference through the `exports` field of the
// package.json closest to the linting file, independently of `packageDir`.
function getSelfPackage(
  packageJsonPath: string | null,
): PackageIdentity | undefined {
  if (!packageJsonPath) {
    return
  }

  const packageJson = readJSON<PackageJson>(packageJsonPath, false)

  return (
    packageJson && {
      name: packageJson.name,
      exports: packageJson.exports,
    }
  )
}

export interface DepDeclaration {
  isInDeps: boolean
  isInDevDeps: boolean
  isInOptDeps: boolean
  isInPeerDeps: boolean
  isInBundledDeps: boolean
}

function checkDependencyDeclaration(
  deps: PackageDeps,
  packageName: string,
  declarationStatus?: DepDeclaration,
) {
  const newDeclarationStatus = declarationStatus || {
    isInDeps: false,
    isInDevDeps: false,
    isInOptDeps: false,
    isInPeerDeps: false,
    isInBundledDeps: false,
  }

  // in case of sub package.json inside a module
  // check the dependencies on all hierarchy
  const packageHierarchy: string[] = []
  const packageNameParts = packageName ? packageName.split('/') : []

  for (const [index, namePart] of packageNameParts.entries()) {
    if (!namePart.startsWith('@')) {
      const ancestor = packageNameParts.slice(0, index + 1).join('/')
      packageHierarchy.push(ancestor)
    }
  }

  return packageHierarchy.reduce(
    (result, ancestorName) => ({
      isInDeps:
        result.isInDeps || Object.hasOwn(deps.dependencies, ancestorName),
      isInDevDeps:
        result.isInDevDeps || Object.hasOwn(deps.devDependencies, ancestorName),
      isInOptDeps:
        result.isInOptDeps ||
        Object.hasOwn(deps.optionalDependencies, ancestorName),
      isInPeerDeps:
        result.isInPeerDeps ||
        Object.hasOwn(deps.peerDependencies, ancestorName),
      isInBundledDeps:
        result.isInBundledDeps ||
        deps.bundledDependencies.includes(ancestorName),
    }),
    newDeclarationStatus,
  )
}

export interface DepsOptions {
  allowDevDeps: boolean
  allowOptDeps: boolean
  allowPeerDeps: boolean
  allowBundledDeps: boolean
  verifyInternalDeps: boolean
  verifyTypeImports: boolean
}

// derive the runtime package a DefinitelyTyped `@types/*` package provides types for,
// mirroring TypeScript's `getPackageNameFromTypesPackageName`: `@types/babel__core` -> `@babel/core`
function runtimePackageNameFromTypesPackageName(packageName: string) {
  const innerPackageName = packageName.slice('@types/'.length)
  return innerPackageName.includes('__')
    ? `@${innerPackageName.replace('__', '/')}`
    : innerPackageName
}

function isAllowed(
  declarationStatus: DepDeclaration,
  depsOptions: DepsOptions,
) {
  return (
    declarationStatus.isInDeps ||
    (depsOptions.allowDevDeps && declarationStatus.isInDevDeps) ||
    (depsOptions.allowPeerDeps && declarationStatus.isInPeerDeps) ||
    (depsOptions.allowOptDeps && declarationStatus.isInOptDeps) ||
    (depsOptions.allowBundledDeps && declarationStatus.isInBundledDeps)
  )
}

function reportIfMissing(
  context: RuleContext<MessageId>,
  deps: PackageDeps,
  depsOptions: DepsOptions,
  node: TSESTree.Node,
  name: string,
  whitelist: Set<string> | undefined,
  selfPackage: PackageIdentity | undefined,
  providers: Map<string, string[]>,
) {
  const isTypeImport = isTypeOnlyImportOrExport(node)

  // Do not report when importing types unless option is enabled
  if (!depsOptions.verifyTypeImports && isTypeImport) {
    return
  }

  const typeOfImport = importType(name, context)

  if (
    typeOfImport !== 'external' &&
    (typeOfImport !== 'internal' || !depsOptions.verifyInternalDeps)
  ) {
    return
  }

  const importPackageName = getModuleOriginalName(name)
  const resolved = resolve(name, context)

  // test the real name from the resolved package.json
  // if not aliased imports (alias/react for example), importPackageName can be misinterpreted
  const realPackageName = resolved ? getFilePackageName(resolved) : undefined

  // A package does not need a `node_modules` entry to import itself, so an
  // unresolved import can still be a self-reference and has to be checked.
  // A resolver alias can also point the package's own name elsewhere.
  if (
    selfPackage &&
    importPackageName === selfPackage.name &&
    (realPackageName === undefined || realPackageName === selfPackage.name)
  ) {
    if (!selfPackage.exports && !whitelist?.has(importPackageName)) {
      context.report({
        node,
        messageId: 'selfImport',
        data: {
          packageName: importPackageName,
        },
      })
    }

    return
  }

  if (!resolved) {
    return
  }

  let declarationStatus = checkDependencyDeclaration(deps, importPackageName)

  if (isAllowed(declarationStatus, depsOptions)) {
    return
  }

  const isDeclarationFile = /\.d\.[cm]?ts$/.test(context.physicalFilename)
  const runtimePackageName =
    (!isTypeImport || isDeclarationFile) &&
    realPackageName?.startsWith('@types/')
      ? runtimePackageNameFromTypesPackageName(realPackageName)
      : undefined

  // Declaration files emit no JavaScript, even for a side-effect import.
  const packageName =
    runtimePackageName && !isDeclarationFile
      ? runtimePackageName
      : realPackageName || importPackageName

  if (realPackageName && realPackageName !== importPackageName) {
    declarationStatus = checkDependencyDeclaration(
      deps,
      packageName,
      declarationStatus,
    )

    if (isAllowed(declarationStatus, depsOptions)) {
      return
    }
  }

  if (
    whitelist?.has(realPackageName || importPackageName) ||
    (runtimePackageName && whitelist?.has(runtimePackageName))
  ) {
    return
  }

  // A declaration file can also use the runtime package or its providers.
  if (runtimePackageName && isDeclarationFile) {
    for (const name of [
      runtimePackageName,
      ...(providers.get(runtimePackageName) ?? []),
    ]) {
      if (isAllowed(checkDependencyDeclaration(deps, name), depsOptions)) {
        return
      }
    }
  }

  // Report only the selected package's fields, not those of its alias or runtime.
  if (runtimePackageName) {
    declarationStatus = checkDependencyDeclaration(deps, packageName)
  }

  // a package that a declared metapackage provides is declared the same way
  const metapackages = providers.get(packageName)
  if (metapackages) {
    for (const metapackage of metapackages) {
      declarationStatus = checkDependencyDeclaration(
        deps,
        metapackage,
        declarationStatus,
      )
    }
    if (isAllowed(declarationStatus, depsOptions)) {
      return
    }
  }

  if (declarationStatus.isInDevDeps && !depsOptions.allowDevDeps) {
    context.report({
      node,
      messageId: 'devDep',
      data: {
        packageName,
      },
    })
    return
  }

  if (declarationStatus.isInOptDeps && !depsOptions.allowOptDeps) {
    context.report({
      node,
      messageId: 'optDep',
      data: {
        packageName,
      },
    })
    return
  }

  context.report({
    node,
    messageId: 'missing',
    data: {
      packageName,
    },
  })
}

function testConfig(
  config: string[] | boolean | undefined,
  context: RuleContext,
) {
  // Simplest configuration first, either a boolean or nothing.
  if (typeof config === 'boolean' || config === undefined) {
    return config
  }
  const filename = context.physicalFilename
  // Array of globs.
  return config.some(
    c =>
      minimatch(filename, c, { dot: true }) ||
      minimatch(filename, path.resolve(context.cwd, c), {
        dot: true,
        windowsPathsNoEscape: true,
      }) ||
      minimatch(filename, path.resolve(c), {
        dot: true,
        windowsPathsNoEscape: true,
      }),
  )
}

export interface Options {
  packageDir?: string | string[]
  devDependencies?: boolean | string[]
  optionalDependencies?: boolean | string[]
  peerDependencies?: boolean | string[]
  bundledDependencies?: boolean | string[]
  includeInternal?: boolean
  includeTypes?: boolean
  whitelist?: string[]
  transitiveDependencies?: Record<string, string[]>
}

export type MessageId =
  | 'pkgNotFound'
  | 'pkgUnparsable'
  | 'devDep'
  | 'optDep'
  | 'missing'
  | 'selfImport'

export default createRule<[Options?], MessageId>({
  name: 'no-extraneous-dependencies',
  meta: {
    type: 'problem',
    docs: {
      category: 'Helpful warnings',
      description: 'Forbid the use of extraneous packages.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          devDependencies: { type: ['boolean', 'array'] },
          optionalDependencies: { type: ['boolean', 'array'] },
          peerDependencies: { type: ['boolean', 'array'] },
          bundledDependencies: { type: ['boolean', 'array'] },
          packageDir: { type: ['string', 'array'] },
          includeInternal: { type: ['boolean'] },
          includeTypes: { type: ['boolean'] },
          whitelist: { type: ['array'] },
          transitiveDependencies: {
            type: 'object',
            additionalProperties: {
              type: 'array',
              items: { type: 'string' },
            },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      pkgNotFound: 'The package.json file could not be found.',
      pkgUnparsable: 'The package.json file could not be parsed: {{error}}',
      devDep:
        "'{{packageName}}' should be listed in the project's dependencies, not devDependencies.",
      optDep:
        "'{{packageName}}' should be listed in the project's dependencies, not optionalDependencies.",
      missing: `'{{packageName}}' should be listed in the project's dependencies. Run '${getNpmInstallCommand('{{packageName}}')}' to add it`,
      selfImport:
        "'{{packageName}}' may only import itself if the exports field is defined in package.json",
    },
  },
  defaultOptions: [],
  create(context) {
    const options = context.options[0] || {}

    const closestPackageJsonPath = pkgUp({
      cwd: context.physicalFilename,
    })
    const deps =
      getDependencies(context, closestPackageJsonPath, options.packageDir) ||
      extractDepFields({})
    const selfPackage = getSelfPackage(closestPackageJsonPath)

    // the metapackages that provide each package
    const providers = new Map<string, string[]>()
    for (const [provider, packages] of Object.entries(
      options.transitiveDependencies ?? {},
    )) {
      for (const packageName of packages) {
        providers.set(packageName, [
          ...(providers.get(packageName) ?? []),
          provider,
        ])
      }
    }

    const depsOptions = {
      allowDevDeps: testConfig(options.devDependencies, context) !== false,
      allowOptDeps: testConfig(options.optionalDependencies, context) !== false,
      allowPeerDeps: testConfig(options.peerDependencies, context) !== false,
      allowBundledDeps:
        testConfig(options.bundledDependencies, context) !== false,
      verifyInternalDeps: !!options.includeInternal,
      verifyTypeImports: !!options.includeTypes,
    }

    // No package.json to check the imports against
    if (
      !selfPackage &&
      !options.packageDir?.length &&
      !pkgUp({ cwd: context.physicalFilename })
    ) {
      return {}
    }

    return {
      ...moduleVisitor(
        (source, node) => {
          reportIfMissing(
            context,
            deps,
            depsOptions,
            node,
            source.value,
            options.whitelist ? new Set(options.whitelist) : undefined,
            selfPackage,
            providers,
          )
        },
        { commonjs: true },
      ),
      'Program:exit'() {
        depFieldCache.clear()
      },
    }
  },
})
