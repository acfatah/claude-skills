import { describe, expect, test } from "bun:test";
import { buildTable, check, loadGlyphs } from "../scripts/check.ts";
import {
  DEFAULTS,
  LEGEND,
  applyOverlay,
  legend,
  edges,
  moduleOf,
  parseJson,
  parseModules,
  parseTsv,
  render,
  run,
  shortType,
  sql,
} from "../scripts/er.ts";

const table = buildTable(loadGlyphs());
const clean = (text: string, width = 80) =>
  check(text, { file: "t", tier: "ascii", width, markdown: false, table });

const row = (...f: string[]) => f.join("\t");

// The shape `mysql -N -B --raw` prints for the dump query.
const MYSQL = [
  row("users", "id", "bigint unsigned", "NO", "PRI", "", "", ""),
  row("users", "email", "varchar(255)", "NO", "UNI", "", "", ""),
  row("users", "created_at", "timestamp", "YES", "", "", "", ""),
  row("users", "updated_at", "timestamp", "YES", "", "", "", ""),
  row("users", "deleted_at", "timestamp", "YES", "", "", "", ""),
  row("board", "id", "bigint unsigned", "NO", "PRI", "", "", ""),
  row("board_status", "id", "bigint unsigned", "NO", "PRI", "", "", ""),
  row("board_status", "board_id", "bigint unsigned", "NO", "", "board", "id", "bs_board_fk"),
  row("task", "id", "bigint unsigned", "NO", "PRI", "", "", ""),
  row("task", "board_id", "bigint unsigned", "NO", "", "board", "id", "task_board_fk"),
  row("task", "board_id", "bigint unsigned", "NO", "", "board_status", "board_id", "task_status_fk"),
  row("task", "status_id", "bigint unsigned", "NO", "", "board_status", "id", "task_status_fk"),
  row("task", "parent_id", "bigint unsigned", "YES", "", "task", "id", "task_parent_fk"),
  row("task", "done", "tinyint(1)", "NO", "", "", "", ""),
  row("comment", "id", "bigint unsigned", "NO", "PRI", "", "", ""),
  row("comment", "commentable_type", "varchar(255)", "NO", "", "", "", ""),
  row("comment", "commentable_id", "bigint unsigned", "NO", "", "", "", ""),
].join("\n");

// The shape `psql -A -t -F '\t'` prints.
const POSTGRES = [
  row("users", "id", "bigint", "NO", "PRI", "", "", ""),
  row("users", "name", "character varying(255)", "NO", "", "", "", ""),
  row("users", "seen_at", "timestamp(0) without time zone", "YES", "", "", "", ""),
  row("posts", "id", "bigint", "NO", "PRI", "", "", ""),
  row("posts", "user_id", "bigint", "NO", "", "users", "id", "posts_user_id_foreign"),
  row("posts", "public", "boolean", "NO", "", "", "", ""),
].join("\n");

describe("sql", () => {
  test("mysql reads the current database, or the one named", () => {
    expect(sql("mysql")).toContain("WHERE c.TABLE_SCHEMA = DATABASE()");
    expect(sql("mysql", "shop")).toContain("WHERE c.TABLE_SCHEMA = 'shop'");
  });
  test("postgres reads public, or the schema named", () => {
    expect(sql("postgres")).toContain("n.nspname = 'public'");
    expect(sql("postgres", "billing")).toContain("n.nspname = 'billing'");
  });
  test("a schema name that is not a plain identifier is refused", () => {
    expect(() => sql("mysql", "x'; drop table users; --")).toThrow("plain identifier");
    expect(() => sql("sqlite")).toThrow("mysql or postgres");
  });
});

describe("parse", () => {
  test("one column per name, with every foreign key it carries", () => {
    const s = parseTsv(MYSQL);
    expect([...s.keys()]).toEqual(["users", "board", "board_status", "task", "comment"]);
    const boardId = s.get("task")!.find((c) => c.name === "board_id")!;
    expect(boardId.refs.map((r) => `${r.table}.${r.column}`)).toEqual(["board.id", "board_status.board_id"]);
  });
  test("NULL from a client prints as empty", () => {
    const s = parseTsv(row("a", "id", "int", "NO", "PRI", "NULL", "NULL", "NULL"));
    expect(s.get("a")![0].refs).toEqual([]);
  });
  test("a short row is an error", () => {
    expect(() => parseTsv("a\tb")).toThrow("tab-separated");
  });
  test("JSON input and an overlay that drops and replaces tables", () => {
    const s = parseJson('{"tables": {"a": [{"name": "id", "key": "PRI"}], "b": [{"name": "id"}]}}');
    const o = applyOverlay(s, '{"drop": ["b"], "tables": {"c": [{"name": "a_id", "refs": [{"table": "a"}]}]}}');
    expect([...o.keys()]).toEqual(["a", "c"]);
    expect(o.get("c")![0].refs[0]).toEqual({ table: "a", column: "id", constraint: "" });
  });
});

describe("render", () => {
  const out = render(parseTsv(MYSQL), { ...DEFAULTS, width: 80 });
  test("marks keys, nullables, self links, composites and guessed morphs", () => {
    expect(out).toContain("| PK id ");
    expect(out).toContain("| UK email ");
    expect(out).toContain("-> board_status.board_id (composite)");
    expect(out).toContain("FK status_id        -> board_status (composite)");
    expect(out).toContain("FK parent_id        -> self?");
    expect(out).toContain("   commentable_id   -> (morph commentable_type)");
    expect(out).toContain("bool");
  });
  test("timestamps and soft deletes fold into one line", () => {
    const bare = render(parseTsv(MYSQL), { ...DEFAULTS, legend: false });
    expect(bare).toContain("+ timestamps, soft deletes");
    expect(bare).not.toContain("created_at");
    expect(render(parseTsv(MYSQL), { ...DEFAULTS, collapse: false })).toContain("created_at");
  });
  test("postgres types are shortened", () => {
    expect(shortType("character varying(255)")).toBe("varchar");
    expect(shortType("character varying(64)")).toBe("varchar(64)");
    expect(shortType("timestamp(0) without time zone")).toBe("timestamp");
    expect(shortType("bigint unsigned")).toBe("bigint");
    const pg = render(parseTsv(POSTGRES), { ...DEFAULTS, legend: false });
    expect(pg).toMatch(/ name +varchar /);
    expect(pg).toMatch(/ public +bool /);
  });
  test("output passes the checker at every width, boxes included", () => {
    for (const width of [40, 80, 120]) {
      const text = render(parseTsv(MYSQL), { ...DEFAULTS, width });
      expect(clean(text, width)).toEqual([]);
    }
  });
  test("defaults to 120 columns", () => {
    expect(DEFAULTS.width).toBe(120);
  });

  test("a wide width puts boxes side by side", () => {
    const narrow = render(parseTsv(MYSQL), { ...DEFAULTS, width: 40, legend: false });
    const wide = render(parseTsv(MYSQL), { ...DEFAULTS, width: 120, legend: false });
    expect(wide.split("\n").length).toBeLessThan(narrow.split("\n").length);
  });
  test("a line too long for its box wraps under the values", () => {
    const text = render(parseTsv(MYSQL), { ...DEFAULTS, width: 40, legend: false });
    expect(clean(text, 40)).toEqual([]);
    expect(text).toContain("(composite)");
  });
});

describe("legend", () => {
  test("every entry is kept, packed to the width", () => {
    for (const width of [40, 80, 120]) {
      const lines = legend(width);
      expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(width);
      for (const [k] of LEGEND) expect(lines.join("\n")).toContain(k);
    }
    expect(legend(40).length).toBeGreaterThan(legend(120).length);
  });
});

describe("modules and edges", () => {
  const modules = parseModules('{"Boards": ["board*", "task"], "People": ["users"]}');
  test("first matching pattern wins; the rest are Other", () => {
    expect(moduleOf("board_status", modules)).toBe("Boards");
    expect(moduleOf("comment", modules)).toBe("Other");
    expect(moduleOf("comment", [])).toBe("Tables");
  });
  test("sections follow the modules file", () => {
    const out = render(parseTsv(MYSQL), { ...DEFAULTS, modules, legend: false });
    expect(out.match(/^=== .*$/gm)!.map((l) => l.replace(/ =+$/, ""))).toEqual([
      "=== 1. Boards (3 tables)",
      "=== 2. People (1 table)",
      "=== 3. Other (1 table)",
    ]);
  });
  test("edges lists every foreign key, or only those between modules", () => {
    expect(edges(parseTsv(MYSQL), [])).toContain("task.parent_id -> task.id?");
    const between = edges(parseTsv(POSTGRES), parseModules('{"A": ["posts"]}'));
    expect(between).toBe("posts.user_id -> users.id  [A -> Other]\n");
  });
});

describe("run", () => {
  const files: Record<string, string> = { "s.tsv": MYSQL, "m.json": '{"B": ["board*"]}' };
  const read = (p: string) => {
    if (!(p in files)) throw new Error(`cannot read ${p}`);
    return files[p];
  };
  test("render, edges and sql", () => {
    expect(run(["render", "--width", "120", "--modules", "m.json", "s.tsv"], read).code).toBe(0);
    expect(run(["edges", "s.tsv"], read).stdout).toContain("task.board_id -> board.id");
    expect(run(["sql", "postgres"], read).stdout).toContain("pg_constraint");
  });
  test("usage errors exit 2", () => {
    expect(run([], read).code).toBe(2);
    expect(run(["draw", "s.tsv"], read).code).toBe(2);
    expect(run(["render"], read).code).toBe(2);
    expect(run(["render", "--width", "5", "s.tsv"], read).code).toBe(2);
    expect(run(["render", "--bogus", "s.tsv"], read).code).toBe(2);
    expect(run(["render", "missing.tsv"], read).code).toBe(2);
    expect(run(["sql", "mysql", "--schema", "a b"], read).code).toBe(2);
  });
  test("an empty schema exits 1", () => {
    expect(run(["render", "e.tsv"], () => "").code).toBe(1);
  });
});
