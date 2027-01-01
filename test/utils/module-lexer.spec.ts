import path from 'node:path'

import { testContext, testFilePath } from '../utils.js'

import { analyzeAstModule } from 'eslint-plugin-import-x/core/ast-module'
import {
  getDefaultExportSourceName,
  getExportDoc,
  getModuleDoc,
  getModuleFormat,
  getOwnExportNames,
  getStarExportPaths,
  hasDefaultExport,
  hasExplicitExport,
  hasOwnExport,
  ModuleInfo,
  resolveDeepExport,
} from 'eslint-plugin-import-x/core/index'
import type { LexedEsModule } from 'eslint-plugin-import-x/core/module-lexer'
import { lexModule } from 'eslint-plugin-import-x/core/module-lexer'
import type { RuleContext } from 'eslint-plugin-import-x/types'
import { childContext } from 'eslint-plugin-import-x/utils/child-context'

describe('lexModule', () => {
  it('classifies an ES module and extracts its shape', () => {
    const result = lexModule(
      `
import a from './a.js'
import './side-effect.js'
export const own = 1
export default function foo() {}
export { helper as renamed, plain } from './b.js'
export * from './c.js'
export * as ns from './d.js'
const p = import('./dyn.js')
`,
      'test.js',
    ) as LexedEsModule

    expect(result.format).toBe('module')
    expect(result.ownExports.sort()).toEqual(['default', 'own'])
    expect(result.reexports).toEqual([
      { exported: 'renamed', local: 'helper', specifier: './b.js' },
      { exported: 'plain', local: 'plain', specifier: './b.js' },
    ])
    expect(result.namespaceExports).toEqual([
      { exported: 'ns', specifier: './d.js' },
    ])

    const bySpecifier = new Map(result.imports.map(i => [i.specifier, i]))
    // `export * as ns from './d.js'` is a runtime dependency like any other,
    // but it is not a `export * from` star edge
    expect(bySpecifier.get('./d.js')).toMatchObject({
      dynamic: false,
      starReexport: false,
    })
    expect(bySpecifier.get('./a.js')).toMatchObject({
      dynamic: false,
      starReexport: false,
    })
    expect(bySpecifier.get('./side-effect.js')).toMatchObject({
      dynamic: false,
    })
    expect(bySpecifier.get('./b.js')).toMatchObject({ starReexport: false })
    expect(bySpecifier.get('./c.js')).toMatchObject({ starReexport: true })
    expect(bySpecifier.get('./dyn.js')).toMatchObject({ dynamic: true })
    // 1-based line, 0-based column of the specifier string literal, quotes
    // included — exactly the range a `Literal` node's own `loc` covers
    expect(bySpecifier.get('./a.js')!.loc).toEqual({
      start: { line: 2, column: 14 },
      end: { line: 2, column: 22 },
    })
    // `const p = import('./dyn.js')` — the opening quote is column 17, not
    // the `(` at 16: a dynamic specifier's offsets already include quotes
    expect(bySpecifier.get('./dyn.js')!.loc).toEqual({
      start: { line: 9, column: 17 },
      end: { line: 9, column: 27 },
    })
  })

  it('recognizes a re-exported namespace import as a namespace export', () => {
    const result = lexModule(
      `
import * as b from './b.js'
import d, * as combined from './d.js'
import plainDefault from './p.js'
export { b, combined as renamedNs, plainDefault }
export default b
`,
      'test.js',
    ) as LexedEsModule

    // v3 resolves namespace imports directly to namespace exports
    expect(result.namespaceExports).toEqual(
      expect.arrayContaining([
        { exported: 'b', specifier: './b.js' },
        { exported: 'renamedNs', specifier: './d.js' },
        { exported: 'default', specifier: './b.js', isExpression: true },
      ]),
    )
    // v3 resolves non-namespace imports to reexports (importName: 'default')
    expect(result.reexports).toEqual(
      expect.arrayContaining([
        { exported: 'plainDefault', local: 'default', specifier: './p.js' },
      ]),
    )
  })

  it('falls back to the AST route for type-only imports', () => {
    // es-module-lexer accepts all three without complaint, but they bind
    // nothing at runtime — treating them as value imports invents edges
    expect(
      lexModule(`import type { T } from './t.js'\nexport const x = 1`, 'f.js'),
    ).toBeNull()
    expect(
      lexModule(`import typeof T from './t.js'\nexport const x = 1`, 'f.js'),
    ).toBeNull()
    expect(
      lexModule(
        `import { type T, v } from './t.js'\nexport const x = 1`,
        'f.js',
      ),
    ).toBeNull()
  })

  it('falls back to the AST route for stage-1 export-from syntax', () => {
    // es-module-lexer reports no import edge at all for these, so the module
    // link would silently vanish
    expect(
      lexModule(`export default from './named-exports.js'`, 'f.js'),
    ).toBeNull()
    expect(lexModule(`export baz from './named-exports.js'`, 'f.js')).toBeNull()
  })

  it('falls back to the AST route for U+2028/U+2029 line separators', () => {
    // ECMAScript treats both as line terminators; es-module-lexer does not, and
    // silently drops every import edge after one
    for (const separator of ['\u{2028}', '\u{2029}']) {
      expect(
        lexModule(
          `import a from './a.js'${separator}import b from './b.js'`,
          'f.js',
        ),
      ).toBeNull()
    }
  })

  it('locates specifiers across every line terminator', () => {
    // a lone `\r` is a line terminator to ECMAScript and to espree, so getting
    // it wrong misplaces every later position — which silently breaks the
    // loc-based join that recovers `imported` from the AST twin
    const lexed = lexModule(
      `import a from './a.js'\rimport b from './b.js'\r\nimport c from './c.js'\nimport d from './d.js'`,
      'f.js',
    ) as LexedEsModule

    expect(
      lexed.imports.map(i => `${i.specifier}@${i.loc.start.line}`),
    ).toEqual(['./a.js@1', './b.js@2', './c.js@3', './d.js@4'])
  })

  it('finds no default export name when a keyword operator continues it', () => {
    // `instanceof`/`in` are the only binary operators spelled as words, so a
    // punctuation-only continuation check read these as the bare name `Foo`.
    // The AST route sees a BinaryExpression and finds no name.
    for (const operator of ['instanceof', 'in']) {
      const lexed = lexModule(
        `export default Foo ${operator} Bar`,
        'f.js',
      ) as LexedEsModule
      expect(lexed.defaultExportSourceName).toBeUndefined()
    }
  })

  it('still names a bare default export followed by other statements', () => {
    // guards the keyword-continuation check against over-matching: `inx` and
    // `instances` merely start with those keywords
    for (const next of ['const z = 1', 'let inx = 1', 'let instances = []']) {
      const lexed = lexModule(
        `export default Foo\n${next}`,
        'f.js',
      ) as LexedEsModule
      expect(lexed.defaultExportSourceName).toEqual({
        name: 'Foo',
        isBoundName: true,
        isIdentifier: true,
      })
    }
  })

  it('derives the same default export name as the AST route', () => {
    // every wrapper opened before the name must be closed right after it, and
    // nothing may continue the expression past them. A call applied to the
    // result names its own first argument, as the AST reads the outermost call.
    const cases: Array<[string, string | undefined]> = [
      ['Foo', 'Foo'],
      ['(Foo)', 'Foo'],
      ['withHoc(Foo)', 'Foo'],
      ['withHoc(hoc2(Foo))', 'Foo'],
      ['withHoc(Foo, bar)', 'Foo'],
      ['withHoc(Foo, { a: [1] })', 'Foo'],
      ["withHoc(Foo, 'x')", 'Foo'],
      ['(withHoc(Foo))', 'Foo'],
      ['withHoc((Foo))', 'Foo'],
      ['connect(mapState)(Comp)', 'Comp'],
      ['connect(a, b)(Comp)', 'Comp'],
      ['connect(a)(withRouter(Comp))', 'Comp'],
      ['connect(a)(b)(Comp)', 'Comp'],
      ['(foo) => {}', undefined],
      ['(Foo) + 1', undefined],
      ['(Foo).bar', undefined],
      ['withHoc(Foo) + 1', undefined],
      ['withHoc(Foo)()', undefined],
      ['withHoc(Foo).bar', undefined],
      ['(a, b)', undefined],
      ['Café', 'Café'],
      ['créerHoc(Foo)', 'Foo'],
      ['React.memo(Foo)', 'Foo'],
      ['this.wrap(Foo)', 'Foo'],
      ['a?.b(Foo)', undefined],
      // documented fail-open corners: the AST names these, the lexer gives up
      ['connect(() => x)(Comp)', undefined],
      ['withHoc((Foo), b)', undefined],
      ['withHoc(Foo, `x`)', undefined],
      [String.raw`Foo\u0041`, undefined],
    ]
    for (const [expression, expected] of cases) {
      const lexed = lexModule(
        `export default ${expression}`,
        'f.js',
      ) as LexedEsModule
      expect([expression, lexed.defaultExportSourceName?.name]).toEqual([
        expression,
        expected,
      ])
    }
  })

  it('treats only a bare namespace binding as a namespace default', () => {
    // the AST route resolves a namespace only for an `Identifier` declaration;
    // `withRetry(api)` is whatever the call returns
    const wrapped = lexModule(
      `import * as api from './api.js'\nexport default withRetry(api)`,
      'f.js',
    ) as LexedEsModule
    expect(wrapped.namespaceExports).toEqual([])
    expect(wrapped.ownExports).toEqual(['default'])

    const parenthesized = lexModule(
      `import * as api from './api.js'\nexport default (api)`,
      'f.js',
    ) as LexedEsModule
    expect(parenthesized.namespaceExports).toEqual([
      { exported: 'default', specifier: './api.js', isExpression: true },
    ])
  })

  it('tells `export { ns as default }` from `export default ns`', () => {
    const result = lexModule(
      `import * as api from './api.js'\nexport { api as default }`,
      'f.js',
    ) as LexedEsModule
    expect(result.namespaceExports).toEqual([
      { exported: 'default', specifier: './api.js' },
    ])
  })

  it('reads non-ASCII names in export and import clauses', () => {
    expect(
      (
        lexModule(
          `export { café as renamed } from './m.js'`,
          'f.js',
        ) as LexedEsModule
      ).reexports,
    ).toEqual([{ exported: 'renamed', local: 'café', specifier: './m.js' }])
    expect(
      (
        lexModule(
          `import * as café from './m.js'\nexport { café }`,
          'f.js',
        ) as LexedEsModule
      ).namespaceExports,
    ).toEqual([{ exported: 'café', specifier: './m.js' }])
  })

  it('stays linear on long runs of blank lines', () => {
    // a `^\s*` stage-1 check rescanned the run from every line start: ~6 s
    const start = performance.now()
    lexModule(`export const a = 1${'\n'.repeat(100_000)}x`, 'f.js')
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it('falls back to the AST route for inline type exports', () => {
    // es-module-lexer reports `export { type T }` as two exports, `type` and
    // `T`, inventing an export named `type`
    for (const source of [
      'export { type T }',
      'export { type T, v }',
      'export { type T as default }',
    ]) {
      expect(lexModule(`const T = 1, v = 1\n${source}`, 'f.js')).toBeNull()
    }
    // a binding merely named `type` is plain JavaScript
    for (const source of [
      'const type = 1\nexport { type }',
      'export const type = 1',
    ]) {
      expect(lexModule(source, 'f.js')).toMatchObject({ ownExports: ['type'] })
    }
  })

  it('falls back to the AST route for `export type`', () => {
    // es-module-lexer reports nothing at all for these: the edge or the
    // exported name would vanish without a trace
    for (const source of [
      `export type { T } from './x.js'\nexport const v = 1`,
      `export type * from './x.js'\nconst p = import('./y.js')`,
      `export type T = 1\nexport const v = 1`,
    ]) {
      expect(lexModule(source, 'f.js')).toBeNull()
    }
    // guards against over-matching
    for (const source of [
      `export { T } from './x.js'`,
      `export * from './x.js'`,
      'export const typeName = 1',
    ]) {
      expect(lexModule(source, 'f.js')).toMatchObject({ format: 'module' })
    }
  })

  it('records no edge for a template-literal dynamic import', () => {
    // parity with the AST route, which only records string literals
    const template = lexModule(
      'const p = import(`./x.js`)',
      'f.js',
    ) as LexedEsModule
    expect(template.imports).toEqual([])
    const literal = lexModule(
      `const p = import('./x.js')`,
      'f.js',
    ) as LexedEsModule
    expect(literal.imports.map(i => i.specifier)).toEqual(['./x.js'])
  })

  it('keeps standard export-from syntax on the lexer route', () => {
    // guards the stage-1 detector against over-matching
    expect(lexModule(`export { baz } from './x.js'`, 'f.js')).toMatchObject({
      format: 'module',
    })
    expect(lexModule(`export * from './x.js'`, 'f.js')).toMatchObject({
      format: 'module',
    })
    expect(
      lexModule(`const from = 1\nexport default from`, 'f.js'),
    ).toMatchObject({ format: 'module' })
  })

  it('classifies star exports with comments in the statement', () => {
    const result = lexModule(
      `export /* comment */ * from './c.js'`,
      'test.js',
    ) as LexedEsModule
    expect(result.format).toBe('module')
    expect(result.imports[0]).toMatchObject({
      specifier: './c.js',
      starReexport: true,
    })
  })

  it('classifies CommonJS as a script, with cjs-module-lexer exports', () => {
    const result = lexModule(`exports.a = 1\nmodule.exports.b = 2\n`, 'test.js')
    expect(result).toMatchObject({ format: 'script' })
    expect((result as { exports: string[] }).exports).toEqual(
      expect.arrayContaining(['a', 'b']),
    )
  })

  it('classifies dynamic-import-only files as ambiguous', () => {
    const result = lexModule(
      `const load = () => import('./lazy.js')`,
      'test.js',
    ) as LexedEsModule
    expect(result.format).toBe('ambiguous')
    expect(result.ownExports).toEqual([])
    expect(result.imports).toEqual([
      expect.objectContaining({ specifier: './lazy.js', dynamic: true }),
    ])
  })

  it('treats an import.meta-only file as a script (parity with the AST path)', () => {
    const result = lexModule(`console.log(import.meta.url)`, 'test.js')
    expect(result).toMatchObject({ format: 'script' })
  })

  it('returns null when the lexers cannot handle the file', () => {
    // JSX is not lexable — the caller must fall back to the AST route
    expect(lexModule(`export default <div>hi</div>`, 'test.jsx')).toBeNull()
  })
})

describe('core lexer fast path for external modules', () => {
  const fakeContext = {
    ...testContext(),
    parserPath: 'espree',
    parserOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
  } as RuleContext

  it('analyzes external ES modules without a parser', () => {
    const moduleInfo = ModuleInfo.get('lexed-esm', fakeContext)!
    expect(moduleInfo).toBeDefined()
    expect(getModuleFormat(moduleInfo)).toBe('Module')
    expect(moduleInfo.parseError).toBeUndefined()

    // own exports
    expect(moduleInfo.hasExport('foo')).toBe(true)
    expect(hasDefaultExport(moduleInfo)).toBe(true)
    expect(hasOwnExport(moduleInfo, 'foo')).toBe(true)
    expect(hasExplicitExport(moduleInfo, 'foo')).toBe(true)
    // named re-exports (with alias recovery)
    expect(moduleInfo.hasExport('renamedHelper')).toBe(true)
    expect(moduleInfo.hasExport('plain')).toBe(true)
    // `export * from` expansion
    expect(moduleInfo.hasExport('starExported')).toBe(true)
    // `export * as ns from`
    expect(moduleInfo.hasExport('ns')).toBe(true)
    expect(moduleInfo.hasExport('nonexistent')).toBe(false)
    expect(moduleInfo.hasExports).toBe(true)
  })

  it('resolves deep re-export chains through lexed modules', () => {
    const moduleInfo = ModuleInfo.get('lexed-esm', fakeContext)!
    const deep = resolveDeepExport(moduleInfo, 'renamedHelper')
    expect(deep.found).toBe(true)
    expect(deep.path).toEqual([
      expect.stringContaining(path.join('lexed-esm', 'index.js')),
      expect.stringContaining(path.join('lexed-esm', 'util.js')),
    ])
  })

  it('resolves namespace re-exports lazily through the core dispatch', () => {
    const moduleInfo = ModuleInfo.get('lexed-esm', fakeContext)!
    const ns = moduleInfo.getExport('ns')!
    expect(ns).toBeDefined()
    const nsModule = ns.getNamespace?.()
    expect(nsModule).toBeDefined()
    expect(nsModule!.hasExport('helper')).toBe(true)
  })

  it('records import edges with locations and star-export targets', () => {
    const moduleInfo = ModuleInfo.get('lexed-esm', fakeContext)!
    const imports = moduleInfo.getImports()
    const utilPath = [...imports.keys()].find(p => p.endsWith('util.js'))!
    expect(utilPath).toBeDefined()
    const declarations = [...imports.get(utilPath)!.declarations]
    // `import util from './util.js'`, `export { ... } from './util.js'`, and
    // `export * as ns from './util.js'` all reach the same module
    expect(declarations).toHaveLength(3)
    expect(declarations[0].source.loc.start.line).toBeGreaterThan(0)

    // No lexer reports what a statement binds, so reading `imported`
    // escalates to a one-off AST parse of this file, joined on specifier
    // location. Keyed by line: `import util from './util.js'` is line 5,
    // `export { helper as renamedHelper, plain } from './util.js'` is line 14,
    // `export * as ns from './util.js'` is line 16.
    const byLine = new Map(declarations.map(d => [d.source.loc.start.line, d]))
    expect([...byLine.keys()].sort((a, b) => a - b)).toEqual([5, 14, 16])
    expect(byLine.get(5)!.imported).toEqual({
      names: new Set(),
      default: true,
      namespace: false,
    })
    expect(byLine.get(14)!.imported).toEqual({
      names: new Set(),
      default: false,
      namespace: false,
    })
    expect(imports.get(utilPath)!.resolve()!.hasExport('helper')).toBe(true)

    const starPaths = getStarExportPaths(moduleInfo)
    expect(starPaths).toEqual([expect.stringContaining('star.js')])
  })

  it('keeps CommonJS modules invisible (parity with the AST route)', () => {
    expect(ModuleInfo.get('lexed-cjs', fakeContext)).toBeNull()
  })

  it('marks dynamic-import-only modules as ambiguous', () => {
    const moduleInfo = ModuleInfo.get('lexed-dynamic', fakeContext)!
    expect(moduleInfo).toBeDefined()
    expect(getModuleFormat(moduleInfo)).toBe('ambiguous')
    expect(getOwnExportNames(moduleInfo)).toEqual([])
    const declarations = [...moduleInfo.getImports().values()].flatMap(v => [
      ...v.declarations,
    ])
    expect(declarations).toEqual([expect.objectContaining({ dynamic: true })])
  })

  it('returns the same instance on subsequent requests', () => {
    expect(ModuleInfo.get('lexed-esm', fakeContext)).toBe(
      ModuleInfo.get('lexed-esm', fakeContext),
    )
  })

  it('derives the default export source name without a parser', () => {
    const moduleInfo = ModuleInfo.get('lexed-esm', fakeContext)!
    expect(getDefaultExportSourceName(moduleInfo)).toEqual({
      name: 'mainThing',
      isBoundName: false,
    })
  })

  it('derives bound and unnameable default exports like the AST route', () => {
    const cases: Array<[string, unknown]> = [
      ['export default function foo() {}', { name: 'foo', isBoundName: false }],
      ['export default class Foo {}', { name: 'Foo', isBoundName: false }],
      [
        'const x = 1; export { x as default }',
        { name: 'x', isBoundName: false },
      ],
      [
        'const foo = 1; export default foo',
        { name: 'foo', isBoundName: true, isIdentifier: true },
      ],
      ['export default Foo = 1', { name: 'Foo', isBoundName: true }],
      // prettier wraps such assignments in parentheses since v3.9
      ['export default (Foo = 1)', { name: 'Foo', isBoundName: true }],
      ['export default ((Foo = 1))', { name: 'Foo', isBoundName: true }],
      ['export default (Foo = (1))', { name: 'Foo', isBoundName: true }],
      [
        'export default (Foo = Math.max(1, 2))',
        { name: 'Foo', isBoundName: true },
      ],
      ['export default (Foo = [1])', { name: 'Foo', isBoundName: true }],
      ['export default (Foo = { a: 1 })', { name: 'Foo', isBoundName: true }],
      // string literals are masked, so their contents never count as structure
      ['export default (Foo = "bar")', { name: 'Foo', isBoundName: true }],
      ['export default (Foo = ")(,")', { name: 'Foo', isBoundName: true }],
      [
        String.raw`export default (Foo = 'ba\'r')`,
        { name: 'Foo', isBoundName: true },
      ],
      // a `/` inside a string is not a regex, and one in a later statement
      // must not affect this default
      ['export default (Foo = "a/b")', { name: 'Foo', isBoundName: true }],
      // ... and `//` or `/*` inside one is not a comment
      [
        'export default (Foo = "https://host")',
        { name: 'Foo', isBoundName: true },
      ],
      [
        'export default (Foo = "/* not a comment */")',
        { name: 'Foo', isBoundName: true },
      ],
      [
        'export default (Foo = 1)\nconst ratio = a / b',
        { name: 'Foo', isBoundName: true },
      ],
      // wrapped, but the assignment is not the whole default expression
      ['export default (Foo = 1) + 1', undefined],
      ['export default ((Foo = 1) + 1)', undefined],
      ['export default (Foo = 1, bar)', undefined],
      ['export default (Foo = "bar") + 1', undefined],
      // templates and `/` can't be balanced without a tokenizer
      ['export default (Foo = `bar`)', undefined],
      ['export default (Foo = a / b)', undefined],
      ['export default withHoc(Foo = 1)', undefined],
      [
        'const F = 1; export default withHoc(F)',
        { name: 'F', isBoundName: true },
      ],
      ['export default { a: 1 }', undefined],
      ['export default () => {}', undefined],
      ['export default foo => foo', undefined],
      ['export default new Foo()', undefined],
    ]
    for (const [source, expected] of cases) {
      const result = lexModule(source, 'test.js') as LexedEsModule
      expect(result.defaultExportSourceName).toEqual(expected)
    }
  })

  it('gives up on literals it cannot balance', () => {
    // a line continuation keeps the literal open across the break, so the `)`
    // inside it is not a wrapper close
    const cases: Array<[string, unknown]> = [
      ['export default (Foo = "\\\n)", Bar)', undefined],
      ['export default (Foo = "\\\n)")', undefined],
      ['export default withHoc(Foo, "\\\n)")', undefined],
      // the 512-character slice can cut a long literal in half
      [`export default (Foo = "${'x'.repeat(520)}", Bar)`, undefined],
      // ... but an unbalanced literal in a *later* statement must not matter:
      // each scanner only judges what it actually reaches
      [
        'export default withHoc(Foo, 1);\nconst message = "\\\ncontinued"',
        { name: 'Foo', isBoundName: true },
      ],
      [
        'export default (Foo = 1);\nconst message = "\\\ncontinued"',
        { name: 'Foo', isBoundName: true },
      ],
    ]
    for (const [source, expected] of cases) {
      const result = lexModule(source, 'test.js') as LexedEsModule
      expect([source, result.defaultExportSourceName]).toEqual([
        source,
        expected,
      ])
    }
  })

  it('reads comments and strings in one pass', () => {
    // A comment may hold an apostrophe: if strings were masked first, that `'`
    // would pair with the one in the *next* statement and hide the name.
    const cases: Array<[string, unknown]> = [
      [
        "export default connect(a)(/* don't */ Comp)\nimport x from 'y'",
        { name: 'Comp', isBoundName: true },
      ],
      [
        `export default connect(a)(/* a "b */ Comp)\nimport x from 'y'`,
        { name: 'Comp', isBoundName: true },
      ],
      [
        "export default (Foo = '//')\nimport x from 'y'",
        { name: 'Foo', isBoundName: true },
      ],
      [
        `export default (Foo = '/* x')\nimport x from 'y'`,
        { name: 'Foo', isBoundName: true },
      ],
    ]
    for (const [source, expected] of cases) {
      const result = lexModule(source, 'test.js') as LexedEsModule
      expect([source, result.defaultExportSourceName]).toEqual([
        source,
        expected,
      ])
    }
  })
})

describe('ModuleInfo tier-2 escalation for lexed modules', () => {
  const fakeContext = {
    ...testContext(),
    parserPath: 'espree',
    parserOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
  } as RuleContext

  it('escalates doc queries to a full parse', () => {
    const moduleInfo = ModuleInfo.get('lexed-esm', fakeContext)!

    const moduleDoc = getModuleDoc(moduleInfo)
    expect(moduleDoc).toBeDefined()
    expect(moduleDoc!.tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tag: 'deprecated' }),
        expect.objectContaining({ tag: 'module' }),
      ]),
    )

    const exportDoc = getExportDoc(moduleInfo, 'foo')
    expect(exportDoc).toBeDefined()
    expect(exportDoc!.tags[0]).toMatchObject({
      tag: 'deprecated',
      description: 'Do not use foo.',
    })

    // names without docs stay undefined
    expect(getExportDoc(moduleInfo, 'nonexistent')).toBeUndefined()

    // escalation does not change tier-1 behavior
    expect(moduleInfo.hasExport('starExported')).toBe(true)
  })
  it('falls back to the AST route for export heads the lexer cannot read', () => {
    // es-module-lexer reports nothing for these, or the wrong name, and the
    // file still looks like a module because of the export it does read — so
    // the name would silently vanish
    for (const head of [
      'enum E { A }',
      'const enum E { A }',
      'namespace N {}',
      'module M {}',
      'interface I {}',
      'using u = r',
      'await using u = r',
      '@dec class A {}',
      'abstract class A {}',
      'declare function f(): void',
      'declare const d: number',
      '= legacy',
      'import Foo = require("./x.js")',
      'const /* c */ enum E { A }',
    ]) {
      expect(lexModule(`export const x = 1\nexport ${head}`, 'f.js')).toBeNull()
      // reached through an import too, not just a readable export
      expect(lexModule(`import './a.js'\nexport ${head}`, 'f.js')).toBeNull()
      // and on its own, where the lexer sees no module syntax at all and the
      // CommonJS attempt throws
      expect(lexModule(`export ${head}`, 'f.js')).toBeNull()
    }
    // a BOM immediately after a newline must not hide an unlexable export head
    for (const head of ['enum E { A }', 'interface I {}', 'namespace N {}']) {
      expect(
        lexModule(`export const x = 1\n\u{FEFF}export ${head}`, 'f.js'),
      ).toBeNull()
    }
    // form feed and other ECMAScript whitespace before an unlexable export head
    for (const head of ['module M {}', 'using u = r', '@dec class A {}']) {
      expect(
        lexModule(`export const x = 1\n\fexport ${head}`, 'f.js'),
      ).toBeNull()
      expect(
        lexModule(`export const x = 1\n\u{A0}export ${head}`, 'f.js'),
      ).toBeNull()
    }
    // export {} has hasModuleSyntax but no entries; the gate must still check
    for (const head of ['module M {}', 'using u = r', '@dec class A {}']) {
      expect(lexModule(`export {}\nexport ${head}`, 'f.js')).toBeNull()
    }
    // a plain script keeps its parse-free route even when it mentions the word
    expect(
      lexModule(`const s = ';export enum E'\nmodule.exports = s`, 'f.js'),
    ).toMatchObject({ format: 'script' })
  })

  it('keeps the heads the lexer does read on the lexer route', () => {
    // guards the head whitelist against over-matching
    for (const [source, ownExports] of [
      ['export const a = 1', ['a']],
      ['export let a = 1', ['a']],
      ['export var a = 1', ['a']],
      [String.raw`export const a = 'it\'s', b = 2`, ['a', 'b']],
      ['export const a = 1;export const b = 2', ['a', 'b']],
      ['export const a = 1 // note', ['a']],
      ['export const a = 1 /* c */, b = 2', ['a', 'b']],
      ['export function a() {}', ['a']],
      ['export async function a() {}', ['a']],
      ['export function* a() {}', ['a']],
      ['export class a {}', ['a']],
      ['export default 1', ['default']],
      ['const a = 1\nexport { a }', ['a']],
      ['const a = 1\nexport{a}', ['a']],
      ['export const constant = 1', ['constant']],
      ['export const enumerable = 1', ['enumerable']],
      ['export /* c */ const a = 1', ['a']],
      ['export function f() {}\nexport const a = 1', ['f', 'a']],
      ['export function f() {};export const a = 1', ['f', 'a']],
    ] as Array<[string, string[]]>) {
      expect(lexModule(source, 'f.js')).toMatchObject({ ownExports })
    }
    expect(lexModule(`export * from './x.js'`, 'f.js')).toMatchObject({
      format: 'module',
    })
    expect(lexModule(`export*from'./x.js'`, 'f.js')).toMatchObject({
      format: 'module',
    })
  })

  it('keeps a file that merely mentions the word export on the lexer route', () => {
    // the statement prefix exists so prose does not cost a parse
    for (const source of [
      '/* re-export the helpers */\nexport const a = 1',
      '/**\n * They export it themselves.\n */\nexport const a = 1',
      `export const a = 'export enum E'`,
    ]) {
      expect(lexModule(source, 'f.js')).toMatchObject({ ownExports: ['a'] })
    }
  })

  it('reads annotated exported bindings correctly (es-module-lexer v3+)', () => {
    // es-module-lexer v3 correctly enumerates declarator lists with TypeScript
    // annotations — all bindings are reported, not just the first
    for (const [source, ownExports] of [
      [
        'export const a: number = 1, b: number = 2, c: number = 3',
        ['a', 'b', 'c'],
      ],
      ['export let a: Foo = 1, b = 2', ['a', 'b']],
      ['export const a = 1, b: number = 2', ['a', 'b']],
      ['export const a: Record<string, number> = {}, b = 1', ['a', 'b']],
      ['export const a /* note */: number = 1, b = 2', ['a', 'b']],
      ['export const a // note\n: number = 1, b = 2', ['a', 'b']],
      ['export const a: number = 1', ['a']],
      ['export const a = 1, b = 2', ['a', 'b']],
      ['export default { a: 1 }', ['default']],
      ['export const a = cond ? 1 : 2', ['a']],
    ] as Array<[string, string[]]>) {
      expect(lexModule(source, 'f.js')).toMatchObject({ ownExports })
    }
  })

  it('keeps destructuring declarations on the lexer route', () => {
    // es-module-lexer reports the names a declaration binds, and the surface
    // counts a declarator only once its pattern names something, so the bound
    // needs no scan of the declaration itself
    for (const [source, ownExports] of [
      ['export const a = 1, {} = obj', ['a']],
      ['export const a = 1 +\n  2, {} = obj', ['a']],
      ['export const { a } = obj', ['a']],
      ['export const [a] = arr', ['a']],
      ['export const { a: b, c: d } = obj', ['b', 'd']],
      ['export const{a}=o', ['a']],
      ['export const { [key]: bound } = obj', ['bound']],
      ['export const { a, ...rest } = obj', ['a', 'rest']],
      ['export const { ...rest } = obj', ['rest']],
      ['export const [...rest] = arr', ['rest']],
      ['export const { a = 1 } = obj', ['a']],
      ['export const [a = 1] = arr', ['a']],
      // a statement whose only declarator binds nothing needs a readable
      // export next to it to look like a module to the lexer
      ['export const x = 1\nexport const {} = obj', ['x']],
      ['export const x = 1\nexport const [{}, []] = arr', ['x']],
    ] as Array<[string, string[]]>) {
      expect(lexModule(source, 'f.js')).toMatchObject({ ownExports })
    }
  })

  it('reports every export name the AST route finds, or falls back', () => {
    // the invariant behind both guards above: a module the lexer route accepts
    // is never missing a name the parser sees. Checked against the AST route
    // itself rather than a hand-written expectation, so a new unreadable form
    // fails here even if nobody thought to list it.
    const tsParserPath = '@typescript-eslint/parser'
    const filepath = testFilePath('lexer-parity.js')
    const astContext = {
      ...testContext(),
      parserPath: tsParserPath,
      settings: { 'import-x/parsers': { [tsParserPath]: ['.js'] } },
    } as RuleContext

    const sources = [
      'export const x = 1\nexport enum E { A }',
      'export const x = 1\nexport const enum E { A }',
      'export const x = 1\nexport namespace N { export const y = 1 }',
      'export const x = 1\nexport interface I {}',
      'export const x = 1\nexport abstract class A {}',
      'export const x = 1\nexport declare function f(): void',
      'export const x = 1\nexport declare const d: number',
      'export const a: number = 1, b: number = 2, c: number = 3',
      'export const a = 1, b: number = 2',
      'export let a: Foo = 1, b = 2',
      'export const a /* note */: number = 1, b = 2',
      'export const a = 1, b = 2, c = 3',
      'export const { a: b, c } = o',
      'export const [p, q] = arr',
      'export function f() {}\nexport default class A {}',
      `const a = 1\nexport { a as b }\nexport * as ns from './x.js'`,
      `const a = 1\nexport { a as default, a as 'b c', a }`,
      'export default (class A {})',
      'const a = 1\nexport default a',
      `export { c } from './x.js'`,
      'export const a = 1\n/* re-export nothing */',
      "const lazy = () => import('./x.js')\nexport @customElement('my-el') class MyEl {}",
    ]

    for (const source of sources) {
      const lexed = lexModule(source, filepath)
      if (lexed === null || lexed.format === 'script') {
        continue // fell back or not a module — the AST route answers for this file
      }
      const facts = analyzeAstModule(
        filepath,
        source,
        childContext(filepath, astContext),
        false,
      )
      expect(facts?.parseError).toBeUndefined()
      const astNames = [
        ...facts!.ownExports.keys(),
        ...facts!.reexports.keys(),
      ].sort()
      const lexedNames = [
        ...lexed.ownExports,
        ...lexed.reexports.map(r => r.exported),
        ...lexed.namespaceExports.map(n => n.exported),
      ].sort()
      expect({ source, lexedNames }).toEqual({
        source,
        lexedNames: expect.arrayContaining(astNames),
      })
      const astLocalNames = new Map<string, string>()
      for (const [name, { localName }] of facts!.ownExports) {
        if (localName != null) {
          astLocalNames.set(name, localName)
        }
      }
      expect({ source, localNames: lexed.localNames }).toEqual({
        source,
        localNames: astLocalNames,
      })
    }
  })
})
