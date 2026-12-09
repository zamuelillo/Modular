# Roadmap: crear elementos desde los otros módulos — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En Datos de Roadmap, «Añadir desde…» crea nodos, ensayos, capacidades e hitos a partir de la PBS, V&V, Requisitos y Calificación. Las filas pasan por el borrador; al aplicar se crean las trazas y la foto del origen, y se avisa cuando el origen cambia.

**Architecture:**
- Un módulo puro nuevo, `app/modulos/roadmap/js/origenes.js`, hace el mapeo origen→fila, los ids libres y la detección de cambios. Se expone como `window.ORIGENES`, igual que `window.ITERACIONES`, porque `sinermap.js` es un script clásico.
- `app.js` lee los módulos de origen y guarda fotos y trazas. Lo expone en `window.ROADMAP`.
- `sinermap.js` pinta el botón, el panel y los avisos, y mete filas en `ui.draft`.

**Tech Stack:** JS sin dependencias, `node:test`, Playwright (`tests/e2e/entorno.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-09-roadmap-desde-modulos-design.md`

## Global Constraints

- Nada se crea en el escenario sin pasar por `ui.draft`, `validate()` y **Aplicar**.
- Un aviso de cambio nunca modifica Roadmap sin «Actualizar» o «Mantener».
- No se duplica un elemento ya en Roadmap.
- Botón y avisos solo con `puedeEditar()`.
- Todo texto de otro módulo se escapa con `esc()`.
- Los otros módulos no cambian, salvo que `nodos()` de `planificacion/js/publico.js` devuelve también `trl`.
- Las fotos van en `roadmap.json` como `origenes: { "<tabla>/<id>": { ref, campos, fecha } }`, fuera del escenario y con `guardarSinPisar`.
- Motivo de la traza: `Creado en Roadmap desde <Planificación|V&V|Requisitos|Calificación>`.
- Texto si falta un resumen: `<Módulo>: sin resumen publicado (se publica al abrir ese módulo con permiso de edición)`.
- Anotar en `CAMBIOS.md` «Sin publicar». Sin subir versión (no es fusión de publicación).

## Rulings

- **Hitos de Planificación sin traza.** Planificación no publica sus hitos como objetos trazables: `objetosTrazables` solo da nodos. Una traza `road:H ↔ plan:<hito>` apuntaría a un objeto que Conexiones no conoce. Esos hitos se crean y guardan su foto con `ref: 'plan-hito:<id>'`, pero sin traza. Si me equivoco, el coste es que esos hitos no salen en Conexiones; se puede añadir después, cuando Planificación publique sus hitos.

## Review Focus

1. **Id cambiado en el borrador antes de aplicar:** la foto y la traza usan el id final. La prueba está en la tarea 4 (e2e).
2. **Fila creada desde el origen y borrada antes de aplicar:** no deja ni foto ni traza. Prueba en la tarea 4 (e2e).
3. **Falta el resumen de V&V o de Calificación:** el panel muestra el texto de «falta» y no se rompe. Prueba en la tarea 3 (unidad de `cargarOrigen`).
4. **Origen con texto con `<script>` o comillas:** se pinta escapado. Ya lo cubre `tests/e2e/inyeccion.test.mjs`; se añade el panel en la tarea 4.
5. **Dos elementos seleccionados con el mismo id base:** salen `X` y `X-2`. Prueba en la tarea 2.

---

### Task 1: TRL en `nodos()` de la PBS

**Files:**
- Modify: `app/modulos/planificacion/js/publico.js` (función `nodos`)
- Test: `tests/motor/planificacion-publico.test.mjs`. Si existe un test de `nodos()` en otro fichero, se añade allí; si no, se crea este.

**Interfaces:**
- Produces: `nodos(pbs) → [{ id, padre, tipo, nombre, responsable, estado, inicio, fin, trl }]`. `trl` es un entero 1–9, o `null` si la columna falta, está vacía o vale 0.

- [ ] **Step 1: test**: `test('nodos() devuelve el TRL de la PBS')`. Usa un CSV con la cabecera `ID;Parent_ID;Type;Name;TRL;Status;Start;Due` y dos filas: una con TRL `5` y otra con TRL vacío. Comprueba `assert.equal(ns[0].trl, 5)` y `assert.equal(ns[1].trl, null)`.
- [ ] **Step 2:** `node --test tests/motor/planificacion-publico.test.mjs`. Expected: FAIL (`trl` es `undefined`).
- [ ] **Step 3:** en `nodos()`, leer la columna `trl` y convertirla a entero; si no está entre 1 y 9, `null`.
- [ ] **Step 4:** el mismo comando. Expected: PASS. Después, `npm run pruebas`, todo verde.
- [ ] **Step 5:** commit «Planificación publica el TRL de cada nodo».

### Task 2: módulo puro `origenes.js`

**Files:**
- Create: `app/modulos/roadmap/js/origenes.js`
- Test: `tests/motor/roadmap-origenes.test.mjs`

**Interfaces:**
- Produces, todo exportado:
  - `TABLAS = { nodos: { modulo: 'Planificación', boton: 'Añadir desde la PBS…' }, ensayos: { modulo: 'V&V', boton: 'Añadir desde V&V…' }, capacidades: { modulo: 'Requisitos', boton: 'Añadir desde Requisitos…' }, incrementos: { modulo: 'Planificación y Calificación', boton: 'Añadir desde Planificación o Calificación…' } }`.
  - `candidatos(tabla, fuentes) → [{ ref, idBase, titulo, sub, campos }]`. `fuentes = { pbs: nodos[], vv: resumenVV|null, req: docRequisitos|null, planHitos: hitos[], cal: resumenCal|null }`. `campos` son solo los «Campos copiados» del spec, con los nombres de columna de Roadmap:
    - nodos: `{ nombre, codigo, trl, fechaLista }`. `trl` vale 1 si falta.
    - ensayos: `{ nombre, tipo: 'desarrollo' }`. Solo `nombre` se vigila.
    - capacidades: `{ nombre, corto }`. Requisitos con estado distinto de `Eliminado` o `Rechazado`.
    - incrementos de Planificación: `{ nombre, fecha, tipo: 'bloque' }` con `ref 'plan-hito:<id>'`.
    - incrementos de Calificación: `{ nombre, tipo }` con `ref` = ref del elemento. `tipo` es `calificacion-sistema` si el elemento es `sistema` y `calificacion-componente` en otro caso.
  - `VIGILADOS = { nodos: ['nombre','codigo','trl','fechaLista'], ensayos: ['nombre'], capacidades: ['nombre','corto'], incrementos: ['nombre','fecha'] }`.
  - `idLibre(base, usados: Set<string>) → string`. Pasa `base` a mayúsculas, cambia los espacios por `-` y quita lo que no sea `[A-Z0-9_./-]`. Si ya está usado, prueba `-2`, `-3`…
  - `filaNueva(tabla, cand, usados: Set) → fila`. Parte de la fila por defecto (la recibe `sinermap.js` y se pasa como 4.º argumento, `base`), aplica `campos` y le da `id = idLibre(cand.idBase, usados)`. Añade el id a `usados`.
  - `enRoadmap(cand, tabla, { fotos, enlaces, ids }) → string|null`. Devuelve el id de Roadmap si hay una foto con ese `ref` en la tabla, o una traza activa `road:<id>` ↔ `cand.ref` con `<id>` en `ids` de esa tabla.
  - `cambios(fotos, actuales: Map<ref, campos>) → [{ clave, tabla, id, ref, antes, ahora, falta }]`. Compara solo `VIGILADOS[tabla]`. `falta: true` si el `ref` ya no está en `actuales`.
- El fichero termina con `if (typeof window !== 'undefined') window.ORIGENES = { TABLAS, VIGILADOS, candidatos, idLibre, filaNueva, enRoadmap, cambios };`.

- [ ] **Step 1: tests:**
  - `candidatos nodos copia nombre, código, TRL y fecha de fin`: `campos` deep-equal `{ nombre:'Energía', codigo:'ATA-ENE', trl:5, fechaLista:'2027-03-31' }`.
  - `candidatos de Calificación: sistema → calificacion-sistema, equipo → calificacion-componente`.
  - `capacidades excluye requisitos eliminados y rechazados`.
  - `idLibre: «ata ene» con ATA-ENE usado → ATA-ENE-2; dos seguidos → -2 y -3`.
  - `enRoadmap por foto y por traza activa; una traza retirada no cuenta`.
  - `cambios: avisa del nombre cambiado; no avisa de un campo no vigilado; falta:true si el origen desaparece`.
- [ ] **Step 2:** `node --test tests/motor/roadmap-origenes.test.mjs`. Expected: FAIL (no existe el módulo).
- [ ] **Step 3:** implementar `origenes.js` sin DOM y sin imports.
- [ ] **Step 4:** el mismo comando. Expected: PASS.
- [ ] **Step 5:** commit «Roadmap: mapeo de elementos desde otros módulos».

### Task 3: puente en `app.js` (lectura de orígenes, fotos y trazas)

**Files:**
- Modify: `app/modulos/roadmap/js/app.js`
- Modify: `app/modulos/roadmap/js/origenes.js`: se añade `cargarOrigen`, que se puede probar con un `io` simulado.
- Test: `tests/motor/roadmap-origenes.test.mjs`

**Interfaces:**
- Consumes: Task 2 y Task 1 (`trl`).
- Produces:
  - En `origenes.js`: `async cargarOrigen(tabla, { io, P, PL, VV, RQ, CAL }) → { fuentes, falta: string[] }`.
    - Para nodos lee `PL.leerResumen` (fecha de fin) y `PL.nodos(await PL.leerPBS())` (TRL), y los une por id.
    - Para ensayos lee `VV.leerResumen`; para capacidades, `RQ.leerOficial`; para incrementos, `PL.hitos(PL.leerResumen)` y `CAL.leerResumen`.
    - Cada fuente que falta añade a `falta` el texto fijado en Global Constraints.
  - En `window.ROADMAP`:
    - `origenes(tabla) → Promise<{ lista: [cand + { enRoadmap: id|null }], falta: string[] }>`;
    - `fotos` (objeto, cargado en `leer()` desde `d.origenes || {}`);
    - `async aplicarOrigenes(nuevos: [{ tabla, id, ref, campos }], vivos: Set<'tabla/id'>)`. Guarda en un único `guardarSinPisar` las fotos de `nuevos` (con `fecha` ISO) y quita las fotos cuya clave no está en `vivos`. Después crea con `crearTraza` las trazas `road:<id>` ↔ `ref` de cada nuevo cuyo ref no empiece por `plan-hito:` y que no exista ya activa. Autor `ROADMAP.nombre()`, perfil `ID`, motivo de Global Constraints. Al final hace `sondeo?.pronto('reales')`;
    - `async guardarFotos(fotos)`, para «Mantener» y «Actualizar»;
    - `async actuales() → Map<ref, campos>`, con los candidatos de las cuatro tablas, cacheado 8 s.

- [ ] **Step 1: tests de `cargarOrigen`** con módulos simulados:
  - `nodos une TRL de la PBS y fin del resumen`;
  - `sin resumen de V&V → lista vacía y falta ['V&V: sin resumen publicado (se publica al abrir ese módulo con permiso de edición)']`.
- [ ] **Step 2:** `node --test tests/motor/roadmap-origenes.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** implementar `cargarOrigen` y el puente en `app.js`. Se importa `origenes.js` y se hace `window.ORIGENES` antes de `arrancarSinerMap`, junto a `window.ITERACIONES = ITER`.
- [ ] **Step 4:** el mismo comando y `npm run pruebas`. Expected: PASS y todo verde.
- [ ] **Step 5:** commit «Roadmap: lectura de orígenes, fotos y trazas».

### Task 4: interfaz en Datos (`sinermap.js`) y prueba de navegador

**Files:**
- Modify: `app/modulos/roadmap/js/sinermap.js`, en la vista de Datos (≈ línea 1743, junto a `data-act="addrow"`) y en los `case` de acciones (≈ línea 1877).
- Create: `tests/e2e/roadmap-origenes.test.mjs`
- Modify: `tests/e2e/inyeccion.test.mjs`: abrir el panel «Añadir desde…» con un nombre malicioso en el origen.

**Interfaces:**
- Consumes: `window.ORIGENES` y `window.ROADMAP.{origenes, fotos, aplicarOrigenes, guardarFotos, actuales}` (Task 3).
- Produces:
  - `ui.desde`: tabla con el panel abierto, o `null`.
  - `ui.origenDe`: un `WeakMap` que relaciona cada fila del borrador con `{ ref, campos }`.
  - Acciones `data-act`: `desde`, `desdeadd`, `desdecerrar`, `oriact` (Actualizar) y `orimant` (Mantener).

- [ ] **Step 1: test e2e** `Roadmap: crear nodos desde la PBS, con traza y aviso de cambio`. Con la demo (`page.modulo(3, 6000)` para que Planificación publique; después `modulos/roadmap/index.html#datos`):
  1. Pestaña Nodos: el botón «Añadir desde la PBS…» existe. Al abrirlo, los nodos ya en Roadmap salen con «ya en Roadmap».
  2. Marcar dos nodos sin crear y pulsar «Añadir 2 al borrador»: el contador de la pestaña sube 2.
  3. Cambiar el id de uno en el borrador a `NUEVO-1`, rellenar `riesgo` y pulsar Aplicar. En `roadmap.json`, `origenes['nodos/NUEVO-1'].ref` empieza por `plan:`, y `leerEnlaces` tiene una traza activa `road:NUEVO-1` con ese ref.
  4. Añadir un tercero y borrar su fila antes de aplicar: no deja foto ni traza.
  5. Reescribir el resumen de Planificación con otro nombre para ese nodo. Al volver a Datos > Nodos se ve el aviso. «Mantener» lo quita y el nombre de la fila no cambia. Repetir: «Actualizar» lo lleva al borrador.
  6. `erroresReales` vacío.

  Segundo test, `un ensayo creado desde V&V sin infraestructura no se puede aplicar`: Aplicar muestra «Hay errores en los datos».
- [ ] **Step 2:** `node --test tests/e2e/roadmap-origenes.test.mjs`. Expected: FAIL (no hay botón).
- [ ] **Step 3:** implementar en `sinermap.js`:
  - **Botón:** solo en las tablas de `ORIGENES.TABLAS` y con `puedeEditar`.
  - **Panel `.rm-trz`:** buscador de texto, casillas, «ya en Roadmap (id)» sin casilla, avisos de `falta`, y «Añadir n al borrador». Las filas se crean con `ORIGENES.filaNueva(tabla, cand, usados, filaPorDefecto)`, donde `filaPorDefecto` es lo mismo que hace `addrow`, y se registran en `ui.origenDe`.
  - **En `case'apply'`,** después de `S.loadDataset`: recorrer las cuatro tablas del borrador aplicado y llamar a `ROADMAP.aplicarOrigenes(nuevos, vivos)`. `nuevos` son las filas con entrada en `ui.origenDe`; `vivos` son todas las claves `tabla/id` del escenario aplicado.
  - **Aviso por tabla:** se calcula al abrir Datos o cambiar de pestaña, con `ORIGENES.cambios(ROADMAP.fotos, await ROADMAP.actuales())`, y se pinta encima de la tabla con «Actualizar» y «Mantener» por elemento.
    - «Actualizar» copia `ahora` a la fila del borrador y guarda la foto nueva.
    - «Mantener» solo guarda la foto nueva.
    - `falta` solo informa, con el texto «ya no está en <módulo>».
- [ ] **Step 4:** `node --test tests/e2e/roadmap-origenes.test.mjs tests/e2e/inyeccion.test.mjs tests/e2e/roadmap-trazas.test.mjs tests/e2e/roadmap-reales.test.mjs`. Expected: todo PASS.
- [ ] **Step 5:** commit «Roadmap: Añadir desde… en Datos».

### Task 5: ayuda, manual y CAMBIOS

**Files:**
- Modify: `app/modulos/roadmap/js/sinermap.js`: en la ayuda `t==='datos'`, una línea: «También puedes crear nodos, ensayos, capacidades e hitos desde la PBS, V&V, Requisitos o Calificación con *Añadir desde…*: quedan enlazados y Roadmap avisa si cambian en su origen.»
- Modify: `docs/manual-usuario.md`, en la sección de Roadmap. Después se regenera con `python3 herramientas/manuales.py`.
- Modify: `CAMBIOS.md`, «Sin publicar», fila «Roadmap: crear desde otros módulos».

- [ ] **Step 1:** editar los tres ficheros y regenerar los manuales.
- [ ] **Step 2:** `npm run pruebas` y `npm run e2e`. Expected: todo verde (los manuales tienen su test de «al día»).
- [ ] **Step 3:** commit y push «Roadmap: ayuda y manual de Añadir desde…».
