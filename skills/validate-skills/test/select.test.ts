import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { batch, instructionBytes, run } from "../scripts/select.ts";

const made: string[] = [];
afterAll(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

function write(root: string, path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

function git(root: string, ...args: string[]): void {
  const p = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: root });
  if (p.exitCode !== 0) throw new Error(p.stderr.toString());
}

function repo({ commit = true } = {}): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "vs-")));
  made.push(root);
  for (const n of ["alpha", "beta", "gamma"]) write(root, `skills/${n}/SKILL.md`, `# ${n} v1.0.0\n`);
  write(root, "skills/not-a-skill/notes.md", "x");
  if (commit) {
    git(root, "init", "-q", "-b", "main");
    git(root, "add", ".");
    git(root, "commit", "-qm", "init");
  }
  return root;
}

const picked = (out: string) => [...out.matchAll(/skills\/([a-z-]+)/g)].map((m) => m[1]).sort();

describe("selection", () => {
  test("no argument picks every folder with a SKILL.md", () => {
    const r = run([], repo());
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("mode: all");
    expect(picked(r.stdout)).toEqual(["alpha", "beta", "gamma"]);
  });

  test("names accept paths and drop duplicates", () => {
    const r = run(["skills/beta/", "beta", "alpha"], repo());
    expect(picked(r.stdout)).toEqual(["alpha", "beta"]);
  });

  test("an unknown name fails and lists the known ones", () => {
    const r = run(["alpha", "alhpa"], repo());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("no such skill: alhpa");
    expect(r.stderr).toContain("skills: alpha, beta, gamma");
  });

  test("usage errors", () => {
    const root = repo();
    expect(run(["--nope"], root).code).toBe(2);
    expect(run(["--changed", "alpha"], root).code).toBe(2);
  });

  test("a folder without skills/ fails", () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), "vs-")));
    made.push(root);
    expect(run(["--root", root], root).stderr).toContain("not a skills repo");
  });
});

describe("--changed", () => {
  test("a clean repo picks nothing", () => {
    const r = run(["--changed"], repo());
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("skills: 0 of 3, 0 KB, batches: 0");
  });

  test("finds committed, unstaged and untracked changes", () => {
    const root = repo();
    git(root, "checkout", "-qb", "topic");
    write(root, "skills/alpha/SKILL.md", "# alpha v1.0.1\n");
    git(root, "commit", "-qam", "alpha");
    write(root, "skills/beta/SKILL.md", "# beta v1.0.1\n");
    write(root, "skills/delta/SKILL.md", "# delta v1.0.0\n");
    const r = run(["--changed"], root);
    expect(r.stdout).toContain("mode: changed since main");
    expect(picked(r.stdout)).toEqual(["alpha", "beta", "delta"]);
  });

  test("commits made on main after the fork do not count", () => {
    const root = repo();
    git(root, "checkout", "-qb", "topic");
    git(root, "checkout", "-q", "main");
    write(root, "skills/gamma/SKILL.md", "# gamma v1.0.1\n");
    git(root, "commit", "-qam", "gamma");
    git(root, "checkout", "-q", "topic");
    expect(picked(run(["--changed"], root).stdout)).toEqual([]);
  });

  test("a deleted skill is left out", () => {
    const root = repo();
    rmSync(join(root, "skills/beta"), { recursive: true });
    expect(picked(run(["--changed"], root).stdout)).toEqual([]);
  });

  test("moving a file marks both skills", () => {
    const root = repo();
    write(root, "skills/alpha/references/long.md", "same text\n".repeat(20));
    git(root, "add", ".");
    git(root, "commit", "-qm", "ref");
    mkdirSync(join(root, "skills/beta/references"));
    git(root, "mv", "skills/alpha/references/long.md", "skills/beta/references/long.md");
    expect(picked(run(["--changed"], root).stdout)).toEqual(["alpha", "beta"]);
  });

  test("outside git it fails", () => {
    const root = repo({ commit: false });
    expect(run(["--root", root, "--changed"], root).code).toBe(2);
  });
});

describe("batches", () => {
  test("README.md is not counted, references are", () => {
    const root = repo();
    write(root, "skills/alpha/SKILL.md", "12345");
    write(root, "skills/alpha/README.md", "not counted");
    write(root, "skills/alpha/references/a.md", "123");
    expect(instructionBytes(join(root, "skills/alpha"))).toBe(8);
  });

  test("fills batches up to the limit; a larger skill gets its own", () => {
    const picks = [["a", 30], ["b", 150], ["c", 60], ["d", 50]].map(([name, bytes]) => ({ name: name as string, bytes: bytes as number }));
    expect(batch(picks, 100).map((b) => b.map((p) => p.name))).toEqual([["b"], ["c", "a"], ["d"]]);
  });
});
