# Motor de datos común · Fase 3 (2.0.16, colección) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La cola de escritura de V&V (`SYNC.q`/`SYNC.sent`/`drain`) pasa al motor colección; V&V usa el almacén común (`abrirAlmacen` motor `coleccion`), deja sus bucles propios (temporizador de la colección y `setInterval` del vínculo) por un único sondeo común y pinta su chip con el indicador común.

**Architecture:** Nueva `crearCola` (`app/motor/almacen/cola.js`), sin DOM, que escribe en orden, no pierde un valor más nuevo de la misma ruta y, si falla, conserva la operación y reintenta en la siguiente pasada (en vez de descartarla). El modo colección de `abrirAlmacen` la usa: `cambiar()` encola y vacía, `estado.pendientes` es el tamaño de la cola, y `tareaSondeo().leer` vacía la cola y luego lee. `abrirColeccion` (`coleccion.js`) no cambia: mismo formato de sobre, mismos nombres, mismo registro `vertice/conflictos/`.

**Tech Stack:** JS ES modules, `node:test`, Playwright (e2e).

**Spec:** `docs/superpowers/specs/2026-12-05-motor-datos-comun-design.md` (fila 2.0.16 y «Motor colección»).

## Global Constraints

- «Sin tocar ficheros»: sobres `{k, v, por, ts, d}` en `<P>/vv/vertice/<ruta>.json`, nombres con `~3a` por `:`, conflictos en `<P>/vv/vertice/conflictos/<fecha>-<equipo>.json` con la misma forma de registro. Un equipo con 2.0.15 sigue leyendo y escribiendo igual.
- `app/motor/almacen/coleccion.js` no se modifica.
- Desaparecen en V&V: el temporizador propio de la colección (`sondeoMs: DESK.pollMs`), `VINC.poll` (`setInterval` de 5 s) y la cola `SYNC.q`/`drain` con reintentos por códigos de Firestore. Se mantiene el aplazamiento de guardado `SYNC.timer` de `persist()` (no es un bucle de lectura).
- Indicador común: `textoEstado` / `FASES` de `app/motor/interfaz/estado.js`.
- Textos en español; `CAMBIOS.md` «Sin publicar»; versión con `node herramientas/subir-version.mjs`.
- Pruebas: `npm run pruebas`, `npm run e2e` (en segundo plano), `./run-tests.sh` en planificacion, `python3 herramientas/aplicar-csp.py --comprobar`, `python3 herramientas/manuales.py` si cambia el manual.

## Review Focus

1. Escritura con la carpeta caída: el cambio no se pierde (queda pendiente, chip «Sin conexión · N pendientes») y se guarda al volver — Task 1 y Task 2.
2. Cambio local pendiente y cambio de otro sobre el mismo elemento: el sondeo no pisa lo pendiente — Task 2.
3. Equipo con 2.0.15 y equipo con 2.0.16 alternándose en la misma carpeta: sin cambios perdidos, versiones `v` consecutivas, conflicto con el mismo registro — Task 3.
4. Copias de seguridad (06-copias) y eventos de auditoría (34-auditoria) siguen guardándose por la cola nueva — Task 4 (e2e existente de siembra y firmas + prueba nueva).
5. Una sola página con un solo temporizador de lectura para V&V: el cambio de otra sesión llega por el sondeo común — Task 5.

---

### Task 1: Cola de escritura del motor colección

**Files:**
- Create: `app/motor/almacen/cola.js`
- Test: `tests/motor/cola.test.mjs`

**Interfaces:**
- Produces: `crearCola({ escribir, alEscribir?, alCambiar? })` →
  `{ poner(ruta, datos, j?), borrar(ruta), pendiente(ruta), quitar(ruta), rutas(), tamano, ocupada, error, enviados, ultimoOk, vaciar() }`
  - `escribir(ruta, op)`: async; `op` es `{ datos, j }` o `{ borrar: true }`.
  - `poner`: `j` por defecto `estable(datos)` (de `coleccion.js`). `pendiente(ruta)` devuelve la entrada o `undefined`.
  - `enviados`: objeto `ruta → j` de lo último guardado; **nunca se reasigna** (V&V lo usa por referencia).
  - `vaciar()`: secuencial; si ya está vaciando, devuelve la misma promesa. Éxito: quita la entrada solo si sigue siendo la misma, actualiza `enviados` (borrar → `delete`), `error = ''`, `ultimoOk = ISO`, `alEscribir({ op: 'guardar'|'borrar', ruta, ok: true })`. Fallo: conserva la entrada, `error = mensaje`, `alEscribir({ …, ok: false, error })` y termina la pasada (se reintenta en el siguiente `vaciar()`). `alCambiar()` al empezar, tras cada operación y al terminar.

- [ ] **Step 1: Write the failing tests** en `tests/motor/cola.test.mjs`, con un `escribir` falso que registra llamadas:
  - `escribe en orden y vacía; enviados guarda el j` — `poner('a',{x:1})`, `poner('b',{x:2})`, `vaciar()` → llamadas `['a','b']`, `tamano 0`, `enviados.a === estable({x:1})`.
  - `un valor nuevo de la misma ruta durante la escritura no se pierde` — `escribir` de `a` espera a una promesa; mientras, `poner('a',{x:9})`; al terminar, `a` se escribe dos veces y la última con `{x:9}`; `tamano 0`.
  - `un fallo conserva la operación y se reintenta en la siguiente pasada` — primer `escribir` lanza `Error('carpeta caída')` → `tamano 1`, `error === 'carpeta caída'`, `b` no se ha intentado; segundo `vaciar()` → `tamano 0`, `error === ''`.
  - `dos vaciar a la vez comparten la pasada` — nunca hay dos `escribir` simultáneos (contador de en curso ≤ 1) y las dos promesas resuelven.
  - `borrar quita la ruta de enviados` y `alEscribir recibe op, ruta y ok`.
  - `enviados conserva la identidad` — `const e = cola.enviados; …vaciar…; assert.equal(cola.enviados, e)`.

- [ ] **Step 2: Run** `node --test tests/motor/cola.test.mjs` — Expected: FAIL (`Cannot find module …/cola.js`).

- [ ] **Step 3: Implement `crearCola`** en `app/motor/almacen/cola.js` (cabecera de comentario como en los demás ficheros del motor).

- [ ] **Step 4: Run** `node --test tests/motor/cola.test.mjs` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "Motor colección: cola de escritura propia (2.0.16)"`.

### Task 2: El almacén colección escribe por la cola

**Files:**
- Modify: `app/motor/almacen/almacen.js` (función `coleccion(o)` y comentario de cabecera)
- Test: `tests/motor/almacen-contrato.test.mjs`

**Interfaces:**
- Consumes: `crearCola` (Task 1).
- Produces (modo colección):
  - `a.cola` (la cola); `abrirColeccion(..., { pendiente: p => !!a.cola.pendiente(p) })`.
  - `cambiar({ ruta, datos, borrar })` encola (`poner`/`borrar`) y `await a.cola.vaciar()`; no lanza por un fallo de escritura (queda pendiente).
  - `estado.pendientes = cola.tamano`; `estado.fase`: `conflicto` si hay conflictos; si no `sin-conexion` si `errorLectura` o `cola.error`; si no `guardando` si `cola.ocupada || cola.tamano`; si no `ok`. `estado.error` = error de lectura o de cola.
  - `tareaSondeo().leer`: `await cola.vaciar()`, `await c.pollNow()`, `avisar()`; lanza si hay error de lectura o de cola.
  - Opciones nuevas: `alConflicto(registroOriginal)` (se llama además de normalizar, para que el módulo muestre sus conflictos a su manera) y `alEscribir` (se pasa a la cola).
  - `resolver(id)`: además de quitarlo de `a.conflictos`, borra `c.base + '/conflictos/' + nombreFichero(id)` (ignora si no existe).
  - `a.emitir('estado')` también en cada `alCambiar` de la cola.

- [ ] **Step 1: Write the failing tests** (bloque propio del motor colección, reutilizando el `io` simulado y el envoltorio de desconexión que ya usa la prueba «sin conexión y vuelta»):
  - `colección: un cambio con la carpeta caída queda pendiente y se guarda al volver` — caída → `cambiar({ruta:'cosas/a', datos:{n:1}})` resuelve; `estado.pendientes === 1`, `estado.fase === 'sin-conexion'`; vuelta → `await a.tareaSondeo().leer()` → `pendientes === 0`, `fase === 'ok'`, y el sobre de `cosas/a` en la carpeta tiene `d.n === 1`.
  - `colección: lo pendiente no lo pisa el cambio de otro` — con escritura caída, `cambiar` `cosas/a` `{n:1}`; otro almacén escribe `cosas/a` `{n:2}`; con la lectura disponible y la escritura aún caída, `tareaSondeo().leer()` no emite `cambio` con `{n:2}` para `cosas/a`.
  - `colección: alEscribir y alConflicto originales` — `alEscribir` recibe `{op:'guardar', ruta:'cosas/a', ok:true}`; en un conflicto, `alConflicto` recibe un registro con `k`, `suyaPor` y `accion`.
  - `colección: resolver borra el registro de conflictos/` — tras un conflicto, `resolver(id)` deja `a.conflictos` vacío y `io.listar(P+'/vv/vertice/conflictos')` sin ese fichero.

- [ ] **Step 2: Run** `node --test tests/motor/almacen-contrato.test.mjs` — Expected: FAIL en las cuatro nuevas.

- [ ] **Step 3: Implement** en `coleccion(o)` de `almacen.js`. El simulador de desconexión puede afectar solo a escrituras (`escribir`/`borrar`) o a todo: si el existente no permite separar, añadir al envoltorio de la prueba un interruptor para escrituras.

- [ ] **Step 4: Run** `npm run pruebas` — Expected: PASS (las baterías de contrato existentes siguen verdes).

- [ ] **Step 5: Commit** `git commit -m "Almacén colección: escribe por la cola del motor; pendientes, sin conexión y vuelta (2.0.16)"`.

### Task 3: Compatibilidad con 2.0.15

**Files:**
- Create: `tests/motor/fixtures/v2015/coleccion.js` (copia íntegra de `app/motor/almacen/coleccion.js` en 76aab7f; sin imports que reescribir)
- Create: `tests/motor/compat-coleccion.test.mjs`

**Interfaces:**
- Consumes: `abrirAlmacen` motor `coleccion` (Task 2); `abrirColeccion` de la copia 2.0.15.

- [ ] **Step 1: Write the tests** (misma carpeta `IoSimulado` compartida; el equipo 2.0.15 escribe como V&V 2.0.15: `doc(p).set` tras leer):
  - `2.0.15 y 2.0.16 alternándose: sin cambios perdidos` — 2.0.16 crea `cosas/a`, 2.0.15 lo lee y cambia, 2.0.16 sondea y cambia, 2.0.15 sondea y lee el último; al final `d` es el último valor y `v === 3`.
  - `el sobre escrito por 2.0.16 es el mismo que el de 2.0.15` — mismas claves `['d','k','por','ts','v']`, mismo nombre de fichero para una ruta con `:` (`~3a`).
  - `un conflicto de 2.0.16 queda en conflictos/ con el registro de 2.0.15` — ambos parten de `v1`, 2.0.15 escribe primero, 2.0.16 escribe después → fichero en `vertice/conflictos/` con claves `['accion','k','mia','por','suya','suyaPor','suyaTs','ts']` y la carpeta conserva el valor de 2.0.15.

- [ ] **Step 2: Run** `node --test tests/motor/compat-coleccion.test.mjs` — Expected: PASS (es prueba de compatibilidad sobre código ya escrito: si falla, el fallo es de Task 2; depurar ahí).

- [ ] **Step 3: Commit** `git commit -m "Pruebas: compatibilidad del motor colección con 2.0.15"`.

### Task 4: V&V escribe por el almacén común y usa el indicador común

**Files:**
- Modify: `app/modulos/vv/js/enlace-motor.js` (exportar `abrirAlmacen`, `crearSondeo`, `textoEstado` en `VINCULO`)
- Modify: `app/modulos/vv/js/41-escritorio.js` (`connectFolder`, `deskDismiss`, panel)
- Modify: `app/modulos/vv/js/40-sync.js` (`SYNC`, `syncProject`, `drain`, `setSt`, `listenProject`, `useDB`)
- Modify: `app/modulos/vv/js/06-copias.js`, `app/modulos/vv/js/34-auditoria.js`, `app/modulos/vv/js/09-gestion.js`, `app/modulos/vv/js/44-acciones.js`
- Test: `tests/e2e/vv-sincronizacion.test.mjs` (nuevo)

**Interfaces:**
- Consumes: almacén colección (Task 2).
- Produces:
  - `DESK.alm = V.abrirAlmacen({ io, P, modulo: 'vv', ident: { cuenta: DESK.who, equipo: DESK.client }, motor: 'coleccion', carpeta: root, sondeoExterno: true, alConflicto: r => { DESK.conflicts.unshift(r); deskConflictToast(r); }, alEscribir: ({op, ruta, ok, error}) => syncLog(op, ruta, ok, error) })`; `await DESK.alm.iniciar()`; `alm.on('estado', …)` actualiza `DESK.err` (`deskErrText`), `DESK.copies` (`alm.coleccion.estado.copias`) y llama a `setSt()`.
  - `SYNC.db = DESK.alm.leer()`; `SYNC.cola = DESK.alm.cola`; `SYNC.sent = SYNC.cola.enviados` (alias por referencia; las lecturas y borrados de `SYNC.sent` en `listenProject`/`useDB`/09-gestion siguen igual). `SYNC.q` desaparece.
  - `drain()` = `SYNC.cola ? SYNC.cola.vaciar().then(setSt) : Promise.resolve()` (se conserva el nombre: lo llaman otros ficheros). Sin reintentos por códigos.
  - `syncProject`: `prevJ` con `SYNC.cola.pendiente(p)` (`borrar` → `null`, si no `.j`); encola con `SYNC.cola.poner(p, b, j)` / `SYNC.cola.borrar(p)`.
  - 06-copias y 34-auditoria: `SYNC.cola.poner(ruta, cuerpo, j)` en vez de `SYNC.q.set`; 09-gestion: pendientes de `SYNC.cola.rutas()`, «escribiendo ahora» de `SYNC.cola.ocupada`, último guardado de `SYNC.cola.ultimoOk`, al eliminar un proyecto `SYNC.cola.quitar(p)` por cada ruta suya.
  - `vvEstado()` en 40-sync → `{ fase, texto, h, error }`, única fuente del chip `#syncst` y del modal de sincronización:
    - modo local (`SYNC.mode !== 'db'`): textos y colores actuales;
    - `DESK.err` → `{fase:'sin-conexion', error: DESK.err}`; `SYNC.err` → `{fase:'error', texto: SYNC.err}`; `SYNC.loading` → `{fase:'inicio', texto:'Cargando…'}`; si no `DESK.alm.estado` con `conflictos: DESK.conflicts.length`;
    - texto = `textoEstado(...)`; color `h` por fase: `ok` verde · `inicio`/`guardando`/`pendiente` azul · `conflicto` ámbar · `sin-conexion`/`error` rojo.
  - `deskDismiss(id)` llama a `DESK.alm.resolver(id)` (que borra el fichero) en vez de borrarlo a mano.
  - `pendiente: p => SYNC.q.has(p)` desaparece de 41 (lo pone el almacén).

- [ ] **Step 1: Write the failing e2e** `tests/e2e/vv-sincronizacion.test.mjs` (mismo arranque `abrirVV` que vv-flujos):
  - `V&V: escribe por la cola del motor y el chip usa el indicador común` — tras cargar, `#syncst` contiene `Sincronizado` y tiene clase `h-verde`; `SYNC.cola` existe y `SYNC.q` es `undefined`; cambiar el nombre de una actividad (`V.S.ensayos[0].nombre = 'X-cola'; V.markDirty(); V.persist()`) → se espera a que el sobre de esa actividad en la carpeta (`SYNC.db.collection(base+'/ensayos').get()`) tenga `nombre === 'X-cola'` y `SYNC.cola.tamano === 0`.
  - `V&V: una copia de seguridad y un evento de auditoría se guardan por la cola` — `V.backupProject(V.S, 'prueba')` → aparece un documento en `<base>/copias`; el cambio anterior deja un evento en `<base>/eventos`.

- [ ] **Step 2: Run** `node --test tests/e2e/vv-sincronizacion.test.mjs` — Expected: FAIL (`SYNC.cola` no existe; el chip dice «Carpeta del proyecto · sincronizado»).

- [ ] **Step 3: Implement** los cambios de V&V listados en Interfaces. Buscar con `grep -n "SYNC\.q\b\|SYNC\.busy\|SYNC\.lastOk\|drain(" app/modulos/vv/js` que no quede ningún uso de la cola antigua.

- [ ] **Step 4: Run** `node --test tests/e2e/vv-sincronizacion.test.mjs tests/e2e/vv-flujos.test.mjs tests/e2e/vv-manejadores.test.mjs tests/e2e/vv-plantillas.test.mjs` y `npm run pruebas` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "V&V: escribe por la cola del motor colección y usa el indicador común (2.0.16)"`.

### Task 5: V&V con un único sondeo común

**Files:**
- Modify: `app/modulos/vv/js/41-escritorio.js` (crear el sondeo tras `iniciar()` del almacén)
- Modify: `app/modulos/vv/js/42-vinculo.js` (`vincSondeo`)
- Test: `tests/e2e/vv-sincronizacion.test.mjs`

**Interfaces:**
- Consumes: `DESK.alm.tareaSondeo()` (Task 2), `V.crearSondeo` (Task 4).
- Produces:
  - `SYNC.sondeo = V.crearSondeo({ intervalo: DESK.pollMs, tareas: [{ ...DESK.alm.tareaSondeo(), intervalo: DESK.pollMs }, { id: 'vinculo', intervalo: 5000, leer: () => vincOn() ? vincSync() : undefined }] })`; `await SYNC.sondeo.iniciar()` en `connectFolder` (una sola vez por página; si ya existe, no se crea otro).
  - `vincSondeo()` ya no crea `setInterval`: si `SYNC.sondeo` existe no hace nada (el vínculo ya es tarea del sondeo); `VINC.poll` desaparece.
  - El panel de la carpeta sigue diciendo «se comprueba cada 3 s» (`DESK.pollMs`).

- [ ] **Step 1: Write the failing e2e** en `tests/e2e/vv-sincronizacion.test.mjs`:
  - `V&V: un solo sondeo; el cambio de otra sesión llega por él` — `SYNC.sondeo` existe y `SYNC.sondeo.estado('vv')` y `SYNC.sondeo.estado('vinculo')` no son `null`; `VINC.poll` es `undefined`; se escribe directamente en la carpeta (con `abrirColeccion` sobre el mismo `io`, como otra sesión) el sobre de `<base>/ensayos/<id>` con `nombre: 'De otra sesión'` → en ≤ 10 s `V.S.ensayos` lo refleja.

- [ ] **Step 2: Run** `node --test tests/e2e/vv-sincronizacion.test.mjs` — Expected: FAIL (`SYNC.sondeo` no existe).

- [ ] **Step 3: Implement** según Interfaces.

- [ ] **Step 4: Run** `node --test tests/e2e/vv-sincronizacion.test.mjs tests/e2e/sincronizacion.test.mjs tests/e2e/vv-flujos.test.mjs` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "V&V: un único sondeo común (colección y vínculo); sin bucles propios (2.0.16)"`.

### Task 6: Documentación, versión y suites

**Files:**
- Modify: `CAMBIOS.md` («Sin publicar»: cola de V&V en el motor; un cambio que no se pudo guardar queda pendiente y se reintenta en vez de perderse; indicador común en V&V; un solo sondeo), `docs/manual-usuario.md` (estado de sincronización de V&V, si describe el chip), `docs/superpowers/specs/2026-12-05-motor-datos-comun-design.md` (tabla de la situación actual: fila V&V)
- Version: `node herramientas/subir-version.mjs` → 2.0.16

- [ ] **Step 1:** Actualizar los textos; `python3 herramientas/manuales.py` si cambia el manual.
- [ ] **Step 2: Run** `npm run pruebas`, `./run-tests.sh` (planificacion), `python3 herramientas/aplicar-csp.py --comprobar`, y `npm run e2e` en segundo plano — Expected: todo verde.
- [ ] **Step 3:** `node herramientas/subir-version.mjs`; `npm run pruebas` (comprueba `version.test.mjs`).
- [ ] **Step 4: Commit y push** `git commit -m "Versión 2.0.16: motor colección (cola de V&V) y V&V en el contrato común"`; `git push -u origin main`.
