import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine, Plugin } from 'claude-code/testing'

const ID = '6166e785-7d16-4b80-90b7-2820e52d67bf'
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

type Fake = { tui?: string; copy?: { isCopied: true } | { isCopied: false; reason: 'no-clipboard' }; env?: Record<string, string>; isNew?: boolean; failsOnce?: boolean }

// Stands for the engine beneath the mod, and records what reached it.
const engine = (on: On, { tui = 'fullscreen', copy = { isCopied: true }, env = {}, isNew = false, failsOnce = false }: Fake = {}) => {
  const seen = { copied: [] as string[], toasts: [] as string[], set: [] as unknown[] }
  mock.env(on, env)
  const clock = mock.clock(on)
  on('command.register', () => ({ value: { command: 'session-forks' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let asked = 0
  on('session.id', () => {
    if (failsOnce && asked++ === 0) throw new Error('once')

    return { value: ID }
  })
  // Only the fields the mod reads; a new session has no `tokens` yet.
  const context = { ...(isNew ? {} : { tokens: 70123 }), window: 1000000, percent: 7, breakdown: { percentage: 18 } }
  on('session.usage', () => ({ value: { startedAt: 0, context, rateLimits: [] } as never }))
  on('process.run', () => ({
    value: { exitCode: 0, stdout: '{"pid":1874671}\n', stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))
  on('settings.read', () => ({ value: { tui, statusLine: STATUS } }))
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
  await $.command.run({ command: 'session-forks', args: 'off', ...RUN })
  expect(seen.set).toEqual([['session-forks.enabled', false]])
  expect((await $.command.run({ command: 'session-forks', args: 'maybe', ...RUN })).text).toMatch(/Usage/)
  expect(seen.set.length).toBe(1)
})
