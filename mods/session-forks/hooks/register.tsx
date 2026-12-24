import type { EngineInterface, Register, RenderSurface } from 'claude-code'

import { COPIED, COPY, fitId, isFullscreen, usageText } from './format'
import type { Usage } from './format'

const NAME = 'session-forks'
const COPIED_MS = 2000

// State of this load; a reload starts it over. It sits here because the engine
// follows `$` only into functions declared at the top of a file.

// Set by the settings.read hook: the row draws only where the mod hid the
// status line, so one of the two always shows and never both.
let isActive = false
let usage: Usage | undefined
let pid: number | undefined
let copiedId: string | undefined

const redraw = ($: EngineInterface) => $.ui.invalidate('ui.render')

// Reads the counts once per change, never while drawing. A failure keeps the
// last ones and never fails the event behind it.
const refresh = async ($: EngineInterface) => {
  try {
    // The status line's percentage is of the auto-compact window, which only
    // the breakdown has; `summary` counts it locally, with no request. Before
    // the first response it is an estimate, where the status line says 0.
    const { tokens, window, percent, breakdown } = (await $.session.usage({ breakdown: 'summary' })).context
    usage = { tokens, window, percent: tokens === undefined ? 0 : (breakdown?.percentage ?? percent) }
    redraw($)
  } catch {
    // Kept as they were.
  }
}

const readPid = async ($: EngineInterface) => {
  try {
    const { stdout } = await $.process.run(['bash', `${$.plugin.root}/scripts/sessions.sh`])
    pid = (JSON.parse(stdout) as { pid: number | null }).pid ?? undefined
    redraw($)
  } catch {
    // The line draws without a process id.
  }
}

const copyId = async ($: EngineInterface, id: string, surface: RenderSurface) => {
  const result = await $.ui.copy({ text: id, surface })
  if (!result.isCopied) {
    $.ui.toast(`Could not copy the session id (${result.reason}).`)

    return
  }
  copiedId = id
  redraw($)
  $.clock.after(COPIED_MS, () => {
    if (copiedId !== id) return
    copiedId = undefined
    redraw($)
  })
}

export const register: Register = (on, options) => {
  const isEnabled = options.enabled !== false

  on('settings.read', async ($, e, next) => {
    const answer = await next(e)
    if (e.source !== undefined || answer.deny !== undefined) return answer

    const hides = isEnabled && isFullscreen(answer.value.tui, await $.env.get('CLAUDE_CODE_NO_FLICKER'))
    if (hides !== isActive) {
      isActive = hides
      redraw($)
    }

    // `undefined`, not a missing key: the engine prints a notice for that.
    return hides ? { value: { ...answer.value, statusLine: undefined } } : answer
  })

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: NAME,
      description: 'Session line above the prompt: turn it on or off (on|off)',
    })
    if (isEnabled) {
      void refresh($)
      void readPid($)
    }

    return next(e)
  })

  on('session.load', async ($, e, next) => {
    const result = await next(e)
    if (isEnabled) void refresh($)

    return result
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (isEnabled) void refresh($)

    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (isEnabled) void refresh($)

    return result
  })

  on('command.run', { command: NAME }, async ($, e) => {
    const arg = (e.args ?? '').trim().toLowerCase()
    if (arg === '') return { text: `Session line: ${isEnabled ? 'on' : 'off'}. Usage: /${NAME} on|off` }
    if (arg !== 'on' && arg !== 'off') return { text: `Usage: /${NAME} on|off` }

    const { deny } = await $.config.set({ key: `${NAME}.enabled`, value: arg === 'on' })

    return { text: deny === undefined ? `Session line: ${arg}.` : `Session line not changed: ${deny}` }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (!isActive || e.surface !== 'terminal' || e.props.hasSurvey) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const id = await $.session.id()
    // The icon's cell is padded on both sides, so it is easier to hit.
    const rest = [pid === undefined ? '' : `(${pid}) `, usage ? `· ${usageText(usage)}` : ''].join('')

    return (
      <Box flexDirection="row">
        <Text dimColor>{fitId(id, rest, e.props.bodyColumns)}</Text>
        <Button key={`copy:${id}`} label="Copy the session id" plain onPress={press => copyId($, id, press.surface)}>
          <Text dimColor>{` ${copiedId === id ? COPIED : COPY} `}</Text>
        </Button>
        <Text dimColor wrap="truncate">{rest}</Text>
      </Box>
    )
  }).catch(async ($, e, next) => {
    // The status line is hidden, so the id must show whatever failed.
    if (!isActive || e.surface !== 'terminal') return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>{await $.session.id()}</Text>
  })
}
