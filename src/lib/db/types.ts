export type ColumnKind = "text" | "int" | "num" | "bool" | "json" | "ts";

export type ColumnDefault =
  | { gen: "uuid" | "now" | "date" | "token" | "code" }
  | { val: unknown };

export type TableMeta = {
  cols: Record<string, { k: ColumnKind; d?: ColumnDefault }>;
  pk: string[];
  fks: { col: string; table: string; ref: string }[];
};

export type SqlValue = string | number | null;
export type Statement = { sql: string; params: SqlValue[] };

/** Lo mínimo que la capa de datos necesita de la base (D1 en producción, SQLite en pruebas). */
export interface Driver {
  all(statement: Statement): Promise<Record<string, unknown>[]>;
  /** Ejecuta las sentencias en una sola transacción y devuelve las filas de cada una. */
  batch(statements: Statement[]): Promise<Record<string, unknown>[][]>;
}

export type Filter =
  | { type: "cmp"; col: string; op: string; value: unknown; negate?: boolean }
  | { type: "or"; expr: string };

export type QueryState = {
  table: string;
  action: "select" | "insert" | "update" | "upsert" | "delete";
  columns?: string;
  returning: boolean;
  count?: boolean;
  head?: boolean;
  values?: Record<string, unknown>[];
  onConflict?: string;
  ignoreDuplicates?: boolean;
  filters: Filter[];
  order: { col: string; ascending: boolean; nullsFirst?: boolean }[];
  limit?: number;
  offset?: number;
  cardinality?: "single" | "maybeSingle";
};

export type DbError = { message: string; code: string; details: string; hint: string };

// Se usa `any` para las filas, igual que el cliente de Supabase sin tipos generados.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Result<T = any> = {
  data: T;
  error: DbError | null;
  count: number | null;
  status: number;
};

/** null = sin restricciones (equivale a la service role). */
export type Actor = null | { userId: string | null; isAdmin: boolean };
