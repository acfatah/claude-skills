# rebase-onto-base

An [agent skill](https://skills.sh) for one request typed again and again:
"rebase this worktree onto dev and push it". Run `/rebase-onto-base` and
Claude commits any finished work with the message it already suggested,
rebases the branch onto its base, resolves conflicts with you, runs the
repo's checks, and pushes. It chains
[`commit-messages`](../commit-messages) when it has to write a message.

## What it is

- **Picks the base:** the argument, else the open PR's base, else `dev`
  when it exists on `origin`, else the default branch. It says which one
  and why.
- **Fetches first,** so the rebase targets `origin/<base>`, not a stale
  local copy.
- **Commits finished work** with the commit message already suggested in
  the session, without asking, when it still covers every changed file.
  With no such message, it stops and offers to write one.
- **Keeps a backup** of the old tip under `refs/rebase-backup/`, which
  stays out of `git branch` and is never pushed. The report gives the
  restore command.
- **Resolves conflicts with you:** at each stop it shows the commit
  being replayed and a proposed resolution per file, and waits for
  Apply, Change or Abort.
- **Runs the repo's checks** after the rebase, and pushes nothing when
  they fail.
- **Pushes safely:** a branch never pushed, or one that only gained
  commits, goes up without asking. A rewritten branch is pushed with
  `--force-with-lease` pinned to the SHA it fetched, after one
  confirmation.

## What it is not

- **Not an interactive rebase.** It never squashes, reorders or drops
  commits.
- **Not a PR tool.** It never opens a PR or changes one; an open PR
  updates only because its branch moved.
- **Not a self-starter.** Model invocation is off, so Claude never runs it
  unless you type it.

## When not to use

- **You want the base merged in,** not rebased → ask Claude to
  `git merge origin/dev`. It keeps history and needs no force-push.
- **Merging a session-sync fork back** into its topic branch → use
  [`session-sync`](../session-sync), which has its own Rebase strategy.
- **The work is uncommitted and has no PR yet** → type `/open-pr`; see
  [`open-pr`](../open-pr).
- **You want a PR's conflicts handled while it waits for review** → type
  the built-in `/steward`.

**Negative example:** on `main` itself, `/rebase-onto-base` stops at its
preconditions: it never rebases or pushes a protected branch or the base.

## Install

```bash
bunx skills add acfatah/claude-skills -s rebase-onto-base -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/rebase-onto-base" ~/.claude/skills/rebase-onto-base
```

It also needs [`commit-messages`](../commit-messages) and
[`auto-commit`](../auto-commit), whose Protected branches section it uses,
plus `git`. `gh` is optional: with it, the open PR's base is found and
its URL reported.

## Usage

### How it loads

- **By name only.** Model invocation is disabled, so Claude never loads it
  from a description match. Type `/rebase-onto-base`.
- **Arguments:** an optional base branch, and `--no-push` to stop after
  the checks.
- **What Claude asks back:** a message when there is no up-to-date
  suggestion, an approval at each conflict, and one confirmation before a
  force-push.

### Example prompts

- **Default base:** `/rebase-onto-base`
- **Named base:** `/rebase-onto-base dev`
- **Rebase onto main instead:** `/rebase-onto-base main`
- **Rebase, check, don't push:** `/rebase-onto-base --no-push`
- **Named base, no push:** `/rebase-onto-base dev --no-push`

Gotchas:

- **A force-push breaks other checkouts** of the branch. Another clone or
  session must run `git fetch` and `git reset --hard origin/<branch>`; a
  plain pull merges the old history back in.
- **A lost suggestion means a question.** After a context summary, the
  earlier suggested message may be gone, and Claude asks instead of
  committing.
- **Backup refs pile up.** Each run adds one under `refs/rebase-backup/`;
  list them with `git for-each-ref refs/rebase-backup/` and delete old
  ones with `git update-ref -d <ref>`.
- **A rejected lease is a stop, not a retry.** Someone pushed after the
  fetch; fetch, look at their commits, and run it again.

The full rules are in [`SKILL.md`](SKILL.md).
