---
name: about-me
description: Interview the user and write or update a short "About me" section in their global CLAUDE.md - role, skills grouped by recency, how to treat unfamiliar tools, and default stack - or a project's Quality bar with /about-me project. A second run summarizes the section, then updates, adds or removes fields, or only shows it. Runs only when the user types /about-me.
argument-hint: [project]
disable-model-invocation: true
---

# About Me v2.0.0

Interview the user and write the section of `CLAUDE.md` that describes them.
Keep it very short: it loads in every session, and it only shapes the
output. A line belongs there only if Claude would act differently without
it.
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
   - **Stale:** the date in the section's comment (see The comment) is
     more than 90 days before `date +%F`, or there is no date. "Use daily"
     entries go stale first, so name them.
   - **Missing:** each template field that is not in the section, not in
     the comment's `skipped` list, and not covered by another section.
   - **Skipped:** name the `skipped` fields in one line, without a flag.
   - **Retired:** a field from an older template (see Retired fields).
     Propose its merge or removal with the questions in step 5; one the
     user accepts counts as a picked field.
   - **Too long:** a global section over the limit in Length. Propose what
     to shorten in the same way.
5. **Ask what to change.** Number the fields and ask these four questions
   together, as a numbered list in the reply, not with AskUserQuestion:
   1. **Update** which fields? Default: none.
   2. **Add** which missing or skipped fields, or anything else? Default:
      none.
   3. **Remove** which fields? Default: none.
   4. **Still accurate:** is everything else in the section still true?
      Default: not confirmed, which leaves the date as it is.

   Then act on the answers:
   - **Any field picked:** interview only the fields to update or add, then
     go on to step 6.
   - **No field picked, still accurate:** change only the date. That answer
     is the confirmation, so skip steps 6 and 7.
   - **No field picked, not confirmed:** the user only wanted to read it.
     Stop after the summary; write nothing.
6. **Draft the section** from the template (see Section written), keeping
   every field that was not updated, added or removed word for word.
7. **Show the draft and confirm.** On a first run, show the whole section.
   On a later run, show a before and after of the changed lines only. For
   the global file, put the exposure warning, if any, right above the
   question (see Exposure check). Write only after the user says yes; on
   no, ask what to change and redraft.
8. **Write it** (see Writing), then remind the user that a running session
   loaded the old file, so the new section applies from the next session.

## Interview

- **Detect before asking.** Propose what the machine shows, for the user to
  confirm or correct. Leave out the OS and shell, which Claude Code already
  gives Claude in every session:
  - **Package managers:** which of `bun`, `pnpm`, `npm`, `yarn`, `uv`,
    `pip`, `cargo` and `go` are on `PATH` (`command -v`).
- **Read auto-memory for proposals,** for the global file only. Use the
  memory directory that this session's instructions name; if they name none,
  or it has no `MEMORY.md`, skip this without comment.
  - **Which files:** those whose frontmatter type is `user` or `feedback`.
    `user` notes suggest role, skills and areas to go deeper on;
    `feedback` notes suggest how I work. On a later run, use only what
    bears on the fields being updated or added.
  - **Propose, never assume:** offer each fact as that question's default
    and name its file, such as "Memory (`user-role.md`) says frontend
    developer. Correct?". Never write one the user did not confirm.
  - **Conflicts:** when a note disagrees with the current section, show
    both and ask which is right.
  - **Read-only:** never edit or delete a memory file.
- **Never read personal data** into the section: no git identity, email,
  hostname, home path or employer. This covers memory notes too; also drop
  project and client names from them.
- **Skip what the file already says.** If another section sets commit,
  review or reply-style rules, do not ask about them again.
- **Rounds of up to 4 questions.** Use AskUserQuestion for fixed choices,
  such as how I work. It takes at most 4 options per question, so use a
  numbered list in the reply for longer choices, and for free text such as
  role and skill lists.
- **A default for every question,** or say why it has none. Role and skill
  lists have no default unless memory suggests one: only the user knows
  them.
- **Fields,** asked in this order of value:
  1. **Role and experience:** job and years. Sets how deep explanations go.
  2. **Use daily / Used before, may be rusty:** skills by recency, not
     strength, since recency is a fact and ages well.
  3. **Go deeper on:** optional; areas where the user wants fuller
     teaching. Fills the end of "Anything else".
  4. **Default stack:** optional; tools to assume when a project does not
     say, the preferred package manager included. Being on `PATH` does not
     show a preference, so ask.
  5. **How I work:** what Claude may do alone, and what to ask about first.
     Ask only when no other section covers it.
- **Leave out** biography, company names, job history, personality
  instructions, editor, OS, shell and project details. If the user gives
  them, say in one line why they do not belong (project details go in the
  project's `CLAUDE.md`) and drop them.

## Section written

Match the file's wrapping: in a hard-wrapped file, wrap at 80 columns with
continuation lines indented to the item's text; otherwise write each item
on one line.
Fill from the interview, and leave out a field the user skipped.

```markdown
## About me

<!-- about-me: updated YYYY-MM-DD; skipped: <fields> -->

- **Role:** …, … years.
- **Use daily:** … Skip the basics, but point out newer APIs.
- **Used before, may be rusty:** … Give a short refresher.
- **Anything else:** Treat as new to me. Briefly explain key choices and
  flag risks I may miss in review. Go deeper on: …
- **Default stack:** … A project's own config wins.
- **How I work:** …
```

- **Anything else** is written without asking, unless it is in `skipped`;
  the user sees it in the draft and can decline it there. It covers every
  tool in neither skill list, so leave it out when the section has no skill
  list. Leave out "Go deeper on: …" when the user names no area.
- **How I work** is left out when another section covers it.

### Length

- **At most 10 lines** for the global section, wrapped at 80 columns,
  without the heading, the comment and blank lines.
- **Group related tools** before cutting any, such as "React and its
  ecosystem" for six libraries. A tool that is cut falls under "Anything
  else", so Claude would treat it as new to the user.
- **Still too long:** propose what to drop, starting with the default stack.
  Never drop a field without the user's yes.

### Retired fields

Sections written before v2.0.0 may hold these. Offer the change, and keep
the field word for word if the user declines:

- **New to me:** remove; "Anything else" covers it.
- **Not listed here:** replace with "Anything else".
- **Stay current:** merge into "Use daily".
- **Learning:** move its areas to "Go deeper on".
- **Environment:** remove, but move a preferred package manager to
  "Default stack".

Take a retired field out of the comment's `skipped` list as well.

### The comment

- **`updated`** is the day the user last confirmed the whole section. Set it
  to `date +%F` on a first run, and later only when the user answers that
  everything else is still accurate. Otherwise keep the old date, so
  editing one field does not make the others look fresh. If there is no
  old date, leave `updated` out; the section then stays flagged as stale.
- **`skipped`** lists the fields the user declined or removed, by their
  template label in lowercase, separated by commas, such as
  `skipped: default stack, how i work`. Add a field when the user skips or
  removes it, and take it out when the user adds it back. Leave out
  `; skipped: …` when the list is empty.
- **Neither part:** leave out the comment.

## Exposure check

`~/.claude/CLAUDE.md` often links into a dotfiles repo, and pushing that
repo publishes the section. Before step 7, for the global file only, run
these from the resolved file's folder:

1. **Tracked?** `git ls-files --error-unmatch <file>`. If it fails, the file
   is not tracked, so there is no warning.
2. **Remote?** `git remote`. With no output, there is no warning.
3. **Public?** `gh repo view --json nameWithOwner,visibility`.
   - **`PUBLIC`:** warn that committing and pushing the file publishes the
     user's role, skills and habits in that repo, and name it.
   - **`PRIVATE` or `INTERNAL`:** say in one line who can read it after a
     push: the people with access to that repo, or the whole enterprise.
   - **`gh` fails or is missing:** say that the visibility is unknown and
     that a push may publish the section.

## Project mode

`/about-me project` writes `## Quality bar` to the project's `CLAUDE.md`
instead, because standards differ between projects, such as a prototype
and a client app. It uses the same steps, summary and confirmation.

- **Ask which standards apply,** as a numbered list in the reply, since
  there are more than 4: types, accessibility, tests, UI states, and
  security. Ask the level of each picked one, such as the WCAG version, in
  the next round.
- **The standards are the fields** for the summary, the four questions and
  the comment. Standards the user did not pick go in `skipped`, by the
  names above.
- **Ask what ships where,** for the opening line, such as "enterprise
  production" or "internal prototype".

```markdown
## Quality bar

<!-- about-me: updated YYYY-MM-DD; skipped: <standards> -->

The code we write ships to <where>:

- Type-safe: strict TypeScript, no `any` without a comment.
- Accessible: WCAG 2.2 AA; keyboard and screen reader support.
- Tested: unit tests for logic; flag untested branches.
- Handle loading, empty, and error states in every UI.
- No secrets in code; validate all external input.
- Prefer the simplest solution that meets this bar.
```

- **Keep the last line** in every Quality bar, and do not offer to remove
  it: "production-ready" alone invites overbuilding.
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
  final reply, and repeat the exposure warning if there was one; never
  commit it unasked.
- **The new section loads next session.** `CLAUDE.md` is read at startup,
  so the running session still follows the old text.
- **Memory depends on the folder.** Auto-memory is stored per project, so a
  run started elsewhere may find different notes, or none.
- **Two About me headings** in one file: stop and ask which to keep,
  rather than edit either.
