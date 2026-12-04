# UML and database diagrams

Templates and a fixed ASCII notation for entity-relationship, class,
component, activity and use case diagrams. Draw them in ASCII: in chat, the
[`reply-style`](../../../mods/reply-style) mod redraws each token below as
its Unicode glyph, cell for cell, so the columns never move. In a file the
ASCII stays as written. Every block here passes
`scripts/check.ts --tier ascii`.

## Notation

| Write | Drawn in chat | Meaning |
|---|---|---|
| `----` and `\|` | `────` and `│` | association |
| `-->` | `──▶` | navigable association, or a message |
| `--\|>` or `<\|--` | `───▷` | inheritance: the triangle points at the parent |
| `..\|>` or `<\|..` | `╌╌╌▷` | realization: a class implements an interface |
| `..>` or `<..` | `╌╌▶` | dependency: uses, calls, includes |
| `o--` or `--o` | `◇──` | aggregation: the diamond sits at the whole |
| `#--` or `--#` | `◆──` | composition: the diamond sits at the whole |
| `/_\` over a `\|` or `:` | `△` | inheritance or realization, drawn upward |
| `o` or `#` on a `\|` | `◇` or `◆` | aggregation or composition, drawn down |
| `:` down a column | `╎` | dashed vertical line |
| `+.....+` or a `.....` run that `:` lines meet | `┌╌╌╌┐`, with `┬ ┴ ┼` where they meet | dashed horizontal line or bus |
| `+====+` inside a box | `╞════╡` | rule under the box's name |
| `+----+` inside a box | `├────┤` | rule between compartments |
| `1`, `0..1`, `*`, `1..*` | as written | multiplicity |
| `<<interface>>` | as written | stereotype |

- **Multiplicity stands apart.** Leave one space between a multiplicity and
  its line: `1 ----- *`. A digit touching a dash makes the run text, so
  `1-----*` is not redrawn.
- **Markers touch the line.** A diamond or triangle sits right against its
  dashes, with a space, a wall or nothing on its other side: `Team o--`,
  `|#----|`. A letter against it, as in `go--`, keeps it text.
- **Composition is `#`, never `*`.** `*` already means "many".
- **Parents go above children.** The upward triangle `/_\` has no downward
  twin.
- **Dashed means not enforced** in an entity-relationship diagram: a
  link with no foreign key, such as a polymorphic `x_type` and `x_id`
  pair. Write it with `..` across and `:` down, and label it, as in
  `(morph, no FK)`. In a class diagram, dashed is a dependency or a
  realization.
- **A dashed line needs an anchor.** A run of dots is redrawn only with an
  arrowhead, a triangle or a `+` at one end, or where a `:` line that
  reaches a box meets it. A bare `.....` stays dots.
- **Stereotypes and keys are text.** `<<interface>>`, `PK` and `FK` are
  never redrawn.

## Entity-relationship (hand-drawn)

For a handful of tables, or the overview of a large schema. Each box is a
table: its name, a `+===+` rule, then key columns. For every column, use
`scripts/er.ts` (see Large schemas below).

```text
+-------------+               +--------------+               +-------------+
| users       | 1 --------- * | memo         | * --------- 1 | memo_status |
+=============+               +==============+               +=============+
| PK id       |               | PK id        |               | PK id       |
| UK email    |               | FK user_id   |               | UK code     |
+-------------+               | FK status_id |               +-------------+
                              +------+-------+
                                     | 1
                                     |
                                     | *
                              +------+---------+
                              | memo_recipient |
                              +================+
                              | PF memo_id     |
                              | PF user_id     |
                              +----------------+
```

## Polymorphic link (entity-relationship)

One table points at several others through a type column, with no
foreign key. The dashed bus fans the link out; each `:` meets it and runs
down to its target.

```text
                  +------------------------+
                  | classification         |
                  +========================+
                  | PF term_id             |
                  | PK classifiable_type   |
                  | PK classifiable_id     |
                  +-----------+------------+
                              : *
                              : (morph, no FK)
          .........................................
          :             :             :           :
          : 1           : 1           : 1         : 1
      +---+----+   +----+----+   +----+----+   +--+---+
      | memo   |   | meeting |   | outcome |   | task |
      +--------+   +---------+   +---------+   +------+
```

## Class

Name, then attributes, then operations, each under its own rule. The
dashed lines with `/_\` are realization; `#--` is composition.

```text
                  +-----------------+
                  | <<interface>>   |
                  | Notifier        |
                  +=================+
                  | + send(msg)     |
                  +-----------------+
                          /_\
                           :
             +.............+.............+
             :                           :
   +---------+---------+       +---------+---------+
   | EmailNotifier     |       | SmsNotifier       |
   +===================+       +===================+
   | - host: string    |       | - gateway: Url    |
   +-------------------+       +-------------------+
   | + send(msg)       |       | + send(msg)       |
   +-------------------+       +-------------------+

   +-------+ 1                  1..* +-----------+
   | Order |#------------------------| OrderLine |
   +-------+                         +-----------+
```

## Component and package

A double-edged frame is a package or deployment boundary; `..>` is a
dependency.

```text
+= api (package) ================================+
|                                                |
|  +------------+          +-------------+       |
|  | Controller | ......>  | MemoService |       |
|  +------------+          +------+------+       |
|                                 |              |
+=================================+==============+
                                  |
                                  v
                          +---------------+
                          | <<database>>  |
                          | MySQL         |
                          +---------------+
```

## Activity

`(*)` starts the flow and `(@)` ends it. A `+===+` bar forks or joins
parallel branches; `<>` is a decision, as in a flowchart.

```text
           (*)
            |
            v
    +---------------+
    | Submit leave  |
    +-------+-------+
            |
            v
           <> balance ok? -- no --> +--------+
            |                       | Reject |
            | yes                   +---+----+
            v                           |
    ====+=======+====  fork             |
        |       |                       |
        v       v                       |
  +--------+ +----------+               |
  | Notify | | Book     |               |
  | head   | | calendar |               |
  +---+----+ +----+-----+               |
      |           |                     |
    ==+=====+=====+==  join             |
            |                           |
            v                           |
           (@) <------------------------+
```

## Use case

Actors are boxes marked `<<actor>>`, use cases sit in parentheses, and the
double frame is the system boundary. `<<include>>` is a dependency.

```text
+-------------+          += Leave system ===============+
| <<actor>>   |          |                              |
| Employee    | ---------|---> ( Apply for leave )      |
+-------------+          |              :               |
                         |              : <<include>>   |
                         |              v               |
                         |     ( Check balance )        |
+-------------+          |                              |
| <<actor>>   |          |                              |
| Manager     | ---------|---> ( Approve leave )        |
+-------------+          |                              |
                         +==============================+
```

## Large schemas

Past a dozen tables, draw from the database, not by hand.
`scripts/er.ts` turns a schema dump into one box per table, with every
column, key and foreign key, in this notation.

1. **Print the dump query** for the engine, and save it to the scratchpad:

   ```bash
   bun ${CLAUDE_SKILL_DIR}/scripts/er.ts sql mysql > <scratchpad>/query.sql
   bun ${CLAUDE_SKILL_DIR}/scripts/er.ts sql postgres --schema public > <scratchpad>/query.sql
   ```

2. **Run it with the database's own client,** which holds the credentials;
   the first line of the query gives the exact command:

   ```bash
   mysql -N -B --raw <database> < <scratchpad>/query.sql > <scratchpad>/schema.tsv
   psql -X -A -t -F $'\t' -v ON_ERROR_STOP=1 -f <scratchpad>/query.sql <database> > <scratchpad>/schema.tsv
   ```

3. **Group the tables** into modules, optionally, with a JSON file of
   patterns; the first match wins, and the rest go under `Other`:

   ```json
   {"Core": ["users", "user_*", "groups"], "Memo": ["memo*"]}
   ```

4. **Render** at the width the user asked for, 120 by default:

   ```bash
   bun ${CLAUDE_SKILL_DIR}/scripts/er.ts render --width 120 --modules <scratchpad>/modules.json <scratchpad>/schema.tsv
   ```

5. **Draw the overview by hand,** from the Entity-relationship template.
   `er.ts edges --modules <file> <schema>` lists the foreign keys that cross
   modules, which are the lines the overview needs.

- **Output.** A legend, then one `=== N. Module (k tables) ===` section per
  module, with as many boxes side by side as fit the width. Lines too long
  for their box wrap under the values.
- **Width moves in steps.** A row holds as many boxes as fit their
  longest lines, so a wider `--width` helps only when one more box fits.
  Widths in between add empty space. 120 fits two typical boxes; 80 fits one.
  Narrower boxes wrap more of their lines, but a module heading longer
  than the width fails the check with `[width]`: shorten the module name.
- **The pane must be wider than the drawing.** The reply sits indented in
  the terminal, so a 120-column drawing needs a pane a few columns wider,
  or its lines wrap and the redraw breaks.
- **Folded columns.** `created_at` and `updated_at` become `+ timestamps`,
  and `deleted_at` becomes `+ soft deletes`; `--no-collapse` keeps them.
  `--no-types` drops the types, and `--no-legend` the legend.
- **A dump behind the code.** When the database lags its migrations, write
  an overlay instead of editing the output, and pass it with
  `--overlay <file>`. It drops tables and adds or replaces them whole:

  ```json
  {"drop": ["old_table"], "tables": {"new_table": [
    {"name": "id", "type": "bigint", "key": "PRI"},
    {"name": "user_id", "type": "bigint", "refs": [{"table": "users"}]}
  ]}}
  ```

- **JSON input.** A file ending in `.json` is read in the overlay's
  `tables` shape, for a schema from another source, such as an ORM.
- **Guessed links.** A column `x_id` beside `x_type`, with no foreign key,
  is shown as `-> (morph x_type)`: a polymorphic link the database does not
  enforce. It is a guess from the names.
- **Check the output** like any diagram:
  `bun ${CLAUDE_SKILL_DIR}/scripts/check.ts --tier ascii --width 120 <file>`.
