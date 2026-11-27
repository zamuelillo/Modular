#!/usr/bin/env bash
# Batería de validación de la PBS. Se prueba el HTML con el CSS compilado (el mismo que lleva Vértice).
#   ./run-tests.sh              construye desde src/ (dist/ y app/pbs/) y prueba el resultado
#   ./run-tests.sh archivo.html prueba un HTML concreto con Tailwind del CDN (p. ej. la línea base)
# Requisitos: Node ≥ 20, «npm install» y, la primera vez, «npx playwright install chromium».
set -e
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null)}"
mkdir -p tests/.build
# El fichero de prueba grande se genera con la propia app: después de compilarla (en una copia limpia no existe)
fixtures() { [ -f tests/fixtures/grande.csv ] || node tools/make-fixtures.mjs; }
run() { echo "== $1"; cp "$1" tests/.build/app.html; fixtures; node --test --test-concurrency=1 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination=tests/.build/last-run.tap tests/*.test.mjs; }
if [ -n "$1" ]; then node tools/build-app.mjs "$1" --sin-vertice; run dist/pbs-dashboard.offline.html
else node tools/build.mjs; node tools/build-app.mjs; run dist/pbs-dashboard.offline.html; fi
