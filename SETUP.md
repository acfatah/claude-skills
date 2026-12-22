# Machine setup

A runbook for Claude: set up Claude Code on a machine from this clone. The
user clones the repo, starts `claude` inside it, and says "set up this
machine". The repo `CLAUDE.md` points here.

Run it again after a `git pull` to link new skills and prune removed ones.
Every step is idempotent: a target that is already right is left alone.

## Rules

- **Link, don't copy.** Every file goes into `~/.claude/` as a symlink to
  this clone, so a `git pull` updates the setup. `bunx skills add` copies
  instead; it is for other people, not this setup.
- **Main checkout only.** Link from `git rev-parse --show-toplevel` of the
  main checkout. If the session runs in a worktree (`.claude/worktrees/`),
  stop and ask the user to restart in the main checkout: a link into a
  worktree breaks when the worktree is removed.
- **Back up, never delete.** Before replacing anything in `~/.claude/` that
  is not already the right link, move it to
  `~/.claude/setup-backups/<YYYYMMDD-HHMMSS>/`, keeping its relative path.
- **Ask on conflict.** When a target is a link into another repo or a real
  skill folder of the same name, list it and ask before replacing it.
- **Install nothing unasked.** Report missing software with its install
  command; install it only when the user says so.
- **Show settings before writing.** Show the `settings.json` diff and get
  one confirmation before writing it.

## Steps

Each step ends with its check. Run the check before the next step.

1. **Check prerequisites.** Run `git --version`, `bun --version`,
   `jq --version`, `gh auth status` and `claude --version`. Bun and jq are
   required; gh is needed for the PR skills; reply-style needs Claude Code
   2.1.326 or later. See Requirements in `README.md` for the full table.
   -> verify: each command ran, and each missing tool is listed with
   its install command.
2. **Resolve the clone path.** Set `REPO` to the main checkout's absolute
   path, per the Rules.
   -> verify: `test -f "$REPO/claude/CLAUDE.md"` succeeds.
3. **Link the global files.** For each of `CLAUDE.md`, `keybindings.json`
   and `statusline.sh` in `$REPO/claude/`, back up the target, then run
   `ln -sfn "$REPO/claude/<file>" ~/.claude/<file>`. Make sure
   `statusline.sh` is executable.
   -> verify: `readlink ~/.claude/<file>` prints the repo path for all
   three.
4. **Link the skills.** For each `$REPO/skills/<name>/` that holds a
   `SKILL.md`, link `~/.claude/skills/<name>` to it. Then remove links in
   `~/.claude/skills/` that point into `$REPO` but no longer resolve, and
   list links that point into `$REPO/.claude/worktrees/`. Leave links to
   other places, such as `~/.agents/skills/`, alone.
   -> verify: `find ~/.claude/skills -maxdepth 1 -xtype l` prints nothing,
   or only links the user chose to keep.
5. **Link the workflows.** For each `$REPO/workflows/<name>/<name>.js`,
   link `~/.claude/workflows/<name>.js` to it.
   -> verify: `readlink` prints the repo path for each.
6. **Merge the settings.** Merge these keys into `~/.claude/settings.json`
   with `jq`, creating the file as `{}` when it is missing. Change no other
   key.

   ```json
   {
     "env": { "CLAUDE_CODE_PLUGIN_DIRS": "<REPO>/mods/reply-style" },
     "showClearContextOnPlanAccept": true,
     "statusLine": { "type": "command", "command": "~/.claude/statusline.sh" },
     "timeFormat": "%Y-%m-%d %H:%M %Z",
     "tui": "fullscreen"
   }
   ```

   If `CLAUDE_CODE_PLUGIN_DIRS` already holds another path, ask before
   changing it. Write to a temporary file, show the diff, confirm, then
   move it into place.
   -> verify: `jq . ~/.claude/settings.json` parses, and the diff holds
   only these keys.
7. **Offer the optional parts.** Ask about each; skip what the user
   declines:
   - **Screenshots.** On WSL or Windows, set `SCREENSHOTS` for
     windows-screenshots; see its README.
   - **Issue sync.** Turso sync for issue-tracker; see its README.
   - **GitHub Projects.** `gh auth refresh -s project` to promote issues.
8. **Check the whole setup.**
   - `bun "$REPO/skills/lint-skills/scripts/lint.ts" --home` reports no
     errors.
   - `claude plugin validate "$REPO/mods/reply-style"` passes.
   - `echo '{}' | ~/.claude/statusline.sh` prints a line. The process id
     shows `?` outside Claude Code, which is expected.
9. **Report and restart.** Report what was linked, backed up, skipped and
   left for the user, then tell the user to restart Claude Code, which
   loads the links, keybindings and mod only at startup.

## Gotchas

- **Restart before testing** skills, because `CLAUDE.md`, keybindings and
  the mod load at startup.
- **Keep the clone in place** after setup, because every link points into
  it. To move it, move it and run this runbook again.
- **macOS lacks `tac` and `/proc`,** so the status line's second line and
  process id do not show there.
