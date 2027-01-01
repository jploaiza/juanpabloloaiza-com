// Genera el esquema de D1 (SQLite) y los metadatos para la capa de datos a partir
// del esquema real de Postgres (migration/cloudflare/pg-schema.json).
import { readFileSync, writeFileSync } from "node:fs";

const src = JSON.parse(readFileSync("migration/cloudflare/pg-schema.json", "utf8"));

const NOW = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))";
const UUID =
  "(lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6))))";

const kind = (t) =>
  t === "bool" ? "bool"
  : t === "jsonb" || t.startsWith("_") ? "json"
  : t === "timestamptz" ? "ts"
  : t === "int4" || t === "int8" ? "int"
  : t === "numeric" ? "num"
  : "text";
const sqlType = { bool: "INTEGER", int: "INTEGER", num: "REAL", json: "TEXT", ts: "TEXT", text: "TEXT" };

// Traduce un default de Postgres: [SQL para SQLite, valor que aplica la capa de datos]
function def(raw, k) {
  if (raw == null || raw.startsWith("nextval")) return [null, undefined];
  if (raw === "gen_random_uuid()") return [UUID, { gen: "uuid" }];
  if (raw === "now()") return [NOW, { gen: "now" }];
  if (raw === "CURRENT_DATE") return ["(date('now'))", { gen: "date" }];
  if (raw.includes("gen_random_bytes")) return ["(lower(hex(randomblob(16))))", { gen: "token" }];
  if (raw.startsWith("upper(")) return ["(upper(substr(hex(randomblob(4)),1,8)))", { gen: "code" }];
  if (raw === "true" || raw === "false") return [raw === "true" ? "1" : "0", { val: raw === "true" }];
  if (/^-?\d+(\.\d+)?$/.test(raw)) return [raw, { val: Number(raw) }];
  if (raw.startsWith("ARRAY[")) {
    const items = [...raw.matchAll(/'([^']*)'::text/g)].map((m) => m[1]);
    return [`'${JSON.stringify(items)}'`, { val: items }];
  }
  const m = raw.match(/^'(.*)'::[a-z_\[\]]+$/s);
  if (m) {
    const s = m[1].replaceAll("''", "'");
    if (raw.endsWith("::text[]")) return ["'[]'", { val: [] }];
    return [`'${m[1]}'`, { val: k === "json" ? JSON.parse(s) : s }];
  }
  throw new Error(`Default no soportado: ${raw}`);
}

const tables = {};
for (const [t, col, udt, nullable, dflt] of src.cols) {
  const k = kind(udt);
  const [sql, app] = def(dflt, k);
  (tables[t] ??= { columns: {}, pk: [], uniques: [], fks: [], checks: [] }).columns[col] = {
    k, sql, app, notNull: nullable === "NO", auto: dflt?.startsWith("nextval") ?? false,
  };
}

const AUTH_USERS = /REFERENCES auth\.users\(id\)/;
for (const [t, c] of src.cons) {
  const T = tables[t];
  if (!T) continue;
  let m;
  if ((m = c.match(/^PRIMARY KEY \((.+)\)$/))) T.pk = m[1].split(", ");
  else if ((m = c.match(/^UNIQUE \((.+)\)$/))) T.uniques.push(m[1].split(", "));
  else if ((m = c.match(/^FOREIGN KEY \((\w+)\) REFERENCES ([\w.]+)\((\w+)\)(.*)$/))) {
    T.fks.push({ col: m[1], table: AUTH_USERS.test(c) ? "users" : m[2], ref: m[3], tail: m[4] });
  } else if (c.startsWith("CHECK")) {
    T.checks.push(
      c.replace(/::[a-z_]+(\[\])?/g, "").replace(/= ANY \(ARRAY\[([^\]]*)\]\)/g, "IN ($1)")
    );
  }
}

// Orden de creación y de carga: primero las tablas referenciadas
const order = [];
const seen = new Set(["users"]);
const visit = (t) => {
  if (seen.has(t)) return;
  seen.add(t);
  for (const f of tables[t].fks) visit(f.table);
  order.push(t);
};
Object.keys(tables).forEach(visit);

let out = `-- Generado por scripts/cloudflare/gen-schema.mjs
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  user_metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE TABLE auth_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  user_metadata TEXT NOT NULL DEFAULT '{}',
  create_user INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
`;
for (const t of order) {
  const T = tables[t];
  const lines = Object.entries(T.columns).map(([name, c]) => {
    if (c.auto) return `  "${name}" INTEGER PRIMARY KEY AUTOINCREMENT`;
    return `  "${name}" ${sqlType[c.k]}${c.notNull ? " NOT NULL" : ""}${c.sql ? ` DEFAULT ${c.sql}` : ""}`;
  });
  const autoPk = T.pk.length === 1 && T.columns[T.pk[0]].auto;
  if (T.pk.length && !autoPk) lines.push(`  PRIMARY KEY (${T.pk.join(", ")})`);
  for (const u of T.uniques) lines.push(`  UNIQUE (${u.join(", ")})`);
  for (const f of T.fks) lines.push(`  FOREIGN KEY (${f.col}) REFERENCES ${f.table}(${f.ref})${f.tail}`);
  for (const c of T.checks) lines.push(`  ${c}`);
  out += `CREATE TABLE "${t}" (\n${lines.join(",\n")}\n);\n`;
}

// Índices únicos parciales o creados fuera de una constraint
for (const def of src.idx) {
  const m = def.match(/^CREATE UNIQUE INDEX (\w+) ON public\.(\w+) USING btree \(([^)]+)\)( WHERE .+)?$/);
  if (!m) continue;
  const [, name, t, cols, where] = m;
  const T = tables[t];
  const list = cols.split(", ");
  if (!where && (String(T.pk) === String(list) || T.uniques.some((u) => String(u) === String(list)))) continue;
  const w = where
    ? where.replace(/::[a-z_]+/g, "").replace(/= true\b/g, "= 1")
    : "";
  out += `CREATE UNIQUE INDEX ${name} ON "${t}" (${cols})${w};\n`;
  if (!where) T.uniques.push(list);
}

// Índices para las claves foráneas (evitan recorrer tablas completas)
for (const t of order) for (const f of tables[t].fks) out += `CREATE INDEX idx_${t}_${f.col} ON "${t}" (${f.col});\n`;
out += `CREATE INDEX idx_blog_status ON blog_posts (status, published_at);
CREATE INDEX idx_snapshots_date ON trends_snapshots (captured_at);
`;

// Triggers equivalentes a los de Postgres (van aparte: se crean después de cargar datos)
const triggers = `CREATE TRIGGER trg_lesson_progress_monotonic AFTER UPDATE ON lesson_progress
WHEN (OLD.is_completed = 1 AND NEW.is_completed = 0) OR (OLD.completed_at IS NOT NULL AND NEW.completed_at IS NULL)
BEGIN
  UPDATE lesson_progress SET is_completed = max(NEW.is_completed, OLD.is_completed),
    completed_at = coalesce(NEW.completed_at, OLD.completed_at) WHERE id = NEW.id;
END;
CREATE TRIGGER trg_trim_reminder_run_logs AFTER INSERT ON reminder_run_logs
BEGIN
  DELETE FROM reminder_run_logs WHERE id IN (
    SELECT id FROM reminder_run_logs ORDER BY run_at DESC LIMIT -1 OFFSET 500);
END;
`;

const meta = {};
for (const t of order) {
  const T = tables[t];
  meta[t] = {
    cols: Object.fromEntries(
      Object.entries(T.columns).map(([n, c]) => [n, c.app === undefined ? { k: c.k } : { k: c.k, d: c.app }])
    ),
    pk: T.pk,
    fks: T.fks.filter((f) => f.table !== "users").map(({ col, table, ref }) => ({ col, table, ref })),
  };
}

writeFileSync("migration/cloudflare/schema.sql", out);
writeFileSync("migration/cloudflare/triggers.sql", triggers);
writeFileSync(
  "src/lib/db/schema.gen.ts",
  `// Generado por scripts/cloudflare/gen-schema.mjs. No editar a mano.
import type { TableMeta } from "./types";

export const TABLES: Record<string, TableMeta> = ${JSON.stringify(meta)};
export const LOAD_ORDER = ${JSON.stringify(order)};
`
);
console.log(`${order.length} tablas`);
