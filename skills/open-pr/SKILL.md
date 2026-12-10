---
name: open-pr
description: Commit the uncommitted changes in a new worktree and open a draft PR - moves them with a tagged stash, runs the repo's checks, commits once, then pushes and opens the PR through auto-pr
argument-hint: [topic] [--base <branch>] [--ready]
disable-model-invocation: true
---

# Open PR v1.0.0

Move the uncommitted changes into a new worktree, commit them, and open a
PR. Arguments: "$ARGUMENTS"

## Arguments

- **Topic:** one plain word or kebab-case phrase, with no `/`. It names
  the worktree, the branch and `drafts/PR_SUMMARY-<topic>.md`. When it is
  empty, pick a short topic from the diff and say it.
- **`--base <branch>`:** the PR base. Default: the repo's default branch.
- **`--ready`:** open the PR ready for review. Default: a draft.

## What typing it authorizes

Typing `/open-pr` is the user's explicit request to commit and push, for
this run only:

- **One commit** of the files listed in Step 1, or the split the user
  approves in Step 6.
- **One push** of the new branch, creating its upstream, and **one PR**,
  as the `auto-pr` skill's Opening a PR on request allows.
- **Nothing more.** It does not start Auto-commit or Auto-PR, and it is
  never saved to memory or inferred. Model invocation is off, so Claude
  never starts this skill itself.

## Preconditions

Check these before changing anything. On a failure, say which check
failed and stop, with nothing changed.

- **In a git repo.** Outside one, say so and stop.
- **Something to commit.** `git status --short` is not empty. Untracked
  files count; ignored files do not.
- **`auto-pr` preconditions** pass for the branch the run commits to, on
  their no-upstream path: `origin` is `gh`'s repo, the base exists on
  `origin`, `gh` is signed in, and the branch name is free on the remote.

When the run creates a worktree (not from inside one, see Step 2), also:

- **No stash entry for this topic:** `git stash list --format='%gs'` has
  no line ending in `open-pr-<topic>`. A leftover one is a backup from an
  earlier run; name it and stop.
- **The worktree path is free:** `.claude/worktrees/<topic>` does not
  exist in the main checkout.

## Steps

### Step 1. List the files

Show the `git status --short` files in one line, and say they will move
into the worktree. Changes from an earlier session are swept in too, so
the list is the user's chance to stop the run.

### Step 2. Pick the base and the tool

- **Already in a linked worktree,** when `git rev-parse --absolute-git-dir`
  differs from `git rev-parse --path-format=absolute --git-common-dir`:
  create nothing and carry nothing. Stop if its branch is protected (see
  the `auto-commit` skill's Protected branches); else go to Step 5. The
  topic defaults to the branch name without its `worktree-` or `<type>/`
  prefix. This is the rerun after a failed check: Step 7 then drops that
  run's leftover `open-pr-<topic>` entry, if there is one.
- **Base on HEAD.** The changes were written against it, so the carry in
  Step 4 cannot conflict.
- **Unpushed commits.** If `git rev-list --count origin/<base>..HEAD` is
  not 0, list those commits and ask whether the PR should include them.
  If not, stop; suggest pushing them or moving them to a branch first.
- **Built-in or git.** Read `worktree.baseRef` as the
  `plans-and-roadmaps` skill's Worktrees section says. Use the built-in
  `EnterWorktree name=<topic>` when that base is HEAD: `head`, or `fresh`
  with HEAD equal to `origin/<default>`. Otherwise use
  `git worktree add --no-track -b <type>/<topic> <main>/.claude/worktrees/<topic> <HEAD sha>`
  and `EnterWorktree path=`, where `<type>` is the commit type Step 6
  will use, such as `feat`.
- **Ignore `.claude/worktrees/`** first, as that skill's Creating and
  entering says.

### Step 3. Stash in the main checkout

Before entering the worktree:

    git stash push -u -m "open-pr-<topic>"
    git stash list --format='%H %gs'

Note the SHA on the `open-pr-<topic>` line. The stash list is shared by
every worktree and session, so always use that SHA or that tag, and never
a bare `git stash pop`. The main checkout is now clean.

### Step 4. Enter and apply

1. **Enter** with the tool from Step 2. For the built-in, check right
   after: `git rev-parse HEAD` must equal the HEAD noted in Step 2. On a
   mismatch, treat it as a conflict below.
2. **Apply by SHA:** `git stash apply <sha>`. Never pop: the entry stays
   as the backup until Step 7.
3. **On a conflict:**
   - **Clean the worktree** with `git reset --hard` and `git clean -fd`.
     Run them only in the new worktree, which held nothing else.
   - **Return:** `ExitWorktree action=keep`.
   - **Restore** with `git stash apply <sha>` in the main checkout, then
     drop the entry, found by its tag as in Step 7.
   - **Stop** and report the conflicting files, the empty worktree's path
     and branch, and that nothing was pushed.

### Step 5. Run the checks

Run the checks the repo's `CLAUDE.md` names before a commit, and its
tests, lint or type check when they exist. On a failure, stop before
committing and report the error. The changes stay in the worktree for
fixing, and the stash entry stays as the backup.

### Step 6. Commit

- **Message:** load the `commit-messages` skill and follow it, or the
  repo's explicit convention.
- **Stage by path:** only the Step 1 files, with `git add -- <paths>`.
  Never `git add -A`, `git add .` or `git commit -a`.
- **Unrelated changes:** when the diff holds clearly unrelated changes,
  propose a split into several commits, with a message each, and ask.
  Commit only the answer.
- **Hooks fail:** stop and report. Never `--no-verify`.

### Step 7. Verify, then drop the stash

1. **Check the commit:** `git show --name-only --format= HEAD` lists every
   Step 1 file (all the run's commits, after a split), and
   `git status --short` is empty.
2. **Drop the entry** only then: find its line in
   `git stash list --format='%gd %gs'` by the `open-pr-<topic>` tag, and
   run `git stash drop stash@{<n>}`.
3. **On a mismatch,** keep the entry and stop. Name the missing files.

### Step 8. Push and open the PR

Load the `auto-pr` skill and follow its Opening a PR on request section,
with this topic for the summary file and this base. The tree is clean
now, so its uncommitted-changes question does not arise. `--ready` is the
request for a ready PR; otherwise the PR is a draft.

## Report

Follow the user's report format (Result, Checks, Not done), then add:

- **PR:** the lines from the `auto-pr` skill's Stop or finish report.
- **Worktree:** its path and branch. The session stays in it.
- **Commit:** short SHA and subject.
- **Next:** after the merge, the `post-merge-cleanup` skill removes the
  worktree and both branches.

## Never

- **Remove the worktree,** or call `ExitWorktree` except on a conflict in
  Step 4.
- **Pop the stash,** or drop the entry before Step 7 passes.
- **Commit on a protected branch,** amend, force-push, or skip hooks.
- **Stage by wildcard,** or commit files outside the Step 1 list.
- **Merge the PR,** mark it ready, or change its base.
