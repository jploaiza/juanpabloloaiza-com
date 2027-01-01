// Traduce el estado de una consulta estilo Supabase a SQL de SQLite (D1).
import { TABLES } from "./schema.gen";
import { canWrite, rowRestriction } from "./policies";
import type {
  Actor, ColumnKind, DbError, Driver, Filter, QueryState, Result, SqlValue, Statement, TableMeta,
} from "./types";

type Row = Record<string, unknown>;

class QueryError extends Error {
  constructor(message: string, public code = "PGRST100", public status = 400) {
    super(message);
  }
}

// D1 admite 100 parámetros por sentencia; las listas viajan como un solo JSON.
const LIST = "(SELECT value FROM json_each(?))";

function meta(table: string): TableMeta {
  if (!Object.hasOwn(TABLES, table)) throw new QueryError(`Tabla desconocida: ${table}`, "42P01", 404);
  return TABLES[table];
}

/** Todo nombre de columna pasa por aquí: es lo que impide inyectar SQL. */
function column(m: TableMeta, name: string): { sql: string; k: ColumnKind } {
  const clean = name.trim();
  if (!Object.hasOwn(m.cols, clean)) throw new QueryError(`Columna desconocida: ${clean}`, "42703");
  return { sql: `"${clean}"`, k: m.cols[clean].k };
}

function encode(value: unknown, kind: ColumnKind): SqlValue {
  if (value === null || value === undefined) return null;
  if (kind === "json") return JSON.stringify(value);
  if (kind === "bool") return value === true || value === "true" || value === 1 ? 1 : 0;
  if (kind === "ts") {
    // Un solo formato para que comparar como texto equivalga a comparar fechas
    const date = value instanceof Date ? value : new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
  }
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString();
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function decodeRow(m: TableMeta, row: Row): Row {
  for (const [key, value] of Object.entries(row)) {
    if (value === null) continue;
    const kind = m.cols[key]?.k;
    if (kind === "json") row[key] = JSON.parse(value as string);
    else if (kind === "bool") row[key] = Boolean(value);
  }
  return row;
}

/** "{a,b}" (sintaxis de Postgres) o un arreglo JS. */
function toList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const inner = String(value).replace(/^[({]|[)}]$/g, "");
  return inner ? inner.split(",").map((s) => s.trim().replace(/^"|"$/g, "")) : [];
}

function condition(m: TableMeta, col: string, op: string, value: unknown, negate?: boolean): Statement {
  const c = column(m, col);
  const params: SqlValue[] = [];
  const bind = (v: unknown, k = c.k) => {
    params.push(encode(v, k));
    return "?";
  };
  let sql: string;
  const simple: Record<string, string> = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };

  if (simple[op]) sql = `${c.sql} ${simple[op]} ${bind(value)}`;
  else if (op === "like" || op === "ilike") {
    // Postgres escapa con "\" por defecto; SQLite necesita declararlo
    sql = `${c.sql} LIKE ${bind(String(value).replaceAll("*", "%"), "text")} ESCAPE '\\'`;
  } else if (op === "is") {
    const v = value === null || value === "null" ? "NULL" : value === true || value === "true" ? "1" : "0";
    sql = `${c.sql} IS ${v}`;
  } else if (op === "in") {
    params.push(JSON.stringify(toList(value).map((v) => encode(v, c.k))));
    sql = `${c.sql} IN ${LIST}`;
  } else if (op === "cs" || op === "ov") {
    params.push(JSON.stringify(toList(value)));
    sql = op === "cs"
      ? `(${c.sql} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM json_each(?) w WHERE w.value NOT IN (SELECT value FROM json_each(${c.sql}))))`
      : `EXISTS (SELECT 1 FROM json_each(${c.sql}) w WHERE w.value IN ${LIST})`;
  } else throw new QueryError(`Operador no soportado: ${op}`);

  return { sql: negate ? `NOT (${sql})` : sql, params };
}

/** "a.is.null,a.gte.2026-01-01" */
function orCondition(m: TableMeta, expr: string): Statement {
  const parts = expr.split(/,(?=\s*[a-z_]+\.)/).map((part) => {
    const match = part.trim().match(/^([a-z_]+)\.(not\.)?([a-z]+)\.([\s\S]*)$/);
    if (!match) throw new QueryError(`Filtro or() no soportado: ${part}`);
    const [, col, not, op, value] = match;
    return condition(m, col, op, value, Boolean(not));
  });
  return { sql: `(${parts.map((p) => p.sql).join(" OR ")})`, params: parts.flatMap((p) => p.params) };
}

function where(m: TableMeta, filters: Filter[], restriction: Statement | true): Statement {
  const parts = filters.map((f) =>
    f.type === "or" ? orCondition(m, f.expr) : condition(m, f.col, f.op, f.value, f.negate)
  );
  if (restriction !== true) parts.push(restriction);
  if (!parts.length) return { sql: "", params: [] };
  return { sql: ` WHERE ${parts.map((p) => p.sql).join(" AND ")}`, params: parts.flatMap((p) => p.params) };
}

// ── Selección con relaciones: "id, title, lessons(id, slug)" ──────────────

type Selection = { cols: string[] | null; embeds: { table: string; selection: Selection }[] };

function parseSelection(input: string): Selection {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of input) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else current += ch;
  }
  parts.push(current);

  const selection: Selection = { cols: [], embeds: [] };
  for (const raw of parts) {
    const part = raw.trim();
    if (!part) continue;
    const embed = part.match(/^([a-z_]+)\s*\(([\s\S]*)\)$/);
    if (embed) selection.embeds.push({ table: embed[1], selection: parseSelection(embed[2]) });
    else if (part === "*") selection.cols = null;
    else selection.cols?.push(part);
  }
  return selection;
}

/** Columnas que hay que pedir a SQL: las solicitadas más las que unen relaciones. */
function sqlColumns(m: TableMeta, selection: Selection, extra: string[]): { sql: string; hidden: string[] } {
  if (!selection.cols) return { sql: "*", hidden: [] };
  const wanted = new Set(selection.cols);
  const hidden = extra.filter((c) => !wanted.has(c));
  const all = [...wanted, ...new Set(hidden)];
  return { sql: all.length ? all.map((c) => column(m, c).sql).join(", ") : "1", hidden };
}

function relation(parent: string, child: string) {
  const toOne = meta(parent).fks.find((f) => f.table === child);
  if (toOne) return { many: false, parentKey: toOne.col, childKey: toOne.ref };
  const toMany = meta(child).fks.find((f) => f.table === parent);
  if (toMany) return { many: true, parentKey: toMany.ref, childKey: toMany.col };
  throw new QueryError(`Sin relación entre ${parent} y ${child}`, "PGRST200");
}

const linkKeys = (table: string, selection: Selection) =>
  selection.embeds.map((e) => relation(table, e.table).parentKey);

async function attachEmbeds(driver: Driver, actor: Actor, table: string, selection: Selection, rows: Row[]) {
  for (const embed of selection.embeds) {
    const rel = relation(table, embed.table);
    const m = meta(embed.table);
    const keys = [...new Set(rows.map((r) => r[rel.parentKey]).filter((v) => v != null))];
    let children: Row[] = [];
    const allowed = rowRestriction(actor, embed.table, "select");
    const cols = sqlColumns(m, embed.selection, [rel.childKey, ...linkKeys(embed.table, embed.selection)]);
    if (keys.length && allowed !== false) {
      const w = where(m, [{ type: "cmp", col: rel.childKey, op: "in", value: keys }], allowed);
      children = (await driver.all({ sql: `SELECT ${cols.sql} FROM "${embed.table}"${w.sql}`, params: w.params }))
        .map((r) => decodeRow(m, r));
      await attachEmbeds(driver, actor, embed.table, embed.selection, children);
    }
    const byKey = new Map<unknown, Row[]>();
    for (const child of children) {
      const key = child[rel.childKey];
      for (const h of cols.hidden) delete child[h];
      byKey.set(key, [...(byKey.get(key) ?? []), child]);
    }
    for (const row of rows) {
      const found = byKey.get(row[rel.parentKey]) ?? [];
      row[embed.table] = rel.many ? found : (found[0] ?? null);
    }
  }
}

// ── Escrituras ────────────────────────────────────────────────────────────

function generate(kind: "uuid" | "now" | "date" | "token" | "code"): string {
  if (kind === "now") return new Date().toISOString();
  if (kind === "date") return new Date().toISOString().slice(0, 10);
  if (kind === "uuid") return crypto.randomUUID();
  const hex = crypto.randomUUID().replaceAll("-", "");
  return kind === "code" ? hex.slice(0, 8).toUpperCase() : hex;
}

function withDefaults(m: TableMeta, row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) if (value !== undefined) out[key] = value;
  for (const [name, col] of Object.entries(m.cols)) {
    if (name in out || !col.d) continue;
    out[name] = "gen" in col.d ? generate(col.d.gen) : col.d.val;
  }
  return out;
}

function insertStatement(m: TableMeta, state: QueryState, row: Row): Statement {
  const provided = new Set(Object.keys(row).filter((k) => row[k] !== undefined));
  const full = withDefaults(m, row);
  const names = Object.keys(full);
  const cols = names.map((n) => column(m, n));
  let sql = `INSERT INTO "${state.table}" (${cols.map((c) => c.sql).join(", ")}) VALUES (${names.map(() => "?").join(", ")})`;

  if (state.action === "upsert") {
    const target = (state.onConflict?.split(",") ?? m.pk).map((c) => column(m, c).sql);
    // Solo se pisan las columnas que envió quien llama, no los valores por defecto
    const updates = names.filter((n) => provided.has(n) && !target.includes(`"${n}"`));
    sql += state.ignoreDuplicates || !updates.length
      ? ` ON CONFLICT (${target.join(", ")}) DO NOTHING`
      : ` ON CONFLICT (${target.join(", ")}) DO UPDATE SET ${updates.map((n) => `"${n}" = excluded."${n}"`).join(", ")}`;
  }
  return { sql: `${sql} RETURNING *`, params: names.map((n, i) => encode(full[n], cols[i].k)) };
}

async function write(driver: Driver, actor: Actor, state: QueryState): Promise<Row[]> {
  const m = meta(state.table);
  const action = state.action as "insert" | "update" | "upsert" | "delete";
  const values = state.values ?? [];

  if (action !== "delete") {
    let courses = new Set<string>();
    if (actor && !actor.isAdmin && actor.userId && state.table === "questions") {
      const rows = await driver.all({ sql: `SELECT course_id FROM enrollments WHERE user_id = ?`, params: [actor.userId] });
      courses = new Set(rows.map((r) => String(r.course_id)));
    }
    if (!values.every((row) => canWrite(actor, state.table, action, row, (id) => courses.has(id)))) {
      throw new QueryError("new row violates row-level security policy", "42501", 403);
    }
  }

  if (action === "insert" || action === "upsert") {
    if (!values.length) return [];
    return (await driver.batch(values.map((row) => insertStatement(m, state, row)))).flat();
  }

  // Como en RLS: sin permiso sobre las filas, update y delete no afectan ninguna
  const allowed = rowRestriction(actor, state.table, action);
  if (allowed === false) return [];
  if (!state.filters.length) throw new QueryError(`${action} requiere un filtro`, "21000");
  const w = where(m, state.filters, allowed);

  if (action === "delete") {
    return driver.all({ sql: `DELETE FROM "${state.table}"${w.sql} RETURNING *`, params: w.params });
  }
  const entries = Object.entries(values[0] ?? {}).filter(([, v]) => v !== undefined);
  if (!entries.length) return [];
  const set = entries.map(([name]) => `${column(m, name).sql} = ?`).join(", ");
  const params = entries.map(([name, v]) => encode(v, m.cols[name].k));
  return driver.all({ sql: `UPDATE "${state.table}" SET ${set}${w.sql} RETURNING *`, params: [...params, ...w.params] });
}

function toDbError(error: unknown): { error: DbError; status: number } {
  const message = error instanceof Error ? error.message : String(error);
  let code = error instanceof QueryError ? error.code : "XX000";
  let status = error instanceof QueryError ? error.status : 500;
  if (/UNIQUE constraint failed/i.test(message)) [code, status] = ["23505", 409];
  else if (/FOREIGN KEY constraint failed/i.test(message)) [code, status] = ["23503", 409];
  else if (/CHECK constraint failed/i.test(message)) [code, status] = ["23514", 400];
  else if (/NOT NULL constraint failed/i.test(message)) [code, status] = ["23502", 400];
  return { error: { message, code, details: "", hint: "" }, status };
}

export async function execute(driver: Driver, actor: Actor, state: QueryState): Promise<Result> {
  try {
    const m = meta(state.table);
    const selection = parseSelection(state.columns ?? "*");
    let rows: Row[] = [];
    let count: number | null = null;

    if (state.action === "select") {
      const allowed = rowRestriction(actor, state.table, "select");
      if (allowed !== false) {
        const w = where(m, state.filters, allowed);
        if (state.count) {
          const [r] = await driver.all({ sql: `SELECT count(*) AS n FROM "${state.table}"${w.sql}`, params: w.params });
          count = Number(r.n);
        }
        if (!state.head) {
          const cols = sqlColumns(m, selection, linkKeys(state.table, selection));
          let sql = `SELECT ${cols.sql} FROM "${state.table}"${w.sql}`;
          if (state.order.length) {
            sql += ` ORDER BY ${state.order
              .map((o) => `${column(m, o.col).sql} ${o.ascending ? "ASC" : "DESC"} NULLS ${(o.nullsFirst ?? !o.ascending) ? "FIRST" : "LAST"}`)
              .join(", ")}`;
          }
          const params = [...w.params];
          if (state.limit !== undefined || state.offset !== undefined) {
            sql += " LIMIT ? OFFSET ?";
            params.push(state.limit ?? -1, state.offset ?? 0);
          }
          rows = (await driver.all({ sql, params })).map((r) => decodeRow(m, r));
          await attachEmbeds(driver, actor, state.table, selection, rows);
          for (const row of rows) for (const h of cols.hidden) delete row[h];
        }
      } else if (state.count) count = 0;
    } else {
      const written = (await write(driver, actor, state)).map((r) => decodeRow(m, r));
      if (state.returning) {
        await attachEmbeds(driver, actor, state.table, selection, written);
        rows = selection.cols
          ? written.map((r) => Object.fromEntries(
              [...selection.cols!, ...selection.embeds.map((e) => e.table)].map((c) => [c, r[c]])))
          : written;
      }
    }

    let data: unknown = state.head || (state.action !== "select" && !state.returning) ? null : rows;
    if (state.cardinality && Array.isArray(data)) {
      if (data.length > 1 || (data.length === 0 && state.cardinality === "single")) {
        throw new QueryError("JSON object requested, multiple (or no) rows returned", "PGRST116", 406);
      }
      data = data[0] ?? null;
    }
    return { data, error: null, count, status: state.action === "insert" ? 201 : 200 };
  } catch (error) {
    const mapped = toDbError(error);
    return { data: null, error: mapped.error, count: null, status: mapped.status };
  }
}
