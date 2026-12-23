# handoff

An [agent skill](https://skills.sh) for passing work from one Claude
session to another by hand. Type `/handoff` with what the next session is
for, and Claude writes one document that a fresh session can continue from,
then gives you the prompt to paste there. Your current session goes on
unchanged.

## What it is

- **Tailored to a purpose.** The argument says what the next session is
  for, and the document keeps only what bears on it.
- **Saved in the main checkout,** at `<main>/.claude/handoffs/<topic>.md`,
  git-ignored through `info/exclude`. Removing a worktree cannot delete it.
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
  planning brief to the same folder.
- **You only want to know where things stand** →
  [`session-recap`](../session-recap), which writes no file.

**Negative example:** "Continue this tomorrow" on the same branch does not
need it; `session-sync` recaps from the repo when you return.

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

It works better with [`session-sync`](../session-sync) installed, which
describes how a worktree session writes to the main checkout.

## Usage

### How it loads

- **By name only.** Model invocation is disabled, so Claude never loads it
  from a description match. Type `/handoff`.
- **Argument:** an optional purpose, in your own words. Without one, Claude
  uses the open next step and says which purpose it picked.
- **What Claude asks back:** usually nothing. It asks for the purpose when
  several unrelated threads are open and you gave none.

### Example prompts

- **Side task:** `/handoff fix the flaky upload test we found`
- **Another repo:** `/handoff update the API client in ../web to match`
- **Prototype:** `/handoff prototype the queue design and report back`
- **Second opinion:** `/handoff review the schema decision with fresh eyes`
- **Pick a purpose for me:** `/handoff`

Gotchas:

- **Read the Assumed list before you hand it over,** because the next
  session has no other way to know what was never checked.
- **Pass the path, not the text,** because backticks and `$(...)` pasted
  into a shell command would be run or dropped.
- **Run it outside plan mode,** because plan mode can only write the plan
  file.
- **Delete it when it is used up.** Nothing cleans `.claude/handoffs/`
  automatically; a session with the skill loaded offers to.

The content rules are adapted from Matt Pocock's
[`handoff`](https://github.com/mattpocock/skills/blob/HEAD/skills/productivity/handoff/SKILL.md)
skill, which saves to the OS temp directory instead.

The full rules are in [`SKILL.md`](SKILL.md).
