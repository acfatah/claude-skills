# doc-freshness-review

An [agent skill](https://skills.sh) that reviews a document as one that may
not have been updated for a long time, fixes what it can confirm straight
in the doc, and lists the judgment calls in chat for you to pick. It writes
no report file unless you ask.

## What it is

- **Frames the doc first:** its purpose, audience, type, and an estimated
  date written, with the evidence (git history, versions, dated links).
- **Runs mechanical checks** before reading closely: `TODO` markers,
  commands, paths, versions, config keys, env vars and links, against the
  repo the doc lives in.
- **Sorts findings into six categories:** contradiction, codebase drift,
  outdated, ecosystem drift, stale, and gap, one category each.
- **Verifies claims** about current practice through Context7 or
  WebSearch, and labels each Confirmed, Likely or Unverified.
- **Ranks by severity:** Critical, High, Medium or Low, from fixed
  definitions.
- **Applies confirmed fixes directly:** mechanical ones silently, reworded
  ones with a note to check the wording. The doc is the output and
  `git diff` is the review.
- **Stamps the review:** bumps the doc's existing version marker, or else
  adds or updates a `Last reviewed: YYYY-MM-DD` line under the H1.
- **Lists the rest in chat:** gaps, contradictions, and Likely or
  Unverified findings wait for you to pick.

## What it is not

- **Not a blind editor.** It never applies an Unverified finding, a gap or
  a contradiction unless you pick it.
- **Not a report generator.** It writes a file only with `--save`, as
  `drafts/FRESHNESS-<doc-slug>.md`, overwritten on rerun and offered for
  deletion once nothing is pending.
- **Not a trend chaser.** A newer alternative existing is not a finding; it
  flags only what is deprecated, removed, broken, insecure, or no longer
  recommended upstream.
- **Not a rewrite of history.** ADRs, changelogs, postmortems and release
  notes keep their content; it flags only missing "superseded by" notes,
  broken links and contradictions.

## When not to use

- **Reviewing a code change** → use `/code-review`.
- **Proofreading wording or tone** of a fresh doc → ask for an edit pass
  directly; this skill looks for age, not style.
- **Writing a doc from scratch** → there is nothing to go stale yet.

**Negative example:** "Fix the typos in this README" will not load it; it
is a proofread, not a freshness review.

## Install

```bash
bunx skills add acfatah/claude-skills -s doc-freshness-review -a claude-code -g -y
```

For local development, link the folder instead:

```bash
ln -sfn "$PWD/skills/doc-freshness-review" ~/.claude/skills/doc-freshness-review
```

It uses Context7 and WebSearch to verify claims when they are available;
without them, more findings end up Unverified, capped at Medium and left
pending.

## Usage

### How it loads

- **By name only.** Model invocation is disabled, so Claude never loads it
  from a description match, and a question such as "is this doc still
  accurate?" never edits the doc. Type `/doc-freshness-review`.
- **Arguments:** the document, as a path or URL, and `--save` to also
  write the report to `drafts/FRESHNESS-<doc-slug>.md`.
- **What Claude asks back:** the document, when none was given; which
  pending findings to apply; whether to switch to write mode when the doc
  has uncommitted changes; and, with `--save`, whether to delete the
  report once nothing is pending.

### Example prompts

- **Repo doc:** `/doc-freshness-review docs/setup.md`
- **README:** `/doc-freshness-review README.md`
- **Keep a record:** `/doc-freshness-review docs/architecture.md --save`
- **Web page:** `/doc-freshness-review <URL>`. It reviews read-only.

### Walkthrough

1. **Run.** `/doc-freshness-review docs/setup.md`
2. **Frame.** Claude states write or read-only mode, then the doc's
   purpose, audience, type and estimated date written.
3. **Check and review.** It runs the mechanical checks, reads each
   section, and verifies every outdated claim against a source.
4. **Apply.** It applies the confirmed fixes and stamps the doc.
5. **Report.** It replies with the applied fixes, the ones to check the
   wording of, and the pending findings.
6. **Pick.** Name the pending ids to apply, `all` or `none`; Claude
   applies them and suggests a commit message.

Gotchas:

- **Read-only outside git.** A URL, pasted text, an untracked file, or a
  file with uncommitted changes gets findings only, so the fixes never mix
  with your own edits or land where they cannot be reverted.
- **The stamp is added even with no fixes.** A doc without a version
  marker gets a `Last reviewed:` line after every write-mode run; a version
  marker moves only when a fix was applied.
- **The date is an estimate.** With no git history, no version and no
  `Last reviewed:` line, the "What has changed since" section rests on thin
  evidence; the summary says so.
- **Some sites refuse scripted link checks.** Their links are reported as
  `unchecked`, not broken.

The full rules are in [`SKILL.md`](SKILL.md).
