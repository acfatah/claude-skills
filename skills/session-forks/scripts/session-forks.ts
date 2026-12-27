#!/usr/bin/env bun
// session-forks: print every forked session as a tree under its parent, and
// mark the ones that are open. Reads ~/.claude; writes nothing.
// The files it reads are not a documented format, so a Claude Code update
// can change them.
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { Glob } from "bun";

const TITLE_WIDTH = 36; // + 2 + a 36-character id + 2 + a 4-letter mark = 80
const COPY = new Set(["fork", "branch", "background"]);

interface Session {
  id: string;
  title: string;
  folder: string;
  mtime: number;
  text: string;
  derived: { via: string; id: string }[];
  branchOf?: string;
}

function files(root: string, pattern: string): string[] {
  return existsSync(root) ? [...new Glob(pattern).scanSync({ cwd: root, absolute: true })] : [];
}

function parse(line: string): any {
  try {
    return JSON.parse(line);
  } catch {
    return undefined; // a line still being written
  }
}

async function readSession(path: string): Promise<Session> {
  const s: Session = {
    id: basename(path, ".jsonl"),
    title: "",
    folder: "",
    mtime: statSync(path).mtimeMs,
    text: await Bun.file(path).text(),
    derived: [],
  };
  const project = basename(join(path, ".."));
  const titles: Record<string, string> = {};
  for (const line of s.text.split("\n")) {
    const type = line.match(/^\{"type":"(derived-from|custom-title|ai-title|last-prompt)"/)?.[1];
    if (type) {
      const r = parse(line);
      if (type === "derived-from") s.derived = r?.sessions ?? s.derived;
      else titles[type] = r?.customTitle ?? r?.aiTitle ?? r?.lastPrompt ?? "";
    } else if (!s.branchOf && line.includes('"forkedFrom":{')) {
      s.branchOf = parse(line)?.forkedFrom?.sessionId;
    }
  }
  // Prefer the folder the project directory is named after: /resume needs it.
  const cwds = [...new Set([...s.text.matchAll(/"cwd":("[^"]*")/g)].map((m) => parse(m[1]!) as string))].filter(Boolean);
  s.folder = cwds.find((c) => c.replace(/[^A-Za-z0-9]/g, "-") === project) ?? cwds[0] ?? project;
  s.title = titles["custom-title"] || titles["ai-title"] || titles["last-prompt"] || "(untitled)";
  return s;
}

// A session started with /clear inherits its predecessor's derived-from
// entries, so a copy must also hold a message of its parent.
function sharesMessage(a: Session, b: Session): boolean {
  for (const line of a.text.split("\n")) {
    if (!line.includes('"parentUuid"')) continue;
    const uuid = parse(line)?.uuid;
    if (uuid && b.text.includes(`"uuid":"${uuid}"`)) return true;
  }
  return false;
}

function parentOf(s: Session, jobs: Map<string, string>, all: Map<string, Session>): string | undefined {
  const job = jobs.get(s.id);
  if (job) return job;
  const from = s.derived.findLast((d) => COPY.has(d.via))?.id;
  if (from && from !== s.id) {
    const parent = all.get(from);
    if (parent ? sharesMessage(s, parent) : !s.derived.some((d) => d.via === "clear")) return from;
  }
  return s.branchOf;
}

// Claude Code leaves session files behind, and pids get reused, so on Linux
// the process start time must match too.
function isLive(pid: number, procStart: string): boolean {
  try {
    if (process.platform === "linux")
      return readFileSync(`/proc/${pid}/stat`, "utf8").split(") ").pop()!.split(" ")[19] === String(procStart);
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function fitTitle(raw: string, width: number): string {
  let t = raw.replace(/[\p{Cc}\p{Cf}`]+/gu, " ").replace(/\s+/g, " ").trim();
  // A /fork copy is titled "<parent title> ⑂ <prompt>"; the prompt is new.
  if (t.includes(" ⑂ ")) t = t.slice(t.lastIndexOf(" ⑂ ") + 1);
  if (Bun.stringWidth(t) > width) {
    const suffix = t.match(/ \(Branch(?: \d+)?\)$/)?.[0] ?? "";
    let head = [...t.slice(0, t.length - suffix.length)];
    while (head.length && Bun.stringWidth(head.join("")) + 1 + suffix.length > width) head.pop();
    t = `${head.join("").trimEnd()}…${suffix}`;
  }
  return t + " ".repeat(Math.max(0, width - Bun.stringWidth(t)));
}

export async function listForks(config: string, current?: string): Promise<string> {
  const all = new Map<string, Session>();
  for (const s of await Promise.all(files(join(config, "projects"), "*/*.jsonl").map(readSession)))
    if ((all.get(s.id)?.mtime ?? -1) < s.mtime) all.set(s.id, s);

  const jobs = new Map<string, string>();
  for (const f of files(join(config, "jobs"), "*/state.json")) {
    const j = parse(readFileSync(f, "utf8"));
    if (j?.sessionId && j.forkParentSessionId) jobs.set(j.sessionId, j.forkParentSessionId);
  }

  const marks = new Map<string, string>();
  for (const f of files(join(config, "sessions"), "*.json")) {
    const p = parse(readFileSync(f, "utf8"));
    if (!p || !isLive(p.pid, p.procStart)) continue;
    if (p.kind === "interactive") marks.set(p.sessionId, "open");
    else if (!marks.has(p.sessionId)) marks.set(p.sessionId, "bg");
  }
  if (current) marks.set(current, "here");

  const parents = new Map<string, string>();
  const children = new Map<string, string[]>();
  for (const s of all.values()) {
    const p = parentOf(s, jobs, all);
    if (!p || p === s.id) continue;
    parents.set(s.id, p);
    children.set(p, [...(children.get(p) ?? []), s.id]);
  }

  const short = (p: string) => (p === homedir() || p.startsWith(`${homedir()}/`) ? `~${p.slice(homedir().length)}` : p);
  const byNewest = (a: string, b: string) => (all.get(b)?.mtime ?? 0) - (all.get(a)?.mtime ?? 0);
  const seen = new Set<string>();
  let open = 0;

  // Prints one session and its forks; returns the newest change among them.
  function draw(id: string, lead: string, indent: string, folder: string, out: string[]): number {
    seen.add(id);
    const s = all.get(id);
    const mark = marks.get(id) ?? "";
    if (mark && parents.has(id)) open++;
    const title = fitTitle(s?.title ?? "(transcript deleted)", Math.max(8, TITLE_WIDTH - lead.length));
    out.push(`${lead}${title}  ${id}  ${mark}`.trimEnd());
    const kids = (children.get(id) ?? []).filter((k) => !seen.has(k)).sort(byNewest);
    if (s && folder && s.folder !== folder) out.push(`${indent}${kids.length ? "│" : " "} in ${short(s.folder)}`);
    let newest = s?.mtime ?? 0;
    kids.forEach((k, i) => {
      const last = i === kids.length - 1;
      newest = Math.max(newest, draw(k, `${indent}${last ? "└" : "├"} `, `${indent}${last ? " " : "│"} `, s?.folder ?? folder, out));
    });
    return newest;
  }

  const families = [...children.keys()]
    .filter((id) => !parents.has(id))
    .map((id) => {
      const folder = all.get(id)?.folder ?? all.get(children.get(id)![0]!)!.folder;
      const out = [short(folder)];
      return { newest: draw(id, "", "", folder, out), out };
    })
    .sort((a, b) => b.newest - a.newest);

  const lost = [...jobs.keys()].filter((id) => !all.has(id));
  const blocks = families.map((f) => f.out.join("\n"));
  if (blocks.length) blocks.unshift(`${parents.size} forks, ${open} open`);
  else blocks.push("No forked sessions found.");
  if (lost.length) blocks.push(`${lost.length} fork${lost.length > 1 ? "s" : ""} without a saved transcript: ${lost.map((i) => i.slice(0, 8)).join(", ")}`);
  return blocks.join("\n\n");
}

if (import.meta.main)
  console.log(await listForks(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), process.env.CLAUDE_CODE_SESSION_ID));
