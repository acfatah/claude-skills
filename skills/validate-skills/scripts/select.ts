#!/usr/bin/env bun
// validate-skills: pick the skills to validate and split them into audit batches.
// Run with Bun directly; no build step and no dependencies.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

// Most instruction text one audit subagent reads, in bytes. A larger skill
// gets a batch of its own.
export const BATCH_BYTES = 100_000;

export interface Pick {
  name: string;
  bytes: number;
}

const USAGE = "usage: bun select.ts [--root <path>] [--changed | <skill>...]";

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Skill folders that hold a SKILL.md, sorted. */
export function allSkills(root: string): string[] {
  const dir = join(root, "skills");
  return readdirSync(dir)
    .filter((n) => !n.startsWith(".") && existsSync(join(dir, n, "SKILL.md")))
    .sort();
}

/** Bytes of markdown Claude can load from a skill: all of it but README.md. */
export function instructionBytes(dir: string, top = true): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && !entry.name.startsWith(".")) total += instructionBytes(path, false);
    } else if (entry.isFile() && entry.name.endsWith(".md") && !(top && entry.name === "README.md")) {
      total += statSync(path).size;
    }
  }
  return total;
}

/** First-fit decreasing, so batches stay few and even. */
export function batch(picks: Pick[], limit = BATCH_BYTES): Pick[][] {
  const batches: { bytes: number; picks: Pick[] }[] = [];
  for (const pick of [...picks].sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name))) {
    const fit = batches.find((b) => b.bytes + pick.bytes <= limit);
    if (fit) {
      fit.bytes += pick.bytes;
      fit.picks.push(pick);
    } else {
      batches.push({ bytes: pick.bytes, picks: [pick] });
    }
  }
  return batches.map((b) => b.picks);
}

function git(cwd: string, ...args: string[]): string | null {
  try {
    const p = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
    return p.exitCode === 0 ? p.stdout.toString() : null;
  } catch {
    return null;
  }
}

/** Skills with a file that differs from the default branch, committed or not. */
export function changedSkills(root: string): { base: string; names: string[] } | string {
  const refs = ["origin/HEAD", "main", "master"];
  const base = refs.find((r) => git(root, "rev-parse", "--verify", "--quiet", `${r}^{commit}`) !== null);
  if (!base) return `--changed needs a git repo with one of: ${refs.join(", ")}`;
  const fork = git(root, "merge-base", base, "HEAD")?.trim();
  if (!fork) return `no common commit between ${base} and HEAD`;
  // --relative keeps paths right when the root is a folder inside the repo;
  // --no-renames lists a moved file under its old skill as well as its new one.
  const tracked = git(root, "diff", "--name-only", "--no-renames", "--relative", "-z", fork, "--", "skills");
  const untracked = git(root, "ls-files", "--others", "--exclude-standard", "-z", "--", "skills");
  if (tracked === null || untracked === null) return "git could not list the changed files";
  const touched = new Set((tracked + untracked).split("\0").map((p) => p.split("/")[1]));
  return { base, names: allSkills(root).filter((n) => touched.has(n)) };
}

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1000))} KB`;

export function run(argv: string[], cwd = process.cwd()): RunResult {
  const fail = (message: string): RunResult => ({ code: 2, stdout: "", stderr: `${message}\n` });
  const names: string[] = [];
  let root: string | undefined;
  let changed = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--changed") changed = true;
    else if (a === "--root" && argv[i + 1]) root = resolve(cwd, argv[++i]);
    else if (a === "-h" || a === "--help") return { code: 0, stdout: `${USAGE}\n`, stderr: "" };
    else if (a.startsWith("-")) return fail(`unknown argument: ${a}\n${USAGE}`);
    else names.push(a.replace(/^(?:\.\/)?skills\//, "").replace(/\/+$/, ""));
  }
  if (changed && names.length) return fail(`pass --changed or skill names, not both\n${USAGE}`);

  root ??= git(cwd, "rev-parse", "--show-toplevel")?.trim() || cwd;
  if (!isDir(join(root, "skills"))) return fail(`not a skills repo: no skills/ folder in ${root}`);

  const known = allSkills(root);
  let selected = known;
  let mode = "all";
  if (names.length) {
    const unknown = names.filter((n) => !known.includes(n));
    if (unknown.length) return fail(`no such skill: ${unknown.join(", ")}\nskills: ${known.join(", ")}`);
    selected = known.filter((n) => names.includes(n));
    mode = "named";
  } else if (changed) {
    const result = changedSkills(root);
    if (typeof result === "string") return fail(result);
    selected = result.names;
    mode = `changed since ${result.base}`;
  }

  const picks = selected.map((name) => ({ name, bytes: instructionBytes(join(root!, "skills", name)) }));
  const batches = batch(picks);
  const total = picks.reduce((sum, p) => sum + p.bytes, 0);
  const lines = [
    `root: ${root}`,
    `mode: ${mode}`,
    `skills: ${picks.length} of ${known.length}, ${picks.length ? kb(total) : "0 KB"}, batches: ${batches.length}`,
    ...batches.map((b, i) => `batch ${i + 1}: ${b.map((p) => `skills/${p.name}`).join(" ")}`),
  ];
  return { code: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
}

if (import.meta.main) {
  const r = run(process.argv.slice(2));
  process.stdout.write(r.stdout);
  process.stderr.write(r.stderr);
  process.exit(r.code);
}
