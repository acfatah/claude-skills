#!/usr/bin/env bun
// unicode-diagrams check: flag unsafe glyphs, wide lines and broken box edges.
// Run with Bun directly; no build step and no dependencies.
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";

export type Severity = "error" | "warn";
export type Tier = "ascii" | "tier1" | "tier2";
export type Connects = "up" | "down" | "both";

export const TIERS: Tier[] = ["ascii", "tier1", "tier2"];

export interface Finding {
  file: string;
  line: number;
  code: string;
  severity: Severity;
  message: string;
}

export interface Glyph {
  glyph: string;
  cp: string;
  name: string;
  connects?: Connects;
  tier1?: string; // replacement in Tier 1, for a Tier 2 glyph
  ascii?: string; // replacement in ASCII
}

export interface DenyEntry {
  glyph: string;
  cp: string;
  name: string;
  use: Partial<Record<Tier, string>>;
}

export interface GlyphData {
  tiers: {
    ascii: { range: { from: string; to: string }; connects: Record<string, Connects> };
    tier1: { glyphs: Glyph[] };
    tier2: { glyphs: Glyph[] };
  };
  deny: DenyEntry[];
}

export interface Known {
  tier: Tier;
  glyph?: Glyph;
  connects?: Connects;
}

export interface Table {
  known: Map<string, Known>;
  deny: Map<string, DenyEntry>;
}

export const GLYPHS_PATH = join(import.meta.dir, "..", "references", "glyphs.json");

// Vertical lines whose neighbors above and below are checked.
export const VERTICALS = new Set(["│", "┃", "║", "┆", "┇", "┊", "┋", "╎"]);

// ---------------------------------------------------------------- glyphs

export function loadGlyphs(path = GLYPHS_PATH): GlyphData {
  return JSON.parse(readFileSync(path, "utf8")) as GlyphData;
}

const codePoint = (cp: string): number => parseInt(cp.replace(/^U\+/, ""), 16);

/** Map every allowed character to its tier, and every denied one to its entry. */
export function buildTable(data: GlyphData): Table {
  const known = new Map<string, Known>();
  const { from, to } = data.tiers.ascii.range;
  for (let c = codePoint(from); c <= codePoint(to); c++) {
    const ch = String.fromCodePoint(c);
    known.set(ch, { tier: "ascii", connects: data.tiers.ascii.connects[ch] });
  }
  for (const tier of ["tier1", "tier2"] as const) {
    for (const g of data.tiers[tier].glyphs) known.set(g.glyph, { tier, glyph: g, connects: g.connects });
  }
  const deny = new Map(data.deny.map((d) => [d.glyph, d]));
  return { known, deny };
}

const rank = (t: Tier): number => TIERS.indexOf(t);

export function cpOf(ch: string): string {
  return `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
}

/** The best replacement allowed at `tier`, or undefined. */
export function suggest(table: Table, ch: string, tier: Tier): string | undefined {
  const d = table.deny.get(ch);
  if (d) {
    for (const t of [...TIERS].reverse()) {
      if (rank(t) <= rank(tier) && d.use[t] !== undefined) return d.use[t];
    }
    return undefined;
  }
  const g = table.known.get(ch)?.glyph;
  if (!g) return undefined;
  if (tier === "tier1" && g.tier1) return g.tier1;
  return g.ascii;
}

function useText(s: string | undefined): string {
  if (s === undefined) return "";
  if (s === "") return "; remove it";
  if (s === "spaces") return "; use spaces";
  return `; use ${s}`;
}

/** Why `ch` is not allowed at `tier`, or null when it is. */
export function glyphProblem(table: Table, ch: string, tier: Tier): string | null {
  const k = table.known.get(ch);
  if (k && rank(k.tier) <= rank(tier)) return null;
  const hint = useText(suggest(table, ch, tier));
  const d = table.deny.get(ch);
  if (d) return `${d.cp} ${d.name} is not allowed${hint}`;
  if (k) return `${cpOf(ch)} ${k.glyph?.name ?? ch} is ${k.tier}, above --tier ${tier}${hint}`;
  return `${cpOf(ch)} ${JSON.stringify(ch)} is not in any tier`;
}

// ---------------------------------------------------------------- blocks

export interface Block {
  start: number; // 1-based line number of the first line
  lines: string[];
  lang?: string; // a fence's info string, first word; "" when it has none
}

// Fences that hold a diagram. Others, such as `bash` or `json`, are code.
export const DIAGRAM_LANGS = new Set(["", "text", "diagram"]);

/** Fenced code blocks of a markdown file, with their line numbers. */
export function extractBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let fence: string | null = null;
  let current: Block | null = null;
  text.split("\n").forEach((line, i) => {
    // A backtick fence's info string has no backticks.
    const m = /^\s*(`{3,}(?!.*`)|~{3,})/.exec(line);
    if (fence && current) {
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length && line.trim() === m[1]) {
        blocks.push(current);
        fence = null;
        current = null;
      } else {
        current.lines.push(line);
      }
    } else if (m) {
      fence = m[1];
      const info = line.trim().slice(m[1].length).trim();
      current = { start: i + 2, lines: [], lang: info.split(/\s+/)[0] ?? "" };
    }
  });
  if (current) blocks.push(current);
  return blocks;
}

/** The whole input as one diagram, without a trailing empty line. */
export function wholeBlock(text: string): Block {
  const lines = text.split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return { start: 1, lines };
}

/** A line as display cells: a wide character takes two, a zero-width one none. */
export function cells(line: string): string[] {
  const out: string[] = [];
  for (const ch of line) {
    const w = ch === "\t" ? 1 : Bun.stringWidth(ch);
    if (w === 0) continue;
    out.push(ch);
    for (let i = 1; i < w; i++) out.push("");
  }
  return out;
}

// ---------------------------------------------------------------- checks

const err = (file: string, line: number, code: string, message: string): Finding => ({
  file, line, code, severity: "error", message,
});
const warn = (file: string, line: number, code: string, message: string): Finding => ({
  file, line, code, severity: "warn", message,
});

export function checkGlyphs(file: string, block: Block, tier: Tier, table: Table): Finding[] {
  const out: Finding[] = [];
  block.lines.forEach((line, i) => {
    const seen = new Set<string>();
    for (const ch of line) {
      if (seen.has(ch)) continue;
      seen.add(ch);
      const problem = glyphProblem(table, ch, tier);
      if (problem) out.push(err(file, block.start + i, "glyph", problem));
    }
  });
  return out;
}

export function checkWidth(file: string, block: Block, width: number): Finding[] {
  const out: Finding[] = [];
  block.lines.forEach((line, i) => {
    const w = cells(line).length;
    if (w > width) out.push(err(file, block.start + i, "width", `line is ${w} columns, over --width ${width}`));
  });
  return out;
}

const reaches = (k: Known | undefined, dir: "up" | "down"): boolean =>
  k?.connects === "both" || k?.connects === dir;

export function checkAlign(file: string, block: Block, table: Table): Finding[] {
  const out: Finding[] = [];
  const rows = block.lines.map(cells);
  rows.forEach((row, r) => {
    row.forEach((ch, c) => {
      if (!VERTICALS.has(ch)) return;
      const above = table.known.get(rows[r - 1]?.[c] ?? " ");
      const below = table.known.get(rows[r + 1]?.[c] ?? " ");
      if (reaches(above, "down") || reaches(below, "up")) return;
      out.push(
        warn(file, block.start + r, "align", `${ch} at column ${c + 1} connects to nothing above or below`),
      );
    });
  });
  return out;
}

// Box shapes. `+` is every corner and junction in ASCII.
const set = (s: string) => new Set([...s]);
const TOP_LEFT = set("+┌╭┏╔╒╓┍┎");
const TOP_RIGHT = set("+┐╮┓╗╕╖┑┒┬┯┰┳╤╥╦");
const BOTTOM_LEFT = set("+└╰┗╚╘╙┕┖");
const BOTTOM_RIGHT = set("+┘╯┛╝╛╜┙┚");
// Cells that carry a horizontal edge.
const EDGE = set("-=+─━═┄┅┈┉╌┬┴┼┯┷┿┳┻╋╤╧╪╦╩╬┰┸╥╨╂╫");
// Cells that carry a vertical wall, junctions included.
const WALL = set("|+│┃║┆┇┊┋╎├┤┼┠┨┝┥┣┫╟╢╞╡╠╣╂╫╪┿╋");
// A plain vertical line, with no corner or junction.
const VLINE = set("|│┃║┆┇┊┋╎");
// Arrowheads that end a vertical line: a fork of arrows, not a box.
const DOWN_ARROW = set("v▼^▲");

/**
 * Every box must be a rectangle: from a top-left corner, the left wall runs
 * down to a bottom-left corner, the bottom edge sets the right column, and
 * the top corner and every wall cell between must sit in that column. A top
 * edge may carry a label, as in `+- Memo ---+`.
 */
export function checkBoxes(file: string, block: Block): Finding[] {
  const out: Finding[] = [];
  const rows = block.lines.map(cells);
  const at = (r: number, c: number) => rows[r]?.[c] ?? " ";
  const seen = new Set<string>();
  // A box whose top edge closes and whose walls both stop in a plain line,
  // with no arrowhead under them: its bottom edge is missing, as when a
  // preview cut at a fixed line drops the end of a diagram.
  const checkUnclosed = (r: number, c: number, bottom: number) => {
    if (bottom <= r || !VLINE.has(at(bottom, c)) || DOWN_ARROW.has(at(bottom + 1, c))) return;
    let right = c + 1;
    while (EDGE.has(at(r, right + 1))) right++;
    if (TOP_RIGHT.has(at(r, right + 1))) right++;
    if (right <= c + 1 || !TOP_RIGHT.has(at(r, right))) return;
    for (let y = r + 1; y <= bottom; y++) if (!WALL.has(at(y, right))) return;
    if (!VLINE.has(at(bottom, right)) || DOWN_ARROW.has(at(bottom + 1, right))) return;
    // A box holds something between its walls; a fork of bare lines does not.
    let filled = false;
    for (let y = r + 1; y <= bottom && !filled; y++) {
      for (let x = c + 1; x < right && !filled; x++) filled = at(y, x) !== " " && at(y, x) !== "";
    }
    if (!filled) return;
    const key = `${bottom}:${right}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(
      err(
        file,
        block.start + bottom,
        "box",
        `box from line ${block.start + r}, column ${c + 1} has no bottom edge: its walls stop after line ${block.start + bottom}`,
      ),
    );
  };
  rows.forEach((row, r) => {
    row.forEach((ch, c) => {
      if (!TOP_LEFT.has(ch) || !EDGE.has(at(r, c + 1)) || !(WALL.has(at(r + 1, c)) || BOTTOM_LEFT.has(at(r + 1, c)))) return;
      // Walk down the left wall to its last cell.
      let bottom = r;
      while (WALL.has(at(bottom + 1, c)) || BOTTOM_LEFT.has(at(bottom + 1, c))) {
        bottom++;
        if (!WALL.has(at(bottom, c))) break;
      }
      if (!BOTTOM_LEFT.has(at(bottom, c)) || !EDGE.has(at(bottom, c + 1))) {
        checkUnclosed(r, c, bottom);
        return;
      }
      // The bottom edge's last corner is the right column.
      let end = c + 1;
      while (EDGE.has(at(bottom, end + 1))) end++;
      if (BOTTOM_RIGHT.has(at(bottom, end + 1))) end++;
      let right = -1;
      for (let x = end; x > c; x--) {
        if (BOTTOM_RIGHT.has(at(bottom, x))) {
          right = x;
          break;
        }
      }
      if (right < 0) return;
      // Only a box with some right side: a corner or wall within a column
      // of the right edge. Lines that join two boxes have none.
      const sideNear = (row: number, want: Set<string>) => [right - 1, right, right + 1].some((x) => want.has(at(row, x)));
      let evidence = sideNear(r, TOP_RIGHT);
      for (let y = r + 1; y < bottom && !evidence; y++) evidence = sideNear(y, WALL);
      if (!evidence) return;
      const near = (row: number, want: Set<string>) =>
        [right - 1, right + 1].filter((x) => x > c && want.has(at(row, x))).map((x) => x + 1);
      const report = (row: number, what: string, want: Set<string>) => {
        const key = `${row}:${right}`;
        if (seen.has(key)) return;
        seen.add(key);
        const found = near(row, want);
        const hint = found.length ? `; found one at column ${found[0]}` : "";
        out.push(
          err(
            file,
            block.start + row,
            "box",
            `box from line ${block.start + r}, column ${c + 1}: its bottom edge ends at column ${right + 1}, but this line has no ${what} there${hint}`,
          ),
        );
      };
      if (!TOP_RIGHT.has(at(r, right))) {
        report(r, "top-right corner", TOP_RIGHT);
        return;
      }
      for (let y = r + 1; y < bottom; y++) {
        if (!WALL.has(at(y, right))) {
          report(y, "right wall", WALL);
          return;
        }
      }
    });
  });
  return out;
}

export interface CheckOptions {
  file: string;
  tier: Tier;
  width: number;
  markdown: boolean;
  table?: Table;
}

export function check(text: string, opts: CheckOptions): Finding[] {
  const table = opts.table ?? buildTable(loadGlyphs());
  const normalized = text.replace(/\r\n/g, "\n");
  const blocks = opts.markdown
    ? extractBlocks(normalized).filter((b) => DIAGRAM_LANGS.has(b.lang ?? ""))
    : [wholeBlock(normalized)];
  const findings = blocks.flatMap((b) => [
    ...checkGlyphs(opts.file, b, opts.tier, table),
    ...checkWidth(opts.file, b, opts.width),
    ...checkAlign(opts.file, b, table),
    ...checkBoxes(opts.file, b),
  ]);
  return findings.sort(
    (a, b) => (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1) || a.line - b.line,
  );
}

export function format(f: Finding): string {
  return `${f.file}:${f.line}  [${f.code}]  ${f.message}`;
}

// -------------------------------------------------------------------- run

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const USAGE = "usage: bun check.ts [--tier ascii|tier1|tier2] [--width N] <file | ->";

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

const usage = (message: string): RunResult => ({ code: 2, stdout: "", stderr: `${message}\n${USAGE}\n` });

export function run(argv: string[], readStdin: () => string = () => readFileSync(0, "utf8")): RunResult {
  let tier: Tier = "tier2";
  let width = 80;
  let path: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") return { code: 0, stdout: `${USAGE}\n`, stderr: "" };
    if (a === "--tier") {
      const v = argv[++i];
      if (!TIERS.includes(v as Tier)) return usage(`--tier must be ascii, tier1 or tier2, not ${v ?? "nothing"}`);
      tier = v as Tier;
    } else if (a === "--width") {
      const v = Number(argv[++i]);
      if (!Number.isInteger(v) || v < 1) return usage("--width must be a positive whole number");
      width = v;
    } else if (a.startsWith("-") && a !== "-") {
      return usage(`unknown argument: ${a}`);
    } else if (path !== undefined) {
      return usage("give one file, or - for stdin");
    } else {
      path = a;
    }
  }
  if (path === undefined) return usage("no input: give a file, or - for stdin");

  let text: string;
  try {
    text = path === "-" ? readStdin() : readFileSync(path, "utf8");
  } catch (e) {
    return usage(`cannot read ${path}: ${(e as Error).message}`);
  }
  const markdown = path !== "-" && [".md", ".markdown"].includes(extname(path).toLowerCase());
  const findings = check(text, { file: path === "-" ? "stdin" : path, tier, width, markdown });
  const errors = findings.filter((f) => f.severity === "error").length;
  const lines = findings.map(format);
  lines.push(`${plural(errors, "error")}, ${plural(findings.length - errors, "warning")}`);
  return { code: errors > 0 ? 1 : 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
}

if (import.meta.main) {
  const r = run(process.argv.slice(2));
  process.stdout.write(r.stdout);
  process.stderr.write(r.stderr);
  process.exit(r.code);
}
