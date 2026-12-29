---
name: rebase-onto-base
description: Rebase the current branch onto its base (the PR's base, else dev, else the default branch) and push it - commits uncommitted work with the session's suggested message, keeps a backup ref, resolves conflicts with approval, runs the repo's checks, then pushes with --force-with-lease after one confirmation
argument-hint: "[base] [--no-push]"
disable-model-invocation: true
---

# Rebase Onto Base v1.0.1

Rebase the current branch, usually in a worktree, onto its base branch,
then push it. Arguments: "$ARGUMENTS"

## Arguments

- **Base:** a branch name, such as `dev`. When it is empty, Step 2 picks
  one.
- **`--no-push`:** stop after the checks in Step 8; push nothing.

## What typing it authorizes

Typing `/rebase-onto-base` is the user's explicit request, for this run
only, to:

- **Commit once** the uncommitted changes, but only with a message
  already suggested in this session that is still up to date (Step 4).
- **Rebase** the current branch onto `origin/<base>`.
- **Push** the current branch to its own upstream: a plain push without
  asking, or `--force-with-lease` after one confirmation (Step 9).
- **Nothing more.** It does not start Auto-commit or Auto-PR, and it is
  never saved to memory or inferred. Model invocation is off, so Claude
  never starts this skill itself.

## Preconditions

Check these before changing anything. On a failure, say which check
failed and stop, with nothing changed.

- **In a git repo,** on a branch: `git branch --show-current` is not
  empty.
- **Not a protected branch,** as the `auto-commit` skill's Protected
  branches section defines it, and not the base itself.
- **No operation in progress:** none of `rebase-merge`, `rebase-apply`,
  `MERGE_HEAD` or `CHERRY_PICK_HEAD` exists under
  `git rev-parse --git-dir`.
- **`origin` exists:** `git remote get-url origin` succeeds.

## Steps

### Step 1. Note the branch

Record `<branch>` (`git branch --show-current`) and its upstream:
`git rev-parse --abbrev-ref --symbolic-full-name @{u}`. With no
upstream, the push target is `origin/<branch>`.

### Step 2. Pick the base

Take the first that applies, and say which one and why:

1. **The argument,** when given.
2. **The open PR's base:**
   `gh pr view --json baseRefName -q .baseRefName`, when `gh` is signed
   in and the branch has an open PR.
3. **`dev`,** when `git ls-remote --exit-code --heads origin dev`
   succeeds.
4. **The default branch,** found as the Protected branches section says.

Stop if the base does not exist on `origin`.

### Step 3. Fetch

    git fetch origin <base>
    git fetch origin <branch>        # only when it exists on origin

Record `<old-remote>`: the SHA of `origin/<branch>`, or `none`. Step 9
pins the lease to it, so a push made by someone else after this fetch is
never overwritten.

### Step 4. Commit uncommitted work

Skip this step when `git status --short` is empty.

- **Find the suggestion:** the last commit message suggested in this
  session, under the `CLAUDE.md` rule that suggests one after each
  finished change.
- **Up to date** means every file in `git status --short` belongs to the
  change it describes, and no file changed after it was suggested. A
  suggestion lost to a context summary counts as none.
- **Up to date:** commit with it, without asking. Use the message
  exactly as suggested. Stage by path, `git add -- <paths>`, never
  `git add -A`, `git add .` or `git commit -a`. Say the short SHA and
  subject.
- **None, or out of date:** stop and ask, offering:
  - **a) Suggest a message now** (default): load the `commit-messages`
    skill, write one, show it, and commit only after approval.
  - **b) Stop:** leave the changes and end the run.
- **Hooks fail:** stop and report. Never `--no-verify`, and never stash
  to get around the dirty tree.

### Step 5. Check whether a rebase is needed

If `git merge-base --is-ancestor origin/<base> HEAD` succeeds, the branch
already contains the base. Say so, skip Steps 6 to 8, and go to Step 9.

Otherwise, record `<count>`: `git rev-list --count origin/<base>..HEAD`,
the commits to replay.

### Step 6. Back up, then rebase

    git update-ref refs/rebase-backup/<branch>/<YYYYMMDD-HHMM> HEAD
    git rebase origin/<base>

- **The backup ref** stays out of `git branch` and is never pushed. The
  report gives the command to restore it.
- **Never** pass `--onto`, `-i`, `--autosquash` or `--root`.

### Step 7. Resolve conflicts

While the rebase stops on a conflict:

1. **Show** the commit being replayed
   (`git log -1 --format='%h %s' REBASE_HEAD`) and the conflicted files
   (`git diff --name-only --diff-filter=U`).
2. **Propose a resolution per file:** read both sides and the commit's
   intent, and show the resolved hunks.
3. **Ask once per stop** with AskUserQuestion:
   - **Apply** (default): write the resolutions.
   - **Change:** take the user's correction, then ask again.
   - **Abort:** `git rebase --abort`; the branch is back as it was. Stop
     and report.
4. **Continue:** `git add -- <files>`, then
   `GIT_EDITOR=true git rebase --continue`.

- **Empty commit after resolving,** when git reports nothing to commit:
  ask before `git rebase --skip`. Never skip on your own.
- **Never** resolve a conflict without approval, and never use
  `-X ours` or `-X theirs`.

### Step 8. Run the checks

Run the checks the repo's `CLAUDE.md` names before a commit, and its
tests, lint or type check when they exist. On a failure, stop before
pushing. Report the error and the restore command; never reset on your
own.

### Step 9. Push

Skip it with `--no-push`. Otherwise, pick the case:

| Case | Command | Ask first? |
|---|---|---|
| `<old-remote>` is `none` | `git push -u origin HEAD:<branch>` | No |
| HEAD equals `<old-remote>` | none; say it is up to date | No |
| `<old-remote>` is an ancestor of HEAD | `git push origin HEAD:<branch>` | No |
| Anything else (history rewritten) | `git push --force-with-lease=<branch>:<old-remote> origin HEAD:<branch>` | Yes, once |

- **The question** names the old and new tips, `<count>`, and whether an
  open PR will update. The options are **Force-push** (default) and
  **Don't push**.
- **Use the upstream's remote and name** from Step 1 in place of
  `origin` and `<branch>` when they differ.
- **Lease rejected:** someone pushed after Step 3. Stop and report;
  never retry with `--force` or a fresh lease.
- **Hooks fail:** stop and report. Never `--no-verify`.

## Report

Follow the user's report format (Result, Checks, Not done), then add:

- **Base:** `<base>` and how Step 2 picked it.
- **Commit:** the Step 4 commit's short SHA and subject, or `none`.
- **Rebase:** `<count>` commits replayed, conflicts resolved per file,
  or `already up to date`.
- **Push:** the command run, or why none ran.
- **PR:** its URL from `gh pr view --json url -q .url`, when there is one.
- **Backup:** the ref, and the restore command
  `git reset --hard refs/rebase-backup/<branch>/<stamp>`. Backups are
  kept across runs: list them with `git for-each-ref refs/rebase-backup/`
  and delete one with `git update-ref -d <ref>`.
- **Other checkouts:** after a force-push, any other clone or session on
  this branch must run `git fetch` and
  `git reset --hard origin/<branch>`. A plain pull would merge the old
  history back in.

## Never

- **Rebase or push** a protected branch, the base, or any branch but the
  current one.
- **Force without a lease,** or with a lease other than `<old-remote>`.
- **Commit** with a stale or invented message without approval, amend,
  or skip hooks.
- **Stash** the user's changes, or stage by wildcard.
- **Delete the backup ref,** or reset to it, unless asked.
- **Change the PR,** its base, title, body or draft state.
