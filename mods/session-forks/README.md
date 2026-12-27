# session-forks

A Claude Code mod that draws the session line above the prompt, where it can
hold buttons: the session id, an icon that copies it, the process id, and the
context usage. In a fork, a second line shows the parent session, and a click
on its id goes back to it. A click on the number of forks opens a pane with
the whole family. While the mod is on, it takes the place of the status line
you configured.

```text
6166e785-7d16-4b80-90b7-2820e52d67bf ⧉ (1874671) · 70k/1M (18%)
└ ⑂ 13c70db9-50ca-4be7-a163-3ecfc157dfd1 ⧉ (2620502) · 2 forks
```

The pane, with `*` before the current session:

```text
Database sharding
13c70db9-50ca-4be7-a163-3ecfc157dfd1 ⧉
├ * Which shard key fits a table that is
│ │ mostly read by customer?
│ │ 6166e785-7d16-4b80-90b7-2820e52d67bf ⧉
│ └ Try hash keys
│   817a8305-1f0e-4c55-9d0b-52b3a7f6f0aa ⧉
└ Replication lag
  b54bdae8-93c1-4d7e-8a26-0c5f1e7d2b94 ⧉
```

## What it is

- **A clickable session line.** Click `⧉` to copy the full session id. The
  icon becomes `✓` for two seconds.
- **A way back to the parent.** Click the parent's id to resume it in this
  terminal. The fork stays saved, and `/resume` still lists it.
- **A mark for `/fork`.** `⑂` means the session was made with `/fork`; a
  `/branch` has no mark. The second process id shows only while another
  process has the parent open.
- **The whole family.** `N forks` counts every session made from the same
  original by `/branch`, `/fork` or `--fork-session`, at any depth, except
  the original and the current one. Click it to open the pane, and again to
  close it.
- **A pane to move around in.** Click a title or an id to switch to that
  session, or its `⧉` to copy the id. The current session is plain text. A
  title takes at most two lines, and the id has its own.
- **The same figures** as this repo's
  [`claude/statusline.sh`](../../claude/statusline.sh): tokens in the context
  window, the window's size, and the percentage the status line shows.
- **A replacement, in memory only.** While on, the mod leaves `statusLine`
  out of the settings Claude Code reads. It never edits that setting, so
  turning the mod off brings your status line back.
- **Switchable.** One `/config` row, on when first installed. A change
  applies to every open session at once, with no restart.

## What it is not

- **Not a status line script.** Claude Code's status line accepts text and
  links but no buttons, so the mod draws in the row above the prompt.
- **Not a session list.** Only forks of the same original show. The
  [`session-forks`](../../skills/session-forks) skill lists the forks of
  every project, and `/resume` lists all sessions.
- **Not configurable content.** It shows its own line, not the output of
  your `statusLine` command.
- **Not for other surfaces.** The desktop app, the web app and IDE
  extensions are unchanged.

## When not to use

- **Your status line shows other things**, such as a git branch or cost →
  turn the mod off with `/session-line off`, or do not load it.
- **You use the classic layout** (`"tui": "default"`) → nothing to do. It has
  no mouse clicks, so the mod leaves your status line in place.

**Negative example:** a status line script that prints the branch and the
pull request number disappears while this mod is on. Keep the script, and
leave the mod off.

## Install

The mod was tested on Claude Code 2.1.357, on Linux under WSL. The mod API is
early access, so a later Claude Code may change it. It needs `bash`, `jq` and
`ps`.

Clone the repo, then start Claude Code with the mod's folder:

```bash
git clone https://github.com/acfatah/claude-skills.git
claude --plugin-dir <clone>/mods/session-forks
```

To load it in every session, set `CLAUDE_CODE_PLUGIN_DIRS` in the `env` block
of `~/.claude/settings.json`. Separate several folders with `:`:

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "<clone>/mods/reply-style:<clone>/mods/session-forks"
  }
}
```

The skills CLI (`bunx skills add`) does not install mods, and there is no
marketplace entry yet, so `/plugin install` does not find it.

### Configuration

- **`enabled`** (default `true`): the **Session line above the prompt** row
  in `/config`. Claude Code saves a change under `pluginConfigs` in
  `~/.claude/settings.json`.

## Usage

### How it loads

- **Automatically.** Once the folder is loaded, the line draws in every
  terminal session that uses the fullscreen layout, background sessions
  included. There is nothing to ask for.
- **When it updates.** The figures are read at session start, after each
  turn, after a compaction, and after a switch to another session. The
  family is looked up at the start, after a switch, when the pane opens, and
  after a turn, at most once a minute.
- **What the lookup costs.** It searches every transcript under
  `~/.claude/projects`. Measured on one machine, 365 transcripts (357 MB)
  took about 1.2 seconds, in the background.
- **Nothing asks back.** The mod has no prompts.

### What a click on another session does

| That session | The click |
|---|---|
| Closed, in this project | Resumes it in this terminal |
| Open in another process | Refuses, and names the process id |
| In another project | Copies `cd <folder> && claude --resume <id>` |
| No longer on disk | Says that its transcript is gone |

While Claude is working, a click only says to wait. The process and the
transcript are checked at the click, not taken from the last lookup.

### The `/session-line` command

- **`/session-line off`** and **`/session-line on`:** set the same value as
  the `/config` row.
- **`/session-line`:** shows whether the line is on.

### Example prompts

- **Copy an id:** click the `⧉` after it.
- **Try a fork:** `/branch`, then click the parent's id to go back.
- **Check it:** `/session-line`
- **See all forks:** click `N forks`, then a row to go to that session.
- **Turn it off:** `/session-line off`
- **Turn it back on:** `/session-line on`, or the row in `/config`.

### Checks

Run these from the repo root after a change:

```bash
claude plugin validate mods/session-forks
claude plugin test mods/session-forks
bun test mods/session-forks/scripts
```

- **`validate`** warns that the mod has no icon; that is expected.
- **`claude plugin test`** checks both lines, the pane, the narrow row, the
  copied text, each result of a click, the family tree, the failure
  fallback, which settings change, and that the mod stays out of the classic
  layout and other surfaces. A switch that succeeds needs a real session.
- **`bun test`** runs `scripts/sessions.sh` on made-up transcripts: branches,
  forks, `--fork-session`, `/clear`, nested forks, missing parents and stale
  process files.

Gotchas:

- **The switch covers all sessions.** `/session-line off` in one session
  turns the line off in every open one, because the value is saved in your
  user settings.
- **A narrow row or pane shortens the id** to its first 8 characters. The
  icon still copies all of it.
- **Collapsing the row hides the id.** The `[-]` at the right end is Claude
  Code's own control for the area above the prompt. Click it again to bring
  the line back.
- **A blank row can stay below the prompt** when several sessions start at
  the same moment. Claude Code then keeps the space of the status line it
  read first. Any settings change clears it.
- **It reads undocumented files.** The family comes from markers in the
  transcripts, and the process ids from `~/.claude/sessions/*.json` and
  the parents of background forks from `~/.claude/jobs/*/state.json`. All
  were checked on Claude Code 2.1.358. A later release can change any of
  them; the second line then goes away.
- **A new fork can take a minute to be counted.** The lookup after a turn
  runs at most once a minute. Opening the pane looks again at once.
- **The pane closes when no fork is left to count.** With one fork, that
  happens as soon as you switch to it; the parent's id takes you back.
- **A narrow terminal puts the pane above the prompt.** Below 110 columns
  Claude Code does not dock it beside the conversation.
- **An old `/fork` can show no parent.** When neither its transcript nor its
  background job names one, the mod looks for the session that holds the
  last message the fork copied. Once that transcript is deleted, there is
  nothing to match.
- **The parent can differ from `claude/statusline.sh`.** That script goes by
  copied session ids, which after a `/clear`, or in a `/fork` of a
  `/branch`, belong to an older session.
- **Refusals show as a toast** in the top-right corner, not in the row.
- **Off Linux, a stale process file can block a switch.** Without `/proc`,
  the mod cannot tell a reused process id from the original.

The code is in [`hooks/register.tsx`](hooks/register.tsx),
[`hooks/family.ts`](hooks/family.ts), [`hooks/format.ts`](hooks/format.ts) and
[`scripts/sessions.sh`](scripts/sessions.sh).
