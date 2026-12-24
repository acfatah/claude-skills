// The fork family of one session, from the rows of scripts/sessions.sh. No
// engine imports, so a test can run it alone.

export type Session = {
  id: string
  parent: string | null
  kind: 'branch' | 'fork' | null
  // The project folder's name under ~/.claude/projects, and its path.
  dir: string
  folder: string | null
  title: string
  // The other process that has the session open.
  pid: number | null
}

// A session's place in the tree. `rails` says, for each session above it from
// the original down, whether another one follows that session. `session` is
// absent when its transcript is gone.
export type Row = { id: string; session?: Session; isLast: boolean; rails: boolean[] }

// `original` is the session everything was copied from.
export type Family = { parent?: Session; parentId?: string; original: string; rows: Row[]; forks: number }

export const family = (sessions: readonly Session[], self: string): Family => {
  const byId = new Map(sessions.map(s => [s.id, s]))

  // Climb to the original; `seen` stops at a cycle.
  const seen = new Set([self])
  let original = self
  for (let up = byId.get(self)?.parent; up && !seen.has(up); up = byId.get(up)?.parent) {
    seen.add(up)
    original = up
  }

  const children = new Map<string, string[]>()
  for (const s of sessions) {
    if (s.parent) children.set(s.parent, [...(children.get(s.parent) ?? []), s.id])
  }

  const rows: Row[] = []
  const drawn = new Set<string>()
  const walk = (id: string, rails: boolean[], isLast: boolean) => {
    if (drawn.has(id)) return
    drawn.add(id)
    rows.push({ id, session: byId.get(id), isLast, rails })
    const below = (children.get(id) ?? []).filter(c => !drawn.has(c))
    below.forEach((c, i) => walk(c, [...rails, !isLast], i === below.length - 1))
  }
  walk(original, [], true)

  const parentId = byId.get(self)?.parent ?? undefined

  return {
    parentId,
    parent: parentId ? byId.get(parentId) : undefined,
    original,
    rows,
    // The whole family, except the current session and the original.
    forks: rows.filter(r => r.id !== self && r.id !== original).length,
  }
}
