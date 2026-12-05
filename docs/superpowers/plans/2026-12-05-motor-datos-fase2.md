# Motor de datos común · fase 2 (2.0.15 · Documento) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que todos los documentos (PBS, Roadmap, Calificación, ficha, usuarios, proveedores y Requisitos) se guarden y se sincronicen con el motor documento del contrato común, sin cambiar ningún fichero.

**Architecture:** El modo `directo` se apoya en una función única `escribirDirecto` (bloqueo → leer → comprobar la base → escribir), que usan el almacén y las funciones sin estado del motor (ficha, usuarios, proveedores) y Calificación. El modo `copia` lleva al motor la publicación y la fusión a tres bandas de la PBS (`fusionar3` con reglas por clave). El almacén puede colgar su lectura del sondeo de la página (`tareaSondeo()`), para que cada página siga teniendo un solo sondeo.

**Tech Stack:** JavaScript ES modules (motor), script clásico compilado (PBS, `planificacion/src` → `npm run build`), `node:test`, Playwright (e2e).

**Spec:** `docs/superpowers/specs/2026-12-05-motor-datos-comun-design.md` (fase «2.0.15 · Documento»). Parte de lo hecho en la 2.0.14: `app/motor/almacen/almacen.js` (contrato), `resumen.js`, `conflictos.js`, `motor/interfaz/estado.js`, `motor/sondeo.js`.

## Global Constraints

- **Sin tocar ficheros**: mismos nombres de fichero y de bloqueo, mismo formato, mismos campos de revisión y de autor que en 2.0.14 (ficha: `por`; usuarios: `publicadoPor` con `sello` y `sellar()`; proveedores: `por`; Roadmap: `publicadoPor {cuenta, sello}`; PBS: `publicadoPor {cuenta, nombre, equipo, fecha}`; Calificación: sin revisión, sangría 2, `io.escribir`).
- Un equipo con la 2.0.14 y otro con la 2.0.15 trabajan a la vez en la misma carpeta sin perder cambios.
- Modo `directo` con `base`: si otro guardó entre medias **no se escribe** (conflicto, aviso y recarga). Calificación sigue sin fusión.
- Las copias locales siguen donde están; cada módulo conserva su forma de mostrar los conflictos.
- Un solo sondeo por página (`motor/sondeo.js`).
- Fases de estado: las de `FASES` (`motor/interfaz/estado.js`).
- Tras editar `planificacion/src`: `npm run build` en `planificacion/` (regenera `app/modulos/planificacion/index.html`).
- Versión: `node herramientas/subir-version.mjs` al final (→ 2.0.15); cambios en «Sin publicar» de `CAMBIOS.md`.

## Review Focus

- Dos versiones a la vez: la 2.0.14 y la 2.0.15 guardando alternativamente ficha, usuarios, proveedores, Roadmap y Calificación no pierden cambios ni cambian el formato (Task 3, Task 5, Task 6).
- Calificación recarga sola los cambios de otros: no debe recargar mientras se escribe en un campo o hay un diálogo abierto (se espera a que se deje) (Task 6).
- PBS con cambios propios sin publicar cuando otro publica: se fusionan, no se pisan (Task 2, batería del contrato en modo `copia`; Task 7, prueba de proyecto existente).
- Fallo de red justo al guardar en modo directo: el error llega a quien llama y el estado pasa a «Sin conexión» enseguida (Task 1).
- Un JSON a medio sincronizar en modo directo sale como «Error», no como «Sin conexión», y no rompe el sondeo (Task 1).

---

### Task 1: `escribirDirecto` y modo directo sobre ella

**Files:**
- Create: `app/motor/almacen/directo.js`
- Modify: `app/motor/almacen/almacen.js` (función `directo`)
- Test: `tests/motor/directo.test.mjs`, `tests/motor/almacen-contrato.test.mjs`

**Interfaces:**
- Produces:
  - `class ConflictoDatos extends Error` con `{ conflicto: true, actual, fichero }`.
  - `escribirDirecto(io, { carpeta, fichero, bloqueo = fichero + '.lock', ident, base, version = 'revision' | 'mtime', copias = 50, sangria = 1, mensaje, mensajeConflicto }, fn) → Promise<{ escrito, doc, m }>`.
    `fn(actual | null, { token, revision })` devuelve el documento nuevo, o `undefined` para no escribir (`{ escrito: false, doc: actual }`).
    `version 'revision'`: `revision` = `(actual?.revision || 0) + 1`; `fn` la pone en el documento (lanza un error de programación si no coincide); publica con `io.publicar(carpeta, fichero, bloqueo, token, actual?.revision ?? 0, texto, copias)`. Con `base != null` y `base !== (actual?.revision || 0)` → `ConflictoDatos`.
    `version 'mtime'` (Calificación): sin revisión; con `base != null` y fichero existente con `m !== base` → `ConflictoDatos`; escribe con `io.escribir` y relee `m`.
    El texto es `JSON.stringify(doc, null, sangria)`; un fichero ilegible lanza un error con `ilegible: true`.

- [ ] **Step 1: Tests** en `tests/motor/directo.test.mjs`: `revisión: escribe y sube la revisión`; `revisión: base antigua → ConflictoDatos y no escribe`; `revisión: fn devuelve undefined → no escribe`; `revisión: fn sin la revisión nueva → error`; `mtime: base distinta → ConflictoDatos`; `mtime: escribe con sangría 2 y devuelve la m nueva`; `ilegible: lanza con ilegible`. En la batería del contrato, para el modo directo: `sin conexión al guardar → el error llega y estado.fase === 'sin-conexion'`, y `JSON ilegible → estado.fase === 'error'` (y vuelve a `ok` cuando se arregla el fichero).
- [ ] **Step 2:** `node --test tests/motor/directo.test.mjs tests/motor/almacen-contrato.test.mjs` → FAIL (no existe el módulo; las fases nuevas del directo fallan).
- [ ] **Step 3:** Implementar `directo.js`. Rehacer `directo()` de `almacen.js` sobre `escribirDirecto` (`cambiar` captura `ConflictoDatos` → registra el conflicto como hoy; captura un error de red → `red = false` y lo relanza). En la lectura, un fichero ilegible pone `fase 'error'` en vez de `sin-conexion`.
- [ ] **Step 4:** `npm run pruebas` → PASS.
- [ ] **Step 5:** Commit «Motor: escritura directa común».

### Task 2: Fusión a tres bandas y modo copia

**Files:**
- Create: `app/motor/almacen/fusion.js`
- Modify: `app/motor/almacen/almacen.js` (modo `copia`)
- Test: `tests/motor/fusion.test.mjs`, `tests/motor/almacen-contrato.test.mjs`

**Interfaces:**
- Produces:
  - `fusionar3(base, local, remota, reglas = {}) → { out, conflicts: [{ what, local }] }`: el algoritmo de `vxMerge` (`planificacion/src/js/22-vertice.js:42-77`) sin nada de la PBS. Por cada clave de primer nivel: si `reglas[k]` existe, `{ aMapa(v) → Map, deMapa(mapaFusionado, mapaRemota, mapaLocal) → v, nombre(clave) → texto }`; si no, objeto → por claves (`what = k + ' · ' + subclave`), y en otro caso valor entero (`what = k`). Reglas de cada valor: igual a la base → gana la remota; remota igual a la base o igual a la local → gana la local; si no → conflicto y gana la remota. Las claves que quedan `undefined`/`null` se quitan.
  - Modo `copia`: `abrirAlmacen({ motor: 'documento', modo: 'copia', carpeta, fichero, bloqueo?, copias = 50, copia: { leer() → { contenido, base, revision } | null, escribir({ contenido, base, revision }) }, fusionar(base, local, remota) → { out, conflicts }, extraer(doc) → contenido, envolver(contenido, { revision, actual, ident }) → doc })`.
    Pendiente = `estable(contenido) !== estable(base)` (`estable` de `coleccion.js`). `cambiar()` publica lo pendiente: bloqueo → lee la oficial → si su revisión ≠ la local, `fusionar(base, contenido, extraer(oficial))` → si el resultado es igual a lo publicado, solo actualiza la copia (`revision`, `base`) sin crear revisión → si no, publica `envolver(...)` con `revision + 1` → si el resultado difiere de lo local, `copia.escribir` con él. Conflictos: `normalizarConflicto(modulo, { k: c.what, mia: c.local, por, ts })`.
    Lectura (sondeo): oficial con otra revisión y sin pendientes → `copia.escribir` con lo oficial; con pendientes → `cambiar()`.

- [ ] **Step 1: Tests** `tests/motor/fusion.test.mjs`: `solo cambia la remota → remota`; `solo cambia la local → local`; `las dos igual → sin conflicto`; `las dos distinto → conflicto {what, local} y gana la remota`; `objetos: claves distintas se combinan`; `regla por clave: filas por id y orden de la remota y luego la local`; `una clave borrada en la local y sin cambio en la remota desaparece`. En la batería del contrato, añadir el motor `copia` (copia local en memoria, `fusionar = (b, l, r) => fusionar3(b, l, r)`, documento `{ formato: 'prueba', revision, dash }`) con los seis casos de siempre, y el caso propio `copia: con cambios propios sin publicar, el cambio de otro en otra clave se fusiona`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run pruebas` → PASS.
- [ ] **Step 5:** Commit «Motor: fusión a tres bandas y modo copia».

### Task 3: Ficha, usuarios y proveedores en modo directo

**Files:**
- Modify: `app/motor/proyecto.js` (`guardarFicha`, `modificarRegistro`), `app/motor/proveedores.js` (`guardarProveedores`)
- Create: `tests/motor/fixtures/v2014.mjs` (las tres funciones de escritura tal como están en la 2.0.14, copiadas de `git show da2755e:<fichero>`)
- Test: `tests/motor/compat-documentos.test.mjs`

**Interfaces:**
- Consumes: `escribirDirecto`, `ConflictoDatos` (Task 1).
- Produces: mismas firmas y mismos mensajes que hoy. `guardarProveedores(..., { revisionBase })` → `base: revisionBase` y `mensajeConflicto: 'Otro usuario cambió la lista de proveedores; vuelve a abrirla'`. `modificarRegistro`: `fn` devuelve `undefined` cuando no hay eventos (no escribe).

- [ ] **Step 1: Tests** `compat-documentos.test.mjs`, por cada documento: `alternando 2.0.14 y 2.0.15 no se pierde nada` (cuatro escrituras alternas, la última lectura tiene las cuatro y `revision === 4`), `mismo formato` (claves de primer nivel iguales que con la 2.0.14 y mismos nombres de fichero y bloqueo en la carpeta), y para proveedores `revisionBase antigua → mismo mensaje y no escribe`.
- [ ] **Step 2:** → FAIL en «mismo formato»/alternancia solo si algo cambia; antes de reescribir, comprobar que la prueba pasa con el código de la 2.0.14 en los dos lados (la prueba mide lo que hay que conservar).
- [ ] **Step 3:** Reescribir las tres funciones sobre `escribirDirecto`.
- [ ] **Step 4:** `npm run pruebas` y `node --test --test-concurrency=1 tests/e2e/ajustes-motor.test.mjs tests/e2e/roles.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Motor: ficha, usuarios y proveedores con la escritura directa común».

### Task 4: Contrato: sincronizador propio y sondeo de la página

**Files:**
- Modify: `app/motor/almacen/almacen.js`
- Test: `tests/motor/almacen-contrato.test.mjs`

**Interfaces:**
- Produces:
  - Opción `sincronizador` (modo `operaciones`): una instancia ya creada (p. ej. el `Sincronizador` de Requisitos); si viene, no se crea otra.
  - Opción `sondeoExterno: true`: `iniciar()` no crea sondeo; `almacen.tareaSondeo() → { id: modulo, leer }` para añadirla al sondeo de la página (misma lectura que hace el sondeo propio, con el mismo error que lanza para la espera creciente).

- [ ] **Step 1: Tests**: `operaciones: usa el sincronizador que se le pasa`; para los cuatro modos, `sondeo externo: la tarea detecta el cambio de otro` (un `crearSondeo` en la prueba con `tareaSondeo()`).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run pruebas` → PASS.
- [ ] **Step 5:** Commit «Motor: el almacén se cuelga del sondeo de la página».

### Task 5: Roadmap con el almacén directo

**Files:**
- Modify: `app/modulos/roadmap/js/publico.js` (`guardar` sobre `escribirDirecto`), `app/modulos/roadmap/js/app.js` (`guardarSinPisar`, sondeo `escenario`, zona central)
- Test: `tests/motor/almacen-contrato.test.mjs` (compatibilidad ya existente), `tests/e2e/roadmap.test.mjs`

**Interfaces:**
- Consumes: modo directo (Task 1), `sondeoExterno`/`tareaSondeo` (Task 4), `textoEstado` (2.0.14).
- Produces: `X.alm = abrirAlmacen({ motor: 'documento', modo: 'directo', modulo: 'roadmap', carpeta: <proyecto>/roadmap, fichero: 'roadmap.json', vacio: documentoVacio, copias: 50, sondeoExterno: true })`. `guardarSinPisar(fn)` = `X.alm.cambiar(fn, { base: X.rev })`; si `escrito === false` → el mismo error y la recarga a los 2,5 s que hoy. La tarea `escenario` del sondeo es `X.alm.tareaSondeo()` envuelta: si cambia la revisión y no hay escritura en curso → `location.reload()` (como hoy). La zona central muestra `textoEstado(X.alm.estado)` (estado `solo-lectura` sin rol).

- [ ] **Step 1: Tests**: en `tests/e2e/roadmap.test.mjs`, nuevo caso `Roadmap: si otro guarda mientras tanto, no se pisa y se recarga` (otra sesión guarda con `RM.guardar`; el guardado de la página no escribe; aparece el aviso; tras la recarga se ve lo del otro) y la zona central dice «Sincronizado · r<n>».
- [ ] **Step 2:** → FAIL (la zona central aún dice «Carpeta del proyecto · conectado»).
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run pruebas`; `node --test --test-concurrency=1 tests/e2e/roadmap*.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Roadmap: guarda con el almacén común».

### Task 6: Calificación con la escritura directa, sondeo e indicador comunes

**Files:**
- Modify: `app/modulos/calificacion/js/store.js` (`MotorStore.write`, nuevo `MotorStore.cambiosDeOtros()`), `app/modulos/calificacion/js/vertice.js` (sondeo y zona central)
- Test: `tests/e2e/concurrencia.test.mjs` (existente), `tests/e2e/calificacion-sondeo.test.mjs` (nuevo)

**Interfaces:**
- Consumes: `escribirDirecto` con `version: 'mtime'`, `sangria: 2` (Task 1); `crearSondeo`, `textoEstado`.
- Produces:
  - `MotorStore.write(path, obj, { force })` = `escribirDirecto(..., { base: force ? null : this.mtimes[path] ?? null, version: 'mtime', sangria: 2 })`; `ConflictoDatos` → `ConflictError(path)` (lo que ya trata `app.js`).
  - `MotorStore.cambiosDeOtros() → Promise<string[]>`: rutas leídas cuya `m` ha cambiado, y ficheros de `programas/` nuevos o borrados.
  - En `vertice.js`, un solo `crearSondeo({ intervalo: 6000 })` con las tareas `buzon` (hoy cada 8 s), `usuario` (hoy cada 6 s) y `datos`: si `cambiosDeOtros()` no está vacío → `loadAll()` y repintar, pero si hay un diálogo abierto o el foco en un campo, se espera a que se deje (como `pintarCuandoSePueda` de Roadmap) y la zona central muestra «Cambios de otros: se cargan al terminar». Fuera de eso, la zona central muestra `textoEstado` (`ok`, `solo-lectura`, `sin-conexion` cuando la tarea `datos` falla).

- [ ] **Step 1: Tests** `calificacion-sondeo.test.mjs`: `los cambios de otro programa aparecen solos` (otra sesión cambia el nombre de un programa con el io del motor; en < 15 s se ve en el selector) y `no recarga mientras se escribe` (con el foco en un campo de texto, el cambio no llega; al salir del campo, sí). La prueba de concurrencia existente sigue igual.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run pruebas`; `node --test --test-concurrency=1 tests/e2e/concurrencia.test.mjs tests/e2e/calificacion*.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Calificación: escritura, sondeo e indicador comunes».

### Task 7: Planificación en modo copia

**Files:**
- Modify: `planificacion/src/js/22-vertice.js` (`vxMerge`, `vxPublish`, parte de datos de `vxSync`, `VX.conflictos`), rebuild de `app/modulos/planificacion/index.html`
- Test: `planificacion/tests/proyecto.test.mjs` (existente: fusión por elemento y conflictos), `tests/e2e/planificacion.test.mjs`

**Interfaces:**
- Consumes: `fusionar3` y modo `copia` (Task 2), `sondeoExterno`/`tareaSondeo` (Task 4).
- Produces:
  - `vxMerge(b, l, r)` = `FU.fusionar3(b, l, r, { csv: {...}, nodePlans: {...} })` con las reglas de la PBS (filas del CSV por la primera celda con `PBS_HEADER`; actividades por `nodo + '\u0001' + id`), mismos textos de `what`.
  - `VX.alm = abrirAlmacen({ motor: 'documento', modo: 'copia', modulo: 'planificacion', carpeta: vxDir(), fichero: 'pbs.json', bloqueo: VX_LOCK, copias: 50, sondeoExterno: true, copia: { leer: () => d && { contenido: vxShared(d), base: d.vertice.base ? JSON.parse(d.vertice.base) : null, revision: d.vertice.rev }, escribir: ({ contenido, base, revision }) => vxApply / actualizar rev y base }, fusionar: vxMerge, extraer: o => o.dash, envolver: (dash, { revision }) => ({ formato: VX_FORMATO, version: 1, revision, actualizado, proyecto: VX.proyecto, publicadoPor: {...}, dash }) })`.
  - `vxPublish()` = `VX.alm.cambiar()`; la tarea `pbs` del sondeo hace `vxRegistro()`, `vxProveedores()` y `VX.alm.tareaSondeo().leer()`. `VX.conflictos` pasa a ser `VX.alm.conflictos` (la lista muestra `que`, `por` y `fecha`; «Vaciar la lista» llama a `resolver` de cada uno). El chip toma `VX.alm.estado`. `vxReadOfficial` se queda para el arranque (crear la PBS local).

- [ ] **Step 1: Tests**: los de `planificacion/tests/proyecto.test.mjs` ya fijan lo que se conserva; añadir en él `proyecto: «Vaciar la lista» de conflictos los quita` si no existe.
- [ ] **Step 2:** Pasan con el código actual (fijan el comportamiento); el nuevo, FAIL o PASS según exista ya — anotarlo.
- [ ] **Step 3:** Implementar; `npm run build` en `planificacion/`.
- [ ] **Step 4:** `./run-tests.sh` en `planificacion/`; `npm run pruebas`; `node --test --test-concurrency=1 tests/e2e/planificacion.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Planificación: publica y fusiona con el motor común».

### Task 8: Requisitos por el contrato

**Files:**
- Modify: `app/modulos/requisitos/js/app.js` (arranque del sincronizador, sondeo, cabecera)
- Test: `tests/e2e/requisitos-ajustes.test.mjs`, `tests/e2e/sincronizacion.test.mjs`, `tests/e2e/mensajeria.test.mjs`

**Interfaces:**
- Consumes: opción `sincronizador` y `sondeoExterno` (Task 4).
- Produces: `C.alm = abrirAlmacen({ motor: 'documento', modo: 'operaciones', modulo: 'requisitos', sincronizador: s, sondeoExterno: true, rutaResumen: RQ.rutaResumen(P) })`; `s.arrancarSondeo()` desaparece: su lectura es `C.alm.tareaSondeo()` dentro del sondeo que ya tiene la página (`sondearVV`). La cabecera usa `textoEstado(C.alm.estado)` (con los textos `Sin almacén` y `Falta el JSON oficial` que hoy da `FASE_COMUN`). `publicarResumen()` pasa a `C.alm.publicarResumen(r)`.

- [ ] **Step 1: Tests**: en `tests/e2e/sincronizacion.test.mjs`, `Requisitos: el cambio de otra sesión llega con el sondeo de la página` (otra sesión publica un requisito con el `Sincronizador`; en < 20 s aparece en la lista) y la cabecera dice «Sincronizado · r<n>».
- [ ] **Step 2:** → FAIL o PASS (hoy ya llega por el sondeo propio); si pasa, anotarlo: la prueba fija lo que no debe romperse al quitarlo.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run pruebas`; `node --test --test-concurrency=1 tests/e2e/sincronizacion.test.mjs tests/e2e/mensajeria.test.mjs tests/e2e/matriz.test.mjs` → PASS.
- [ ] **Step 5:** Commit «Requisitos: sincroniza por el contrato común».

### Task 9: Documentación, versión y suites completas

**Files:**
- Modify: `CAMBIOS.md`, `docs/manual-usuario.md` (estado común en todos los documentos; Calificación carga sola los cambios de otros), `app/motor/almacen/almacen.js` (cabecera: el modo `copia` ya existe)

- [ ] **Step 1:** «Sin publicar»: PBS, Roadmap, Calificación, ficha, usuarios y proveedores guardan con el motor común (sin cambios de ficheros, compatible con la 2.0.14); estado común también en Roadmap y Calificación; Calificación carga sola los cambios de otros (sin interrumpir lo que se escribe); en Calificación los mensajes se leen cada 6 s.
- [ ] **Step 2:** `python3 herramientas/manuales.py`; `python3 herramientas/aplicar-csp.py --comprobar`; `npm run pruebas`; `./run-tests.sh` en `planificacion/`; `npm run e2e` en segundo plano → todo PASS.
- [ ] **Step 3:** `node herramientas/subir-version.mjs` (→ 2.0.15), `npm run pruebas`, commit «Versión 2.0.15: motor de datos común (fase 2)», push.
