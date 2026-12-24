import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fitTitle, listForks } from "../scripts/session-forks.ts";

const made: string[] = [];
afterAll(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

type Line = Record<string, unknown>;

function config(files: Record<string, Line[]>): string {
  const root = mkdtempSync(join(tmpdir(), "lf-"));
  made.push(root);
  for (const [path, lines] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), lines.map((l) => JSON.stringify(l)).join("\n"));
  }
  return root;
}

const msg = (uuid: string, extra: Line = {}): Line => ({ parentUuid: null, cwd: "/w", uuid, ...extra });
const title = (aiTitle: string): Line => ({ type: "ai-title", aiTitle });
const derived = (...sessions: [string, string][]): Line => ({
  type: "derived-from",
  sessions: sessions.map(([via, id]) => ({ via, id })),
});
const row = (out: string, id: string) => out.split("\n").find((l) => l.includes(` ${id}`)) ?? "";

describe("finding parents", () => {
  test("/branch copies, from forkedFrom", async () => {
    const out = await listForks(config({
      "projects/-w/A.jsonl": [title("Parent"), msg("1")],
      "projects/-w/B.jsonl": [title("Child"), msg("2", { forkedFrom: { sessionId: "A" } })],
    }));
    expect(row(out, "A")).toStartWith("Parent");
    expect(row(out, "B")).toStartWith("└ Child");
  });

  test("--fork-session copies, from derived-from", async () => {
    const out = await listForks(config({
      "projects/-w/A.jsonl": [msg("1")],
      "projects/-w/B.jsonl": [derived(["fork", "A"]), msg("1"), msg("2")],
    }));
    expect(row(out, "B")).toStartWith("└ ");
  });

  test("a /fork of a branch belongs to the branch, not to its parent", async () => {
    const copied = msg("1", { forkedFrom: { sessionId: "A" } });
    const out = await listForks(config({
      "projects/-w/A.jsonl": [msg("1")],
      "projects/-w/B.jsonl": [derived(["fork", "A"]), copied],
      "projects/-w/C.jsonl": [derived(["fork", "A"]), copied],
      "jobs/C/state.json": [{ sessionId: "C", forkParentSessionId: "B" }],
    }));
    expect(row(out, "B")).toStartWith("└ ");
    expect(row(out, "C")).toStartWith("  └ ");
  });

  test("a /branch of a /fork belongs to the fork", async () => {
    const out = await listForks(config({
      "projects/-w/A.jsonl": [msg("1")],
      "projects/-w/B.jsonl": [derived(["background", "A"]), msg("1"), msg("2")],
      "projects/-w/C.jsonl": [msg("1", { forkedFrom: { sessionId: "B" } }), msg("2", { forkedFrom: { sessionId: "B" } })],
    }));
    expect(row(out, "B")).toStartWith("└ ");
    expect(row(out, "C")).toStartWith("  └ ");
  });

  test("two copies of one session are siblings, not parent and child", async () => {
    const out = await listForks(config({
      "projects/-w/A.jsonl": [msg("1"), msg("2")],
      "projects/-w/B.jsonl": [derived(["background", "A"]), msg("1")],
      "projects/-w/C.jsonl": [derived(["background", "A"]), msg("1"), msg("2")],
    }));
    expect(row(out, "B")).toMatch(/^[├└] /);
    expect(row(out, "C")).toMatch(/^[├└] /);
  });

  test("the folder is the one the project is named after, with the latest title", async () => {
    const out = await listForks(config({
      "projects/-work-app/A.jsonl": [msg("1", { cwd: "/elsewhere" }), msg("2", { cwd: "/work/app" }), title("Old"), title("New")],
      "projects/-w/B.jsonl": [msg("3", { forkedFrom: { sessionId: "A" } })],
    }));
    expect(out).toContain("/work/app\nNew ");
    expect(out).toContain("    in /w");
  });

  test("a session started with /clear in a fork is not a fork", async () => {
    const out = await listForks(config({
      "projects/-w/A.jsonl": [msg("1")],
      "projects/-w/B.jsonl": [derived(["fork", "A"]), msg("1")],
      "projects/-w/C.jsonl": [derived(["clear", "B"], ["fork", "A"]), msg("9")],
    }));
    expect(row(out, "B")).not.toBe("");
    expect(row(out, "C")).toBe("");
  });

  test("a message that quotes the marker is not a fork", async () => {
    const out = await listForks(config({
      "projects/-w/A.jsonl": [msg("1", { text: '"forkedFrom":{"sessionId":"Z"}' })],
      "projects/-w/B.jsonl": [msg("2", { result: { forkedFrom: { sessionId: "Z" } } })],
    }));
    expect(out).toBe("No forked sessions found.");
  });

  test("deleted transcripts: a parent keeps its row, a fork is named below", async () => {
    const out = await listForks(config({
      "projects/-w/B.jsonl": [msg("2", { forkedFrom: { sessionId: "GONE" } })],
      "jobs/C/state.json": [{ sessionId: "C", forkParentSessionId: "B" }],
    }));
    expect(row(out, "GONE")).toStartWith("(transcript deleted)");
    expect(out).toContain("1 fork without a saved transcript: C");
  });
});

describe("marks", () => {
  const start = process.platform === "linux"
    ? require("node:fs").readFileSync(`/proc/${process.pid}/stat`, "utf8").split(") ").pop().split(" ")[19]
    : "0";
  const files = (kind: string, pid: number, procStart = start) => ({
    "projects/-w/A.jsonl": [msg("1")],
    "projects/-w/B.jsonl": [msg("2", { forkedFrom: { sessionId: "A" } })],
    "sessions/1.json": [{ pid, procStart, sessionId: "B", kind }],
  });

  test("open, bg, here and closed", async () => {
    expect(row(await listForks(config(files("interactive", process.pid))), "B")).toEndWith("B  open");
    expect(row(await listForks(config(files("bg", process.pid))), "B")).toEndWith("B  bg");
    expect(row(await listForks(config(files("interactive", process.pid)), "B"), "B")).toEndWith("B  here");
    expect(row(await listForks(config(files("interactive", process.pid))), "A")).toEndWith("A");
  });

  test("a stale file is not open", async () => {
    expect(row(await listForks(config(files("interactive", 2 ** 30))), "B")).toEndWith("B");
    if (process.platform === "linux")
      expect(row(await listForks(config(files("interactive", process.pid, "1"))), "B")).toEndWith("B");
  });
});

describe("titles", () => {
  test("fit the column and keep what tells copies apart", () => {
    expect(fitTitle("short", 10)).toBe("short     ");
    expect(fitTitle("Parent title ⑂ my question", 14)).toBe("⑂ my question ");
    expect(fitTitle("A very long session title (Branch 2)", 20)).toBe("A very l… (Branch 2)");
    expect(fitTitle("line\nbreak ``` x", 20)).toBe("line break x        ");
  });
});
