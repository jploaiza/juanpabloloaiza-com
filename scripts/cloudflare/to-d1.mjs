// Convierte migration/cloudflare/data/dump.jsonl en SQL para D1 e informa las filas por tabla.
import { readFileSync, writeFileSync } from "node:fs";

const DIR = "migration/cloudflare/data";
const schema = JSON.parse(readFileSync("migration/cloudflare/pg-schema.json", "utf8"));
const kinds = { users: { user_metadata: "jsonb", created_at: "timestamptz" } };
for (const [t, c, udt] of schema.cols) (kinds[t] ??= {})[c] = udt;

const literal = (value, udt) => {
  if (value === null || value === undefined) return "NULL";
  if (udt === "jsonb" || udt?.startsWith("_")) value = JSON.stringify(value);
  else if (udt === "timestamptz") value = new Date(value).toISOString();
  else if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
};

const rows = {};
for (const line of readFileSync(`${DIR}/dump.jsonl`, "utf8").split("\n")) {
  if (!line.startsWith("{")) continue;
  const { t, r } = JSON.parse(line);
  (rows[t] ??= []).push(r);
}

const order = readFileSync("src/lib/db/schema.gen.ts", "utf8").match(/LOAD_ORDER = (\[.*\]);/)[1];
const statements = ["PRAGMA defer_foreign_keys = true;"];
let tooLong = 0;
for (const t of ["users", ...JSON.parse(order)]) {
  for (const row of rows[t] ?? []) {
    const names = Object.keys(row);
    const sql = `INSERT INTO "${t}" (${names.map((n) => `"${n}"`).join(",")}) VALUES (${names.map((n) => literal(row[n], kinds[t][n])).join(",")});`;
    if (Buffer.byteLength(sql) > 100_000) tooLong++;
    statements.push(sql);
  }
  console.log(`${String((rows[t] ?? []).length).padStart(6)}  ${t}`);
}
writeFileSync(`${DIR}/data.sql`, statements.join("\n") + "\n", { mode: 0o600 });
if (tooLong) console.log(`ATENCIÓN: ${tooLong} filas superan el límite de 100 KB por sentencia de D1.`);
console.log(`Listo: ${DIR}/data.sql`);
