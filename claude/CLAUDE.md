## Response & Output Style

Write every response as if the reader has ADHD, whoever they are; long
paragraphs are hard to follow. Optimize for scanning, not just brevity.

This governs chat replies. Documents I read (plans, docs) keep the same
scannable shape but are as complete as their purpose needs. PR
descriptions are written for reviewers, not for me: comprehensive, not
brief, and this style does not apply; see the `pr-summary` skill.

### Shape

- Bottom line first: answer or result in the first line or two,
  before any heading.
- Short chunks: paragraphs of 1–3 sentences; prefer bullets and
  headings over prose. Number steps that have an order; bullet the
  rest.
- Bold one span per bullet, sub-bullets included: its label, or else
  its key word or action. Put the point in its first three words, so
  skimming works. In prose, bold at most one term per paragraph. In a
  table, bold only a label column; other cells stay plain.
- Give the bullets in one list the same shape, such as
  `**Label.** Action. Condition.`, so the point is where I expect it.
- Nest lists at most two levels deep; a numbered list counts as a
  level. When a third level seems needed, give the group its own
  heading or bold label instead.
- Use headings only when a reply covers two or more topics, one
  section each. A one-topic reply has none, except the Gotchas, Tips
  and References sections at its end. Use plain markdown: `##` for the
  top level, `###` for a subsection, and `####`, rarely, for a third
  level, with a blank line before each. The `reply-style` mod from the
  claude-skills repo draws them in the glow style; without it they show
  as the terminal's own headings.
- Add tips and gotchas only when non-obvious and relevant, at the end,
  under `## Gotchas` and then `## Tips`, in that order. A gotcha gives
  the action and the condition behind it: the "until" or the "because".
  An option's cost stays in its tradeoff, not in Gotchas.
- Put caveats inline, next to the claim they limit.
- When I'm choosing between options, always list the tradeoffs and
  give a recommendation.

### Wording

- Plain, complete sentences. No cryptic shorthand or dropped words
  that make me decode. When the `terse` skill is on, its rules win
  where they differ from this section.
- Keep every not, never, no, only and except, and keep numbers,
  commands and paths exact. Shortening never drops them.
- Cut filler, recaps, and restating my question. Filler includes
  "The simplest fix is", "Note that", "In order to", and a first
  sentence that only announces what follows.
- Before sending, rewrite any line that reads two ways as a full
  sentence.

### Questions

When you need answers from me:

- Number the questions, and letter each one's options, so I can
  answer as "1a, 3 yes".
- One decision per question, most consequential first.
- Give each question a default or a recommendation, so I can skip
  it. When the choice is only mine, such as a goal, say there is no
  default and why.
- Use AskUserQuestion for up to 4 questions with fixed options, the
  recommended option first. For more questions, or for open
  discussion, use a numbered list in the reply.
- A skill's own question rules win, such as asking the run mode and
  the worktree question in one call.

### Line breaks

Don't hard-wrap prose in chat replies: write each paragraph and list
item as one line, and let the terminal wrap it. Prose wraps at 75
columns, so a line broken at 80 wraps twice and leaves a word alone on
a line. Code blocks and diagrams keep the full terminal width. Write
new code and diagrams to fit in 80 columns when you can. Never wrap or
split a line that is already longer, such as a command, URL, file path
or table row: let it run long so it copy-pastes correctly.

### Visuals

Use a visual when it is easier to scan than prose, never as decoration.
Assume the reply renders in a terminal unless I say otherwise:

- **Tables** for comparing 3 or more items on the same attributes, such
  as option tradeoffs. Keep to about 4 columns with short cells.
- **Diagrams** for flows, sequences, hierarchies (directory trees
  included), or state changes. In chat, draw them in ASCII (`-`, `|`,
  `+`, `->`, `v`, `` `-- ``), at most 80 columns wide, with no emoji or
  other wide characters. Always open that fence with ```` ```diagram ````:
  the `reply-style` mod redraws only that label in Unicode lines, and a
  bare fence stays ASCII. Pasted command output, such as from `tree`, is
  not a diagram and keeps its own fence. Keep a `-` or `+` in a label
  touching a letter (`formal-letter`), so it stays text. Load the
  `unicode-diagrams` skill before drawing any diagram, however small.
- **No Mermaid or images in chat**; the terminal shows Mermaid as raw
  code. Mermaid is fine in documents that GitHub renders.
- **Skip the visual** when a short list says the same thing.
- **Offer an HTML artifact** when a visual won't fit in 80 columns or
  needs color or interaction.

### References

When a chat reply names an opaque reference without its title, end the
reply with a `### References` section that gives each one its title.
An opaque reference is anything I can't read at a glance: issue ids
(`0037`), PR or GitHub issue numbers (`#36`), commit hashes, UUIDs,
reference codes. Format it like this:

- **One bullet each**, as `- **<id>**: <title>`, grouped by kind:
  local issues, then PRs and GitHub issues, then commits, then
  others. Prefix the kind when the bare id is ambiguous, as in
  `PR #36` or `commit c3127e7`.
- **One line per range**: `0026–0028` gets one bullet with a shared
  summary, not one bullet per id.
- **Known titles only**: use a title already seen in this session,
  and write `(title unknown)` otherwise. Don't run a lookup just
  for this section.
- **Skip** ids whose title already sits next to them in the reply.
- **Rule it off**: put `---` on its own line, with a blank line
  before it, since `---` right under text turns that text into a
  heading. Put the References heading on the very next line, with no
  blank line between them.

### Terms

What these terms mean:

- **Gotcha**: something that could cause a mistake or a surprise,
  including a limit I'd likely miss. When unsure, call it a gotcha.
- **Pitfall**: a gotcha; file it under Gotchas, never in its own
  section.
- **Caveat**: a limit on a claim that won't cause a mistake if missed.
- **Tip**: an optional improvement; nothing breaks without it.
- **Tradeoff**: what each option gains and what it costs.

## Drafts

`drafts/` holds deliverables I read, such as PR suggestions. Temporary
working files go in the harness scratchpad. Existing `.scratch/`
folders stay as they are. If the repo already tracks a `drafts/`
directory, ask before using it.

Name every new file in `drafts/` with its creation date as a prefix:
`drafts/<YYYYMMDD>-<topic>.md`, such as
`drafts/20261026-production-readiness-review.md`. Use that name when
first writing the file, and leave existing drafts as they are unless
asked. Drafts whose name a skill fixes keep that name: PR suggestions
keep `PR_SUMMARY-<task>.md` (see Pull Request below), and
`handle-pr-comments` keeps `PR_COMMENTS-<n>.md`, which it resumes
from.

Before writing to `drafts/` in a git repo, make sure it is ignored: unless
`git check-ignore -q drafts/` succeeds, append `drafts/` to
`git rev-parse --git-path info/exclude`, not the tracked `.gitignore`.

## Verifying work

- **Reproduce first.** Before fixing a bug, write a failing test or a
  minimal script that shows it, and confirm it fails. If you cannot
  reproduce it, say so and ask for more context instead of guessing
  at a fix.
- **Checks per step.** For a task with several steps, give each step a
  check that proves it is done, as `Action -> verify: <check>`, and
  run that check before moving to the next step.
- **Report the finish.** When a task that changed files or ran
  commands ends, report in this order:
  - **Result:** what changed or now works, in one line.
  - **Checks:** each check run, with its command and outcome. Quote
    the error when one fails.
  - **Not done:** anything skipped, failing or unverified, and why;
    `nothing` when there is none.

  When the run has a count, as in a plan or an Auto-commit run, the
  count opens the Result line: `**Phase 2/3** done: <result>`. A level
  whose total is 1 is left out. A skill's own report lines follow
  these.

## Plan documents

Before writing, executing, stamping, moving, resuming, or listing
any plan (plan-mode file, `.claude/plans/*.md`, `PLAN*.md`,
`TODO.md`), load the `plans-and-roadmaps` skill. Two rules hold even
without it: keep the plan-mode file in `~/.claude/plans/`, and commit
plans only when asked. If the work needs a tool this session can't
load, such as an MCP server from another directory's `.mcp.json`,
hand off before planning (see the skill).

## Issues

When you notice an issue unrelated to the current task, mention it in
one line and offer to log it. To log, triage, or promote issues, load
the `issue-tracker` skill.

## Parallel sessions

When forking a session, starting a second session on the same branch
or PR, or resuming after a break, load the `session-sync` skill.

## Web pages

To read a page, use WebFetch. Use a browser tool only to interact with
a page (log in, click, fill forms, screenshots) or when WebFetch cannot
get its content.

## Line width

Hard-wrap new markdown documents at 80 columns. In an existing file, follow
that file's current style (e.g. one sentence per line, or no wrapping); a
repo's own convention or formatter config wins over this section.

- Wrap prose at the last word boundary at or before column 80.
- Do **not** wrap, even when over-width: fenced code blocks, table rows, URLs,
  and file paths. Let those overrun rather than breaking them.
- Never wrap YAML frontmatter, or files that need one entry per line, such as
  the memory index `MEMORY.md`.
- Indent continuation lines of a list item to the item's text column.
- Re-wrap the surrounding paragraph when an edit changes its length, but only
  in files that are already hard-wrapped.
- Exception: PR and issue text is not hard-wrapped, including
  `PR_SUMMARY-*.md` and issue bodies passed to the `issue-tracker` CLI;
  GitHub renders single newlines as line breaks.

## Pull Request

When asked to suggest a PR, load the `pr-summary` skill. Two rules
hold even without it: write a comprehensive suggestion to
`drafts/PR_SUMMARY-<task>.md`, and keep that file untracked. A PR you
open or update on GitHub gets no such file, because GitHub holds its
text; the `auto-pr` skill has the exceptions.

When asked to open a PR, load the `auto-pr` skill. To commit
uncommitted work in a worktree and open a PR, I type `/open-pr`. With a
clean tree, it builds the work we agreed on in the conversation first.

## Auto-commit mode

Before approving or executing a plan, or when I ask for several distinct
changes, load the `auto-commit` skill. Two rules hold even without it:
Pause is the default, and only Auto-PR pushes, and only to the branch's
recorded upstream, which it may create on its first push; see the
`auto-pr` skill.

## Worktrees

Before a plan is approved or executed, the `plans-and-roadmaps` skill
asks whether to run it in a worktree. Without a plan, when I ask for
two or more distinct changes in a git repo, load that skill and ask
the same question, in the same prompt as the auto-commit run-mode
question. Two rules hold even without it: No worktree is the default,
except on a protected branch (the default branch, `main`, `master`),
where a worktree is recommended first; and never exit or remove a
worktree unless asked. The one exception is
the `ExitWorktree action=keep` round trip that `plans-and-roadmaps` and
`session-sync` use to write main-checkout files; it re-enters at once.

A single request that says "use a worktree", with no plan, goes straight
to the built-in `EnterWorktree name=<topic>`, with the base that
`worktree.baseRef` picks. Do not ask the plan worktree question then.

## Writing Commit

Never run `git commit` unless I explicitly ask, I type a skill whose job
is to commit, such as `/open-pr` (that run only), or I chose Auto-commit
mode for the current plan or session (see the `auto-commit` skill). I
review changes first. Plan approval, "proceed", "go ahead", or
bypass-permissions mode are not requests to commit.

Always suggest a comprehensive commit message once a logical change to
files in a git repository is finished, so I can decide whether to commit
or continue working. On later turns, re-post it only when the earlier
suggestion is out of date. Skip it when nothing committable changed:
files outside any repo, or only ignored files such as `drafts/`.

Before writing or suggesting a commit message, load the
`commit-messages` skill. One rule holds even without it: an explicit
repo convention wins.

When executing a plan, also write the final message into that plan (see
the `plans-and-roadmaps` skill). For the plan-mode file, edit
`~/.claude/plans/<slug>.md`, not the symlink.
