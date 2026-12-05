# Motor de datos común · Fase 1 (2.0.14: lo común) — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** contrato de almacén y servicios comunes (resumen, estado, sondeo, conflictos) sin cambiar ninguna escritura.

**Architecture:** módulos ES del motor en `app/motor/almacen/` y `app/motor/interfaz/`; el contrato envuelve los motores
actuales (`SincronizadorDocumento`, `conBloqueo`, `abrirColeccion`) sin cambiar lo que escriben. Los módulos adoptan los
servicios comunes; la adopción del contrato para escribir es la fase 2 (2.0.15) y la 3 (2.0.16), con su propio plan.

**Tech Stack:** JavaScript ES modules, `node:test`, Playwright (e2e), Planificación con su build (`planificacion/`, `npm run build`).

**Spec:** `docs/superpowers/specs/2026-12-05-motor-datos-comun-design.md`

## Global Constraints

- Sin tocar ficheros: mismos nombres, formatos, bloqueos y campos de revisión que en 2.0.13.
- Un equipo con 2.0.13 y otro con 2.0.14 trabajan a la vez en la misma carpeta.
- Sin regresiones de 2.0.9–2.0.13 (buzón de V&V separado, peticiones, trazas que mandan, datos reales de Roadmap).
- Rama `main`; cambios en `CAMBIOS.md` («Sin publicar»); al cerrar, `node herramientas/subir-version.mjs` (→ 2.0.14).
- Pruebas: `npm run pruebas`, `npm run e2e` (en segundo plano), `./run-tests.sh` en `planificacion/`, `python3 herramientas/aplicar-csp.py --comprobar`, `python3 herramientas/manuales.py` si cambian los manuales.
- Commits con las líneas `Co-Authored-By` y `Claude-Session` de la sesión; sin forzar push; sin compilar instaladores.

## Review Focus

1. Un `resumen.json` corrupto o a medio sincronizar: se sobrescribe, no rompe la publicación (Task 1).
2. Abrir el módulo no reescribe un resumen igual: `generado` solo cambia si cambia el contenido; hoy V&V y la PBS lo reescriben en cada sesión (Task 1).
3. Pestaña oculta: el sondeo no lee, pero los cambios propios pendientes de Requisitos se siguen publicando (Task 3).
4. Un fichero de conflicto ilegible no impide leer los demás (Task 4).
5. El contrato en modo `directo` escribe exactamente el mismo fichero que `guardar` de Roadmap (compatibilidad con 2.0.13) (Task 5).

---

### Task 1: Resumen publicado común

**Files:**
- Create: `app/motor/almacen/resumen.js`
- Modify: `app/modulos/requisitos/js/publico.js` (`escribirResumen`), `app/modulos/vv/js/42-vinculo.js:183`, `app/modulos/calificacion/js/vertice.js:52-59`, `planificacion/src/js/22-vertice.js` (`vxResumen`)
- Test: `tests/motor/resumen.test.mjs`

**Interfaces:**
- Produces: `publicarResumen(io, ruta: string, r: object, { comparar = x => x } = {}) → Promise<boolean>` (true si escribió). Escribe `{ ...r, generado: ISO }` con `JSON.stringify(_, null, 1)` solo si el contenido sin `generado` difiere del fichero; fichero ausente, ilegible o no JSON → escribe.

- [ ] **Step 1: Tests** `escribe la primera vez`, `no reescribe si es igual (generado se conserva)`, `reescribe si cambia`, `fichero corrupto → escribe`, `io.leer que lanza → escribe`.
- [ ] **Step 2:** `node --test tests/motor/resumen.test.mjs` → FAIL (no existe el módulo).
- [ ] **Step 3:** Implementar `publicarResumen`. Requisitos: `escribirResumen(io,P,r)` pasa a `publicarResumen(io, rutaResumen(P), r)`. V&V: `V.escribirResumen` de `vv/js/publico.js` usa `publicarResumen` (conserva `{ v: VERSION, ...r }`); el vínculo deja de añadir `generado` y conserva su hash en memoria solo como atajo. Calificación y PBS: sustituir su comparación y escritura por `publicarResumen` (la PBS lo importa con `import()` como hace con `VX.PR`). En la PBS, `npm run build` en `planificacion/`.
- [ ] **Step 4:** `npm run pruebas`, `./run-tests.sh` en `planificacion/`, `node --test --test-concurrency=1 tests/e2e/roadmap-reales.test.mjs tests/e2e/matriz.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Motor: resumen publicado común».

### Task 2: Indicador de estado común

**Files:**
- Create: `app/motor/interfaz/estado.js` (+ estilos `.vx-estado` en `app/motor/interfaz/interfaz.css`)
- Modify: `app/modulos/requisitos/js/app.js:162-170` (texto del estado), `planificacion/src/js/22-vertice.js:328` (`VX_TXT`, `vxPaint`)
- Test: `tests/motor/estado.test.mjs`

**Interfaces:**
- Produces: `FASES = { ok: 'Sincronizado', pendiente: 'Cambios sin publicar', guardando: 'Guardando…', 'sin-conexion': 'Sin conexión', 'solo-lectura': 'Solo lectura', conflicto: 'Conflictos', 'sin-datos': 'Sin datos', error: 'Error' }`; `textoEstado({ fase, revision, pendientes, conflictos }) → string` («Sincronizado · r40 · 2 pendientes · 1 conflicto»); `htmlEstado(estado) → string` (`<span class="vx-estado" data-fase="…" title="error">…</span>`).
- Mapas de cada módulo a `FASES` (en el módulo): Requisitos `sincronizado→ok`, `pendientes→pendiente`, `conflictos→conflicto`, `sin-almacen`/`sin-oficial→sin-datos`, `publicando→guardando`; PBS `ok`, `pendiente`, `guardando`, `solo-lectura`, `error→error` (o `sin-conexion` si el error es de la carpeta), `sin-pbs`/`sin-proyecto→sin-datos` con su texto propio como detalle.

- [ ] **Step 1: Tests** `textoEstado` con revisión, pendientes (singular/plural) y conflictos; `htmlEstado` escapa el error en `title`; fase desconocida → texto de la fase tal cual.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar y adoptar en Requisitos y la PBS (Roadmap y Calificación en la fase 2; V&V en la 3). Mantener «Sincronizado» al principio del texto en los dos (las pruebas lo buscan). `npm run build` en `planificacion/`.
- [ ] **Step 4:** `npm run pruebas`, `./run-tests.sh`, `node --test --test-concurrency=1 tests/e2e/requisitos-ajustes.test.mjs tests/e2e/planificacion.test.mjs tests/e2e/concurrencia.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Motor: indicador de estado común».

### Task 3: Sondeo común para Requisitos y la PBS

**Files:**
- Modify: `app/motor/almacen/documento.js:235-236` (`arrancarSondeo`/`pararSondeo`), `planificacion/src/js/22-vertice.js:423,433`
- Test: `tests/motor/documento-sondeo.test.mjs`

**Interfaces:**
- Consumes: `crearSondeo({ intervalo, tareas, ahora, oculto })` de `app/motor/sondeo.js`.
- Produces: `SincronizadorDocumento.arrancarSondeo({ oculto } = {})` crea una tarea `{ id: 'documento', leer: () => this.refrescar() }` (sin refrescar mientras `estado.publicando`); `pararSondeo()` la para y limpia el temporizador de publicación como hoy. PBS: un `crearSondeo` con tareas `pbs` (`vxSync`) y `buzon` (`leerBuzon`), intervalos 6000 y 8000.

- [ ] **Step 1: Tests** `arrancarSondeo refresca con el sondeo común`, `pestaña oculta: no refresca, pero publicar() sigue publicando los pendientes`, `un error de lectura no para el sondeo (siguiente pasada vuelve a leer tras la espera)` — con `ahora` y `oculto` inyectados y `tick()` manual.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar; el `refrescar` ya captura sus errores en `estado.error`: la tarea relanza ese error para que el sondeo aplique la espera creciente. En la PBS, cargar `motor/sondeo.js` con `import()` y sustituir los dos `setInterval`. `npm run build`.
- [ ] **Step 4:** `npm run pruebas`, `./run-tests.sh`, `node --test --test-concurrency=1 tests/e2e/concurrencia.test.mjs tests/e2e/planificacion.test.mjs tests/e2e/mensajeria.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Motor: sondeo común para Requisitos y Planificación».

### Task 4: Conflictos con la misma forma en el diagnóstico

**Files:**
- Create: `app/motor/almacen/conflictos.js`
- Modify: `app/motor/diagnostico.js` (`diagnosticoProyecto`, `texto`), `app/motor/inicio.js` (sección del diálogo)
- Test: `tests/motor/diagnostico.test.mjs`

**Interfaces:**
- Produces: `normalizarConflicto(modulo, rec) → { id, modulo, que, mia, suya, por, fecha }` (V&V: `que = rec.k`, `fecha = rec.ts`, `suya = rec.suya`, `por = rec.por`; Requisitos: de un conflicto del sincronizador `{ op, red, local }` → `que = op.tipo + ' ' + (op.campos?.uid || '')`); `leerConflictos(io, P, { desde }) → Promise<Array>` lee `vv/vertice/conflictos/*.json` (los únicos que hoy quedan en la carpeta), salta los ilegibles, ordena por fecha descendente. `diagnosticoProyecto` añade `conflictosDatos: [{ modulo, n, ultimo }]` de los últimos 30 días; el diálogo y `texto()` muestran «Conflictos de datos (últimos 30 días)».

- [ ] **Step 1: Tests** `normalizarConflicto` para V&V y Requisitos; `leerConflictos` con uno ilegible (se salta) y uno de hace 40 días (fuera con `desde`); `diagnosticoProyecto().conflictosDatos` = `[{ modulo: 'vv', n: 1, ultimo }]`; `texto()` contiene «Conflictos de datos».
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar y mostrar en el diálogo de diagnóstico (`app/motor/inicio.js`).
- [ ] **Step 4:** `npm run pruebas`; `node --test --test-concurrency=1 tests/e2e/sincronizacion.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Diagnóstico: conflictos de datos por módulo».

### Task 5: Contrato de almacén sobre los motores actuales

**Files:**
- Create: `app/motor/almacen/almacen.js`
- Test: `tests/motor/almacen-contrato.test.mjs`

**Interfaces:**
- Consumes: `SincronizadorDocumento`, `conBloqueo` (`documento.js`), `abrirColeccion` (`coleccion.js`), `crearSondeo`, `publicarResumen` (Task 1).
- Produces: `abrirAlmacen({ io, P, modulo, ident, motor: 'documento' | 'coleccion', modo?: 'operaciones' | 'directo', carpeta, fichero, modelo?, local?, rutaResumen? }) → almacén` con `iniciar()`, `parar()`, `leer()`, `cambiar(cambio, { base } = {})`, `estado` (`{ fase, revision, ultimaLectura, error, pendientes }` con las fases de `FASES`), `conflictos`, `resolver(id, eleccion)`, `on(evento, cb)` (`'cambio' | 'estado' | 'conflicto'`), `publicarResumen(r)`. Modo `operaciones`: `cambiar(op)` = `encolar(op)` del sincronizador. Modo `directo`: `cambiar(fn, { base })` = bloqueo → leer → si `base` y la revisión actual ≠ `base` → no escribe, registra conflicto y emite `'conflicto'`; si no, `fn(copia)`, `revision + 1`, `io.publicar` condicionado. Colección: `cambiar({ ruta, datos | borrar })`. El modo `copia` llega en la fase 2.

- [ ] **Step 1: Tests** (una batería por motor/modo con el mismo nombre de casos): `leer tras iniciar`, `cambiar y leer`, `cambio de otro se ve tras el sondeo`, `conflicto` (operaciones: misma propiedad cambiada por otro; directo: `base` antigua → no escribe y `estado.fase === 'conflicto'`; colección: mismo elemento), `sin conexión y vuelta` (io que falla y se recupera), `publicarResumen no reescribe si es igual`. Compatibilidad: `directo escribe el mismo fichero que guardar() de Roadmap` (comparar el JSON salvo `actualizado`/`sello`).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar como envoltorio; ningún módulo lo usa todavía.
- [ ] **Step 4:** `npm run pruebas` → PASS.
- [ ] **Step 5:** Commit «Motor: contrato de almacén».

### Task 6: Documentación, versión y suites completas

**Files:**
- Modify: `CAMBIOS.md`, `docs/manual-usuario.md` (párrafo de sincronización: el indicador común), la documentación de arquitectura del motor si describe el almacén (`grep -rln "SincronizadorDocumento" docs`)

- [ ] **Step 1:** Anotar en «Sin publicar»: resumen solo si cambia (fecha del diagnóstico fiable), indicador común en Requisitos y Planificación, sondeo común, conflictos de datos en el diagnóstico.
- [ ] **Step 2:** `python3 herramientas/manuales.py`; `python3 herramientas/aplicar-csp.py --comprobar`; `npm run pruebas`; `./run-tests.sh` en `planificacion/`; `npm run e2e` en segundo plano → todo PASS.
- [ ] **Step 3:** `node herramientas/subir-version.mjs` (→ 2.0.14), `npm run pruebas`, commit «Versión 2.0.14: motor de datos común (fase 1)», push.
