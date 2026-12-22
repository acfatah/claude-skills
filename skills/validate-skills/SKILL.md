---
name: validate-skills
description: Validate one, several or all skills in a skills repo - structure through lint-skills, and wording through the bundled claude-api skill's prompt-audit, run in subagents - then report both in one place and offer fixes. Takes skill names, --changed, or nothing for all. Load when the user says validate, audit or review a skill or the skills, check whether a skill's instructions are outdated or contradict each other, or /validate-skills. Not for names and links alone (use lint-skills), or for testing whether a skill triggers.
argument-hint: "[<skill>... | --changed]"
allowed-tools: Bash(bun ${CLAUDE_SKILL_DIR}/scripts/select.ts *)
---

# Validate Skills v1.0.0

Check skills in two layers and report them together. The run changes no
files; fixes come after the report, and only when the user agrees.

| Layer     | Checks                                            | Done by                     |
|-----------|---------------------------------------------------|-----------------------------|
| Structure | Names, links, versions, README, root README row   | the `lint-skills` skill     |
| Wording   | Outdated, stale or contradictory instructions     | `claude-api` `prompt-audit` |

Neither layer tests behavior: whether a skill loads for the right prompts,
or does its job well.

## 1. Select

```bash
bun ${CLAUDE_SKILL_DIR}/scripts/select.ts [--root <path>] [--changed | <skill>...]
```

- **No argument** selects every skill in the repo.
- **Names** select those skills. When the user means one skill in prose,
  pass its name.
- **`--changed`** selects skills that differ from the default branch:
  commits on this branch, uncommitted edits and new files.
- **`${CLAUDE_SKILL_DIR}`** is this skill's folder, filled in when this file
  loads. Write the path out in full, not in a shell variable, or the
  `allowed-tools` grant does not match.

It prints the root, the size of the instruction text, and the batches for
step 3. Exit 2 means a usage error, an unknown skill, not a skills repo, or
that `--changed` could not compare with the default branch: pass its message
on. If it selects 0 skills, say so and stop. If Bun is missing, stop and
point to <https://bun.sh>; the selection and the linter both need it.

## 2. Structure

Load the `lint-skills` skill and run its linter on the printed root. It
always lints the whole repo, so keep:

- findings in a selected skill's folder, and
- root `README.md` findings that name a selected skill.

Count the rest in one line, such as "3 findings outside the selected
skills". Hold its fix offers for step 5.

## 3. Wording

**Confirm a full run.** With no argument, ask before starting the audit.
Give the number of skills, their size and the number of subagents: one per
batch, plus one for conflicts when there is more than one batch. Say that
each batch also loads the audit guide, a large file. If the user declines,
report the structure layer alone. Names and `--changed` are
already a choice, so start without asking.

Start one general-purpose subagent per batch, all in one message. The
audit's guide must be loaded by whoever does the auditing, so each subagent
invokes the skill itself. Give each one this prompt, filled in:

```text
Audit skill instructions in <root>. Work from that directory.

Before anything else, invoke the Skill tool with skill "claude-api" and
args "prompt-audit <skills/a skills/b ...>", then read its prompt-audit
guide in full and follow it yourself, to the end. Do not delegate it.
If that skill is not available to you, reply only "UNAVAILABLE" and the
error.

Scope: each folder's SKILL.md and the files it tells Claude to read.
README.md is for people and is out of scope; read it only to check a
fact. These skills are run by Claude Code.

Do not edit any file. Return the guide's report: its assumptions,
anything it left unread, and each finding with file:line, the exact text
quoted, the pattern, why it is a problem, the confidence, and the action
with replacement text. If a skill has no findings, say so by name.
```

**Conflicts between skills.** When there is more than one batch, no
subagent has seen all the skills. After the batches finish, start one more
subagent to read every selected `SKILL.md` and return only pairs of
passages, each quoted with `file:line`, that give opposite instructions for
the same situation. A skill that says it overrides another is not a
conflict.

**Check what comes back.** Open each cited line. Drop a finding whose
quoted text is not there, and one whose claim about the repo is wrong,
such as a "missing" file that exists. Say how many were dropped.

**Skipped is not passed.** If a subagent returns `UNAVAILABLE`, or fails,
mark the wording layer as skipped for those skills and give the reason.
`disableBundledSkills` or a `skillOverrides` entry can turn `claude-api`
off. Do not replace it with an audit from memory.

## 4. Report

Start with a one-line verdict, then a table with one row per skill:

| Skill | Structure           | Wording                    |
|-------|---------------------|----------------------------|
| name  | clean, or a count   | clean, a count, or skipped |

Then list the findings per skill, errors and high confidence first, each
with its `path:line`, the problem and the proposed fix. Put
conflicts between skills in their own group. Close with:

- **Low-confidence findings,** in one short list; they are advice.
- **Not covered:** any skipped layer, files left unread, and behavior.

A long table of clean skills adds nothing: past 10 rows, list only skills
with findings and name the clean ones in one line.

## 5. Offer fixes

Number the fixes so the user can pick. Edit only the ones they choose.

- **A conflict** needs the user to say which rule wins.
- **A rule the user wrote on purpose,** such as an approval gate, a limit
  or a "never", may look outdated to the audit. Present it as a question.
- **After editing,** follow the repo's own rules for a changed skill, such
  as a version bump, and run the linter again.
