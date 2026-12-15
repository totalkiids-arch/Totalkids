#!/usr/bin/env bash
# Despliegue en el VPS. Se ejecuta como el usuario de la app (totalkids), dentro
# del repositorio:   ~/app/deploy/deploy.sh
#
# Orden importante: la API se compila y reinicia ANTES de compilar la web. El
# build de Next.js prerenderiza la portada y las fichas pidiéndole datos a la
# API; si la API no responde, esas páginas quedan vacías en caché.
set -euo pipefail

cd "$(dirname "$0")/.."

API_HEALTH="http://localhost:4000/api/v1/health"
WEB_URL="http://localhost:3000/"

wait_for() {
  local url=$1 name=$2
  for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null "$url"; then return 0; fi
    sleep 1
  done
  echo "ERROR: $name no responde en $url" >&2
  pm2 logs --nostream --lines 30 >&2 || true
  exit 1
}

echo "==> Código"
git pull --ff-only

echo "==> Dependencias"
pnpm install --frozen-lockfile

echo "==> Migraciones"
pnpm db:migrate:deploy

echo "==> API y worker"
pnpm --filter @totalkids/api build
# Uno por uno: `pm2 reload a b` solo recarga el primero, y el worker quedaba con
# el código anterior (correos de eventos nuevos fallaban al prepararse).
pm2 reload totalkids-api --update-env
pm2 reload totalkids-worker --update-env
wait_for "$API_HEALTH" "La API"

echo "==> Web (con la API ya en marcha)"
pnpm --filter @totalkids/web build
pm2 reload totalkids-web --update-env
wait_for "$WEB_URL" "La web"

pm2 save >/dev/null
echo "==> Listo: $(git log --oneline -1)"
