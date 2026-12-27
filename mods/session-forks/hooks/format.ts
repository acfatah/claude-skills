// Text of the session line. No engine imports, so a test can run it alone.

export const COPY = '⧉'
export const COPIED = '✓'

export type Usage = { tokens?: number; window: number; percent?: number }

// Shortens a token count: 84213 -> 84k, 1000000 -> 1M. Same as `k` in
// claude/statusline.sh.
export const k = (n: number): string => {
  if (n >= 1_000_000) return `${Math.floor((n / 1_000_000) * 10) / 10}M`
  if (n >= 1_000) return `${Math.floor(n / 1_000)}k`

  return String(n)
}

// The counts are absent before the first response and after a compaction.
export const usageText = (u: Usage): string =>
  `${k(u.tokens ?? 0)}/${k(u.window)} (${Math.floor(u.percent ?? 0)}%)`

export const shortId = (id: string): string => id.slice(0, 8)

// The id as drawn: whole when the row has room for it beside `rest`, the
// text after the id and its copy icon.
export const fitId = (id: string, rest: string, columns: number, before = ''): string =>
  before.length + id.length + ` ${COPY} `.length + rest.length <= columns ? id : shortId(id)

// Whether the terminal draws the fullscreen layout, the only one with a
// mouse: CLAUDE_CODE_NO_FLICKER decides, else the `tui` setting.
export const isFullscreen = (tui: unknown, noFlicker: string | undefined): boolean => {
  const flag = (noFlicker ?? '').trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(flag)) return true
  if (['0', 'false', 'no', 'off'].includes(flag)) return false

  return tui === 'fullscreen'
}

// The command that resumes a session from its own folder, safe to paste.
export const resumeCommand = (id: string, folder: string | null): string => {
  const resume = `claude --resume ${id}`
  if (folder === null) return resume
  const isPlain = /^[\w@%+=:,./-]+$/.test(folder)

  return `cd ${isPlain ? folder : `'${folder.replaceAll("'", "'\\''")}'`} && ${resume}`
}

export const forksText = (n: number): string => (n === 1 ? '1 fork' : `${n} forks`)

// The lines left of a row in the tree. `rails` says, for each session above
// it from the original down, whether another one follows that session. Below
// the row's first line, only the lines that go on are drawn.
export const treePrefix = (rails: readonly boolean[], isLast: boolean, isFirstLine = true): string => {
  if (rails.length === 0) return ''
  const own = isFirstLine ? (isLast ? '└ ' : '├ ') : isLast ? '  ' : '│ '

  return rails.slice(1).map(r => (r ? '│ ' : '  ')).join('') + own
}

// A title on at most two lines of `columns`, broken at a space where there is
// one, and cut with an ellipsis.
export const wrapTitle = (title: string, columns: number): string[] => {
  const width = Math.max(1, columns)
  const letters = [...title.replace(/\s+/g, ' ').trim()]
  if (letters.length <= width) return [letters.join('')]

  const space = letters.lastIndexOf(' ', width)
  const end = space > 0 ? space : width
  const rest = letters.slice(space > 0 ? end + 1 : end)

  return [
    letters.slice(0, end).join(''),
    rest.length <= width ? rest.join('') : `${rest.slice(0, width - 1).join('')}…`,
  ]
}
