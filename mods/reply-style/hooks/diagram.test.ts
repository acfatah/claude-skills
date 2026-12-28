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

test('a + right above a backtick corner joins down to it', () => {
  expect(draw('Claude', '  +-> a', '  +-> b', '  `-> c')).toEqual(['Claude', '  ┌─▶ a', '  ├─▶ b', '  └─▶ c'])
  expect(draw('script', '  +-> 1: a', '  `-> 2: b')).toEqual(['script', '  ┌─▶ 1: a', '  └─▶ 2: b'])
  expect(draw('root', '|', '+-- a', '`-- b')).toEqual(['root', '│', '├── a', '└── b'])
  // A backtick that starts no line is text, so nothing joins down to it.
  expect(draw('|', '+-- a', '`code`')).toEqual(['│', '└── a', '`code`'])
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

test('a label of several words inside a line', () => {
  expect(draw('LLM --tool call--> API --data--> LLM')).toEqual([
    'LLM ──tool call──▶ API ──data──▶ LLM',
  ])
  expect(draw('a <--on retry-- b')).toEqual(['a ◀──on retry── b'])
  // Without an arrowhead, or with two spaces between words, it stays text.
  for (const text of ['run --dry run-- now', 'a --tool  call--> b']) {
    expect(toUnicode(text)).toBe(text)
  }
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

test('UML: inheritance and realization end in a hollow triangle', () => {
  expect(draw('Child --|> Parent', 'Parent <|-- Child')).toEqual(['Child ───▷ Parent', 'Parent ◁─── Child'])
  expect(draw('Impl ..|> Iface', 'Iface <|.. Impl')).toEqual(['Impl ╌╌╌▷ Iface', 'Iface ◁╌╌╌ Impl'])
  expect(draw('  /_\\', '   |', '+--+--+', '| Base|')).toEqual(['   △ ', '   │', '┌──┴──┐', '│ Base│'])
  expect(draw(' /_\\', '  :', '  :')).toEqual(['  △ ', '  ╎', '  ╎'])
})

test('UML: aggregation and composition diamonds, across and down', () => {
  expect(draw('Team o-- Player', 'Order #-- Line', 'a --o b', 'c --# d')).toEqual([
    'Team ◇── Player',
    'Order ◆── Line',
    'a ──◇ b',
    'c ──◆ d',
  ])
  expect(draw('+---+', '| a |', '+-+-+', '  #', '  |', '  o')).toEqual(['┌───┐', '│ a │', '└─┬─┘', '  ◆', '  │', '  ◇'])
})

test('UML: dependency is a dotted line with an arrowhead', () => {
  expect(draw('a ..> b <.. c')).toEqual(['a ╌╌▶ b ◀╌╌ c'])
  expect(draw('+---+', '| a |', '+-+-+', '  :', '  :', '  v')).toEqual(['┌───┐', '│ a │', '└─┬─┘', '  ╎', '  ╎', '  ▼'])
})

test('UML: multiplicities and keys stay text', () => {
  expect(draw('users 1 ----- * memo', '0..1 1..* x--o')).toEqual(['users 1 ───── * memo', '0..1 1..* x--o'])
})

test('UML look-alikes in text are left as written', () => {
  const text = [
    'go-to o-ring C#-dev a#b wait... 0..1 x..>y',
    'key : value',
    'key : value',
    'path/_\\x  #1 o clock',
  ].join('\n')
  expect(toUnicode(text)).toBe(text)
})

test('UML tokens keep every column in place', () => {
  const text = 'A <|-- B\nC ..|> D\n /_\\\n  :\n  #\n  |\n  o'
  expect(toUnicode(text).split('\n').map(l => [...l].length)).toEqual(text.split('\n').map(l => l.length))
})

test('UML: a dotted bus that : lines meet is a line, with junctions', () => {
  expect(
    draw('   | c |', '   +-+-+', '     : *', '  .........', '  :       :', '  : 1     : 1', '+-+-+   +-+-+', '| a |   | b |'),
  ).toEqual([
    '   │ c │',
    '   └─┬─┘',
    '     ╎ *',
    '  ┌╌╌┴╌╌╌╌┐',
    '  ╎       ╎',
    '  ╎ 1     ╎ 1',
    '┌─┴─┐   ┌─┴─┐',
    '│ a │   │ b │',
  ])
  const text = 'wait...\n0..1 x\n:\n... a\nb ...: c'
  expect(toUnicode(text)).toBe(text)
  expect(draw('| :- | -: |', '| a  | b  |')).toEqual(['│ :- │ -: │', '│ a  │ b  │'])
})
