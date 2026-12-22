# validate-skills

An [agent skill](https://skills.sh) that validates one, several or all
skills in a skills repo. It checks structure with
[lint-skills](../lint-skills) and wording with the prompt audit in Claude
Code's bundled `claude-api` skill, then reports both in one place.

## What it is

- **Checks structure:** names, links, versions, READMEs and root README
  rows, through the `lint-skills` skill.
- **Checks wording:** instructions written for older models, stale facts,
  and instructions that contradict each other, through
  `claude-api prompt-audit`.
- **Finds conflicts between skills** when a run is large enough to be
  split across subagents.
- **Verifies findings** against the cited lines before it reports them.
- **Reports first,** and edits only the fixes you pick.

## What it is not

- **Not a behavior test.** It does not check whether a skill loads for the
  right prompts, or does its job well.
- **Not its own audit.** Without the `claude-api` skill, the wording layer
  is reported as skipped, never as passed.

## When not to use

- **You only want names, links and README rules checked** → use
  [lint-skills](../lint-skills); it is a script and costs far less.
- **You want your `CLAUDE.md` and installed skills audited** → type
  `/doctor prompt-audit`.
- **You want a skill's context cost or usage** → run `/skill-doctor`.
- **The folder is not a skills repo** (no `skills/` folder) → the skill
  stops; point it at the repo instead.

**Negative example:** "Why doesn't my skill trigger on 'deploy'?" is a
behavior question. Both layers can come back clean for a skill that never
loads.

## Install

Requires [Bun](https://bun.sh), the `lint-skills` skill, and Claude Code
2.1.221 or later for `claude-api prompt-audit`. `--changed` also needs git.

```bash
bunx skills add acfatah/claude-skills -s validate-skills -s lint-skills -a claude-code -g -y
```

For local development, link the folder instead:

```bash
ln -sfn "$PWD/skills/validate-skills" ~/.claude/skills/validate-skills
```

## Usage

### How it loads

- **By description match.** "Validate the terse skill", "audit my skills",
  "are any of these skills outdated?"
- **By name, always.** `/validate-skills` or "use the validate-skills
  skill".
- **What Claude asks back:** whether to start the wording audit when you
  name no skills, and which fixes to apply.

| Command                          | Validates                                    |
|----------------------------------|----------------------------------------------|
| `/validate-skills`               | Every skill, after one confirmation          |
| `/validate-skills terse release` | Those skills                                 |
| `/validate-skills --changed`     | Skills that differ from the default branch   |

### Example prompts

- **One skill:** "Validate the terse skill."
- **Several:** "Audit auto-commit and auto-pr."
- **Your changes:** "Validate the skills I changed on this branch."
- **Everything:** "Validate all the skills."
- **By name:** `/validate-skills --changed`

Gotchas:

- **A full run is costly.** Skills are split into batches of up to 100 KB
  of instructions, with one subagent each, and every subagent also loads
  the audit guide. Measured on one machine, auditing two small skills took
  one subagent about 158,000 tokens and 2 minutes. Use `--changed` for
  everyday checks.
- **The linter always covers the whole repo.** Findings outside the
  selected skills are only counted.
- **Audit findings are proposals.** The audit runs nothing, so it has not
  measured what a change does. Test a changed skill before relying on it.

The full rules are in [`SKILL.md`](SKILL.md).
