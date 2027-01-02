# Claude Skills

<p>
  <a href="./LICENSE">
    <img
      alt="License"
      src="https://img.shields.io/github/license/acfatah/claude-skills?style=flat-square"
    ></a>
  <a href="https://github.com/acfatah/claude-skills/commits/main">
    <img
      alt="Last commit"
      src="https://img.shields.io/github/last-commit/acfatah/claude-skills?display_timestamp=committer&style=flat-square"
    ></a>
</p>

## Introduction

This repository contains my agent skills - modular capabilities that I use
to turn intentions into consistent, executable actions.

Unlike generic skill sets, these are opinionated and personalized. They
reflect my workflow preferences, design choices, and the way I approach 
problem‑solving.

## Skills

| Skill | Description |
|---|---|
| [about-me](skills/about-me) | A `/about-me` command: interview you and write a short `## About me` section, at most 10 lines, in your global `CLAUDE.md`, with your role, skills grouped by recency, how to treat unfamiliar tools, and default stack. A second run summarizes it, then updates, adds or removes fields, or only shows it; `/about-me project` writes a project's Quality bar. Writes only after you confirm the draft. |
| [auto-commit](skills/auto-commit) | Opt-in Auto-commit mode: commit each finished change, phase, or wave step with its message and continue, stopping on gaps. Pushes only in Auto-PR mode, via auto-pr. |
| [auto-pr](skills/auto-pr) | Opt-in Auto-PR mode on top of auto-commit: after a clean finish, push the branch to its upstream, creating `origin/<branch>` on the first push, and open or update a draft PR against the recorded base. Asks before pushing to a PR that is ready for review. Leaves no `drafts/` copy of a PR text that GitHub holds. Also handles a one-off "open a PR" request: one push and a draft PR, or a ready one when asked. |
| [commit-messages](skills/commit-messages) | Conventional Commits 1.0.0 for suggested and committed messages: Angular types, optional scope, lowercase description, breaking changes, GitHub-only issue footers and the attribution trailer. PR titles stay free-form unless the repo squash-merges; an explicit repo convention wins. |
| [handle-pr-comments](skills/handle-pr-comments) | Handle a GitHub PR's review comments, via `gh`: fetch review threads and summaries with a bundled Bun script, verify each claim against the code, triage them in one approved table, fix by theme on the PR's head branch, reply in one approved batch, and resolve fixed threads. Not for doing a review. |
| [handoff](skills/handoff) | A `/handoff` command: write a dated handoff document for another Claude session, in the project's `tmp/`, the OS temp directory or a path you give, with decisions and their reasons, verified and assumed findings kept apart, links instead of copies, and secrets left out. Ends with the first prompt to paste. Takes what the next session is for, and `--to <path>`. |
| [issue-tracker](skills/issue-tracker) | Track issues in local SQLite through a bundled Bun CLI, with triage, milestones, sub-issues, branch links, optional Turso sync between your machines, and promotion to GitHub Issues and Projects. |
| [lint-skills](skills/lint-skills) | Lint a skills repo with a bundled Bun script: skill names match their folders, cross-skill references and links point at skills that exist, and READMEs, versions and root README rows follow the repo rules, for skills, workflows and mods. With `--home`, also checks the links in `~/.claude/skills`. |
| [open-pr](skills/open-pr) | A `/open-pr` command: move the uncommitted changes into a new worktree with a tagged stash, run the repo's checks, commit once, and open a draft PR through auto-pr, or a ready one with `--ready`. The stash entry is dropped only after the commit holds every listed file. With a clean tree, it builds the work agreed in the conversation there instead, one commit per logical change. Takes an optional topic and `--base`. |
| [plans-and-roadmaps](skills/plans-and-roadmaps) | Rules for plan documents: file location, whether a plan runs in a worktree, which session plans, progress stamps, blocked marks and progress lines, phase outcomes, state directories, phased plans, wave phases with one commit per parallel step, multi-session roadmaps, and a read-only roadmap progress outline. |
| [post-merge-cleanup](skills/post-merge-cleanup) | After a PR merges, or closes unmerged with `--closed`, remove its worktree, local branch and remote branch, and its fork sub-branches, after safety checks and one confirmation (or none with `--yes`, or a preview only with `--dry-run`), then fast-forward the branch the PR merged into unless `--no-pull`, note the removal on the `> Worktree:` line of plans that name the worktree, and name any database the worktree leaves behind. |
| [pr-summary](skills/pr-summary) | Write or update a PR suggestion in `drafts/PR_SUMMARY-<task>.md`: a title, a comprehensive description for reviewers of every commit on the branch, and the attribution line, in an untracked file. Never pushes or runs `gh`; auto-pr opens the PR, in its run mode or on request, and uses it for the PR text, without leaving a draft file. |
| [rebase-onto-base](skills/rebase-onto-base) | A `/rebase-onto-base` command: rebase the current branch onto its base (the argument, the open PR's base, `dev`, or the default branch) and push it. Commits uncommitted work with the session's up-to-date suggested message or asks, keeps a backup ref, resolves conflicts with approval, runs the repo's checks, and pushes with `--force-with-lease` after one confirmation. Takes an optional base and `--no-push`. |
| [readme-badges](skills/readme-badges) | Add, audit, or repair a README's badge block: shields.io and qlty badges in one HTML format, each verified before writing. |
| [release](skills/release) | Release one package in another repo through a release PR: propose the next SemVer or CalVer version from Conventional Commits with a bundled Bun planner, commit it on `release/v<version>` and open a draft PR; after the merge, tag the merge commit and optionally push the tag and create the GitHub Release. Locks the scheme, hands bumpp projects the exact command, and writes no CHANGELOG. |
| [roadmap-progress](skills/roadmap-progress) | A `/roadmap-progress` command: a read-only outline of a multi-session roadmap, with one line per phase, the current step, what waits on you, and the prompt to paste for the next phase. With several roadmaps, picks the one on the current branch or lists them all. Takes an optional topic. |
| [session-forks](skills/session-forks) | A `/session-forks` command: list every forked session, from `/branch`, `/fork` or `--fork-session`, as a tree under its parent across all projects, with a mark beside the ones that are open or running in the background. Read-only, through a bundled Bun script. |
| [session-recap](skills/session-recap) | A `/session-recap` command: a one-line `/recap`-style summary, then a full read-only recap (Goal, Issues, Done, In progress, Drift, Waiting on me, Next step), checked against the repo through session-sync. Takes `short` or a focus area. |
| [session-sync](skills/session-sync) | Keep several Claude sessions on one branch or PR in sync: forks on sub-branches, a shared sessions file, a sync step before acting, and a repo-checked recap after a break that names the branch's issues when issue-tracker is installed. |
| [setup-runbook](skills/setup-runbook) | Write or update a repo's `SETUP.md`: a runbook that Claude, or a person, follows to set up that project on a new machine. Inspects any kind of repo, agrees an outline with a recommended answer for each question, checks that the versions it installs work with the repo, and points `CLAUDE.md` and the README at the result. Lints the commands; test runs in a temporary home folder or a container are opt-in. |
| [terse](skills/terse) | Opt-in terse voice for chat replies, on top of the `CLAUDE.md` reply style: `→` for routes, sequences and state changes, articles dropped in fragments, one idea per sentence and bullet, and guards that keep each fragment to one reading. Toggled with `/terse` and "terse off"; never applies to saved text. |
| [unicode-diagrams](skills/unicode-diagrams) | One design system for text diagrams in chat, and in markdown documents on request: ASCII in chat for the reply-style mod to redraw, ASCII, Tier 1 and Tier 2 glyph sets for documents, fixed meanings for line styles, status glyphs and UML tokens, templates with ASCII twins plus entity-relationship, class, component, activity and use case templates, a bundled Bun checker for unsafe glyphs, over-width lines and broken boxes, and a generator that draws every table of a MySQL or Postgres schema dump. |
| [validate-skills](skills/validate-skills) | Validate one, several or all skills in a skills repo: structure through lint-skills, and wording through the bundled `claude-api` skill's `prompt-audit`, run in subagents. Reports both together, then fixes only what you pick. Takes skill names, `--changed`, or nothing for all. |
| [windows-screenshots](skills/windows-screenshots) | Locate, list, and read Windows screenshots (Win+PrtScn, Snipping Tool) from WSL or native Windows shells. |

Each skill loads when your request matches its description, and naming
it (`/<skill-name>` or "use the <skill-name> skill") always loads it.
The name depends on the install: `/cdd:<skill-name>` from the
[one-link clone setup](#install), and `/<skill-name>` from the skills CLI
or a per-skill link. Each README uses the short form.
`plans-and-roadmaps` and `auto-commit` load from an activity, such as
plan mode, rather than by name. Each skill's README has example prompts
under Usage.

## Workflows

Claude Code workflow scripts: multi-agent orchestrations run with the
Workflow tool, not skills.

| Workflow | Description |
|---|---|
| [webapp-security-audit](workflows/webapp-security-audit) | Full-stack web app security audit: recon, one finder per vulnerability class, adversarial verification, attack-chain synthesis. Its README includes the audit playbook. |

The skills CLI does not install workflows. Each workflow is a single
file that you download into `~/.claude/workflows/`; its README has the
command.

## Mods

Claude Code mods: plugins with a hooks module that change Claude Code's own
interface, such as how replies are drawn, not skills.

| Mod | Description |
|---|---|
| [reply-style](mods/reply-style) | Redraw parts of terminal replies in glow's style, each switchable with `/reply-style`: tables get one rule under the header, `│` between columns, no outer box or rules between rows, and inline code in red on grey, for about 25-33% fewer rows per table; bullet lists use `•`, with nested items indented and wrapped lines aligned; headings get glow's `█`, `▌` and `│` prefixes and a dim rule under `##`, like the table rules; `---` rules are drawn dim; prose wraps at 75 columns while code and tables keep the full width, with lines wrapped by hand joined first so no word is left alone on a line; ASCII diagrams in a ```` ```diagram ```` fence are redrawn with Unicode lines and arrows, with UML triangles, diamonds and dashed lines from the unicode-diagrams tokens. |
| [session-forks](mods/session-forks) | Draw the session id, process id and context usage above the prompt, with an icon that copies the full id, in place of the configured status line, which accepts no buttons. In a `/branch` or `/fork`, a second line shows the parent session, and a click on its id resumes it in the same terminal; a click on the number of forks opens a pane with the whole fork family as a tree, to switch to any of them. On by default; switch it in `/config` or with `/session-line on` and `off`, in every open session at once. |

The skills CLI does not install mods. Clone the repo and start Claude Code
with `claude --plugin-dir <clone>/mods/<name>`; each mod's README has the
details.

## Requirements

These skills are opinionated, and so is the tooling around them.

- **Agent: [Claude Code](https://claude.com/claude-code).** The skills
  are written with Claude and for Claude. Install commands target it with
  `-a claude-code`, and some skills reference Claude Code paths such as
  `~/.claude/`.
- **Model: Claude Opus 5.5.** The skills are written and tested against
  it. Other providers and models may behave differently, or not work at
  all.
- **Package runner: [Bun](https://bun.sh).** Every command here uses
  `bunx`, not `npx`; install Bun first. `npx` should work as a drop-in,
  but it is not what I use or test with.

Other software, by skill:

| Software | Needed by | Notes |
|---|---|---|
| [git](https://git-scm.com) | auto-commit, auto-pr, handle-pr-comments, handoff, open-pr, plans-and-roadmaps, post-merge-cleanup, pr-summary, readme-badges, rebase-onto-base, release, roadmap-progress, session-recap, session-sync, setup-runbook, validate-skills (`--changed`), webapp-security-audit | session-recap works outside a repo, from the conversation only, and handoff uses the current directory's `tmp/` as project tmp there |
| [Bun](https://bun.sh) | handle-pr-comments, issue-tracker, lint-skills, release, session-forks, unicode-diagrams, validate-skills | Runs each one's bundled script; the skill stops without it, except unicode-diagrams, which draws unchecked, and handle-pr-comments, which has no Bun check, so its fetch script just fails. session-sync and session-recap use it through issue-tracker for their optional Issues line |
| [GitHub CLI (`gh`)](https://cli.github.com), logged in | auto-pr, handle-pr-comments, open-pr, post-merge-cleanup, release, issue-tracker (promotion) | Check with `gh auth status`. readme-badges and plans-and-roadmaps use it when present |
| GitHub account | auto-pr, handle-pr-comments, open-pr, post-merge-cleanup, release, issue-tracker (promotion) | For PRs, remote branches and GitHub Issues |
| [`jq`](https://jqlang.org) | status line | plans-and-roadmaps falls back to reading files without it |
| curl | readme-badges | Checks each badge image and link |
| [Turso CLI](https://docs.turso.tech/cli) and account | issue-tracker | Optional, only for sync between your machines |
| `mysql` or `psql` client | unicode-diagrams (schemas) | Optional, only to dump a schema for `er.ts`; it never connects itself |
| Windows or WSL | windows-screenshots | Plus the `SCREENSHOTS` variable; see its README |
| Claude Code 2.1.326 or later | reply-style | The mod API is early access |

- **Gotcha:** promoting issues to a GitHub Project needs an extra scope:
  run `gh auth refresh -s project` once.
- **Gotcha:** the status line script needs bash, `tac` and `/proc`,
  which macOS lacks.
- **Gotcha:** some settings and commands need a recent Claude Code:
  `timeFormat` needs v2.1.257, and `/doctor prompt-audit` v2.1.283.

## Install

Pick interactively from the skills in this repository:

```bash
bunx skills add acfatah/claude-skills
```

Or install one directly, globally, for a specific agent:

```bash
bunx skills add acfatah/claude-skills -s windows-screenshots -a claude-code -g -y
```

List what is available without installing:

```bash
bunx skills add acfatah/claude-skills --list
```

Update installed skills:

```bash
bunx skills update -g
```

To load every skill from a clone, so `git pull` updates them all, link the
clone once. Run this from the repository root:

```bash
mkdir -p ~/.claude/skills
ln -sfn "$PWD" ~/.claude/skills/cdd
```

The clone is then a Claude Code plugin named `cdd` (chemad.dev), and each
skill loads as `/cdd:<skill-name>`, such as `/cdd:terse`.

- **Gotcha:** a per-skill link wins over the prefix. While
  `~/.claude/skills/terse` links into the clone, that skill shows only as
  `/terse`, so remove the per-skill links to get the prefix.
- **Gotcha:** move a real `~/.claude/skills/cdd` folder away first, because
  `ln` puts the link inside it and still exits 0.

To set up a whole machine from a clone instead, including `CLAUDE.md`, the
status line, keybindings, settings and mods, start `claude` in the clone
and say "set up this machine". Claude follows
[`SETUP.md`](SETUP.md).

## Layout

```
.claude-plugin/
└── plugin.json      makes the clone the `cdd` plugin; no `version`
CLAUDE.md            rules for Claude when working in this repo
SETUP.md             runbook Claude follows to set up a new machine
claude/
├── CLAUDE.md        global Claude Code instructions (see below)
├── keybindings.json custom keyboard shortcuts (see below)
└── statusline.sh    status line script (see below)
workflows/
└── <name>/
    ├── <name>.js    Claude Code workflow script; the one file you
    |                download
    └── README.md    install, usage, and background
mods/
└── <name>/
    ├── .claude-plugin/
    |   └── plugin.json  mod manifest; its `version` is the mod's version
    ├── hooks/       hooks module, its tests, and the code it uses
    ├── bench/       optional - benchmarks, run with Bun
    ├── scripts/     optional - scripts the hooks module runs
    └── README.md    install, usage, and checks
skills/
└── <skill-name>/
    ├── SKILL.md     required - frontmatter `name` must match the folder
    |                name
    ├── README.md    human-facing docs (SKILL.md is the agent-facing
    |                contract)
    ├── references/  optional - longer docs SKILL.md points to
    ├── scripts/     optional - bundled Bun scripts the skill runs
    └── test/        optional - tests for those scripts
```

Every skill, workflow and mod `README.md` uses the same sections: What
it is, What it is not, When not to use, Install, and Usage (Run, for a
workflow) with example prompts.

## Versioning

Versioning here is deliberately the simplest thing that works: each
skill carries its own `vX.Y.Z` in the H1 title of its `SKILL.md` (e.g.
`# Windows Screenshots v1.0.0`), and bumping a version means editing
that one number. Nothing else to update.

Versions are per-skill and kept in exactly one place, so a single
repository tag never has to speak for all of them.

There is no CHANGELOG. The commit history is the change history - a
version bump rides in the same commit as the change that caused it, so
the log for a skill's folder reads as its release notes:

```bash
git log --oneline -- skills/windows-screenshots
```

Workflows follow the same single-place rule. A workflow's version is
the `VERSION` constant in its `.js` file, the one file users install.
A mod's version is `version` in its `.claude-plugin/plugin.json`. The root
`.claude-plugin/plugin.json` has none, because each skill has its own.

## Claude Code instructions

[`claude/CLAUDE.md`](claude/CLAUDE.md) holds my global instructions for
Claude Code: response style, line width, PR and commit conventions, a
worktree prompt and one-off worktree rule, and pointers to the
`plans-and-roadmaps`, `auto-commit`, `auto-pr`, `pr-summary`,
`commit-messages`, `issue-tracker`, `session-sync` and
`unicode-diagrams` skills. Claude Code loads it from
`~/.claude/CLAUDE.md`, so link it there:

```bash
ln -sfn "$PWD/claude/CLAUDE.md" ~/.claude/CLAUDE.md
```

This replaces any existing `~/.claude/CLAUDE.md`, so back that up first.

Its replies use plain markdown headings and `---` rules. The
[`reply-style`](mods/reply-style) mod draws them in the glow style in the
terminal; without it they show as the terminal's own headings.

For plan documents, phased plans and the roadmap workflow, see the
[`plans-and-roadmaps`](skills/plans-and-roadmaps) skill. To let Claude
commit each finished change or phase instead of waiting, see the
[`auto-commit`](skills/auto-commit) skill; to also push and open a draft
PR at the end, see [`auto-pr`](skills/auto-pr). For logging and triaging
issues in a local database, see the [`issue-tracker`](skills/issue-tracker)
skill.

## Status line

[`claude/statusline.sh`](claude/statusline.sh) is a Claude Code status
line script. It shows the session id, the Claude Code process id, and how
much of the context window is in use:

```
<session_id> (2159799) · 84k/1M (8%)
└ <parent_session_id> (2160412)
```

Claude Code pipes JSON to the script on stdin. The session comes from
`session_id`, and the context numbers from `context_window.*`: tokens in
use, window size, and the percentage used. The JSON has no process id, so
the script walks up its parent processes with `ps` to the one named
`claude`. It requires [`jq`](https://jqlang.org).

The second line appears only in a branched or forked session, and names
the session it came from. A marker tells the two apart, because the
other session behaves differently:

- **No marker** after `/branch`. You switched away from the original
  session, which stopped there; `/resume <id>` returns to it.
- **`└ ⑂ <id>`** in a background fork (⑂). The original runs in parallel
  and may still be changing the same files.

The parent's process id shows in brackets only while another process
runs that session. The script finds it in
`~/.claude/sessions/<pid>.json`, and keeps a pid only while that process
is alive and its start time matches, which rules out a stale file or a
reused pid. A fork shares its parent's process, so its own pid is
skipped rather than repeated.

The script reads the parent session id from the transcript at
`transcript_path`:

- **`/branch`:** the `forkedFrom.sessionId` field on the copied messages.
- **Background fork (⑂):** the `session_id` of the last copied message,
  but only when the transcript has the `<fork-source>` notice. `/clear`
  also copies messages from another session, so the notice keeps it from
  showing a false line.

Link it into `~/.claude/` the same way as `CLAUDE.md`, then enable it with
the `statusLine` setting under Recommended settings:

```bash
ln -sfn "$PWD/claude/statusline.sh" ~/.claude/statusline.sh
```

This replaces any existing `~/.claude/statusline.sh`, so back that up
first.

- **Gotcha:** the numbers come from the last API response, so they can
  trail `/context` a little.
- **Gotcha:** the process id shows `?` when no parent process is named
  `claude`, such as when you run the script by hand.
- **Gotcha:** `forkedFrom`, `session_id` and the `<fork-source>` notice
  are undocumented transcript details, checked against Claude Code
  2.1.309. If a later version changes them, the second line silently
  stops showing.
- **Gotcha:** `~/.claude/sessions/<pid>.json` is undocumented too. If
  Claude Code changes it, the parent's process id silently stops
  showing.
- **Gotcha:** for a fork of a fork, the second line can name the
  grandparent if the parent wrote nothing before it was forked.
- **Gotcha:** the background-fork check uses `tac`, and the parent
  process check reads `/proc`; macOS has neither.

## Keybindings

[`claude/keybindings.json`](claude/keybindings.json) adds custom keyboard
shortcuts to Claude Code. It binds Shift+PgUp and Shift+PgDn to scroll the
conversation one line at a time, as the mouse wheel does. These keys have
no default binding, so nothing is overridden.

Link it into `~/.claude/` the same way as `CLAUDE.md`:

```bash
ln -sfn "$PWD/claude/keybindings.json" ~/.claude/keybindings.json
```

This replaces any existing `~/.claude/keybindings.json`, so back that up
first. Claude Code applies later changes to the file without a restart; if
the new link has no effect, restart it.

- **Gotcha:** the bindings work only in the fullscreen layout, set with
  the `tui` setting under Recommended settings. In the default
  layout the terminal does the scrolling, and the `Scroll` context never
  applies.
- **Gotcha:** some terminals use Shift+PgUp and Shift+PgDn to scroll
  their own history and never pass them on. If the keys do nothing,
  remove that shortcut from the terminal's settings.

## Recommended settings

[`SETUP.md`](SETUP.md) has Claude merge these for you, with the mods' paths.
To apply them by hand, edit `~/.claude/settings.json`: add each key inside
the existing top-level object, and do not paste a second `{}` block.

```json
{
  "showClearContextOnPlanAccept": true,
  "statusLine": {
    "type": "command",
    "command": "~/.claude/statusline.sh"
  },
  "timeFormat": "%Y-%m-%d %H:%M %Z",
  "tui": "fullscreen"
}
```

- **`showClearContextOnPlanAccept`:** shows the option to clear the
  context when you accept a plan, so work starts fresh from the plan file
  alone. The `plans-and-roadmaps` and `auto-commit` skills write their
  stop and run-mode lines into the plan so they survive that clear.
- **`statusLine`:** runs the [status line](#status-line) script above.
- **`timeFormat`** (optional): a strftime pattern for the time after
  "done" in the turn duration line, such as
  `done 2026-10-21 14:16 +08`. Needs Claude Code v2.1.257 or later;
  `/config` offers only the presets.
- **`tui`:** `fullscreen` makes Claude Code draw and scroll the
  conversation itself, which the [keybindings](#keybindings) above need.
- **`worktree.baseRef`** (optional, not in the block above): `fresh`
  (the default) or `head`, the base of Claude Code's built-in
  `EnterWorktree name=`. `plans-and-roadmaps` reads it to order its
  worktree options and to decide when to use the built-in tool.
- **`worktree.symlinkDirectories`** (optional, not in the block above):
  directories Claude Code symlinks into the worktrees it creates.
  `plans-and-roadmaps` reads it on its `git worktree add` route and makes
  the same links itself.

## Troubleshooting

Claude Code has built-in checks for skills. Run them after installing,
after a Claude Code or model update, or when a skill misbehaves.

### Check your setup

- **`/doctor`:** checks the install, settings, extensions and
  `CLAUDE.md`, and proposes fixes.
- **`/doctor prompt-audit`:** checks `CLAUDE.md`, skills and other
  config for outdated or conflicting instructions. Needs v2.1.283.
- **`/skill-doctor`:** shows each skill's context cost and usage, and
  lists skills that were never invoked. Needs v2.1.252 and feature-flag
  fetching.

### A skill doesn't load

- **`/reload-plugins`:** run it after a `git pull` or an edit when the
  skills load from the `cdd` link, or start a new session.
- **`/skills`:** lists installed skills; press `t` to sort by tokens.
- **`/context`:** shows what is in the context window, skills included.
- **`claude plugin validate <dir>`:** reports frontmatter errors that
  stop a skill from matching its description.
- **`claude --debug`** or **`/debug`:** writes a debug log to
  `~/.claude/debug/`.
- **Name it:** `/<skill-name>`, or `/cdd:<skill-name>` from the `cdd`
  link, always loads a skill, which tells a description mismatch apart from
  a broken skill.

### Behavior drift

A skill can behave differently after a model or Claude Code update, with
no change to its files. Re-run `/doctor prompt-audit` after each update,
and try the skill's example prompts from its README.

- **Gotcha:** `claude plugin validate ~/.claude/skills` skips symlinked
  skills without reading them. Validate the repo's `skills/` folder, or
  each real path, instead.
- **Gotcha:** `/claude-api prompt-audit` is a different command; it
  reviews prompts in your code, not your skills.

## License

[MIT](LICENSE)
