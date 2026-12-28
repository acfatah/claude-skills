// Redraws an ASCII diagram with Unicode box-drawing glyphs, one cell for one
// cell, so the columns never move. No engine imports, so a test can run it
// alone.
//
// Only lines change: `-` runs, `=` box edges, `|`, `+` junctions, a
// backtick tree corner and the arrowheads on a line. Each junction takes its glyph from its
// neighbours. Text is left as written: a `-` or `+` that touches a letter or
// a digit, such as `formal-letter`, `x->y` or `C++`, is not a line. A label
// set inside a line is the one exception: in `--no-->` the dashes on both
// sides of `no` are line, and a `v` under `yes` under a `|` is an arrowhead.

// Up, down, left, right: which neighbours a cell joins.
type Joins = { u: boolean; d: boolean; l: boolean; r: boolean }

const GLYPH: Record<string, string> = {
  udlr: '┼',
  udl: '┤',
  udr: '├',
  ulr: '┴',
  dlr: '┬',
  ud: '│',
  lr: '─',
  ul: '┘',
  ur: '└',
  dl: '┐',
  dr: '┌',
  u: '│',
  d: '│',
  l: '─',
  r: '─',
}

// A `+` or `|` beside a `=` edge: a double horizontal line on a single
// vertical one, as in `+====+`.
const DOUBLE: Record<string, string> = {
  udlr: '╪',
  udl: '╡',
  udr: '╞',
  ulr: '╧',
  dlr: '╤',
  ud: '│',
  lr: '═',
  ul: '╛',
  ur: '╘',
  dl: '╕',
  dr: '╒',
  u: '│',
  d: '│',
  l: '═',
  r: '═',
}

const ALNUM = /[\p{L}\p{N}_]/u

const glyph = (j: Joins, double = false) =>
  (double ? DOUBLE : GLYPH)[`${j.u ? 'u' : ''}${j.d ? 'd' : ''}${j.l ? 'l' : ''}${j.r ? 'r' : ''}`]

// UML tokens, each turned into a plain line cell before the line pass and
// drawn as its own glyph after it: `<|--` and `--|>` end in a hollow
// triangle, `..` is a dashed line, `o--` and `#--` start with a hollow or
// solid diamond, and `/_\` over a vertical line is its triangle. A `:` run
// that joins a line is a dashed vertical. `force` draws the glyph whenever
// the cell joins a line, junction or not.
type Swap = { glyph: string; force?: boolean }

const umlTokens = (orig: string[][], isWord: (ch: string) => boolean) => {
  // A `:` beside a letter, a digit, a dash or an `=` is text: `a: b`,
  // `12:30`, and a table's `:-` alignment marks.
  const side = (ch: string) => isWord(ch) || ch === '-' || ch === '='
  const rows = orig.map(row => [...row])
  const swaps = new Map<string, Swap>()
  const key = (r: number, c: number) => `${r}:${c}`
  const at = (r: number, c: number) => rows[r]?.[c] ?? ' '
  const set = (r: number, c: number, work: string, glyph: string, force = false) => {
    rows[r]![c] = work
    swaps.set(key(r, c), { glyph, force })
  }
  const vertical = (ch: string) => ch === '|' || ch === '+' || ch === ':'

  rows.forEach((row, r) => {
    // A run of two dots or more that ends in an arrowhead, a triangle or
    // a corner: `..>`, `<..`, `..|>`, `<|..`, `+....+`.
    for (let c = 0; c < row.length; ) {
      if (row[c] !== '.') {
        c++
        continue
      }
      let end = c
      while (row[end] === '.') end++
      const before = at(r, c - 1)
      const after = at(r, end)
      const ends =
        after === '>' || after === '+' || (after === '|' && at(r, end + 1) === '>') ||
        before === '<' || before === '+' || (before === '|' && at(r, c - 2) === '<')
      if (end - c >= 2 && ends) for (let x = c; x < end; x++) set(r, x, '-', '╌')
      c = end
    }
    row.forEach((ch, c) => {
      const dash = (x: number) => at(r, x) === '-'
      const style = (x: number) => swaps.get(key(r, x))?.glyph ?? '─'
      // `<|` before a line and `|>` after one.
      if (ch === '|' && at(r, c - 1) === '<' && dash(c + 1)) {
        set(r, c, '-', style(c + 1))
        swaps.set(key(r, c - 1), { glyph: '◁' })
      } else if (ch === '|' && at(r, c + 1) === '>' && dash(c - 1)) {
        set(r, c, '-', style(c - 1))
        swaps.set(key(r, c + 1), { glyph: '▷' })
      }
      // `o--`, `--o`, `#--` and `--#`, with no letter beyond the diamond.
      const diamond = ch === 'o' ? '◇' : ch === '#' ? '◆' : ''
      if (diamond && ((dash(c + 1) && !isWord(at(r, c - 1))) || (dash(c - 1) && !isWord(at(r, c + 1))))) {
        set(r, c, '-', diamond)
      }
    })
  })

  // A dashed bus: a run of two dots or more, touching no letter at either
  // end, that a `:` line meets from above or below, where that `:` run
  // reaches a line at its far end. The dots become `╌`, and each meeting
  // cell a junction, as in a polymorphic link fanned out to its targets.
  const colonAt = (r: number, c: number) =>
    orig[r]?.[c] === ':' && !side(orig[r]?.[c - 1] ?? ' ') && !side(orig[r]?.[c + 1] ?? ' ')
  const lineEnd = (ch: string) => ch === '|' || ch === '+' || ch === '^' || ch === 'v'
  const reaches = (r: number, c: number, step: number) => {
    let y = r
    while (colonAt(y, c)) y += step

    return y !== r && lineEnd(orig[y]?.[c] ?? ' ')
  }
  orig.forEach((row, r) => {
    for (let c = 0; c < row.length; ) {
      if (row[c] !== '.' || swaps.has(key(r, c))) {
        c++
        continue
      }
      let end = c
      while (row[end] === '.') end++
      const meets: number[] = []
      for (let x = c; x < end; x++) if (reaches(r - 1, x, -1) || reaches(r + 1, x, 1)) meets.push(x)
      if (end - c >= 2 && meets.length > 0 && !isWord(at(r, c - 1)) && !isWord(at(r, end))) {
        for (let x = c; x < end; x++) {
          if (meets.includes(x)) rows[r]![x] = '+'
          else set(r, x, '-', '╌')
        }
      }
      c = end
    }
  })

  // Down: a diamond on a vertical line, and `/_\` over one.
  rows.forEach((row, r) => {
    row.forEach((ch, c) => {
      const lone = !isWord(at(r, c - 1)) && !isWord(at(r, c + 1))
      const diamond = ch === 'o' ? '◇' : ch === '#' ? '◆' : ''
      if (diamond && lone && (vertical(orig[r - 1]?.[c] ?? ' ') || vertical(orig[r + 1]?.[c] ?? ' '))) {
        set(r, c, '|', diamond, true)
      }
      if (
        ch === '_' && at(r, c - 1) === '/' && at(r, c + 1) === '\\' &&
        !isWord(at(r, c - 2)) && !isWord(at(r, c + 2)) && vertical(orig[r + 1]?.[c] ?? ' ')
      ) {
        set(r, c, '^', '△', true)
        set(r, c - 1, ' ', ' ', true)
        set(r, c + 1, ' ', ' ', true)
      }
    })
  })

  // A run of `:` down a column, touching no letter, that meets a line or a
  // marker at one end.
  const joins = (r: number, c: number) => {
    const ch = at(r, c)
    return ch === '|' || ch === '+' || ch === '^' || ch === 'v'
  }
  const colon = (r: number, c: number) => at(r, c) === ':' && !side(at(r, c - 1)) && !side(at(r, c + 1))
  const width = Math.max(0, ...rows.map(row => row.length))
  for (let c = 0; c < width; c++) {
    for (let r = 0; r < rows.length; ) {
      if (!colon(r, c)) {
        r++
        continue
      }
      let end = r
      while (colon(end, c)) end++
      if (joins(r - 1, c) || joins(end, c)) for (let y = r; y < end; y++) set(y, c, '|', '╎')
      r = end
    }
  }

  return { rows, swaps }
}

export const toUnicode = (text: string): string => {
  const isWord = (ch: string) => ALNUM.test(ch)
  const orig = text.split('\n').map(l => [...l])
  const { rows, swaps } = umlTokens(orig, isWord)
  const at = (r: number, c: number) => rows[r]?.[c] ?? ' '

  // Cells on a horizontal line: a run of `-`, `=` and `+`, with an optional
  // `<` before it and `>` after it, that has two dashes, a `+` or an
  // arrowhead, and touches no letter or digit at either end. A run with a
  // `=` needs a `+` as well, so `a == b` and `==>` stay text.
  const line = rows.map(row => row.map(() => false))
  // A label inside a line, `--no-->`, `<--yes--` or `--tool call-->`: words
  // with one space between them, two dashes or more on each side, an
  // arrowhead at one end at least, and no letter or digit beyond either
  // end. Without the arrowhead, `--force--` is text.
  const LABELLED =
    /(?<![\p{L}\p{N}_])(<?-{2,})[\p{L}\p{N}_]+(?: [\p{L}\p{N}_]+)*(-{2,}>?)(?![\p{L}\p{N}_])/gu
  rows.forEach((row, r) => {
    const cells = row.join('')
    for (const m of cells.matchAll(LABELLED)) {
      if (!m[1]!.startsWith('<') && !m[2]!.endsWith('>')) continue
      // Count in code points, as the rows do.
      const start = [...cells.slice(0, m.index)].length
      const left = m[1]!.length
      const right = m[2]!.length
      const end = start + [...m[0]].length
      for (let c = start; c < start + left; c++) line[r]![c] = true
      for (let c = end - right; c < end; c++) line[r]![c] = true
    }
  })
  rows.forEach((row, r) => {
    let c = 0
    while (c < row.length) {
      if (row[c] !== '-' && row[c] !== '=' && row[c] !== '+' && row[c] !== '<') {
        c++
        continue
      }
      let start = c
      let end = c
      if (row[end] === '<') end++
      while (row[end] === '-' || row[end] === '=' || row[end] === '+') end++
      if (row[end] === '>') end++
      // A lone `<` or `>` with no dash is text, as is a run of `+` alone.
      const run = row.slice(start, end).join('')
      const dashes = run.split('-').length - 1
      const equals = run.split('=').length - 1
      const arrow = run.startsWith('<') || run.endsWith('>')
      const ok =
        (equals > 0 ? run.includes('+') : dashes > 0 && (dashes >= 2 || run.includes('+') || arrow)) &&
        !isWord(at(r, start - 1)) &&
        !isWord(at(r, end))
      if (ok) for (; start < end; start++) line[r]![start] = true
      c = Math.max(end, c + 1)
    }
  })

  const onLine = (r: number, c: number) => line[r]?.[c] === true
  // `^` and `v` are arrowheads when they sit on a vertical line and touch no
  // letter or digit beside them.
  const loneLetter = (r: number, c: number) => !isWord(at(r, c - 1)) && !isWord(at(r, c + 1))
  // A label may sit between the arrowhead and its line, as `yes` does in
  // `|`, `yes`, `v`.
  const stroke = (r: number, c: number) => at(r, c) === '|' || at(r, c) === '+'
  const strokeNext = (r: number, c: number, step: number) =>
    stroke(r + step, c) || (isWord(at(r + step, c)) && stroke(r + 2 * step, c))
  const upArrow = (r: number, c: number) => at(r, c) === '^' && loneLetter(r, c) && strokeNext(r, c, 1)
  const downArrow = (r: number, c: number) => at(r, c) === 'v' && loneLetter(r, c) && strokeNext(r, c, -1)
  // A neighbour that carries a vertical line into this cell.
  const joinsUp = (r: number, c: number) => {
    const ch = at(r - 1, c)

    return ch === '|' || ch === '+' || upArrow(r - 1, c)
  }
  const joinsDown = (r: number, c: number) => {
    const ch = at(r + 1, c)
    // A tree's last corner, `` `-- ``, joins up; any other backtick is text.
    const corner = ch === '`' && joinsRight(r + 1, c)

    return ch === '|' || ch === '+' || corner || downArrow(r + 1, c)
  }
  const joinsLeft = (r: number, c: number) => onLine(r, c - 1) && at(r, c - 1) !== '>'
  const joinsRight = (r: number, c: number) => onLine(r, c + 1) && at(r, c + 1) !== '<'
  // A junction beside a `=` on a line takes the double glyph.
  const double = (r: number, c: number) =>
    (onLine(r, c - 1) && at(r, c - 1) === '=') || (onLine(r, c + 1) && at(r, c + 1) === '=')

  const draw = (ch: string, r: number, c: number): string => {
    if (ch === '-') return onLine(r, c) ? '─' : ch
    if (ch === '=') return onLine(r, c) ? '═' : ch
    if (ch === '>') return onLine(r, c) ? '▶' : ch
    if (ch === '<') return onLine(r, c) ? '◀' : ch
    if (ch === '^') return upArrow(r, c) ? '▲' : ch
    if (ch === 'v') return downArrow(r, c) ? '▼' : ch
    // A `|` is a whole vertical stroke, so `|--` is `├──` even at the
    // top or bottom of a tree; a tree's last corner is `` `-- `` or
    // `+--`.
    if (ch === '|') return glyph({ u: true, d: true, l: joinsLeft(r, c), r: joinsRight(r, c) }, double(r, c)) ?? ch
    if (ch === '+') {
      const h = onLine(r, c)
      const j = { u: joinsUp(r, c), d: joinsDown(r, c), l: h && joinsLeft(r, c), r: h && joinsRight(r, c) }
      const sides = [j.u, j.d, j.l, j.r].filter(Boolean).length
      const dbl = double(r, c)
      if (sides >= 2) return glyph(j, dbl) ?? ch
      // The end of a bare line, `+---+`, is still line; a `+` that
      // joins nothing, or only one vertical side, is text: `a + b`.

      return h && (j.l || j.r) ? (dbl ? '═' : '─') : ch
    }
    // A backtick before a line is a tree's last corner: `` `-- ``.
    if (ch === '`' && joinsRight(r, c)) return '└'

    return ch
  }

  return rows
    .map((row, r) =>
      row
        .map((ch, c) => {
          const out = draw(ch, r, c)
          const swap = swaps.get(`${r}:${c}`)
          // A cell the line pass left as text keeps what was written.
          if (out === ch && ch !== ' ') return orig[r]![c]!
          if (!swap) return out
          if (swap.force || out === '─' || out === '│' || out === '▶' || out === '◀') return swap.glyph

          return out
        })
        .join(''),
    )
    .join('\n')
}
