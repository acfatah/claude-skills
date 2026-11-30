import { expect, test } from 'claude-code/testing'

import { toUnicode } from './diagram'

const draw = (...lines: string[]) => toUnicode(lines.join('\n')).split('\n')

test('a box with an arrow to another box', () => {
  expect(draw('+---+     +---+', '| a | --> | b |', '+---+     +-+-+', '            |', '            v')).toEqual([
    '┌───┐     ┌───┐',
    '│ a │ ──▶ │ b │',
    '└───┘     └─┬─┘',
    '            │',
    '            ▼',
  ])
})

test('trees drawn with +--, |-- and `--', () => {
  expect(draw('root', '  |', '  +-- one', '  |', '  +-- two')).toEqual(['root', '  │', '  ├── one', '  │', '  └── two'])
  expect(draw('src/', '|-- a.ts', '|   `-- b.ts', '`-- c.ts')).toEqual(['src/', '├── a.ts', '│   └── b.ts', '└── c.ts'])
})

test('arrows on a line, either way and up', () => {
  expect(draw('a -> b <-- c')).toEqual(['a ─▶ b ◀── c'])
  expect(draw('  ^', '  |', '  +--')).toEqual(['  ▲', '  │', '  └──'])
})

test('text in labels is left as written', () => {
  const text = 'feat/formal-letter(-data) x->y C++ a + b --force 3-5 very ^top a - b'
  expect(toUnicode(text)).toBe(text)
})

test('a bare line loses its plus signs, and widths never change', () => {
  expect(toUnicode('+-----+')).toBe('───────')
  const text = '+--+\n|  |\n+--+ -> x'
  const out = toUnicode(text)
  expect(out.split('\n').map(l => [...l].length)).toEqual(text.split('\n').map(l => l.length))
})

test('unicode already in the block, and = lines, stay as they are', () => {
  expect(toUnicode('┌─┐ ==> a')).toBe('┌─┐ ==> a')
})

test('a label inside a line, across and down', () => {
  expect(
    draw(
      'agent --> needs human? --no--> continue',
      '              |',
      '             yes',
      '              v',
      '  ^',
      ' up',
      '  |',
    ),
  ).toEqual([
    'agent ──▶ needs human? ──no──▶ continue',
    '              │',
    '             yes',
    '              ▼',
    '  ▲',
    ' up',
    '  │',
  ])
  expect(draw('a <--yes-- b')).toEqual(['a ◀──yes── b'])
})

test('a word between dashes that is not inside a line stays text', () => {
  const text = 'x--no-->y --force-- a-b-c --dry-run'
  expect(toUnicode(text)).toBe(text)
  expect(toUnicode('word\n v')).toBe('word\n v')
})

test('a box with = edges draws double lines on single sides', () => {
  expect(draw('+=====+', '| gate|', '+==+==+', '   v', '+-----+', '| next|')).toEqual([
    '╒═════╕',
    '│ gate│',
    '╘══╤══╛',
    '   ▼',
    '┌─────┐',
    '│ next│',
  ])
  expect(draw('|==+==|', '   |')).toEqual(['╞══╤══╡', '   │'])
})

test('= without a + is text', () => {
  const text = 'a == b, x=1, ==> c, ===='
  expect(toUnicode(text)).toBe(text)
})
