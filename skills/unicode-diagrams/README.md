# unicode-diagrams

An [agent skill](https://skills.sh) that gives Claude Code one design system
for text diagrams in chat, and in markdown documents when you ask: ASCII in
chat for the [`reply-style`](../../mods/reply-style) mod to redraw, a
tiered set of Unicode glyphs for documents, fixed meanings for line styles,
status glyphs and UML tokens, templates, a bundled Bun checker that catches
unsafe glyphs, over-width lines and broken boxes, and a generator that
draws database tables from a MySQL or Postgres schema dump.

## What it is

- **Draws chat diagrams in ASCII** inside a ```` ```diagram ```` fence. The
  `reply-style` mod redraws that fence with Unicode lines in the terminal,
  cell for cell; the stored text stays ASCII.
- **Picks a glyph tier** for documents, or when you ask for Unicode in
  chat: ASCII, Tier 1 (light, heavy and double lines, arrows, blocks,
  shapes) or Tier 2 (adds rounded corners, dashed lines and `✓ ✗`).
- **Caps the tier by target:** Tier 1 in a fenced block for a PR, issue
  body or markdown document, and ASCII for a commit message, log line or
  code comment. A repo whose existing diagrams are ASCII only keeps ASCII.
- **Keeps your width.** 80 columns by default, and 120 for a database
  schema; a width you name goes to the checker and the generator as
  `--width`.
- **Gives line styles fixed meanings:** light is normal, heavy is
  emphasis, double is a boundary, dashed is optional or async, rounded is a
  process or actor, square is data.
- **Gives nodes and statuses fixed glyphs,** each with an ASCII equivalent:
  `●` active, `◆` decision, `■` data store, `✓` done, `◐` in progress.
- **Ships templates** for a flowchart, sequence diagram, tree, state
  machine, bar chart, timeline and boundary box, each with an ASCII twin,
  in [`references/patterns.md`](references/patterns.md).
- **Fixes a UML notation** in [`references/uml.md`](references/uml.md):
  ASCII tokens the mod redraws, such as `--|>` for inheritance, `..>` for
  dependency, `o--` for aggregation and `#--` for composition, with
  multiplicities like `1 ----- *`, and templates for entity-relationship,
  class, component, activity and use case diagrams.
- **Draws a database schema from the database** with `scripts/er.ts`: it
  prints the dump query for MySQL or Postgres, and turns the result into
  one box per table, with keys, nullables, foreign keys, composite keys and
  guessed polymorphic links, grouped into modules and packed to the width.
- **Checks every diagram before sending it** with `scripts/check.ts`:
  glyphs above the chosen tier, lines wider than `--width` by display
  width, boxes whose top corner or right wall misses the column of their
  bottom edge or that have no bottom edge, and vertical lines that connect
  to nothing.
- **Keeps the glyph list in one file,**
  [`references/glyphs.json`](references/glyphs.json), with each glyph's code
  point, name and replacements.

## What it is not

- **Not a renderer.** It does not draw images or turn Mermaid into text;
  Claude still draws the diagram. The Unicode redraw in chat is the
  `reply-style` mod's work.
- **Not a layout engine.** The checker reports problems; it never moves a
  line or fixes a box. `er.ts` packs table boxes but draws no relationship
  lines; Claude draws the overview by hand.
- **Not a database client.** `er.ts` never connects to a database; the
  `mysql` or `psql` client runs its query with your credentials.
- **Not a pixel check.** A clean run means the glyphs and widths are safe,
  not that your terminal draws them aligned.
- **Not for every document.** It covers chat by default, and markdown
  documents only when you ask for a text diagram there.

## When not to use

- **A document GitHub renders,** such as a README or a plan in a repo →
  use Mermaid, which GitHub draws as a real diagram.
- **A diagram that needs color, interaction or more than 80 columns** →
  Claude offers an HTML artifact instead.
- **Three or more items compared on the same attributes** → a table
  compares them better.
- **A short list says the same thing** → Claude skips the diagram.
- **A schema diagram for a repo's docs** → Mermaid's `erDiagram`, which
  GitHub renders.

**Negative example:** "Add an architecture diagram to `docs/design.md`"
uses Mermaid, not this skill, unless you ask for a text diagram.

## Install

```bash
bunx skills add acfatah/claude-skills -s unicode-diagrams -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/unicode-diagrams" ~/.claude/skills/unicode-diagrams
```

The skill pre-approves its checker and `er.ts` through `allowed-tools`, so
they run without a permission prompt. The database client that runs the
dump query still asks.

For the redraw in chat, install the [`reply-style`](../../mods/reply-style)
mod too. Without it, chat diagrams show as plain ASCII.

## Requirements

- **[Bun](https://bun.sh)** runs the checker and `er.ts`. Without it,
  Claude draws at Tier 1 or lower, counts columns by hand, says the
  diagram is unchecked, and offers the install command.
- **`mysql` or `psql`,** only for a schema drawn with `er.ts`.

## Choosing a width

A database schema drawn by `er.ts` defaults to 120 columns. Other diagrams
default to 80. The width moves in steps: a row holds as many table boxes as
fit, so a width between two steps only adds empty space.

Measured on one machine, rendering a 216-table MySQL schema in 13 modules:

| `--width` | Boxes per row | Lines | Check |
|---|---|---|---|
| 60 | 1 | 3116 | 2 `[width]` errors, both module headings |
| 80 | 1 | 3076 | clean |
| 100 | 1 | 3076 | clean, same as 80 |
| 120 | 2 | 1851 | clean |
| 140 | 2 | 1811 | clean |
| 160 | 2 | 1809 | clean |
| 180 | 3 | 1426 | clean |

- **120 is the default** because it halves the drawing's length compared
  with 80 (40% fewer lines here) and still fits a wide terminal pane.
- **80 suits a narrow pane.** One box per row, so a schema runs long.
- **180 rarely pays.** It saved another 23% here, but few panes are that
  wide.
- **Below 80, boxes still fit.** They wrap more lines; only a module
  heading longer than the width fails the check, so shorten the module
  name.
- **Leave the pane a few columns wider** than the drawing. The reply sits
  indented, so a pane exactly 120 wide wraps a 120-column drawing.
- **Draw the overview at the same width** and check it with
  `--width 120`; the checker's own default is 80.

## Usage

### How it loads

- **By description match.** Claude loads it before drawing any text
  diagram in chat, however small, including one inside a longer answer:
  a flowchart, sequence diagram, tree, state machine, timeline, text bar
  chart, or a UML class, entity-relationship (database schema),
  component, activity or use case diagram. It also loads for a markdown
  document when you ask for a text diagram there.
- **By name, always.** `/unicode-diagrams …` or "use the unicode-diagrams
  skill".
- **For every diagram, add a `CLAUDE.md` pointer.** A request that only
  needs a diagram as part of the answer may not match the description:

  ```markdown
  - **Diagrams** for flows, sequences, hierarchies, or state changes.
    Before drawing one, load the `unicode-diagrams` skill. Two rules
    hold even without it: draw it in a fenced code block at most 80
    columns wide, and never use emoji or other wide characters.
  ```

- **What Claude asks back:** nothing for a chat diagram. When you ask for
  Unicode in chat, it checks the locale and `TERM` once per session, and
  switches to ASCII when you say a diagram looks broken. For a schema, it
  asks which database to read when the project does not say.

### Example prompts

- **Flows:** "Draw the request flow as a diagram." / "Show the login steps
  as a flowchart, with the failure branch."
- **Sequences and states:** "Draw a sequence diagram of the OAuth
  handshake." / "Sketch the job states as a state machine."
- **Structure:** "Show the `src/` layout as a tree."
- **Data:** "Draw a text bar chart of these build times." /
  "/unicode-diagrams timeline of the release milestones."
- **UML:** "Draw the notifier classes as a class diagram." / "Show the
  leave approval as an activity diagram."
- **Databases:** "Draw the database structure (UML) for `repos/api/`, 120
  columns wide."
- **Fallback:** "That diagram looks broken, use ASCII only."

### Walkthrough

1. You ask for the database structure of an API, 120 columns wide.
2. Claude prints the dump query with `er.ts sql mysql`, runs it with the
   `mysql` client, and renders every table with
   `er.ts render --width 120`.
3. It draws the module overview by hand from the entity-relationship
   template, using `er.ts edges` for the lines between modules.
4. It writes the overview to the scratchpad and runs the checker:

   ```console
   $ bun <base>/scripts/check.ts --tier ascii --width 120 <scratchpad>/diagram.txt
   <scratchpad>/diagram.txt:9  [box]  box from line 9, column 33: its bottom edge ends at column 56, but this line has no top-right corner there; found one at column 55
   1 error, 0 warnings
   ```

5. It fixes each finding, reruns until the check exits 0, and sends the
   whole checked file in a `diagram` fence, never a cut preview of it. The
   mod redraws it in Unicode lines.

Gotchas:

- **Ambiguous width.** In CJK locales, or a terminal set to draw Ambiguous
  characters wide, box-drawing glyphs take two columns and every box
  breaks. Say so, and Claude switches to ASCII.
- **Font fallback.** A font without `╭` or `┄` may draw it at a different
  width; that is why rounded and dashed glyphs are Tier 2.
- **tmux hides the outer terminal,** so Claude stays at Tier 1 there unless
  a marker such as `WT_SESSION` leaks through.
- **GitHub misaligns box art outside code blocks;** diagrams are always
  fenced.
- **The redraw needs the mod.** Without `reply-style`, chat diagrams stay
  plain ASCII, and a file never gets the redraw.
- **Multiplicity stands apart.** `1 ----- *` is redrawn; in `1-----*` the
  digit keeps the whole run as text.
- **A dump shows only what the database has.** If it lags the migrations,
  Claude writes an overlay file for `er.ts` instead of editing the output.
- **Polymorphic links are guesses** from `x_type` and `x_id` names; the
  database does not enforce them.
- **The reply must be the checked file.** A preview cut at a fixed line
  can drop the end of a diagram; the checker flags a box left without its
  bottom edge.
- **The checker sees text, not pixels.** Your report of a broken diagram
  still wins over a clean run.

The full rules are in [`SKILL.md`](SKILL.md),
[`references/patterns.md`](references/patterns.md),
[`references/uml.md`](references/uml.md) and
[`references/glyphs.json`](references/glyphs.json).
