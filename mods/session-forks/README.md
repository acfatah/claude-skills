# session-forks

A Claude Code mod that draws the session line above the prompt, where it can
hold buttons: the session id, an icon that copies it, the process id, and the
context usage. While it is on, it takes the place of the status line you
configured.

```text
6166e785-7d16-4b80-90b7-2820e52d67bf ⧉ (1874671) · 70k/1M (18%)
```

## What it is

- **A clickable session line.** Click `⧉` to copy the full session id. The
  icon becomes `✓` for two seconds.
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
- **Not configurable content.** It shows its own line, not the output of
  your `statusLine` command.
- **Not for other surfaces.** The desktop app, the web app and IDE
  extensions are unchanged.

## When not to use

- **Your status line shows other things**, such as a git branch or cost →
  turn the mod off with `/session-forks off`, or do not load it.
- **You use the classic layout** (`"tui": "default"`) → nothing to do. It has
  no mouse clicks, so the mod leaves your status line in place.

**Negative example:** a status line script that prints the branch and the
pull request number disappears while this mod is on. Keep the script, and
leave the mod off.

## Install

The mod was tested on Claude Code 2.1.357, on Linux under WSL. The mod API is
early access, so a later Claude Code may change it. It needs `bash` and `ps`.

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
  turn, after a compaction, and after a switch to another session.
- **Nothing asks back.** The mod has no prompts.

### The `/session-forks` command

- **`/session-forks off`** and **`/session-forks on`:** set the same value as
  the `/config` row.
- **`/session-forks`:** shows whether the line is on.

### Example prompts

- **Copy the id:** click `⧉`.
- **Check it:** `/session-forks`
- **Turn it off:** `/session-forks off`
- **Turn it back on:** `/session-forks on`, or the row in `/config`.

### Checks

Run these from the repo root after a change:

```bash
claude plugin validate mods/session-forks
claude plugin test mods/session-forks
```

- **`validate`** warns that the mod has no icon; that is expected.
- **`test`** checks the line, the narrow row, the copied text, the failure
  fallback, which settings change, and that the mod stays out of the classic
  layout and other surfaces.

Gotchas:

- **The switch covers all sessions.** `/session-forks off` in one session
  turns the line off in every open one, because the value is saved in your
  user settings.
- **A narrow row shortens the id** to its first 8 characters. The icon still
  copies all of it.
- **Collapsing the row hides the id.** The `[-]` at the right end is Claude
  Code's own control for the area above the prompt. Click it again to bring
  the line back.
- **A blank row can stay below the prompt** when several sessions start at
  the same moment. Claude Code then keeps the space of the status line it
  read first. Any settings change clears it.
- **The process id can be missing** where `ps` is not available or no parent
  process is named `claude`.

The code is in [`hooks/register.tsx`](hooks/register.tsx),
[`hooks/format.ts`](hooks/format.ts) and
[`scripts/sessions.sh`](scripts/sessions.sh).
