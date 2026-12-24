# session-forks

An [agent skill](https://skills.sh) that lists every forked Claude Code
session. Run `/session-forks` and Claude prints each fork as a tree under its
parent, across all projects, with a mark beside the ones that are open now.

```text
~/personal/shop
Checkout redesign                     13c70db9-50ca-4be7-a163-3ecfc157dfd1  open
├ ⑂ Which payment providers fit?      6166e785-7d16-4b80-90b7-2820e52d67bf  bg
└ Try a single page                   817a8305-1f0e-4c55-9d0b-52b3a7f6f0aa
```

## What it is

- **Every kind of fork:** copies made with `/branch`, `/fork` or
  `--fork-session`, and forks of forks at any depth.
- **All projects.** Each family sits under the folder its parent belongs to,
  and the family changed last comes first. A fork from another folder shows
  that folder below it.
- **Marked by state.** `here` is this session, `open` is open in a terminal
  or editor, `bg` is running in the background, and no mark means closed.
- **Full ids,** ready for `claude --resume <id>`.
- **Read-only.** The bundled script only reads files in `~/.claude`, or in
  `CLAUDE_CONFIG_DIR` when it is set.

## What it is not

- **Not a session switcher.** It prints ids; it does not open anything. The
  [`session-forks`](../../mods/session-forks) mod does, for the current
  session's family.
- **Not a list of all sessions.** Only forks and their parents show.
- **Not a way to merge forks.** That belongs to
  [`session-sync`](../session-sync).

## When not to use

- **You want to pick any session and open it** → use the built-in `/resume`.
- **You want background sessions and their progress** → run `claude agents`.
- **You want to bring a fork's work back** → use
  [`session-sync`](../session-sync).

**Negative example:** "Which session was I in yesterday?" does not need this
skill; `/resume` lists every session, forked or not.

## Install

```bash
bunx skills add acfatah/claude-skills -s session-forks -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/session-forks" ~/.claude/skills/session-forks
```

It needs [Bun](https://bun.sh) to run the bundled script.

## Usage

### How it loads

- **By name only.** Model invocation is disabled, so Claude never loads it
  from a description match. Type `/session-forks`. It takes no arguments.
- **What Claude asks back:** nothing.

### Example prompts

- **List the forks:** `/session-forks`
- **Before closing terminals:** `/session-forks`, to see which forks are open
- **Find a way back to a parent:** `/session-forks`, then
  `claude --resume <id>`
- **Without Claude,** so it costs no tokens, from the repository root:
  `bun skills/session-forks/scripts/session-forks.ts`

Gotchas:

- **The file formats are undocumented.** The script reads transcripts, and
  the files in `sessions/` and `jobs/`, so a Claude Code update can break it.
- **Resume from the right folder.** Run `claude --resume <id>` in the folder
  shown for that session.
- **A deleted parent** shows as `(transcript deleted)`. A `/fork` copy whose
  own transcript is gone is only named on the last line.
- **Old forks can be missing,** when neither the transcript nor `jobs/`
  recorded their parent.

The full rules are in [`SKILL.md`](SKILL.md).
