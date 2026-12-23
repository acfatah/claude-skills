---
name: auto-pr
description: "Opt-in Auto-PR run mode: commit each change as Auto-commit does, then push the branch to its upstream and open or update a draft PR after a clean finish. Also covers a one-off request to push and open a PR for finished work. Load when the user picks Auto-PR in the auto-commit run-mode question, when a plan's run-mode line says Auto-PR, or when the user says \"auto-PR\", \"open a PR when done\", \"open a PR\", \"create a PR\", or \"push and open a PR\". Depends on the auto-commit skill for the commit loop."
---

# Auto-PR v1.9.0

## What it adds to Auto-commit

Auto-PR is Auto-commit plus one step at the end. Everything in the
`auto-commit` skill still applies: the question, the baseline, staging by
path, checks before each commit, gaps, and the report. This skill adds only
the push and the draft PR, once, after a run that finishes cleanly. Without
`auto-commit` loaded, load it first; without it installed, Auto-PR is not
available. The push is outward-facing: it can trigger CI, deploys and
webhooks, even for a draft PR.

There is no push-only mode: every clean finish opens or updates a PR, or
asks first (step 3 of Finishing a run). To push without a PR, use
Auto-commit and push by hand.

A one-off "open a PR" request outside a run follows Opening a PR on
request instead; it does not need `auto-commit`.

## Preconditions

Offer Auto-PR only when all of these pass. Otherwise hide the option and
say in one line which check failed.

- **Has an upstream, or can create one.** One of the two paths below
  passes. On a protected branch, see On a protected branch below.
- **The remote is `gh`'s repo.** The upstream's remote (from `@{u}`, or
  `origin` when there is none) names the same host, owner and repo as
  `gh repo view --json url -q .url`. Compare `git remote get-url <remote>`
  with it, allowing for SSH and HTTPS forms and a trailing `.git`. Fork
  setups, where the branch lives on a fork but `gh` resolves the parent,
  fail this check; the one-line reason says so.
- **The base exists.** The base (see Recording the choice) is on `origin`:
  `git ls-remote --exit-code --heads origin <base>` finds it, and it is
  not the branch the run commits to.
- **`gh` is signed in.** `gh auth status` succeeds.

**Existing upstream.**
`git rev-parse --abbrev-ref --symbolic-full-name @{u}` succeeds, and the
upstream is not a protected branch (see the `auto-commit` skill's
Protected branches). A topic branch tracking `origin/main` fails this
check.

- **Fix for an upstream on a protected branch.** A branch created from
  `origin/<protected>` without `--no-track` tracks it. Offer, in the
  run-mode question, to run `git branch --unset-upstream` first, so the
  branch takes the no-upstream path below. Label it
  `Auto-PR (unsets origin/<protected> upstream, creates origin/<branch> at finish)`.
  Run it only when the user picks that option; never unset it silently.

**No upstream.** `@{u}` does not resolve, and all of these pass. The first
push at a clean finish then creates the upstream.

- **`origin` exists.** The repo check above compares it with `gh`'s repo.
- **The name is free on the remote:**
  `git ls-remote --exit-code --heads origin <branch>` finds nothing (exit
  code 2).
- **The target name is the local branch name.** Never rename it.

On this path, the option label says what happens:
`Auto-PR (creates origin/<branch> at finish)`. A fresh
`git worktree add -b <branch>` branch has no upstream, so it takes this
path. So does a `worktree-<name>` branch from the built-in
`EnterWorktree name=`, which branches from `origin/<default>` without
tracking it.

**On a protected branch.** Offer Auto-PR instead of hiding it: the run
never commits there, so it always lands on a fresh topic branch with no
upstream. Check the no-upstream path against that branch, not the
current one:

- **Which branch:** the worktree branch, when the same prompt offers a
  worktree, else the `<type>/<topic>` name that `auto-commit` fixes for
  its branch-off. One option covers both answers, since the worktree and
  run-mode questions are answered at once, so check that each name the
  answers could produce is free on the remote.
- **The set:** the `auto-commit` skill's Protected branches.
- **Label:** `Auto-PR (branches off <b>, creates origin/<branch> at finish)`,
  with `<b>` the current branch and `<branch>` the one the run commits
  to. If the user picks the worktree, the worktree branch is the one
  recorded and pushed.

**Ready PR.** When these checks pass, also run the PR lookup from step 3 of
Finishing a run. If the branch's open PR is ready for review, offer two
Auto-PR options instead of one, so the finish need not ask:

- `Auto-PR (PR #n is ready: push and replace title and body)`
- `Auto-PR (PR #n is ready: push, keep title and body)`

Keep any upstream wording in both labels.

## Recording the choice

In a plan, write the choice under the title, below any stop line, with a
lone `>` line between them (see `plans-and-roadmaps`, Header lines). It
records two things, in this order: the upstream from `@{u}` and the PR
base.

    > **Run mode:** Auto-PR (upstream: origin/<branch>; base: <base>). Commit each phase, then push and open or update a draft PR after a clean finish; stop on any gap. See the auto-pr skill.

On the no-upstream path, the upstream adds a `to create` marker:

    > **Run mode:** Auto-PR (upstream: origin/<branch>, to create; base: <base>). Commit each phase, then push and open or update a draft PR after a clean finish; stop on any gap. See the auto-pr skill.

For a ready PR, the line also records the answer, after the base, e.g.
`(upstream: origin/<branch>; base: main; ready PR #n: replace)`
or `(…; ready PR #n: keep)`.

- **The upstream is recorded** so a fresh session can check the branch
  before pushing.
- **`base`** is the repo's default branch, unless the user or the plan
  names another. Claude never guesses a stacked base. It must pass the
  base check in Preconditions.
- **`<task>`** names the draft file, `drafts/PR_SUMMARY-<task>.md`, in the
  cases that use one (see The PR text). It is the plan's topic: the name
  of its `.claude/plans/<topic>.md` link. A roadmap uses its `<topic>`.
  Without a plan, Claude picks a snake_case topic. It is not recorded,
  but an older line may still hold `summary: <file>`; that file is then
  the draft file.
- **The ready-PR answer is recorded** so the finish does not ask again.
  It holds only for that PR while it is still ready; if the PR's state
  changed (now a draft, closed, or a different PR), step 3 of Finishing a
  run decides afresh.
- **Drop the marker after the first push.** Once the push that creates the
  upstream succeeds, edit the line to remove `, to create`: in the plan,
  and in the roadmap's Decisions for a roadmap. Later sessions and phases
  then see an ordinary upstream.
- **Without a plan,** the choice lasts for this session only, as in
  Auto-commit. When the user picks Auto-PR, state in chat the upstream
  (existing, or to create) and the base, on every path. That statement is
  the record for the re-check. State a ready-PR answer in chat the same
  way.
- **Never save it to memory, never infer it.** Choosing Auto-PR is the
  explicit request to push and open the PR; nothing else is.

## What it authorizes

Everything Auto-commit authorizes, plus, once per clean finish:

- **Push `HEAD` to its recorded upstream,** with the remote and branch
  taken from `@{u}`: `git push <remote> HEAD:<branch>`.
- **Create the recorded upstream once,** on the no-upstream path only, at
  the first clean finish: `git push -u origin HEAD:<branch>`.
- **Create a draft PR** against the recorded base with
  `gh pr create --draft --base <base>`, or **update the open PR's title
  and body** for the branch with `gh pr edit --title --body-file`. Edit
  only an open PR from the same repo, as step 3 of Finishing a run finds
  it.
- **Push to a ready PR, and keep or replace its title and body,** only
  with the user's answer: at the run-mode question or at the finish.
- **Write the PR text,** per the `pr-summary` skill, to a temporary file or
  the draft file, and **delete that draft file** once GitHub holds its
  text (see The PR text).

## What it never authorizes

- **Force:** `--force`, `--force-with-lease`, or any rewrite of pushed
  history.
- **Skipping hooks:** `--no-verify`.
- **Other branches:** pushing anything but `HEAD`, or to anything but the
  recorded upstream.
- **Other new remote branches:** creating any remote branch but the
  recorded one, pushing to a name that already exists on the remote but
  is not the tracked upstream, or creating one on a remote other than
  `origin`.
- **PR state changes:** marking ready, merging, closing (except the undo
  below), requesting reviewers, adding labels, or changing the base.
- **Deleting the remote branch.**
- **A second PR** for a branch that already has an open one.

A rejected push is an unsafe gap: stop and report it.

## Finishing a run

1. **Clean-finish test.** Every phase or change is committed, checks
   passed, and no hard or unsafe gap is open. A run that stops pushes
   nothing; its commits stay local, as in Auto-commit.
2. **Re-check the upstream.** Run the preconditions again. If `@{u}`
   differs from the recorded upstream, from the run-mode line, or the chat
   statement without a plan, that is a hard gap: stop before pushing. For
   a `to create` record:
   - **Remote branch still absent and `@{u}` unset:** proceed; step 5
     creates it with `-u`.
   - **`@{u}` now set to exactly `origin/<branch>`** (the user pushed it):
     treat it as an existing upstream and push normally. Drop the marker
     as after a first push.
   - **Remote branch exists but `@{u}` is unset, or `@{u}` points anywhere
     else:** hard gap; stop before pushing.
3. **Find the PR,** before writing anything:
   `gh pr list --head <branch> --state open --json number,url,isDraft,title,body,baseRefName,isCrossRepository`.
   Drop rows with `isCrossRepository` true: those are fork PRs whose
   branch has the same name.
   - **None:** continue; step 6 creates the PR.
   - **One draft:** continue; step 6 replaces its title and body, edits
     made on GitHub included.
   - **One ready for review:** use the run-mode line's answer if it
     recorded this PR as ready (see Recording the choice); otherwise ask.
   - **Several, or a `gh` error:** unsafe gap; stop with nothing pushed.

   **Base mismatch:** if the open PR's `baseRefName` differs from the
   recorded base, never change it; go on, and note it in the report.
4. **Write the PR text.** Load the `pr-summary` skill and write the text
   with it, to the file `<text>` that The PR text picks. It holds an H1
   title and a description covering every commit of the branch, ending
   with the PR attribution line. On **Push, keep title and body**, write
   nothing.
5. **Push** `HEAD` to the upstream, unless the answer was **Don't push**.
   On a `to create` line, run `git push -u origin HEAD:<branch>`, then
   drop the marker.
6. **Open or update:**
   - **No PR:**
     `gh pr create --draft --base <base> --title "<title>" --body-file <text>`.
   - **Title and body to replace:**
     `gh pr edit <n> --title "<title>" --body-file <text>`.
   - **Push, keep title and body:** leave the PR as it is.

   A failure here is an unsafe gap, since the push already happened:
   stop and report **Pushed, no PR** or **Pushed, PR not updated**, with
   the `gh` error. Never retry `gh pr create` without `--draft`.
7. **Settle the draft file,** as The PR text says.

**The question,** only for a ready PR. Ask it before the push, because
the push alone notifies the PR's reviewers: "PR #n is ready for review.
Pushing will notify its reviewers. What should I do?"

Options, in this order:

- **Push and replace title and body:** push, then
  `gh pr edit --title --body-file`.
- **Push, keep title and body:** push, and leave the PR's title and body
  as they are.
- **Don't push** (default, also when the question is dismissed): push
  nothing; the commits stay local.

At most one question at the finish, and only for a ready PR. The draft PR
is the safety valve only while the PR is a draft: nothing is merged or
sent for review until the user does it.

### The PR text

GitHub holds the text of an open PR, so a run leaves no copy in `drafts/`.
The draft file, `drafts/PR_SUMMARY-<task>.md`, is only for text that is
not on GitHub.

- **No draft file for this branch's work** (the usual case): write
  `<text>` to a temporary file outside the repo, in the harness
  scratchpad or a `mktemp -d` directory. When the PR is already open,
  start from the title and body that step 3 fetched, and update them.
- **A draft file exists,** from an earlier suggestion, a failed run or an
  older version of this skill: update it in place and send it as
  `<text>`. It may hold the user's own edits.
- **After step 6 succeeds,** if a draft file was sent, compare it with
  `gh pr view <n> --json title,body`: its H1 text must equal the title,
  and its content the body, after normalizing CRLF to LF and stripping
  trailing whitespace.
  - **Same:** delete that one file. Never delete a file git tracks.
  - **Different:** keep it, and say so in the report.
- **When the text does not reach GitHub,** because the push or `gh`
  failed or the answer was **Don't push**: save `<text>` as the draft
  file, git-ignoring `drafts/` first as the `pr-summary` skill says, and
  give its path in the report.
- **On Push, keep title and body:** leave an existing draft file alone.
- **Other tasks' draft files** are never touched.

## Opening a PR on request

- **Trigger:** an explicit user request to open, or push and open, a PR
  for the current branch, outside an Auto-PR run. The request authorizes
  this one push and PR only. It does not start Auto-PR or Auto-commit, and
  is never saved or inferred.
- **Preconditions:** run the Preconditions section. On a failure, say
  which check failed and stop, with nothing pushed. For an upstream on a
  protected branch, ask before `git branch --unset-upstream`, as there.
- **On a protected branch,** stop: no run branches off, so On a protected
  branch does not apply. Suggest a topic branch first.
- **Uncommitted changes:** if `git status --short` shows any, say so in
  one line. Never commit them; a commit needs its own request. Ask whether
  to go on with the committed work only. To commit them in a worktree
  first, suggest the user type `/open-pr` (the `open-pr` skill).
- **Base:** the default branch, unless the user names another.
- **PR text:** as The PR text says, so an existing
  `drafts/PR_SUMMARY-<task>.md` for this branch's work is sent, then
  deleted.
- **Steps:** follow Finishing a run, steps 3 to 7, with the request in
  place of the recorded run-mode line: find the PR, write the text with
  `pr-summary`, push (`-u` on the no-upstream path), create or edit, then
  settle the draft file. The ready-PR question applies unchanged.
- **Draft or ready:** `--draft`, unless the request explicitly asks for a
  ready PR ("open a ready PR", "not a draft"). Never run `gh pr ready` on
  an existing PR.
- **Never:** everything in What it never authorizes still applies: no
  force, no skipped hooks, no second PR, no other branches.
- **Report:** the PR lines of Stop or finish report.

## Stop or finish report

Report everything Auto-commit reports, plus:

- **PR:** its URL, whether it was opened, updated, or pushed with its
  title and body kept, and `created origin/<branch>` when this push
  created the upstream.
- **Base mismatch,** when the open PR's base differs from the recorded
  base: both names. The base was left as it is.
- **Draft file,** only when there is one: deleted, kept because it differs
  from GitHub, or saved because the text did not reach GitHub, with its
  path.
- **Nothing pushed (user chose),** when the answer was **Don't push**.
- **Pushed, no PR** or **Pushed, PR not updated,** when step 6 failed
  after the push, with the `gh` error.
- **Undo:** close the PR with `gh pr close <n>`. Pushed commits stay
  pushed; `git reset --soft <base>` does not undo them, and rewriting the
  remote needs its own explicit request. A created remote branch stays
  too; deleting it (`git push origin --delete <branch>`) needs its own
  explicit request.
- **Nothing pushed,** when the run stopped, with the reason.
- **Next step,** after a PR was opened or updated: once reviews arrive,
  the `handle-pr-comments` skill works through the review comments.

## Roadmaps

- **One PR per roadmap.** The roadmap keeps one topic branch for all
  phases. The first phase that finishes cleanly pushes and opens the
  draft PR. Later phases push and update the PR's title and body.
- **Exception:** a roadmap that says its phases merge on their own may use
  one branch and one PR per phase.
- **Each session still stops.** Finishing phase N under Auto-PR: commit,
  write the outcome, push and open or update the PR, then stop. Never plan
  or start the next phase.
