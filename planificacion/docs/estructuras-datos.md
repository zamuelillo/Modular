---
title: PBS Dashboard · Estructuras de datos
version: 1.0
---

# PBS Dashboard · Estructuras de datos

## 1. Visión general

Todo el estado persistente cuelga de un único objeto `DB`, que se guarda serializado en JSON. Dentro, cada **dashboard** guarda su árbol PBS como **texto CSV** (fuente de verdad) y el resto de su información (planificación, equipo, proveedores, etc.) como objetos. En memoria, el CSV del dashboard activo se reconstruye como un árbol de **nodos** (`globalNodes`, `treeRoots`).

```mermaid
classDiagram
  direction TB
  class DB {
    current
    list
    wizard
    savedAt · schema
  }
  class Dashboard {
    id · title
    csv · lastGood · rejected
    families · team · providers
    calendar · nodePlans · seeded
    subc · hh · snaps
  }
  class Nodo {
    id · parentId · type
    name · desc
    trl · status · budget · progress
    family · owner · team
    start · due · rdi · spent
  }
  class Tarea {
    text · pr · w
    b · ac · o
    s · e
  }
  class Hito {
    title · date
  }
  class Actividad {
    id · nodeId · name · type
    start · dur · pred
    res · alloc · pr · w · by
  }
  DB "1" o-- "*" Dashboard
  Dashboard "1" ..> "*" Nodo : csv → parsePbs
  Nodo "1" o-- "*" Tarea
  Nodo "1" o-- "*" Hito
  Nodo "1" o-- "*" Nodo : children
  Dashboard "1" o-- "*" Actividad : nodePlans
  Actividad ..> Tarea : NODO-Tn
```

Información de gestión asociada a cada dashboard:

```mermaid
classDiagram
  direction LR
  class Dashboard
  class Persona { name; role }
  class Proveedor { name; area; contact }
  class Paquete { st; val; award }
  class Oferta { prov; st; amt }
  class Busqueda { st; firm; date; salary; fee; notes }
  class Candidato { name; st }
  class Foto { at; nodes; sub }
  Dashboard "1" o-- "*" Persona : team
  Dashboard "1" o-- "*" Proveedor : providers
  Dashboard "1" o-- "*" Paquete : subc
  Paquete "1" o-- "*" Oferta
  Dashboard "1" o-- "*" Busqueda : hh
  Busqueda "1" o-- "*" Candidato
  Dashboard "1" o-- "*" Foto : snaps
```

## 2. DB

| Campo | Tipo | Descripción |
|---|---|---|
| `current` | string | ID del dashboard activo |
| `list` | Dashboard[] | Dashboards |
| `wizard` | Borrador \| null | Borrador del asistente (se conserva entre sesiones) |
| `savedAt` | número (ms) | Fecha del último guardado |
| `schema` | número | Versión del esquema (1) |

## 3. Dashboard

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string | Identificador (`newId()`) |
| `title` | string | Título mostrado en la cabecera |
| `csv` | string | Árbol PBS en CSV (sección 9.1). Fuente de verdad |
| `lastGood` | string | Última versión del CSV cargada sin errores |
| `rejected` | `{csv, err, at}` \| null | Datos apartados al no poder cargarse |
| `families` | string[] | Cabeceras de producto, en orden |
| `team` | Persona[] | Equipo |
| `providers` | Proveedor[] | Proveedores |
| `calendar` | `{csv}` | Calendario laboral (sección 9.5) |
| `nodePlans` | `{[nodeId]: Actividad[]}` | Planificación por nodo |
| `seeded` | `{[idActividad]: 1}` | Actividades ya sembradas desde tareas (no se vuelven a crear si se borran) |
| `subc` | `{[nodeId]: Paquete}` | Subcontratación |
| `hh` | `{[perfil]: Búsqueda}` | Búsquedas con headhunter |
| `snaps` | Foto[] | Fotos de seguimiento para informes |

## 4. Nodo (en memoria)

| Campo | Tipo | Origen CSV | Descripción |
|---|---|---|---|
| `id` | string | ID | Único en el dashboard |
| `parentId` | string \| null | Parent_ID | Padre |
| `type` | string | Type | Portfolio, Category, Product, System, Subsystem, Component |
| `name` | string | Name | Nombre |
| `desc` | string | Description | Descripción breve (≤ 400, sin `;` ni saltos de línea) |
| `trl` | string | TRL | 1–9 |
| `budget` | string | Budget | Dato económico antiguo: se conserva tal cual, no se usa |
| `status` | string | Status | On Track, Delayed, At Risk |
| `progress` | string | Progress | Se recalcula a partir de las tareas |
| `tasks` | Tarea[] | filas Task (o columna Tasks) | Tareas propias |
| `milestones` | Hito[] | Milestones | Hitos |
| `family` | string | Family | Familia (productos) |
| `owner` | string | Owner | Responsable |
| `team` | string[] | Team | Equipo del nodo |
| `start`, `due` | `AAAA-MM-DD` | Start, Due | Derivadas de tareas y subniveles cuando existen |
| `rdi` | boolean | RDI | Dato antiguo (producto I+D+I): se conserva, no se usa |
| `spent` | string | Spent | Dato económico antiguo: se conserva, no se usa |
| `weight` | número o null | Weight | Peso del nodo en el avance de su padre (null = 1) |
| `children` | Nodo[] | — | Hijos (calculado) |
| `inheritedRisk` | boolean | — | Riesgo heredado de algún descendiente (calculado) |

## 5. Tarea

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string | Identificador estable (el del CSV o `NODO-T<n>` libre); es también el ID de su actividad |
| `text` | string | Texto |
| `pr` | 0 · 25 · 50 · 75 · 100 | Avance |
| `done` | boolean | `pr === 100` |
| `w` | número | Peso en el avance del nodo (Σ = 1 por nodo; por duración si todas tienen fechas) |
| `b` | texto | Importe antiguo (Budget): se conserva, no se usa |
| `ac` | texto | Coste real antiguo (Spent): se conserva, no se usa |
| `o` | string | Responsable; en tareas al 100 %, quién la realizó (*track record*) |
| `s`, `e` | `AAAA-MM-DD` | Inicio y fin |

**Hito**: `title` (string) y `date` (`AAAA-MM-DD`).

## 6. Planificación

**Actividad** (`d.nodePlans[nodeId][]`):

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string | El ID de la tarea si es su actividad (`tk`); `NODO-A` si es el propio nodo; otros si se crea a mano |
| `tk` | boolean | Actividad de una tarea: nombre, fechas, avance, peso y responsable se toman de la tarea y lo editado en el Gantt vuelve a ella |
| `nodeId` | string | Nodo al que pertenece |
| `name` | string | Nombre |
| `type` | `task` \| `ms` | Actividad o hito |
| `start` | `AAAA-MM-DD` \| `''` | Restricción «no antes de» |
| `dur` | entero ≥ 1 | Duración en días hábiles |
| `pred` | `[{id, lag}]` | Predecesoras fin→inicio con desfase en días |
| `res` | string[] | Recursos: personas, `Contratación · Rol #n` o `Subcontratación` |
| `alloc` | `{[recurso]: %}` | Dedicación (1–100; por defecto 100) |
| `pr` | 0–100 | Avance |
| `w` | número | Peso |
| `by` | string | Quién la realizó (actividades completadas que no son de la PBS) |

**Resultado del cálculo** (`schedule(plan)`, no se guarda): `{days[], res: {[id]: {s, e, es, ef, slack, crit, lateDays}}, cyc}` con días como enteros (días desde 1970-01-01); `resInfo(plan, sch)` → `{[persona]: {load: {día: %}, list: [{i, a, r}], effort, over}}`.

Constantes: `HIRE_PREFIX = 'Contratación · '`, `SUBC = 'Subcontratación'`, `MIN_ALLOC = 40` (%).

## 7. Contrataciones, subcontratación e informes

- **Búsqueda con headhunter** (`d.hh[perfil]`): `st` ∈ {Propuesta, Encargo enviado, Candidatos presentados, Entrevistas, Oferta, Incorporado}, `firm`, `date`, `salary` (€), `fee` (%), `notes`, `cands: [{name, st ∈ {Presentado, Entrevista, Oferta, Contratado, Descartado}}]`.
- **Paquete subcontratado** (`d.subc[nodeId]`): `st` ∈ {Propuesto, Solicitud de oferta, Adjudicado, En curso, Entregado}, `val` (€ de referencia), `award` (proveedor adjudicado), `offers: [{prov, st ∈ {Solicitada, Recibida, Descartada}, amt}]`.
- **Foto de seguimiento** (`d.snaps[]`): `{at, nodes: {[id]: {name, prod, s (estado), p (avance), due, t: {texto: avance}}}, sub: {n, ref, val, count}}`.

## 8. Borrador del asistente (`DB.wizard`)

`{mode: 'create'|'import', step, target: 'new'|'replace', title, families, team, providers, calendar (textos), nodes: [{id, type, name, parent, owner, family, desc}], tasks: {[nodeId]: [{text, s, e, o, b, pr}]}, ms: {[nodeId]: [{title, date}]}, csv}`.

## 9. Formatos de intercambio (CSV)

Separador `;` (al importar se aceptan `,` y tabulador). Comillas dobles como en Excel: un texto con `;` se exporta entre comillas.

### 9.1 PBS

`ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors`

- Al importar, las columnas se reconocen por su nombre (en cualquier orden; alias en español en `COL_ALIAS`).
- Fila de nodo: columnas 1–17 y 19. Fila de tarea (`Type = Task`): ID (estable), Parent_ID (nodo), Name (texto), Progress, Owner, Start, Due, Weight, Predecessors (y Budget y Spent antiguos, conservados sin usarlos) (`ID[:desfase]|…`).
- Listas internas con `|` (Team, Milestones). Hito: `Título:AAAA-MM-DD`.
- Formato antiguo de tareas (columna Tasks): `[x] Texto~peso~€~Responsable~CosteReal~inicio~fin` separadas por `|`.

### 9.2 Planificación

`ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node` — Type `Task`/`Milestone`; Predecessors `ID[:desfase]|…`; Resources `Nombre[:%]|…`.

### 9.3 Equipo · 9.4 Proveedores · 9.5 Calendario

- Equipo: `Name;Role`.
- Proveedores: `Name;Area;Contact`.
- Calendario: `Date;Name;Type` (Type `Holiday` = no laborable; `Workday`/`Laborable` = laborable extra).

### 9.6 Copia de seguridad

`.pbs.json`: el objeto `DB` completo serializado.

## 10. Almacenamiento

| Dónde | Clave | Contenido |
|---|---|---|
| IndexedDB `pbs_portfolio` v1 · almacén `kv` | `pbs_db` | DB serializado |
| ídem | `fileHandle` | Archivo `.pbs.json` vinculado |
| IndexedDB · almacén `backups` (clave `at`) | marca de tiempo | Copias automáticas (cada 30 min, se conservan 10) |
| localStorage | `pbs_db` | Espejo del DB (respaldo si IndexedDB no está disponible) |
| localStorage | `pbs_theme` | Tema elegido (`light`/`dark`) |
| localStorage | `pbs_fam_col`, `pbs_tree_w` | Familias plegadas y ancho del árbol |
| localStorage | `pbs_last_export`, `pbs_first_run`, `pbs_db_rescued` | Fecha de la última exportación, primer arranque y datos rescatados |

## 11. Invariantes

1. Los ID de nodo y de tarea son únicos en el CSV de un dashboard.
2. El árbol no tiene ciclos y ningún nodo es su propio padre; las tareas cuelgan de nodos (no de tareas).
3. Σ pesos de las tareas de un nodo = 1 (± 0,02).
4. `0 ≤ pr ≤ 100` y en tareas `pr ∈ {0, 25, 50, 75, 100}`.
5. Si un nodo tiene tareas o subniveles con fechas: `start = mín`, `due = máx` de ellos.
6. `start ≤ due` en nodos y tareas.
7. Una actividad completada (`pr = 100`) no tiene recursos ni carga.
8. Cada actividad tiene `dur ≥ 1` y `start` vacío o fecha válida.
9. `d.csv` siempre se puede leer con `parsePbs`; si no, se aparta en `rejected` y se restaura `lastGood`.

Las comprobaciones que vigilan estos invariantes están en *Validación y pruebas*.
