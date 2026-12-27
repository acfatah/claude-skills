import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine, Plugin } from 'claude-code/testing'

import type { Session } from './family'

const ID = '6166e785-7d16-4b80-90b7-2820e52d67bf'
const PARENT = '13c70db9-50ca-4be7-a163-3ecfc157dfd1'
const HERE = '-work-app'
const STATUS = { type: 'command', command: 'mine.sh' }

const BAND = (bodyColumns = 120, surface: 'terminal' | 'desktop' = 'terminal') =>
  ({
    plugin: 'session-forks',
    surface,
    component: 'AbovePrompt',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 10,
      bodyColumns,
      scroll: { offset: 0, bodyRows: 10 },
      view: {},
    },
    viewport: { columns: bodyColumns + 5, rows: 40, isFullscreen: true },
  }) as const

type Fake = { tui?: string; copy?: { isCopied: true } | { isCopied: false; reason: 'no-clipboard' }; env?: Record<string, string>; isNew?: boolean; failsOnce?: boolean; sessions?: Session[]; check?: { exists: boolean; pid: number | null }; isBusy?: boolean }

// Stands for the engine beneath the mod, and records what reached it.
const engine = (on: On, { tui = 'fullscreen', copy = { isCopied: true }, env = {}, isNew = false, failsOnce = false, sessions = [], check = { exists: true, pid: null }, isBusy = false }: Fake = {}) => {
  const seen = { copied: [] as string[], toasts: [] as string[], set: [] as unknown[], loaded: [] as unknown[], checked: [] as string[][], panes: [] as string[] }
  mock.env(on, env)
  const clock = mock.clock(on)
  on('command.register', () => ({ value: { command: 'session-line' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let asked = 0
  on('session.id', () => {
    if (failsOnce && asked++ === 0) throw new Error('once')

    return { value: ID }
  })
  // Only the fields the mod reads; a new session has no `tokens` yet.
  const context = { ...(isNew ? {} : { tokens: 70123 }), window: 1000000, percent: 7, breakdown: { percentage: 18 } }
  on('session.usage', () => ({ value: { startedAt: 0, context, rateLimits: [] } as never }))
  on('process.run', (_, e) => {
    const [mode = '', ...args] = e.argv.slice(2)
    if (mode === 'check') seen.checked.push(args)
    const out = { pid: { pid: 1874671 }, family: { sessions }, check }[mode]

    return {
      value: { exitCode: 0, stdout: JSON.stringify(out), stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
    }
  })
  on('session.info', () => ({
    value: { transcriptPath: `/c/projects/${HERE}/${ID}.jsonl`, state: { status: isBusy ? 'busy' : 'idle' } } as never,
  }))
  on('session.load', (_, e) => {
    seen.loaded.push(e.id)

    // Only the engine can answer `{ id }`, so no test sees a load succeed.
    return { skip: 'on hold' }
  })
  on('settings.read', () => ({ value: { tui, statusLine: STATUS } }))
  on('ui.panes', () => ({ value: seen.panes.map(id => ({ id })) as never }))
  on('ui.open', (_, e) => {
    seen.panes.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    seen.panes.splice(seen.panes.indexOf(e.id), 1)

    return { value: undefined }
  })
  on('ui.copy', (_, e) => {
    seen.copied.push(e.text)

    return { value: copy }
  })
  on('ui.toast', (_, e) => {
    seen.toasts.push(e.text)

    return { value: undefined }
  })
  on('config.set', (_, e) => {
    seen.set.push([e.key, e.value])

    return { value: e.value }
  })

  return { seen, clock }
}

const RUN = {
  origin: { kind: 'composer' },
  presentation: { columns: 125, isFullscreen: true },
} as const

// The test's own `$` cannot read settings, so a second plugin reads them, as
// the engine's merge does, and hands them back as text.
const reader: Plugin = {
  name: 'reader',
  register: on => {
    on('command.run', { command: 'read-settings' }, async $ => ({ text: JSON.stringify(await $.settings.read()) }))
  },
}
const LOADED = { plugins: [reader] }
const settings = async ($: Engine): Promise<Record<string, unknown>> =>
  JSON.parse((await $.command.run({ command: 'read-settings', args: '', ...RUN })).text ?? '{}')

const START = { cwd: '/', surface: 'terminal', isInteractive: true } as const

test('the line shows the id, process id and usage', LOADED, async ($, on) => {
  const { clock } = engine(on)
  await settings($)
  await $.session.start(START)
  await clock.settle()
  const ui = await $.ui.mount(BAND())

  expect(await ui.find({ type: 'Text', text: ID })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^\(1874671\) · 70k\/1M \(18%\)$/ })).toBeDefined()
  await ui.unmount()
})

test('a session with no response yet shows zeros, not the estimate', LOADED, async ($, on) => {
  const { clock } = engine(on, { isNew: true })
  await settings($)
  await $.session.start(START)
  await clock.settle()
  const ui = await $.ui.mount(BAND())

  expect(await ui.find({ type: 'Text', text: /· 0\/1M \(0%\)$/ })).toBeDefined()
  await ui.unmount()
})

test('a narrow row shortens the id, and the icon still copies all of it', LOADED, async ($, on) => {
  const { seen, clock } = engine(on)
  await settings($)
  await $.session.start(START)
  await clock.settle()
  const ui = await $.ui.mount(BAND(50))

  expect(await ui.find({ type: 'Text', text: /^6166e785$/ })).toBeDefined()
  await ui.press({ key: `copy:${ID}` })
  expect(seen.copied).toEqual([ID])
  await ui.unmount()
})

test('the icon becomes a check mark for two seconds', LOADED, async ($, on) => {
  const { clock } = engine(on)
  await settings($)
  const ui = await $.ui.mount(BAND())
  const label = async () => (await ui.find({ type: 'Text', text: /[⧉✓]/ }))?.text.trim()

  expect(await label()).toBe('⧉')
  await ui.press({ key: `copy:${ID}` })
  expect(await label()).toBe('✓')
  await clock.advance(2000)
  expect(await label()).toBe('⧉')
  await ui.unmount()
})

test('a failed copy says why and keeps the icon', LOADED, async ($, on) => {
  const { seen } = engine(on, { copy: { isCopied: false, reason: 'no-clipboard' } })
  await settings($)
  const ui = await $.ui.mount(BAND())
  await ui.press({ key: `copy:${ID}` })

  expect(seen.toasts[0]).toMatch(/no-clipboard/)
  expect(await ui.find({ type: 'Text', text: /⧉/ })).toBeDefined()
  await ui.unmount()
})

test('a row that cannot be drawn falls back to the plain id', LOADED, async ($, on) => {
  engine(on, { failsOnce: true })
  await settings($)
  const ui = await $.ui.mount(BAND())

  expect(await ui.find({ type: 'Text', text: ID })).toBeDefined()
  expect(await ui.find({ key: `copy:${ID}` })).toBeUndefined()
  await ui.unmount()
})

test('while on, only the status line leaves the settings', LOADED, async ($, on) => {
  engine(on)
  const read = await settings($)

  expect(read.statusLine).toBeUndefined()
  expect(read.tui).toBe('fullscreen')
})

test('off, the settings and the row are the engine’s own', { ...LOADED, options: { enabled: false } }, async ($, on) => {
  engine(on)
  expect((await settings($)).statusLine).toEqual(STATUS)
  const ui = await $.ui.mount(BAND())

  expect(await ui.find({ key: `copy:${ID}` })).toBeUndefined()
  await ui.unmount()
})

test('the classic layout keeps its status line and gets no row', LOADED, async ($, on) => {
  engine(on, { env: { CLAUDE_CODE_NO_FLICKER: '0' } })
  expect((await settings($)).statusLine).toEqual(STATUS)
  const ui = await $.ui.mount(BAND())

  expect(await ui.find({ key: `copy:${ID}` })).toBeUndefined()
  await ui.unmount()
})

test('other surfaces get no row', LOADED, async ($, on) => {
  engine(on)
  await settings($)
  const ui = await $.ui.mount(BAND(120, 'desktop'))

  expect(await ui.find({ key: `copy:${ID}` })).toBeUndefined()
  await ui.unmount()
})

test('the command writes the /config value', LOADED, async ($, on) => {
  const { seen } = engine(on)
  await $.command.run({ command: 'session-line', args: 'off', ...RUN })
  expect(seen.set).toEqual([['session-forks.enabled', false]])
  expect((await $.command.run({ command: 'session-line', args: 'maybe', ...RUN })).text).toMatch(/Usage/)
  expect(seen.set.length).toBe(1)
})

const member = (id: string, more: Partial<Session> = {}): Session => ({
  id,
  parent: null,
  kind: null,
  dir: HERE,
  folder: '/work/app',
  title: '',
  pid: null,
  ...more,
})
const FAMILY = [member(PARENT), member(ID, { parent: PARENT, kind: 'branch' })]

// The row of a session in this family, drawn after the first scan.
const draw = async ($: Engine, on: On, fake: Fake) => {
  const { seen, clock } = engine(on, fake)
  await settings($)
  await $.session.start(START)
  await clock.settle()

  return { seen, ui: await $.ui.mount(BAND()) }
}

test('with no parent the display is a single line', LOADED, async ($, on) => {
  const { ui } = await draw($, on, { sessions: [] })

  expect(await ui.find({ type: 'Text', text: /└/ })).toBeUndefined()
  await ui.unmount()
})

test('a /branch shows its parent, with no mark', LOADED, async ($, on) => {
  const { ui, seen } = await draw($, on, { sessions: FAMILY })

  expect((await ui.find({ type: 'Text', text: /└/ }))?.text).toBe('└ ')
  expect(await ui.find({ type: 'Text', text: PARENT })).toBeDefined()
  await ui.press({ key: `copy:${PARENT}` })
  expect(seen.copied).toEqual([PARENT])
  await ui.unmount()
})

test('a /fork parent has the mark, and its process id while it runs', LOADED, async ($, on) => {
  const { ui } = await draw($, on, {
    sessions: [member(PARENT, { pid: 2620502 }), member(ID, { parent: PARENT, kind: 'fork' })],
  })

  expect((await ui.find({ type: 'Text', text: /└/ }))?.text).toBe('└ ⑂ ')
  expect(await ui.find({ type: 'Text', text: '(2620502)' })).toBeDefined()
  await ui.unmount()
})

test('a click on a closed session of this project loads it', LOADED, async ($, on) => {
  const { ui, seen } = await draw($, on, { sessions: FAMILY })
  await ui.press({ key: `switch:${PARENT}` })

  expect(seen.checked).toEqual([[HERE, PARENT]])
  expect(seen.loaded).toEqual([PARENT])
  await ui.unmount()
})

const REFUSED: [string, Fake, RegExp][] = [
  ['open in another process', { check: { exists: true, pid: 42 } }, /another process \(42\)/],
  ['whose transcript is gone', { check: { exists: false, pid: null } }, /no longer exists/],
  ['while Claude is working', { isBusy: true }, /still working/],
]
for (const [what, fake, reason] of REFUSED) {
  test(`a click on a session ${what} is refused`, LOADED, async ($, on) => {
    const { ui, seen } = await draw($, on, { sessions: FAMILY, ...fake })
    await ui.press({ key: `switch:${PARENT}` })

    expect(seen.loaded).toEqual([])
    expect(seen.toasts[0]).toMatch(reason)
    await ui.unmount()
  })
}

test('a click on a session of another project copies the resume command', LOADED, async ($, on) => {
  const { ui, seen } = await draw($, on, {
    sessions: [member(PARENT, { dir: '-work-api', folder: '/work/api' }), member(ID, { parent: PARENT, kind: 'branch' })],
  })
  await ui.press({ key: `switch:${PARENT}` })

  expect(seen.checked).toEqual([['-work-api', PARENT]])
  expect(seen.loaded).toEqual([])
  expect(seen.copied).toEqual([`cd /work/api && claude --resume ${PARENT}`])
  await ui.unmount()
})

test('a switch the engine turns down says why', LOADED, async ($, on) => {
  const { ui, seen } = await draw($, on, { sessions: FAMILY })
  await ui.press({ key: `switch:${PARENT}` })

  expect(seen.toasts).toEqual(['Not switched: on hold'])
  await ui.unmount()
})

const PANE = (bodyColumns = 60) =>
  ({
    plugin: 'session-forks',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'forks',
    props: {
      title: 'Session forks',
      isFocused: false,
      bodyColumns,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
    },
  }) as const
const A = 'aaaaaaaa-0000-4000-8000-000000000000'
const B = 'bbbbbbbb-0000-4000-8000-000000000000'

// What the second line says, or undefined with none.
const secondLine = async (ui: { findAll: (q: { type: string }) => Promise<readonly { text: string }[]> }) => {
  const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text)
  const at = texts.findIndex(t => t.startsWith('└'))

  return at < 0 ? undefined : texts.slice(at).join('')
}

const LINES: [string, Session[], string | undefined][] = [
  ['no parent and no forks', [], undefined],
  ['a parent and no other forks', FAMILY, `└ ${PARENT} ⧉ `],
  [
    'a parent and other forks',
    [member(PARENT, { pid: 7 }), member(ID, { parent: PARENT, kind: 'fork' }), member(A, { parent: ID }), member(B, { parent: PARENT })],
    `└ ⑂ ${PARENT} ⧉ (7) · 2 forks`,
  ],
  ['no parent but forks', [member(ID), member(A, { parent: ID })], '└ 1 fork'],
]
for (const [what, sessions, line] of LINES) {
  test(`the second line with ${what}`, LOADED, async ($, on) => {
    const { ui } = await draw($, on, { sessions })

    expect(await secondLine(ui)).toBe(line)
    await ui.unmount()
  })
}

test('the count opens the pane, and closes it', LOADED, async ($, on) => {
  const { ui, seen } = await draw($, on, { sessions: [member(ID), member(A, { parent: ID })] })
  await ui.press({ key: 'forks' })
  expect(seen.panes).toEqual(['forks'])
  await ui.press({ key: 'forks' })
  expect(seen.panes).toEqual([])
  await ui.unmount()
})

test('a scan that finds no fork left closes the pane', LOADED, async ($, on) => {
  const sessions = [member(ID), member(A, { parent: ID })]
  const { seen, clock } = engine(on, { sessions })
  await settings($)
  await $.session.start(START)
  await clock.settle()
  seen.panes.push('forks')
  sessions.length = 0
  await $.session.start(START)
  await clock.settle()

  expect(seen.panes).toEqual([])
})

test('the pane draws the tree, with the current session as plain text', LOADED, async ($, on) => {
  const sessions = [
    member(PARENT, { title: 'Start' }),
    member(ID, { parent: PARENT, title: 'Here' }),
    member(A, { parent: ID, title: 'A title that is far too long for two lines of a narrow pane' }),
    member(B, { parent: PARENT }),
  ]
  const { ui: band, seen } = await draw($, on, { sessions })
  await band.unmount()
  const ui = await $.ui.mount(PANE(30))

  // The text of a row is its tree lines, then its title, id and icon.
  const rows = []
  for (const id of [PARENT, ID, A, B]) rows.push((await ui.find({ key: `row:${id}` }))?.text)
  expect(rows).toEqual([
    'Start13c70db9 ⧉ ',
    '├ * │ │ Here6166e785 ⧉ ',
    '│ └ │   │   A title that is far too\nlong for two lines of a n…aaaaaaaa ⧉ ',
    '└   Untitledbbbbbbbb ⧉ ',
  ])
  expect(await ui.find({ key: `switch:${ID}` })).toBeUndefined()
  await ui.press({ key: `switch:${A}` })
  expect(seen.loaded).toEqual([A])
  await ui.press({ key: `switch-id:${B}` })
  expect(seen.loaded).toEqual([A, B])
  await ui.press({ key: `copy:${ID}` })
  expect(seen.copied).toEqual([ID])
  await ui.unmount()
})

test('the pane shows full ids where they fit', LOADED, async ($, on) => {
  const sessions = [member(PARENT, { title: 'Start' }), member(ID, { parent: PARENT, title: 'Here' })]
  const { ui: band } = await draw($, on, { sessions })
  await band.unmount()
  // The current session is four columns in, so its id needs four more.
  const ui = await $.ui.mount(PANE(ID.length + 3))

  expect((await ui.find({ key: `row:${PARENT}` }))?.text).toBe(`Start${PARENT} ⧉ `)
  expect((await ui.find({ key: `row:${ID}` }))?.text).toBe('└ *     Here6166e785 ⧉ ')
  await ui.unmount()
})

test('turned off, the mod closes its pane', { ...LOADED, options: { enabled: false } }, async ($, on) => {
  const { seen, clock } = engine(on)
  seen.panes.push('forks')
  await $.session.start(START)
  await clock.settle()

  expect(seen.panes).toEqual([])
})
