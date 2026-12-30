import type { TSESLint, TSESTree } from '@typescript-eslint/utils'
import type { Linter } from 'eslint'
import type {
  ImportSettings,
  PluginName,
  PluginSettings as ContextPluginSettings,
} from 'eslint-import-context'
import type { MinimatchOptions } from 'minimatch'

import type { ImportType as ImportType_ } from './utils/index.js'

export type {
  LegacyResolver,
  // ResolverName
  LegacyResolverName,
  LegacyResolverName as ResolverName,
  // ImportResolver
  LegacyImportResolver,
  LegacyImportResolver as ImportResolver,
  // ResolverResolve
  LegacyResolverResolve,
  LegacyResolverResolve as ResolverResolve,
  // ResolverResolveImport
  LegacyResolverResolveImport,
  LegacyResolverResolveImport as ResolverResolveImport,
  // ResolverRecord
  LegacyResolverRecord,
  LegacyResolverRecord as ResolverRecord,
  // ResolverObject
  LegacyResolverObject,
  LegacyResolverObject as ResolverObject,
  NodeResolverOptions,
  WebpackResolverOptions,
  TsResolverOptions,
  NewResolverResolve,
  NewResolver,
  FileExtension,
  DocStyle,
  ResultNotFound,
  ResultFound,
  Resolver,
  ResolvedResult,
  ImportSettings,
  WithPluginName,
  RuleContext,
  ChildContext,
} from 'eslint-import-context'

export type ImportType = ImportType_ | 'object' | 'type'

export type Arrayable<T> = T | readonly T[]

/**
 * An entry of `settings['import-x/parsers-next']`: a parser instance and the
 * file extensions it parses, with or without the leading dot. Entries that list
 * the same extension are tried in order until one parses.
 */
export interface ParserNext {
  parser: TSESLint.Parser.ParserModule
  extensions: readonly string[]
}

export type PluginSettings = ContextPluginSettings & {
  'import-x/parsers-next'?: readonly ParserNext[]
}

export interface PluginConfig extends Linter.LegacyConfig {
  plugins?: [PluginName]
  settings?: PluginSettings
  rules?: Record<`${PluginName}/${string}`, TSESLint.ClassicConfig.RuleEntry>
}

export interface PluginFlatBaseConfig extends TSESLint.FlatConfig.Config {
  settings?: PluginSettings
  rules?: Record<`${PluginName}/${string}`, TSESLint.FlatConfig.RuleEntry>
}

export interface PluginFlatConfig extends PluginFlatBaseConfig {
  name?: `${PluginName}/${string}`
}

export interface ParseError extends Error {
  lineNumber: number
  column: number
}

export interface CustomESTreeNode<Type extends string> extends Omit<
  TSESTree.BaseNode,
  'type'
> {
  type: Type
}

/** Legacy `@babel/eslint-parser` node for `export bar from './x'`. */
export interface ExportDefaultSpecifier extends CustomESTreeNode<'ExportDefaultSpecifier'> {
  exported: TSESTree.Identifier
}

export interface ExportNamespaceSpecifier extends CustomESTreeNode<'ExportNamespaceSpecifier'> {
  exported: TSESTree.Identifier
}

export interface PathGroup {
  pattern: string
  group: ImportType
  patternOptions?: MinimatchOptions
  position?: 'before' | 'after'
}

export type ExportAndImportKind = 'value' | 'type'

export type NewLinesOptions =
  'always' | 'always-and-inside-groups' | 'ignore' | 'never'

export type NamedTypes = 'mixed' | 'types-first' | 'types-last'

export interface NamedOptions {
  enabled?: boolean
  import?: boolean
  export?: boolean
  require?: boolean
  cjsExports?: boolean
  types?: NamedTypes
}

export interface AlphabetizeOptions {
  caseInsensitive: boolean
  order: 'ignore' | 'asc' | 'desc'
  orderImportKind: 'ignore' | 'asc' | 'desc'
}

export type ImportEntryType = 'import:object' | 'import' | 'require' | 'export'

export type LiteralNodeValue =
  string | number | bigint | boolean | RegExp | null

export interface ImportEntry {
  type: ImportEntryType
  node: TSESTree.Node & {
    importKind?: ExportAndImportKind
    exportKind?: ExportAndImportKind
  }
  value: LiteralNodeValue
  alias?: string
  kind?: ExportAndImportKind
  displayName?: LiteralNodeValue
}

export interface ImportEntryWithRank extends ImportEntry {
  rank: number
  isMultiline?: boolean
}

export interface RanksPathGroup {
  pattern: string
  patternOptions?: MinimatchOptions
  group: string
  position?: number
}

export type RanksGroups = Record<string, number>

export interface Ranks {
  omittedTypes: string[]
  groups: RanksGroups
  pathGroups: RanksPathGroup[]
  maxPosition: number
}

export interface CjsRequire extends NodeJS.Require {
  <T>(id: string): T
}

export type SetValue<T extends Set<unknown>> =
  T extends Set<infer U> ? U : never

export interface NormalizedCacheSettings extends NonNullable<
  ImportSettings['cache']
> {
  lifetime: number
}

/**
 * Minimal subset of package.json fields used by this plugin. Defined inline to
 * avoid a runtime dependency solely for type information.
 */
export interface PackageJson {
  name?: string
  version?: string
  private?: boolean
  type?: string
  main?: string
  module?: string
  types?: string
  typings?: string
  bin?: string | Record<string, string>
  browser?: string | Record<string, string | false>
  /**
   * Only checked for a usable exports map by `no-extraneous-dependencies` and
   * `no-self-package-import`: `null` disables self-references, like a missing
   * field does.
   */
  exports?: Record<string, unknown> | string | string[] | null
  imports?: Record<string, unknown>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  /**
   * Array form per npm spec; object form is non-standard but intentionally
   * supported by this rule
   */
  bundleDependencies?: string[] | Record<string, string>
  bundledDependencies?: string[] | Record<string, string>
}
