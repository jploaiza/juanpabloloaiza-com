// Conexión con D1. Desde Vercel pasa por el Worker cloudflare/d1-proxy (D1_PROXY_URL);
// dentro de Cloudflare usa el binding "DB".
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Driver, Statement } from "./types";

type D1Statement = { bind(...values: unknown[]): D1Statement; all(): Promise<{ results: Record<string, unknown>[] }> };
type D1 = {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<{ results: Record<string, unknown>[] }[]>;
};

let override: Driver | null = null;
/** Solo para pruebas. */
export const setDriver = (driver: Driver | null) => { override = driver; };

async function database(): Promise<D1> {
  const { env } = await getCloudflareContext({ async: true });
  const db = (env as unknown as { DB?: D1 }).DB;
  if (!db) throw new Error("Falta el binding DB de D1");
  return db;
}

const bind = (db: D1, s: Statement) => db.prepare(s.sql).bind(...s.params);

async function remote(url: string, statements: Statement[]): Promise<Record<string, unknown>[][]> {
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.D1_PROXY_SECRET}`, "content-type": "application/json" },
    body: JSON.stringify({ statements }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => null)) as { results?: Record<string, unknown>[][]; error?: string } | null;
  // El mensaje de D1 se conserva: execute() lo usa para reconocer duplicados y otras restricciones
  if (!response.ok || !body?.results) throw new Error(body?.error ?? `D1 no respondió (HTTP ${response.status})`);
  return body.results;
}

export const driver: Driver = {
  async all(statement) {
    if (override) return override.all(statement);
    if (process.env.D1_PROXY_URL) return (await remote(process.env.D1_PROXY_URL, [statement]))[0];
    return (await bind(await database(), statement).all()).results;
  },
  async batch(statements) {
    if (override) return override.batch(statements);
    if (process.env.D1_PROXY_URL) return remote(process.env.D1_PROXY_URL, statements);
    const db = await database();
    return (await db.batch(statements.map((s) => bind(db, s)))).map((r) => r.results);
  },
};
