---
name: doc-freshness-review
description: Audit a document that may not have been updated for a long time - outdated information, drift from the codebase and the ecosystem, gaps, contradictions and stale sections - with sourced, severity-ranked findings. Applies confirmed mechanical fixes straight to the doc, bumps its version marker or Last reviewed date, and lists the rest in chat for the user to pick; no report file unless --save. Load when the user asks to review a doc for staleness, freshness, drift or rot, asks "is this doc still accurate / up to date", or wants an old README, guide, runbook or design doc refreshed.
---

# Doc Freshness Review v0.0.1

Review one document as something that may not have been touched in a long
time. Find what is outdated, drifted, missing, contradictory or abandoned,
and back every claim about "current" practice with a source. Then fix the
doc itself: apply confirmed findings directly, stamp the review, and list
the judgment calls in chat for the user to pick.

The doc is the output and `git diff` is the review. No report file is
written unless the user passes `--save`.

## Severity

| Severity | Meaning |
|---|---|
| **Critical** | Following the doc causes breakage, data loss, a security issue, or a wrong production action |
| **High** | Wrong or deprecated; it may still work, or it fails loudly |
| **Medium** | Misleading, incomplete, or missing something a reader now expects |
| **Low** | Terminology, wording, or polish |

When torn between two levels, pick the higher one and say why in the
finding.

## Categories

Each finding gets exactly one category. When several fit, take the first
in this list that does:

1. **Contradiction:** two parts of the doc conflict, or a part conflicts
   with the doc's stated purpose.
2. **Codebase drift:** the doc disagrees with the repo it lives in, such as
   commands, paths, config keys, env vars, versions or scripts.
3. **Outdated:** a tool, API, version, or recommendation that was correct
   when written and is now deprecated, removed, insecure, or no longer
   recommended upstream.
4. **Ecosystem drift:** still correct, but the field moved: terminology,
   defaults, or a direction the doc's audience now expects.
5. **Stale:** abandoned or incomplete sections, `TODO`s, "coming soon",
   and future work whose date has passed.
6. **Gap:** a topic the doc's purpose and audience now need, but which is
   absent.

## Rules

- **Newer is not outdated.** A newer alternative existing is not a
  finding. Flag only what is deprecated, removed, broken, insecure, or no
  longer recommended by its own maintainers. A purely stylistic shift is
  Ecosystem drift at Low, or nothing.
- **Verify every Outdated and Ecosystem drift claim.** Use Context7 for a
  library, framework, SDK or CLI, and WebSearch for the rest. Cite the
  source URL or the repo file. Your training data has a cutoff, so a
  claim you cannot verify is marked `Unverified` and capped at Medium.
- **Never apply an Unverified finding** without the user picking it.
- **Historical docs keep their content.** ADRs, changelogs, postmortems,
  release notes and meeting notes are dated by design. Flag only a missing
  "superseded by" note, a broken link, or a contradiction with a newer
  decision. Say in the summary that this rule applied.
- **Quote briefly.** Quote at most 3 lines, and give the heading path and
  line number. For a Gap, cite the heading where it belongs, or `absent`.
- **One fix per finding.** Make it concrete: the replacement text, command
  or section outline, not "update this".

## Apply policy

| Finding | Action |
|---|---|
| **Confirmed, mechanical:** Codebase drift, dead or moved links, wrong paths, commands, versions, config keys | Apply directly |
| **Confirmed, needs wording:** Outdated, Ecosystem drift, Stale | Apply directly, and list it under "Check the wording" |
| **Likely or Unverified,** any Gap, any Contradiction | List it as pending; apply only the ones the user picks |

**Read-only mode.** Write nothing to the doc, and list every finding as
pending, when any of these holds:

- **Not a local file:** the doc came from a URL or pasted text.
- **Outside git:** the file is not tracked in a git repo, so there is no
  diff to review and no checkout to revert.
- **Uncommitted changes:** `git status --porcelain -- <file>` is not
  empty. Say so, and offer to continue in write mode once the user
  commits or stashes those changes.

## Review stamp

After the step 6 fixes, stamp the doc once, in write mode only:

- **Version marker present:** a `vX.Y.Z` in the H1, a frontmatter
  `version:`, or a `version` field the doc defines. Bump it: patch for
  fixes only, minor when a section was added or removed. Leave it alone
  when no fix was applied.
- **No version marker:** add or update a `Last reviewed: YYYY-MM-DD` line
  with today's date, as its own paragraph right under the H1, or at the
  top when there is no H1. Update it even when no fix was applied: the
  review itself is the news.
- **Both present:** bump the version as above, and update the existing
  `Last reviewed:` line too.
- **Never add a version marker** the doc does not already have.

## Workflow

### 1. Get the document

Accept a file path, a URL, or pasted text, and an optional `--save`. With
no document, ask for one. For a URL, use WebFetch. Decide write mode or
read-only mode now, per the Apply policy, and say which in one line.

Done when the full text is loaded and the mode is stated.

### 2. Frame it

State in four short lines, before any finding:

- **Purpose:** what the doc is for, in one line.
- **Audience:** who reads it.
- **Type:** guide, README, runbook, design doc, ADR, reference, and so on.
  Apply the historical-docs rule when it fits.
- **Estimated date written:** a date or range, with its evidence: an
  existing `Last reviewed:` line or version marker,
  `git log --follow --format='%ad %h' --date=short -- <file>` (first and
  last commits), version numbers in the text, dated links or screenshots,
  "as of" phrases, years in examples. Say when the evidence is thin.

Done when all four lines are written; the date may be a range.

### 3. Mechanical pass

Run cheap checks first, and turn each hit into a finding:

- **Markers:** grep for `TODO`, `FIXME`, `TBD`, `WIP`, "coming soon",
  "planned", "will be", "deprecated", quarters and years in the past.
- **Commands and paths** (in a repo): each file path exists; each script
  named exists in `package.json` or the build tool; each CLI flag exists
  in the installed version (`<tool> --help`).
- **Versions** (in a repo): each version the doc names against the
  manifest and lockfile.
- **Config and env:** each config key and env var against the repo's
  config files and `.env.example`.
- **Links:** `curl -sIL -o /dev/null -w '%{http_code}' <url>` for each
  external link; check each internal anchor and relative link. A site
  that refuses scripted checks is `unchecked`, not broken.

Done when every check above has run or is marked not applicable.

### 4. Review pass

Read the doc section by section against the six categories. For a doc over
about 1,500 lines, review in chunks of whole sections, and keep a running
list of terms and claims to catch contradictions between chunks.

Done when every section has been read and each finding has one category.

### 5. Verify

For each Outdated and Ecosystem drift finding, run the check the Rules
require and set its confidence:

- **Confirmed:** a source states it. Give the URL or file.
- **Likely:** indirect evidence, such as a removed page or an archived repo.
- **Unverified:** no source found. Cap at Medium.

Mechanical findings from step 3 are Confirmed by the check that found
them. Drop a finding the check disproves, and count the dropped ones.

Done when every finding has a confidence.

### 6. Apply and stamp

In write mode, apply each finding the Apply policy marks "apply directly",
then the Review stamp. In read-only mode, skip this step.

With `--save`, write the full report first, before any edit, to
`drafts/FRESHNESS-<doc-slug>.md`, overwriting an earlier one for the same
doc. In a git repo, first make sure `drafts/` is ignored. This fixed name
replaces the user's dated drafts name on purpose: one file per doc, at
most.

Done when `git diff -- <file>` shows every applied fix and the stamp, or
read-only mode is stated.

### 7. Report in chat

Reply in this shape, findings sorted by severity, then by position:

```markdown
<one line: n applied, n pending, n dropped; stamp: v1.2.4 or Last reviewed>

- **Purpose / audience / type / date:** <four short lines from step 2>

## Applied

| Id | Severity | Category | Fix |
|---|---|---|---|

## Check the wording

- **F3:** <what was reworded, and the source>

## Pending: pick to apply

### F5 [High] Gap: <short title>

- **Where:** <heading path>, line <n>, or `absent`
- **Quote:** "<at most 3 lines>"
- **Why:** <why it is outdated, wrong, or missing>
- **Evidence:** <source> (<Confirmed|Likely|Unverified>)
- **Fix:** <replacement text, command, or outline>

## What has changed since ~<estimated date>

- **<area>:** <what changed>, <source>
```

- **Applied:** one table row each; the diff holds the detail.
- **Pending:** at most 10 in full; the rest as one table row each.
- **What has changed:** limited to topics the doc covers or should cover,
  each with a source.
- **Empty sections:** leave them out.

Done when the chat reply is sent.

### 8. Pending fixes and cleanup

Ask which pending findings to apply: a list of ids, `all`, or `none`. In
read-only mode because of uncommitted changes, ask first whether to switch
to write mode once they are committed or stashed.

Apply the picked ones, and update the stamp if the change moved it from
patch to minor. Show `git diff --stat -- <file>`. Suggest a commit message
when the doc is in a git repo.

With `--save`, offer to delete `drafts/FRESHNESS-<doc-slug>.md` once no
finding is left pending.

Done when the user has answered, and any picked fix shows in the diff.
