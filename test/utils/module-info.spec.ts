import fs from 'node:fs'
import path from 'node:path'
import { setTimeout } from 'node:timers/promises'

import { jest } from '@jest/globals'

import { testContext, testFilePath } from '../utils.js'

import { analyzeAstModule } from 'eslint-plugin-import-x/core/ast-module'
import {
  getExportDoc,
  getExportKind,
  getExportNames,
  getExportOrigin,
  getModuleDoc,
  getStarExportPaths,
  mayExposeValue,
  mayHaveSyntheticDefault,
  ModuleInfo,
  resolveDeepExport,
} from 'eslint-plugin-import-x/core/index'
import type { RuleContext } from 'eslint-plugin-import-x/types'
import {
  childContext,
  isMaybeUnambiguousModule,
} from 'eslint-plugin-import-x/utils'

const parserPath = '@babel/eslint-parser'

const espreeOptions = {
  parserPath: 'espree',
  parserOptions: { ecmaVersion: 2015, sourceType: 'module' },
} as const

function deprecationDocTests(
  parserContext: Record<string, unknown>,
  lineEnding: '\n' | '\r\n',
) {
  const label = lineEnding === '\n' ? 'LF' : 'CRLF'
  const source = lineEnding === '\n' ? './deprecated' : './deprecated-crlf'

  describe(`deprecation docs (${label})`, () => {
    const context = { ...testContext(), ...parserContext } as RuleContext

    let moduleInfo: ModuleInfo

    beforeAll(() => {
      moduleInfo = ModuleInfo.get(source, context)!

      // sanity checks
      expect(moduleInfo).toBeDefined()
      expect(moduleInfo.parseError).toBeUndefined()
    })

    it('works with named imports', () => {
      expect(moduleInfo.hasExport('fn')).toBe(true)
      expect(getExportDoc(moduleInfo, 'fn')?.tags[0]).toMatchObject({
        tag: 'deprecated',
        description: "Please use 'x' instead.",
      })
    })

    it('works with default imports', () => {
      expect(moduleInfo.hasExport('default')).toBe(true)
      expect(getExportDoc(moduleInfo, 'default')?.tags[0]).toMatchObject({
        tag: 'deprecated',
        description: 'This is awful, use NotAsBadClass.',
      })
    })

    it('works with variables', () => {
      expect(moduleInfo.hasExport('MY_TERRIBLE_ACTION')).toBe(true)
      expect(
        getExportDoc(moduleInfo, 'MY_TERRIBLE_ACTION')?.tags[0],
      ).toMatchObject({
        tag: 'deprecated',
        description: 'Please stop sending/handling this action type.',
      })
    })

    describe('multi-line variables', () => {
      // `export const A = …, /** @deprecated */ B = …`: each declarator
      // carries its own doc
      for (const [name, description] of [
        ['CHAIN_A', 'This chain is awful'],
        ['CHAIN_B', 'So awful'],
        ['CHAIN_C', 'Still terrible'],
      ]) {
        it(`works for ${name}`, () => {
          expect(moduleInfo.hasExport(name)).toBe(true)
          expect(getExportDoc(moduleInfo, name)?.tags[0]).toMatchObject({
            tag: 'deprecated',
            description,
          })
        })
      }
    })

    it('has no deprecation for undocumented exports', () => {
      expect(moduleInfo.hasExport('_undocumented')).toBe(true)
      expect(getExportDoc(moduleInfo, '_undocumented')?.tags[0]?.tag).not.toBe(
        'deprecated',
      )
    })
  })
}

describe('ModuleInfo', () => {
  const fakeContext = {
    ...testContext(),
    parserPath,
  } as RuleContext

  it('handles `export * from`', () => {
    const moduleInfo = ModuleInfo.get('./export-all', fakeContext)!
    expect(moduleInfo).toBeDefined()
    expect(moduleInfo.hasExport('foo')).toBe(true)
    expect(moduleInfo.hasExports).toBe(true)

    // a re-export is a dependency too: the edge carries the direct import and
    // the `export * from` as two declarations of the same resolved path
    const edge = [...moduleInfo.getImports()].find(([p]) =>
      p.endsWith('sibling-with-names.js'),
    )
    expect(edge).toBeDefined()
    expect(edge![1].declarations.size).toBe(2)
  })

  it('records `export * as ns from` as a dependency on the AST route', () => {
    const filepath = testFilePath('namespace-reexport-ast.js')
    const astRouteContext = {
      ...fakeContext,
      // an alternate parser for `.js` keeps this off the lexer route, so the
      // AST route is what runs
      settings: {
        ...fakeContext.settings,
        'import-x/parsers': { [parserPath]: ['.js'] },
      },
    } as RuleContext
    try {
      fs.writeFileSync(filepath, "export * as ns from './named-exports'\n")
      const moduleInfo = ModuleInfo.get(
        './namespace-reexport-ast',
        astRouteContext,
      )!

      // the namespace export is retained, and its resolver is present and
      // still resolves the target (optional chaining alone would let a lost
      // `getNamespace` pass the not-null check)
      expect(moduleInfo.hasExport('ns')).toBe(true)
      const namespaceExport = moduleInfo.getExport('ns')
      expect(namespaceExport?.getNamespace).toBeInstanceOf(Function)
      expect(namespaceExport?.getNamespace?.()).not.toBeNull()

      // ...and the source module is an ordinary runtime dependency
      const edge = [...moduleInfo.getImports()].find(([p]) =>
        p.endsWith('named-exports.js'),
      )
      expect(edge).toBeDefined()
      const [declaration] = [...edge![1].declarations]
      expect(declaration.isOnlyImportingTypes).toBe(false)
    } finally {
      fs.rmSync(filepath, { force: true })
    }
  })

  it('keeps `export type * as ns from` type-only on the AST route', () => {
    const filepath = testFilePath('namespace-reexport-type.js')
    const tsParserPath = '@typescript-eslint/parser'
    const astRouteContext = {
      ...fakeContext,
      parserPath: tsParserPath,
      settings: {
        ...fakeContext.settings,
        'import-x/parsers': { [tsParserPath]: ['.js'] },
      },
    } as RuleContext
    try {
      fs.writeFileSync(filepath, "export type * as ns from './named-exports'\n")
      const moduleInfo = ModuleInfo.get(
        './namespace-reexport-type',
        astRouteContext,
      )!

      expect(moduleInfo.hasExport('ns')).toBe(true)
      const edge = [...moduleInfo.getImports()].find(([p]) =>
        p.endsWith('named-exports.js'),
      )
      expect(edge).toBeDefined()
      const [declaration] = [...edge![1].declarations]
      expect(declaration.isOnlyImportingTypes).toBe(true)
    } finally {
      fs.rmSync(filepath, { force: true })
    }
  })

  it('marks type-only named re-exports as type-only on the AST route', () => {
    const filepath = testFilePath('type-only-reexports.js')
    const tsParserPath = '@typescript-eslint/parser'
    const astRouteContext = {
      ...fakeContext,
      parserPath: tsParserPath,
      settings: {
        ...fakeContext.settings,
        'import-x/parsers': { [tsParserPath]: ['.js'] },
      },
    } as RuleContext
    try {
      fs.writeFileSync(
        filepath,
        [
          "export type { A } from './named-exports'",
          "export { type B, C } from './named-exports'",
          "export { type E } from './named-exports'",
          "export { D } from './named-exports'",
        ].join('\n'),
      )
      const moduleInfo = ModuleInfo.get(
        './type-only-reexports',
        astRouteContext,
      )!
      const edge = [...moduleInfo.getImports()].find(([p]) =>
        p.endsWith('named-exports.js'),
      )
      expect(edge).toBeDefined()
      expect(
        [...edge![1].declarations].map(d => d.isOnlyImportingTypes),
      ).toEqual([true, false, true, false])
    } finally {
      fs.rmSync(filepath, { force: true })
    }
  })

  it('returns a cached copy on subsequent requests', () => {
    expect(ModuleInfo.get('./named-exports', fakeContext)).toBe(
      ModuleInfo.get('./named-exports', fakeContext),
    )
  })

  it('does not return a cached copy if the parse is unreliable', () => {
    const mockContext = {
      ...fakeContext,
      parserPath: 'not-real',
      // an alternate parser declared for `.js` opts the file out of the
      // lexers, so this reaches the AST route — where an unusable parser
      // yields no visitor keys, and an unreliable parse must not be cached
      settings: {
        ...fakeContext.settings,
        'import-x/parsers': { 'not-real': ['.js'] },
      },
    } as RuleContext
    expect(ModuleInfo.get('./named-exports', mockContext)).toBeDefined()
    expect(ModuleInfo.get('./named-exports', mockContext)).not.toBe(
      ModuleInfo.get('./named-exports', mockContext),
    )
  })

  it('caches a lexable module even when the parser is unusable', () => {
    const mockContext = {
      ...fakeContext,
      parserPath: 'not-real',
    } as RuleContext
    // plain JS never reaches the parser, so the analysis does not depend on
    // one being loadable — unlike the AST route above, this is cacheable
    expect(ModuleInfo.get('./named-exports', mockContext)).toBe(
      ModuleInfo.get('./named-exports', mockContext),
    )
  })

  it('finds a dynamic import separated from its keyword by a comment', () => {
    // Guards the dynamic-import content prefilter in `ast-module.ts`. Only
    // trivia may sit between `import` and `(`, so the prefilter must tolerate
    // it — narrowing that regex to `/import\s*\(/` would silently make this
    // CommonJS file unanalyzable, losing the edge with no test failing.
    const filepath = testFilePath('dynamic-with-comment.js')
    const astRouteContext = {
      ...fakeContext,
      // an alternate parser for `.js` keeps this off the lexer route, so the
      // AST route (and its prefilter) is what runs
      settings: {
        ...fakeContext.settings,
        'import-x/parsers': { [parserPath]: ['.js'] },
      },
    } as RuleContext
    try {
      // static ESM syntax gets it past `isMaybeUnambiguousModule` (whose own
      // `import\(` alternative does *not* tolerate the comment), so what is
      // under test here is purely the dynamic-import prefilter
      fs.writeFileSync(
        filepath,
        'export const own = 1\nconst a = import /* c */ ("./named-exports")\n',
      )
      const moduleInfo = ModuleInfo.get(
        './dynamic-with-comment',
        astRouteContext,
      )
      expect(moduleInfo).not.toBeNull()
      expect(
        [...moduleInfo!.getImports().keys()].some(k =>
          k.endsWith(`named-exports.js`),
        ),
      ).toBe(true)
    } finally {
      fs.rmSync(filepath, { force: true })
    }
  })

  it('keeps import types apart from the imports', () => {
    const context = {
      ...fakeContext,
      settings: {
        'import-x/parsers': { '@typescript-eslint/parser': ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      },
    } as RuleContext
    const moduleInfo = ModuleInfo.get(
      './no-unused-modules/import-type/consumer',
      context,
    )!
    // erased at compile time, so no edge for `no-cycle` to follow
    expect(moduleInfo.getImports().size).toBe(0)
    expect(
      moduleInfo.importTypes.map(({ path: p, name }) => [
        path.basename(p),
        name,
      ]),
    ).toEqual([
      ['types.ts', 'Foo'],
      ['types.ts', 'Color'],
      ['default.ts', 'default'],
      ['module.ts', undefined],
    ])
  })

  it('does not return a cached copy after modification', done => {
    const firstAccess = ModuleInfo.get('./mutator', fakeContext)
    expect(firstAccess).toBeDefined()

    // mutate (update modified time)
    const newDate = new Date()
    fs.utimes(testFilePath('mutator.js'), newDate, newDate, error => {
      expect(error).toBeFalsy()
      expect(ModuleInfo.get('./mutator', fakeContext)).not.toBe(firstAccess)
      done()
    })
  })

  it('re-analyzes a file that becomes a module', () => {
    const filepath = testFilePath('becomes-module.js')
    try {
      // a CommonJS script is unanalyzable to rules
      fs.writeFileSync(filepath, 'module.exports = 1\n')
      expect(ModuleInfo.get('./becomes-module', fakeContext)).toBeNull()

      // rewritten as ESM — the negative result must not stick, or a
      // long-running process (an editor server) would never see the change
      fs.writeFileSync(filepath, 'export const nowExported = 1\n')
      // bump the mtime explicitly: both writes can land in the same
      // millisecond, which would make the change invisible to the cache
      const later = new Date(Date.now() + 1000)
      fs.utimesSync(filepath, later, later)
      const reanalyzed = ModuleInfo.get('./becomes-module', fakeContext)
      expect(reanalyzed).not.toBeNull()
      expect(reanalyzed!.hasExport('nowExported')).toBe(true)
    } finally {
      fs.rmSync(filepath, { force: true })
    }
  })

  it('analyzes a file with a leading BOM identically to one without', () => {
    const plain = testFilePath('bom-plain.js')
    const withBom = testFilePath('bom-marked.js')
    const body = "import { a } from './named-exports.js'\nexport const y = a\n"
    try {
      fs.writeFileSync(plain, body)
      // ESLint strips the BOM before parsing, so leaving it on shifted every
      // lexer offset by one against the AST's and made es-module-lexer misread
      // the first statement — classifying the file as a script, or dropping its
      // import edge without a trace
      fs.writeFileSync(withBom, `\u{FEFF}${body}`)

      const shape = (source: string) => {
        const info = ModuleInfo.get(source, fakeContext)
        expect(info).not.toBeNull()
        return {
          exports: [...info!.ownExports.keys()],
          edges: [...info!.getImports()].map(([, imported]) =>
            [...imported.declarations].map(d => d.source.loc.start),
          ),
        }
      }

      expect(shape('./bom-marked')).toEqual(shape('./bom-plain'))
    } finally {
      fs.rmSync(plain, { force: true })
      fs.rmSync(withBom, { force: true })
    }
  })

  it('does not return a cached copy with different settings', () => {
    const firstAccess = ModuleInfo.get('./named-exports', fakeContext)
    expect(firstAccess).toBeDefined()

    const differentSettings = {
      ...fakeContext,
      parserPath: 'espree',
    }

    const result = ModuleInfo.get('./named-exports', differentSettings)
    expect(result).toBeDefined()
    expect(result).not.toBe(firstAccess)
  })

  it('does not throw for a missing file', () => {
    let moduleInfo
    expect(function () {
      moduleInfo = ModuleInfo.get('./does-not-exist', fakeContext)
    }).not.toThrow()

    expect(moduleInfo).toBeFalsy()
  })

  it('exports explicit names for a missing file in exports', () => {
    const moduleInfo = ModuleInfo.get('./exports-missing', fakeContext)!
    expect(moduleInfo).toBeDefined()
    expect(moduleInfo.hasExport('bar')).toBe(true)
  })

  it('finds exports for an ES7 module with @babel/eslint-parser', () => {
    const moduleInfo = ModuleInfo.get('./jsx/FooES7', fakeContext)!
    expect(moduleInfo).toBeDefined()
    expect(moduleInfo.parseError).toBeUndefined()
    expect(moduleInfo.getExport('default')).toBeDefined()
    expect(moduleInfo.hasExport('Bar')).toBe(true)
  })

  describe('deprecation metadata', () => {
    const crlfPath = testFilePath('deprecated-crlf.js')

    beforeAll(() => {
      const contents = fs.readFileSync(testFilePath('deprecated.js'), 'utf8')
      fs.writeFileSync(crlfPath, contents.replaceAll(/\r?\n/g, '\r\n'))
    })

    afterAll(done => fs.unlink(crlfPath, done))

    describe('default parser', () => {
      deprecationDocTests(espreeOptions, '\n')
      deprecationDocTests(espreeOptions, '\r\n')
    })

    describe('@babel/eslint-parser', () => {
      deprecationDocTests(
        {
          parserPath,
          parserOptions: { ecmaVersion: 2015, sourceType: 'module' },
        },
        '\n',
      )
      deprecationDocTests(
        {
          parserPath,
          parserOptions: { ecmaVersion: 2015, sourceType: 'module' },
        },
        '\r\n',
      )
    })

    it('has a module-level doc block', () => {
      const moduleInfo = ModuleInfo.get('./deprecated-file', {
        ...testContext(),
        ...espreeOptions,
      } as RuleContext)!
      expect(moduleInfo).toBeDefined()
      expect(getModuleDoc(moduleInfo)).toBeDefined()
    })
  })

  describe('exported static namespaces', () => {
    const espreeContext = { ...testContext(), ...espreeOptions } as RuleContext
    const babelContext = {
      ...testContext(),
      parserPath,
      parserOptions: { ecmaVersion: 2015, sourceType: 'module' },
    } as RuleContext

    it('works with espree & traditional namespace exports', () => {
      const a = ModuleInfo.get('./deep/a', espreeContext)!
      expect(a.parseError).toBeUndefined()
      const b = a.getExport('b')?.getNamespace?.()
      expect(b).toBeDefined()
      expect(b!.hasExport('c')).toBe(true)
    })

    it('captures namespace exported as default', () => {
      const def = ModuleInfo.get('./deep/default', espreeContext)!
      expect(def.parseError).toBeUndefined()
      const namespace = def.getExport('default')?.getNamespace?.()
      expect(namespace).toBeDefined()
      expect(namespace!.hasExport('c')).toBe(true)
    })

    it('works with @babel/eslint-parser & ES7 namespace exports', () => {
      const a = ModuleInfo.get('./deep-es7/a', babelContext)!
      expect(a.parseError).toBeUndefined()
      const b = a.getExport('b')?.getNamespace?.()
      expect(b).toBeDefined()
      expect(b!.hasExport('c')).toBe(true)
    })
  })

  describe('deep namespace caching', () => {
    const espreeContext = { ...testContext(), ...espreeOptions } as RuleContext

    let a: ModuleInfo | null

    beforeAll(async () => {
      try {
        // first version
        await fs.promises.writeFile(
          testFilePath('deep/cache-2.js'),
          await fs.promises.readFile(testFilePath('deep/cache-2a.js')),
        )

        a = ModuleInfo.get('./deep/cache-1', espreeContext)
        expect(a).toBeDefined()
        expect(a!.parseError).toBeUndefined()

        expect(a!.getExport('b')?.getNamespace?.()?.hasExport('c')).toBe(true)

        // wait ~1s, cache check is 1s resolution
        await setTimeout(1100)
      } finally {
        await fs.promises.unlink(testFilePath('deep/cache-2.js'))
        // swap in a new file and touch it
        await fs.promises.writeFile(
          testFilePath('deep/cache-2.js'),
          await fs.promises.readFile(testFilePath('deep/cache-2b.js')),
        )
      }
    })

    it('works', () => {
      expect(a!.getExport('b')?.getNamespace?.()?.hasExport('c')).toBe(false)
    })

    afterAll(done => fs.unlink(testFilePath('deep/cache-2.js'), done))
  })

  it('scans for dynamic imports in linear time', () => {
    // a lazy block-comment pattern could stretch over later comments and, on
    // a failed match, retry every split of a comment run: ~4 s for 28 blocks
    const filepath = testFilePath('dynamic-import-hint.js')
    const content = `import /* polyfill */ './foo'\nfunction f() {}\n${'/** a */\n'.repeat(28)}export const z = 1\n`
    const start = performance.now()
    analyzeAstModule(
      filepath,
      content,
      childContext(filepath, fakeContext),
      false,
    )
    expect(performance.now() - start).toBeLessThan(1000)
  })

  describe('`export *` cycles', () => {
    // a.js and b.js `export *` from each other; self.js from itself
    it('finds names across the cycle', () => {
      const a = ModuleInfo.get('./cycles/star/a', fakeContext)!
      expect(a.hasExport('fromB')).toBe(true)
      expect(a.getExport('fromB')).toBeDefined()
      expect(resolveDeepExport(a, 'fromB').found).toBe(true)
    })

    it('terminates on a name the cycle does not export', () => {
      const a = ModuleInfo.get('./cycles/star/a', fakeContext)!
      expect(a.hasExport('missing')).toBe(false)
      expect(a.getExport('missing')).toBeUndefined()
      expect(resolveDeepExport(a, 'missing').found).toBe(false)
    })

    it('terminates when nothing in the cycle exports anything', () => {
      // empty-a.js and empty-b.js only `export *` from each other
      const empty = ModuleInfo.get('./cycles/star/empty-a', fakeContext)!
      expect(empty.hasExports).toBe(false)
    })

    it('collects each name once', () => {
      const a = ModuleInfo.get('./cycles/star/a', fakeContext)!
      expect([...getExportNames(a)].sort()).toEqual(['fromA', 'fromB'])
    })

    it('skips a module that `export *`s itself', () => {
      const self = ModuleInfo.get('./cycles/star/self', fakeContext)!
      expect(self.hasExport('own')).toBe(true)
      expect(self.getExport('missing')).toBeUndefined()
      expect(resolveDeepExport(self, 'missing').found).toBe(false)
      expect([...getExportNames(self)]).toEqual(['own'])
    })
  })

  describe('export kinds', () => {
    const context = {
      ...fakeContext,
      settings: {
        'import-x/parsers': { '@typescript-eslint/parser': ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      } as const,
    }

    it.each([
      {
        source: 'mixed',
        kinds: {
          foo: 'value',
          fn: 'value',
          T: 'type',
          I: 'type',
          C: 'both',
          E: 'both',
          N: 'value',
          default: 'both',
        },
      },
      {
        source: 'namespaces',
        kinds: {
          Imported: 'value',
          Reexported: 'value',
        },
      },
      {
        source: 'aliases',
        kinds: {
          RenamedValue: 'value',
          RenamedType: 'type',
          RenamedClass: 'both',
          RenamedEnum: 'both',
          RenamedDefault: 'both',
          TypeValue: undefined,
          TypeClass: 'type',
          ImportedValue: 'value',
          ImportedType: 'type',
          ImportedClass: 'both',
          LocalType: 'type',
          LocalClass: 'both',
        },
      },
      {
        source: 'type-star',
        kinds: {
          foo: undefined,
          fn: undefined,
          T: 'type',
          C: 'type',
          E: 'type',
          ImportedValue: undefined,
          ImportedClass: 'type',
          TypeValue: undefined,
          default: undefined,
        },
      },
    ])('resolves $source', ({ source, kinds }) => {
      const moduleInfo = ModuleInfo.get(
        `./export-type-star/${source}`,
        context,
      )!
      expect(moduleInfo.parseError).toBeUndefined()
      for (const [name, kind] of Object.entries(kinds)) {
        expect(getExportKind(moduleInfo, name)).toBe(kind)
      }
    })

    it.each(['type-and-value-paths', 'type-star-and-value-paths'])(
      'retains values through mixed paths: %s',
      source => {
        const moduleInfo = ModuleInfo.get(
          `./export-type-star/${source}`,
          context,
        )!
        expect(moduleInfo.parseError).toBeUndefined()
        expect(getExportKind(moduleInfo, 'foo')).toBe('value')
        expect(getExportKind(moduleInfo, 'C')).toBe('both')
      },
    )

    it('terminates wildcard and named reexport cycles', () => {
      const moduleInfo = ModuleInfo.get('./export-type-star/cycle-a', context)!
      expect(getExportNames(moduleInfo)).toEqual(
        new Set(['foo', 'Loop', 'CycleType']),
      )
      expect(getExportKind(moduleInfo, 'foo')).toBe('value')
      expect(getExportKind(moduleInfo, 'CycleType')).toBe('type')
      expect(getExportKind(moduleInfo, 'Loop')).toBeUndefined()
      expect(getExportKind(moduleInfo, 'missing')).toBeUndefined()
      expect(moduleInfo.getExport('Loop')).toBeUndefined()
    })

    it('spans both kinds when a name is declared in two statements', () => {
      const moduleInfo = ModuleInfo.get('./export-type-star/merged', context)!
      expect(getExportKind(moduleInfo, 'ValueFirst')).toBe('both')
      expect(getExportKind(moduleInfo, 'TypeFirst')).toBe('both')

      const typeOnly = ModuleInfo.get(
        './export-type-star/local-type-merged',
        context,
      )!
      expect(getExportKind(typeOnly, 'NamespaceFirst')).toBe('both')
      expect(getExportKind(typeOnly, 'TypeFirst')).toBe('both')
    })

    it('spans both kinds when a declaration shares a name with an alias', () => {
      const moduleInfo = ModuleInfo.get(
        './export-type-star/alias-merged',
        context,
      )!
      expect(getExportKind(moduleInfo, 'AliasFirst')).toBe('both')
      expect(getExportKind(moduleInfo, 'TypeFirst')).toBe('both')

      const namespaces = ModuleInfo.get(
        './export-type-star/namespace-merged',
        context,
      )!
      expect(getExportKind(namespaces, 'NamespaceFirst')).toBe('both')
      expect(getExportKind(namespaces, 'AliasFirst')).toBe('both')
    })

    it('leaves a re-export of a name its target lacks undetermined', () => {
      const moduleInfo = ModuleInfo.get('./export-type-star/broken', context)!
      expect(getExportKind(moduleInfo, 'missing')).toBeNull()
      expect(getExportKind(moduleInfo, 'missing', true)).toBe('type')
      // memoized per `typeOnly`: repeating either query keeps its own answer
      expect(getExportKind(moduleInfo, 'missing')).toBeNull()
      expect(getExportKind(moduleInfo, 'missing', true)).toBe('type')
    })

    it('counts an undetermined path as a value next to a resolved one', () => {
      const moduleInfo = ModuleInfo.get(
        './export-type-star/partly-broken',
        context,
      )!
      expect(getExportKind(moduleInfo, 'missing')).toBe('both')
    })

    it.each([
      ['unresolved-star', 'missing', true],
      ['unresolved-star', 'default', false],
      ['linked-star', 'missing', true],
      ['linked-star-alias', 'missing', true],
      ['unresolved-type-star', 'missing', false],
      ['shadowed-star', 'missing', false],
      ['star-cycle-a', 'missing', true],
      ['mixed', 'foo', true],
      ['mixed', 'T', false],
      ['broken', 'missing', true],
    ])('answers whether %s may expose %s as a value', (source, name, value) => {
      const moduleInfo = ModuleInfo.get(
        `./export-type-star/${source}`,
        context,
      )!
      expect(mayExposeValue(moduleInfo, name)).toBe(value)
    })

    it('keeps the kind of a name an unresolved `export *` may provide', () => {
      const moduleInfo = ModuleInfo.get(
        './export-type-star/unresolved-star',
        context,
      )!
      expect(getExportKind(moduleInfo, 'missing')).toBe('type')
    })

    it.each([
      ['foo', 'foo'],
      ['barrel', 'foo'],
      ['imported', 'foo'],
      ['mixed', 'foo'],
      ['ordinary-star', 'foo'],
      ['diamond', 'foo'],
      // next to an `export *` that can't be analyzed
      ['builtin-star', 'foo'],
      // `export { foo as default }`
      ['default-specifier', 'default'],
    ])('finds the declaration of `foo` through %s', (source, name) => {
      const moduleInfo = ModuleInfo.get(
        `./export-type-star/${source}`,
        context,
      )!
      expect(getExportOrigin(moduleInfo, name)).toBe(
        `${testFilePath('export-type-star/foo.ts')}\0foo`,
      )
    })

    it.each([
      ['js/a.js', 'c', 'js/base.js', 'x'],
      ['js/b.js', 'c', 'js/base.js', 'x'],
      ['js/x.js', 'c', 'js/base.js', 'y'],
      ['js/a.js', 'd', 'js/base.js', 'fn'],
      ['js/b.js', 'd', 'js/base.js', 'fn'],
      ['a.ts', 'c', 'base.ts', 'x'],
      ['b.ts', 'c', 'base.ts', 'x'],
      ['x.ts', 'c', 'base.ts', 'y'],
      ['a.ts', 'd', 'base.ts', 'fn'],
      ['b.ts', 'd', 'base.ts', 'fn'],
    ])(
      'finds the local name behind `%s` exporting `%s`',
      (source, name, declaring, localName) => {
        const moduleInfo = ModuleInfo.get(
          `./export-same-variable/${source}`,
          context,
        )!
        expect(getExportOrigin(moduleInfo, name)).toBe(
          `${testFilePath(`export-same-variable/${declaring}`)}\0${localName}`,
        )
      },
    )

    it.each(['default-value', 'default-namespace'])(
      'takes `export default foo` for a declaration in %s',
      source => {
        const moduleInfo = ModuleInfo.get(
          `./export-type-star/${source}`,
          context,
        )!
        expect(getExportOrigin(moduleInfo, 'default')).toBe(
          `${testFilePath(`export-type-star/${source}.ts`)}\0default`,
        )
      },
    )

    it.each([
      // `export *` does not export a default
      ['ordinary-star', 'default'],
      // only the CommonJS module may export the name
      ['unresolved-star', 'other'],
    ])('has no known declaration in %s for `%s`', (source, name) => {
      const moduleInfo = ModuleInfo.get(
        `./export-type-star/${source}`,
        context,
      )!
      expect(getExportOrigin(moduleInfo, name)).toBeUndefined()
    })

    it('finds a declaration next to an unresolved `export *`', () => {
      const moduleInfo = ModuleInfo.get(
        './export-type-star/unresolved-star',
        context,
      )!
      expect(getExportOrigin(moduleInfo, 'missing')).toBe(
        `${testFilePath('export-type-star/missing-type.ts')}\0missing`,
      )
    })

    it('has no single declaration for a type and a value of two modules', () => {
      const moduleInfo = ModuleInfo.get(
        './export-type-star/type-and-value-stars',
        context,
      )!
      expect(getExportKind(moduleInfo, 'missing')).toBe('both')
      expect(getExportOrigin(moduleInfo, 'missing')).toBeUndefined()
    })

    it('has no declaration for a name that only imports itself', () => {
      const moduleInfo = ModuleInfo.get(
        './export-type-star/import-cycle',
        context,
      )!
      expect(getExportOrigin(moduleInfo, 'loop')).toBeUndefined()
    })

    it('reads import-equals bindings, not expression names', () => {
      const moduleInfo = ModuleInfo.get(
        './export-type-star/binding-edges',
        context,
      )!
      expect(getExportKind(moduleInfo, 'Types')).toBeUndefined()
      expect(getExportKind(moduleInfo, 'Alias')).toBe('type')
    })

    it('treats Flow `import { typeof … }` as type-only', () => {
      const flowContext = {
        ...fakeContext,
        settings: { 'import-x/parsers': { [parserPath]: ['.js'] } },
      } as RuleContext
      const moduleInfo = ModuleInfo.get(
        './export-type-star/flow-typeof',
        flowContext,
      )!
      expect(moduleInfo.parseError).toBeUndefined()
      expect(getExportKind(moduleInfo, 'MyClass')).toBe('type')
    })
  })

  // an editor server relints a consumer whose own mtime did not change, so its
  // cached `ModuleInfo` is reused and its answers must notice the dependency
  describe('when only a dependency changes', () => {
    const context = {
      ...fakeContext,
      settings: {
        'import-x/parsers': { '@typescript-eslint/parser': ['.ts'] },
        'import-x/resolver': { 'eslint-import-resolver-typescript': true },
      } as const,
    }

    const dir = testFilePath('stale-dependency')
    let stamp = Date.now()

    // each write gets a later mtime: two writes can land in the same
    // millisecond, which would make the change invisible to the cache
    const write = (name: string, content: string) => {
      const filepath = path.join(dir, name)
      fs.writeFileSync(filepath, content)
      stamp += 1000
      const time = new Date(stamp)
      fs.utimesSync(filepath, time, time)
    }

    // a new context each time, as each lint gets: dependencies are checked
    // against the disk once per lint
    const get = (name: string) =>
      ModuleInfo.get(`./stale-dependency/${name}`, { ...context })!

    beforeEach(() => {
      fs.mkdirSync(dir, { recursive: true })
    })

    afterEach(() => {
      fs.rmSync(dir, { recursive: true, force: true })
    })

    it('updates the kind of a re-exported name', () => {
      write('kind-dep.ts', 'export type T = 1\n')
      write('kind-barrel.ts', "export { T } from './kind-dep'\n")
      const barrel = get('kind-barrel')
      expect(getExportKind(barrel, 'T')).toBe('type')

      write('kind-dep.ts', 'export const T = 1\n')
      expect(get('kind-barrel')).toBe(barrel)
      expect(getExportKind(barrel, 'T')).toBe('value')
    })

    it('finds a name added to an `export *` target', () => {
      write('star-dep.ts', 'export const other = 1\n')
      write('star-barrel.ts', "export * from './star-dep'\n")
      const barrel = get('star-barrel')
      expect(barrel.hasExport('added')).toBe(false)
      expect(barrel.getExport('added')).toBeUndefined()
      expect(getExportNames(barrel)).toEqual(new Set(['other']))
      expect(resolveDeepExport(barrel, 'added').found).toBe(false)

      write('star-dep.ts', 'export const other = 1\nexport const added = 1\n')
      expect(get('star-barrel')).toBe(barrel)
      expect(barrel.hasExport('added')).toBe(true)
      expect(barrel.getExport('added')).toBeDefined()
      expect(getExportNames(barrel)).toEqual(new Set(['other', 'added']))
      expect(resolveDeepExport(barrel, 'added').found).toBe(true)
    })

    it('sees a change behind a nested cached answer', () => {
      write('nested-dep.ts', 'export const other = 1\n')
      write('nested-star.ts', "export * from './nested-dep'\n")
      write('nested-main.ts', "export { T } from './nested-star'\n")
      const main = get('nested-main')
      // answered through `hasExport('T')` of `nested-star`, cached there
      expect(getExportKind(main, 'T')).toBeNull()

      write('nested-dep.ts', 'export type T = 1\n')
      expect(get('nested-main')).toBe(main)
      expect(getExportKind(main, 'T')).toBe('type')
    })

    it('picks up an `export *` target that becomes a module', () => {
      write('becomes-dep.ts', 'module.exports = 1\n')
      write('becomes-barrel.ts', "export * from './becomes-dep'\n")
      const barrel = get('becomes-barrel')
      expect(barrel.hasExports).toBe(false)
      expect(barrel.hasUnresolvedStar).toBe(true)
      expect(getStarExportPaths(barrel)).toEqual([])

      write('becomes-dep.ts', 'export const now = 1\n')
      expect(get('becomes-barrel')).toBe(barrel)
      expect(barrel.hasExports).toBe(true)
      expect(barrel.hasUnresolvedStar).toBe(false)
      expect(getStarExportPaths(barrel)).toEqual([
        path.join(dir, 'becomes-dep.ts'),
      ])
    })

    it('notices that the package of declarations becomes an ES module', () => {
      write('package.json', '{}')
      write('tsconfig.json', '{"compilerOptions":{"esModuleInterop":true}}')
      write('synthetic-dep.d.ts', 'export const x: number\n')
      write('synthetic-barrel.d.ts', "export * from './synthetic-dep'\n")
      const settings = {
        ...context.settings,
        'import-x/cache': { lifetime: 0 },
      }
      const lint = () =>
        ModuleInfo.get('./stale-dependency/synthetic-barrel', {
          ...context,
          settings,
          languageOptions: { parserOptions: { tsconfigRootDir: dir } },
        })!
      const barrel = lint()
      expect(mayHaveSyntheticDefault(barrel)).toBe(true)

      write('package.json', '{"type":"module"}')
      expect(lint()).toBe(barrel)
      expect(mayHaveSyntheticDefault(barrel)).toBe(false)
    })

    it('keeps a change seen in the middle of a lint', () => {
      write('mid-dep.ts', 'export const x = 1\n')
      write('mid-barrel.ts', "export * from './mid-dep'\n")
      const lint = { ...context }
      const barrel = ModuleInfo.get('./stale-dependency/mid-barrel', lint)!
      expect(barrel.hasExport('x')).toBe(true)

      write('mid-dep.ts', 'export const y = 1\n')
      expect(barrel.hasExport('y')).toBe(true)

      expect(get('mid-barrel')).toBe(barrel)
      expect(barrel.hasExport('x')).toBe(false)
    })

    it('keeps a change behind a nested answer reused mid-lint', () => {
      write('mix-dep.ts', 'export const other = 1\n')
      write('mix-star.ts', "export * from './mix-dep'\n")
      write(
        'mix-main.ts',
        "export { T } from './mix-star'\nexport * from './mix-dep'\n",
      )
      const lint = { ...context }
      const star = ModuleInfo.get('./stale-dependency/mix-star', lint)!
      const main = ModuleInfo.get('./stale-dependency/mix-main', lint)!
      expect(star.hasExport('T')).toBe(false)

      write('mix-dep.ts', 'export const other = 1\nexport type T = 1\n')
      expect(main.hasExport('other')).toBe(true)
      expect(getExportKind(main, 'T')).toBeNull()

      expect(get('mix-main')).toBe(main)
      expect(getExportKind(main, 'T')).toBe('type')
    })
  })

  describe('issue #210: self-reference', () => {
    it(`doesn't crash`, () => {
      expect(() => ModuleInfo.get('./narcissist', fakeContext)).not.toThrow(
        Error,
      )
    })
    it(`'hasExport' circular reference`, () => {
      const result = ModuleInfo.get('./narcissist', fakeContext)!
      expect(result).toBeDefined()
      expect(result.hasExport('soGreat')).toBe(true)
    })
    it(`can 'getExport' circular reference`, () => {
      const result = ModuleInfo.get('./narcissist', fakeContext)!
      expect(result).toBeDefined()
      expect(result.getExport('soGreat') != null).toBe(true)
    })
  })

  describe('issue #478: never parse non-whitelist extensions', () => {
    const context = {
      ...fakeContext,
      settings: { 'import-x/extensions': ['.js'] as const },
    }

    it('returns nothing for a TypeScript file', () => {
      expect(ModuleInfo.get('./typescript.ts', context)).toBeFalsy()
    })
  })

  describe('alternate parsers', () => {
    const context = {
      ...fakeContext,
      settings: {
        'import-x/extensions': ['.js'],
        'import-x/parsers': { '@typescript-eslint/parser': ['.ts', '.tsx'] },
      } as const,
    }

    jest.setTimeout(20e3) // takes a long time :shrug:

    const moduleInfo = ModuleInfo.get('./typescript.ts', context)!

    it('returns something for a TypeScript file', () => {
      expect(moduleInfo).toBeDefined()
    })

    it('has no parse errors', () => {
      expect(moduleInfo.parseError).toBeUndefined()
    })

    it('has exported function', () => {
      expect(moduleInfo.hasExport('getFoo')).toBe(true)
    })

    it('has exported typedef', () => {
      expect(moduleInfo.hasExport('MyType')).toBe(true)
    })

    it('has exported enum', () => {
      expect(moduleInfo.hasExport('MyEnum')).toBe(true)
    })

    it('has exported interface', () => {
      expect(moduleInfo.hasExport('Foo')).toBe(true)
    })

    it('has exported abstract class', () => {
      expect(moduleInfo.hasExport('Bar')).toBe(true)
    })

    it('caches ambiguous modules as unanalyzable', () => {
      const source = './typescript-declare-module.ts'
      expect(ModuleInfo.get(source, context)).toBeNull()
      expect(ModuleInfo.get(source, context)).toBeNull()
    })
  })

  // TODO: move to utils
  describe('unambiguous regex', () => {
    const testFiles = [
      ['deep/b.js', true],
      ['bar.js', true],
      ['deep-es7/b.js', true],
      ['cycles/typescript-depth-one-side-effect.ts', true],
      ['cycles/typescript-depth-one-commented-side-effect.ts', true],
      ['typescript-export-after-block-comment.ts', true],
      ['typescript-export-after-closing-brace.ts', true],
      ['common.js', false],
    ] as const

    for (const [testFile, expectedRegexResult] of testFiles) {
      it(`works for ${testFile} (${expectedRegexResult})`, () => {
        const content = fs.readFileSync(`./test/fixtures/${testFile}`, 'utf8')
        expect(isMaybeUnambiguousModule(content)).toBe(expectedRegexResult)
      })
    }

    // Inline, so these cases cannot be lost to a formatter rewriting a fixture
    const contents = [
      // a declaration opened by an inline JSDoc comment is a module
      ['/** Doc comment. */ export function hello() {}', true],
      // code before `export`/`import` on the same line
      ['function noop() {} export function hello() {}', true],
      ['(function () {})() export const a = 1', true],
      ['/* x */ import fs from "fs"', true],
      // a binding that does not start with an ASCII word character
      ['import $ from "jquery"', true],
      ['import π from "pkg"', true],
      // still definitely not a module
      ['const fs = require("fs")\nmodule.exports = {}', false],
      ['const s = "importantly we are not a module"', false],
    ] as const

    for (const [content, expectedRegexResult] of contents) {
      it(`works for ${JSON.stringify(content)} (${expectedRegexResult})`, () => {
        expect(isMaybeUnambiguousModule(content)).toBe(expectedRegexResult)
      })
    }
  })
})
