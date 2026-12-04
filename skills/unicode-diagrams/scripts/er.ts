#!/usr/bin/env bun
// unicode-diagrams er: draw database tables as ASCII entity boxes from a
// schema dump. Run with Bun directly; no build step and no dependencies.
//
//   bun er.ts sql mysql|postgres [--schema NAME]   print the dump query
//   bun er.ts render [options] <schema.tsv|.json>   draw the table boxes
//   bun er.ts edges [--modules m.json] <schema>     list foreign keys
//
// The script never connects to a database: the dump query runs through the
// `mysql` or `psql` client, which owns the credentials.
import { readFileSync } from "node:fs";
import { extname } from "node:path";

export interface Ref {
  table: string;
  column: string;
  constraint: string;
}

export interface Column {
  name: string;
  type: string;
  nullable: boolean;
  key: "PRI" | "UNI" | "";
  refs: Ref[];
}

export type Schema = Map<string, Column[]>;

// ------------------------------------------------------------------ queries

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*$/;

/** One TSV row per column and foreign key: the shape `parseTsv` reads. */
export function sql(engine: string, schema?: string): string {
  if (schema !== undefined && !IDENT.test(schema)) throw new Error(`--schema must be a plain identifier, not ${schema}`);
  if (engine === "mysql") {
    const where = schema ? `'${schema}'` : "DATABASE()";
    return `-- Run: mysql -N -B --raw <database> < query.sql > schema.tsv
SELECT c.TABLE_NAME, c.COLUMN_NAME, c.COLUMN_TYPE, c.IS_NULLABLE,
  CASE c.COLUMN_KEY WHEN 'PRI' THEN 'PRI' WHEN 'UNI' THEN 'UNI' ELSE '' END,
  COALESCE(k.REFERENCED_TABLE_NAME, ''), COALESCE(k.REFERENCED_COLUMN_NAME, ''),
  COALESCE(k.CONSTRAINT_NAME, '')
FROM information_schema.COLUMNS c
JOIN information_schema.TABLES t
  ON t.TABLE_SCHEMA = c.TABLE_SCHEMA AND t.TABLE_NAME = c.TABLE_NAME AND t.TABLE_TYPE = 'BASE TABLE'
LEFT JOIN information_schema.KEY_COLUMN_USAGE k
  ON k.TABLE_SCHEMA = c.TABLE_SCHEMA AND k.TABLE_NAME = c.TABLE_NAME
  AND k.COLUMN_NAME = c.COLUMN_NAME AND k.REFERENCED_TABLE_NAME IS NOT NULL
WHERE c.TABLE_SCHEMA = ${where}
ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION, k.CONSTRAINT_NAME;
`;
  }
  if (engine === "postgres") {
    return `-- Run: psql -X -A -t -F $'\\t' -v ON_ERROR_STOP=1 -f query.sql <database> > schema.tsv
SELECT cl.relname, a.attname, format_type(a.atttypid, a.atttypmod),
  CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_constraint p
      WHERE p.conrelid = cl.oid AND p.contype = 'p' AND a.attnum = ANY (p.conkey)) THEN 'PRI'
    WHEN EXISTS (SELECT 1 FROM pg_index i
      WHERE i.indrelid = cl.oid AND i.indisunique AND NOT i.indisprimary
      AND i.indexprs IS NULL AND i.indpred IS NULL AND i.indkey::int2[] = ARRAY[a.attnum]) THEN 'UNI'
    ELSE ''
  END,
  COALESCE(rt.relname, ''), COALESCE(ra.attname, ''), COALESCE(f.conname, '')
FROM pg_class cl
JOIN pg_namespace n ON n.oid = cl.relnamespace
JOIN pg_attribute a ON a.attrelid = cl.oid AND a.attnum > 0 AND NOT a.attisdropped
LEFT JOIN LATERAL (
  SELECT con.conname, con.confrelid, con.confkey[array_position(con.conkey, a.attnum)] AS refnum
  FROM pg_constraint con
  WHERE con.conrelid = cl.oid AND con.contype = 'f' AND a.attnum = ANY (con.conkey)
) f ON true
LEFT JOIN pg_class rt ON rt.oid = f.confrelid
LEFT JOIN pg_attribute ra ON ra.attrelid = f.confrelid AND ra.attnum = f.refnum
WHERE n.nspname = '${schema ?? "public"}' AND cl.relkind IN ('r', 'p') AND NOT cl.relispartition
ORDER BY cl.relname, a.attnum, f.conname;
`;
  }
  throw new Error(`engine must be mysql or postgres, not ${engine}`);
}

// ------------------------------------------------------------------ parsing

/** The dump: table, column, type, nullable, key, ref table, ref column, constraint. */
export function parseTsv(text: string): Schema {
  const schema: Schema = new Map();
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    if (raw.trim() === "") continue;
    const f = raw.split("\t").map((v) => (v === "NULL" ? "" : v));
    if (f.length < 5) throw new Error(`expected 8 tab-separated fields, got ${f.length}: ${raw}`);
    const [table, name, type, nullable, key, refTable = "", refColumn = "", constraint = ""] = f;
    const cols = schema.get(table) ?? [];
    schema.set(table, cols);
    let col = cols.find((c) => c.name === name);
    if (!col) {
      col = { name, type, nullable: nullable === "YES", key: key === "PRI" || key === "UNI" ? key : "", refs: [] };
      cols.push(col);
    }
    if (refTable) col.refs.push({ table: refTable, column: refColumn || "id", constraint });
  }
  return schema;
}

interface JsonColumn {
  name: string;
  type?: string;
  nullable?: boolean;
  key?: string;
  refs?: Partial<Ref>[];
}

interface JsonSchema {
  tables?: Record<string, JsonColumn[]>;
  drop?: string[];
}

const fromJson = (cols: JsonColumn[]): Column[] =>
  cols.map((c) => ({
    name: c.name,
    type: c.type ?? "",
    nullable: c.nullable ?? false,
    key: c.key === "PRI" || c.key === "UNI" ? c.key : "",
    refs: (c.refs ?? []).map((r) => ({ table: r.table ?? "", column: r.column ?? "id", constraint: r.constraint ?? "" })),
  }));

/** A schema as JSON: `{"tables": {"users": [{"name": "id", "type": "bigint", "key": "PRI"}]}}`. */
export function parseJson(text: string): Schema {
  const data = JSON.parse(text) as JsonSchema;
  return new Map(Object.entries(data.tables ?? {}).map(([t, cols]) => [t, fromJson(cols)]));
}

/**
 * Patch a dump that lags behind the code, such as a database a migration or
 * two behind: `drop` removes tables, and each table in `tables` is added or
 * replaced whole.
 */
export function applyOverlay(schema: Schema, text: string): Schema {
  const data = JSON.parse(text) as JsonSchema;
  const out = new Map(schema);
  for (const t of data.drop ?? []) out.delete(t);
  for (const [t, cols] of Object.entries(data.tables ?? {})) out.set(t, fromJson(cols));
  return out;
}

export function load(path: string, text: string): Schema {
  return extname(path).toLowerCase() === ".json" ? parseJson(text) : parseTsv(text);
}

// ------------------------------------------------------------------ modules

export type Modules = [string, string[]][];

/** `{"Core": ["users", "user_*"]}`: patterns with `*`, in file order. */
export function parseModules(text: string): Modules {
  return Object.entries(JSON.parse(text) as Record<string, string[]>);
}

const glob = (p: string) => new RegExp(`^${p.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);

/** Each table's module; the first pattern that matches wins, else "Other". */
export function moduleOf(table: string, modules: Modules): string {
  for (const [name, patterns] of modules) if (patterns.some((p) => glob(p).test(table))) return name;
  return modules.length ? "Other" : "Tables";
}

export function group(schema: Schema, modules: Modules): [string, string[]][] {
  const out = new Map<string, string[]>();
  for (const [name] of modules) out.set(name, []);
  for (const t of [...schema.keys()].sort()) {
    const m = moduleOf(t, modules);
    out.set(m, [...(out.get(m) ?? []), t]);
  }
  return [...out].filter(([, ts]) => ts.length > 0);
}

// ------------------------------------------------------------------ drawing

export interface RenderOptions {
  width: number;
  types: boolean;
  collapse: boolean;
  legend: boolean;
  modules: Modules;
}

export const DEFAULTS: RenderOptions = { width: 120, types: true, collapse: true, legend: true, modules: [] };

const TYPES: [RegExp, string][] = [
  [/ unsigned/g, ""],
  [/^tinyint\(1\)$/, "bool"],
  [/^boolean$/, "bool"],
  [/^varchar\(255\)$/, "varchar"],
  [/^character varying\(255\)$/, "varchar"],
  [/^character varying/, "varchar"],
  [/^character\(/, "char("],
  [/^timestamp\(0\) without time zone$/, "timestamp"],
  [/^timestamp without time zone$/, "timestamp"],
  [/^timestamp(\(\d\))? with time zone$/, "timestamptz"],
  [/^integer$/, "int"],
  [/^double precision$/, "double"],
  [/^enum\(.*\)$/, "enum"],
  [/^(big|small|tiny|medium)?int\(\d+\)$/, "$1int"],
];

export function shortType(type: string): string {
  let t = type;
  for (const [re, to] of TYPES) t = t.replace(re, to);
  return t;
}

const STAMPS = ["created_at", "updated_at", "deleted_at"];

/** The lines inside a table's box, before padding. */
export function boxLines(table: string, cols: Column[], opts: RenderOptions, nameWidth: number): string[] {
  const names = new Set(cols.map((c) => c.name));
  // A guessed polymorphic link: `x_type` beside `x_id`, with no FK on `x_id`.
  const morph = (c: Column) => c.name.endsWith("_id") && names.has(`${c.name.slice(0, -3)}_type`) && c.refs.length === 0;
  const lines: string[] = [];
  for (const c of cols) {
    if (opts.collapse && STAMPS.includes(c.name)) continue;
    const fk = c.refs.length > 0;
    const mark = c.key === "PRI" && fk ? "PF" : c.key === "PRI" ? "PK" : fk ? "FK" : c.key === "UNI" ? "UK" : "  ";
    const target = (r: Ref) => `-> ${r.table === table ? "self" : r.table}${r.column === "id" ? "" : `.${r.column}`}`;
    const composite = (r: Ref) => cols.filter((o) => o.refs.some((x) => x.constraint && x.constraint === r.constraint)).length > 1;
    const right = fk
      ? target(c.refs[0]) + (composite(c.refs[0]) ? " (composite)" : "")
      : morph(c)
        ? `-> (morph ${c.name.slice(0, -3)}_type)`
        : opts.types
          ? shortType(c.type)
          : "";
    const q = c.nullable ? "?" : "";
    lines.push(`${mark} ${c.name.padEnd(nameWidth)} ${right}${right ? q : ""}`.trimEnd() + (right ? "" : q));
    for (const r of c.refs.slice(1)) {
      lines.push(`${" ".repeat(3 + nameWidth + 1)}${target(r)}${composite(r) ? " (composite)" : ""}`);
    }
  }
  if (opts.collapse) {
    const extra: string[] = [];
    if (names.has("created_at") && names.has("updated_at")) extra.push("timestamps");
    else for (const s of ["created_at", "updated_at"]) if (names.has(s)) extra.push(s);
    if (names.has("deleted_at")) extra.push("soft deletes");
    if (extra.length) lines.push(`   + ${extra.join(", ")}`);
  }
  return lines;
}

/** Break a line wider than `inner` at its last space, indenting the rest. */
function fit(line: string, inner: number, indent: number): string[] {
  const out: string[] = [];
  let rest = line;
  while (rest.length > inner) {
    let cut = rest.lastIndexOf(" ", inner);
    if (cut <= indent) cut = inner;
    out.push(rest.slice(0, cut).trimEnd());
    rest = " ".repeat(indent) + rest.slice(cut).trimStart();
  }
  out.push(rest);
  return out;
}

export function box(title: string, lines: string[], inner: number, indent = 6): string[] {
  const edge = `+${"-".repeat(inner + 2)}+`;
  const body = lines.flatMap((l) => fit(l, inner, indent)).map((l) => `| ${l.padEnd(inner)} |`);
  return [edge, ...fit(title, inner, 2).map((l) => `| ${l.padEnd(inner)} |`), `+${"=".repeat(inner + 2)}+`, ...body, edge];
}

export const LEGEND: [string, string][] = [
  ["PK", "primary key"],
  ["FK", "foreign key"],
  ["PF", "primary and foreign key"],
  ["UK", "unique column"],
  ["?", "nullable"],
  ["-> t", "FK to t.id, or to t.col"],
  ["-> self", "FK to the same table"],
  ["(composite)", "part of a multi-column FK"],
  ["-> (morph x_type)", "guessed link, no FK"],
  ["+ timestamps", "created_at, updated_at"],
  ["+ soft deletes", "deleted_at"],
];

/** The legend, packed column by column into as many columns as fit `width`. */
export function legend(width: number): string[] {
  for (let k = LEGEND.length; k >= 1; k--) {
    const rows = Math.ceil(LEGEND.length / k);
    const cols = Array.from({ length: k }, (_, i) => LEGEND.slice(i * rows, (i + 1) * rows)).filter((c) => c.length);
    const cells = cols.map((c) => {
      const keyWidth = Math.max(...c.map(([key]) => key.length));
      const lines = c.map(([key, v]) => `${key.padEnd(keyWidth)}  ${v}`);
      return { lines, width: Math.max(...lines.map((l) => l.length)) };
    });
    const total = 2 + cells.reduce((n, c) => n + c.width, 0) + 3 * (cells.length - 1);
    if (total > width && k > 1) continue;
    // Too narrow even for one column: each value goes under its key.
    if (total > width) return ["Legend", ...LEGEND.flatMap(([key, v]) => [`  ${key}`, `      ${v}`])];
    const out = ["Legend"];
    for (let r = 0; r < rows; r++) {
      out.push(`  ${cells.map((c) => (c.lines[r] ?? "").padEnd(c.width)).join("   ")}`.trimEnd());
    }
    return out;
  }
  return ["Legend"];
}

export function render(schema: Schema, opts: RenderOptions = DEFAULTS): string {
  const GAP = 2;
  const nameWidth = Math.min(30, Math.max(4, ...[...schema.values()].flat().map((c) => c.name.length)));
  const content = new Map([...schema].map(([t, cols]) => [t, boxLines(t, cols, opts, nameWidth)]));
  const lengths = [...content].flatMap(([t, ls]) => [t.length, ...ls.map((l) => l.length)]).sort((a, b) => a - b);
  const natural = lengths[lengths.length - 1];
  // The most boxes per row that still fit 95% of lines; the rest wrap.
  const p95 = lengths[Math.floor((lengths.length - 1) * 0.95)];
  let perRow = 1;
  for (let k = 2; ; k++) {
    if (Math.floor((opts.width + GAP) / k) - GAP - 4 < p95) break;
    perRow = k;
  }
  const inner = Math.max(10, Math.min(natural, Math.floor((opts.width + GAP) / perRow) - GAP - 4));
  const boxWidth = inner + 4;

  const out: string[] = [];
  if (opts.legend) out.push(...legend(opts.width), "");
  const groups = group(schema, opts.modules);
  groups.forEach(([name, tables], i) => {
    if (opts.modules.length || groups.length > 1) {
      const head = `=== ${i + 1}. ${name} (${tables.length} ${tables.length === 1 ? "table" : "tables"}) `;
      out.push(head + "=".repeat(Math.max(3, Math.min(opts.width, perRow * (boxWidth + GAP) - GAP) - head.length)), "");
    }
    for (let j = 0; j < tables.length; j += perRow) {
      // Wrapped text continues under the values, when that leaves room.
      const indent = 3 + nameWidth + 1 <= inner - 12 ? 3 + nameWidth + 1 : 6;
      const boxes = tables.slice(j, j + perRow).map((t) => box(t, content.get(t)!, inner, indent));
      const height = Math.max(...boxes.map((b) => b.length));
      for (let y = 0; y < height; y++) {
        out.push(boxes.map((b) => b[y] ?? " ".repeat(boxWidth)).join(" ".repeat(GAP)).trimEnd());
      }
      out.push("");
    }
  });
  return `${out.join("\n").trimEnd()}\n`;
}

/** Foreign keys, one per line; with modules, only those that cross one. */
export function edges(schema: Schema, modules: Modules): string {
  const out: string[] = [];
  for (const t of [...schema.keys()].sort()) {
    for (const c of schema.get(t)!) {
      for (const r of c.refs) {
        const from = moduleOf(t, modules);
        const to = moduleOf(r.table, modules);
        if (modules.length && from === to) continue;
        const where = modules.length ? `  [${from} -> ${to}]` : "";
        out.push(`${t}.${c.name} -> ${r.table}.${r.column}${c.nullable ? "?" : ""}${where}`);
      }
    }
  }
  return out.length ? `${out.join("\n")}\n` : "";
}

// ---------------------------------------------------------------------- run

const USAGE = `usage: bun er.ts sql mysql|postgres [--schema NAME]
       bun er.ts render [--width N, default 120] [--modules m.json] [--overlay o.json] [--no-types] [--no-collapse] [--no-legend] <schema.tsv|schema.json|->
       bun er.ts edges [--modules m.json] [--overlay o.json] <schema.tsv|schema.json|->`;

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

const usage = (message: string): RunResult => ({ code: 2, stdout: "", stderr: `${message}\n${USAGE}\n` });

export function run(argv: string[], readFile = (p: string) => readFileSync(p === "-" ? 0 : p, "utf8")): RunResult {
  const [command, ...args] = argv;
  if (command === undefined || command === "-h" || command === "--help") {
    return command ? { code: 0, stdout: `${USAGE}\n`, stderr: "" } : usage("no command");
  }
  const opts: RenderOptions = { ...DEFAULTS };
  let schemaName: string | undefined;
  let overlay: string | undefined;
  const positional: string[] = [];
  try {
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      const value = () => {
        const v = args[++i];
        if (v === undefined) throw new Error(`${a} needs a value`);
        return v;
      };
      if (a === "--width") {
        const v = Number(value());
        if (!Number.isInteger(v) || v < 20) return usage("--width must be a whole number of 20 or more");
        opts.width = v;
      } else if (a === "--schema") schemaName = value();
      else if (a === "--modules") opts.modules = parseModules(readFile(value()));
      else if (a === "--overlay") overlay = value();
      else if (a === "--no-types") opts.types = false;
      else if (a === "--no-collapse") opts.collapse = false;
      else if (a === "--no-legend") opts.legend = false;
      else if (a.startsWith("-") && a !== "-") return usage(`unknown argument: ${a}`);
      else positional.push(a);
    }
    if (command === "sql") {
      if (positional.length !== 1) return usage("give one engine: mysql or postgres");
      return { code: 0, stdout: sql(positional[0], schemaName), stderr: "" };
    }
    if (command !== "render" && command !== "edges") return usage(`unknown command: ${command}`);
    if (positional.length !== 1) return usage("give one schema file, or - for stdin");
    let schema = load(positional[0], readFile(positional[0]));
    if (overlay) schema = applyOverlay(schema, readFile(overlay));
    if (schema.size === 0) return { code: 1, stdout: "", stderr: "the schema has no tables\n" };
    return { code: 0, stdout: command === "render" ? render(schema, opts) : edges(schema, opts.modules), stderr: "" };
  } catch (e) {
    return usage((e as Error).message);
  }
}

if (import.meta.main) {
  const r = run(process.argv.slice(2));
  process.stdout.write(r.stdout);
  process.stderr.write(r.stderr);
  process.exit(r.code);
}
