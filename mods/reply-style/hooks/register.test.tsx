import { expect, test } from 'claude-code/testing'

const TEXT = [
  'Intro line.',
  '',
  '| Option | Cost |',
  '| --- | --- |',
  '| **A** | uses `dev` |',
  '| B | none |',
  '',
  'Outro.',
].join('\n')

const MSG = (text: string) =>
  ({
    plugin: 'reply-style',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text, isFirstOfReply: true },
    viewport: { columns: 80, rows: 40 },
  }) as const

test('a reply with a table is drawn by the mod, with a header rule', async $ => {
  const ui = await $.ui.mount(MSG(TEXT))

  expect(await ui.find({ type: 'Markdown' })).toBeDefined()
  expect((await ui.findAll({ type: 'Markdown' })).length).toBe(2)
  expect(await ui.find({ text: /─┼─/ })).toBeDefined()
  expect(await ui.find({ text: /\bdev\b/ })).toBeDefined()
  await ui.unmount()
})

test('a table with one-dash delimiters is drawn by the mod, not boxed', async $ => {
  const text = [
    '## Side by side',
    '',
    '| | `/resume` | Left arrow |',
    '| :- | :- | :- |',
    '| **Lists** | Sessions in this folder; `Ctrl+A` shows all projects | Background sessions from all projects |',
  ].join('\n')
  const ui = await $.ui.mount(MSG(text))

  expect(await ui.find({ text: /─┼─/ })).toBeDefined()
  expect(await ui.find({ text: /[┌┐└┘]/ })).toBeUndefined()
  expect(await ui.find({ type: 'Markdown' })).toBeUndefined()
  await ui.unmount()
})

test('prose wrapped by hand is joined before the engine wraps it', async $ => {
  const text = '## Steps\n\n1. **Wait.** If you type a command while\n   Claude is responding, it waits.'
  const ui = await $.ui.mount(MSG(text))

  const md = await ui.find({ type: 'Markdown' })
  expect(md?.props.text).toBe('1. **Wait.** If you type a command while Claude is responding, it waits.')
  await ui.unmount()
})

test('bullet text wrapped by hand is joined too', async $ => {
  const ui = await $.ui.mount(MSG('- **Shared.** Two sessions will\n  overwrite each other.'))

  const md = await ui.find({ type: 'Markdown' })
  expect(md?.props.text).toBe('**Shared.** Two sessions will overwrite each other.')
  await ui.unmount()
})

test('a reply without a table or a bullet is left to the engine', async $ => {
  const ui = await $.ui.mount(MSG('No table | here, just a pipe.\n\n1. An ordered item'))

  expect(await ui.find({ text: /─┼─/ })).toBeUndefined()
  expect(await ui.find({ text: /•/ })).toBeUndefined()
  await ui.unmount()
})

test('headings are drawn in the glow style, an h2 over a 75-column rule', async $ => {
  const ui = await $.ui.mount(MSG('## Top\n\nText.\n\n### Sub\n\n#### Third'))

  expect(await ui.find({ type: 'Text', text: '█ Top' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '─'.repeat(75) })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '▌ Sub' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '│ Third' })).toBeDefined()
  expect(await ui.find({ text: /#/ })).toBeUndefined()
  await ui.unmount()
})

test('a long heading wraps under its text, with the prefix on every line', async $ => {
  const long = "That line is a section banner, and right now it's the one line that doesn't redraw"
  const ui = await $.ui.mount(MSG(`# ${long}\n\n## ${long}\n\n### ${long}`))

  // 73 columns after the 2-column prefix; 74 inside an h1's padding.
  const first = "That line is a section banner, and right now it's the one line that"
  expect(await ui.find({ type: 'Text', text: `█ ${first}` })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: "█ doesn't redraw" })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: `▌ ${first}` })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: "▌ doesn't redraw" })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: " doesn't redraw " })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '─'.repeat(75) })).toBeDefined()
  await ui.unmount()
})

test('headings and the h2 rule keep the default colour, h1 included', async $ => {
  const ui = await $.ui.mount(MSG('# One\n\n## Two\n\nText.'))

  const h1 = await ui.find({ type: 'Text', text: ' One ' })
  expect(h1).toBeDefined()
  expect(h1?.props.color).toBeUndefined()
  expect(h1?.props.backgroundColor).toBeUndefined()
  const h2 = await ui.find({ type: 'Text', text: '█ Two' })
  expect(h2?.props.color).toBeUndefined()
  expect(h2?.props.bold).toBe(true)
  const rule = await ui.find({ type: 'Text', text: '─'.repeat(75) })
  expect(rule?.props.color).toBeUndefined()
  await ui.unmount()
})

test('a heading right under a rule has no blank line between them', async $ => {
  const ui = await $.ui.mount(MSG('Text.\n\n---\n### References\n\n---\n\n### Spaced'))

  // Parts: p0 text, p1 rule, p2 References, p3 rule, p4 Spaced.
  expect(await ui.find({ type: 'Text', text: '▌ References' })).toBeDefined()
  expect((await ui.find({ type: 'Box', key: 'p2' }))?.props.marginTop).toBe(0)
  expect((await ui.find({ type: 'Box', key: 'p4' }))?.props.marginTop).toBe(1)
  await ui.unmount()
})

test('a rule is kept as written, dim', async $ => {
  const ui = await $.ui.mount(MSG('Text.\n\n---\n### References'))

  const rule = await ui.find({ type: 'Text', text: /^---$/ })
  expect(rule?.props.dimColor).toBe(true)
  expect(await ui.find({ type: 'Text', text: '▌ References' })).toBeDefined()
  await ui.unmount()
})

test('bullets are drawn as •, nested ones too, with their text as markdown', async $ => {
  const ui = await $.ui.mount(MSG('Intro.\n\n- **One:** first\n  - inner\n- two'))

  expect((await ui.findAll({ type: 'Text', text: /^• $/ })).length).toBe(3)
  expect(await ui.find({ type: 'Markdown', text: '**One:** first' })).toBeDefined()
  expect(await ui.find({ type: 'Markdown', text: 'inner' })).toBeDefined()
  expect(await ui.find({ text: /^- / })).toBeUndefined()
  await ui.unmount()
})

test('a drawn reply keeps a blank line above it, as the engine draws one', async $ => {
  const first = await $.ui.mount(MSG('## Top\n\nText.'))
  expect((await first.find({ type: 'Box', key: 'reply' }))?.props.marginTop).toBe(1)
  await first.unmount()

  const later = await $.ui.mount({ ...MSG('## Top\n\nText.'), props: { text: '## Top\n\nText.', isFirstOfReply: false } })
  expect((await later.find({ type: 'Box', key: 'reply' }))?.props.marginTop).toBe(1)
  await later.unmount()
})

const AT = (text: string, columns: number) => ({ ...MSG(text), viewport: { columns, rows: 40 } })
const WIDE = '## Top\n\nSome prose.\n\n```\ncode\n```'

test('prose wraps at 75 columns on a wide terminal; code keeps the full width', async $ => {
  const ui = await $.ui.mount(AT(WIDE, 120))

  // Parts: p0 heading, p1 prose, p2 code.
  expect((await ui.find({ type: 'Box', key: 'p1' }))?.props.width).toBe(75)
  expect((await ui.find({ type: 'Box', key: 'p2' }))?.props.width).toBeUndefined()
  expect(await ui.find({ type: 'Markdown', text: '```\ncode\n```' })).toBeDefined()
  await ui.unmount()
})

test('below 75 columns, prose uses the whole available width', async $ => {
  const ui = await $.ui.mount(AT(WIDE, 60))

  expect((await ui.find({ type: 'Box', key: 'p1' }))?.props.width).toBe(57)
  await ui.unmount()
})

test('a bullet item caps its prose at the same right edge', async $ => {
  const ui = await $.ui.mount(AT('- one', 120))

  const widths = (await ui.findAll({ type: 'Box' })).map(b => b.props.width)
  expect(widths).toContain(73)
  expect(widths).not.toContain(75)
  await ui.unmount()
})

test('a reply with only a quote is drawn, with its prose capped', async $ => {
  const ui = await $.ui.mount(AT('> A quote long enough to need a wrap.\n> - with a list in it', 120))

  expect((await ui.find({ type: 'Box', key: 'p0' }))?.props.width).toBe(75)
  await ui.unmount()
})

test('with width off, a reply with only a quote is left to the engine', async $ => {
  await $.command.run({ command: 'reply-style', args: 'width off' })
  const ui = await $.ui.mount(AT('> A quote.', 120))

  expect(await ui.find({ type: 'Box', key: 'p0' })).toBeUndefined()
  await ui.unmount()
})

// The table in the side-by-side reply: wider than 75 columns once boxed.
const SIDE = [
  '| | `/resume` | Left arrow |',
  '| :- | :- | :- |',
  '| **Lists** | Sessions in this folder; `Ctrl+A` shows all projects | Background sessions from all projects |',
].join('\n')

test('with tables off, a table the engine draws gets the full width', async $ => {
  await $.command.run({ command: 'reply-style', args: 'tables off' })
  const ui = await $.ui.mount(AT(`## Side by side\n\n${SIDE}\n\nSome prose.\n\n## Next`, 110))

  // Parts: p0 heading, p1 table and prose, p2 heading.
  expect((await ui.find({ type: 'Box', key: 'p1' }))?.props.width).toBe(107)
  expect(await ui.find({ text: /─┼─/ })).toBeUndefined()
  await ui.unmount()
})

test('with tables off, prose beside a table keeps the cap; a table in an item gets its width', async $ => {
  await $.command.run({ command: 'reply-style', args: 'tables off' })
  const indented = SIDE.split('\n').map(l => `  ${l}`).join('\n')
  const ui = await $.ui.mount(AT(`## Steps\n\nSome prose.\n\n- Compare:\n\n${indented}`, 110))

  // Parts: p0 heading, p1 prose, p2 list; the item's own parts start at p0.
  expect((await ui.find({ type: 'Box', key: 'p1' }))?.props.width).toBe(75)
  const widths = (await ui.findAll({ type: 'Box' })).map(b => b.props.width)
  expect(widths).toContain(105)
  await ui.unmount()
})

test('with width off, prose is as wide as the available width', async $ => {
  await $.command.run({ command: 'reply-style', args: 'width off' })
  const ui = await $.ui.mount(AT(WIDE, 120))

  expect((await ui.find({ type: 'Box', key: 'p1' }))?.props.width).toBe(117)
  await ui.unmount()
})

test('a diagram fence is redrawn in Unicode as a text code block', async $ => {
  const ui = await $.ui.mount(MSG('Flow:\n\n```diagram\n+---+\n| a | --> b\n+---+\n```'))

  const blocks = await ui.findAll({ type: 'Markdown' })
  const md = blocks.find(b => String(b.props.text).startsWith('```text'))
  expect(md?.props.text).toBe('```text\n┌───┐\n│ a │ ──▶ b\n└───┘\n```')
  await ui.unmount()
})

