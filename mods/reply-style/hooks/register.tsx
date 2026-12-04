import type { Register } from 'claude-code'

import { FEATURES, parse, USAGE } from './command'
import type { Feature } from './command'
import { holdsTable, mayHold, segment, unwrap, worthDrawing } from './segment'
import type { Item, Segment } from './segment'
import { toUnicode } from './diagram'
import { boxedRows, layout, wrap } from './table'
import type { Line } from './table'

// glow-style.json: inline code 203 on 236, list items `• `, indented 2;
// h1 with a space each side, h2 `█ ` over a 75-column rule, h3 `▌ `, h4
// `│ ` and not bold.
const CODE_FG = '#ff5f5f'
const CODE_BG = '#303030'
// Heading colours per level; an empty entry keeps the terminal's default.
// glow's: blue 39 for every level, `{ color: '#00afff' }`, and h1 232 on
// 39, `{ color: '#080808', backgroundColor: '#00afff' }`. An h2's rule
// is drawn dim, like a table's rules, whatever the h2 `color`.
type HeadColor = { color?: string; backgroundColor?: string }
const HEAD_COLOR: Record<number, HeadColor> = { 1: {}, 2: {}, 3: {}, 4: {}, 5: {}, 6: {} }
const ITEM = '• '
const BULLET = 2
const H2_RULE = 75
// Prose wraps at this many columns from the text column, as the engine's own
// replies do; code and tables keep the full width.
const PROSE = 75
const PREFIX: Record<number, string> = { 1: ' ', 2: '█ ', 3: '▌ ', 4: '│ ' }

export const register: Register = on => {
  // Switches and measurements for this load; a reload starts them over.
  const isOn: Record<Feature, boolean> = {
    tables: true,
    bullets: true,
    headings: true,
    rules: true,
    width: true,
    diagrams: true,
  }
  let calls = 0
  let drawn = 0
  let tables = 0
  let rowsMine = 0
  let rowsBoxed = 0
  let lists = 0
  let headings = 0
  let rules = 0
  let diagrams = 0
  let totalMs = 0
  let maxMs = 0

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'reply-style',
      description: `Reply style: show stats, turn features on or off ([${FEATURES.join('|')}] on|off), or reset`,
    })

    return next(e)
  })

  on('command.run', { command: 'reply-style' }, async (_$, e) => {
    const cmd = parse(e.args)
    if (cmd.kind === 'usage') return { text: USAGE }
    if (cmd.kind === 'reset') {
      calls = drawn = tables = rowsMine = rowsBoxed = lists = headings = rules = diagrams = totalMs = maxMs = 0

      return { text: 'Reply style: stats reset.' }
    }
    if (cmd.kind === 'set') {
      for (const f of cmd.features) isOn[f] = cmd.on
      const which = cmd.features.length === 1 ? cmd.features[0] : 'all features'

      return { text: `Reply style: ${which} ${cmd.on ? 'on' : 'off'}. New and redrawn replies use it.` }
    }
    const avg = drawn ? (totalMs / drawn).toFixed(2) : '0'
    const saved = rowsBoxed - rowsMine

    return {
      text: [
        `Reply style: ${FEATURES.map(f => `${f} ${isOn[f] ? 'on' : 'off'}`).join(', ')}`,
        `- Message renders seen: ${calls}; drawn by the mod: ${drawn}`,
        `- Drawn: ${tables} tables, ${lists} bullet lists, ${headings} headings, ${rules} rules, ${diagrams} diagrams (counted per render, so streaming counts repeats)`,
        `- Table rows: ${rowsMine} compact vs about ${rowsBoxed} boxed, ${saved} saved`,
        `- Hook time per drawn render: avg ${avg} ms, max ${maxMs} ms`,
      ].join('\n'),
    }
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    calls++
    const text = e.props.text
    if (e.surface !== 'terminal' || !mayHold(text, isOn)) return next(e)

    const started = Date.now()
    const parts = segment(text, isOn)
    if (!worthDrawing(parts, isOn)) return next(e)

    const { Box, Text, Markdown } = $.ui.resolve(e)

    const line = (l: Line, i: number) => (
      <Text key={`l${i}`}>
        {l.map(s =>
          s.style === 'code' ? (
            <Text color={CODE_FG} backgroundColor={CODE_BG}>{s.text}</Text>
          ) : s.style === 'bold' ? (
            <Text bold>{s.text}</Text>
          ) : s.style === 'rule' ? (
            <Text dimColor>{s.text}</Text>
          ) : (
            s.text
          ),
        )}
      </Text>
    )

    // A blank line between two parts where the reply has one, always above
    // a heading (unless right under a rule, as References is), and always
    // around a table, as before bullets were drawn.
    const gapAbove = (all: Segment[], i: number) => {
      const p = all[i]
      const prev = all[i - 1]
      if (!p || !prev) return 0
      if (p.kind === 'heading' && prev.kind === 'rule') return p.blankBefore ? 1 : 0

      return p.blankBefore || p.kind === 'heading' || p.kind === 'table' || prev.kind === 'table' ? 1 : 0
    }

    // A heading's lines, with inline code kept red on grey. The text is
    // wrapped here, not by the engine, so every line gets the prefix and
    // starts under the first word, not under the prefix.
    const headingLines = (level: number, text: string, prose: number) => {
      const h1 = level === 1
      const prefix = PREFIX[level] ?? ''
      const lines = wrap(text, Math.max(1, prose - prefix.length - (h1 ? 1 : 0)))

      return lines.map((line, l) => (
        <Text key={`l${l}`} {...HEAD_COLOR[level]} bold={level !== 4}>
          {prefix}
          {line.map((s, i) =>
            s.style === 'code' ? (
              <Text key={`s${i}`} color={CODE_FG} backgroundColor={CODE_BG}>{s.text}</Text>
            ) : (
              s.text
            ),
          )}
          {h1 ? ' ' : ''}
        </Text>
      ))
    }

    const item = (it: Item, i: number, columns: number, prose: number) => (
      <Box key={`i${i}`} flexDirection="row" marginTop={i > 0 && it.blankBefore ? 1 : 0}>
        <Box width={ITEM.length} flexShrink={0}>
          <Text>{ITEM}</Text>
        </Box>
        <Box flexDirection="column" flexGrow={1}>
          {draw(segment(it.body, isOn), columns - ITEM.length, prose - ITEM.length)}
        </Box>
      </Box>
    )

    // Draws parts at `columns` wide, with prose at `prose` wide; an item's
    // body is drawn the same way, so nested lists, and tables or code in an
    // item, work at any depth.
    const draw = (all: Segment[], columns: number, prose: number) =>
      all.map((p, i) => {
        const key = `p${i}`
        const top = gapAbove(all, i)
        if (p.kind === 'markdown') {
          // With the cap on, soft line breaks are joined, so prose wrapped
          // by hand wraps once, at the cap, with no word left alone. A part
          // holding a table the engine draws gets the full width, as code
          // does: the engine sizes its table to the terminal, not the box.
          return (
            <Box key={key} marginTop={top} width={holdsTable(p.text) ? columns : prose}>
              <Markdown text={isOn.width ? unwrap(p.text) : p.text} />
            </Box>
          )
        }
        if (p.kind === 'code') {
          return (
            <Box key={key} marginTop={top}>
              <Markdown text={p.text} />
            </Box>
          )
        }
        if (p.kind === 'diagram') {
          diagrams++

          // Drawn as a plain code block, so it looks like any other.
          return (
            <Box key={key} marginTop={top}>
              <Markdown text={`\`\`\`text\n${toUnicode(p.body)}\n\`\`\``} />
            </Box>
          )
        }
        if (p.kind === 'heading') {
          headings++

          return (
            <Box key={key} flexDirection="column" marginTop={top}>
              <Box width={prose} flexDirection="column">{headingLines(p.level, p.text, prose)}</Box>
              {p.level === 2 ? <Text dimColor>{'─'.repeat(Math.min(H2_RULE, columns))}</Text> : null}
            </Box>
          )
        }
        if (p.kind === 'rule') {
          rules++

          return (
            <Box key={key} marginTop={top}>
              <Text dimColor>{p.text}</Text>
            </Box>
          )
        }
        if (p.kind === 'list') {
          lists++

          return (
            <Box key={key} flexDirection="column" marginTop={top}>
              {p.items.map((it, j) => item(it, j, columns, prose))}
            </Box>
          )
        }
        const lines = layout(p.table, columns)
        tables++
        rowsMine += lines.length
        rowsBoxed += boxedRows(p.table, columns)

        return (
          <Box key={key} flexDirection="column" marginTop={top}>
            {lines.map(line)}
          </Box>
        )
      })

    const columns = (e.viewport?.columns ?? 80) - BULLET - 1
    const body = draw(parts, columns, isOn.width ? Math.min(PROSE, columns) : columns)

    const ms = Date.now() - started
    drawn++
    totalMs += ms
    maxMs = Math.max(maxMs, ms)

    // The engine's reply keeps a blank line above every block, under a tool
    // row or the prompt; a rewrite replaces it, so the mod draws its own.
    return (
      <Box key="reply" flexDirection="row" marginTop={1}>
        <Box width={BULLET} flexShrink={0}>
          <Text>{e.props.isFirstOfReply ? '● ' : '  '}</Text>
        </Box>
        <Box flexDirection="column" flexGrow={1}>
          {body}
        </Box>
      </Box>
    )
  })
}
