---
title: PBS Dashboard · Diseño de arquitectura
version: 1.0
---

# PBS Dashboard · Diseño de arquitectura

## 1. Objetivo del documento

Describe la arquitectura de PBS Dashboard 1.0: contexto, capas, módulos, flujos de datos, secuencias principales, construcción y despliegue, y el diseño de cada uno de los 21 módulos (00 a 20). Las estructuras de datos se detallan en *Estructuras de datos* y la validación en *Validación y pruebas*. El inventario completo de funciones (generado del código) va en el anexo de este documento.

## 2. Contexto

```mermaid
flowchart LR
  U([Usuario]) --> V["Visor de artefactos de Claude<br/>(claude.ai)"]
  U --> C["Navegador<br/>(HTML abierto en Chrome/Edge)"]
  V --> APP["PBS Dashboard<br/>HTML único"]
  C --> APP
  APP <--> IDB[("IndexedDB<br/>pbs_portfolio")]
  APP <--> LS[("localStorage<br/>espejo y preferencias")]
  APP <-. "File System Access" .-> F[["Archivo de proyecto<br/>.pbs.json"]]
  APP -- "capacidad downloads<br/>o enlace de descarga" --> D[["CSV · JSON · TXT"]]
  CSV[["CSV de PBS / plan /<br/>equipo / proveedores / calendario"]] --> APP
  CDN["Tailwind CSS 3.4.17<br/>(cdn.tailwindcss.com)"] --> APP
```

- **Sin servidor**: toda la lógica corre en el navegador. Los datos viven en el almacenamiento del navegador del usuario (por origen: el visor de Claude y el HTML abierto en Chrome no comparten datos).
- **Única dependencia externa en ejecución**: Tailwind CSS desde CDN.

## 3. Vista lógica por capas

```mermaid
flowchart TB
  subgraph P["Presentación"]
    direction LR
    M03["03 Árbol y navegación"] --- M16["16 Edición y ficha de nodo"] --- M10["10 Gantt"]
    M04["04 Equipo"] --- M05["05 KPIs y económico"] --- M07["07 Productos e hitos"]
    M11["11 Contrataciones"] --- M12["12 Subcontratación"] --- M13["13 Informes"]
    M17["17 Tema"] --- M20["20 Manual"]
  end
  subgraph H["Herramientas de datos"]
    direction LR
    M06["06 Dashboards y configuración"] --- M15["15 Actividades y generar plan"]
    M18["18 Validación de datos"] --- M19["19 Asistente"]
  end
  subgraph D["Dominio y cálculo"]
    direction LR
    M02["02 CSV y cálculo PBS"] --- M08["08 Motor de planificación"] --- M09["09 Recursos y reparto"]
  end
  subgraph S["Estado y persistencia"]
    direction LR
    M00["00 Núcleo (DB, Store, utilidades)"] --- M01["01 Estado global"] --- M14["14 Almacenamiento"]
  end
  P --> H --> D --> S
  P --> D
```

| Capa | Responsabilidad | Regla |
|---|---|---|
| Presentación | Pintar vistas como HTML generado (plantillas) y recoger eventos | Nunca guarda directamente: modifica a través de `update`/`setField`/funciones de dominio |
| Herramientas de datos | Altas, importaciones, asistente, validación, configuración | Validan antes de aplicar; la validación es solo lectura |
| Dominio y cálculo | Lectura/validación de CSV, agregados, fechas, planificación, cargas | Funciones deterministas sobre el estado en memoria |
| Estado y persistencia | Núcleo (`DB`, `Store`, constantes y utilidades), estado global (`globalNodes`, `treeRoots`) y guardado | Toda escritura pasa por `persist` → `dbSave` → `Store` |

## 4. Componentes en ejecución

```mermaid
flowchart TB
  subgraph Memoria
    DB["DB<br/>{current, list[], wizard}"]
    GN["globalNodes / treeRoots<br/>(árbol reconstruido)"]
    TEAM["team[]"]
  end
  CSV["d.csv<br/>(fuente de verdad del árbol)"] -- "parsePbs" --> GN
  GN -- "persist (exporta)" --> CSV
  DB --- CSV
  DB --- NP["d.nodePlans<br/>(actividades)"]
  GN -- "syncTaskPlan" --> NP
  NP -- "gplan + schedule" --> SCH["Planificación calculada<br/>(res: inicio, fin, holgura, crítica)"]
  SCH -- "resInfo" --> RI["Cargas por persona"]
  DB -- "dbSave" --> ST["Store<br/>IndexedDB + localStorage"]
  ST -- "copias cada 30 min (10)" --> BK[("backups")]
```

## 5. Flujo de datos principal

```mermaid
flowchart TB
  A["CSV (pegado, archivo, asistente o alta)"] --> L["lintCsv<br/>todos los errores con línea"]
  L -->|sin errores| P["parsePbs<br/>nodos + filas Task + validación estructural"]
  L -->|errores| X["Se muestran y no se aplica"]
  P -->|excepción| RB["Rollback: se mantiene lo anterior"]
  P --> RD["rollDates + normW<br/>fechas y pesos"]
  RD --> SY["syncTaskPlan<br/>tareas → actividades"]
  SY --> V["Vistas (inicio, ficha, Gantt, informes)"]
  V -->|edición| UP["update / setField / setTask"]
  UP --> RD
  UP --> PE["persist → d.csv"]
  PE --> SV["dbSave → Store"]
  SV --> VB["refreshValBadge<br/>(validación en segundo plano)"]
```

## 6. Secuencias principales

### 6.1 Carga de un CSV

```mermaid
sequenceDiagram
  actor U as Usuario
  participant UI as Ventana de datos
  participant PD as processData
  participant PP as parsePbs
  participant SY as syncTaskPlan
  participant ST as Store
  U->>UI: Pega o abre CSV y pulsa IMPORTAR
  UI->>PD: processData(true)
  PD->>PP: parsePbs(texto)
  alt CSV no válido
    PP-->>PD: error con número de línea
    PD-->>UI: mensaje y se conservan los datos anteriores
  else CSV válido
    PP-->>PD: nodos y raíces
    PD->>PD: rollDates()
    PD->>SY: syncTaskPlan(update = true)
    PD->>PD: persist() · refreshTree() · applyView()
    PD->>ST: dbSave() (lastGood = csv)
    PD-->>UI: cierra la ventana
  end
```

### 6.2 Arranque y recuperación de datos dañados

```mermaid
sequenceDiagram
  participant B as Arranque (initDB)
  participant ST as Store
  participant LD as loadDash
  participant PD as processData
  B->>ST: leer DB (IndexedDB, si no localStorage)
  ST-->>B: DB o vacío (se crea el ejemplo)
  B->>LD: loadDash(current)
  LD->>PD: processData(false)
  alt datos guardados no cargan
    PD-->>LD: false
    LD->>LD: quarantine(d): rejected = csv, csv = lastGood
    LD->>PD: processData(false) con la última versión válida
    LD-->>B: rescueBar (aviso con «Ver datos apartados» y «Copias»)
  else correcto
    PD-->>LD: true
  end
  LD->>LD: migratePlans · autoPlan (siembra) · refreshTree
```

### 6.3 Edición de una tarea

```mermaid
sequenceDiagram
  actor U as Usuario
  participant F as Ficha del nodo
  participant UP as update(id, fn)
  participant ST as Store
  U->>F: cambia avance / fechas / responsable
  F->>UP: setProgress o setTask
  UP->>UP: fn(nodo) · rollDates() (fechas y pesos)
  UP->>UP: persist() (regenera d.csv)
  UP->>ST: dbSave() → refreshValBadge()
  UP->>F: refreshTree() · renderDashboard()
```

### 6.4 Arrastre de una barra en el Gantt

```mermaid
sequenceDiagram
  actor U as Usuario
  participant G as Gantt (planHTML)
  participant DR as Arrastre (pointer events)
  participant P as Actividad (nodePlans)
  U->>G: pointerdown en barra o borde (data-drag)
  G->>DR: planDrag = {modo, x0, días/píxel}
  U->>DR: pointermove
  DR->>DR: dragRange → vista previa y etiqueta de fechas
  U->>DR: pointerup
  DR->>P: mover: start · borde dcho: dur · borde izdo: start + dur
  DR->>G: dbSave() · refreshPlanView()
```

### 6.5 Asistente: crear desde cero

```mermaid
sequenceDiagram
  actor U as Usuario
  participant W as Asistente
  participant DB as DB.wizard (borrador)
  participant V as validateData / lintCsv
  participant PD as processData
  U->>W: pasos 1–5 (dashboard, organización, árbol, tareas, hitos)
  W->>DB: wizSave() en cada cambio
  U->>W: paso 6 Revisión
  W->>W: wizCsv() (CSV oficial)
  W->>V: lintCsv + validateData({GN, team})
  V-->>W: estructura, errores y avisos
  U->>W: Crear
  W->>PD: mkDash + loadDash + processData(true)
  W->>DB: DB.wizard = null
```

## 7. Ciclos de vida

```mermaid
stateDiagram-v2
  direction LR
  state "Headhunter" as HH {
    [*] --> Propuesta
    Propuesta --> EncargoEnviado: empresa elegida
    EncargoEnviado --> CandidatosPresentados
    CandidatosPresentados --> Entrevistas
    Entrevistas --> Oferta
    Oferta --> Incorporado
  }
  state "Subcontratación" as SC {
    [*] --> Propuesto
    Propuesto --> SolicitudDeOferta: RFQ a proveedores
    SolicitudDeOferta --> Adjudicado: oferta elegida
    Adjudicado --> EnCurso
    EnCurso --> Entregado
  }
```

## 8. Construcción, pruebas y despliegue

```mermaid
flowchart TB
  subgraph Fuentes
    SRC["src/index.html<br/>src/head · src/css · src/html<br/>src/js/00…24"]
    MAN["docs/manual.md"]
    GT["tools/gen-theme.py"] --> SRC
  end
  SRC --> BLD["tools/build.mjs"]
  MAN --> BLD
  BLD --> DIST["dist/pbs-dashboard.html<br/>(paso intermedio)"]
  DIST --> APPB["tools/build-app.mjs<br/>(Tailwind 3.4 compilado)"]
  APPB --> APP["app/modulos/planificacion/index.html<br/>(módulo de Vértice)"]
  APP --> T["tests/*.test.mjs<br/>node:test + Playwright, app/ servida por HTTP"]
  MAN --> DOC["tools/make-docs.mjs"]
  DOC --> PDF["dist/docs/*.pdf · *.md"]
  SRC --> GA["tools/gen-arch.mjs"] --> INV["Inventario y dependencias"]
```

- **Ensamblado**: `src/index.html` contiene directivas `<!-- @include ruta -->`, `<!-- @include-dev ruta -->` y `<!-- @manual docs/manual.md -->`. El build las resuelve y produce un HTML intermedio; `tools/build-app.mjs` sustituye el CDN de Tailwind por el CSS compilado y escribe el módulo de Vértice. Falla si queda una directiva sin resolver.
- **Orden de los módulos**: se concatenan en un único `<script>` en orden numérico; comparten el ámbito global. Las funciones declaradas con `function` se elevan; las `const/let` dependen del orden.
- **Pruebas**: `./run-tests.sh` construye y ejecuta la batería completa contra el módulo dentro de Vértice (sirve `app/` por HTTP con el usuario de demostración).
- **Despliegue**: `app/modulos/planificacion/index.html` se sube al repositorio y se distribuye con Vértice. Desde la 2.0.35 no hay página web independiente ni app de escritorio propia.

## 9. Decisiones de arquitectura

| # | Decisión | Motivo | Consecuencia |
|---|---|---|---|
| A1 | HTML único sin servidor | Se carga como módulo dentro de Vértice, sin bundler | La PBS del proyecto se comparte por la carpeta del proyecto |
| A2 | El CSV del dashboard es la fuente de verdad del árbol | Formato abierto, editable fuera de la app, exportable | Toda edición regenera el CSV (`persist`) |
| A3 | Carga transaccional y cuarentena | Una carga errónea bloqueaba la app | Nunca se pierden datos; se restaura `lastGood` |
| A4 | Módulos concatenados (sin bundler) | Mantener el HTML legible y el build trivial | Dependencias implícitas por ámbito global; orden relevante |
| A5 | Tema por variables CSS bajo la paleta de Tailwind | No reescribir cientos de clases | Paleta generada por script |
| A6 | Validación como módulo de producción, solo lectura | Detectar datos incorrectos introducidos | Reutilizada por asistente e importaciones |
| A7 | Manual desde Markdown incrustado en el build | Una sola fuente para app y PDF | El build requiere `marked` |
| A8 | Planificación solo como módulo de Vértice (2.0.35) | Un único sitio donde se usa y se prueba | Se retiran la web independiente, la app Electron y el archivo vinculado; los datos del proyecto van a la carpeta del proyecto |

## 10. Riesgos y deuda técnica

- **Deuda resuelta en la 1.0**: las constantes y utilidades compartidas que habían quedado repartidas tras la división inicial (`DB`, `DB_KEY`, `Store`, `SCHEMA`, `mem`, `newId`, `DAY`, `HIRE_PREFIX`, `MIN_ALLOC`, `SUBC`, `esc`, `clean`, `r4`, `eur`, `toast`, `uiConfirm`, `today`, `saveFile`, `showText`, `copyTxt`) están ahora en el módulo **00 Núcleo**. La dependencia 14 → 13 (107 referencias) ha desaparecido; los módulos dependen del núcleo, que no depende de ninguno.
- **Ámbito global compartido**: los módulos se comunican por nombres globales; un nombre repetido entre módulos rompe en ejecución (lo detectan los tests de humo).
- **Identidad de tareas por posición** (`NODO-Tn`): renumeración al borrar tareas intermedias.

## 11. Diseño de cada módulo

Para cada módulo: responsabilidad, estado que gestiona, interfaz principal, dependencias y notas de diseño.

### 11.0 · 00 Núcleo
- **Responsabilidad**: estado persistente y base de almacenamiento, constantes y utilidades compartidas. Es el primer módulo del script y no depende de ningún otro.
- **Estado**: `APP_VERSION`, `DB`, `DB_KEY`, `DEMO_FAMILIES`, `Store` (motor y estado de guardado), `mem` (copia en memoria), `SCHEMA`, `BACKUP_EVERY`, `BACKUP_KEEP`, `txtName`.
- **Interfaz**: `newId`, `DAY`, `HIRE_PREFIX`, `MIN_ALLOC`, `SUBC`; `esc`, `clean`, `r4`, `eur`; `toast`, `uiConfirm`; `today`, `saveFile` (capacidad `downloads` / enlace / texto), `showText`, `copyTxt`.
 Las dependencias se calculan del código (anexo y grafo de la sección 12).

### 11.1 · 01 Estado y datos de ejemplo
- **Responsabilidad**: declarar el estado global del árbol y los datos de demostración.
- **Estado**: `globalNodes` (id → nodo), `treeRoots` (nodos raíz), `DEMO_TEAM`, `SAMPLE_CSV`.
- **Notas**: primer módulo del script; el resto lo usa directamente.

### 11.2 · 02 CSV y cálculo PBS
- **Responsabilidad**: leer y escribir el CSV de la PBS y calcular agregados.
- **Estado**: `collapsed`, `selectedId`, `currentRoot`, `editMode`, `lastCsvErr`.
- **Interfaz**: `parsePbs(raw)` → `{nodes, roots}` o excepción con línea; `processData(manual)` (carga transaccional); `persist()` (regenera el CSV); `detectSep`, `cellOut`, `listIn`; `parseTasks`, `parseMilestones` (formato antiguo); `normW`, `fixSum`, `setWeight` (pesos); `syncNodeDates`, `rollDates`, `datesDerived` (fechas); `agg`, `aggCalc`, `aggOwn`, `combine`, `pctOf`, `planFrac` (avance y económico); `descClean`, `DESC_MAX`.
- **Dependencias**: 01, 03 (repintado), 06 (dashboard actual), 08 (sincronización del plan).
- **Notas**: `parsePbs` valida cabecera, columnas, ID vacíos o repetidos, padres, ciclos y filas Task; `processData` revierte ante cualquier error.

### 11.3 · 03 Árbol y navegación
- **Responsabilidad**: árbol lateral, cambio de vistas, modo edición e inicio.
- **Estado**: `team` (equipo activo), familias plegadas (`pbs_fam_col`).
- **Interfaz**: `refreshTree`, `buildTreeDOM`, `applyView`, `openProduct`, `goHome`, `toggleMode`/`syncMode`, `renderHome`, `toggleFam`/`setAllFam`, `allNodes`.
- **Dependencias**: 02, 01, 16, 12, 07.

### 11.4 · 04 Equipo
- **Responsabilidad**: equipo del dashboard, responsables, reasignación y redimensionado del panel del árbol.
- **Interfaz**: `ensureTeam`, `teamLoad`/`teamSave`, `ownerSelect`, `renderTeam`, `addMember`/`delMember`, `affectedBy`, `openReassign`/`confirmReassign`, `toggleTeam`, `initResizer`.
- **Notas**: quitar a una persona avisa del número de asignaciones afectadas.

### 11.5 · 05 KPIs y económico
- **Responsabilidad**: indicadores, TRL, ratios económicos y listados.
- **Interfaz**: `productsList`, `prodOf`, `scopeNodes`, `showEco`, `ratio`, `idxCls`, `openTrl`/`pickTrl`, `showList`/`closeList`, `goNode`.

### 11.6 · 06 Dashboards y configuración
- **Responsabilidad**: ciclo de vida de los dashboards, arranque, recuperación, configuración y alta de nodos.
- **Interfaz**: `cur`, `dbSave`, `mkDash`, `initDB`, `loadDash`, `quarantine`, `rescueBar`/`rescueScreen`, `openConfig`, `createDash`/`delDash`, familias (`addFam`, `renameFam`, `moveFam`, `delFam`), equipo por CSV (`parseTeamCsv`, `applyTeamCsv`), alta de nodos (`openNewNode`, `createNode`, `uniqueId`, `nnTemplate`, `nnPrepare`, `nnReview`, `importNodesCsv`), `delNode`, `readFileInto`.
- **Notas**: la ventana de alta refleja las columnas del CSV; el alta desde CSV pasa por `lintCsv` y `validateData` antes de aplicar.

### 11.7 · 07 Productos e hitos
- **Responsabilidad**: listado de productos y burbujas de hitos.
- **Interfaz**: `kpBox`, `showProducts`, `showMilestone`, `showMsBubble`/`hideMsBubble`; estado `planMode`; constante `DAY`.

### 11.8 · 08 Motor de planificación
- **Responsabilidad**: calendario laboral, cálculo de la planificación, cargas, siembra desde tareas, arrastre y vista de planificación.
- **Estado**: `calCache`, `planDrag`, `ganttOf`, `planCollapsed`.
- **Interfaz**: `toDay`/`fromDay`, `isWork`, `countWork`, `calSets`; `schedule(plan)` → `{res, days, cyc}`; `resInfo(plan, sch)` → cargas por persona; `isOver`; `nodePlans`, `nodeItems`, `planItems`, `gplan` (incluye hitos PBS como virtuales); `doneNoRes` (completadas sin recursos, saneado); `syncTaskPlan(update)`, `autoPlan`, `migratePlans`; arrastre (`dragRange`, `endDrag`); `togglePlan`, `planCollapseAll`, `refreshPlanView`; `clearPlan`.
- **Notas**: `schedule` trabaja en días hábiles con predecesoras fin→inicio y desfase; detecta ciclos; calcula holgura y ruta crítica.

### 11.9 · 09 Recursos y reparto
- **Responsabilidad**: reparto de dedicación por peso y propuesta de contrataciones.
- **Interfaz**: `isSub`, `isHire`, `hireRole`, `roleOf`, `wOf`, `clusterize`, `distribute`, `proposeAlloc`, `applyAlloc`; estado `pendingAlloc`.
- **Notas**: mínimo de dedicación por tarea (`MIN_ALLOC`); ignora tareas completadas.

### 11.10 · 10 Gantt
- **Responsabilidad**: dibujo del Gantt (filas, barras, hitos, dependencias SVG, etiquetas, cargas).
- **Interfaz**: `planHTML(scopeId)`, `renderPlan`, `showNodePlan`, `showGantt`, `showCritical`, `pbsWho`.
- **Notas**: colores por variables de tema; barras con `data-drag` para el arrastre.

### 11.11 · 11 Contrataciones, headhunter y utilidades
- **Responsabilidad**: contrataciones propuestas, optimización, headhunter y perfiles RRHH.
- **Estado**: `hireStore`, `txtName`; datos en `d.hh`.
- **Interfaz**: `hireTasks`, `optimizeHires`, `currentHires`, `applyHireOpt`, `renderHires`; headhunter (`hhData`, `hhSet`, `hhAddCand`, `showHh`, `hhText`); `hrText`, `showHr`/`showHrAll`.

### 11.12 · 12 Proveedores y subcontratación
- **Responsabilidad**: lista de proveedores y paquetes subcontratados.
- **Interfaz**: `provs`, `parseProvCsv`, `renderProv`; `subData`, `subPackages`, `subD`, `subSet`, `subRequest`, `subOffer`, `subAward`/`subUnaward`, `subRfq`, `subRelease`, `renderSub`, `subSummary`, `subTable`.

### 11.13 · 13 Informes
- **Responsabilidad**: fotos de seguimiento y comparativas (dirección y equipo).
- **Interfaz**: `openRep(kind)`, `snapNow`, `takeSnap`, `setRepBase`, `repDiff`, `renderRep`.

### 11.14 · 14 Almacenamiento
- **Responsabilidad**: IndexedDB, espejo en localStorage, copias, archivo vinculado, importación y exportación.
- **Interfaz**: `idbOpen`, `idbGet`/`idbPut`/`idbDel`/`idbKeys`/`idbAll`, `storeGet`/`storeSet`/`storeDel`, `exportBackup`, `importBackup`, `pasteImport`, `applyImport`, `linkFile`/`openLinkedFile`/`unlinkFile`, `backupNow`, `restoreBackup`, `renderData`, `dataBanner`.

### 11.15 · 15 Actividades y generar plan
- **Responsabilidad**: ventana de actividad (recursos, predecesoras, dedicación) y generación/importación de la planificación.
- **Interfaz**: `openAct`/`saveAct`/`delAct`, `predList`, `nextItemId`, `planFromNode`, `parsePlanCsv`, `exportPlanCsv`, `applyPlanToPbs`, `openGen`/`runGen`.

### 11.16 · 16 Edición y ficha de nodo
- **Responsabilidad**: punto único de modificación de nodos y la ficha del nodo.
- **Interfaz**: `update(id, fn)` (aplica, recalcula fechas, persiste y repinta), `setField`, `setProgress`, `setTask`/`addTask`/`delTask`, hitos (`setMilestone`, `addMilestone`, `delMilestone`), `setParent`, `typesFor`, `autoStatus`, `descEdit`, `metaEdit`/`metaView`, `renderDashboard`.

### 11.17 · 17 Tema
- **Responsabilidad**: tema claro/oscuro.
- **Interfaz**: `applyTheme`, `toggleTheme`, `themeStored`; escucha `prefers-color-scheme`. Complemento en `src/head/theme-init.js` (aplica antes de pintar).

### 11.18 · 18 Validación de datos
- **Responsabilidad**: comprobar los datos sin modificarlos y mostrar los hallazgos.
- **Interfaz**: `validateData(src?)` → `{R: [{sev, area, msg, ref}], ctx}`; `valInspect`; `valListHTML`; ventana (`openValidation`, `drawValidation`, `valTab`, `valCopy`); `refreshValBadge` (contador en cabecera, diferido 300 ms); `VAL_LOG` (errores de ejecución).

### 11.19 · 19 Asistente de datos
- **Responsabilidad**: creación guiada e importación guiada de CSV.
- **Estado**: `DB.wizard` (borrador persistente).
- **Interfaz**: `openWizard(mode)`, `drawWizard`, `wizGo`/`wizStepOk`, edición del borrador (`wizSet`, `wizNode`, `wizAddNode`, `wizList`, `wizItem`), `wizCsv`, `lintCsv(raw)` → `{errors, warns, rows}`, `reviewHTML`, `wizApply`.

### 11.20 · 20 Manual integrado
- **Responsabilidad**: manual dentro de la app y ayuda contextual.
- **Estado**: `MANUAL` (generado en el build), `manSec`.
- **Interfaz**: `openManual(id)`, `closeManual`, `manSearch`, `drawManual`, `helpBtn(sección)`; F1 y Escape.

## 12. Matriz de dependencias entre módulos

Número de referencias de cada módulo (fila) a nombres declarados en otro módulo (columna). Generada del código por `tools/gen-arch.mjs`; la vista por capas de la sección 3 resume las relaciones principales.

@include generado/matriz-dependencias.md
