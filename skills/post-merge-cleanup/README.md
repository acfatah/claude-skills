# post-merge-cleanup

An [agent skill](https://skills.sh) that cleans up after a merged PR. It
removes the PR's worktree, then its local branch, then its remote branch,
for one branch per run, together with that branch's fork sub-branches. It
checks first that nothing can be lost, shows one summary, and asks once,
or not at all with `--yes`. Last, it fast-forwards the branch the PR
merged into, such as `main`, unless you add `--no-pull`. With `--dry-run`
it shows the summary and stops. With `--closed`, it also cleans up after
a PR closed without merging.

## What it is

- **Resolves one branch** from a branch name, a PR number, a worktree path,
  or nothing (the current worktree's branch).
- **Includes fork sub-branches.** A topic branch brings its
  `<topic-branch>--<role>` sub-branches from `session-sync`, and their
  worktrees, into the same run. A sub-branch named on its own is cleaned
  up alone, even while the topic is still open.
- **Checks before asking:** the PR is merged (or closed, with `--closed`)
  and no PR from the branch is still open, the local tip equals the PR
  head, the worktree is clean, it is not the default branch or
  the main worktree, and no symlinks point into the worktree. Any failure
  stops the run, except in a dry run. A sub-branch has no PR, so it must
  instead be integrated into its topic branch: an ancestor of it, or
  adding nothing when merged (a squash).
- **Works after squash and rebase merges.** It compares the tip with the
  merged PR head instead of relying on `git branch -d`.
- **Warns about worktree databases.** Before removing anything, it
  compares the database keys in the worktree's ignored env files with the
  main checkout's. A database the worktree uses of its own, such as a
  per-worktree MySQL database for a Laravel API, is named in the summary
  and the report as left behind. It never connects to or drops it.
- **Shows one summary** (PR, worktree, local and remote branch, ignored
  files that will be deleted, databases left behind, warnings), with one
  row per branch, and asks once. Sub-branches are removed before the topic
  branch.
- **Skips the prompt with `--yes`** (or `-y`) in your own invocation. The
  checks still run first and still stop the run; the summary is printed
  instead of asked.
- **Accepts closed PRs with `--closed`** in your own invocation. The
  newest PR from the branch must be closed without merging, and its head
  must equal the local tip. The summary marks it "closed, not merged" and
  lists the commits the default branch lacks. GitHub keeps them under
  `refs/pull/<n>/head`, so the report adds
  `git fetch origin pull/<n>/head:<b>` to the undo steps.
- **Previews with `--dry-run`.** It runs every check, lists every failure
  instead of stopping at the first, and prints the summary headed
  "Dry run: nothing will be removed". Then it stops without asking or
  removing anything, and gives the command to run for real.
- **Runs in order:** `git worktree remove`, `git branch -D`,
  `git push origin --delete`, `git fetch --prune origin`. Parts that are
  already gone are reported and skipped.
- **Updates the PR's base last.** It fast-forwards the branch the PR
  merged into, read from the PR's `baseRefName`: `main` for most PRs,
  `dev` or a topic branch for others. Where that branch is checked out in
  the main checkout it runs `git pull --ff-only`; where it is checked out
  nowhere, `git fetch origin <base>:<base>`. It never merges, rebases or
  resets. `--no-pull` skips it.
- **Notes the removal in plans.** Each untracked plan under the main
  checkout's `.claude/plans/` whose `> Worktree:` line names the removed
  worktree gets one sentence at the end of that line, such as
  `Worktree removed 2026-12-18 14:02 after PR #42 merged.` A finished
  plan then no longer points at a path that is gone. The summary lists
  these plans before you confirm.
- **Reports how to undo** each part, with the real SHA.

## What it is not

- **Not a sweep.** It never cleans up all merged branches; one run, one
  branch and its own `<b>--*` sub-branches.
- **Not a force tool.** It never uses `--force`, and never `rm -rf`s a
  worktree that `git worktree remove` refuses.
- **Not a standing approval.** Your "Clean up", or your `--yes`, covers
  one run; the next run asks again, even for the same branch, unless it
  also has `--yes`.
- **Not a database tool.** It names a worktree's own database but never
  drops it; you do that with your own tools.
- **Not for code cleanup.** Tidying code, files or imports is a different
  request.

## When not to use

- **The PR is still open,** or there is no PR → not covered; the skill
  stops at its first check. Fork sub-branches are the exception: they
  need no PR.
- **The PR was closed without merging** → add `--closed`; without it the
  skill stops and suggests the command.
- **The branch has commits after the merge** → not covered; the skill
  stops and shows both SHAs.
- **You want every merged branch gone at once** → not covered; run it once
  per branch.
- **`gh` is missing or not logged in** → the skill stops, because it cannot
  check the merge.

**Negative example:** "Clean up this function" does not load it; "cleanup"
and "housekeeping" load it only next to PR, branch, merged, or worktree
context.

## Install

```bash
bunx skills add acfatah/claude-skills -s post-merge-cleanup -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/post-merge-cleanup" ~/.claude/skills/post-merge-cleanup
```

## Usage

### How it loads

- **By description match.** "PR merged", "PR closed", "clean up the
  branch", "remove the worktree", "delete the merged branch", "abandoned
  branch".
- **"cleanup" and "housekeeping" only in context.** Next to PR, branch,
  merged, or worktree they load it; alone they do not.
- **By name, always.** `/post-merge-cleanup …` or "use the
  post-merge-cleanup skill".
- **Flags:** `--yes` (or `-y`), `--dry-run`, `--closed` and `--no-pull`,
  anywhere in the arguments.
- **What Claude asks back:** one summary with **Clean up** or **Cancel**.
  With `--yes`, nothing: it prints the summary and cleans up. With
  `--dry-run`, nothing either: it prints the summary and stops. For a
  detached worktree, it asks which branch is meant.

### Example prompts

- **Current worktree:** "PR merged, clean up." Run from inside the
  worktree; Claude leaves it with `ExitWorktree` before removing it.
- **By branch:** "Delete the merged branch `feat/login-form`."
- **Fork sub-branch:** "Clean up `feat/login--tests`, it's merged into
  `feat/login`."
- **By PR number:** "/post-merge-cleanup 42"
- **Without a prompt:** `/post-merge-cleanup 42 --yes`, which also
  pulls the base, as "PR merged, clean up with yes, then pull main" asked.
- **Keep the base as it is:** `/post-merge-cleanup 42 --yes --no-pull`
- **Preview only:** `/post-merge-cleanup 42 --dry-run`
- **Closed, not merged:** `/post-merge-cleanup 42 --closed`
- **By worktree path:** "Remove the worktree at
  `~/code/app-login-form`, the PR is merged."
- **Housekeeping:** "Housekeeping for the merged `fix/typo` branch."

Gotchas:

- **Ignored files are deleted.** `git worktree remove` deletes ignored
  files such as `drafts/`, `.env` or `.claude/plans/` without a word. The
  summary lists them before you confirm.
- **Tracked plans are not noted.** A plan that git tracks keeps its
  `> Worktree:` line as it is, so the cleanup never leaves the main
  checkout with changes. The report lists it.
- **Databases stay behind.** A database the worktree created outside its
  folder survives the cleanup. The summary names it only when the
  worktree's `.env` (or `.env.*`) sets different `DB_*` or
  `DATABASE_URL` values from the main checkout's; other setups are not
  detected. Only database names are shown, never passwords.
- **`--yes` deletes ignored files without asking.** They appear in the
  printed summary and the report, but nothing waits for you to read them.
- **Only your own `--yes` counts.** Auto-commit, Auto-PR, "unattended",
  "go ahead" and bypass-permissions mode never imply it, and Claude never
  adds it.
- **Only your own `--closed` counts.** Claude never adds it, even after a
  run stopped on a closed PR; it suggests the command for you to type.
- **A closed PR can't be reopened without its branch.** After the
  cleanup, GitHub refuses to reopen it until you restore the head branch.
- **Unmerged commits may be overcounted.** Commits that reached the
  default branch another way, such as a squash in another PR, still show
  in the list.
- **`--dry-run` overrides `--yes`.** With both, nothing is removed, and
  Claude says that `--yes` was ignored. There is no short form such as
  `-n`.
- **A dry run may leave and re-enter the worktree.** When a check needs to
  run from outside, Claude leaves with `ExitWorktree`, runs it, and
  returns with `EnterWorktree path=<wt>`. A worktree first entered with
  `name=` loses its built-in exit prompt.
- **Symlinks into the worktree stop the run.** A link in `~/.claude` or
  the main checkout that points into the worktree (for example a skill
  linked for testing) must be repointed or removed first.
- **The session leaves the worktree first.** Run from inside it, and
  Claude calls `ExitWorktree` with `keep`, then removes it with
  `git worktree remove`, never with `ExitWorktree remove`, which skips the
  merged-tip check. A session launched inside the worktree cannot leave
  it, so its directory is gone afterwards; restart from the main checkout.
- **Built-in branch names are fine.** A worktree from
  `EnterWorktree name=<n>` has the branch `worktree-<n>`; Claude resolves
  it like any other.
- **A branch checked out in the main checkout** is switched to the default
  branch first, and that checkout must be clean.
- **A `/fork` session can't run it.** The isolation guard refuses
  `git -C <main>`, so Claude stops before the checks and gives you a
  one-line request to run from a foreground session in the main checkout.
- **Squash-merged sub-branches need git 2.38+.** The check uses
  `git merge-tree --write-tree`; on an older git, or on a conflict, it
  fails and the run stops.
- **The base update is skipped, not forced.** It skips a closed PR, a
  sub-branch, a base with no local copy, and a base checked out in
  another worktree. A base with its own local commits fails the
  fast-forward; the report shows both SHAs and the cleanup stays done.
- **Undo restores branches, not ignored files.** The report gives
  `git branch <b> <sha>` and `git push origin <sha>:refs/heads/<b>`, but
  deleted ignored files do not come back.

The full rules are in [`SKILL.md`](SKILL.md).
