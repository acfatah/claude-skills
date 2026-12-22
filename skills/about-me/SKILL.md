---
name: about-me
description: Interview the user and write or update the "About me" section of their global CLAUDE.md - role, skills grouped by recency, stack, environment, working preferences and learning goals - or a project's Quality bar with /about-me project. A second run summarizes the section, then updates, adds or only shows it. Runs only when the user types /about-me.
argument-hint: [project]
disable-model-invocation: true
---

# About Me v1.0.1

Interview the user and write the section of `CLAUDE.md` that describes them.
Arguments: "$ARGUMENTS"

## Arguments

- **Empty:** the global file, `~/.claude/CLAUDE.md`, and its `## About me`
  section.
- **`project`:** the project's `CLAUDE.md` at the repo root, from
  `git rev-parse --show-toplevel`, and its `## Quality bar` section (see
  Project mode). Outside a git repo, say so in one line and stop.
- **Anything else:** say the two forms in one line and stop.

## Steps

1. **Resolve the target.** Run `readlink -f <path>` and use the result for
   every read and write: Edit refuses to write through a symlink, and
   `~/.claude/CLAUDE.md` is often one. If the file does not exist, ask
   before creating it.
2. **Read the whole file.** Find the section by its exact heading,
   `## About me` or `## Quality bar`. Note what other sections already
   cover, such as commit or reply-style rules; the interview skips those.
3. **No section: first run.** Interview every field (see Interview), then
   go to step 6.
4. **Section exists: summarize it.** Show each field in one line, then flag:
   - **Stale:** the `<!-- about-me: updated YYYY-MM-DD -->` date is more
     than 90 days before `date +%F`, or the comment is missing. "Use daily"
     entries go stale first, so name them.
   - **Missing:** each template field the section does not have.
5. **Ask what to change,** in this order, and stop at the first yes:
   1. **Update:** "Update which fields?", with the stale and flagged
      fields first and "None" last. Picked fields: interview only those.
   2. **Add:** only when nothing is picked, "Anything to add?", offering
      the missing fields and a free-text option. Picked: interview those.
   3. **Read-only:** no to both means the user only wanted to read it.
      Stop after the summary; write nothing.
6. **Draft the section** from the template (see Section written), keeping
   every field the interview did not touch word for word.
7. **Show the draft and confirm.** On a first run, show the whole section.
   On a later run, show a before and after of the changed lines only. Write
   only after the user says yes; on no, ask what to change and redraft.
8. **Write it** (see Writing), then remind the user that a running session
   loaded the old file, so the new section applies from the next session.

## Interview

- **Detect before asking.** Propose what the machine shows, for the user to
  confirm or correct:
  - **OS and WSL:** `uname -sr`; a kernel release with `microsoft` means WSL.
  - **Shell:** `$SHELL`.
  - **Editor:** `$VISUAL`, then `$EDITOR`.
  - **Package managers:** which of `bun`, `pnpm`, `npm`, `yarn`, `uv`,
    `pip`, `cargo` and `go` are on `PATH` (`command -v`).
- **Never read personal data** into the section: no git identity, email,
  hostname, home path or employer.
- **Skip what the file already says.** If another section sets commit,
  review or reply-style rules, do not ask about them again.
- **Rounds of up to 4 questions.** Use AskUserQuestion for fixed choices,
  such as how I work. Use a numbered list in the reply for
  free text, such as role, skill lists and learning goals.
- **A default for every question,** or say why it has none. Role and skill
  lists have no default: only the user knows them.
- **Fields,** asked in this order of value:
  1. **Role and experience:** job and years. Sets how deep explanations go.
  2. **Use daily / Used before, may be rusty / New to me:** skills by
     recency, not strength, since recency is a fact and ages well.
  3. **Learning goals:** areas where the user wants the reasoning, not
     only finished code.
  4. **How I work:** what Claude may do alone, and what to ask about first,
     such as dependencies or architecture changes.
  5. **Default stack:** tools to assume when a project does not say.
  6. **Environment:** from detection.
- **Leave out** biography, company names, job history, personality
  instructions and project details. If the user gives them, say in one
  line why they do not belong (project details go in the project's
  `CLAUDE.md`) and drop them.

## Section written

Match the file's wrapping: in a hard-wrapped file, wrap at 80 columns with
continuation lines indented to the item's text; otherwise write each item
on one line.
Fill from the interview, and leave out a field the user skipped.

```markdown
## About me

<!-- about-me: updated YYYY-MM-DD -->

- **Role:** … years …
- **Use daily:** … Skip the basics.
- **Used before, may be rusty:** … Give a short refresher.
- **New to me:** … Explain the reasoning and risks.
- **Stay current:** Point out when my approach is outdated or a newer API
  exists, even in areas I use daily.
- **Default stack:** … A project's own config wins.
- **Environment:** …
- **How I work:** …
- **Learning:** …
```

- **Date:** the comment takes `date +%F` on every write.
- **Stay current** is always written; it costs one line and covers tools
  that change under a "use daily" skill.

## Project mode

`/about-me project` writes `## Quality bar` to the project's `CLAUDE.md`
instead, because standards differ between projects, such as a prototype
and a client app. It uses the same steps, summary and confirmation.

- **Ask which standards apply,** with AskUserQuestion, multiSelect: types,
  accessibility, tests, UI states, and security. Ask the level of each
  picked one, such as the WCAG version, in the next round.
- **Ask what ships where,** for the opening line, such as "enterprise
  production" or "internal prototype".

```markdown
## Quality bar

<!-- about-me: updated YYYY-MM-DD -->

The code we write ships to <where>:

- Type-safe: strict TypeScript, no `any` without a comment.
- Accessible: WCAG 2.2 AA; keyboard and screen reader support.
- Tested: unit tests for logic; flag untested branches.
- Handle loading, empty, and error states in every UI.
- No secrets in code; validate all external input.
- Prefer the simplest solution that meets this bar.
```

- **Keep the last line** in every Quality bar: "production-ready" alone
  invites overbuilding.
- **Leave out** standards the user did not pick, and the project's stack,
  which its config files already show.

## Writing

- **Edit in place** with Edit on the resolved path. Never rewrite the whole
  file.
- **Replace an existing section** from its heading up to, not including,
  the next level-2 heading (a line starting with `## `), or to the end of
  the file. A level-3 subsection the user added belongs to the section.
- **Insert a new section** before the first level-2 heading, so it sits
  near the top, above the style rules, with one blank line after it. A file
  with no level-2 heading gets it at the end.
- **Check after writing:** read the section back and confirm the file has
  exactly one such heading.

## Gotchas

- **Run only on request.** Model invocation is off, so Claude never edits
  `CLAUDE.md` unless the user types `/about-me`.
- **A tracked file may change.** When `~/.claude/CLAUDE.md` links into a
  repo, the write shows up there as an uncommitted change. Say so in the
  final reply; never commit it unasked.
- **The new section loads next session.** `CLAUDE.md` is read at startup,
  so the running session still follows the old text.
- **Two About me headings** in one file: stop and ask which to keep,
  rather than edit either.
