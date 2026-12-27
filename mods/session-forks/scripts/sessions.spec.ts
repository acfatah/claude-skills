// Runs sessions.sh against made-up transcripts and process files. Named
// `.spec.ts` because `claude plugin test` runs every `.test.ts`, and has no
// file access. Run with `bun test mods/session-forks/scripts`.
import { afterAll, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'session-forks-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const HERE = '-work-app'
const id = (n: number) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`
const at = (minute: number) => `2026-12-24T01:${String(minute).padStart(2, '0')}:00.000Z`

type Message = { uuid: string; timestamp: string; session_id?: string; forkedFrom?: { sessionId: string } }

const message = (uuid: string, minute: number, more: Partial<Message> = {}): Message => ({
  uuid,
  timestamp: at(minute),
  ...more,
})
const notice = (self: number, minute: number) => ({
  type: 'queue-operation',
  sessionId: id(self),
  content: `<task-notification>\n<fork-source>\nThis session began as a fork (copy) of another session. The conversation up to ${at(minute)} is shared history with it.\n</fork-source>`,
})
const branched = (from: number, rows: Message[]) => rows.map(r => ({ ...r, forkedFrom: { sessionId: id(from) } }))

let count = 0
// A config folder holding these transcripts, all in one project unless `dir`
// says otherwise.
// `jobs` maps a background session to the parent its state file names.
const config = (
  sessions: { n: number; rows: object[]; dir?: string; title?: string }[],
  processes: object[] = [],
  jobs: Record<number, number> = {},
) => {
  const home = join(root, String(count++))
  mkdirSync(join(home, 'sessions'), { recursive: true })
  for (const { n, rows, dir = HERE, title } of sessions) {
    mkdirSync(join(home, 'projects', dir), { recursive: true })
    const all = [
      { type: 'user', cwd: '/elsewhere' },
      { type: 'user', cwd: dir.replaceAll('-', '/') },
      ...rows,
      ...(title ? [{ type: 'ai-title', aiTitle: 'old', sessionId: id(n) }, { type: 'ai-title', aiTitle: title, sessionId: id(n) }] : []),
    ]
    writeFileSync(join(home, 'projects', dir, `${id(n)}.jsonl`), all.map(r => JSON.stringify(r)).join('\n') + '\n')
  }
  for (const [n, parent] of Object.entries(jobs)) {
    mkdirSync(join(home, 'jobs', n), { recursive: true })
    writeFileSync(join(home, 'jobs', n, 'state.json'), JSON.stringify({ sessionId: id(+n), forkParentSessionId: id(parent) }))
  }
  processes.forEach((p, i) => writeFileSync(join(home, 'sessions', `${i}.json`), JSON.stringify(p)))

  return home
}
const run = (home: string, ...args: string[]) => {
  const { stdout } = Bun.spawnSync(['bash', join(import.meta.dir, 'sessions.sh'), ...args], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: home },
  })

  return JSON.parse(stdout.toString())
}
const parents = (home: string) =>
  Object.fromEntries(
    run(home, 'family', HERE).sessions.map((s: { id: string; parent: string | null; kind: string | null }) => [
      Number(s.id.slice(0, 8)),
      s.parent && `${s.kind} of ${Number(s.parent.slice(0, 8))}`,
    ]),
  )

const base = [message('a', 1), message('b', 2)]

test('a /branch copy names its parent', () => {
  expect(parents(config([{ n: 1, rows: base }, { n: 2, rows: branched(1, base) }]))).toEqual({ 1: null, 2: 'branch of 1' })
})

test('a /fork copy is matched by its last copied message', () => {
  const home = config([
    { n: 1, rows: [...base, message('own', 9)] },
    { n: 2, rows: [notice(2, 3), ...base, message('new', 5)] },
  ])
  expect(parents(home)).toEqual({ 1: null, 2: 'fork of 1' })
})

test('a session id copied from before a /clear is not the parent', () => {
  const old = { session_id: id(9) }
  const rows = [message('a', 1, old), message('b', 2, old)]
  const home = config([
    { n: 9, rows: [message('z', 0, old)] },
    { n: 1, rows },
    { n: 2, rows: [notice(2, 3), ...rows] },
  ])
  expect(parents(home)).toEqual({ 1: null, 2: 'fork of 1' })
})

test('a /clear, which copies lines but leaves no marker, is no fork', () => {
  expect(parents(config([{ n: 1, rows: base }, { n: 2, rows: base }]))).toEqual({})
})

test('text about a fork in a message is not a marker', () => {
  const quote = { type: 'user', message: { content: `"forkedFrom":{"sessionId":"${id(1)}"} ${JSON.stringify(notice(1, 1))}` } }
  expect(parents(config([{ n: 1, rows: base }, { n: 2, rows: [quote] }]))).toEqual({})
})

test('a later /fork of the same session is not taken for the parent', () => {
  const home = config([
    { n: 1, rows: [...base, message('c', 4)] },
    { n: 2, rows: [notice(2, 3), ...base] },
    { n: 3, rows: [notice(3, 5), ...base, message('c', 4)] },
  ])
  expect(parents(home)).toEqual({ 1: null, 2: 'fork of 1', 3: 'fork of 1' })
})

test('forks nest, and a /fork of a branch belongs to the branch', () => {
  const branch = [...branched(1, base), message('c', 4)]
  const home = config([
    { n: 1, rows: base },
    { n: 2, rows: branch },
    { n: 3, rows: [notice(3, 5), ...branch, message('d', 6)] },
    { n: 4, rows: [notice(4, 7), ...branch, message('d', 6)] },
    { n: 5, rows: branched(3, [message('d', 6)]) },
  ])
  expect(parents(home)).toEqual({ 1: null, 2: 'branch of 1', 3: 'fork of 2', 4: 'fork of 3', 5: 'branch of 3' })
})

test('a /branch of a /fork, which copies the notice as a message, stays a branch', () => {
  const told = { ...message('told', 4), type: 'user', message: { content: notice(2, 3).content } }
  const home = config([
    { n: 1, rows: base },
    { n: 2, rows: [notice(2, 3), ...base, told] },
    { n: 3, rows: branched(2, [...base, told]) },
  ])
  expect(parents(home)).toEqual({ 1: null, 2: 'fork of 1', 3: 'branch of 2' })
})

test('a missing parent keeps the id a /branch names, and none for a /fork', () => {
  const home = config([
    { n: 2, rows: branched(1, base) },
    { n: 3, rows: [notice(3, 3), message('gone', 2)] },
  ])
  expect(parents(home)).toEqual({ 2: 'branch of 1' })
})

const derived = (self: number, ...from: [string, number][]) => ({
  type: 'derived-from',
  sessionId: id(self),
  sessions: from.map(([via, n]) => ({ via, id: id(n) })),
})
const inTree = (rows: Message[]) => rows.map(r => ({ parentUuid: null, ...r }))

test('a --fork-session copy names its parent in its latest record', () => {
  const home = config([
    { n: 1, rows: inTree(base) },
    { n: 2, rows: [derived(2, ['clear', 9]), ...inTree(base), derived(2, ['clear', 9], ['fork', 1], ['resume', 7])] },
  ])
  expect(parents(home)).toEqual({ 1: null, 2: 'branch of 1' })
})

test('a session started with /clear in a fork keeps the record, but is no fork', () => {
  const home = config([
    { n: 1, rows: inTree(base) },
    { n: 2, rows: [derived(2, ['fork', 1]), ...inTree(base)] },
    { n: 3, rows: [derived(3, ['clear', 2], ['fork', 1]), ...inTree([message('new', 9)])] },
    { n: 4, rows: [derived(4, ['clear', 5], ['fork', 8]), ...inTree([message('new2', 9)])] },
  ])
  expect(parents(home)).toEqual({ 1: null, 2: 'branch of 1' })
})

test('a /fork copy keeps a deleted parent that its job or its record names', () => {
  const home = config(
    [
      { n: 2, rows: [notice(2, 3), message('gone', 2)] },
      { n: 3, rows: [derived(3, ['branch', 8], ['background', 9]), notice(3, 3), ...branched(8, [message('gone2', 2)])] },
      { n: 4, rows: [message('no notice', 2)] },
    ],
    [],
    { 2: 1, 4: 1, 6: 1 },
  )
  expect(parents(home)).toEqual({ 2: 'fork of 1', 3: 'fork of 9', 4: 'fork of 1' })
})

test('each row has its latest title and the folder its project is named after', () => {
  const home = config([
    { n: 1, rows: base, title: 'First', dir: '-work-other' },
    { n: 2, rows: branched(1, base), title: 'Second' },
  ])
  const rows = run(home, 'family', HERE).sessions
  expect(rows.map((r: Record<string, unknown>) => [r.title, r.dir, r.folder])).toEqual([
    ['First', '-work-other', '/work/other'],
    ['Second', HERE, '/work/app'],
  ])
})

test('no transcripts at all is an empty list', () => {
  expect(run(join(root, 'none'), 'family', HERE)).toEqual({ sessions: [] })
})

const started = (pid: number) =>
  process.platform !== 'linux' ? '' : readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/.*\) /, '').split(' ')[19]

test('the session’s own process is the registered one, and never counts as another', () => {
  const home = config([{ n: 1, rows: base }])
  writeFileSync(
    join(home, 'sessions', `${process.pid}.json`),
    JSON.stringify({ pid: process.pid, sessionId: id(1), procStart: started(process.pid) }),
  )
  expect(run(home, 'pid')).toEqual({ pid: process.pid })
  expect(run(home, 'check', HERE, id(1))).toEqual({ exists: true, pid: null })
})

test.skipIf(process.platform !== 'linux')('only a live process with the same start time counts', () => {
  const home = config(
    [{ n: 1, rows: base }],
    [
      { pid: process.pid, sessionId: id(1), procStart: started(process.pid) },
      { pid: process.pid, sessionId: id(2), procStart: '1' },
      { pid: 999999999, sessionId: id(3), procStart: '1' },
    ],
  )
  expect(run(home, 'check', HERE, id(1))).toEqual({ exists: true, pid: process.pid })
  expect(run(home, 'check', HERE, id(2))).toEqual({ exists: false, pid: null })
  expect(run(home, 'check', HERE, id(3))).toEqual({ exists: false, pid: null })
})
