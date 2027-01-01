import { readFileSync } from "node:fs";

const { cols } = JSON.parse(readFileSync("migration/cloudflare/pg-schema.json", "utf8"));
const tables = [...new Set(cols.map((c) => c[0]))];

console.log("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;");
console.log(`SELECT json_build_object('t','users','r', json_build_object('id', id, 'email', lower(email), 'user_metadata', coalesce(raw_user_meta_data, '{}'::jsonb), 'created_at', created_at)) FROM auth.users WHERE email IS NOT NULL;`);
for (const t of tables) console.log(`SELECT json_build_object('t','${t}','r', to_jsonb(x)) FROM public.${t} x;`);
console.log("COMMIT;");
