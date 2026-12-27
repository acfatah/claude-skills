import type { EngineInterface, Register, RenderSurface } from 'claude-code'

import { family } from './family'
import type { Session } from './family'
import {
  COPIED,
  COPY,
  fitId,
  forksText,
  isFullscreen,
  resumeCommand,
  treePrefix,
  usageText,
  wrapTitle,
} from './format'
import type { Usage } from './format'

const NAME = 'session-forks'
const PANE = 'forks'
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

const isPaneOpen = async ($: EngineInterface): Promise<boolean> =>
  (await $.ui.panes()).some(p => p.id === PANE)

// A pane stays open when its mod reloads, so turning the mod off closes it.
const closePane = async ($: EngineInterface) => {
  try {
    if (await isPaneOpen($)) await $.ui.close({ id: PANE })
  } catch {
    // It stays open; its close mark still works.
  }
}

const closeEmptyPane = async ($: EngineInterface) => {
  if (family(sessions, await $.session.id()).forks === 0) await closePane($)
}

const togglePane = async ($: EngineInterface) => {
  if (await isPaneOpen($)) {
    await $.ui.close({ id: PANE })

    return
  }
  await $.ui.open({ id: PANE, title: 'Session forks' })
  void scan($)
}

// Finds every session made by /branch, /fork or --fork-session. A failure
// leaves none, so no second line draws rather than a wrong one.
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
  await closeEmptyPane($)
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

// Another session is in this terminal now.
const update = async ($: EngineInterface) => {
  await Promise.all([refresh($), scan($)])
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
    if (skip !== undefined) {
      $.ui.toast(`Not switched: ${skip}`)

      return
    }
    // The engine skips a mod's own session.load hook for its own call.
    void update($)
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
    // Not NAME: /session-forks is the skill that lists every fork.
    await $.command.register({
      name: 'session-line',
      description: 'Session line above the prompt: turn it on or off (on|off)',
    })
    if (isEnabled) {
      void refresh($)
      void readPid($)
      void scan($)
    } else {
      void closePane($)
    }

    return next(e)
  })

  on('session.load', async ($, e, next) => {
    const result = await next(e)
    if (isEnabled) void update($)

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

  on('command.run', { command: 'session-line' }, async ($, e) => {
    const arg = (e.args ?? '').trim().toLowerCase()
    if (arg === '') return { text: `Session line: ${isEnabled ? 'on' : 'off'}. Usage: /session-line on|off` }
    if (arg !== 'on' && arg !== 'off') return { text: 'Usage: /session-line on|off' }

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

    const { parentId, parent, forks } = family(sessions, id)
    if (parentId === undefined && forks === 0) return first

    const count = forks === 0 ? '' : forksText(forks)
    const countButton = count && (
      <Button key="forks" label="Show or hide the forks" plain onPress={() => togglePane($)}>
        <Text dimColor>{count}</Text>
      </Button>
    )
    if (parentId === undefined) {
      return (
        <Box flexDirection="column">
          {first}
          <Box flexDirection="row">
            <Text dimColor>{'└ '}</Text>
            {countButton}
          </Box>
        </Box>
      )
    }

    // Only a /fork has the mark, as in claude/statusline.sh.
    const lead = sessions.find(s => s.id === id)?.kind === 'fork' ? '└ ⑂ ' : '└ '
    const after = [parent?.pid ? `(${parent.pid})` : '', count ? '· ' : ''].filter(Boolean).join(' ')

    return (
      <Box flexDirection="column">
        {first}
        <Box flexDirection="row">
          <Text dimColor>{lead}</Text>
          <Button key={`switch:${parentId}`} label="Switch to the parent session" plain onPress={press => switchTo($, parentId, press.surface)}>
            <Text dimColor>{fitId(parentId, after + count, columns, lead)}</Text>
          </Button>
          {copyIcon(parentId)}
          <Text dimColor>{after}</Text>
          {countButton}
        </Box>
      </Box>
    )
  }).catch(async ($, e, next) => {
    // The status line is hidden, so the id must show whatever failed.
    if (!isActive || e.surface !== 'terminal') return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>{await $.session.id()}</Text>
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const self = await $.session.id()

    return (
      <Box flexDirection="column">
        {family(sessions, self).rows.map(({ id, session, isLast, rails }, at, rows) => {
          const isSelf = id === self
          const prefix = treePrefix(rails, isLast) + (isSelf ? '* ' : '')
          // Under the mark, a line leads to the session's own forks.
          const hasForks = (rows[at + 1]?.rails.length ?? 0) > rails.length
          const below = treePrefix(rails, isLast, false) + (isSelf ? (hasForks ? '│ ' : '  ') : '')
          const title = session ? session.title || 'Untitled' : 'Transcript gone'
          const lines = wrapTitle(title, e.props.bodyColumns - prefix.length)
          const shownId = fitId(id, '', e.props.bodyColumns, prefix)
          // One Text: a Box in a button is drawn a column to the right.
          const heading = <Text wrap="truncate">{lines.join('\n')}</Text>
          const go = (press: { surface: RenderSurface }) => switchTo($, id, press.surface)

          // One tree line for each line of the title, and one for the id.
          return (
            <Box key={`row:${id}`} flexDirection="row">
              {prefix && (
                <Box flexDirection="column" flexShrink={0}>
                  {[prefix, ...lines.map(() => below)].map((text, i) => (
                    <Text key={`tree:${i}`} dimColor>{text}</Text>
                  ))}
                </Box>
              )}
              <Box flexDirection="column">
                {isSelf ? (
                  heading
                ) : (
                  <Button key={`switch:${id}`} label={`Switch to ${title}`} plain onPress={go}>
                    {heading}
                  </Button>
                )}
                <Box flexDirection="row">
                  {isSelf ? (
                    <Text dimColor>{shownId}</Text>
                  ) : (
                    <Button key={`switch-id:${id}`} label={`Switch to ${title}`} plain onPress={go}>
                      <Text dimColor>{shownId}</Text>
                    </Button>
                  )}
                  <Button key={`copy:${id}`} label="Copy the session id" plain onPress={press => copyId($, id, press.surface)}>
                    <Text dimColor>{` ${copiedId === id ? COPIED : COPY} `}</Text>
                  </Button>
                </Box>
              </Box>
            </Box>
          )
        })}
      </Box>
    )
  })
}
