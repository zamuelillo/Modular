# Planificación: tipos de dependencia, tramos y línea base · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Planificación con las cuatro relaciones (FI, II, FF, IF) y sus líneas, dependencias arrastrando y entre cualquier nodo, tareas divididas en tramos con nombre y enlazables, línea base a media altura con columna de desvío y fecha límite por actividad.

**Architecture:** Todo vive en las actividades de `nodePlans` (JSON de la PBS, ya compartido y fusionado por actividad). El motor `schedule()` pasa a trabajar con restricciones por tipo y con tramos; el Gantt (`10-gantt.js`) pinta tramos, líneas por tipo, asas, límite y línea base; la ficha de actividad (`15-…`) edita todo. Las líneas base se publican con la PBS (regla de fusión por id); la que se compara es local a cada equipo.

**Tech Stack:** JS en `planificacion/src/js/*.js` (se compila a `app/modulos/planificacion/index.html` con `npm run build` en `planificacion/`), pruebas Playwright + `node:test` en `planificacion/tests/`.

**Spec:** `docs/superpowers/specs/2026-12-05-planificacion-dependencias-tramos-design.md`

## Global Constraints

- Tipos: `'FI' | 'II' | 'FF' | 'IF'`; dependencia sin `tipo` = `'FI'` (lo existente no cambia de fechas).
- Modelo: `pred: [{ id, lag, tipo?, de?, a? }]` · `tramos: [{ id, nombre, dur, hueco }]` (≥ 2; `dur` ≥ 1; primer `hueco` 0) · `dur` de la actividad = Σ(hueco + dur) · `limite: 'AAAA-MM-DD'` · `cur().lineasBase: [{ id, nombre, fecha, por, items: { <id>: { s, e, tramos?: [[s, e]] } } }]` · `cur().lineaBaseActiva` local (en `VX_LOCAL`).
- CSV Predecessors: `ID`, `ID:desfase` (FI) o `ID:desfase:TIPO`; al leer se aceptan también FS/SS/FF/SF. Los enlaces a tramos no van al CSV.
- MS Project `<Type>`: 0 FF, 1 FS, 2 SF, 3 SS.
- Línea base activa: la fila mantiene su altura; barra actual `top-2 h-2`, barra de línea base `top-4 h-2` (sin línea base, `top-2 h-4` como hoy).
- Economía fuera de alcance.
- Tras editar `planificacion/src/js` → `npm run build` en `planificacion/`. Prueba suelta: `cd planificacion && node tools/build.mjs && node tools/build-app.mjs && cp dist/pbs-dashboard.offline.html tests/.build/app.html && node --test tests/<fichero>.test.mjs`. Suite: `./run-tests.sh`.
- Reglas del repositorio: CAMBIOS.md «Sin publicar», versión con `node herramientas/subir-version.mjs` al cerrar, `npm run pruebas`, `npm run e2e`, `python3 herramientas/aplicar-csp.py --comprobar`, `python3 herramientas/manuales.py` si cambia el manual.

## Review Focus

1. Dependencias circulares con los tipos nuevos (A II B y B II A, o FF en bucle) → se rechazan como hoy («crean una dependencia circular») — Task 4.
2. Un enlace `de`/`a` que apunta a un tramo que ya no existe (se quitó el tramo o se deshizo la división) → cuenta como enlace a la tarea entera, sin errores — Task 2.
3. Línea base con actividades borradas o nuevas → las nuevas salen «nueva» sin barra inferior; las borradas no rompen nada — Task 7.
4. PBS de antes (sin `tipo`, sin `tramos`) → mismas fechas, holguras y camino crítico que hoy — Task 1.
5. Dos equipos guardan cada uno una línea base a la vez → se conservan las dos (fusión por id), no gana una sola — Task 7.

---

### Task 1: Motor · cuatro tipos de relación

**Files:**
- Modify: `planificacion/src/js/08-motor-planificacion.js` (`schedule`, pasadas hacia delante y atrás)
- Test: `planificacion/tests/dependencias.test.mjs` (nuevo; mismo arranque que `logic.test.mjs`: `openApp`, `fresh()` con `mini.csv`, `ev`)

**Interfaces:**
- Produces: `TIPOS_DEP = ['FI', 'II', 'FF', 'IF']`; `tipoDep(p) → 'FI'|'II'|'FF'|'IF'` (ausente → `'FI'`; acepta FS/SS/SF y los normaliza); `schedule(plan)` con la misma forma de resultado (`res[id] = { es, ef, s, e, slack, crit, … }`).

- [ ] **Step 1: Write the failing tests** (en `mini.csv`, C1-T2 va del 2027-01-18 al 2027-02-26; C2-T1 dura 10 días hábiles; en cada caso `it = nodeItems('C2').find(i => i.id === 'C2-T1')`):
  - `II con desfase 2: la sucesora empieza 2 días hábiles después del inicio de la predecesora` — `it.start='2027-01-04'; it.pred=[{id:'C1-T2',lag:2,tipo:'II'}]` → inicio `2027-01-20`.
  - `FF: la sucesora acaba con la predecesora` — `it.start='2027-01-04'; tipo:'FF', lag 0` → inicio `2027-02-15`, último día `2027-02-26`.
  - `IF: la sucesora acaba cuando empieza la predecesora` — `it.start='2026-12-01'; tipo:'IF'` → `2027-01-04` a `2027-01-15`.
  - `FF encadena el camino crítico` — `it.start=''; tipo:'FF'` → `res['C1-T2'].crit && res['C2-T1'].crit`.
  - `sin tipo es fin-inicio (PBS de antes)` — mismo resultado que con `tipo:'FI'` en fechas, `slack` y `crit` de todas las actividades.
  - `tipoDep acepta las formas inglesas` — `tipoDep({tipo:'SS'}) === 'II'`, `'SF'→'IF'`, `'FS'→'FI'`, `{}`→`'FI'`.

- [ ] **Step 2: Run** la prueba suelta de `dependencias.test.mjs` — Expected: FAIL (II/FF/IF calculan como fin-inicio; `tipoDep` no existe).

- [ ] **Step 3: Implement** en `schedule`: cada dependencia da una cota sobre el inicio de la sucesora según el tipo, con índices de día hábil (`ef` exclusivo, como hoy):
  FI `es ≥ ef' + lag` · II `es ≥ es' + lag` · FF `es ≥ ef' + lag − dur` · IF `es ≥ es' + lag − dur`. El ajuste actual de hito tras tarea (`−1`) se aplica a los tipos que parten del fin de una tarea (FI, FF). La pasada hacia atrás invierte las mismas restricciones (para cada sucesora, la cota sobre el fin tardío de la predecesora).

- [ ] **Step 4: Run** la prueba suelta y `logic.test.mjs` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: relaciones FI, II, FF e IF en el cálculo"`.

### Task 2: Motor · tramos

**Files:**
- Modify: `planificacion/src/js/08-motor-planificacion.js` (`schedule`, `resInfo`, `itemToTask`)
- Test: `planificacion/tests/dependencias.test.mjs`

**Interfaces:**
- Consumes: `tipoDep` (Task 1).
- Produces: `tramosDe(it) → [{ id, nombre, dur, hueco }] | null` (null si < 2); `aplicarTramos(it, tramos)` (guarda `tramos` o los quita si < 2, y fija `it.dur = Σ(hueco + dur)`); en `schedule`, `res[id].tramos = [{ id, nombre, es, ef, s, e }]` cuando hay tramos (`es`/`ef` de la actividad = primer/último tramo).

- [ ] **Step 1: Write the failing tests** (C2-T1, Luis):
  - `tramos: hueco mínimo entre tramos` — `it.start='2027-03-01'; aplicarTramos(it,[{id:'t1',nombre:'Diseño',dur:3,hueco:0},{id:'t2',nombre:'Pruebas',dur:2,hueco:5}])` → `it.dur === 10`; tramo 1 `2027-03-01…2027-03-03`, tramo 2 `2027-03-11…2027-03-12`.
  - `un enlace a un tramo lo retrasa sin mover los anteriores` — `it.start='2027-02-01'`, mismos tramos, `it.pred=[{id:'C1-T2',lag:0,tipo:'FI',a:'t2'}]` → tramo 1 `2027-02-01…2027-02-03`, tramo 2 `2027-03-01…2027-03-02`.
  - `un enlace desde un tramo` — `nodeItems('C3').push({id:'A9',type:'task',name:'Retrofit pieza',start:'',dur:2,pred:[{id:'C2-T1',lag:0,tipo:'FI',de:'t1'}],res:[],alloc:{}})` con C2-T1 desde `2027-02-01` → A9 empieza `2027-02-04`.
  - `la carga de recursos cuenta solo los días de tramo` — Luis en C2-T1 con los tramos del primer caso: días con carga = 5.
  - `un enlace a un tramo que ya no existe cuenta como a la tarea entera` — `a:'t9'` → mismo resultado que sin `a`.
  - `quitar hasta un tramo deshace la división` — `aplicarTramos(it,[{id:'t1',nombre:'X',dur:4,hueco:0}])` → `!it.tramos && it.dur === 4`.

- [ ] **Step 2: Run** la prueba suelta — Expected: FAIL (`aplicarTramos` no existe).

- [ ] **Step 3: Implement**: con tramos, cada tramo empieza en `max(ef del anterior + hueco, cotas de los enlaces con a = su id)`; los enlaces sin `a` actúan sobre el primer tramo (tipos que fijan inicio) o el último (FF/IF, restando su duración); los enlaces con `de` toman `es`/`ef` de ese tramo de la predecesora. `resInfo` recorre solo los días de cada tramo. `itemToTask` sigue usando `it.dur` (el intervalo mínimo).

- [ ] **Step 4: Run** la prueba suelta y `logic.test.mjs` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: tareas divididas en tramos con nombre y enlazables"`.

### Task 3: Dependencias entre cualquier actividad de la PBS

**Files:**
- Modify: `planificacion/src/js/15-actividades-y-generar-plan.js` (`predList`, `analizarProject`), `planificacion/src/js/08-motor-planificacion.js` (`moverActividad`)
- Test: `planificacion/tests/dependencias.test.mjs`, `planificacion/tests/importacion.test.mjs`

**Interfaces:**
- Produces: `predList(nodeId, it)` lista todas las actividades salvo `it`, agrupadas por nodo en el orden del árbol, con buscador `#ac-pbus` (filtra por nombre o id).

- [ ] **Step 1: Write the failing tests**:
  - `la ficha ofrece predecesoras de cualquier nodo` — `openAct(null,'task','C3')` → `actCtx.others` incluye `'C1-T1'`.
  - `mover una actividad a otro nodo conserva sus dependencias` — `C2-T1.pred=[{id:'C1-T2',lag:0}]`; `moverActividad('C2-T1', <fila de C3>, …)` → `pred` sigue con `C1-T2`.
  - (importación) `MS Project: una dependencia con una tarea de otro nodo se conserva` — en el XML de prueba de `importacion.test.mjs`, un enlace entre tareas de nodos no emparentados → aparece en `pred`, sin el aviso «no está en su nodo ni en el superior».

- [ ] **Step 2: Run** las pruebas sueltas — Expected: FAIL.

- [ ] **Step 3: Implement**: quitar el filtro `allowed` de `predList` (texto vacío: «No hay otras actividades.»), el bloque «Predecesoras que dejan de valer al cambiar de nodo» de `moverActividad` (y su parte del aviso) y la condición de nodo en `analizarProject`.

- [ ] **Step 4: Run** las pruebas sueltas — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: dependencias entre cualquier actividad de la PBS"`.

### Task 4: Ficha de actividad · tipo, desfase, tramos y fecha límite

**Files:**
- Modify: `planificacion/src/js/15-actividades-y-generar-plan.js` (`openAct`, `predList`, `saveAct`)
- Test: `planificacion/tests/dependencias.test.mjs`

**Interfaces:**
- Consumes: `TIPOS_DEP`, `tipoDep` (Task 1); `tramosDe`, `aplicarTramos` (Task 2).
- Produces: campos de la ficha: por predecesora `k` → `#ap-k` (marcada), `#at-k` (tipo), `#al-k` (desfase), `#ad-k` (tramo de la predecesora, solo si tiene tramos), `#aa2-k` (aplica al tramo propio, solo si la actividad tiene tramos); tramos → `#tr-n-k`, `#tr-d-k`, `#tr-h-k`, botones `dividirTramos()`, `anadirTramo()`, `quitarTramo(k)`; `#ac-lim` (fecha límite).

- [ ] **Step 1: Write the failing tests** (rellenando la ficha y llamando a `saveAct()`):
  - `la ficha guarda tipo y desfase` — en C2-T1 marcar C1-T2 con `II` y `3` → `pred` = `[{id:'C1-T2',lag:3,tipo:'II'}]` (FI se guarda sin `tipo`).
  - `dividir en tramos desde la ficha` — `dividirTramos()` crea 2 tramos que suman la duración; tras rellenar `Diseño/3/0`, `Pruebas/2/5` y guardar → `it.tramos` con esos valores e `it.dur === 10`.
  - `la fecha límite se guarda` — `#ac-lim = '2027-03-05'` → `it.limite === '2027-03-05'`; vacía → sin `limite`.
  - `II en bucle se rechaza como circular` — A II B guardada; en B marcar A con II → `#act-err` contiene «circular» y no cambia nada.

- [ ] **Step 2: Run** la prueba suelta — Expected: FAIL.

- [ ] **Step 3: Implement** los campos (estilo de la ficha actual) y su lectura en `saveAct` (llamar a `aplicarTramos` antes de comprobar ciclos con `schedule`).

- [ ] **Step 4: Run** la prueba suelta — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: la ficha edita tipo de relación, tramos y fecha límite"`.

### Task 5: Gantt · tramos, líneas por tipo y fecha límite

**Files:**
- Modify: `planificacion/src/js/10-gantt.js`, `planificacion/src/js/18-validacion.js`
- Test: `planificacion/tests/dependencias.test.mjs`

**Interfaces:**
- Consumes: `res[id].tramos` (Task 2), `tipoDep` (Task 1).
- Produces: en la fila `[data-fila="a:<id>"]`, un elemento `[data-tramo="<idTramo>"]` por tramo (con `title` = nombre y fechas); cada línea es `<g data-dep="<pred>><succ>" data-tipo="II" data-sale="inicio|fin" data-llega="inicio|fin">`; marca `[data-limite]` (clase roja `bg-red-500` si el fin calculado supera `limite`).

- [ ] **Step 1: Write the failing tests** (tras `renderPlan()` con la vista Gantt):
  - `una tarea con tramos se dibuja con un bloque por tramo` — 2 `[data-tramo]` en la fila de C2-T1.
  - `las líneas salen y llegan por el extremo de su tipo` — dependencias II, FF, IF y FI → `data-sale`/`data-llega` = `inicio/inicio`, `fin/fin`, `inicio/fin`, `fin/inicio`.
  - `la fecha límite sobrepasada se marca y la validación avisa` — `limite` anterior al fin → `[data-limite].bg-red-500` y la validación incluye un aviso con el nombre de la actividad y «fecha límite».

- [ ] **Step 2: Run** la prueba suelta — Expected: FAIL.

- [ ] **Step 3: Implement**: tramos dentro de la barra (el avance se reparte sobre los días de tramo); trazado en codo desde el extremo de salida al de llegada (con un pequeño desvío si el destino queda a la izquierda del origen); rojo si las dos son críticas; rombo de límite.

- [ ] **Step 4: Run** la prueba suelta y `./run-tests.sh` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: Gantt con tramos, líneas según el tipo y fecha límite"`.

### Task 6: Crear dependencias arrastrando

**Files:**
- Modify: `planificacion/src/js/10-gantt.js` (asas), `planificacion/src/js/08-motor-planificacion.js` (gestor de arrastre)
- Test: `planificacion/tests/dependencias.test.mjs`

**Interfaces:**
- Produces: asas `[data-asa="inicio|fin"][data-id]` en cada barra de actividad (solo en modo edición, visibles al pasar el ratón); `crearDependencia(desdeId, extremoDesde, haciaId, extremoHacia) → { ok, error? }` — tipo: fin→inicio FI, inicio→inicio II, fin→fin FF, inicio→fin IF; no duplica, rechaza ciclos (toast «crearía una dependencia circular»), guarda con `dbSave()` / `commitTaskEdits()` como la ficha.

- [ ] **Step 1: Write the failing tests**:
  - `crearDependencia deduce el tipo de los extremos` — `('C1-T2','inicio','C2-T1','fin')` → `C2-T1.pred` contiene `{id:'C1-T2',lag:0,tipo:'IF'}`.
  - `crearDependencia rechaza ciclos` → `{ ok:false }` y `pred` sin cambios.
  - `arrastrar del asa de fin a la barra de otra actividad crea FI` — con `page.mouse` desde `[data-id="C1-T1"][data-asa="fin"]` al asa de inicio de C2-T1.

- [ ] **Step 2: Run** la prueba suelta — Expected: FAIL.

- [ ] **Step 3: Implement**: el `pointerdown` sobre un asa no inicia el arrastre de mover; muestra una línea provisional y al soltar sobre un asa (o la mitad izquierda/derecha de una barra = inicio/fin) llama a `crearDependencia`.

- [ ] **Step 4: Run** la prueba suelta — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: crear dependencias arrastrando entre barras"`.

### Task 7: Línea base

**Files:**
- Modify: `planificacion/src/js/10-gantt.js` (menú, media altura, columna Desvío), `planificacion/src/js/08-motor-planificacion.js` (guardar/elegir/borrar), `planificacion/src/js/22-vertice.js` (`VX_LOCAL`, `VX_REGLAS`)
- Test: `planificacion/tests/dependencias.test.mjs`, `planificacion/tests/proyecto.test.mjs`

**Interfaces:**
- Produces: `guardarLineaBase(nombre) → id` (fechas calculadas por `schedule`; `por` = usuario actual o «este equipo»); `elegirLineaBase(id | '')`; `borrarLineaBase(id)`; `desvioDe(itemId) → number | 'nueva'` (días hábiles: fin actual − fin de la línea base); en el Gantt `[data-lb="<id>"]` (barra inferior) y `[data-desvio]`; `VX_LOCAL` incluye `'lineaBaseActiva'`; `VX_REGLAS.lineasBase` fusiona por `id`.

- [ ] **Step 1: Write the failing tests**:
  - `guardar una línea base y verla a media altura` — sin línea base la barra de C2-T1 tiene `h-4`; tras `elegirLineaBase(guardarLineaBase('Aprobada'))` la barra actual tiene `h-2`/`top-2`, hay `[data-lb]` con `h-2`/`top-4` y la fila sigue con `h-8`.
  - `el desvío cuenta días hábiles de retraso` — tras guardar, retrasar C2-T1 3 días hábiles → `desvioDe('C2-T1') === 3` y `[data-desvio]` dice `+3`.
  - `actividades nuevas o borradas tras la línea base` — una nueva → `'nueva'` sin `[data-lb]`; borrar otra no da errores.
  - `borrar la línea base activa vuelve a la barra entera`.
  - (proyecto) `las líneas base viajan con la PBS; la elegida no` — `pbs.json` incluye `dash.lineasBase` y no `lineaBaseActiva`.
  - (proyecto) `dos equipos guardan cada uno una línea base a la vez: quedan las dos`.

- [ ] **Step 2: Run** las pruebas sueltas — Expected: FAIL.

- [ ] **Step 3: Implement**: menú «Línea base» en la cabecera del Gantt (Guardar…, lista con la activa marcada y «Ninguna», Borrar); guardar y borrar solo si se puede publicar la PBS (fuera de Vértice, siempre); columna «Desvío» junto al nombre (verde ≤ 0, rojo > 0, gris «nueva»).

- [ ] **Step 4: Run** las pruebas sueltas y `./run-tests.sh` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: línea base a media altura con columna de desvío"`.

### Task 8: CSV y MS Project con los cuatro tipos

**Files:**
- Modify: `planificacion/src/js/02-csv-y-calculo-pbs.js` (lectura de Predecessors, `predOut`), `planificacion/src/js/08-motor-planificacion.js` (`syncTaskPlan`), `planificacion/src/js/15-actividades-y-generar-plan.js` (CSV de actividades, exportación MSPDI, `analizarProject`)
- Test: `planificacion/tests/importacion.test.mjs`, `planificacion/tests/logic.test.mjs`

**Interfaces:**
- Consumes: `tipoDep` (Task 1), `tramosDe` (Task 2).
- Produces: `predOut(pred)` → `ID`, `ID:lag`, `ID:lag:TIPO` (TIPO solo si no es FI; `lag` 0 se escribe si hace falta el tipo: `ID:0:II`); la lectura acepta `ID:lag:TIPO` con TIPO en FI/II/FF/IF/FS/SS/SF.

- [ ] **Step 1: Write the failing tests**:
  - `CSV: ida y vuelta con los cuatro tipos` — `C2-T1` con `C1-T2:2:II|C1-T1:0:FF` → exportar y volver a cargar deja los mismos `pred`.
  - `CSV: Predecessors en inglés` — `C1-T2:1:SS` se lee como `{lag:1,tipo:'II'}`.
  - `MS Project: exporta el tipo` — un enlace FF sale con `<Type>0</Type>`, II con `3`, IF con `2`, FI con `1`.
  - `MS Project: importa los cuatro tipos sin convertir` — sin avisos de conversión; `pred` con `tipo` correcto y el desfase original.
  - `MS Project: una tarea con tramos sale entera y con los tramos en las notas`.

- [ ] **Step 2: Run** las pruebas sueltas — Expected: FAIL.

- [ ] **Step 3: Implement** según Interfaces; quitar las conversiones de `analizarProject`.

- [ ] **Step 4: Run** las pruebas sueltas y `./run-tests.sh` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Planificación: CSV y MS Project con los cuatro tipos de relación"`.

### Task 9: Manual, CAMBIOS, versión y suites

**Files:**
- Modify: `planificacion/src/js/20-manual.js` (manual de la app: dependencias, tramos, línea base, fecha límite), `docs/manual-usuario.md` (sección de Planificación), `CAMBIOS.md` («Sin publicar», incluido el aviso de actualizar todos los equipos a la vez)

- [ ] **Step 1:** Textos; `python3 herramientas/manuales.py`; `npm run build` en `planificacion/`.
- [ ] **Step 2: Run** `./run-tests.sh` (planificacion), `npm run pruebas`, `python3 herramientas/aplicar-csp.py --comprobar` y `npm run e2e` en segundo plano — Expected: todo verde.
- [ ] **Step 3:** `node herramientas/subir-version.mjs` (2.0.18); `npm run pruebas`.
- [ ] **Step 4: Commit y push** `git commit -m "Versión 2.0.18: Planificación con tipos de dependencia, tramos y línea base"`; `git push origin main`.
