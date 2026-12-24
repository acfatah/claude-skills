import { expect, test } from 'claude-code/testing'

import { family } from './family'
import type { Session } from './family'

const s = (id: string, parent: string | null = null): Session => ({
  id,
  parent,
  kind: parent ? 'branch' : null,
  dir: '-work',
  folder: '/work',
  title: id,
  pid: null,
})
const ids = (f: ReturnType<typeof family>) => f.rows.map(r => `${'>'.repeat(r.rails.length)}${r.id}`)

// a -> b -> c, a -> d, and an unrelated x -> y.
const ALL = [s('a'), s('b', 'a'), s('c', 'b'), s('d', 'a'), s('x'), s('y', 'x')]

test('a session in no family has no parent and no forks', () => {
  const f = family(ALL, 'lone')
  expect([f.parentId, f.forks, ids(f)]).toEqual([undefined, 0, ['lone']])
})

test('every member sees the same tree', () => {
  for (const self of ['a', 'b', 'c', 'd']) expect(ids(family(ALL, self))).toEqual(['a', '>b', '>>c', '>d'])
})

test('forks leave out the current session and the original', () => {
  expect(['a', 'b', 'c', 'd'].map(self => family(ALL, self).forks)).toEqual([3, 2, 2, 2])
  expect(family(ALL, 'y').forks).toBe(0)
})

test('a parent whose transcript is gone still heads the tree', () => {
  const f = family([s('b', 'gone'), s('c', 'gone')], 'b')
  expect([f.parentId, f.parent, f.original, f.forks]).toEqual(['gone', undefined, 'gone', 1])
  expect(ids(f)).toEqual(['gone', '>b', '>c'])
})

test('a cycle ends', () => {
  const f = family([s('a', 'b'), s('b', 'a')], 'a')
  expect(f.rows.length).toBe(2)
})
