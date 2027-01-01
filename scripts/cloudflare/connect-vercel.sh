#!/usr/bin/env bash
# Publica el puente a D1 y guarda la clave compartida en Cloudflare y en Vercel.
# La clave se genera aquí y nunca se muestra. No cambia el sitio publicado:
# las variables de Vercel solo se usan en el próximo despliegue.
set -euo pipefail
cd "$(dirname "$0")/../.."
URL="https://jpl-d1-proxy.juanpabloloaiza-com.workers.dev"
CONFIG="cloudflare/d1-proxy/wrangler.jsonc"
wr() { npx --yes wrangler@4.177.0 "$@"; }

if [ ! -f .vercel/project.json ]; then
  mkdir -p .vercel && cp ../../../.vercel/project.json .vercel/project.json
fi

echo "1/4 Publicando el puente..."
wr deploy -c "$CONFIG" </dev/null

echo "2/4 Guardando la clave en Cloudflare..."
PROXY_SECRET="$(openssl rand -hex 32)"
printf %s "$PROXY_SECRET" | wr secret put PROXY_SECRET -c "$CONFIG"

echo "3/4 Guardando las variables en Vercel (producción)..."
printf %s "$PROXY_SECRET" | vercel env add D1_PROXY_SECRET production --force --sensitive
printf %s "$URL" | vercel env add D1_PROXY_URL production --force
openssl rand -hex 32 | tr -d '\n' | vercel env add AUTH_SECRET production --force --sensitive

echo "4/4 Comprobando..."
for _ in 1 2 3 4 5 6; do
  sleep 5
  OUT="$(printf 'authorization: Bearer %s' "$PROXY_SECRET" | curl -s -X POST "$URL" -H @- \
    -d '{"statements":[{"sql":"SELECT count(*) AS articulos FROM blog_posts","params":[]}]}')"
  case "$OUT" in *articulos*) echo "LISTO: $OUT"; exit 0 ;; esac
done
echo "El puente no respondió como se esperaba: $OUT"; exit 1
