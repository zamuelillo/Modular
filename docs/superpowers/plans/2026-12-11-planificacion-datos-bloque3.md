# Planificación · Bloque 3 · Datos — plan de implementación

> Ejecución en línea (en esta sesión), tarea a tarea, con TDD.

**Objetivo:** que los cambios en bloque de la PBS solo los haga quien tiene alcance sobre lo que cambia, con una
sola entrada de importación (asistente) y un solo menú de exportación; Configuración sin botones muertos.

**Arquitectura:** una función de permisos (`puedeBloque`) que consultan todas las acciones en bloque; un asistente
(`#asi-modal`, fichero nuevo `planificacion/src/js/23-asistente-importacion.js`) con cuatro pasos que reutiliza los
analizadores que ya existen (`analyzeCsv`, `parsePlanCsv`, `leerMspdi` + `analizarProject`/`aplicarProject`,
`planFromNode`); la importación de un CSV de la PBS con alcance de nodo se fusiona en la rama del nodo.

**Spec:** `docs/superpowers/specs/2026-12-11-planificacion-datos-gantt-design.md` (Bloque 3, puntos 6 a 9).

## Restricciones globales
- Fuera de Vértice (o sin registro de usuarios) no hay roles: todo permitido, como hoy.
- No cambia el formato de los CSV ni del XML.
- La edición normal no cambia (Técnico y Responsable editan; el responsable de un producto edita su producto).
- Textos en español; versión 2.0.x; cambios en `CAMBIOS.md` «Sin publicar»; manuales al día.

## Foco de revisión
1. Importar un CSV de la PBS con alcance de nodo que trae filas de otra rama: no se tocan y se avisa cuántas.
2. Un CSV con alcance de nodo que no trae una tarea o subnodo que sí existe en la rama: se borra y la revisión lo dice.
3. El nodo del alcance en el CSV con otro padre: se mantiene el padre actual (no se puede sacar la rama).
4. Técnico (sin admin y sin ser Owner): el asistente no se abre; «Vaciar planificación», «Cargar ejemplo», «Vaciar datos» y restaurar copias se niegan con un aviso.
5. Cancelar en cualquier paso no cambia nada (el CSV sigue igual).

---

### Tarea 1: permisos de cambios en bloque

**Ficheros:** `planificacion/src/js/22-vertice.js` (o `06-…`, junto a `vxCanWrite`), `02-csv-y-calculo-pbs.js`
(`loadSample`, `clearMemory`, `importCsv`), `08-motor-planificacion.js` (`clearPlan`), `14-almacenamiento.js`
(restaurar / importar copia), `15-…` (`runGen` en modo sustituir). Prueba: `planificacion/tests/bloque.test.mjs`.

**Interfaces (produce):**
- `bloqueRol(): null | { todo: boolean, nombre: string }` — `null` = sin roles (fuera de Vértice o sin registro);
  `todo` = rol `admin` en Planificación (el superusuario lo tiene); `nombre` = nombre del usuario.
- `puedeBloque(scopeId: string|null): boolean` — `null` = toda la PBS. Verdadero si `bloqueRol()` es `null`, si
  `todo`, o si el usuario es Owner de `scopeId` o de un antecesor suyo (`nameKey`).
- `alcancesBloque(): Array<{ id: string|null, nombre: string }>` — «Toda la PBS» (si `todo`) y los nodos de los
  que es Owner (sin repetir los que ya cuelgan de otro de la lista).
- `negarBloque(): false` — toast «Los cambios en bloque necesitan ser Administrador de Planificación o responsable del nodo.»

**Pruebas** (sobrescriben `bloqueRol` en la página):
- `puedeBloque` con `{todo:false,nombre:'Ana'}` en mini.csv: Owner de C1 → `puedeBloque('C1')` y de sus hijos sí; `puedeBloque('S1')`, `puedeBloque(null)` no.
- `{todo:true}` → `puedeBloque(null)` sí. `null` → todo sí.
- Con `{todo:false,nombre:'Nadie'}`: `clearPlan('C1')` no abre confirmación y la planificación sigue; `loadSample()` no cambia `#csv-input`; `clearMemory()` no abre confirmación; `importCsv()` devuelve `false`.

### Tarea 2: asistente de importación

**Ficheros:** crear `planificacion/src/js/23-asistente-importacion.js`; `html/body.html` (modal `#asi-modal`).
Prueba: `planificacion/tests/asistente-importacion.test.mjs`.

**Interfaces (produce):**
- `openImport(scopeId?: string)` — abre el paso 1; si `alcancesBloque()` está vacío, `negarBloque()`.
- `asiCargar(texto: string, fichero: string)` — detecta el tipo: `'pbs'` (cabecera con Parent_ID/ID del padre),
  `'plan'` (CSV de actividades), `'project'` (`<Project`); otro → error en el paso 1.
- `asiGenerar()` — origen «Generar desde las tareas de la PBS» (sin fichero).
- `asi` (estado): `{ paso, tipo, texto, fichero, alcance, modo: 'anadir'|'sustituir', rev }`.
- `asiRevisar(): rev` — `{ nuevos:[], cambian:[{id, campos:[[campo, antes, despues]]}], borran:[], fuera: n, errores, avisos, resumen }`.
- `asiAplicar(): boolean` — aplica, anota en `cur().importaciones` `{ quien, cuando, fichero, alcance, resumen }` y cierra.
- `fusionarPbs(fileCsv, scopeId)` — con alcance de nodo: la rama del nodo se sustituye por las filas del fichero
  que caen en ella (nodos existentes de la rama, nodos nuevos cuyo padre está en la rama o es nuevo en ella, y sus
  tareas); el nodo del alcance conserva su padre; las predecesoras del fichero se aplican a sus tareas. Toda la PBS =
  el camino de siempre (`processData(true)`).

**Pruebas:**
- Detecta los tres tipos y rechaza un texto que no es ninguno.
- PBS con alcance C1: cambia el nombre de C1-T1, añade C1-T3, no trae C1-T2, trae una fila de C2 → revisión: 1 nueva, 1 cambia (`Name: Diseño → Diseño final`), 1 se borra, 1 fuera de alcance; tras aplicar, C2 igual y C1 con `[C1-T1, C1-T3]`.
- PBS con alcance C1 y C1 con otro Parent_ID en el fichero → sigue colgando de S1.
- Plan CSV con alcance C1 en modo sustituir: solo cambian las actividades de C1.
- Project con alcance de nodo (no `todo`): modo «todas al nodo» forzado; no se crean nodos fuera.
- Registro: tras aplicar, `cur().importaciones` tiene una entrada con fichero y resumen.
- Cancelar en el paso de revisión no cambia `#csv-input`.

### Tarea 3: entradas únicas y Configuración

**Ficheros:** `html/body.html`, `10-gantt.js`, `15-…`, `19-asistente.js`, `06-…`, `22-vertice.js`; pruebas
existentes que usaban las entradas antiguas (`tests/e2e/planificacion.test.mjs` Project, `importacion.test.mjs`).

- Gantt de un nodo: «Importar…» (abre el asistente con el nodo) en lugar de «Importar de Project» y
  «Generar / importar»; «Exportar ▾» (CSV, PDF, Project XML) en lugar de los tres botones, visible para todos.
- Configuración › «Importar datos» pasa a «Datos de la PBS»: CSV de solo lectura, «Importar…», «Descargar CSV»;
  «Cargar ejemplo» y «Vaciar datos» solo si `puedeBloque(null)`. Fuera «Importación guiada» (el asistente de inicio
  lleva al asistente de importación).
- En Vértice: Equipo sin «Añadir» ni importar CSV (queda la lista y el enlace a Usuarios y roles); sin pestaña
  Proveedores. Restaurar copias solo con `puedeBloque(null)` y con el resumen antes → después en la confirmación.
- Registro de importaciones visible en Configuración › Datos.

**Pruebas:** el menú Exportar tiene las tres opciones; «Importar…» abre `#asi-modal` con el nodo preseleccionado;
el e2e de Project pasa por el asistente.

### Tarea 4: Vértice, manuales y cambios
- e2e en Vértice: un Técnico de Planificación no puede abrir el asistente ni vaciar; el Administrador sí.
- Manuales (`docs/manuales/planificacion.md`, `planificacion/docs/manual.md`, `python3 herramientas/manuales.py`), `CAMBIOS.md`.
- Pruebas: `./run-tests.sh`, `npm run pruebas`, e2e de planificación, deshacer y roles.
