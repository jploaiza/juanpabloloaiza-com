#!/bin/bash
# Copia los datos de Supabase a tu computador. Solo lee; no cambia nada.
# Uso:  bash scripts/cloudflare/export-supabase.sh "<URI de Session pooler sin contraseña>"
# psql pide la contraseña de la base de forma oculta.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ $# -eq 1 ] || { echo "Falta la URI de conexión (Supabase > Connect > Session pooler)"; exit 1; }
URL="${1//:\[YOUR-PASSWORD\]/}"; URL="${URL//:\[YOUR-DATABASE-PASSWORD\]/}"
OUT=migration/cloudflare/data
umask 077
mkdir -p "$OUT"
node scripts/cloudflare/export-query.mjs > "$OUT/export.sql"
psql "$URL" -W -X -q -At -v ON_ERROR_STOP=1 -f "$OUT/export.sql" -o "$OUT/dump.jsonl"
node scripts/cloudflare/to-d1.mjs
