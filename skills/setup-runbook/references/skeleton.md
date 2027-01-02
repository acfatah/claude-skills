# Runbook skeleton

Adapt it: drop the steps the repo does not need, add the ones it does, and
keep the order. Replace every `<...>`; none may be left in the result.

````markdown
# Setup runbook

How to set up <project> on a new machine. Clone the repo, start `claude`
inside it, and say "set up this machine". You can also follow the steps
yourself: every command is inline.

**Goal:** when setup is done, <what works, one bullet per line when there
are several>.

**Works on:** <systems and versions>. <What to do on any other system.>

<Only when untested:>
**Not tested end to end.** Nobody has run this file from start to finish on
a fresh machine yet. If a step surprises you, see
[When something fails](#when-something-fails).

Each step starts with a check. If it passes, skip to the next step. That
makes the runbook safe to run again. Run every command from the repo root.

## If you are Claude

Skip this section if you are following the steps yourself.

- **Ask before** installing software, using sudo, moving or overwriting
  files, editing a shell startup file, or <repo-specific risk>. One question
  can cover several of these when it names each one.
- **Hand over the steps marked (by hand).** Give the user the command for a
  separate terminal, wait, then run the check again. Never ask for a
  password.
- **Never see a secret.** The user enters it in their own terminal. Check
  that it exists without printing it.
- **Never** <repo-specific rule, such as stopping a running server>.
- **Keep a list** of what was done, skipped and left, for the
  [report](#<n>-report).

## What you need

| Tool | Needed | What it is for |
|---|---|---|
| <tool and version> | Required | <purpose> |
| <tool> | Optional | <what it adds> |

## 1. Look at the machine

<one read-only block: system, tools found or missing, existing config>

Stop here if <unsupported case>, because <reason>.

## 2. Install the packages (by hand)

Check. It prints nothing when everything is there:

<check>

<install command; only the missing packages>

## 3. <Step>

<why this step exists, in one line>

Check. <Expected output>:

<check>

<command, when the check fails>

## <n>. Final check

Run every part, even if you skipped all the steps. Each one proves a line of
the goal.

<command, with its expected output>

**By hand:** <what to try in a real terminal, browser or app>

## <n>. Report

Claude ends with this; a person can use it as a checklist.

- **Goal:** met, or which lines of it are not.
- **Done:** what was installed, linked or changed, and where backups are.
- **Skipped:** steps that already passed, and options that were declined.
- **Left:** steps still to do by hand.
- **Problems in this runbook:** what was wrong, with a suggested edit.

## When something fails

Find the cause on this machine before trying the next command:

1. **Read the whole error,** then rerun the smallest command that shows it.
2. **Look at the real state:** which copy of a tool runs (`command -v`), its
   version, and where a link points (`readlink -f`).
3. **Read the source** in this repo, or the tool's `--help` and current docs.
4. **Try one cause at a time,** and undo a change that did not help.
5. **Keep the safeguards.** Do not weaken a check, skip a checksum or bypass
   a hook to get past a failure. The rules on asking first still apply.
6. **Stop after two failed attempts.** Claude asks the user, and says what
   it tried, what it saw, and what it thinks is wrong.

| Symptom | Likely cause and fix |
|---|---|
| <exact error text> | <cause found in this repo, and what to do> |
````

- **Symptoms come from evidence:** errors seen while inspecting or testing,
  or stated in the repo. Do not invent some to fill the table.
- **A one-line goal** needs no bullets, and a small repo may need only three
  or four steps. Keep the runbook as short as the repo allows.
