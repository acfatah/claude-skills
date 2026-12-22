# open-pr

An [agent skill](https://skills.sh) for one request typed again and again:
"commit the changes in a worktree and open a PR". Run `/open-pr` and Claude
moves the uncommitted changes into a new worktree, runs the repo's checks,
commits them, and opens a draft PR. With nothing uncommitted, it builds the
work you agreed on in the conversation instead, then does the same. It chains
[`plans-and-roadmaps`](../plans-and-roadmaps) for the worktree,
[`commit-messages`](../commit-messages) for the message, and
[`auto-pr`](../auto-pr) for the push and the PR.

## What it is

It has two modes, picked from `git status --short`:

| Tree  | Conversation            | Mode                                        |
|-------|-------------------------|---------------------------------------------|
| Dirty | Anything                | Carry: commit those changes only            |
| Clean | Holds agreed work       | Build: write that work, then commit it      |
| Clean | Holds no agreed work    | Stops with nothing changed                  |

**Carry mode:**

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

**Build mode:**

- **Builds only agreed work:** what you asked for or said yes to, or the
  one concrete recommendation Claude made before you typed `/open-pr`.
- **Prints a brief and goes on:** goal, files, commits, checks, and the
  defaults it assumed. It asks only when you picked none of several
  options, or an open question would change the result.
- **Starts from `origin/<base>`,** fetched first, so the PR holds only the
  new work.
- **Commits once per logical change,** each after its checks pass.
- **Puts the goal and the assumptions in the PR,** so you can review the
  code against the intent.

**Both modes:**

- **Opens a draft PR** through `auto-pr`'s Opening a PR on request, or a
  ready one with `--ready`.
- **Counts as your commit request.** Typing `/open-pr` asks for this run's
  commits, one push and one PR. It does not turn on Auto-commit or Auto-PR.

## What it is not

- **Not a planner.** Work with several phases or open design decisions
  stops the run, with a suggestion to use plan mode and Auto-PR.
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
- **The work needs a plan,** such as several phases → run it in Auto-PR
  mode; see [`auto-commit`](../auto-commit) and [`auto-pr`](../auto-pr).
- **The repo is not on GitHub,** or `gh` is not signed in → not covered;
  the preconditions stop the run.

| Aspect       | `/ship` (built-in)                    | `/open-pr`                              |
|--------------|---------------------------------------|-----------------------------------------|
| Worktree     | Not in its description                | Creates one, unless already inside one  |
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
[`auto-commit`](../auto-commit), [`commit-messages`](../commit-messages),
[`auto-pr`](../auto-pr) and [`pr-summary`](../pr-summary) installed, plus
`git` and a signed-in `gh`.

## Usage

### How it loads

- **By name only.** Model invocation is disabled, so Claude never loads it
  from a description match. Type `/open-pr`.
- **Arguments:** an optional topic, which names the worktree, the branch
  and the PR summary file; `--base <branch>` for a base other than the
  default branch; `--ready` for a ready PR.
- **What Claude asks back:** usually nothing. In carry mode, it asks when
  HEAD has commits the base lacks, or when the diff looks like several
  unrelated changes. In build mode, it asks when the agreed work is
  unclear, or when it builds on commits you have not pushed.

### Example prompts

- **Pick a topic for me:** `/open-pr`
- **Named topic:** `/open-pr reply-style-tables`
- **Another base:** `/open-pr login-form --base dev`
- **Ready for review:** `/open-pr fix-typo --ready`
- **From inside a worktree:** `/open-pr`, which commits or builds there
  and creates no new worktree.
- **Build what we just agreed:** `/open-pr handoff-skill`, typed with a
  clean tree after Claude recommended adding that skill.

Gotchas:

- **Leave plan mode first.** It blocks edits, so the run stops there.
- **Build in the same conversation.** A new session holds no agreed work,
  so a clean tree stops the run.
- **Uncommitted changes win.** With a dirty tree, agreed work is not built;
  the report names it. Commit or stash the changes first to build it.
- **A worktree whose branch already has a PR** stops a build, even when
  that PR is merged. Leave the worktree and type `/open-pr` again.
- **A stopped build pushes nothing.** Its commits and edits stay in the
  worktree; type `/open-pr` there, in the same conversation, to continue.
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
