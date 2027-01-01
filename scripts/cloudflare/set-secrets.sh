#!/bin/bash
# Sube a Cloudflare las variables secretas que hoy usa el sitio. Las lee tu computador; no se muestran.
# Uso:  bash scripts/cloudflare/set-secrets.sh /ruta/al/.env.local
set -euo pipefail
cd "$(dirname "$0")/../.."
[ $# -eq 1 ] && [ -f "$1" ] || { echo "Indica la ruta de tu archivo .env.local"; exit 1; }
TMP=$(mktemp); trap 'rm -f "$TMP"' EXIT
grep -E '^[A-Z0-9_]+=' "$1" | grep -vE '^(VERCEL|TURBO|NX_|SUPABASE|NEXT_PUBLIC_SUPABASE|NEXT_PUBLIC_NEON|SITE_ORIGIN|POSTGRES|DATABASE|NEON|AUTH_SECRET|NODE_ENV)' > "$TMP"
# Vercel entrega vacías las variables marcadas como "Sensitive": no se suben y se avisan.
EMPTY=$(grep -E '^[A-Z0-9_]+=("")?$' "$TMP" | cut -d= -f1 || true)
grep -vE '^[A-Z0-9_]+=("")?$' "$TMP" > "$TMP.ok" || true; mv "$TMP.ok" "$TMP"
[ -z "$EMPTY" ] || { echo "VACÍAS, hay que cargarlas a mano:"; echo "$EMPTY" | sed 's/^/  /'; }
for v in RESEND_API_KEY TEXTMEBOT_API_KEY GOOGLE_CLIENT_ID CRON_SECRET; do
  grep -q "^$v=" "$TMP" || echo "Falta: $v"
done
printf 'AUTH_SECRET="%s"\n' "$(openssl rand -hex 32)" >> "$TMP"
echo "Se subirán estas variables (solo los nombres):"; cut -d= -f1 "$TMP" | sed 's/^/  /'
npx --yes wrangler@latest secret bulk "$TMP" --name juanpabloloaiza-web
