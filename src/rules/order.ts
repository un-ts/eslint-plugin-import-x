import type { TSESLint, TSESTree } from '@typescript-eslint/utils'
import debug from 'debug'
import { minimatch } from 'minimatch'

import type {
  AlphabetizeOptions,
  Arrayable,
  ImportEntry,
  ImportEntryType,
  ImportEntryWithRank,
  ImportType,
  NamedOptions,
  NewLinesOptions,
  PathGroup,
  Ranks,
  RanksGroups,
  RanksPathGroup,
  RuleContext,
} from '../types.js'
import {
  getLeadingComments,
  getValue,
  importType,
  isStaticRequire,
  createRule,
} from '../utils/index.js'

const log = debug('eslint-plugin-import-x:rules:order')

// This is a **non-spec compliant** but works in practice replacement of `object.groupby` package.
const groupBy = <T>(
  array: T[],
  grouper: (curr: T, index: number) => string | number,
) =>
  array.reduce<Record<string, T[]>>((acc, curr, index) => {
    const key = grouper(curr, index)
    ;(acc[key] ||= []).push(curr)
    return acc
  }, {})

const categories = {
  named: 'named',
  import: 'import',
  exports: 'exports',
} as const

type Category = keyof typeof categories

const defaultGroups = [
  'builtin',
  'external',
  'parent',
  'sibling',
  'index',
] as const
const unassignedImportsTopRank = -Infinity

// REPORTING AND FIXING

function reverse(array: ImportEntryWithRank[]): ImportEntryWithRank[] {
  return array.map(v => ({ ...v, rank: -v.rank })).reverse()
}

function getTokensOrCommentsAfter(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
  count: number,
) {
  let currentNodeOrToken: TSESTree.Node | TSESTree.Token | null = node
  const result: Array<TSESTree.Node | TSESTree.Token> = []
  for (let i = 0; i < count; i++) {
    currentNodeOrToken = sourceCode.getTokenAfter(currentNodeOrToken, {
      includeComments: true,
    })
    if (currentNodeOrToken == null) {
      break
    }
    result.push(currentNodeOrToken)
  }
  return result
}

function getTokensOrCommentsBefore(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
  count: number,
) {
  let currentNodeOrToken: TSESTree.Node | TSESTree.Token | null = node
  const result: Array<TSESTree.Node | TSESTree.Token> = []
  for (let i = 0; i < count; i++) {
    currentNodeOrToken = sourceCode.getTokenBefore(currentNodeOrToken, {
      includeComments: true,
    })
    if (currentNodeOrToken == null) {
      break
    }
    result.push(currentNodeOrToken)
  }
  return result.reverse()
}

function takeTokensAfterWhile(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
  condition: (nodeOrToken: TSESTree.Node | TSESTree.Token) => boolean,
) {
  const tokens = getTokensOrCommentsAfter(sourceCode, node, 100)
  const result: Array<TSESTree.Node | TSESTree.Token> = []
  for (const token of tokens) {
    if (condition(token)) {
      result.push(token)
    } else {
      break
    }
  }
  return result
}

function takeTokensBeforeWhile(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
  condition: (nodeOrToken: TSESTree.Node | TSESTree.Token) => boolean,
) {
  const tokens = getTokensOrCommentsBefore(sourceCode, node, 100)
  const result: Array<TSESTree.Node | TSESTree.Token> = []
  for (let i = tokens.length - 1; i >= 0; i--) {
    if (condition(tokens[i])) {
      result.push(tokens[i])
    } else {
      break
    }
  }
  return result.reverse()
}

function findOutOfOrder(imported: ImportEntryWithRank[]) {
  if (imported.length === 0) {
    return []
  }
  let maxSeenRankNode = imported[0]
  return imported.filter(function (importedModule) {
    const res = importedModule.rank < maxSeenRankNode.rank
    if (maxSeenRankNode.rank < importedModule.rank) {
      maxSeenRankNode = importedModule
    }
    return res
  })
}

function findRootNode(node: TSESTree.Node) {
  let parent = node
  while (
    parent.parent != null &&
    (!('body' in parent.parent) || parent.parent.body == null)
  ) {
    parent = parent.parent
  }
  return parent
}

function findEndOfLineWithComments(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
) {
  const tokensToEndOfLine = takeTokensAfterWhile(
    sourceCode,
    node,
    commentOnSameLineAs(node),
  )
  const endOfTokens =
    tokensToEndOfLine.length > 0
      ? tokensToEndOfLine[tokensToEndOfLine.length - 1].range[1]
      : node.range[1]
  let result = endOfTokens
  for (let i = endOfTokens; i < sourceCode.text.length; i++) {
    if (sourceCode.text[i] === '\n') {
      result = i + 1
      break
    }
    if (
      sourceCode.text[i] !== ' ' &&
      sourceCode.text[i] !== '\t' &&
      sourceCode.text[i] !== '\r'
    ) {
      break
    }
    result = i + 1
  }
  return result
}

function commentOnSameLineAs(node: TSESTree.Node) {
  return (token: TSESTree.Node | TSESTree.Token) =>
    (token.type === 'Block' || token.type === 'Line') &&
    token.loc.start.line === token.loc.end.line &&
    token.loc.end.line === node.loc.end.line
}

function findStartOfLineWithComments(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
) {
  const tokensToEndOfLine = takeTokensBeforeWhile(
    sourceCode,
    node,
    commentOnSameLineAs(node),
  )
  const firstOnLine = tokensToEndOfLine[0] ?? node
  const startOfTokens = (
    getLeadingComments(sourceCode, firstOnLine)[0] ?? firstOnLine
  ).range[0]
  let result = startOfTokens
  for (let i = startOfTokens - 1; i >= 0; i--) {
    if (sourceCode.text[i] !== ' ' && sourceCode.text[i] !== '\t') {
      break
    }
    result = i
  }
  return result
}

function findSpecifierStart(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
) {
  let token: TSESTree.Token

  do {
    token = sourceCode.getTokenBefore(node)!
  } while (token.value !== ',' && token.value !== '{')

  return token.range[1]
}

function findSpecifierEnd(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.Node,
) {
  let token: TSESTree.Token

  do {
    token = sourceCode.getTokenAfter(node)!
  } while (token.value !== ',' && token.value !== '}')

  return token.range[0]
}

function isRequireExpression(
  expr?: TSESTree.Expression | null,
): expr is TSESTree.CallExpression {
  return (
    expr != null &&
    expr.type === 'CallExpression' &&
    expr.callee != null &&
    'name' in expr.callee &&
    expr.callee.name === 'require' &&
    expr.arguments != null &&
    expr.arguments.length === 1 &&
    expr.arguments[0].type === 'Literal'
  )
}

function isSupportedRequireModule(node: TSESTree.Node) {
  if (node.type !== 'VariableDeclaration') {
    return false
  }
  if (node.declarations.length !== 1) {
    return false
  }
  const decl = node.declarations[0]
  const isPlainRequire =
    decl.id &&
    (decl.id.type === 'Identifier' || decl.id.type === 'ObjectPattern') &&
    isRequireExpression(decl.init)
  const isRequireWithMemberExpression =
    decl.id &&
    (decl.id.type === 'Identifier' || decl.id.type === 'ObjectPattern') &&
    decl.init != null &&
    decl.init.type === 'CallExpression' &&
    decl.init.callee != null &&
    decl.init.callee.type === 'MemberExpression' &&
    isRequireExpression(decl.init.callee.object) &&
    // `require('redis').createClient(config.redis)` has to stay after `config`
    decl.init.arguments.every(arg => arg.type === 'Literal')
  return isPlainRequire || isRequireWithMemberExpression
}

function isPlainImportModule(
  node: TSESTree.Node,
): node is TSESTree.ImportDeclaration {
  return (
    node.type === 'ImportDeclaration' &&
    node.specifiers != null &&
    node.specifiers.length > 0
  )
}

function isUnassignedImport(node: ImportEntry) {
  return (
    node.node.type === 'ImportDeclaration' && node.node.specifiers.length === 0
  )
}

function isPlainImportEquals(
  node: TSESTree.Node,
): node is TSESTree.TSImportEqualsDeclaration & {
  moduleReference: TSESTree.TSExternalModuleReference
} {
  return (
    node.type === 'TSImportEqualsDeclaration' &&
    'expression' in node.moduleReference &&
    !!node.moduleReference.expression
  )
}

function isCJSExports(context: RuleContext, node: TSESTree.Expression) {
  if (
    node.type === 'MemberExpression' &&
    node.object.type === 'Identifier' &&
    node.property.type === 'Identifier' &&
    node.object.name === 'module' &&
    node.property.name === 'exports'
  ) {
    return context.sourceCode
      .getScope(node)
      .variables.every(variable => variable.name !== 'module')
  }
  if (node.type === 'Identifier' && node.name === 'exports') {
    return context.sourceCode
      .getScope(node)
      .variables.every(variable => variable.name !== 'exports')
  }
}

function getNamedCJSExports(context: RuleContext, node: TSESTree.Node) {
  if (node.type !== 'MemberExpression') {
    return
  }
  const result: string[] = []
  let root: TSESTree.Expression = node
  let parent!: TSESTree.Expression
  while (root.type === 'MemberExpression') {
    if (root.property.type !== 'Identifier') {
      return
    }
    result.unshift(root.property.name)
    parent = root
    root = root.object
  }

  if (isCJSExports(context, root)) {
    return result
  }

  if (isCJSExports(context, parent)) {
    return result.slice(1)
  }
}

function canCrossNodeWhileReorder(node: TSESTree.Node) {
  return (
    isSupportedRequireModule(node) ||
    isPlainImportModule(node) ||
    isPlainImportEquals(node)
  )
}

// Removing `b` from `a\nimport b from 'b'\n(c)()` would turn the rest into
// `a(c)()`. The imports next to it may be moved away by the same fix, so the
// whole run of them counts
function joinsStatementsWhenRemoved(
  sourceCode: TSESLint.SourceCode,
  node: TSESTree.ImportDeclaration,
) {
  const { body } = node.parent as TSESTree.Program | TSESTree.TSModuleBlock
  let first = body.indexOf(node)
  let last = first
  while (body[first - 1]?.type === 'ImportDeclaration') {
    first--
  }
  while (body[last + 1]?.type === 'ImportDeclaration') {
    last++
  }
  const before = sourceCode.getTokenBefore(body[first])
  const after = sourceCode.getTokenAfter(body[last])
  return (
    !!before &&
    !!after &&
    before.value !== ';' &&
    /^[(+\-/<[`]/.test(after.value)
  )
}

// Imports are hoisted, so the code between them runs after both anyway
function canMoveImportPastCode(
  sourceCode: TSESLint.SourceCode,
  target: TSESTree.Node,
  moved: TSESTree.Node,
) {
  return (
    target.type === 'ImportDeclaration' &&
    moved.type === 'ImportDeclaration' &&
    !joinsStatementsWhenRemoved(sourceCode, moved)
  )
}

// Unlike an import, `exports.a = a` runs where it is, so it only moves past other
// exports: moved past other code, it could run before what it uses is defined
// Not when the right side reads `exports`/`module`: `exports.a = exports.b` has to
// stay after `exports.b = ...`
function isCJSExportStatement(context: RuleContext, node: TSESTree.Node) {
  return (
    node.type === 'ExpressionStatement' &&
    node.expression.type === 'AssignmentExpression' &&
    !!getNamedCJSExports(context, node.expression.left)?.length &&
    context.sourceCode
      .getTokens(node.expression.right)
      .every(
        token =>
          !(
            token.type === 'Identifier' &&
            (token.value === 'exports' || token.value === 'module')
          ),
      )
  )
}

function canReorderItems(
  context: RuleContext,
  firstNode: TSESTree.Node,
  secondNode: TSESTree.Node,
  forceFix: boolean,
  isExports: boolean,
) {
  const { sourceCode } = context
  if (forceFix && canMoveImportPastCode(sourceCode, firstNode, secondNode)) {
    return true
  }
  const parent = firstNode.parent
  if (!parent || !('body' in parent) || !Array.isArray(parent.body)) {
    return false
  }
  const body: TSESTree.Node[] = parent.body
  const [firstIndex, secondIndex] = [
    body.indexOf(firstNode),
    body.indexOf(secondNode),
  ].sort((a, b) => a - b)
  const nodesBetween = parent.body.slice(firstIndex, secondIndex + 1)
  for (const nodeBetween of nodesBetween) {
    if (
      isExports
        ? !isCJSExportStatement(context, nodeBetween)
        : !canCrossNodeWhileReorder(nodeBetween)
    ) {
      return false
    }
  }
  return true
}

function makeImportDescription(node: ImportEntry) {
  if (node.type === 'export') {
    if (node.node.exportKind === 'type') {
      return 'type export'
    }
    return 'export'
  }
  if (node.node.importKind === 'type') {
    return 'type import'
  }
  // @ts-expect-error - flow type
  if (node.node.importKind === 'typeof') {
    return 'typeof import'
  }
  return 'import'
}

function isSameImport(first: ImportEntry, second: ImportEntry) {
  return (
    first.displayName === second.displayName &&
    makeImportDescription(first) === makeImportDescription(second)
  )
}

// A rule can't see which of its reports get disabled, and a fix shared by them
// would also move the imports they were disabled for.
function mayDisableRule({ id, sourceCode }: RuleContext) {
  return sourceCode.getAllComments().some(({ value }) => {
    const directive = /^eslint-disable(?:(?:-next)?-line)?(?:\s+(.*))?$/su.exec(
      value.split(/\s-{2,}\s/u, 1)[0].trim(),
    )
    return directive && (!directive[1] || directive[1].includes(id))
  })
}

/** The start of the line `index` is on. */
function lineStart(text: string, index: number) {
  return text.lastIndexOf('\n', index - 1) + 1
}

/** Whether only spaces and tabs come before `index` on its line. */
function onlyIndentationBefore(text: string, index: number) {
  return /^[\t ]*$/.test(text.slice(lineStart(text, index), index))
}

/** The spaces and tabs that start the line `index` is on. */
function lineIndentation(text: string, index: number) {
  return /^[\t ]*/.exec(text.slice(lineStart(text, index)))![0]
}

/**
 * Where imports moved in front of `root` go: the start of its line, or, when
 * other code comes before it on that line, `root` itself.
 */
function findInsertionStart(
  sourceCode: TSESLint.SourceCode,
  root: TSESTree.Node,
) {
  const start = findStartOfLineWithComments(sourceCode, root)
  if (onlyIndentationBefore(sourceCode.text, start)) {
    return start
  }
  // Skip the line's indentation. A same-line comment before the import is
  // already at `start`, so it stays behind the imports moved in.
  return (
    start +
    /^[\t ]*/.exec(sourceCode.text.slice(start, root.range[0]))![0].length
  )
}

/**
 * The text an import takes along when it moves, and the range it leaves.
 *
 * An import that follows other code on its line leaves the line break to that
 * code, and moves with the line's indentation instead of the space before it.
 */
function findMovedImportRange(
  sourceCode: TSESLint.SourceCode,
  root: TSESTree.Node,
) {
  const { text } = sourceCode
  const start = findStartOfLineWithComments(sourceCode, root)
  let end = findEndOfLineWithComments(sourceCode, root)
  if (onlyIndentationBefore(text, start)) {
    const code = text.slice(start, end)
    if (/\n$/.test(code)) {
      return { start, end, code, removal: '' }
    }
    // Code that goes on after it on its line keeps the space in between, and
    // the indentation of the line it is left on
    return {
      start,
      end,
      code: code.trimEnd(),
      removal: end < text.length ? lineIndentation(text, start) : '',
    }
  }
  const lineBreak = /\r?\n$/.exec(text.slice(start, end))?.[0] ?? ''
  end -= lineBreak.length
  return {
    start,
    end,
    code:
      lineIndentation(text, start) + text.slice(start, end).trim() + lineBreak,
    removal: '',
  }
}

// The range of every fix starts at the import it moves past, so the fixes of one
// block overlap. ESLint applies one per pass and stops after 10 passes, then the
// block stays half sorted until the next run. So all reports of a block share one
// fix that moves all of its imports at once, unless they can be disabled.
function makeMoveAllFix(
  context: RuleContext,
  moves: Array<{ target: ImportEntryWithRank; imp: ImportEntryWithRank }>,
  order: 'before' | 'after',
  isExports: boolean,
  forceFix: boolean,
): TSESLint.RuleFix | null {
  const { sourceCode } = context
  const { text } = sourceCode
  const insertions = new Map<number, ImportEntryWithRank[]>()
  const removals: Array<{ start: number; end: number; code: string }> = []
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const movedRanges = new Map<
    TSESTree.Node,
    ReturnType<typeof findMovedImportRange>
  >()
  const movedImportRange = (root: TSESTree.Node) => {
    let range = movedRanges.get(root)
    if (!range) {
      range = findMovedImportRange(sourceCode, root)
      movedRanges.set(root, range)
    }
    return range
  }

  for (const { target, imp } of moves) {
    const targetRoot = findRootNode(target.node)
    const impRoot = findRootNode(imp.node)
    if (
      !isSameImport(target, imp) &&
      canReorderItems(context, targetRoot, impRoot, forceFix, isExports)
    ) {
      const at =
        order === 'before'
          ? findInsertionStart(sourceCode, targetRoot)
          : findEndOfLineWithComments(sourceCode, targetRoot)
      insertions.set(at, [...(insertions.get(at) ?? []), imp])
      const { start, end, removal } = movedImportRange(impRoot)
      removals.push({ start, end, code: removal })
    }
  }

  if (removals.length === 0) {
    return null
  }

  const edits = [
    ...[...insertions].map(([at, imps]) => ({
      start: at,
      end: at,
      code:
        // The last line of a file can have no line break to put an import after
        (at > 0 && text[at - 1] !== '\n' && order === 'after' ? eol : '') +
        imps
          // Ranks are negated when moving down, see `makeOutOfOrderReport`
          .sort((a, b) =>
            order === 'before' ? a.rank - b.rank : b.rank - a.rank,
          )
          .map((imp, index) => {
            const { code } = movedImportRange(findRootNode(imp.node))
            const line = code.endsWith('\n') ? code : code + eol
            if (onlyIndentationBefore(text, at) || order === 'after') {
              return line
            }
            // In front of an import that follows other code on its line, the
            // first moved import ends that line, so it takes no indentation
            // along, and the others start lines at that line's indentation
            return (
              (index === 0 ? '' : lineIndentation(text, at)) + line.trimStart()
            )
          })
          .join('') +
        // ...and the import it moved in front of goes on at the next line's
        // indentation
        (order === 'before' && !onlyIndentationBefore(text, at)
          ? lineIndentation(text, at)
          : ''),
    })),
    ...removals,
  ].sort((a, b) => a.start - b.start || a.end - b.end)

  const rangeStart = edits[0].start
  const rangeEnd = Math.max(...edits.map(edit => edit.end))
  let cursor = rangeStart
  let code = ''
  for (const edit of edits) {
    // Imports on one line share the whitespace and comments between them, and
    // both copies would keep them, so each of those imports moves on its own
    if (edit.start < cursor) {
      return null
    }
    code += text.slice(cursor, edit.start) + edit.code
    cursor = edit.end
  }
  code += text.slice(cursor, rangeEnd)

  return { range: [rangeStart, rangeEnd], text: code }
}

function fixOutOfOrder(
  context: RuleContext,
  firstNode: ImportEntry,
  secondNode: ImportEntry,
  order: 'before' | 'after',
  category: Category,
  forceFix: boolean,
  makeFix: () => TSESLint.RuleFix | null,
) {
  const isNamed = category === categories.named
  const isExports = category === categories.exports
  const { sourceCode } = context

  const { firstRoot, secondRoot } = isNamed
    ? { firstRoot: firstNode.node, secondRoot: secondNode.node }
    : {
        firstRoot: findRootNode(firstNode.node),
        secondRoot: findRootNode(secondNode.node),
      }

  const { firstRootStart, firstRootEnd, secondRootStart, secondRootEnd } =
    isNamed
      ? {
          firstRootStart: findSpecifierStart(sourceCode, firstRoot),
          firstRootEnd: findSpecifierEnd(sourceCode, firstRoot),
          secondRootStart: findSpecifierStart(sourceCode, secondRoot),
          secondRootEnd: findSpecifierEnd(sourceCode, secondRoot),
        }
      : {
          firstRootStart: findStartOfLineWithComments(sourceCode, firstRoot),
          firstRootEnd: findEndOfLineWithComments(sourceCode, firstRoot),
          secondRootStart: findStartOfLineWithComments(sourceCode, secondRoot),
          secondRootEnd: findEndOfLineWithComments(sourceCode, secondRoot),
        }

  if (firstNode.displayName === secondNode.displayName) {
    if (firstNode.alias) {
      firstNode.displayName = `${firstNode.displayName} as ${firstNode.alias}`
    }
    if (secondNode.alias) {
      secondNode.displayName = `${secondNode.displayName} as ${secondNode.alias}`
    }
  }

  const firstDesc = makeImportDescription(firstNode)
  const secondDesc = makeImportDescription(secondNode)

  // FIXME: find out why this happens, upstream doesn't have this check
  if (isSameImport(firstNode, secondNode)) {
    log(
      firstNode.displayName,
      firstNode.node.loc,
      secondNode.displayName,
      secondNode.node.loc,
    )
    return
  }

  const firstImport = `${firstDesc} of \`${firstNode.displayName}\``
  const secondImport = `\`${secondNode.displayName}\` ${secondDesc}`

  const messageOptions = {
    messageId: 'order',
    data: { firstImport, secondImport, order },
  } as const

  if (isNamed) {
    const firstCode = sourceCode.text.slice(firstRootStart, firstRoot.range[1])
    const firstTrivia = sourceCode.text.slice(firstRoot.range[1], firstRootEnd)
    const secondCode = sourceCode.text.slice(
      secondRootStart,
      secondRoot.range[1],
    )
    const secondTrivia = sourceCode.text.slice(
      secondRoot.range[1],
      secondRootEnd,
    )

    if (order === 'before') {
      const trimmedTrivia = secondTrivia.trimEnd()
      const gapCode = sourceCode.text.slice(firstRootEnd, secondRootStart - 1)
      const whitespaces = secondTrivia.slice(trimmedTrivia.length)
      context.report({
        node: secondNode.node,
        ...messageOptions,
        fix: fixer =>
          fixer.replaceTextRange(
            [firstRootStart, secondRootEnd],
            `${secondCode},${trimmedTrivia}${firstCode}${firstTrivia}${gapCode}${whitespaces}`,
          ),
      })
    } else if (order === 'after') {
      const trimmedTrivia = firstTrivia.trimEnd()
      const gapCode = sourceCode.text.slice(secondRootEnd + 1, firstRootStart)
      const whitespaces = firstTrivia.slice(trimmedTrivia.length)
      context.report({
        node: secondNode.node,
        ...messageOptions,
        fix: fixes =>
          fixes.replaceTextRange(
            [secondRootStart, firstRootEnd],
            `${gapCode}${firstCode},${trimmedTrivia}${secondCode}${whitespaces}`,
          ),
      })
    }
  } else {
    const canFix = canReorderItems(
      context,
      firstRoot,
      secondRoot,
      forceFix,
      isExports,
    )
    context.report({
      node: secondNode.node,
      ...messageOptions,
      fix: canFix ? makeFix : null,
    })
  }
}

function reportOutOfOrder(
  context: RuleContext,
  imported: ImportEntryWithRank[],
  outOfOrder: ImportEntryWithRank[],
  order: 'before' | 'after',
  category: Category,
  forceFix: boolean,
) {
  const moves = outOfOrder.map(imp => ({
    target: imported.find(importedItem => importedItem.rank > imp.rank)!,
    imp,
  }))
  const isExports = category === categories.exports
  const moveAllFix =
    category === categories.named || mayDisableRule(context)
      ? null
      : makeMoveAllFix(context, moves, order, isExports, forceFix)
  for (const move of moves) {
    fixOutOfOrder(
      context,
      move.target,
      move.imp,
      order,
      category,
      forceFix,
      () =>
        moveAllFix ??
        makeMoveAllFix(context, [move], order, isExports, forceFix),
    )
  }
}

function makeOutOfOrderReport(
  context: RuleContext,
  imported: ImportEntryWithRank[],
  category: Category,
  forceFix = false,
) {
  const outOfOrder = findOutOfOrder(imported)
  if (outOfOrder.length === 0) {
    return
  }

  // There are things to report. Try to minimize the number of reported errors.
  const reversedImported = reverse(imported)
  const reversedOrder = findOutOfOrder(reversedImported)
  if (reversedOrder.length < outOfOrder.length) {
    reportOutOfOrder(
      context,
      reversedImported,
      reversedOrder,
      'after',
      category,
      forceFix,
    )
    return
  }
  reportOutOfOrder(context, imported, outOfOrder, 'before', category, forceFix)
}

const compareString = (a: string, b: string) => {
  if (a < b) {
    return -1
  }
  if (a > b) {
    return 1
  }
  return 0
}

/** Some parsers (languages without types) don't provide ImportKind */
const DEFAULT_IMPORT_KIND = 'value'

const getNormalizedValue = (node: ImportEntry, toLowerCase?: boolean) => {
  const value = String(node.value)
  return toLowerCase ? value.toLowerCase() : value
}

const RELATIVE_DOTS = new Set(['.', '..'])

function getSorter(alphabetizeOptions: AlphabetizeOptions) {
  const multiplier = alphabetizeOptions.order === 'asc' ? 1 : -1
  const orderImportKind = alphabetizeOptions.orderImportKind
  const multiplierImportKind =
    orderImportKind !== 'ignore' &&
    (alphabetizeOptions.orderImportKind === 'asc' ? 1 : -1)

  return function importsSorter(nodeA: ImportEntry, nodeB: ImportEntry) {
    const importA = getNormalizedValue(
      nodeA,
      alphabetizeOptions.caseInsensitive,
    )
    const importB = getNormalizedValue(
      nodeB,
      alphabetizeOptions.caseInsensitive,
    )
    let result = 0

    if (importA.includes('/') || importB.includes('/')) {
      const A = importA.split('/')
      const B = importB.split('/')
      const a = A.length
      const b = B.length

      for (let i = 0; i < Math.min(a, b); i++) {
        // Skip comparing the first path segment, if they are relative segments for both imports
        const x = A[i]
        const y = B[i]
        if (i === 0 && RELATIVE_DOTS.has(x) && RELATIVE_DOTS.has(y)) {
          // Sibling and parent imports can share a group, so compare full paths to keep the comparator transitive (matches upstream)
          if (x !== y) {
            result = compareString(importA, importB)
            break
          }
          continue
        }
        result = compareString(x, y)
        if (result) {
          break
        }
      }

      if (!result && a !== b) {
        result = a < b ? -1 : 1
      }
    } else {
      result = compareString(importA, importB)
    }

    result = result * multiplier

    // In case the paths are equal (result === 0), sort them by importKind
    if (!result && multiplierImportKind) {
      result =
        multiplierImportKind *
        compareString(
          nodeA.node.importKind || DEFAULT_IMPORT_KIND,
          nodeB.node.importKind || DEFAULT_IMPORT_KIND,
        )
    }

    return result
  }
}

function mutateRanksToAlphabetize(
  imported: ImportEntryWithRank[],
  alphabetizeOptions: AlphabetizeOptions,
) {
  const groupedByRanks = groupBy(imported, item => item.rank)

  const sorterFn = getSorter(alphabetizeOptions)

  // sort group keys so that they can be iterated on in order
  const groupRanks = Object.keys(groupedByRanks).sort((a, b) => +a - +b)

  // sort imports locally within their group
  for (const groupRank of groupRanks) {
    groupedByRanks[groupRank].sort(sorterFn)
  }

  // assign globally unique rank to each import
  let newRank = 0
  const alphabetizedRanks = groupRanks.reduce<Record<string, number>>(
    (acc, groupRank) => {
      for (const importedItem of groupedByRanks[groupRank]) {
        acc[`${importedItem.value}|${importedItem.node.importKind}`] =
          Number(groupRank) + newRank
        newRank += 1
      }
      return acc
    },
    {},
  )

  // mutate the original group-rank with alphabetized-rank
  for (const importedItem of imported) {
    importedItem.rank =
      alphabetizedRanks[`${importedItem.value}|${importedItem.node.importKind}`]
  }
}

// DETECTING

function computePathRank(
  ranks: RanksGroups,
  pathGroups: RanksPathGroup[],
  path: string,
  maxPosition: number,
) {
  for (const { pattern, patternOptions, group, position = 1 } of pathGroups) {
    if (minimatch(path, pattern, patternOptions || { nocomment: true })) {
      return ranks[group] + position / maxPosition
    }
  }
}

function computeRank(
  context: RuleContext,
  ranks: Ranks,
  importEntry: ImportEntry,
  excludedImportTypes: Set<ImportType>,
  isSortingTypesGroup?: boolean,
) {
  let impType: ImportType
  let rank: number | undefined

  const isTypeGroupInGroups = !ranks.omittedTypes.includes('type')
  const isTypeOnlyImport = importEntry.node.importKind === 'type'
  const isExcludedFromPathRank =
    isTypeOnlyImport && isTypeGroupInGroups && excludedImportTypes.has('type')

  if (importEntry.type === 'import:object') {
    impType = 'object'
  } else if (isTypeOnlyImport && isTypeGroupInGroups && !isSortingTypesGroup) {
    impType = 'type'
  } else {
    impType = importType(importEntry.value, context)
  }

  if (!excludedImportTypes.has(impType) && !isExcludedFromPathRank) {
    rank =
      typeof importEntry.value === 'string'
        ? computePathRank(
            ranks.groups,
            ranks.pathGroups,
            importEntry.value,
            ranks.maxPosition,
          )
        : undefined
  }

  if (rank === undefined) {
    rank = ranks.groups[impType]

    if (rank === undefined) {
      return -1
    }
  }

  if (isTypeOnlyImport && isSortingTypesGroup) {
    rank = ranks.groups.type + rank / 10
  }

  if (
    importEntry.type !== 'import' &&
    !importEntry.type.startsWith('import:')
  ) {
    rank += 100
  }

  return rank
}

function registerNode(
  context: RuleContext,
  importEntry: ImportEntry,
  ranks: Ranks,
  imported: ImportEntryWithRank[],
  excludedImportTypes: Set<ImportType>,
  isSortingTypesGroup?: boolean,
  rankOverride?: number,
) {
  const rank =
    rankOverride ??
    computeRank(
      context,
      ranks,
      importEntry,
      excludedImportTypes,
      isSortingTypesGroup,
    )
  if (rank !== -1) {
    let importNode = importEntry.node

    if (
      importEntry.type === 'require' &&
      importNode.parent?.parent?.type === 'VariableDeclaration'
    ) {
      importNode = importNode.parent.parent
    }

    imported.push({
      ...importEntry,
      rank,
      isMultiline: importNode.loc.end.line !== importNode.loc.start.line,
    })
  }
}

function getRequireBlock(node: TSESTree.Node) {
  let n = node
  // Handle cases like `const baz = require('foo').bar.baz`
  // and `const foo = require('foo')()`
  while (
    (n.parent?.type === 'MemberExpression' && n.parent.object === n) ||
    (n.parent?.type === 'CallExpression' && n.parent.callee === n)
  ) {
    n = n.parent
  }
  if (
    n.parent?.type === 'VariableDeclarator' &&
    n.parent.parent.type === 'VariableDeclaration' &&
    n.parent.parent.parent.type === 'Program'
  ) {
    return n.parent.parent.parent
  }
}

const types: ImportType[] = [
  'builtin',
  'external',
  'internal',
  'unknown',
  'parent',
  'sibling',
  'index',
  'object',
  'type',
]

// Creates an object with type-rank pairs.
// Example: { index: 0, sibling: 1, parent: 1, external: 1, builtin: 2, internal: 2 }
// Will throw an error if it contains a type that does not exist, or has a duplicate
function convertGroupsToRanks(groups: ReadonlyArray<Arrayable<ImportType>>) {
  const rankObject = groups.reduce(
    (res, group, index) => {
      for (const groupItem of ([group] as const).flat()) {
        if (!types.includes(groupItem)) {
          throw new Error(
            `Incorrect configuration of the rule: Unknown type \`${JSON.stringify(groupItem)}\``,
          )
        }
        if (res[groupItem] !== undefined) {
          throw new Error(
            `Incorrect configuration of the rule: \`${groupItem}\` is duplicated`,
          )
        }
        res[groupItem] = index * 2
      }
      return res
    },
    {} as Record<ImportType, number>,
  )

  const omittedTypes = types.filter(type => rankObject[type] === undefined)

  const ranks = omittedTypes.reduce(function (res, type) {
    res[type] = groups.length * 2
    return res
  }, rankObject)

  return { groups: ranks, omittedTypes }
}

function convertPathGroupsForRanks(pathGroups: PathGroup[]) {
  const after: Record<string, number> = {}
  const before: Record<string, number[]> = {}

  const transformed = pathGroups.map((pathGroup, index) => {
    const { group, position: positionString } = pathGroup
    let position = 0
    if (positionString === 'after') {
      if (!after[group]) {
        after[group] = 1
      }
      position = after[group]++
    } else if (positionString === 'before') {
      if (!before[group]) {
        before[group] = []
      }
      before[group].push(index)
    }

    return { ...pathGroup, position }
  })

  let maxPosition = 1

  for (const group of Object.values(before)) {
    const groupLength = group.length
    for (const [index, groupIndex] of group.entries()) {
      transformed[groupIndex].position = -(groupLength - index)
    }
    maxPosition = Math.max(maxPosition, groupLength)
  }

  for (const groupNextPosition of Object.values(after)) {
    maxPosition = Math.max(maxPosition, groupNextPosition - 1)
  }

  return {
    pathGroups: transformed,
    maxPosition:
      maxPosition > 10 ? Math.pow(10, Math.ceil(Math.log10(maxPosition))) : 10,
  }
}

function fixNewLineAfterImport(
  context: RuleContext,
  previousImport: ImportEntry,
) {
  const prevRoot = findRootNode(previousImport.node)
  const tokensToEndOfLine = takeTokensAfterWhile(
    context.sourceCode,
    prevRoot,
    commentOnSameLineAs(prevRoot),
  )

  let endOfLine = prevRoot.range[1]
  if (tokensToEndOfLine.length > 0) {
    endOfLine = tokensToEndOfLine[tokensToEndOfLine.length - 1].range[1]
  }
  return (fixer: TSESLint.RuleFixer) =>
    fixer.insertTextAfterRange([prevRoot.range[0], endOfLine], '\n')
}

function removeNewLineAfterImport(
  context: RuleContext,
  currentImport: ImportEntry,
  previousImport: ImportEntry,
) {
  const { sourceCode } = context
  const prevRoot = findRootNode(previousImport.node)
  const currRoot = findRootNode(currentImport.node)
  const rangeToRemove = [
    findEndOfLineWithComments(sourceCode, prevRoot),
    findStartOfLineWithComments(sourceCode, currRoot),
  ] as const
  if (/^\s*$/.test(sourceCode.text.slice(rangeToRemove[0], rangeToRemove[1]))) {
    return (fixer: TSESLint.RuleFixer) => fixer.removeRange(rangeToRemove)
  }
  return
}

function makeNewlinesBetweenReport(
  context: RuleContext<MessageId>,
  imported: ImportEntryWithRank[],
  newlinesBetweenImports_: NewLinesOptions,
  newlinesBetweenTypeOnlyImports_: NewLinesOptions,
  distinctGroup: boolean,
  isSortingTypesGroup?: boolean,
  isConsolidatingSpaceBetweenImports?: boolean,
  disableUnassignedImportFixes?: boolean,
) {
  const getNumberOfEmptyLinesBetween = (
    currentImport: ImportEntry,
    previousImport: ImportEntry,
  ) => {
    return context.sourceCode.lines
      .slice(
        previousImport.node.loc.end.line,
        currentImport.node.loc.start.line - 1,
      )
      .filter(line => line.trim().length === 0).length
  }
  let statementIndexes: Map<TSESTree.Node, number> | undefined
  // e.g. `vi.mock('./foo')`: the empty lines around it don't separate imports
  const hasOtherCodeBetween = (
    currentImport: ImportEntry,
    previousImport: ImportEntry,
  ) => {
    const { body } = context.sourceCode.ast
    statementIndexes ??= new Map(body.map((node, index) => [node, index]))
    const start = statementIndexes.get(findRootNode(previousImport.node))
    const end = statementIndexes.get(findRootNode(currentImport.node))
    if (start == null || end == null) {
      return false
    }
    return body
      .slice(start + 1, end)
      .some(
        node =>
          node.type !== 'ImportDeclaration' &&
          !(
            node.type === 'ExpressionStatement' &&
            node.expression.type === 'CallExpression' &&
            isStaticRequire(node.expression)
          ),
      )
  }
  const getIsStartOfDistinctGroup = (
    currentImport: ImportEntryWithRank,
    previousImport: ImportEntryWithRank,
  ) =>
    currentImport.rank !== previousImport.rank &&
    currentImport.rank - 1 >= previousImport.rank
  let previousImport = imported[0]

  for (const currentImport of imported.slice(1)) {
    // The fixes work on whole statements: between the requires of
    // `var a = require('a'), b = require('./b')` they can't change anything
    const isSameStatement =
      findRootNode(previousImport.node) === findRootNode(currentImport.node)
    const shouldDisableFix =
      isSameStatement ||
      (disableUnassignedImportFixes &&
        (isUnassignedImport(previousImport) ||
          isUnassignedImport(currentImport)))
    const emptyLinesBetween = getNumberOfEmptyLinesBetween(
      currentImport,
      previousImport,
    )

    if (
      emptyLinesBetween > 0 &&
      hasOtherCodeBetween(currentImport, previousImport)
    ) {
      previousImport = currentImport
      continue
    }

    const isStartOfDistinctGroup = getIsStartOfDistinctGroup(
      currentImport,
      previousImport,
    )

    const isTypeOnlyImport = currentImport.node.importKind === 'type'
    const isPreviousImportTypeOnlyImport =
      previousImport.node.importKind === 'type'

    const isNormalImportNextToTypeOnlyImportAndRelevant =
      isTypeOnlyImport !== isPreviousImportTypeOnlyImport && isSortingTypesGroup

    const isTypeOnlyImportAndRelevant = isTypeOnlyImport && isSortingTypesGroup

    // In the special case where newlinesBetweenImports and consolidateIslands
    // want the opposite thing, consolidateIslands wins
    const newlinesBetweenImports =
      isSortingTypesGroup &&
      isConsolidatingSpaceBetweenImports &&
      (previousImport.isMultiline || currentImport.isMultiline) &&
      newlinesBetweenImports_ === 'never'
        ? 'always-and-inside-groups'
        : newlinesBetweenImports_

    // In the special case where newlinesBetweenTypeOnlyImports and
    // consolidateIslands want the opposite thing, consolidateIslands wins
    const newlinesBetweenTypeOnlyImports =
      isSortingTypesGroup &&
      isConsolidatingSpaceBetweenImports &&
      (isNormalImportNextToTypeOnlyImportAndRelevant ||
        previousImport.isMultiline ||
        currentImport.isMultiline) &&
      newlinesBetweenTypeOnlyImports_ === 'never'
        ? 'always-and-inside-groups'
        : newlinesBetweenTypeOnlyImports_

    // At a boundary (one side type-only, the other normal) the governing setting
    // is newlines-between-types regardless of which side the type import is on.
    const isNotIgnored = isNormalImportNextToTypeOnlyImportAndRelevant
      ? newlinesBetweenTypeOnlyImports !== 'ignore'
      : (isTypeOnlyImportAndRelevant &&
          newlinesBetweenTypeOnlyImports !== 'ignore') ||
        (!isTypeOnlyImportAndRelevant && newlinesBetweenImports !== 'ignore')

    if (isNotIgnored) {
      const shouldAssertNewlineBetweenGroups =
        ((isTypeOnlyImportAndRelevant ||
          isNormalImportNextToTypeOnlyImportAndRelevant) &&
          (newlinesBetweenTypeOnlyImports === 'always' ||
            newlinesBetweenTypeOnlyImports === 'always-and-inside-groups')) ||
        (!isTypeOnlyImportAndRelevant &&
          !isNormalImportNextToTypeOnlyImportAndRelevant &&
          (newlinesBetweenImports === 'always' ||
            newlinesBetweenImports === 'always-and-inside-groups')) ||
        // At the type-group boundary the regular newlines-between rule also applies,
        // so a `newlines-between: always` requirement is never silenced by
        // `newlines-between-types: never` (#542).
        // When newlines-between-types is 'ignore', the boundary is fully ignored
        // and no newline is required or forbidden by this clause.
        (isNormalImportNextToTypeOnlyImportAndRelevant &&
          newlinesBetweenTypeOnlyImports !== 'ignore' &&
          (newlinesBetweenImports === 'always' ||
            newlinesBetweenImports === 'always-and-inside-groups'))

      const shouldAssertNoNewlineWithinGroup =
        ((isTypeOnlyImportAndRelevant ||
          isNormalImportNextToTypeOnlyImportAndRelevant) &&
          newlinesBetweenTypeOnlyImports !== 'always-and-inside-groups') ||
        (!isTypeOnlyImportAndRelevant &&
          !isNormalImportNextToTypeOnlyImportAndRelevant &&
          newlinesBetweenImports !== 'always-and-inside-groups')

      const shouldAssertNoNewlineBetweenGroup =
        !isSortingTypesGroup ||
        !isNormalImportNextToTypeOnlyImportAndRelevant ||
        (newlinesBetweenTypeOnlyImports === 'never' &&
          newlinesBetweenImports !== 'always' &&
          newlinesBetweenImports !== 'always-and-inside-groups')

      const isTheNewlineBetweenImportsInTheSameGroup =
        (distinctGroup && currentImport.rank === previousImport.rank) ||
        (!distinctGroup && !isStartOfDistinctGroup)

      // Let's try to cut down on linting errors sent to the user
      let alreadyReported = false

      if (shouldAssertNewlineBetweenGroups) {
        if (
          currentImport.rank !== previousImport.rank &&
          emptyLinesBetween === 0
        ) {
          if (distinctGroup || isStartOfDistinctGroup) {
            alreadyReported = true
            context.report({
              node: previousImport.node,
              messageId: 'oneLineBetweenGroups',
              fix: shouldDisableFix
                ? null
                : fixNewLineAfterImport(context, previousImport),
            })
          }
        } else if (
          emptyLinesBetween > 0 &&
          shouldAssertNoNewlineWithinGroup &&
          isTheNewlineBetweenImportsInTheSameGroup
        ) {
          alreadyReported = true
          context.report({
            node: previousImport.node,
            messageId: 'noLineWithinGroup',
            fix: shouldDisableFix
              ? null
              : removeNewLineAfterImport(
                  context,
                  currentImport,
                  previousImport,
                ),
          })
        }
      } else if (emptyLinesBetween > 0 && shouldAssertNoNewlineBetweenGroup) {
        alreadyReported = true
        context.report({
          node: previousImport.node,
          messageId: 'noLineBetweenGroups',
          fix: shouldDisableFix
            ? null
            : removeNewLineAfterImport(context, currentImport, previousImport),
        })
      }

      if (!alreadyReported && isConsolidatingSpaceBetweenImports) {
        if (emptyLinesBetween === 0 && currentImport.isMultiline) {
          context.report({
            node: previousImport.node,
            messageId: 'oneLineBetweenTheMultiLineImport',
            fix: shouldDisableFix
              ? null
              : fixNewLineAfterImport(context, previousImport),
          })
        } else if (emptyLinesBetween === 0 && previousImport.isMultiline) {
          context.report({
            node: previousImport.node,
            messageId: 'oneLineBetweenThisMultiLineImport',
            fix: shouldDisableFix
              ? null
              : fixNewLineAfterImport(context, previousImport),
          })
        } else if (
          emptyLinesBetween > 0 &&
          !previousImport.isMultiline &&
          !currentImport.isMultiline &&
          isTheNewlineBetweenImportsInTheSameGroup
        ) {
          context.report({
            node: previousImport.node,
            messageId: 'noLineBetweenSingleLineImport',
            fix: shouldDisableFix
              ? null
              : removeNewLineAfterImport(
                  context,
                  currentImport,
                  previousImport,
                ),
          })
        }
      }
    }

    previousImport = currentImport
  }
}

function getAlphabetizeConfig(options: Options): AlphabetizeOptions {
  const alphabetize = options.alphabetize || {}
  const order = alphabetize.order || 'ignore'
  const orderImportKind = alphabetize.orderImportKind || 'ignore'
  const caseInsensitive = alphabetize.caseInsensitive || false
  return { order, orderImportKind, caseInsensitive }
}

// TODO, semver-major: Change the default of "distinctGroup" from true to false
const defaultDistinctGroup = true

export interface Options {
  'newlines-between'?: NewLinesOptions
  'newlines-between-types'?: NewLinesOptions
  named?: boolean | NamedOptions
  alphabetize?: Partial<AlphabetizeOptions>
  consolidateIslands?: 'inside-groups' | 'never'
  distinctGroup?: boolean
  forceFix?: boolean
  groups?: ReadonlyArray<Arrayable<ImportType>>
  pathGroupsExcludedImportTypes?: ImportType[]
  pathGroups?: PathGroup[]
  sortTypesGroup?: boolean
  warnOnUnassignedImports?: boolean | 'top'
}

type MessageId =
  | 'error'
  | 'noLineWithinGroup'
  | 'noLineBetweenGroups'
  | 'oneLineBetweenGroups'
  | 'order'
  | 'oneLineBetweenTheMultiLineImport'
  | 'oneLineBetweenThisMultiLineImport'
  | 'noLineBetweenSingleLineImport'

export default createRule<[Options?], MessageId>({
  name: 'order',
  meta: {
    type: 'suggestion',
    docs: {
      category: 'Style guide',
      description: 'Enforce a convention in module import order.',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          groups: {
            type: 'array',
          },
          pathGroupsExcludedImportTypes: {
            type: 'array',
          },
          distinctGroup: {
            type: 'boolean',
            default: defaultDistinctGroup,
          },
          pathGroups: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                pattern: {
                  type: 'string',
                },
                patternOptions: {
                  type: 'object',
                },
                group: {
                  type: 'string',
                  enum: types,
                },
                position: {
                  type: 'string',
                  enum: ['after', 'before'],
                },
              },
              additionalProperties: false,
              required: ['pattern', 'group'],
            },
          },
          'newlines-between': {
            type: 'string',
            enum: ['ignore', 'always', 'always-and-inside-groups', 'never'],
          },
          'newlines-between-types': {
            type: 'string',
            enum: ['ignore', 'always', 'always-and-inside-groups', 'never'],
          },
          consolidateIslands: {
            type: 'string',
            enum: ['inside-groups', 'never'],
          },
          sortTypesGroup: {
            type: 'boolean',
            default: false,
          },
          forceFix: {
            type: 'boolean',
            default: false,
          },
          named: {
            default: false,
            oneOf: [
              {
                type: 'boolean',
              },
              {
                type: 'object',
                properties: {
                  enabled: { type: 'boolean' },
                  import: { type: 'boolean' },
                  export: { type: 'boolean' },
                  require: { type: 'boolean' },
                  cjsExports: { type: 'boolean' },
                  types: {
                    type: 'string',
                    enum: ['mixed', 'types-first', 'types-last'],
                  },
                },
                additionalProperties: false,
              },
            ],
          },
          alphabetize: {
            type: 'object',
            properties: {
              caseInsensitive: {
                type: 'boolean',
                default: false,
              },
              order: {
                type: 'string',
                enum: ['ignore', 'asc', 'desc'],
                default: 'ignore',
              },
              orderImportKind: {
                type: 'string',
                enum: ['ignore', 'asc', 'desc'],
                default: 'ignore',
              },
            },
            additionalProperties: false,
          },
          warnOnUnassignedImports: {
            oneOf: [{ type: 'boolean' }, { type: 'string', enum: ['top'] }],
            default: false,
          },
        },
        additionalProperties: false,
        dependencies: {
          'newlines-between-types': {
            type: 'object',
            properties: {
              sortTypesGroup: {
                type: 'boolean',
                enum: [true],
              },
            },
            required: ['sortTypesGroup'],
          },
          consolidateIslands: {
            anyOf: [
              {
                type: 'object',
                properties: {
                  'newlines-between': {
                    type: 'string',
                    enum: ['always-and-inside-groups'],
                  },
                },
                required: ['newlines-between'],
              },
              {
                type: 'object',
                properties: {
                  'newlines-between-types': {
                    type: 'string',
                    enum: ['always-and-inside-groups'],
                  },
                },
                required: ['newlines-between-types'],
              },
            ],
          },
        },
      },
    ],
    messages: {
      error: '{{error}}',
      noLineWithinGroup: 'There should be no empty line within import group',
      noLineBetweenGroups:
        'There should be no empty line between import groups',
      oneLineBetweenGroups:
        'There should be at least one empty line between import groups',
      order: '{{secondImport}} should occur {{order}} {{firstImport}}',
      oneLineBetweenTheMultiLineImport:
        'There should be at least one empty line between this import and the multi-line import that follows it',
      oneLineBetweenThisMultiLineImport:
        'There should be at least one empty line between this multi-line import and the import that follows it',
      noLineBetweenSingleLineImport:
        'There should be no empty lines between this single-line import and the single-line import that follows it',
    },
  },
  defaultOptions: [],
  create(context) {
    const options = context.options[0] || {}
    const newlinesBetweenImports = options['newlines-between'] || 'ignore'
    const newlinesBetweenTypeOnlyImports =
      options['newlines-between-types'] || newlinesBetweenImports
    const pathGroupsExcludedImportTypes = new Set(
      options.pathGroupsExcludedImportTypes ||
        (['builtin', 'external', 'object'] as const),
    )
    const sortTypesGroup = options.sortTypesGroup
    const consolidateIslands = options.consolidateIslands || 'never'

    const named: NamedOptions = {
      types: 'mixed',
      ...(typeof options.named === 'object'
        ? {
            ...options.named,
            import:
              'import' in options.named
                ? options.named.import
                : options.named.enabled,
            export:
              'export' in options.named
                ? options.named.export
                : options.named.enabled,
            require:
              'require' in options.named
                ? options.named.require
                : options.named.enabled,
            cjsExports:
              'cjsExports' in options.named
                ? options.named.cjsExports
                : options.named.enabled,
          }
        : {
            import: options.named,
            export: options.named,
            require: options.named,
            cjsExports: options.named,
          }),
    }

    const namedGroups =
      named.types === 'mixed'
        ? []
        : [named.types === 'types-last' ? 'value' : 'type']
    const alphabetize = getAlphabetizeConfig(options)
    const distinctGroup =
      options.distinctGroup == null
        ? defaultDistinctGroup
        : !!options.distinctGroup

    let ranks: Ranks

    try {
      const { pathGroups, maxPosition } = convertPathGroupsForRanks(
        options.pathGroups || [],
      )
      const { groups, omittedTypes } = convertGroupsToRanks(
        options.groups || defaultGroups,
      )
      ranks = {
        groups,
        omittedTypes,
        pathGroups,
        maxPosition,
      }
    } catch (error) {
      // Malformed configuration
      return {
        Program(node) {
          context.report({
            node,
            messageId: 'error',
            data: {
              error: (error as Error).message,
            },
          })
        },
      }
    }

    const importMap = new Map<TSESTree.Node, ImportEntryWithRank[]>()
    const exportMap = new Map<TSESTree.Node, ImportEntryWithRank[]>()

    const isTypeGroupInGroups = !ranks.omittedTypes.includes('type')
    const isSortingTypesGroup = isTypeGroupInGroups && sortTypesGroup

    function getBlockImports(node: TSESTree.Node) {
      let blockImports = importMap.get(node)
      if (!blockImports) {
        importMap.set(node, (blockImports = []))
      }
      return blockImports
    }

    function getBlockExports(node: TSESTree.Node) {
      let blockExports = exportMap.get(node)
      if (!blockExports) {
        exportMap.set(node, (blockExports = []))
      }
      return blockExports
    }

    function makeNamedOrderReport(
      context: RuleContext,
      namedImports: ImportEntry[],
    ) {
      if (namedImports.length > 1) {
        const imports = namedImports.map(namedImport => {
          const kind = namedImport.kind || 'value'
          const rank = namedGroups.indexOf(kind)
          return {
            displayName: namedImport.value,
            rank: rank === -1 ? namedGroups.length : rank,
            ...namedImport,
            value: `${namedImport.value}:${namedImport.alias || ''}`,
          }
        })

        if (alphabetize.order !== 'ignore') {
          mutateRanksToAlphabetize(imports, alphabetize)
        }

        makeOutOfOrderReport(context, imports, categories.named)
      }
    }

    return {
      ImportDeclaration(node) {
        // Ignoring unassigned imports unless warnOnUnassignedImports is set
        if (node.specifiers.length > 0 || options.warnOnUnassignedImports) {
          const name = node.source.value
          registerNode(
            context,
            {
              node,
              value: name,
              displayName: name,
              type: 'import',
            },
            ranks,
            getBlockImports(node.parent),
            pathGroupsExcludedImportTypes,
            isSortingTypesGroup,
            node.specifiers.length === 0 &&
              options.warnOnUnassignedImports === 'top'
              ? unassignedImportsTopRank
              : undefined,
          )

          if (named.import) {
            makeNamedOrderReport(
              context,
              node.specifiers
                .filter(specifier => specifier.type === 'ImportSpecifier')
                .map(specifier => ({
                  node: specifier,
                  value: getValue(specifier.imported),
                  type: 'import',
                  kind: specifier.importKind,
                  ...(specifier.local.range[0] !==
                    specifier.imported.range[0] && {
                    alias: specifier.local.name,
                  }),
                })),
            )
          }
        }
      },
      TSImportEqualsDeclaration(node) {
        // @ts-expect-error - legacy parser type
        // skip "export import"s
        if (node.isExport) {
          return
        }

        let displayName: string
        let value: string
        let type: ImportEntryType

        if (node.moduleReference.type === 'TSExternalModuleReference') {
          value = node.moduleReference.expression.value
          displayName = value
          type = 'import'
        } else {
          value = ''
          displayName = context.sourceCode.getText(node.moduleReference)
          type = 'import:object'
        }

        registerNode(
          context,
          {
            node,
            value,
            displayName,
            type,
          },
          ranks,
          getBlockImports(node.parent),
          pathGroupsExcludedImportTypes,
          isSortingTypesGroup,
        )
      },
      CallExpression(node) {
        if (!isStaticRequire(node)) {
          return
        }
        const block = getRequireBlock(node)
        const firstArg = node.arguments[0]
        if (!block || !('value' in firstArg)) {
          return
        }
        const { value } = firstArg
        registerNode(
          context,
          {
            node,
            value,
            displayName: value,
            type: 'require',
          },
          ranks,
          getBlockImports(block),
          pathGroupsExcludedImportTypes,
          isSortingTypesGroup,
        )
      },
      ...(named.require && {
        VariableDeclarator(node) {
          if (
            node.id.type === 'ObjectPattern' &&
            isRequireExpression(node.init)
          ) {
            const { properties } = node.id
            for (const p of properties) {
              if (
                !('key' in p) ||
                p.key.type !== 'Identifier' ||
                p.value.type !== 'Identifier'
              ) {
                return
              }
            }
            makeNamedOrderReport(
              context,
              node.id.properties.map(prop_ => {
                const prop = prop_ as TSESTree.Property
                const key = prop.key as TSESTree.Identifier
                const value = prop.value as TSESTree.Identifier
                return {
                  node: prop,
                  value: key.name,
                  type: 'require',
                  ...(key.range[0] !== value.range[0] && {
                    alias: value.name,
                  }),
                }
              }),
            )
          }
        },
      }),
      ...(named.export && {
        ExportNamedDeclaration(node) {
          makeNamedOrderReport(
            context,
            node.specifiers.map(specifier => ({
              node: specifier,
              value: getValue(specifier.local),
              type: 'export',
              kind: specifier.exportKind,
              ...(specifier.local.range[0] !== specifier.exported.range[0] && {
                alias: getValue(specifier.exported),
              }),
            })),
          )
        },
      }),
      ...(named.cjsExports && {
        AssignmentExpression(node) {
          if (node.parent.type === 'ExpressionStatement') {
            if (isCJSExports(context, node.left)) {
              if (node.right.type === 'ObjectExpression') {
                const { properties } = node.right
                for (const p of properties) {
                  if (
                    !('key' in p) ||
                    p.key.type !== 'Identifier' ||
                    p.value.type !== 'Identifier'
                  ) {
                    return
                  }
                }

                makeNamedOrderReport(
                  context,
                  properties.map(prop_ => {
                    const prop = prop_ as TSESTree.Property
                    const key = prop.key as TSESTree.Identifier
                    const value = prop.value as TSESTree.Identifier
                    return {
                      node: prop,
                      value: key.name,
                      type: 'export',
                      ...(key.range[0] !== value.range[0] && {
                        alias: value.name,
                      }),
                    }
                  }),
                )
              }
            } else {
              const nameParts = getNamedCJSExports(context, node.left)
              if (nameParts && nameParts.length > 0) {
                const name = nameParts.join('.')
                getBlockExports(node.parent.parent).push({
                  node,
                  value: name,
                  displayName: name,
                  type: 'export',
                  rank: 0,
                })
              }
            }
          }
        },
      }),
      'Program:exit'() {
        for (const imported of importMap.values()) {
          if (
            newlinesBetweenImports !== 'ignore' ||
            newlinesBetweenTypeOnlyImports !== 'ignore'
          ) {
            makeNewlinesBetweenReport(
              context,
              imported,
              newlinesBetweenImports,
              newlinesBetweenTypeOnlyImports,
              distinctGroup,
              isSortingTypesGroup,
              consolidateIslands === 'inside-groups' &&
                (newlinesBetweenImports === 'always-and-inside-groups' ||
                  newlinesBetweenTypeOnlyImports ===
                    'always-and-inside-groups'),
              options.warnOnUnassignedImports === 'top',
            )
          }

          if (alphabetize.order !== 'ignore') {
            mutateRanksToAlphabetize(
              options.warnOnUnassignedImports === 'top'
                ? imported.filter(node => !isUnassignedImport(node))
                : imported,
              alphabetize,
            )
          }

          makeOutOfOrderReport(
            context,
            imported,
            categories.import,
            options.forceFix,
          )
        }

        for (const exported of exportMap.values()) {
          if (alphabetize.order !== 'ignore') {
            mutateRanksToAlphabetize(exported, alphabetize)
            makeOutOfOrderReport(context, exported, categories.exports)
          }
        }

        importMap.clear()
        exportMap.clear()
      },
    }
  },
})
