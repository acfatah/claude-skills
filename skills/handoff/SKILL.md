---
name: handoff
description: Write a handoff document from this conversation for another Claude session to pick up - saved git-ignored in the main checkout's .claude/handoffs/, with verified and assumed findings kept apart, and the launch command and first prompt to paste
argument-hint: "[what the next session is for]"
disable-model-invocation: true
---

# Handoff v1.0.0

Write one document that lets a fresh session, with none of this
conversation, continue the work. What the next session is for:
"$ARGUMENTS"

## Arguments

- **Purpose:** free text. Keep what bears on it, and leave the rest out.
- **Empty:** use the open next step of this conversation, and say which
  purpose you picked. Ask only when several unrelated threads are open.

## When another tool fits better

Say so in one line, then write the handoff anyway unless the user stops
you; typing `/handoff` is the request.

- **Same task, same directory, only the context is full:** `/compact`.
- **Pausing, or several sessions on one branch or PR:** the
  `session-sync` skill's sessions file.
- **The next session must plan with a tool this one lacks:** the
  `plans-and-roadmaps` skill's planning brief. It uses the same folder;
  follow that skill's steps instead of these.

## File

- **Path:** `<main>/.claude/handoffs/<topic>.md`, with `<topic>` a short
  snake_case name for the purpose. `<main>` is the path on the first
  `worktree` line of `git worktree list --porcelain`. A file in a linked
  worktree would be lost when that worktree is removed.
- **Outside a git repo:** use `.claude/handoffs/` in the current
  directory, and skip the ignore step.
- **Ignore it first.** Unless `git check-ignore -q .claude/handoffs/`
  succeeds, append `.claude/handoffs/` to
  `git rev-parse --git-path info/exclude`, not the tracked `.gitignore`.
- **Name taken:** read the existing file. Update it when it is this
  conversation's own handoff; otherwise pick another name. Never
  overwrite another session's handoff.
- **From a worktree session:** writes to `<main>` are refused there. Make
  the round trip in the `session-sync` skill's "Writing it from a
  worktree": `ExitWorktree action=keep`, write, then
  `EnterWorktree path=<wt>` back. If the exit or the write fails, print
  the document in chat for the user to save, and say it was not written.
- **In plan mode:** only the plan file can be written. Say so and stop;
  the user runs `/handoff` again after leaving plan mode.

## Before writing

Check the state you are about to describe, instead of recalling it:
`git status --short`, `git log --oneline -10`, and the branch, PR or
issue the work depends on. Whatever you did not check goes under Assumed.

## Document

Get the time from `date '+%Y-%m-%d %H:%M'`. Drop a section that has
nothing to say, except Goal, State and Next step.

```markdown
# Handoff: <purpose>

> **Written:** <YYYY-MM-DD HH:MM>. Everything here was true then and may have changed. Check branches, PRs, issues and files before acting on it.

## Goal

What the next session should achieve, and how to tell it is done.

## State

- **Directory:** /abs/path/to/work/in
- **Branch:** <branch> at <short sha>
- **Uncommitted:** <paths, or none>

## Decisions

- <decision>: <reason>. Rejected: <option>, because <reason>.

## Findings

### Verified

- <fact>, from <path:line, command or URL>

### Assumed

- <belief>; check it with <command or file>

## Open questions

- <question only the user can answer>

## Next step

The exact first action, then the command that verifies it.

## References

- <path or URL>: <what it holds>

## Suggested skills

- `<skill>`: <what for>
```

- **Keep the reasons.** The next session can read the diff, but not why a
  choice was made or what already failed.
- **Link, never copy.** Plans, issues, commits, diffs and docs go in by
  path, id or URL. Two copies drift apart.
- **Only durable paths.** The scratchpad and temp folders are not kept.
  Move what the next session needs next to the handoff, or put the content
  in the document.
- **Uncommitted work stays put.** Name the checkout that holds it, since
  another worktree cannot see it. Never commit or stash it for a handoff.
- **Redact** keys, tokens, passwords and personal data. Name where a
  secret lives, never its value.
- **Suggest only installed skills,** by the names in this session's list.
- **Not a plan.** Never put it under `.claude/plans/` or give it steps to
  approve; a fresh session could take it as an approved plan.

## Report

After writing, read the file once as a session that knows nothing else,
and fix what it could not follow. Then reply with:

1. **The path,** absolute.
2. **The launch command,** on one line, only when the next session starts
   in another directory: `cd <dir> && claude`, with `--add-dir <path>`
   for each other directory it edits.
3. **The first prompt,** in a fenced block:
   `Read <absolute path>, check its claims against the current state, then continue from its Next step.`
4. **What to look at,** when Assumed is not empty: the user may know the
   answers.

Give the path, never the document's text inside a shell command:
backticks and `$(...)` in it would be run or dropped by the shell.

This session goes on as before. Do not launch the next session yourself.

## Picking one up

This applies when the user asks a session with this skill loaded to
continue from a handoff. The first prompt covers a session without it.

1. **Check** the State and Assumed sections against the repo, and report
   what changed before acting.
2. **Work** from the Next step.
3. **Offer to delete the file** once its work is done, or once a plan
   holds its content. Delete it only when the user agrees.
