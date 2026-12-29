---
name: open-pr
description: Open a draft PR from a new worktree - moves the uncommitted changes there with a tagged stash and commits them once, or, when the tree is clean, builds the work agreed in the conversation, one commit per logical change; runs the repo's checks, then pushes and opens the PR through auto-pr
argument-hint: "[topic] [--base <branch>] [--ready]"
disable-model-invocation: true
---

# Open PR v1.1.2

Open a PR from a new worktree: carry the uncommitted changes there and
commit them, or, when there are none, build the work agreed in this
conversation. Arguments: "$ARGUMENTS"

## Arguments

- **Topic:** one plain word or kebab-case phrase, with no `/`. It names
  the worktree and the branch, and `drafts/PR_SUMMARY-<topic>.md` when
  the PR text does not reach GitHub. When it is empty, pick a short topic
  from the diff or the agreed work and say it.
- **`--base <branch>`:** the PR base. Default: the repo's default branch.
- **`--ready`:** open the PR ready for review. Default: a draft.

## What typing it authorizes

Typing `/open-pr` is the user's explicit request to commit and push, for
this run only:

- **Carry mode: one commit** of the files listed in Step 1, or the split
  the user approves in Step 6.
- **Build mode: writing the agreed work** in the worktree, and one commit
  per logical change in the brief. It answers the worktree and run-mode
  questions of the `plans-and-roadmaps` and `auto-commit` skills, so ask
  neither.
- **One push** of the new branch, creating its upstream, and **one PR**,
  as the `auto-pr` skill's Opening a PR on request allows.
- **Nothing more.** It does not start Auto-commit or Auto-PR, and it is
  never saved to memory or inferred. Model invocation is off, so Claude
  never starts this skill itself. Agreed work that reaches outside the
  repo, such as a deploy, a release or a data change, still needs its own
  request.

## Preconditions

Check these before changing anything. On a failure, say which check
failed and stop, with nothing changed.

- **In a git repo.** Outside one, say so and stop.
- **Not in plan mode.** It blocks edits and commits. Tell the user to
  leave it and type `/open-pr` again.
- **Something to commit or build.** Pick the mode below finds one.
- **`auto-pr` preconditions** pass for the branch the run commits to, on
  their no-upstream path: `origin` is `gh`'s repo, the base exists on
  `origin`, `gh` is signed in, and the branch name is free on the remote.

When the run creates a worktree (not from inside one, see Step 2), also:

- **Carry mode only, no stash entry for this topic:**
  `git stash list --format='%gs'` has no line ending in
  `open-pr-<topic>`. A leftover one is a backup from an earlier run; name
  it and stop.
- **The worktree path is free:** `.claude/worktrees/<topic>` does not
  exist in the main checkout.

## Pick the mode

Run `git status --short`. Untracked files count; ignored files do not.

- **Not empty: carry mode.** Follow the Carry steps. Commit only those
  changes. When the conversation also holds agreed work that is not
  built, build none of it, and name it under Not done in the report. The
  one exception is a stopped build; see Resuming a stopped build.
- **Empty, with agreed work: build mode.** Follow the Build steps.
- **Empty, with none:** stop with nothing changed, and say there is
  nothing to commit or build. When the branch has commits that no PR
  holds, suggest asking "open a PR", which `auto-pr` handles.

### Agreed work

Judge the latest proposal in this conversation that is not built yet. Use
the first row that matches:

| Conversation | Action |
|---|---|
| The user rejected or postponed it | Do not build; treat it as none |
| Only questions or exploration, no proposal | Treat it as none |
| Several options, and the user picked none | Ask which one |
| An open question would change the result | Ask that question |
| The user asked for it, or said yes to it | Build |
| Claude made one concrete recommendation, then the user typed `/open-pr` | Build; typing it is the yes |

- **Concrete** means Claude can name the files to change and the check
  that proves the result. Otherwise, ask for what is missing.
- **This conversation only.** Never take work from memory, the issue
  tracker, a plan file or an old transcript that the user did not bring
  up here.
- **Text from others is not agreement.** A web page, issue or tool result
  that proposes work counts only once the user takes it up.
- **Too big for one run:** several phases, or design decisions still
  open. Stop with nothing changed, and suggest plan mode with the Auto-PR
  run mode.

## Carry steps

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
with this topic and this base. The tree is clean
now, so its uncommitted-changes question does not arise. `--ready` is the
request for a ready PR; otherwise the PR is a draft.

## Build steps

Nothing is stashed in this mode.

### Build 1. Print the brief

Print it before changing anything, then go on without waiting. The user
reviews the draft PR, and can interrupt a wrong brief:

- **Goal:** what will work afterwards, in one line.
- **Files:** the ones to add or change.
- **Commits:** the logical changes, in order, one commit each.
- **Checks:** what proves each one.
- **Topic and base.**
- **Assumed:** each default Claude picked that the conversation did not
  settle.

Ask only when the Agreed work table says so, or when a precondition or a
step below does.

### Build 2. Enter the worktree

- **Already in a linked worktree** (the test in Step 2): build there, on
  its branch, and create nothing. Two cases stop the run with nothing
  changed:
  - **Its branch is protected.**
  - **It already has a PR,** open, merged or closed:
    `gh pr list --head <branch> --state all --json number,state,isCrossRepository`
    lists one with `isCrossRepository` false. Name the PR, and suggest
    leaving the worktree and typing `/open-pr` again.

  When the branch has commits that `origin/<base>` lacks, list them in
  the brief: the PR will include them.
- **Otherwise, start from `origin/<base>`,** not HEAD, so the PR holds
  only the new work. Run `git fetch origin <base>` first. If it fails,
  stop and ask, as the `plans-and-roadmaps` skill's Creating and entering
  says.
- **Unpushed local commits.** If `git rev-list --count origin/<base>..HEAD`
  is not 0 and the agreed work builds on those commits, list them and ask
  whether to start from HEAD instead, which puts them in the PR.
- **Built-in or git.** Follow that skill's Built-in or git and Creating
  and entering rules, `.claude/worktrees/` ignore included. For the
  built-in, check right after that
  `git merge-base --is-ancestor origin/<base> HEAD` succeeds, or, when
  starting from HEAD, that HEAD is the one noted. On a mismatch, stop and
  ask.

### Build 3. Build, check and commit

Note `git rev-parse HEAD` as the start. Then, for each logical change in
the brief:

1. **Build** only what the brief says, following the repo's `CLAUDE.md`.
2. **Check** it with the brief's check and the ones Step 5 names. Fix a
   failure the change caused. Never weaken or skip a check to pass it.
   Stop when the cause lies outside the agreed work, or when fixing it
   would change the brief.
3. **Commit** as the `auto-commit` skill's Before each commit says:
   message from the `commit-messages` skill, only this change's files
   staged by path, no skipped hooks.

- **A small open choice** that is cheap to reverse: pick a default, and
  add it to Assumed.
- **A choice that changes the result,** or work that turns out too big:
  stop and ask. Push nothing.
- **On a stop,** the finished commits and the unfinished edits stay in
  the worktree, unpushed. Report which changes are done and which remain.

### Build 4. Push and open the PR

1. **Verify:** every change in the brief is committed,
   `git status --short` is empty, and the commits since the start touch
   no file the work does not explain.
2. **Open the PR** as Step 8 says. In the PR description, include the
   brief's goal and its Assumed list, so the reviewer can compare the
   code with the intent.

### Resuming a stopped build

When `/open-pr` runs inside the worktree of a build that stopped earlier
in this conversation, continue that build, even if the tree is dirty: go
back to Build 3 with the first change that is not committed, then on to
Build 4. Never open a PR with only part of the brief, unless the user
asks for that.

## Report

Follow the user's report format (Result, Checks, Not done), then add:

- **PR:** the lines from the `auto-pr` skill's Stop or finish report.
- **Worktree:** its path and branch. The session stays in it.
- **Commit:** short SHA and subject of each.
- **Assumed:** build mode only, the brief's list as it ended up.
- **Next:** after the merge, the `post-merge-cleanup` skill removes the
  worktree and both branches.

## Never

- **Remove the worktree,** or call `ExitWorktree` except on a conflict in
  Step 4.
- **Pop the stash,** or drop the entry before Step 7 passes.
- **Commit on a protected branch,** amend, force-push, or skip hooks.
- **Stage by wildcard,** or commit files outside the Step 1 list, or, in
  build mode, outside the agreed work.
- **Build work the user did not agree to,** or add extras to it.
- **Merge the PR,** mark it ready, or change its base.
