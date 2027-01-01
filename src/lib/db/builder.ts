// Imita la interfaz de consultas de supabase-js. Solo acumula el estado; la
// ejecución la decide quien la construye (SQL en el servidor, HTTP en el navegador).
import type { Filter, QueryState, Result } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
export class QueryBuilder<T = any[]> implements PromiseLike<Result<T>> {
  private state: QueryState;

  constructor(table: string, private run: (state: QueryState) => Promise<Result>) {
    this.state = { table, action: "select", returning: false, filters: [], order: [] };
  }

  select(columns = "*", options?: { count?: "exact"; head?: boolean }) {
    this.state.columns = columns;
    this.state.returning = true;
    if (options?.count) this.state.count = true;
    if (options?.head) this.state.head = true;
    return this;
  }
  insert(values: any) {
    return this.write("insert", values);
  }
  upsert(values: any, options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.state.onConflict = options?.onConflict;
    this.state.ignoreDuplicates = options?.ignoreDuplicates;
    return this.write("upsert", values);
  }
  update(values: any) {
    return this.write("update", values);
  }
  delete() {
    this.state.action = "delete";
    return this;
  }
  private write(action: QueryState["action"], values: any) {
    this.state.action = action;
    this.state.values = Array.isArray(values) ? values : [values];
    return this;
  }

  private cmp(col: string, op: string, value: unknown, negate?: boolean) {
    this.state.filters.push({ type: "cmp", col, op, value, negate } satisfies Filter);
    return this;
  }
  eq(col: string, value: unknown) { return this.cmp(col, "eq", value); }
  neq(col: string, value: unknown) { return this.cmp(col, "neq", value); }
  gt(col: string, value: unknown) { return this.cmp(col, "gt", value); }
  gte(col: string, value: unknown) { return this.cmp(col, "gte", value); }
  lt(col: string, value: unknown) { return this.cmp(col, "lt", value); }
  lte(col: string, value: unknown) { return this.cmp(col, "lte", value); }
  like(col: string, value: string) { return this.cmp(col, "like", value); }
  ilike(col: string, value: string) { return this.cmp(col, "ilike", value); }
  is(col: string, value: unknown) { return this.cmp(col, "is", value); }
  in(col: string, value: readonly unknown[]) { return this.cmp(col, "in", value); }
  contains(col: string, value: unknown) { return this.cmp(col, "cs", value); }
  overlaps(col: string, value: unknown) { return this.cmp(col, "ov", value); }
  not(col: string, op: string, value: unknown) { return this.cmp(col, op, value, true); }
  filter(col: string, op: string, value: unknown) { return this.cmp(col, op, value); }
  match(query: Record<string, unknown>) {
    for (const [col, value] of Object.entries(query)) this.cmp(col, "eq", value);
    return this;
  }
  or(expr: string) {
    this.state.filters.push({ type: "or", expr });
    return this;
  }

  order(col: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.state.order.push({ col, ascending: options?.ascending !== false, nullsFirst: options?.nullsFirst });
    return this;
  }
  limit(n: number) {
    this.state.limit = n;
    return this;
  }
  range(from: number, to: number) {
    this.state.offset = from;
    this.state.limit = to - from + 1;
    return this;
  }
  single<R = any>() {
    this.state.cardinality = "single";
    return this as unknown as QueryBuilder<R>;
  }
  maybeSingle<R = any>() {
    this.state.cardinality = "maybeSingle";
    return this as unknown as QueryBuilder<R>;
  }

  then<A = Result<T>, B = never>(
    onfulfilled?: ((value: Result<T>) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: any) => B | PromiseLike<B>) | null
  ): PromiseLike<A | B> {
    return (this.run(this.state) as Promise<Result<T>>).then(onfulfilled, onrejected);
  }
}
