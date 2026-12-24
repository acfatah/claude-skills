#!/usr/bin/env bash
# Prints what the session-forks mod needs from outside the engine, as JSON:
#   {"pid": 12345}
# pid is the claude process that runs the session, or null when there is
# none, e.g. when run by hand.
#
# Written with Claude Opus 5.6 (Claude Code), 2026-12-24.
set -u

# Walk up the parent processes to the one named claude, as
# claude/statusline.sh does.
pid=$PPID
while [ "${pid:-1}" -gt 1 ] && [ "$(ps -o comm= -p "$pid")" != claude ]; do
  pid=$(ps -o ppid= -p "$pid" | tr -d ' ')
done
[ "${pid:-1}" -gt 1 ] || pid=null

printf '{"pid":%s}\n' "$pid"
