# reply-style

A Claude Code mod that redraws parts of Claude's terminal replies in the
style of [glow](https://github.com/charmbracelet/glow). Each part is a
feature you can turn on or off on its own:

- **Tables:** one rule under the header, `│` between columns, no outer box
  and no rules between rows. Inline code in a cell is red on grey (`203` on
  `236`), and bold stays bold.
- **Bullets:** unordered list items start with `•` instead of `-`, nested
  ones indented 2 columns per level, and wrapped lines line up under the
  item's text.
- **Headings:** glow's shapes in the terminal's default colour, bold: `#`
  with a space each side, `##` as `█ Title` over a dim 75-column rule, like
  a table's rules, `###` as `▌ Title`, and `####` as `│ Title`, not bold.
  Deeper levels are bold alone. A heading too long for one line wraps under
  its first word, with the prefix repeated on every line. A heading right
  under a rule keeps no blank line between them.
- **Rules:** a `---`, `***` or `___` line is kept as written and drawn dim.
- **Width:** in a reply the mod draws, prose wraps at 75 columns from the
  text column, as in replies the built-in renderer draws, or at the
  terminal's width when that is narrower. Paragraphs, bullet text,
  headings, quotes and ordered lists are capped; code blocks and tables
  keep the full width, boxed tables left to the built-in renderer
  included, along with the prose around them. A reply with a quote is
  always drawn, so the quote is capped even when nothing else in the
  reply changes. Soft line breaks in prose are joined first, as markdown
  reads them, so a paragraph wrapped by hand wraps once, at the cap, and
  no word is left alone on a line. A reply with a soft line break is
  always drawn too.
- **Diagrams:** a code block fenced as ```` ```diagram ```` is redrawn
  with Unicode lines, one cell for one cell, so the columns never move:
  `-` runs become `─`, `|` becomes `│`, each `+` and the `` ` `` of a
  `` `-- `` takes the corner or junction its neighbours call for (`┌`,
  `├`, `┼`, `└`), and `>`, `<`, `^` and `v` on a line become `▶ ◀ ▲ ▼`.
  A box edge drawn with `=`, as in `+====+`, becomes a double line on
  single sides: `╒═══╕`, `╘═╤═╛`. UML tokens get their own glyphs:
  `--|>` and `<|--` end in `▷` and `◁`, `/_\` over a vertical line is
  `△`, `o--` and `#--` start with `◇` and `◆`, a run of dots such as `..>`
  becomes `╌╌▶`, a `:` run that joins a line becomes `╎`, and a dot run
  that such `:` lines meet becomes a dashed bus. It is drawn
  as a `text` code block.

Replies the mod has nothing to change in are left to the built-in renderer.

A table before, with the built-in renderer:

```
┌────────┬──────────┐
│ Option │ Cost     │
├────────┼──────────┤
│ A      │ uses dev │
├────────┼──────────┤
│ B      │ none     │
└────────┴──────────┘
```

After, with the mod:

```
Option │ Cost
───────┼─────────
A      │ uses dev
B      │ none
```

A list before, then after:

```
- First point, long enough to
  wrap onto a second line
  - A nested point
```

```
• First point, long enough to
  wrap onto a second line
  • A nested point
```

Headings, as Claude writes them, then as the mod draws them (the rule is
75 columns, shortened here):

```
## Top level

### Subsection
```

```
█ Top level
──────────────────────────────

▌ Subsection
```

A diagram as Claude writes it, then as the mod draws it:

````
```diagram
+--------+     +--------+
| client | --> | server |
+--------+     +---+----+
                   |
                   v
```
````

```
┌────────┐     ┌────────┐
│ client │ ──▶ │ server │
└────────┘     └───┬────┘
                   │
                   ▼
```

## What it is

- **A terminal display change.** It hooks the `AssistantMessage` render on
  the terminal surface only, and only for replies with a part it
  changes: a table, a bullet list, a heading, a rule or a diagram fence.
- **Display only.** The stored message and what the model sees are
  unchanged; the mod redraws the text it is given.
- **Shorter tables.** Measured on one machine, a table takes about 25-33%
  fewer rows than the boxed version at 80 to 100 columns.
- **Fast.** Measured on one machine, offline, across runs: a 3-row table
  took 0.02-0.06 ms to lay out, a 40-row table 0.23-0.62 ms, and a 30-item
  nested list 0.08-0.15 ms. Live in a session, a table render averaged
  1.1 ms, with a 3 ms maximum; that was measured before bullets, headings
  and rules were added.
- **Switchable.** `/reply-style tables off` hands tables back to the
  built-in renderer without unloading the mod; `/reply-style off` does it
  for every feature. `/reply-style width off` lets prose run the full
  width again.

## What it is not

- **Not a theme.** It changes only its features' parts; prose, ordered
  lists, quotes and code blocks go through Claude Code's own markdown
  renderer.
- **Not a diagram drawer.** It converts the lines Claude drew; it does
  not lay out a diagram, and it never changes a fence with another
  label, such as ```` ```text ````.
- **Not for setext headings.** A heading underlined with `===` or `---` is
  left to the built-in renderer; only `#` headings are drawn.
- **Not a list renderer for every list.** Bullets nested under an ordered
  (`1.`) item stay with that item, so the built-in renderer draws them with
  `-`.
- **Not a markdown renderer for cells.** Only `**bold**` and `` `code` ``
  are styled inside a cell; everything else is shown as written.
- **Not for other surfaces.** The desktop app, the web app and IDE
  extensions keep their own tables, lists, headings and rules.

## When not to use

- **Your tables hold wide characters** (CJK text, emoji) → keep the
  built-in renderer. The mod counts characters, not terminal columns, so
  those columns come out misaligned.
- **Your cells hold links or italics** → keep the built-in renderer. The
  mod shows `[text](url)` and `*text*` as raw markdown.
- **You want boxed tables** → run `/reply-style tables off`.
- **You want `-` bullets back** → run `/reply-style bullets off`.
- **You want the built-in headings or rules** → run
  `/reply-style headings off` or `/reply-style rules off`.
- **You want prose to use the whole width** → run
  `/reply-style width off`.
- **You want diagrams kept in ASCII** → run
  `/reply-style diagrams off`.

**Negative example:** a reply that compares CJK place names with emoji
status icons in a table will not line up with this mod; turn it off with
`/reply-style tables off` for that session.

## Install

The mod needs Claude Code 2.1.326 or later. The mod API is early access,
so a later Claude Code may change it.

Clone the repo, then start Claude Code with the mod's folder:

```bash
git clone https://github.com/acfatah/claude-skills.git
claude --plugin-dir <clone>/mods/reply-style
```

To load it in every session, set `CLAUDE_CODE_PLUGIN_DIRS` in the `env`
block of `~/.claude/settings.json`, inside the existing top-level object:

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "<clone>/mods/reply-style"
  }
}
```

The skills CLI (`bunx skills add`) does not install mods, and there is no
marketplace entry yet, so `/plugin install` does not find it.

## Usage

### How it loads

- **Automatically.** Once the folder is loaded, every terminal reply with a
  markdown table or a bullet list is drawn by the mod. Since most replies
  have bullets, that is most replies. There is nothing to ask for.
- **Only when needed.** A reply with nothing to change, or with tables and
  bullets only inside code fences, goes to the built-in renderer
  unchanged. With `width` on, a quote or a soft line break in prose is
  something to change.
- **Nothing asks back.** The mod has no prompts and no settings file.

### The `/reply-style` command

- **`/reply-style`:** shows which features are on, and stats for this
  load: message renders seen, renders drawn by the mod, tables, bullet
  lists, headings, rules and diagrams drawn, table rows compact against an estimate
  for boxed, and hook time per drawn render (average and maximum).
- **`/reply-style <feature> off`** and **`/reply-style <feature> on`:**
  turn one feature off or on, where `<feature>` is `tables`, `bullets`,
  `headings`, `rules`, `width` or `diagrams`. New and redrawn replies follow the
  switch.
- **`/reply-style width off`:** lets prose in replies the mod draws run
  the full terminal width and keep its line breaks as written; `width on`
  caps it at 75 columns and joins soft line breaks again.
- **`/reply-style off`** and **`/reply-style on`:** turn every feature off
  or on.
- **`/reply-style reset`:** sets the stats back to zero.
- **Anything else** shows the usage line.

### Example prompts

- **See it:** "Compare SQLite, Postgres and DuckDB in a table: setup,
  concurrency, best fit."
- **Check it:** `/reply-style` after a few table replies, to see the rows
  saved and the render time.
- **See bullets:** "List three tradeoffs of SQLite, with a nested example
  under each."
- **See headings:** "Explain git rebase, with a section for each step."
- **See a diagram:** "Draw the request flow from browser to database as
  a diagram." Claude labels the fence `diagram` when your CLAUDE.md asks
  it to; see Gotchas.
- **See UML:** "Draw the notifier interface and its two classes as a
  class diagram." The `unicode-diagrams` skill holds the tokens.
- **Switch:** `/reply-style tables off`, then ask for the same table again
  to compare with the built-in renderer; `/reply-style bullets off` does
  the same for lists.
- **Start over:** `/reply-style reset` before a test run.

### Known limitations

These are limits of Claude Code's mod API, not choices of the mod. They
were checked against Claude Code 2.1.336 and can change in a later
release; check again after an update, and remove an entry once Claude
Code supports it.

#### `/btw` answers

Answers to `/btw` side questions are drawn by the built-in renderer, so
their tables are boxed and their bullets are `-`. The mod cannot draw
them until Claude Code offers a render hook for them.

- **One hook.** The mod draws replies from one hook,
  `on('ui.render', { component: 'AssistantMessage' }, …)` in
  [`hooks/register.tsx`](hooks/register.tsx).
- **Transcript only.** The mod API types define `AssistantMessage` as
  "one block of an assistant reply in the transcript". Claude Code writes
  those types to `.claude-plugin/types/claude-code/index.d.ts` in the
  mod's folder, which git ignores.
- **No hook for the panel.** A `/btw` answer is drawn in its own panel,
  outside the transcript. No component in the API's `RenderComponent`
  list covers that panel, so no `ui.render` hook fires for it. The types
  name `/btw` only for its fork, its tool list and session swaps, never
  for drawing.
- **Check it yourself.** Run `/reply-style reset`, ask a `/btw` question
  whose answer has a table, then run `/reply-style`: "Message renders
  seen" stays at 0, and the table is boxed.
- **What would fix it.** Claude Code raising `AssistantMessage` for the
  `/btw` answer, or adding a render component for its panel. The mod
  could then hook it as it hooks replies, and this entry would go.
- **Why not a mod command.** A slash command of the mod's own could print
  its answer as `CommandOutput`, which the mod can hook. That output is a
  transcript row the model reads, though, which defeats the point of
  `/btw` staying out of the conversation.

### Checks

Run these from the repo root after a change:

```bash
claude plugin validate mods/reply-style
claude plugin test mods/reply-style
bun mods/reply-style/bench/table.bench.ts
```

- **`validate`** type-checks the hooks module. It warns that the mod has
  no icon; that is expected.
- **`test`** runs four files. `hooks/register.test.tsx` checks that a
  reply with a table, bullets, headings or a rule is drawn by the mod,
  that one with none of them is left to the built-in renderer, that
  prose is capped at 75 columns while code and boxed tables are not, and
  that prose wrapped by hand is joined. `hooks/segment.test.ts` checks
  how a reply is split: nested and wrapped items, heading levels, rules
  and setext headings, code fences, diagram fences, ordered lists, table
  delimiter rows, which line breaks are joined, and each switch.
  `hooks/diagram.test.ts` checks the ASCII to Unicode conversion: boxes,
  `=` box edges, arrows, trees, UML triangles, diamonds and dashed lines,
  labels and look-alikes left as text, and that widths never change.
  `hooks/command.test.ts` checks the command's arguments.
- **The benchmark** prints the time per render for a 3-row table, a 40-row
  table, a 30-item nested list and a reply with neither, then the rows
  saved at 100, 80 and 60 columns, and a sample table.

Gotchas:

- **`/btw` answers stay unstyled.** Claude Code draws them outside the
  transcript, where the mod has no hook; see
  [Known limitations](#known-limitations).
- **Column widths are simple.** Columns that fit keep their natural width,
  and the rest share what is left evenly, so a long column can wrap more
  than it needs to.
- **Wide characters misalign.** Widths count characters, so CJK text and
  emoji push a row out of line.
- **Only bold and code are styled in cells.** Links, italics and
  strikethrough show as raw markdown.
- **Stats reset on reload.** They live in memory for the current load of
  the mod; a restart or reload starts them at zero.
- **Tables drawn counts repeats.** It counts per render, so a reply that
  streams in is counted each time it redraws.
- **Its own bullet and gaps.** For a reply it draws, the mod draws the
  `●` bullet and the blank lines between parts itself, so spacing can
  differ a little from a reply the built-in renderer draws.
- **A bug shows in most replies.** Bullets and headings put most replies
  through the mod, so a mistake in its code shows nearly everywhere.
  Turning the feature off, such as `/reply-style bullets off`, is the way
  out until it is fixed.
- **A `---` right under text is a heading.** Markdown reads it as a setext
  underline, so the line above becomes a heading. Put a blank line before
  a rule.
- **Heading text styles code only.** Inline code in a heading is red on
  grey, and `**` markers are dropped, since the heading is bold already.
  Italics and links in a heading show as raw markdown.
- **Heading colours are set in code.** `HEAD_COLOR` in
  `hooks/register.tsx` holds a `color` and `backgroundColor` per level,
  all empty for now; the h2 rule stays dim whatever its `color`. Its
  comment gives glow's values (blue `#00afff`, and h1 as `#080808` on
  blue). There is no command or setting for them.
- **Indents count spaces.** A tab counts as one column, so a list indented
  with tabs can nest differently from the built-in renderer.
- **Loose items keep a blank line.** A blank line between two items stays
  in the drawing, as it does in the source.
- **The cap follows the terminal on resize.** A width change redraws the
  reply once the resize settles, so the prose rewraps at the new width.
- **The cap is the mod's only in replies it draws.** A reply with nothing
  for the mod to change, and no quote, goes to the built-in renderer, so
  its prose follows that renderer's own width.
- **Quotes are still the built-in renderer's.** The mod only caps their
  width; the built-in renderer draws the `>` bar and the text inside.
- **Code inside an ordered item is capped.** A fence indented under a
  `1.` item stays with that item's prose, so it wraps at 75 columns too.
- **Prose beside a boxed table is uncapped.** With `tables off`, the
  built-in renderer sizes a table to the terminal, so the mod gives the
  whole part, table and the prose between it and the next heading, list
  or code block, the full width.
- **Some lines keep their breaks.** A line ending in two spaces or `\`,
  code, tables, headings, quotes, HTML, and each new item keep their own
  lines. Quotes wrapped by hand still break twice; the built-in renderer
  draws them.
- **A paragraph indented 4 columns is code.** After a blank line, as in
  markdown, its lines are never joined, even inside a list item.
- **Task items are plain items.** `- [ ] task` draws as `•` followed by
  `[ ] task`.
- **Diagrams need the label.** Claude has to write ```` ```diagram ````
  for the mod to convert a block; an unlabelled fence stays ASCII. Ask for
  it in your CLAUDE.md.
- **A `-` or `+` touching a letter or digit is text.** `formal-letter`,
  `x->y`, `--force` and `C++` stay as written, so a line drawn right up to
  a word, as in `+--memo`, stays ASCII too. Leave a space between a line
  and its label. The exception is a label set inside an arrow, `--no-->`,
  `<--yes--` or `--tool call-->`, with two dashes or more on each side and
  one space between its words: it draws as `──no──▶`. Without an
  arrowhead, `--force--` stays text.
- **A label can sit inside a vertical arrow.** A `v` or `^` with one word
  between it and its `|`, as in `|`, `yes`, `v`, still becomes `▼` or
  `▲`.
- **A lone `|` is always a line.** Inside a diagram fence, `a | b` draws
  as `a │ b`.
- **Double edges need a `+`.** A run of `=` is drawn as `═` only when
  it holds a `+`, as a box edge does, so `a == b` and `==>` stay text.
  The sides stay single, since `|` has no double form in ASCII.
- **No heavy lines, and dots only as UML.** A run of dots becomes `╌` only
  with an arrowhead, a triangle or a `+` at one end, as in `..>` or
  `+....+`, or where a `:` run that reaches a line meets it, as in a bus
  fanned out to several boxes; that cell becomes `┬`, `┴` or `┼`. So
  `wait...` and `0..1` stay text. A `:` becomes `╎` only in a run that
  meets a line, and never beside a letter, digit, `-` or `=`, so
  `key : value` and a table's `:-` stay text. `'`, `/` and `\`
  stay as written, except in `/_\`.
- **UML markers need a clear side.** `o--` and `#--` become diamonds only
  with no letter or digit on the diamond's other side, so `go--` and
  `C#--` stay text. A multiplicity touching a dash, as in `1-----*`, keeps
  the whole run as text; write `1 ----- *`.
- **A lone `o` or `#` on a vertical line is a diamond.** Text such as a
  stick figure's `o` head over `/|\` becomes `◇`; draw actors as boxes.
- **Dashed glyphs need font support.** `╌`, `╎`, `◁`, `▷` and `△` come
  from fonts that may lack them; a fallback font can draw them off by a
  column.
- **The stored reply stays ASCII.** Only the terminal shows Unicode; the
  transcript, and anything copied from it elsewhere, keep the ASCII.
- **Diagram fences inside an ordered item stay ASCII.** As with bullets,
  a fence indented under a `1.` item is left to the built-in renderer.
- **Box glyphs can be wide.** In a CJK locale, or a terminal that draws
  East Asian Ambiguous characters two columns wide, the converted lines
  misalign; run `/reply-style diagrams off`.

The code is in [`hooks/register.tsx`](hooks/register.tsx),
[`hooks/segment.ts`](hooks/segment.ts), [`hooks/table.ts`](hooks/table.ts),
[`hooks/diagram.ts`](hooks/diagram.ts) and
[`hooks/command.ts`](hooks/command.ts).
