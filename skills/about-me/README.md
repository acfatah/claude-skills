# about-me

An [agent skill](https://skills.sh) that interviews you and writes the
`## About me` section of your global `CLAUDE.md`, in at most 10 lines: your
role, your skills grouped by recency, how to treat unfamiliar tools, and
your default stack. A second run summarizes the section, then updates,
adds or removes fields, or only shows it. `/about-me project` writes a
project's `## Quality bar` instead.

## What it is

- **An interview.** Rounds of up to 4 questions, each with a default or a
  reason it has none. It proposes what the machine shows, which is the
  installed package managers, for you to confirm.
- **A short section.** It loads in every session, so a line stays only if
  Claude would act differently without it. Related tools are grouped to fit.
- **Memory as a starting point.** For the global file, it reads the `user`
  and `feedback` notes in the current project's auto-memory and offers them
  as defaults, naming the file. It writes only what you confirm, and never
  changes a memory file.
- **Skills by recency.** "Use daily" and "Used before, may be rusty" tell
  Claude what to skip and what to refresh.
- **A fallback for unfamiliar tools.** An "Anything else" line tells Claude
  to treat any tool you did not list as new to you: explain the key choices
  briefly, and flag risks you may miss in review. You can name areas to go
  deeper on. It is written by default, and you can decline or remove it.
- **An updater.** On a second run it summarizes each field, flags missing
  fields and a section you last confirmed over 90 days ago, then asks what
  to update, add or remove, and whether the rest is still accurate.
- **A memory for skips.** Fields you skip or remove are listed in the
  section's comment, so later runs do not flag them as missing.
- **An exposure check.** When your global `CLAUDE.md` is tracked in a repo
  with a remote, it says who could read the section after a push, and
  warns you when the repo is public, before you confirm.
- **Careful writes.** It shows the draft, or a before and after of the
  changed lines, and writes only after you confirm. It edits the section in
  place, through a symlinked `CLAUDE.md` too.

## What it is not

- **Not automatic.** Model invocation is off: Claude never edits your
  `CLAUDE.md` unless you type `/about-me`.
- **Not coaching rules.** It describes you; it does not tell Claude how to
  teach or challenge you.
- **Not a biography.** It leaves out company names, job history,
  personality instructions, your editor, OS and shell, and project details,
  and says why when you give them.
- **Not a style guide.** It skips what your file already says, such as
  commit or reply-style rules.

## When not to use

- **You want one project's rules** → `/about-me project` for its quality
  bar, or edit that project's `CLAUDE.md` for anything else.
- **You want a one-off change of tone** → say it in the chat; the section
  applies to every session.

**Negative example:** "Help me get better at Rust" should not load it. That
is a request to teach now; the skill only writes your `CLAUDE.md`, and only
when you type `/about-me`.

## Install

```bash
bunx skills add acfatah/claude-skills -s about-me
```

Or directly for a specific agent, globally:

```bash
bunx skills add acfatah/claude-skills -s about-me -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/about-me" ~/.claude/skills/about-me
```

## Usage

### How it loads

- **By name only.** `/about-me`, or `/about-me project`. Model invocation
  is off, so a description match does not load it.
- **What Claude asks back:** on a first run, the interview; on a later
  run, what to update, add or remove, and whether the rest is still
  accurate. Before writing a changed field, it asks you to confirm the
  draft. Outside a git repo, `/about-me project` stops.

### Example prompts

- **First run:** "/about-me"
- **Update after a year:** "/about-me", then pick the stale "Use daily"
  field.
- **Only look:** "/about-me", then pick no fields and do not confirm the
  rest; nothing is written.
- **Still true:** "/about-me", then pick no fields and answer that it is
  all still accurate; only the date changes.
- **Fill a gap:** "/about-me", then pick a missing field to add.
- **Shorten an older section:** "/about-me", then accept the proposed merges
  of fields that v2.0.0 retired.
- **Drop a field:** "/about-me", then pick a field to remove.
- **Project quality bar:** "/about-me project"

Gotchas: the new section applies from the next session, auto-memory
depends on the folder you start in, and a
`~/.claude/CLAUDE.md` linked into a repo shows the write as an uncommitted
change, which a push to a public repo publishes; see
[SKILL.md → Gotchas](SKILL.md#gotchas).

The full rules are in [`SKILL.md`](SKILL.md).

## License

[MIT](../../LICENSE)
