---
name: handoff
description: Write a handoff document from this conversation for another Claude session to pick up - saved where you choose (project tmp, OS tmp or your own path), with verified and assumed findings kept apart, and the launch command and first prompt to paste
argument-hint: "[what the next session is for] [--to <path>]"
disable-model-invocation: true
---

# Handoff v1.1.1

Write one document that lets a fresh session, with none of this
conversation, continue the work. Arguments: "$ARGUMENTS"

## Arguments

- **Purpose:** free text saying what the next session is for. Keep what
  bears on it, and leave the rest out.
- **No purpose:** use the open next step of this conversation, and say which
  purpose you picked. Ask only when several unrelated threads are open.
- **`--to <path>`:** where to save it. Plain words that say so, such as
  "save it to ~/notes", count too. A path that is only part of the
  purpose, such as "update the client in ../web", does not.
- **An existing handoff to continue from,** such as "continue from
  tmp/handoff-api_client.md": write no new handoff, skip the purpose and
  save-location questions, and go to Picking one up.

## When another tool fits better

In the first two cases, say so in one line, then write the handoff anyway
unless the user stops you; typing `/handoff` is the request. In the third,
say so and write no handoff here.

- **Same task, same directory, only the context is full:** `/compact`.
- **Pausing, or several sessions on one branch or PR:** the
  `session-sync` skill's sessions file.
- **The next session must plan with a tool this one lacks:** the
  `plans-and-roadmaps` skill's planning brief. Follow that skill's steps instead
  of these.

## Where to save

**Path given:** use it, and do not ask. Otherwise ask with
AskUserQuestion, before writing, in the same call as the purpose question
when there is one:

- **Question:** "Where should I save the handoff? Pick Other to type your
  own path."
- **Project tmp (Recommended):** `<root>/tmp/`, with `<root>` from
  `git rev-parse --show-toplevel`, or the current directory outside a git
  repo. Easy to find, and kept with the project.
- **OS tmp:** `${TMPDIR:-/tmp}/`. Outside every project, so it suits work
  that crosses projects. It can be cleared by a reboot.
- **Their own path** is the "Other" answer the tool adds by itself; do not
  add an option for it.

Show the resolved absolute path in each option's description. If the
question is dismissed, write nothing and say so. Never remember the answer
for the next run.

## File

- **Name:** `handoff-<topic>.md`, with `<topic>` a short snake_case name
  for the purpose. A given path that ends in `.md` is the file itself; any
  other given path is a folder. Expand `~`, and create a missing folder.
- **Name taken:** read the existing file. Update it when it is this
  conversation's own handoff; otherwise pick another name. When the user
  gave that exact file and it is not this conversation's own, ask before
  replacing it.
- **Project tmp: ignore it first.** In a git repo, unless
  `git check-ignore -q <file>` succeeds, append `/tmp/handoff-*` to
  `git rev-parse --git-path info/exclude`, not the tracked `.gitignore`.
  Ignore only that pattern, since a repo may track other files in `tmp/`.
- **OS tmp: make it private.** Run `chmod 600 <file>` after writing, since
  other users of the machine can read that folder.
- **Copied files:** name each one `handoff-<topic>-<name>.<ext>`, and give
  it the same ignore or `chmod 600` step as the handoff.
- **Any other path: change no ignore rule.** When it is inside a git repo
  and not ignored, say that git will list it as untracked. A given path
  inside the project tmp or OS tmp follows that folder's rule above instead.
- **Write refused,** such as a path in the main checkout from a worktree
  session: say so and ask for another path. Never work around it.
- **In plan mode:** only the plan file can be written. Say so and stop,
  before asking for a path; the user runs `/handoff` again after leaving
  plan mode.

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
- **Only reachable paths.** The session scratchpad is not kept. Copy what
  the next session needs next to the handoff, named as Copied files under
  File says, or put the content in the document.
- **Absolute paths.** The next session may start in another project, where
  a relative path points somewhere else.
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
   for each other directory it edits. When the handoff sits outside that
   directory, add its folder too, except when that folder is the whole OS
   temp directory.
3. **The first prompt,** in a fenced block:
   `Read <absolute path>, check its claims against the current state, then continue from its Next step.`
4. **How long it lasts:** OS tmp can be cleared by a reboot or a cleanup;
   a project tmp in a linked worktree goes when the worktree is removed.
   Say the one that applies.
5. **What to look at,** when Assumed is not empty: the user may know the
   answers.

Give the path, never the document's text inside a shell command:
backticks and `$(...)` in it would be run or dropped by the shell.

This session goes on as before. Do not launch the next session yourself.

## Picking one up

This applies when the user types `/handoff` with an existing handoff to
continue from, or asks a session with this skill loaded to continue from
one. The first prompt covers a session without it.

1. **Check** State, Assumed, and any Verified finding the Next step relies
   on against the current state, and report what changed before acting.
2. **Work** from the Next step.
3. **Offer to delete the file** once its work is done, or once a plan
   holds its content. Delete it only when the user agrees.
