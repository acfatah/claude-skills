#!/usr/bin/env bash
# Prints what the session-forks mod needs from outside the engine, as JSON.
# Reads transcripts and process files; writes nothing.
#
#   sessions.sh pid                  {"pid": 12345}
#   sessions.sh family <dir>         {"sessions": [{"id", "parent", "kind",
#                                      "dir", "folder", "title", "pid"}]}
#   sessions.sh check <dir> <id>     {"exists": true, "pid": 12345}
#
# <dir> is the folder of the current transcript, as Claude Code names it
# under ~/.claude/projects. A null pid means no other process has that
# session open. `family` lists every copy made by /branch, /fork or
# --fork-session, and every session one was made from, in all projects. The
# transcript, sessions/<pid>.json and jobs/<id>/state.json formats are
# undocumented.
#
# Written with Claude Opus 5.6 (Claude Code), 2026-12-24.
set -u

config=${CLAUDE_CONFIG_DIR:-$HOME/.claude}

# Walk up the parent processes to the one Claude Code registered as a
# session. A background session's own process is not named claude, but the
# one that started it is, so the name is not enough. Empty when there is
# none, e.g. run by hand.
own_pid() {
  local pid=$PPID
  while [ "${pid:-1}" -gt 1 ] && [ ! -e "$config/sessions/$pid.json" ]; do
    pid=$(ps -o ppid= -p "$pid" | tr -d ' ')
  done
  [ "${pid:-1}" -gt 1 ] && echo "$pid"
}

# True while the process runs. Claude Code leaves stale files behind, so on
# Linux the start time must match procStart, which rules out a reused pid.
is_live() {
  if [ -d /proc/self ]; then
    [ -r "/proc/$1/stat" ] || return 1
    # Field 22 is starttime; split after the last ) since comm may contain
    # spaces.
    [ "$(sed 's/.*) //' "/proc/$1/stat" | awk '{print $20}')" = "$2" ]
  else
    ps -p "$1" >/dev/null 2>&1
  fi
}

# "<session id> <pid>" for each session another live process has open.
live_sessions() {
  local own id pid start
  own=$(own_pid)
  cat "$config"/sessions/*.json 2>/dev/null \
    | jq -r '"\(.sessionId) \(.pid) \(.procStart)"' 2>/dev/null \
    | while read -r id pid start; do
        [ "$pid" = "$own" ] && continue
        is_live "$pid" "$start" && echo "$id $pid"
      done
}

# Runs grep over the listed files. The names go after --, because project
# folders start with a dash.
grep_files() {
  local list=$1
  shift
  tr '\n' '\0' <"$list" | LC_ALL=C xargs -0 -r -P 4 -n 64 grep --line-buffered "$@" -- 2>/dev/null
}

family() {
  local current=$1 file id parent upto uuid from line cand cand_from cand_time via cleared
  # Not local: the trap runs after this function has returned.
  tmp=$(mktemp -d) || exit 1
  trap 'rm -rf "$tmp"' EXIT
  cd "$config/projects" 2>/dev/null || { echo '{"sessions":[]}'; return; }

  # Newest first, so the newest file wins where an id is in two folders.
  ls -t -- ./*/*.jsonl 2>/dev/null >"$tmp/all"

  # /fork queues this notice in the copy. A quote inside a message is
  # escaped, so neither marker matches text about it. The type matters: the
  # notice also becomes a message, which a /branch of the fork copies.
  local notice='^\{"type":"queue-operation".*"content":"<task-notification>\\n<fork-source>'
  grep_files "$tmp/all" -lF '"forkedFrom":{"sessionId":"' >"$tmp/branches"
  grep_files "$tmp/all" -lE "$notice" >"$tmp/forks"

  # "<id> <parent> <kind>" for each copy.
  : >"$tmp/copies"
  is_known() { grep -q -- "^$(basename "$1" .jsonl) " "$tmp/copies"; }

  # A background session's state file names the parent of a /fork copy, while
  # `claude agents` still lists it.
  while read -r id parent; do
    grep -q -F -- "/$id.jsonl" "$tmp/all" && echo "$id $parent fork"
  done < <(cat "$config"/jobs/*/state.json 2>/dev/null \
    | jq -r 'select(.sessionId and .forkParentSessionId)
        | "\(.sessionId) \(.forkParentSessionId)"' 2>/dev/null) >>"$tmp/copies"

  # "<file> <via> <parent> <cleared>" from the latest derived-from record of
  # each transcript. Its last copy entry is the parent: `background` for
  # /fork, else `fork` or `branch`.
  grep_files "$tmp/all" -HE '^\{"type":"derived-from"' \
    | awk '{ i = index($0, ".jsonl:"); f = substr($0, 1, i + 5); last[f] = substr($0, i + 7) }
        END { for (f in last) print f "\t" last[f] }' \
    | jq -Rr 'split("\t") as [$file, $record] | ($record | fromjson? | .sessions // []) as $from
        | ([$from[] | select(.via | IN("fork", "branch", "background"))] | last // empty)
        | "\($file) \(.via) \(.id) \(any($from[]; .via == "clear"))"' >"$tmp/derived"
  while read -r file via parent cleared; do
    is_known "$file" && continue
    if grep -qxF -- "$file" "$tmp/forks"; then
      [ "$via" = background ] && echo "$(basename "$file" .jsonl) $parent fork" >>"$tmp/copies"
      continue
    fi
    grep -qxF -- "$file" "$tmp/branches" && continue
    # A session started with /clear inherits the record, so a copy must hold
    # a message of its parent, or have no /clear when the parent is gone.
    cand=$(grep -m1 -F -- "/$parent.jsonl" "$tmp/all")
    if [ -n "$cand" ]; then
      jq -r 'select(has("parentUuid")) | .uuid // empty | "\"uuid\":\"\(.)\""' "$file" 2>/dev/null >"$tmp/own"
      [ -s "$tmp/own" ] && grep -qF -f "$tmp/own" -- "$cand" || continue
    elif [ "$cleared" = true ]; then
      continue
    fi
    echo "$(basename "$file" .jsonl) $parent branch" >>"$tmp/copies"
  done <"$tmp/derived"

  # Older /fork copies name no parent id. Their messages keep their uuid, so
  # the parent is the session that has the last copied one too. Do not use the
  # copied session_id values: after a /clear they name an older session.
  : >"$tmp/last"
  while IFS= read -r file; do
    is_known "$file" && continue
    line=$(grep -E -m1 -- "$notice" "$file")
    upto=$(grep -oE 'conversation up to [0-9TZ:.-]+' <<<"$line" | cut -d' ' -f4)
    [ -n "$upto" ] || continue
    read -r uuid from < <(jq -r --arg upto "$upto" \
      'select(.uuid and .timestamp <= $upto)
       | "\(.uuid) \(.forkedFrom.sessionId // "-")"' -- "$file" 2>/dev/null | tail -1)
    [ -n "${uuid:-}" ] && printf '%s\t%s\t%s\t%s\n' "$file" "$upto" "$uuid" "$from" >>"$tmp/last"
  done <"$tmp/forks"

  : >"$tmp/holders"
  if [ -s "$tmp/last" ]; then
    cut -f3 "$tmp/last" | sed 's/.*/"uuid":"&"/' | sort -u >"$tmp/uuids"
    # "<file>:"uuid":"<uuid>"" for each file that holds one of them.
    grep_files "$tmp/all" -HoF -f "$tmp/uuids" | sort -u >"$tmp/holders"
  fi

  while IFS=$'\t' read -r file _ uuid from; do
    parent=''
    while IFS= read -r cand; do
      cand=${cand%:\"uuid\":*}
      [ "$cand" = "$file" ] && continue
      read -r cand_time cand_from < <(grep -F -m1 -- "\"uuid\":\"$uuid\"" "$cand" \
        | jq -r '"\(.timestamp) \(.forkedFrom.sessionId // "-")"' 2>/dev/null)
      # /fork copies a line as it is, so a /branch copy of the parent, whose
      # lines carry another forkedFrom, is not the parent.
      [ "$cand_from" = "$from" ] || continue
      # Nor is another /fork copy that got the message by copying too: one
      # sent before that copy was made.
      upto=$(awk -F'\t' -v f="$cand" '$1 == f { print $2 }' "$tmp/last")
      [[ -n "$upto" && ! "$cand_time" > "$upto" ]] && continue
      parent=$(basename "$cand" .jsonl)
      break
    done < <(grep -F -- ":\"uuid\":\"$uuid\"" "$tmp/holders")
    [ -n "$parent" ] && echo "$(basename "$file" .jsonl) $parent fork"
  done <"$tmp/last" >>"$tmp/copies"

  # /branch stamps each copied message with the session it came from. A
  # /fork copy of a branch keeps those stamps, so it is not read as one.
  while IFS= read -r file; do
    grep -qxF -- "$file" "$tmp/forks" && continue
    is_known "$file" && continue
    parent=$(grep -oE -m1 '"forkedFrom":\{"sessionId":"[0-9a-f-]{36}"' -- "$file" | head -1 | cut -d'"' -f6)
    [ -n "$parent" ] && echo "$(basename "$file" .jsonl) $parent branch"
  done <"$tmp/branches" >>"$tmp/copies"

  # One file per session: in the current project's folder if it is there,
  # else the newest.
  awk '{ print $1; print $2 }' "$tmp/copies" | sort -u >"$tmp/ids"
  while IFS= read -r id; do
    if [ -e "./$current/$id.jsonl" ]; then
      echo "./$current/$id.jsonl"
    else
      grep -m1 -F -- "/$id.jsonl" "$tmp/all"
    fi
  done <"$tmp/ids" >"$tmp/files"

  # Title and working folder candidates of all of them, in one pass each.
  # A project folder's name is its path with each other character than a
  # letter or digit made a dash.
  grep_files "$tmp/files" -hE '^\{"type":"(custom-title|ai-title|last-prompt)"' >"$tmp/titles"
  grep_files "$tmp/files" -HoE '"(cwd|relocatedCwd)":"[^"]*"' | awk '!seen[$0]++' >"$tmp/cwds"
  live_sessions >"$tmp/live"

  jq -n -c --rawfile copies "$tmp/copies" --rawfile files "$tmp/files" \
    --rawfile cwds "$tmp/cwds" --rawfile live "$tmp/live" --rawfile titles "$tmp/titles" '
    def lines: split("\n") | map(select(. != ""));
    ($copies | lines | map(split(" ") | { key: .[0], value: { parent: .[1], kind: .[2] } })
      | from_entries) as $copy
    | ($live | lines | map(split(" ") | { key: .[0], value: (.[1] | tonumber) })
      | from_entries) as $pid
    | (reduce ($titles | lines[] | fromjson?) as $t ({};
        .[$t.sessionId // "-"][$t.type] = ($t.customTitle // $t.aiTitle // $t.lastPrompt // "")))
      as $title
    | (reduce ($cwds | lines[]) as $l ({};
        ($l | capture("^(?<file>.*?\\.jsonl):\"[A-Za-z]+\":(?<cwd>\".*\")$")) as $m
        | .[$m.file] += [$m.cwd | fromjson? // empty])) as $cwd
    | { sessions: [ $files | lines[] | . as $file | split("/") as $p
        | ($p[2] | rtrimstr(".jsonl")) as $id
        | ($cwd[$file] // []) as $folders
        | {
            id: $id,
            parent: $copy[$id].parent,
            kind: $copy[$id].kind,
            dir: $p[1],
            folder: (first($folders[] | select(gsub("[^A-Za-z0-9]"; "-") == $p[1])) // $folders[0]),
            title: ([$title[$id]["custom-title", "ai-title", "last-prompt"]
              | select(. != null and . != "")][0] // ""),
            pid: $pid[$id]
          } ] }'
}

case ${1:-} in
  pid) printf '{"pid":%s}\n' "$(own_pid | grep . || echo null)" ;;
  family) family "${2:-}" ;;
  check)
    exists=false
    [ -e "$config/projects/${2:-}/${3:-}.jsonl" ] && exists=true
    pid=$(live_sessions | awk -v id="${3:-}" '$1 == id { print $2; exit }')
    printf '{"exists":%s,"pid":%s}\n' "$exists" "${pid:-null}"
    ;;
  *) echo 'usage: sessions.sh pid | family <dir> | check <dir> <id>' >&2; exit 2 ;;
esac
