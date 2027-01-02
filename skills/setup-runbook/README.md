# setup-runbook

An [agent skill](https://skills.sh) that writes a `SETUP.md` for the repo it
runs in: a runbook that Claude, or a person, follows to set up that project
on a new machine.

## What it is

- **Writes a runbook for two readers.** On a new machine, clone the repo,
  start `claude` inside it, and say "set up this machine". Without Claude,
  follow the same file by hand.
- **Works for any kind of repo:** apps, libraries, CLIs, dotfiles and
  infrastructure.
- Works in **three modes**: **create** a new runbook, **convert** existing
  setup docs, or **update** a runbook that is out of date.
- **Reads the repo first** for tools, config, services and git hooks, checks
  the existing docs against the code, and checks that the versions it
  installs work with the repo.
- **Agrees an outline** with you before it writes any file.
- **Plans for surprises.** Each runbook ends with a section on how to
  diagnose a failure on the new machine.

## What it is not

- **Not the setup itself.** It writes the runbook and changes nothing on your
  machine; `SETUP.md` does the work on each new one.
- **Not a script generator.** Commands stay inline in the runbook, unless
  you ask for a script.
- **Not a secret manager.** The runbooks it writes have you enter secrets in
  a separate terminal, never in the chat.

## When not to use

- **Setting up a machine from a repo that has a runbook** → say "set up this
  machine"; Claude follows that file.
- **Deploying, releasing or recovering a service** → use a skill or runbook
  made for that.

**Negative example:** "Set up this machine" should not load it in a repo that
has a runbook; Claude follows the runbook instead.

## Install

```bash
bunx skills add acfatah/claude-skills -s setup-runbook -a claude-code -g -y
```

To use the skill from a clone of this repository, so your edits and
`git pull` take effect without reinstalling, link the folder instead. Run
this from the repository root:

```bash
ln -sfn "$PWD/skills/setup-runbook" ~/.claude/skills/setup-runbook
```

## Usage

### How it loads

- **By description match.** Ask for a setup runbook or a `SETUP.md`, or ask
  to turn setup docs into a runbook.
- **By name, always.** `/setup-runbook …` or "use the setup-runbook skill".
- **What Claude asks back:** what must work when setup is done, which systems
  to support, which optional tools to include, who runs `sudo`, what happens
  to old setup docs, and whether to test. Each question has a recommended
  answer, so you can reply "defaults".

### Example prompts

- **Create:** "Write a setup runbook for this repo." / "Create a SETUP.md for
  WSL and macOS."
- **Convert:** "Turn docs/INSTALL.md into a setup runbook."
- **Update:** "Update the setup runbook; we moved from npm to Bun."
- **With a test:** "Write a setup runbook and test it in a container."
- **By name:** "/setup-runbook the dev server and the tests must work"

Gotchas:

- **No test run by default.** Claude lints the commands and checks the links,
  and the runbook says it has not been run end to end. Ask for a test in a
  temporary home folder or a container when you want more proof.
- **A temporary home folder isolates only home files.** Steps that need
  `sudo`, system packages or services need a container or a virtual machine.
- **Push the runbook** before using it, because a new machine only gets what
  is on the remote.

The full rules are in [`SKILL.md`](SKILL.md).
