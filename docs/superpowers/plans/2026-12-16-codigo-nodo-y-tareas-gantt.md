# Tareas del Gantt en su nodo y cambiar el código de un nodo — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que toda actividad del Gantt sea tarea de su nodo en la PBS, y que el código de un nodo se pueda elegir al crearlo y cambiar después, con las trazas de los otros módulos y los compromisos de Costes siguiéndolo.

**Architecture:**
- Planificación (`planificacion/src/js`, script clásico concatenado) crea las tareas en la PBS, renombra el nodo en sus propios datos y anota el cambio en `cur().renombres`.
- El motor (`app/motor/enlaces.js`) renombra las trazas `plan:<código>`.
- Costes lee `renombres` del resumen público de Planificación y reasigna sus compromisos.

**Tech Stack:** JavaScript sin framework, Playwright para las pruebas de Planificación y e2e, y `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-16-codigo-nodo-y-tareas-gantt-design.md`

## Global Constraints

- **Formato del código:** `^[A-Z0-9][A-Z0-9-]{1,39}$` (mayúsculas, números y guiones, 2–40 caracteres). Se pasa a mayúsculas al escribirlo.
- **Código no repetido:** no puede coincidir con otro nodo ni con un ID de tarea o de actividad.
- **IDs que no cambian:** al renombrar un nodo no cambian los IDs de tareas, actividades ni hitos. Las actividades sueltas pasan a tarea conservando su ID.
- **Construcción de Planificación:** `cd planificacion && node tools/build.mjs && node tools/build-app.mjs`. El resultado, `app/modulos/planificacion/index.html`, se sube al repositorio.
- **En cada fase:** manual (`docs/manuales/planificacion.md` y luego `python3 herramientas/manuales.py`), CAMBIOS en «Sin publicar», y `node herramientas/subir-version.mjs` al cerrarla: Fase 1 → 2.0.44, Fase 2 → 2.0.45, Fase 3 → 2.0.46.
- **Commits:** terminan con las líneas de Co-Authored-By y Claude-Session. Nunca un push forzado.

## Review Focus

1. **Tarea nueva sin responsable del equipo** (solo contratación o SUBC): la tarea se crea igual, con `o` vacío, y `sinRec` cuando corresponda. → Prueba en la Tarea 1.
2. **Actividad suelta con tramos o con avance:** al pasar a tarea conserva tramos, avance y fechas. → Prueba en la Tarea 2.
3. **Cambiar el código a uno que ya es un ID de actividad** (por ejemplo `A12`): se rechaza. → Prueba en la Tarea 4.
4. **Código renombrado dos veces** (A → B → C): Costes encadena y un compromiso de A acaba en C; las trazas acaban en C. → Pruebas en las Tareas 6 y 7.
5. **El nodo renombrado es la raíz que se está viendo** (`currentRoot`/`selectedId`) o tiene subcontrato (`subc`): la vista sigue en el nodo y el subcontrato se conserva. → Prueba en la Tarea 5.

---

### Task 1: Una actividad nueva del Gantt es una tarea de su nodo

**Files:**
- Modify: `planificacion/src/js/15-actividades-y-generar-plan.js` (`saveAct`)
- Test: `planificacion/tests/gantt-tarea-nodo.test.mjs` (nuevo; helpers `openApp`, `loadCsv`, `fx('mini.csv')`)

**Interfaces:**
- Produces: `nuevaTareaDesdeAct(nodeId, item) -> string`, que da el id de la tarea creada en `globalNodes[nodeId].tasks` (texto, `s`, `e`, `o`, `pr`, `w`).

- [ ] **Paso 1: pruebas.**
  - «una actividad nueva desde el ＋ del nodo es una tarea del nodo»: `openAct('','task','C1')`, nombre `Ensayo nuevo`, inicio `2027-02-01`, duración 3, guardar. Se espera que `globalNodes.C1.tasks` tenga una tarea `Ensayo nuevo` con `s:'2027-02-01'` y `e:'2027-02-03'`, que su `id` sea `C1-T<n>`, y que `planItems()` tenga ese id con `tk:true`.
  - «conserva predecesoras y fecha límite»: en la misma ficha, marcar C1-T1 como predecesora y poner límite `2027-03-01`. Tras guardar, el item conserva `pred[0].id==='C1-T1'` y `limite`, y `syncTaskPlan(false)` no lo cambia.
  - «sin persona del equipo»: marcar solo SUBC. La tarea se crea con `o:''`.
- [ ] **Paso 2:** ejecutar `cd planificacion && node --test --test-concurrency=1 tests/gantt-tarea-nodo.test.mjs`. Esperado: FALLAN (no hay tarea en la PBS).
- [ ] **Paso 3: código.** En `saveAct`, cuando `!old && type==='task'`:
  - crear la tarea en el nodo con `nuevaTareaDesdeAct` (peso como `addTask`: `setWeight` o 1 si es la única);
  - llamar a `ensureTaskIds()`;
  - dar al item `id = t.id` y `tk:true`, y guardar con `itemToTask` + `commitTaskEdits()`.
- [ ] **Paso 4:** construir y ejecutar la prueba. Esperado: PASAN.
- [ ] **Paso 5:** commit «Planificación: la actividad nueva del Gantt es tarea de su nodo».

### Task 2: Pasar las actividades sueltas a tareas de su nodo

**Files:**
- Modify: `planificacion/src/js/15-actividades-y-generar-plan.js`
- Modify: la pantalla de Configuración, donde están «Importar…» y «Exportar ▾» (buscar `Exportar` en `planificacion/src/js` o `src/html`)
- Test: `planificacion/tests/gantt-tarea-nodo.test.mjs`

**Interfaces:**
- Produces:
  - `actividadesSueltas() -> [{ id, nodeId, name }]`: items con `type==='task' && !tk`, en los nodos que el usuario puede cambiar (`estructuraPermitida` sin aviso).
  - `pasarSueltasATareas() -> number`: cuántas pasaron.
  - `pedirPasarSueltas()`: botón, `uiConfirm` y `toast`.

- [ ] **Paso 1: pruebas.**
  - «una suelta pasa a tarea con el mismo id, tramos, avance y fechas»: crear a mano en C1 un item suelto `A9` con `start:'2027-02-01'`, `dur:4`, `pr:50` y dos tramos. `pasarSueltasATareas()` devuelve 1. `globalNodes.C1.tasks` tiene `id:'A9'` con `pr:50` y `s:'2027-02-01'`. El item es `tk:true`, conserva tramos y `schedule().res.A9` no cambia.
  - «las dependencias siguen»: C1-T2 depende de A9; tras pasarla, sigue dependiendo.
  - «confirmación»: con dos sueltas en dos nodos, `pedirPasarSueltas()` muestra `#cf-msg` = `Pasan a tareas de su nodo 2 actividades sueltas (Componente 1, Componente 2). Conservan su ID, fechas, dependencias y recursos.` Al aceptar, quedan 0 sueltas.
  - «sin sueltas»: muestra el toast `No hay actividades sueltas: todas son ya tareas de su nodo.`
- [ ] **Paso 2:** ejecutar las pruebas. Esperado: FALLAN.
- [ ] **Paso 3: código.** Para cada suelta:
  - `t = { id, text: name, done: pr===100, pr, w, o: primera persona del equipo en res || '', s: start||'', e: fin calculado }`, añadida a `N.tasks` con `normW`;
  - `item.tk = true`;
  - luego `commitTaskEdits()` una sola vez.
  - Si el nodo tenía la actividad automática `N-A` y ya tiene otras tareas, también pasa a tarea (es una suelta más).
  - Botón «Pasar actividades sueltas a tareas» junto a Importar…, solo en modo edición.
- [ ] **Paso 4:** construir y pasar las pruebas, y la batería de Planificación entera. Esperado: todo verde.
- [ ] **Paso 5: cierre de la Fase 1.** Manual («Tarea = actividad»: también las nuevas del Gantt, y el botón), CAMBIOS, `subir-version` → 2.0.44, `npm run pruebas` y `npm run e2e`, commit y push.

### Task 3: Elegir el código al crear el nodo

**Files:**
- Modify: `planificacion/src/js/06-dashboards-y-configuracion.js` (`openNewNode` y su HTML con `nn-idp`, `nnPreview`, `createNode`)
- Test: `planificacion/tests/codigo-nodo.test.mjs` (nuevo)

**Interfaces:**
- Produces: `codigoNodoError(codigo, propio='') -> string`, que da `''` si vale o el texto del error:
  - formato: `El código solo admite mayúsculas, números y guiones (de 2 a 40).`
  - repetido: `Ya hay un nodo, tarea o actividad con el código «X».`
  - `propio` se ignora en la comprobación de repetidos.

- [ ] **Paso 1: pruebas.**
  - `codigoNodoError('ab')` da el error de formato y `codigoNodoError('C1')` da el de repetido. `codigoNodoError('A1')` da repetido cuando existe la actividad `A1`, y `codigoNodoError('NUEVO-1')` da `''`.
  - «al crear, el código propuesto se puede cambiar»: abrir el alta, el nombre `Radar` propone `COMP-RADAR` (o el tipo que toque); cambiarlo a `RDR-01`, crear, y existe `globalNodes['RDR-01']`.
  - «código repetido»: el alta no crea nada y `#nn-err` (o el aviso del modal) muestra el error.
- [ ] **Paso 2:** ejecutar. Esperado: FALLAN.
- [ ] **Paso 3: código.**
  - Sustituir el `<b id="nn-idp">` por un `<input id="nn-id">` (mayúsculas al teclear). `nnPreview` lo rellena mientras el usuario no lo haya tocado (`data-tocado`).
  - `createNode` usa `nn-id` si no está vacío y lo valida con `codigoNodoError`.
  - El texto de al lado pasa a decir «Se propone a partir del tipo y el nombre; puedes cambiarlo».
- [ ] **Paso 4:** construir y pasar las pruebas.
- [ ] **Paso 5: cierre de la Fase 2.** Manual, CAMBIOS, 2.0.45, baterías, commit y push.

### Task 4: Renombrar un nodo en los datos de Planificación

**Files:**
- Modify: `planificacion/src/js/16-edicion-y-ficha-de-nodo.js` (ficha del nodo: botón y ventana)
- Modify: `planificacion/src/js/08-motor-planificacion.js` (`syncTaskPlan`: actividad automática)
- Test: `planificacion/tests/codigo-nodo.test.mjs`

**Interfaces:**
- Consumes: `codigoNodoError` (Tarea 3).
- Produces:
  - `renombrarNodo(viejo, nuevo) -> string`: `''` si se hizo, o el texto del error. Cambia:
    - `globalNodes` (clave e `id`) y `parentId` de los hijos;
    - `nodeId` de las actividades y las claves de `nodePlans`, `cur().seeded` y `cur().subc`;
    - `currentRoot`, `selectedId` y `collapsed` / `planCollapsed`.
    - Añade `cur().renombres.push({ de: viejo, a: nuevo, fecha: hoy ISO (local), por })`;
    - llama a `guardarEstructura` y vacía el deshacer (`VX.pila && VX.pila.vaciar()`).
  - `abrirCambioCodigo(nodeId)`: la ventana.

- [ ] **Paso 1: pruebas.**
  - «renombra el nodo y lo que cuelga de él»: `renombrarNodo('C1','CMP-01')` da `''`. Existe `globalNodes['CMP-01']` y no `C1`. Sus hijos tienen `parentId 'CMP-01'`. `nodeItems('CMP-01')` tiene las mismas ids que antes tenía C1 (`C1-T1`…). `cur().renombres` termina en `{de:'C1', a:'CMP-01'}`.
  - «tras `syncTaskPlan(true)` y recargar el CSV, no aparecen actividades nuevas ni la tarea vieja»: mismos ids en `nodeItems('CMP-01')`.
  - «la vista sigue en el nodo»: con `goNode('C1')` antes, `currentRoot` / `selectedId` pasan a `'CMP-01'`.
  - «el subcontrato se conserva»: con `cur().subc.C1 = {po:'PO-1'}` antes, después está `cur().subc['CMP-01'].po === 'PO-1'`.
  - «rechazos»: con un código repetido o con formato malo devuelve el error y no cambia nada.
  - «nodo sin tareas»: la actividad automática `C2-A` sigue siendo única tras renombrar C2 y hacer `syncTaskPlan(true)`, sin `CMP2-A` nueva.
  - «la ficha del nodo»: en modo edición hay un botón `Cambiar código…`, y la ventana muestra el aviso `No se puede deshacer con ↶: para volver atrás, cambia el código otra vez.`
- [ ] **Paso 2:** ejecutar. Esperado: FALLAN.
- [ ] **Paso 3: código.**
  - `renombrarNodo`, con permisos `estructuraPermitida(viejo)` y, en Vértice, `vxCanPublish()`.
  - En Vértice, si hay cambios propios sin publicar, no se renombra y se dice: `Publica antes tus cambios pendientes: el cambio de código se publica solo.`
  - La ventana avisa: `Si otra persona tiene cambios sin publicar en este nodo, quedarán en «Conflictos».`
  - En `syncTaskPlan`, para los nodos sin tareas: no añadir la actividad automática si el nodo ya tiene alguna actividad suelta de tipo tarea (además de comprobar el id).
  - En la ventana: código actual, campo nuevo, el error en vivo, y lo que cambia («N hijos, M actividades»; las trazas llegan en la Tarea 5).
- [ ] **Paso 4:** construir y pasar las pruebas, y la batería de Planificación.
- [ ] **Paso 5:** commit.

### Task 5: Las trazas siguen al nodo

**Files:**
- Modify: `app/motor/enlaces.js`
- Modify: `planificacion/src/js/22-vertice.js`
- Test: `tests/motor/enlaces-renombrar.test.mjs` (nuevo, con `IoSimulado` de `app/motor/almacen/io.js`) y `tests/e2e/planificacion.test.mjs`

**Interfaces:**
- Produces:
  - `renombrarRef(io, P, viejo, nuevo, { por, cuenta, perfil }) -> number` (trazas cambiadas). Cada enlace activo con `de===viejo` o `a===viejo` se retira y se vuelve a crear con el mismo contenido (salvo `uid`, `ts`, `motivo`), sustituyendo esa referencia. El motivo es `Código de nodo cambiado ${viejo} → ${nuevo}`. Es idempotente: una segunda llamada devuelve 0.
  - `contarRef(enlaces, ref) -> { total, porModulo: { [prefijo]: n } }`: el resumen que muestra la ventana.
  - `vxTerminarRenombres()`: para cada `cur().renombres`, llama a `renombrarRef('plan:'+de, 'plan:'+a)`. Se ejecuta tras un renombre y al abrir (con permiso de escritura).

- [ ] **Paso 1: pruebas.**
  - Motor: con dos trazas `cal:X/el/1 → plan:C1` y `plan:C1 → req:R1` y una `plan:C10 → req:R2`, `renombrarRef(...'plan:C1','plan:CMP-01')` devuelve 2. Las activas apuntan a `plan:CMP-01`, `plan:C10` sigue igual, y las viejas quedan con baja. Una segunda llamada devuelve 0.
  - Motor: encadenado. Tras `C1 → B` y `B → C`, las trazas acaban en `plan:C`.
  - e2e: en la demo, abrir Planificación, renombrar `TAC-GCS` a `GCS-01` y comprobar que `leerEnlaces` no tiene trazas activas a `plan:TAC-GCS` y sí a `plan:GCS-01`.
- [ ] **Paso 2:** ejecutar `node --test tests/motor/enlaces-renombrar.test.mjs`. Esperado: FALLAN.
- [ ] **Paso 3: código.** `renombrarRef` y `contarRef` en `enlaces.js`. En `22-vertice.js`: `vxTerminarRenombres`, llamado tras `renombrarNodo` (el publicado primero) y al cargar. La ventana muestra `contarRef`.
- [ ] **Paso 4:** pruebas del motor, la e2e de planificación y `npm run pruebas`.
- [ ] **Paso 5:** commit.

### Task 6: Costes sigue el código nuevo

**Files:**
- Modify: `planificacion/src/js/22-vertice.js` (`vxResumen`: `renombres`)
- Modify: `app/modulos/planificacion/js/publico.js`
- Modify: `app/modulos/costes/js/compromisos.js` y `app/modulos/costes/js/app.js`
- Test: `tests/costes/compromisos.test.mjs` (o el fichero de pruebas de compromisos que ya exista)

**Interfaces:**
- Produces:
  - `renombres(resumen) -> [{de, a}]` en `publico.js`.
  - `remapearCompromisos(compromisos, renombres) -> objeto`: claves reasignadas siguiendo la cadena (A → B → C), sin pisar un compromiso que ya exista con la clave nueva.

- [ ] **Paso 1: pruebas.**
  - `remapearCompromisos({C1:{po:'P'}}, [{de:'C1',a:'B'},{de:'B',a:'C'}])` da `{C:{po:'P'}}`.
  - Con `{C1:x, B:y}` y `C1 → B`, se queda `B:y` y `C1:x` no se pierde (se queda como `C1`).
  - `renombres({})` da `[]`.
- [ ] **Paso 2:** ejecutar. Esperado: FALLAN.
- [ ] **Paso 3: código.**
  - `vxResumen` añade `renombres: (cur().renombres||[]).map(({de,a})=>({de,a}))`.
  - Costes aplica `remapearCompromisos` a `X.doc.compromisos` al cargar `X.resPlan`, así que el siguiente guardado lo escribe ya reasignado.
- [ ] **Paso 4:** pruebas y `npm run pruebas`.
- [ ] **Paso 5: cierre de la Fase 3.**
  - Manual de Planificación: «Cambiar el código de un nodo», con lo que sigue, lo que no, el deshacer y los conflictos.
  - Si hace falta, una línea en el manual de Costes.
  - CAMBIOS y los dos ficheros de diseño.
  - Revisión independiente de todo el cambio y corrección de lo crítico o importante, primero con prueba.
  - 2.0.46, `npm run pruebas` y `npm run e2e`, commit y push.
