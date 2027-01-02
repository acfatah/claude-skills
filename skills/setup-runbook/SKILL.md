---
name: setup-runbook
description: Write or update a repo's `SETUP.md`, a runbook that Claude or a person follows to set up that project on a new machine, then point `CLAUDE.md` and the README at it. Works for any kind of repo - apps, libraries, CLIs, dotfiles, infrastructure. Load when the user says "write a setup runbook", "create a SETUP.md", "turn the setup docs into a runbook", "update the setup runbook", or /setup-runbook. Not for running one; when the user says "set up this machine" and the repo has a runbook, follow that file instead. Not for deploy, release or recovery runbooks.
---

# Setup Runbook v1.0.0

Write a `SETUP.md` that sets up the current repo on a fresh machine. The
user clones the repo, starts `claude` inside it, and says "set up this
machine"; someone without Claude reads the same file and runs the commands.

You inspect the repo, agree an outline, write the runbook, and point the
other docs at it. Writing it changes only the repo: never install, link or
configure anything on this machine.

## Modes

| Mode | When |
|---|---|
| **Create** | The repo has no setup runbook |
| **Convert** | Setup docs exist, in `SETUP.md` or elsewhere, but not as a runbook |
| **Update** | A runbook exists, and the repo or its tools changed |

In Update mode, compare the runbook with the repo, and propose only the steps
that are missing, outdated or wrong. Keep the rest as it is.

## Workflow

### 1. Inspect the repo

Change nothing yet. Find what a fresh machine needs:

- **Tools and versions:** manifests, lockfiles, version files such as
  `.nvmrc`, `.tool-versions` and `mise.toml`, Dockerfiles, and CI workflows.
  CI often has the most reliable list.
- **Commands the code runs:** search scripts and source for external
  binaries. Docs often miss these.
- **Platform limits:** commands, flags and shell features that a target
  system lacks, such as `/proc` or bash 4 on macOS.
- **Config and secrets:** `.env.example`, files the code reads from the home
  folder, and required environment variables. Read names, never the values
  in a real `.env` or credentials file.
- **Services:** databases, queues, containers, and their seed steps.
- **Git setup:** hooks that need `core.hooksPath` or an install command,
  submodules, and Git LFS.
- **Existing docs:** `README.md`, `CLAUDE.md`, `CONTRIBUTING`, `docs/`.
  Check each claim against the code, and list the outdated ones.

Then check the facts the runbook will depend on:

- **Does the version it installs work?** Compare the latest release with what
  the repo uses: flags, config format, API. When the latest one breaks the
  repo, pin a version that works and say why.
- **Are the download names real?** Look up release files, checksums and
  package names instead of guessing them.
- **What does an installer touch?** Read whether it edits shell startup
  files, and whether it can be told not to.

Checks that only read are fine here. Put downloads in the harness
scratchpad, and read a script before running it.

### 2. Agree the outline

Show this before writing any file, then wait for the answer:

- **Needs:** each tool, file and service, required or optional, and what it
  is for.
- **Findings:** outdated docs, version conflicts, unsupported systems, and
  steps that repeat a file in the repo.
- **Steps** in order, each marked as done by Claude or by the user.
- **Questions:** every choice you would otherwise assume, defaults included.
  Give each one options and a recommendation, so "defaults" is a full
  answer. Never ask what the repo already answers.

Ask these unless the user already settled them:

| Question | Recommend |
|---|---|
| **Goal:** what must work when setup is done? | One proposed from the repo, such as "the dev server starts and the tests pass" |
| **Machines:** which systems? | The ones the code supports today |
| **Optional tools:** which belong in the runbook? | The ones the goal needs |
| **An unsupported version or system:** stop, or work around it? | Stop and explain |
| **sudo:** who runs it? | The user, in a separate terminal |
| **An existing `SETUP.md` that is not a runbook:** convert it, or use another file? | Convert it in place |
| **README setup steps and old docs:** replace, trim or keep? | Replace the steps the runbook repeats with a link, and name what would be lost |
| **Testing:** none, a temporary home folder, or a container? | No test |

The goal matters most: it decides which steps belong in the runbook, and what
the final check has to prove. When the user's own request still holds a
placeholder, such as `<what must work>`, ask for it.

### 3. Write `SETUP.md`

Put it at the repo root, and follow the [Runbook rules](#runbook-rules),
[Two readers](#two-readers) and the
[skeleton](references/skeleton.md). Follow the repo's own markdown style.

### 4. Update the pointers

- **`CLAUDE.md`:** say to follow `SETUP.md` when asked to set up this
  machine, and to update it in the same change as any setup requirement.
  Where the repo uses `AGENTS.md`, put the line there. With neither, offer
  to create a `CLAUDE.md` with only that line.
- **`README.md`:** give the clone command, link to `SETUP.md`, say that it
  can also be followed by hand, and remove the steps it repeats, as agreed.
- **Removed docs:** never delete one before the user agreed to what is lost.
  Move the notes worth keeping, then find links to the old file with
  `git grep` and fix them.

### 5. Check what was written

Always do these, also when the user chose no test:

- **Lint the shell blocks:** run `bash -n` on each one, and `shellcheck` when
  it is installed.
- **Resolve the links:** every local link and heading anchor in the changed
  files.
- **Dry-run any edit to a shared config file,** such as a `jq` merge, on a
  made-up copy in the scratchpad: existing content survives, and a second
  run changes nothing.

Run the steps themselves only when the user chose a test, as
[`references/testing.md`](references/testing.md) says. Without one, the
runbook states near the top that it has not been run end to end.

### 6. Report

- **Result:** what was written, moved and removed.
- **Checks:** each one with its outcome. Keep linted, tested and never run
  apart.
- **Lost:** what the README or an old doc no longer says.
- **Left:** steps that need a real machine, terminal or account.

Commit only when the user asks, and remind them that a new machine gets the
runbook only once it is pushed.

## Two readers

Claude and a person follow the same file, so both must understand it:

- **Write steps as plain instructions:** "Install the packages", not "Ask the
  user to install the packages". Each step says why it is there, in a line.
- **Keep Claude's behaviour in one section,** "If you are Claude": asking,
  reporting, and what it must never do. A person can skip it.
- **Mark who acts.** Put **(by hand)** in the heading of a step only a person
  can do. Claude hands it over and waits; a person just does it.
- **Show the expected result** after each check, so nobody has to interpret
  the output.
- **Make each block work when pasted alone.** Claude's shell variables do not
  survive between commands, and people skip blocks. Set variables in the
  block that uses them.
- **Explain a term once,** in plain words, when a newcomer to the repo would
  not know it.

## Runbook rules

Every runbook this skill writes follows these:

- **Check first.** Each step starts with a check, and is skipped when it
  passes, so the runbook is safe to run again.
- **Check the result, not the exit code.** An installer can exit 0 and
  install nothing. Look for the file, the version or the output itself.
- **Commands inline.** No setup script, unless the user asks for one: Claude
  can adapt an inline command, and a person can see what it does.
- **Required or optional.** Mark each tool, and say what it is for.
- **Ask first** before installing software, using `sudo`, moving or
  overwriting files, editing a shell startup file, or reloading a running
  program.
- **Back up, never delete.** Move an existing config aside under a dated
  name.
- **Never stop a running service** or session that the runbook did not start.
- **Merge shared config files.** Show only the part that changes, because the
  rest can hold tokens. Keep every existing entry.
- **Secrets stay out of the chat.** The user enters them in a separate
  terminal. A `!` command in Claude Code is not one, because its text and
  output land in the chat. Check that a secret exists without printing it.
- **Verify downloads** against a checksum where the project publishes one.
- **Link, don't copy.** Point to files in the repo, because a copy goes out
  of date.
- **Use the clone's real path,** not a fixed one, and the main checkout, not
  a git worktree, for anything that links into the repo.
- **Prove the goal.** The final check covers each line of the goal and states
  the expected output. It runs even when every step was skipped.
- **Help with surprises.** End with "When something fails": how to diagnose,
  when to stop and ask, and the causes this repo is known to have.

## Gotchas

- **"Set up this machine" runs a runbook; it does not write one.** When the
  repo has no runbook, say so and offer to write one.
- **A check that always passes hides a broken step.** `ls`, or a command
  ending in `|| true`, can do that. Test for the exact result instead.
- **`ln -s` into an existing folder** puts the link inside that folder and
  still exits 0. Check the target before linking, and use `ln -sn`.
- **A hook that needs a missing tool** can block every commit. Put the step
  that installs the tool before the one that enables the hook.
- **A new `~/.local/bin` is often not on `PATH`** until the next login,
  because some systems add it only when the folder already exists.
