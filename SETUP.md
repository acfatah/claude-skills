# Machine setup

A runbook for Claude: set up Claude Code on a machine from this clone. The
user clones the repo, starts `claude` inside it, and says "set up this
machine". The repo `CLAUDE.md` points here.

Run it again after a `git pull` to link new workflows and prune removed
ones. New skills need no new link: the one `cdd` link covers them all. Every
step is idempotent: a target that is already right is left alone.

## Rules

- **Link, don't copy.** Every file goes into `~/.claude/` as a symlink to
  this clone, so a `git pull` updates the setup. `bunx skills add` copies
  instead; it is for other people, not this setup.
- **Main checkout only.** Run
  `git rev-parse --path-format=absolute --git-dir --git-common-dir`. If the
  two paths differ, the session runs in a worktree, wherever that worktree
  is: stop and ask the user to restart in the main checkout, because a link
  into a worktree breaks when the worktree is removed.
- **Back up, never delete.** Before replacing anything in `~/.claude/` that
  is not already the right link, move it to
  `~/.claude/setup-backups/<YYYYMMDD-HHMMSS>/`, keeping its relative path.
  The one exception is a link that holds no content: a dead link into this
  clone, which steps 4 and 5 remove, and a per-skill link into
  `$REPO/skills/`, which step 4 removes.
- **Ask on conflict.** When a target is a link into another repo or a real
  skill folder of the same name, list it and ask before replacing it. Links
  into this clone's old path, from step 2, are not conflicts.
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
   path, per the Rules. If `~/.claude/CLAUDE.md` links to a
   `claude/CLAUDE.md` outside `$REPO`, ask once whether that is this clone's
   old path. If it is, treat every link and
   `CLAUDE_CODE_PLUGIN_DIRS` path into the old path as one into this clone:
   replace it, or remove it when `$REPO` no longer has its target.
   -> verify: `test -f "$REPO/claude/CLAUDE.md"` succeeds.
3. **Link the global files.** For each of `CLAUDE.md`, `keybindings.json`
   and `statusline.sh` in `$REPO/claude/`, back up the target, then run
   `ln -sfn "$REPO/claude/<file>" ~/.claude/<file>`. Make sure
   `statusline.sh` is executable.
   -> verify: `readlink ~/.claude/<file>` prints the repo path for all
   three.
4. **Link the skills.** One link loads every skill as `/cdd:<name>`,
   because `$REPO/.claude-plugin/plugin.json` makes the clone a plugin. Run
   `mkdir -p ~/.claude/skills`, move a `~/.claude/skills/cdd` that is not
   the right link to the backup folder, per the Rules, then run
   `ln -sfn "$REPO" ~/.claude/skills/cdd`. Never run it while a real folder
   is there: `ln` then puts the link inside that folder and still exits 0.
   Then go through the other links:
   - **Links into `$REPO/skills/`:** list them, then remove each one. They
     come from the older setup, and a skill with its own link shows only
     its short name, not `/cdd:<name>`.
   - **Dead links into `$REPO`:** remove them.
   - **Live links into a worktree of `$REPO`:** list them, and ask for each
     one whether to keep or remove it. A kept one stays `/<name>`.
   - **Links to other places,** such as `~/.agents/skills/`: leave them
     alone.

   -> verify: `readlink ~/.claude/skills/cdd` prints `$REPO`,
   `claude plugin list` shows `cdd@skills-dir` as loaded,
   `find ~/.claude/skills -maxdepth 1 -lname "$REPO/skills/*"` prints
   nothing, and `find ~/.claude/skills -maxdepth 1 -xtype l` prints
   nothing, or only links to other places.
5. **Link the workflows.** Run `mkdir -p ~/.claude/workflows`. For each
   `$REPO/workflows/<name>/<name>.js`, back up the target as in step 4, then
   run `ln -sfn "$REPO/workflows/<name>/<name>.js" ~/.claude/workflows/<name>.js`.
   Then go through the other links as in step 4.
   -> verify: `readlink` prints the repo path for each workflow, and
   `find ~/.claude/workflows -maxdepth 1 -xtype l` prints nothing, or only
   links to other places.
6. **Merge the settings.** Merge these keys into `~/.claude/settings.json`
   with `jq`, creating the file as `{}` when it is missing. Change no other
   key.

   ```json
   {
     "env": { "CLAUDE_CODE_PLUGIN_DIRS": "<REPO>/mods/<name>:<REPO>/mods/<name>" },
     "showClearContextOnPlanAccept": true,
     "statusLine": { "type": "command", "command": "~/.claude/statusline.sh" },
     "timeFormat": "%Y-%m-%d %H:%M %Z",
     "tui": "fullscreen"
   }
   ```

   `CLAUDE_CODE_PLUGIN_DIRS` lists every folder in `$REPO/mods/` that holds
   a `.claude-plugin/plugin.json`, as absolute paths joined with `:`, or `;`
   on Windows. Write `$REPO` out in full, because no shell expands it there.
   Keep any other path the variable already holds, and ask before removing
   one. Tell the user that the session-forks mod takes the place of the
   status line while it is on; `/session-line off` brings it back.

   Write to a temporary file, show the diff, confirm, then move it into
   place.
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
   - `claude plugin validate "$REPO/mods/<name>"` passes for each mod;
     warnings are fine.
   - `echo '{}' | ~/.claude/statusline.sh` prints a line. The process id
     shows `?` outside Claude Code, which is expected.
9. **Report and restart.** Report what was linked, backed up, skipped and
   left for the user, then tell the user to restart Claude Code, so that a
   new session loads `CLAUDE.md`, the mods and the settings.

## Gotchas

- **Restart before testing** the setup, because a running session can still
  use the old `CLAUDE.md`, mods and settings.
- **Keep the clone in place** after setup, because every link points into
  it. To move it, move it and run this runbook again; step 2 asks about the
  old path.
- **macOS lacks `tac` and `/proc`,** so the status line's second line and
  process id do not show there.
