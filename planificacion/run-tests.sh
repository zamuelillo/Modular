#!/usr/bin/env bash
# Batería de validación de Planificación. Construye el módulo de Vértice desde src/ (app/modulos/planificacion/index.html)
# y lo prueba servido junto al resto de app/ (proyecto de demostración del navegador).
# Requisitos: Node ≥ 20 y «npm install».
set -e
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null)}"
mkdir -p tests/.build
node tools/build.mjs; node tools/build-app.mjs
# El fichero de prueba grande se genera con la propia app: después de compilarla (en una copia limpia no existe)
[ -f tests/fixtures/grande.csv ] || node tools/make-fixtures.mjs
node --test --test-concurrency=1 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination=tests/.build/last-run.tap tests/*.test.mjs
