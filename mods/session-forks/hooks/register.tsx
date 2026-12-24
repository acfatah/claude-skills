import type { EngineInterface, Register, RenderSurface } from 'claude-code'

import { family } from './family'
import type { Session } from './family'
import { COPIED, COPY, fitId, isFullscreen, resumeCommand, usageText } from './format'
import type { Usage } from './format'

const NAME = 'session-forks'
const COPIED_MS = 2000
// A scan reads every transcript, so a turn's end starts one at most this
// often. A session start and a switch always do.
const SCAN_MS = 60_000

// State of this load; a reload starts it over. It sits here because the engine
// follows `$` only into functions declared at the top of a file.

// Set by the settings.read hook: the row draws only where the mod hid the
// status line, so one of the two always shows and never both.
let isActive = false
let usage: Usage | undefined
let pid: number | undefined
let copiedId: string | undefined
let sessions: readonly Session[] = []
let scans = 0
let scannedAt = 0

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

const script = async ($: EngineInterface, args: string[]): Promise<unknown> => {
  const { stdout } = await $.process.run(['bash', `${$.plugin.root}/scripts/sessions.sh`, ...args])

  return JSON.parse(stdout)
}

const readPid = async ($: EngineInterface) => {
  try {
    pid = ((await script($, ['pid'])) as { pid: number | null }).pid ?? undefined
    redraw($)
  } catch {
    // The line draws without a process id.
  }
}

// The name of the current project's folder under ~/.claude/projects.
const projectDir = async ($: EngineInterface): Promise<string> =>
  (await $.session.info()).transcriptPath.split('/').at(-2) ?? ''

// Finds every session made by /branch or /fork. A failure leaves none, so no
// second line draws rather than a wrong one.
const scan = async ($: EngineInterface, everyMs = 0) => {
  const now = await $.clock.now()
  if (everyMs > 0 && now - scannedAt < everyMs) return
  scannedAt = now
  const mine = ++scans
  let found: readonly Session[] = []
  try {
    found = ((await script($, ['family', await projectDir($)])) as { sessions: Session[] }).sessions
  } catch {
    // None.
  }
  // Only the latest scan counts: a switch may have started another.
  if (mine !== scans) return
  sessions = found
  redraw($)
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

// Goes to another session in this terminal, or says why not. The process and
// the transcript are checked now, since the last scan may be old.
const switchTo = async ($: EngineInterface, id: string, surface: RenderSurface) => {
  try {
    if ((await $.session.info()).state?.status === 'busy') {
      $.ui.toast('Claude is still working. Switch once the turn has finished.')

      return
    }
    const here = await projectDir($)
    const target = sessions.find(s => s.id === id)
    const dir = target?.dir ?? here
    const found = (await script($, ['check', dir, id])) as { exists: boolean; pid: number | null }
    if (!found.exists) {
      $.ui.toast('That session no longer exists: its transcript is gone.')

      return
    }
    if (found.pid !== null) {
      $.ui.toast(`That session is open in another process (${found.pid}). Switch to it there.`)

      return
    }
    if (dir !== here) {
      const { isCopied } = await $.ui.copy({ text: resumeCommand(id, target?.folder ?? null), surface })
      $.ui.toast(
        isCopied
          ? 'That session belongs to another project. Copied the command that resumes it.'
          : `That session belongs to another project. Resume it with: ${resumeCommand(id, target?.folder ?? null)}`,
      )

      return
    }
    const { skip } = await $.session.load({ id })
    if (skip !== undefined) $.ui.toast(`Not switched: ${skip}`)
  } catch (error) {
    $.ui.toast(`Not switched: ${error instanceof Error ? error.message : String(error)}`)
  }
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
      void scan($)
    }

    return next(e)
  })

  on('session.load', async ($, e, next) => {
    const result = await next(e)
    if (isEnabled) {
      void refresh($)
      void scan($)
    }

    return result
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (isEnabled) void refresh($)

    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (isEnabled) {
      void refresh($)
      void scan($, SCAN_MS)
    }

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
    const columns = e.props.bodyColumns
    const rest = [pid === undefined ? '' : `(${pid}) `, usage ? `· ${usageText(usage)}` : ''].join('')

    // Padded on both sides, so it is easier to hit than one cell.
    const copyIcon = (of: string) => (
      <Button key={`copy:${of}`} label="Copy the session id" plain onPress={press => copyId($, of, press.surface)}>
        <Text dimColor>{` ${copiedId === of ? COPIED : COPY} `}</Text>
      </Button>
    )

    const first = (
      <Box flexDirection="row">
        <Text dimColor>{fitId(id, rest, columns)}</Text>
        {copyIcon(id)}
        <Text dimColor wrap="truncate">{rest}</Text>
      </Box>
    )

    const { parentId, parent } = family(sessions, id)
    if (parentId === undefined) return first

    // Only a /fork has the mark, as in claude/statusline.sh.
    const lead = sessions.find(s => s.id === id)?.kind === 'fork' ? '└ ⑂ ' : '└ '
    const parentPid = parent?.pid ? `(${parent.pid})` : ''

    return (
      <Box flexDirection="column">
        {first}
        <Box flexDirection="row">
          <Text dimColor>{lead}</Text>
          <Button key={`switch:${parentId}`} label="Switch to the parent session" plain onPress={press => switchTo($, parentId, press.surface)}>
            <Text dimColor>{fitId(parentId, parentPid, columns, lead)}</Text>
          </Button>
          {copyIcon(parentId)}
          <Text dimColor wrap="truncate">{parentPid}</Text>
        </Box>
      </Box>
    )
  }).catch(async ($, e, next) => {
    // The status line is hidden, so the id must show whatever failed.
    if (!isActive || e.surface !== 'terminal') return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>{await $.session.id()}</Text>
  })
}
