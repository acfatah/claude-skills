# open-pr

An [agent skill](https://skills.sh) for one request typed again and again:
"commit the changes in a worktree and open a PR". Run `/open-pr` and Claude
moves the uncommitted changes into a new worktree, runs the repo's checks,
commits them, and opens a draft PR. It chains
[`plans-and-roadmaps`](../plans-and-roadmaps) for the worktree,
[`commit-messages`](../commit-messages) for the message, and
[`auto-pr`](../auto-pr) for the push and the PR.

## What it is

- **Lists the files first.** It shows every file from `git status --short`
  in one line before moving anything, so changes from an earlier session
  are not swept in unseen.
- **Bases the worktree on HEAD,** where the changes were written, so
  moving them cannot conflict. If HEAD has commits the base lacks, it
  lists them and asks whether the PR should include them.
- **Moves the changes safely.** It stashes them with a tag, applies the
  stash by SHA in the worktree, and drops the entry only after the commit
  holds every listed file. Until then, the stash is the backup.
- **Runs the repo's checks** before committing, and stops on a failure,
  with the changes left in the worktree.
- **Commits once,** staged by path, with a Conventional Commits message.
  When the diff holds unrelated changes, it proposes a split and asks.
- **Opens a draft PR** through `auto-pr`'s Opening a PR on request, or a
  ready one with `--ready`.
- **Counts as your commit request.** Typing `/open-pr` asks for this one
  commit, push and PR. It does not turn on Auto-commit or Auto-PR.

## What it is not

- **Not a reviewer.** It runs the repo's checks, not a code review.
- **Not a PR watcher.** It stops once the PR is open.
- **Not a self-starter.** Model invocation is off, so Claude never runs it
  unless you type it.
- **Not a cleanup tool.** It never removes the worktree; after the merge,
  [`post-merge-cleanup`](../post-merge-cleanup) does.

## When not to use

- **The work is already committed** on a topic branch → ask "open a PR",
  which [`auto-pr`](../auto-pr) handles without committing anything.
- **You want the change reviewed and watched until it merges** → type the
  built-in `/ship`. It works in the current checkout, reviews the change,
  and watches the PR for up to 7 days.
- **You want several commits as you work** → run a plan in Auto-PR mode;
  see [`auto-commit`](../auto-commit) and [`auto-pr`](../auto-pr).
- **The repo is not on GitHub,** or `gh` is not signed in → not covered;
  the preconditions stop the run.

| Aspect       | `/ship` (built-in)                    | `/open-pr`                              |
|--------------|---------------------------------------|-----------------------------------------|
| Worktree     | Not in its description                | Always creates one                      |
| Code review  | Reviews the change first              | None; run `/code-review` yourself       |
| After the PR | Watches it until merged or closed, up to 7 days | Stops once the PR is open     |

The `/ship` column comes only from its built-in description.

**Negative example:** "Open a PR" on a branch with committed work does not
need this skill; `auto-pr` pushes and opens it, and never commits.

## Install

```bash
bunx skills add acfatah/claude-skills -s open-pr -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/open-pr" ~/.claude/skills/open-pr
```

It also needs [`plans-and-roadmaps`](../plans-and-roadmaps),
[`commit-messages`](../commit-messages), [`auto-pr`](../auto-pr) and
[`pr-summary`](../pr-summary) installed, plus `git` and a signed-in `gh`.

## Usage

### How it loads

- **By name only.** Model invocation is disabled, so Claude never loads it
  from a description match. Type `/open-pr`.
- **Arguments:** an optional topic, which names the worktree, the branch
  and the PR summary file; `--base <branch>` for a base other than the
  default branch; `--ready` for a ready PR.
- **What Claude asks back:** usually nothing. It asks when HEAD has
  commits the base lacks, or when the diff looks like several unrelated
  changes.

### Example prompts

- **Pick a topic for me:** `/open-pr`
- **Named topic:** `/open-pr reply-style-tables`
- **Another base:** `/open-pr login-form --base dev`
- **Ready for review:** `/open-pr fix-typo --ready`
- **From inside a worktree:** `/open-pr`, which commits there and creates
  no new worktree.

Gotchas:

- **The stash list is shared** by every worktree and session. The skill
  tags its entry `open-pr-<topic>` and applies it by SHA; a leftover entry
  with that tag stops the next run until you deal with it.
- **Ignored files are not carried.** Only tracked and untracked changes
  move; files git ignores stay in the main checkout.
- **Everything in `git status` goes.** Check the file list Claude shows
  first, and stash or commit unrelated work before you go on.
- **A failed check leaves the changes in the worktree,** not the main
  checkout. Fix them there and run `/open-pr` again from inside it; that
  run drops the leftover stash entry once its commit lands.

The full rules are in [`SKILL.md`](SKILL.md).
