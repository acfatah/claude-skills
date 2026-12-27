# handoff

An [agent skill](https://skills.sh) for passing work from one Claude
session to another by hand. Type `/handoff` with what the next session is
for, and Claude asks where to save it, writes one document that a fresh
session can continue from, and gives you the prompt to paste there. Your
current session goes on unchanged.

## What it is

- **Tailored to a purpose.** The argument says what the next session is
  for, and the document keeps only what bears on it.
- **Saved where you choose.** Without a path, Claude asks: the project's
  `tmp/` (recommended), the OS temp directory, or a path you type. The file
  is named `handoff-<topic>.md`.
- **Kept out of git** in the project's `tmp/`: when the file is not already
  ignored, Claude adds `/tmp/handoff-*` to `info/exclude`, never to the
  tracked `.gitignore`. Files copied next to it are covered too.
- **Usable from another project.** Paths in the document are absolute.
- **Dated, with a warning.** It opens with the time it was written, and
  tells the next session to check branches, PRs, issues and files first.
- **Honest about what was checked.** Findings are split into Verified, with
  their source, and Assumed, with how to check them.
- **Links instead of copies.** Plans, issues, commits and diffs go in by
  path, id or URL. The reasons behind decisions are written out, since the
  diff does not show them.
- **Redacted.** Keys, tokens, passwords and personal data stay out.
- **Ready to launch.** Claude ends with the absolute path and the first
  prompt, plus a launch command when the work is in another directory.

## What it is not

- **Not a self-starter.** Model invocation is off, so Claude never writes
  one unless you type `/handoff`.
- **Not a launcher.** It gives you the prompt; you start the session.
- **Not a plan.** It has no steps to approve, and never goes under
  `.claude/plans/`.
- **Not a committer.** Uncommitted work stays where it is; the document
  names the checkout that holds it.

## When not to use

- **Same task, same directory, but the context is full** → the built-in
  `/compact`.
- **Pausing, or several sessions on one branch or PR** →
  [`session-sync`](../session-sync), which keeps a shared sessions file.
- **The next session must plan with a tool this one cannot load** →
  [`plans-and-roadmaps`](../plans-and-roadmaps), which writes its own
  planning brief to `.claude/handoffs/`.
- **You only want to know where things stand** →
  [`session-recap`](../session-recap), which writes no file.

**Negative example:** "Continue this tomorrow" on the same branch does not
need it; `session-sync` recaps from the repo when you return.

## Compared with mattpocock's handoff

The content rules are adapted from Matt Pocock's
[`handoff`](https://github.com/mattpocock/skills/blob/HEAD/skills/productivity/handoff/SKILL.md)
skill. This compares with its text as read on 2026-12-22:

| Aspect | This skill | mattpocock `handoff` |
|---|---|---|
| **Location** | Asks: project `tmp/`, OS temp directory, or your path; `--to` skips the question | OS temp directory |
| **Structure** | Fixed template, from Goal to Suggested skills | Free-form, with a date and suggested skills |
| **State check** | Checks git, and any PR or issue involved, before writing | Not mentioned |
| **Findings** | Split into Verified and Assumed | One warning that claims may be stale |
| **Decisions** | Reasons and rejected options | Not mentioned |
| **Final output** | Path, first prompt, how long the file lasts, and a launch command if the directory changes | The document; the skill asks for no prompt |
| **Name taken** | Never overwrites another session's file without asking | Not mentioned |
| **Plan mode** | Stops, and asks you to run it again after | Not mentioned |
| **Target agent** | Claude Code | Claude Code and Codex |

Both run only when typed, take what the next session is for, link instead
of copying, suggest skills, redact secrets, and open with the date and a
warning to re-check claims.

## Install

```bash
bunx skills add acfatah/claude-skills -s handoff -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/handoff" ~/.claude/skills/handoff
```

## Usage

### How it loads

- **By name only.** Model invocation is disabled, so Claude never loads it
  from a description match. Type `/handoff`.
- **Argument:** an optional purpose, in your own words. Without one, Claude
  uses the open next step and says which purpose it picked.
- **`--to <path>`:** a folder, or a file ending in `.md`. Saying "save it
  to ~/notes" works too.
- **An existing handoff:** name its file to continue from it. Claude checks
  its claims against the repo first, and writes no new handoff.
- **What Claude asks back:** where to save the file, unless you gave a
  path. It also asks for the purpose when several unrelated threads are
  open and you gave none.

### Example prompts

- **Side task:** `/handoff fix the flaky upload test we found`
- **Another repo:** `/handoff update the API client in ../web to match`
- **Prototype:** `/handoff prototype the queue design and report back`
- **Second opinion:** `/handoff review the schema decision with fresh eyes`
- **Pick a purpose for me:** `/handoff`
- **Own path:** `/handoff port the auth fix --to ~/notes/handoffs`
- **Pick one up:** `/handoff continue from tmp/handoff-api_client.md`

Gotchas:

- **Read the Assumed list before you hand it over,** because the next
  session has no other way to know what was never checked.
- **Pass the path, not the text,** because backticks and `$(...)` pasted
  into a shell command would be run or dropped.
- **Run it outside plan mode,** because plan mode can only write the plan
  file.
- **Use the OS temp directory only for a quick pickup,** because a reboot
  or a cleanup can clear it.
- **Pick another place than the project's `tmp/` in a worktree** you will
  remove soon, because the file goes with the worktree.
- **Your own path can show up in `git status`,** because Claude changes no
  ignore rule there, unless it is inside the project's `tmp/`. It tells you
  when that happens.
- **Delete it when it is used up.** The skill never cleans up by itself; a
  session with it loaded offers to delete the file.

The full rules are in [`SKILL.md`](SKILL.md).
