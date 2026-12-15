# Convertir una tarea en hito — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En la ficha de una tarea de Planificación, «Convertir en hito» la pasa a hito de su nodo, salvo que Costes diga que tiene costes.

**Architecture:** Costes publica en su resumen (`costes/resumen.json`) la lista `conCoste` de IDs de actividad con presupuesto o reales. Planificación la lee (solo dentro de Vértice) y, si la tarea no está, la quita de la PBS y crea un hito en su nodo con el mismo ID, nombre y predecesoras, fechado al fin programado de la tarea.

**Tech Stack:** JS sin dependencias; pruebas `node --test` (lógica), Playwright (Planificación y e2e).

**Spec:** `docs/superpowers/specs/2026-12-15-tarea-a-hito-design.md`

## Global Constraints

- Textos exactos (español):
  - bloqueo: `«<ID>» tiene costes en Costes (presupuesto, horas o gastos): quítalos o pásalos a otra actividad antes de convertirla en hito.`
  - confirmación: `La tarea pasa a ser un hito de «<nodo>». Se pierden su duración, recursos, avance y tramos.`
  - aviso añadido a la confirmación si el resumen no trae `conCoste`: ` No se ha podido comprobar Costes: ábrelo una vez para que publique la lista.`
- `conCoste`: solo IDs, sin importes; también en estado `reservado`.
- Sin resumen de Costes → se deja convertir sin aviso.
- El botón solo en modo edición y solo en tareas existentes (no en hitos ni actividades nuevas).
- Tras cambiar `planificacion/src`, reconstruir: `cd planificacion && node tools/build.mjs && node tools/build-app.mjs` (y subir `app/modulos/planificacion/index.html`).
- Cambios en `CAMBIOS.md` («Sin publicar»); al terminar, `node herramientas/subir-version.mjs`.

## Review Focus

- Una tarea con sucesoras: tras convertir, las sucesoras siguen enlazadas (mismo ID) y el plan no tiene ciclo.
- El hito con fecha y predecesoras: si una predecesora se retrasa más allá de la fecha, el hito se mueve con ella (comprobar cómo trata `schedule` el `start` de un hito con predecesoras; si la fecha lo fija, documentarlo en el manual).
- Tarea con tramos o línea base: la conversión no deja restos (`tramos`, `tk`) en el hito.
- Costes cifrado sin «resumen para Dirección»: `conCoste` sí va (estado `reservado`).
- Recargar la página tras convertir: el hito sigue (está en `n.milestones` de la PBS) y la tarea no reaparece.

---

### Task 1: Costes publica `conCoste`

**Files:**
- Modify: `app/modulos/costes/js/resumen.js`, `app/modulos/costes/js/app.js` (línea ~94, llamada a `resumenCostes`)
- Test: `tests/costes/resumen.test.mjs`

**Interfaces:**
- Produces: `actividadesConCoste(doc) -> string[]` (exportada de `resumen.js`): IDs ordenados y sin repetir de `doc.partidas` con al menos una línea y de `doc.reales[].actividad`. `resumenCostes(edt, totales, ajustes, { fuentePlan, indicadores, conCoste })` añade `conCoste` (array, `[]` si no se pasa) en todos los estados, incluido `reservado`.

- [ ] **Step 1: Pruebas que fallan**

```js
test('actividadesConCoste: partidas con líneas y reales, sin repetir ni importes', () => {
  const doc = { partidas: { A: [{ id: 'l' }], B: [], C: [{ id: 'm' }] }, reales: [{ actividad: 'C' }, { actividad: 'D' }] };
  assert.deepEqual(actividadesConCoste(doc), ['A', 'C', 'D']);
});
test('el resumen lleva conCoste también cuando está reservado', () => {
  const r = resumenCostes(edt, totales, { cifrado: true }, { conCoste: ['A'] });
  assert.equal(r.estado, 'reservado'); assert.deepEqual(r.conCoste, ['A']);
});
```
(`edt`/`totales`: los que ya usa el fichero de pruebas.)

- [ ] **Step 2:** `node --test tests/costes/resumen.test.mjs` → FAIL (no existe `actividadesConCoste`).
- [ ] **Step 3:** Implementar; en `app.js` pasar `conCoste: actividadesConCoste(X.doc)`. Actualizar el comentario de formato de `resumen.js`.
- [ ] **Step 4:** `node --test tests/costes/resumen.test.mjs` → PASS; `npm run pruebas` → todo verde.
- [ ] **Step 5:** Commit «Costes: el resumen publica las actividades con costes (conCoste)».

### Task 2: Planificación convierte la tarea en hito

**Files:**
- Modify: `planificacion/src/js/15-actividades-y-generar-plan.js` (junto a `delAct`), `planificacion/src/js/22-vertice.js`, `planificacion/src/html/body.html` (junto a `#act-del`, línea ~216)
- Test: `planificacion/tests/tarea-hito.test.mjs` (Playwright, con `openApp`/`loadCsv`/`fx('mini.csv')` de `helpers.mjs`)

**Interfaces:**
- Consumes: `conCoste` de Task 1.
- Produces:
  - `async function vxConCoste() -> { hay: boolean, lista: string[] | null }` en `22-vertice.js`: lee `leerResumen` de `../costes/js/publico.js` con `VX.io, VX.P`; sin Vértice o sin resumen → `{ hay: false, lista: null }`; resumen sin `conCoste` → `{ hay: true, lista: null }`.
  - `function convertirEnHito(id) -> boolean` (síncrona): quita la tarea de `N.tasks` (`normW`) y del plan del nodo; crea el hito `{ id, type: 'ms', name, start: fin programado (aaaa-mm-dd), pred: las de la tarea, dur: 0, res: [], pr: 0, w: 1, mk: true, nodeId }` y `N.milestones.push({ id, title: name, date: start })`; guarda con `commitTaskEdits()`. `false` si no es una tarea.
  - `async function actToMs()`: flujo de la ficha (bloqueo → `uiConfirm` → `convertirEnHito` → `closeAct(); refreshPlanView()`), con los textos de Global Constraints.
  - Botón `<button id="act-ms" onclick="actToMs()">Convertir en hito</button>`, visible con la misma condición que `#act-del` y además `type !== 'ms'`.

- [ ] **Step 1: Pruebas que fallan** (`tarea-hito.test.mjs`), cada una sobre `mini.csv`:
  - `convertir: la tarea pasa a hito del nodo con su ID, nombre, predecesoras y fecha de fin` — tras `convertirEnHito('C1-T2')`: no hay tarea `C1-T2` en `nodeItems('C1')` de tipo `task` ni en `globalNodes.C1.tasks`; hay ítem `C1-T2` con `type 'ms'`, mismo nombre, mismas `pred`, `start` = fin programado anterior; `globalNodes.C1.milestones` lo contiene.
  - `las sucesoras siguen dependiendo de él` — una tarea con `pred [{id:'C1-T2'}]` la conserva y `schedule(gplan()).cyc` es falso.
  - `con costes no se convierte y avisa` — `window.vxConCoste = async () => ({ hay: true, lista: ['C1-T2'] })`; `openAct('C1-T2')`; clic en `#act-ms` → el texto de bloqueo exacto en pantalla y la tarea sigue.
  - `sin lista de Costes avisa en la confirmación` — `lista: null, hay: true` → la confirmación contiene el aviso exacto.
  - `el botón no sale en hitos ni en solo lectura`.
  - `tras recargar sigue siendo hito` (guardar, recargar el CSV exportado o `openPlan` tras `processData`, según lo que usen las pruebas existentes de hitos).
- [ ] **Step 2:** `cd planificacion && node tools/build.mjs && node tools/build-app.mjs && node --test --test-concurrency=1 tests/tarea-hito.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar las cuatro piezas de Interfaces.
- [ ] **Step 4:** Reconstruir y ejecutar la prueba → PASS; `node --test --test-concurrency=1 tests/*.test.mjs` → todo verde.
- [ ] **Step 5:** Commit «Planificación: convertir una tarea en hito de su nodo».

### Task 3: Dentro de Vértice, con la demo, y documentación

**Files:**
- Test: `tests/e2e/planificacion.test.mjs` (añadir una prueba)
- Modify: `docs/manuales/planificacion.md` (+ `python3 herramientas/manuales.py`), `CAMBIOS.md`

- [ ] **Step 1: Prueba e2e** `Planificación: una tarea con costes no se convierte en hito; una sin costes, sí` — abrir Costes (tecla 7) para que publique; Planificación (tecla 3) en edición; ficha de `PORTFOLIO-T1` → `#act-ms` → texto de bloqueo; ficha de una tarea de la demo que no esté en `conCoste` → aceptar → rombo con su ID en la fila del nodo.
- [ ] **Step 2:** `node --test tests/e2e/planificacion.test.mjs` → PASS (falla antes de Task 1–2).
- [ ] **Step 3:** Manual (sección de hitos): qué hace «Convertir en hito», el bloqueo por costes y qué se pierde. Fila en `CAMBIOS.md`.
- [ ] **Step 4:** `npm run pruebas`, `npm run e2e` → verdes; `node herramientas/subir-version.mjs`; commit y push.
