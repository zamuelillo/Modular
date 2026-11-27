# Anexo · Inventario de funciones por módulo {#inventario}

Generado automáticamente desde `src/js` (`tools/gen-arch.mjs`). «Usa» indica los módulos de los que depende (número de referencias).

## 00 · Núcleo

Archivo `src/js/00-nucleo.js` · 79 líneas · 24 declaraciones. Usa: 06 (2), 08 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `APP_VERSION` | dato | 2 | 00 · Núcleo: estado persistente, almacenamiento base, constantes y utilidades compartidas por todos los módulos |
| `DESK` | dato | 4 | App de escritorio (Electron): puente nativo y estado del archivo de proyecto (ver 21 Escritorio) |
| `desk` | dato | 5 | loading hasta terminar el arranque |
| `DESK_LAST` | dato | 6 |  |
| `DB_KEY` | dato | 7 |  |
| `DEMO_FAMILIES` | dato | 8 |  |
| `DB` | dato | 9 |  |
| `Store` | dato | 10 |  |
| `mem` | dato | 13 | La app trabaja con una copia en memoria (lectura síncrona); cada cambio se escribe a IndexedDB, se refleja en localStorage como respaldo y, si hay un archivo vi |
| `SCHEMA` | dato | 14 |  |
| `newId` | función | 15 |  |
| `DAY` | dato | 16 |  |
| `HIRE_PREFIX` | dato | 17 |  |
| `esc` | función | 18 |  |
| `clean` | función | 19 |  |
| `r4` | función | 21 | Redondeo a 4 decimales (pesos) |
| `eur` | función | 22 |  |
| `toast` | función | 23 |  |
| `uiConfirm` | función | 30 |  |
| `today` | función | 37 | Descargas: en el visor de Claude pasan por la capacidad «downloads» (el visor pide confirmación); abierto directamente en un navegador se usa un enlace de desca |
| `saveFile` | función | 38 |  |
| `txtName` | dato | 64 |  |
| `showText` | función | 65 |  |
| `copyTxt` | función | 72 |  |

## 01 · Estado y datos de ejemplo

Archivo `src/js/01-estado-y-datos-ejemplo.js` · 49 líneas · 4 declaraciones. Usa: 06 (7), 00 (3), 04 (1), 07 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `globalNodes` | dato | 1 |  |
| `treeRoots` | dato | 2 |  |
| `DEMO_TEAM` | dato | 4 |  |
| `SAMPLE_CSV` | dato | 9 |  |

## 02 · CSV y cálculo PBS

Archivo `src/js/02-csv-y-calculo-pbs.js` · 256 líneas · 35 declaraciones. Usa: 01 (15), 06 (12), 03 (8), 00 (7), 08 (4), 16 (2), 04 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `toggleModal` | función | 2 |  |
| `loadSample` | función | 7 |  |
| `clearMemory` | función | 13 |  |
| `collapsed` | dato | 22 |  |
| `selectedId` | dato | 23 |  |
| `currentRoot` | dato | 24 |  |
| `editMode` | dato | 25 |  |
| `DESC_MAX` | dato | 27 | Descripción de nodo: texto libre de hasta DESC_MAX caracteres; sin «;» (separador del CSV) ni saltos de línea |
| `descClean` | función | 28 |  |
| `parseTasks` | función | 30 |  |
| `syncNodeDates` | función | 43 | Fechas: el nodo empieza con la primera de sus tareas y termina con la última; el peso se reparte por duración |
| `datesDerived` | función | 55 | Cada nodo empieza con la fecha más temprana y termina con la más tardía de sus tareas y de sus nodos inferiores |
| `rollDates` | función | 56 |  |
| `fixSum` | función | 70 |  |
| `normW` | función | 77 | Pesos: las tareas de cada nodo suman siempre 1 |
| `setWeight` | función | 84 | Fija el peso de una tarea y reparte el resto proporcionalmente |
| `KEYS` | dato | 94 | Avance propio = suma(peso x avance); null si no hay tareas |
| `zeroAgg` | función | 95 |  |
| `inRdi` | función | 97 | Nodo I+D+I (o dentro de uno): las tareas solo cuantifican peso |
| `planFrac` | función | 98 |  |
| `aggOwn` | función | 102 |  |
| `combine` | función | 117 | Agrega componentes ponderando por presupuesto (los de presupuesto 0 pesan como la media) |
| `aggCalc` | función | 129 |  |
| `agg` | función | 131 | I+D+I: el coste es un techo de gasto fijo; no se agrega al coste de niveles superiores |
| `pctOf` | función | 141 |  |
| `parseMilestones` | función | 142 |  |
| `SEP` | dato | 150 | Separador de CSV: «;» por defecto (Excel en español); se aceptan también «,» y tabulador al leer |
| `detectSep` | función | 151 |  |
| `cellOut` | función | 156 |  |
| `listIn` | función | 157 |  |
| `parsePbs` | función | 159 | Lee el CSV de nodos sin tocar el estado; lanza Error con la línea si es inválido |
| `lastCsvErr` | dato | 205 |  |
| `processData` | función | 207 | Carga transaccional: si algo falla se vuelve al estado anterior y se explica el motivo |
| `persist` | función | 236 | Serializa el estado actual a CSV y lo guarda |
| `propagateRisk` | función | 250 |  |

## 03 · Árbol y navegación

Archivo `src/js/03-arbol-y-navegacion.js` · 208 líneas · 15 declaraciones. Usa: 00 (34), 02 (33), 01 (14), 16 (10), 12 (8), 07 (8), 06 (5), 14 (4), 08 (4), 10 (3), 13 (3), 05 (3), 11 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `refreshTree` | función | 2 |  |
| `buildTreeDOM` | función | 12 |  |
| `allNodes` | función | 60 | Navegación: Dashboard <-> Producto |
| `STC` | dato | 61 |  |
| `stc` | función | 62 |  |
| `applyView` | función | 64 |  |
| `openProduct` | función | 81 |  |
| `syncMode` | función | 90 |  |
| `toggleMode` | función | 96 |  |
| `goHome` | función | 104 |  |
| `famCollapsed` | función | 112 | Cabeceras (familias) colapsadas en el dashboard: tarjetas reducidas al mínimo |
| `toggleFam` | función | 113 |  |
| `setAllFam` | función | 114 |  |
| `renderHome` | función | 118 |  |
| `team` | dato | 207 | Equipo del área |

## 04 · Equipo

Archivo `src/js/04-equipo.js` · 128 líneas · 21 declaraciones. Usa: 03 (38), 00 (15), 06 (14), 02 (7), 01 (6), 16 (3), 14 (2), 08 (2), 07 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `ensureTeam` | función | 2 | Las personas que ya figuran como responsables en la PBS pasan a estar disponibles para asignarlas como recursos |
| `teamLoad` | función | 10 |  |
| `teamSave` | función | 11 |  |
| `ownerSelect` | función | 12 |  |
| `redraw` | función | 17 |  |
| `openTeam` | función | 18 |  |
| `closeTeam` | función | 19 |  |
| `renderTeam` | función | 20 |  |
| `addMember` | función | 29 |  |
| `renameRefs` | función | 40 | Cambiar el nombre de una persona actualiza todas sus referencias: responsable y equipo de nodos, responsable (o track record) de tareas y recursos, dedicaciones |
| `renameMember` | función | 54 |  |
| `setMemberRole` | función | 65 |  |
| `delMember` | función | 66 |  |
| `affectedBy` | función | 77 |  |
| `toggleTeam` | función | 86 | Al desactivar a alguien de un nivel, se muestran sus asignaciones por debajo para reasignarlas |
| `pendingRs` | dato | 94 |  |
| `openReassign` | función | 95 |  |
| `closeReassign` | función | 104 |  |
| `confirmReassign` | función | 105 |  |
| `TAB` | dato | 112 |  |
| `initResizer` | función | 113 |  |

## 05 · KPIs y económico

Archivo `src/js/05-kpis-y-economico.js` · 83 líneas · 14 declaraciones. Usa: 00 (27), 01 (10), 02 (7), 03 (4), 12 (2), 16 (2).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `productsList` | función | 3 | Valor ganado / análisis económico / TRL |
| `TRL_DESC` | dato | 4 |  |
| `trlDesc` | función | 5 |  |
| `ratio` | función | 6 |  |
| `f2` | función | 7 |  |
| `idxCls` | función | 8 |  |
| `openTrl` | función | 9 |  |
| `pickTrl` | función | 15 |  |
| `showEco` | función | 16 |  |
| `prodOf` | función | 47 | Listas de nodos en riesgo / retrasados |
| `scopeNodes` | función | 48 |  |
| `showList` | función | 52 |  |
| `closeList` | función | 69 |  |
| `goNode` | función | 70 |  |

## 06 · Dashboards y configuración

Archivo `src/js/06-dashboards-y-configuracion.js` · 406 líneas · 57 declaraciones. Usa: 00 (90), 03 (49), 02 (44), 01 (36), 16 (25), 04 (10), 14 (7), 08 (6), 12 (3), 18 (3), 19 (1), 21 (1), 07 (1), 05 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `cur` | función | 1 |  |
| `dbSave` | función | 2 |  |
| `saveCsv` | función | 3 |  |
| `mkDash` | función | 4 |  |
| `initDB` | función | 5 |  |
| `setTitle` | función | 21 |  |
| `loadDash` | función | 25 |  |
| `quarantine` | función | 43 | Datos guardados que no se pueden cargar: se apartan (nunca se borran) y se vuelve a la última versión válida |
| `rescueBar` | función | 53 |  |
| `showRejected` | función | 63 |  |
| `dropRejected` | función | 64 |  |
| `rescueScreen` | función | 66 | Pantalla de rescate si el arranque falla por cualquier otra causa |
| `rescueText` | función | 74 |  |
| `rescueLastGood` | función | 75 |  |
| `rescueSample` | función | 76 |  |
| `openConfig` | función | 77 |  |
| `openDashSwitcher` | función | 78 |  |
| `closeDashSwitcher` | función | 82 |  |
| `openDash` | función | 83 |  |
| `renderDashList` | función | 84 |  |
| `delDash` | función | 93 |  |
| `toggleNewDash` | función | 102 |  |
| `createDash` | función | 103 |  |
| `renderFrame` | función | 120 | Cabecera del dashboard: título y cabeceras de producto |
| `setTitleCfg` | función | 129 |  |
| `addFam` | función | 130 |  |
| `renameFam` | función | 135 |  |
| `moveFam` | función | 142 |  |
| `delFam` | función | 148 |  |
| `familySelect` | función | 154 |  |
| `parseTeamCsv` | función | 160 | Equipo: importar CSV |
| `teamCsvText` | función | 169 |  |
| `applyTeamCsv` | función | 170 |  |
| `readFileInto` | función | 196 |  |
| `showTab` | función | 204 |  |
| `NODE_TYPES` | dato | 217 | Crear nodos desde la interfaz |
| `NEXT_TYPE` | dato | 218 |  |
| `TYPE_PREFIX` | dato | 219 |  |
| `ADD_BTN` | dato | 220 |  |
| `newNodeCtx` | dato | 221 |  |
| `uniqueId` | función | 222 |  |
| `NN_SEL` | dato | 231 | parentId vacío = añadir producto; con parentId = añadir subnivel de ese nodo. Los campos siguen el orden y los nombres de las columnas del CSV (se muestran junt |
| `nnLab` | función | 232 |  |
| `openNewNode` | función | 233 |  |
| `nnVal` | función | 283 |  |
| `nnPreview` | función | 284 |  |
| `nnTeamPaint` | función | 285 |  |
| `nnOwner` | función | 286 | el responsable entra en el equipo y es el responsable por defecto de la tarea inicial |
| `nnDates` | función | 291 | la tarea inicial y el hito toman por defecto las fechas del nodo |
| `nnTemplate` | función | 296 | Plantilla con todas las columnas: nodo + subnivel + dos tareas + hito |
| `nnPending` | dato | 307 | Revisión del CSV antes de añadirlo: IDs renombrados, errores por línea, recálculos y validación |
| `nnPrepare` | función | 308 |  |
| `nnReview` | función | 326 |  |
| `importNodesCsv` | función | 347 | Añade los nodos revisados sin tocar lo que ya existe |
| `delNode` | función | 363 |  |
| `closeNewNode` | función | 381 |  |
| `createNode` | función | 382 |  |

## 07 · Productos e hitos

Archivo `src/js/07-productos-e-hitos.js` · 85 líneas · 7 declaraciones. Usa: 00 (20), 05 (6), 02 (6), 03 (4), 06 (2), 01 (2), 16 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `kpBox` | función | 3 | Resumen de productos (sin datos económicos) y detalle de hito |
| `showProducts` | función | 4 |  |
| `showMilestone` | función | 23 |  |
| `hideMsBubble` | función | 46 | Bocadillo de hito en el Gantt |
| `initBubble` | función | 47 |  |
| `showMsBubble` | función | 52 |  |
| `planMode` | dato | 84 | Planificación de proyectos (días hábiles) |

## 08 · Motor de planificación

Archivo `src/js/08-motor-planificacion.js` · 272 líneas · 42 declaraciones. Usa: 06 (20), 01 (13), 16 (5), 00 (5), 03 (5), 02 (4), 10 (3), 12 (3), 07 (3), 09 (2), 11 (1), 13 (1), 15 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `toDay` | función | 1 | fechas imposibles (2027-13-45) → null |
| `fromDay` | función | 2 |  |
| `todayDay` | función | 3 |  |
| `plans` | función | 4 |  |
| `curPlan` | función | 5 |  |
| `snapPr` | función | 6 |  |
| `allocOf` | función | 7 |  |
| `openPlan` | función | 8 |  |
| `calCache` | dato | 11 | Calendario laboral: lunes a viernes, con no laborables y laborables extra importados por CSV (Date,Name,Type) |
| `calSets` | función | 12 |  |
| `isWork` | función | 25 |  |
| `countWork` | función | 26 |  |
| `CAL_SAMPLE` | dato | 27 |  |
| `openCal` | función | 28 |  |
| `closeCal` | función | 34 |  |
| `applyCal` | función | 35 |  |
| `schedule` | función | 38 | Planificación hacia delante y hacia atrás en días hábiles (índices sobre la lista de días laborables) |
| `resInfo` | función | 85 | Carga por recurso: esfuerzo = días hábiles × dedicación; sobrecarga cuando la suma de dedicaciones supera el 100 % |
| `isOver` | función | 100 |  |
| `nodePlans` | función | 102 |  |
| `nodeItems` | función | 103 |  |
| `planItems` | función | 105 | Todas las actividades del dashboard, en el orden del árbol; cada una pertenece a un nodo |
| `doneNoRes` | función | 112 | Tarea al 100 %: sin recursos asignados; quien la realizó queda como track record dentro de la tarea de la PBS |
| `gplan` | función | 125 |  |
| `syncTaskPlan` | función | 129 | Los planes antiguos (independientes) pasan a colgar de su nodo Las tareas de la PBS pasan a la planificación: cada tarea se siembra una sola vez (lo borrado o v |
| `autoPlan` | función | 144 |  |
| `migratePlans` | función | 145 |  |
| `planDrag` | dato | 163 | Arrastrar barras de la planificación: mover y alargar/acortar desde los bordes |
| `nextWork` | función | 164 |  |
| `dragRange` | función | 165 |  |
| `endDrag` | función | 193 |  |
| `setPlanStart` | función | 209 |  |
| `ganttOf` | dato | 210 |  |
| `planCollapsed` | dato | 211 |  |
| `togglePlan` | función | 212 |  |
| `planCollapseAll` | función | 213 |  |
| `refreshPlanView` | función | 218 |  |
| `cfYes` | dato | 226 | Confirmación dentro de la página (los diálogos del navegador no funcionan dentro del visor) |
| `cfClose` | función | 227 |  |
| `clearPlan` | función | 232 |  |
| `bubbleAt` | función | 240 |  |
| `showOverlap` | función | 256 | Al pulsar un recurso en rojo: tareas que se solapan con la suya |

## 09 · Recursos y reparto

Archivo `src/js/09-recursos-y-reparto.js` · 85 líneas · 10 declaraciones. Usa: 00 (6), 08 (5), 06 (3), 11 (1), 03 (1), 05 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `isSub` | función | 1 |  |
| `isHire` | función | 2 |  |
| `hireRole` | función | 3 |  |
| `roleOf` | función | 4 |  |
| `wOf` | función | 5 |  |
| `clusterize` | función | 6 |  |
| `distribute` | función | 15 | Reparte la dedicación de una persona entre sus tareas simultáneas según el peso. Si alguna quedase por debajo del 40 %, la de menor peso se descarta (queda sin  |
| `pendingAlloc` | dato | 31 |  |
| `proposeAlloc` | función | 32 |  |
| `applyAlloc` | función | 63 |  |

## 10 · Gantt

Archivo `src/js/10-gantt.js` · 165 líneas · 6 declaraciones. Usa: 08 (41), 00 (40), 01 (11), 09 (9), 15 (7), 07 (5), 02 (3), 03 (3), 16 (2), 05 (2), 11 (1), 20 (1), 06 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `pbsWho` | función | 4 | Planificación por nodo (Gantt del nodo) y agregada Responsable en la PBS de una actividad generada desde una tarea o nodo (id NODO-T<n> / NODO-A) |
| `planHTML` | función | 10 |  |
| `renderPlan` | función | 137 |  |
| `showNodePlan` | función | 143 | Gantt del nodo = planificación del nodo y de todo lo que cuelga de él |
| `showGantt` | función | 153 |  |
| `showCritical` | función | 154 |  |

## 11 · Contrataciones, headhunter y utilidades

Archivo `src/js/11-contrataciones-headhunter-y-utilidades.js` · 197 líneas · 25 declaraciones. Usa: 00 (26), 08 (16), 06 (14), 07 (6), 05 (3), 12 (2), 02 (2), 03 (2), 09 (2), 01 (2), 20 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `openHires` | función | 3 | Módulo de contrataciones propuestas |
| `todayIdx` | función | 4 |  |
| `hireTasks` | función | 6 | Tareas de todos los nodos asignadas a contrataciones, con su tiempo pendiente |
| `optimizeHires` | función | 20 | Optimización: por perfil, se agrupan las tareas pendientes en el mínimo de personas sin superar el 100 % diario |
| `currentHires` | función | 35 | Contrataciones tal y como están asignadas en la planificación (una por nombre), incluidas las ya completadas |
| `applyHireOpt` | función | 47 |  |
| `renderHires` | función | 61 |  |
| `hireStore` | dato | 93 | Perfiles para RRHH (texto listo para publicar) y visor de textos |
| `hrText` | función | 95 | Perfil de puesto para publicar en RRHH: un perfil por rol, con tantas posiciones como personas optimizadas |
| `showRoleNeed` | función | 116 | Dónde se necesita un perfil: tareas pendientes agrupadas por nodo (tipo de nodo, sin ruta) |
| `HH_ST` | dato | 129 | Externalización por headhunter: seguimiento como en subcontratación |
| `HH_COL` | dato | 130 |  |
| `CAND_ST` | dato | 131 |  |
| `hhData` | función | 132 |  |
| `hhD` | función | 133 |  |
| `hhBadge` | función | 134 |  |
| `hhSet` | función | 138 |  |
| `hhAddCand` | función | 147 |  |
| `hhCand` | función | 154 |  |
| `hhDelCand` | función | 161 |  |
| `hhBrief` | función | 162 |  |
| `hhText` | función | 163 |  |
| `showHh` | función | 168 | Ficha de seguimiento de la búsqueda con headhunter |
| `showHr` | función | 191 |  |
| `showHrAll` | función | 192 |  |

## 12 · Proveedores y subcontratación

Archivo `src/js/12-proveedores-y-subcontratacion.js` · 195 líneas · 28 declaraciones. Usa: 00 (36), 06 (18), 07 (10), 08 (8), 16 (5), 02 (4), 05 (4), 01 (4), 03 (2), 20 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `provs` | función | 2 | Proveedores (configuración): lista cargada por CSV |
| `parseProvCsv` | función | 3 |  |
| `provCsvText` | función | 12 |  |
| `renderProv` | función | 13 |  |
| `addProv` | función | 22 |  |
| `delProv` | función | 30 |  |
| `applyProvCsv` | función | 31 |  |
| `SUB_ST` | dato | 41 | Módulo de Subcontratación Cada paquete admite varias solicitudes de oferta (a varios proveedores) y se adjudica a uno de ellos. |
| `SUB_COL` | dato | 42 |  |
| `OFF_ST` | dato | 43 |  |
| `subData` | función | 44 |  |
| `openSub` | función | 45 |  |
| `subPackages` | función | 47 | Paquetes: un paquete por nodo con nodo, tareas PBS o actividades de planificación asignadas a Subcontratación |
| `subD` | función | 65 |  |
| `subSet` | función | 66 |  |
| `subRequest` | función | 71 |  |
| `subOffer` | función | 82 |  |
| `subAward` | función | 83 |  |
| `subUnaward` | función | 91 |  |
| `subDelOffer` | función | 97 |  |
| `subRfq` | función | 98 |  |
| `subRelease` | función | 114 |  |
| `renderSub` | función | 124 |  |
| `subNodeIds` | función | 170 | Subcontratación: marcas en el dashboard y resumen |
| `subSummary` | función | 176 |  |
| `subTable` | función | 183 | Tabla de subcontratación (para análisis económico y vista de dirección) |
| `repMode` | dato | 193 | Vistas de seguimiento (dirección / equipo) comparando con una foto anterior |
| `RANK` | dato | 194 |  |

## 13 · Informes

Archivo `src/js/13-informes.js` · 82 líneas · 6 declaraciones. Usa: 02 (11), 00 (11), 12 (8), 05 (7), 07 (6), 03 (5), 06 (5), 16 (1), 20 (1), 08 (1), 01 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `openRep` | función | 1 |  |
| `snapNow` | función | 2 |  |
| `takeSnap` | función | 11 |  |
| `setRepBase` | función | 17 |  |
| `repDiff` | función | 18 |  |
| `renderRep` | función | 34 |  |

## 14 · Almacenamiento

Archivo `src/js/14-almacenamiento.js` · 220 líneas · 23 declaraciones. Usa: 00 (158), 06 (5), 21 (2), 02 (2), 03 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `idbOpen` | función | 2 | Persistencia: IndexedDB + copias automáticas + archivo de proyecto en disco (estado base en 00 Núcleo) |
| `idbReq` | función | 12 |  |
| `idbGet` | función | 17 |  |
| `idbPut` | función | 18 |  |
| `idbDel` | función | 19 |  |
| `idbKeys` | función | 20 |  |
| `idbAll` | función | 21 |  |
| `savedAtOf` | función | 22 |  |
| `storeGet` | función | 48 |  |
| `storeSet` | función | 49 |  |
| `storeDel` | función | 58 |  |
| `applyImport` | función | 101 | Valida e instala una copia completa (se guarda antes una copia de seguridad de lo actual) |
| `exportBackup` | función | 113 |  |
| `importBackup` | función | 118 |  |
| `pasteImport` | función | 131 |  |
| `linkFile` | función | 137 |  |
| `openLinkedFile` | función | 148 |  |
| `unlinkFile` | función | 160 |  |
| `backupNow` | función | 161 |  |
| `restoreBackup` | función | 162 |  |
| `renderData` | función | 169 |  |
| `dataBanner` | función | 208 | Aviso en el dashboard cuando los datos solo viven en el navegador |
| `actCtx` | dato | 219 | Editar actividades e hitos (de cualquier nodo) |

## 15 · Actividades y generar plan

Archivo `src/js/15-actividades-y-generar-plan.js` · 161 líneas · 15 declaraciones. Usa: 08 (46), 00 (25), 01 (16), 03 (12), 14 (10), 02 (7), 06 (6), 09 (4), 16 (3).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `nextItemId` | función | 1 |  |
| `predList` | función | 8 | Predecesoras: solo las del mismo nodo y las del nodo inmediatamente superior |
| `actNodeChanged` | función | 17 |  |
| `openAct` | función | 18 |  |
| `closeAct` | función | 49 |  |
| `saveAct` | función | 50 |  |
| `delAct` | función | 71 |  |
| `planFromNode` | función | 80 | Generar actividades desde las tareas de la PBS o importar un CSV, para un nodo |
| `parsePlanCsv` | función | 91 |  |
| `exportPlanCsv` | función | 110 |  |
| `applyPlanToPbs` | función | 121 |  |
| `openGen` | función | 134 |  |
| `closeGen` | función | 145 |  |
| `genSrcChange` | función | 146 |  |
| `runGen` | función | 151 |  |

## 16 · Edición y ficha de nodo

Archivo `src/js/16-edicion-y-ficha-de-nodo.js` · 306 líneas · 23 declaraciones. Usa: 00 (66), 02 (31), 01 (8), 03 (7), 06 (5), 04 (3), 05 (3), 07 (2), 10 (1), 20 (1), 08 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `update` | función | 3 | Edición en vivo |
| `autoStatus` | función | 14 | Estado según fecha límite y avance: vencido sin terminar = Delayed; avance muy por debajo de lo esperado (o plazo inminente con poco avance) = At Risk; en otro  |
| `typesFor` | función | 24 | Tipos permitidos según el nivel de jerarquía (el padre) |
| `typeSelect` | función | 28 |  |
| `setField` | función | 32 |  |
| `setProgress` | función | 52 |  |
| `descendantsOf` | función | 59 |  |
| `parentSelect` | función | 60 |  |
| `setParent` | función | 66 |  |
| `INP` | dato | 73 |  |
| `families` | función | 74 |  |
| `famList` | función | 75 |  |
| `descCounter` | función | 77 | Descripción breve (cualquier nodo; recomendada en productos) |
| `descEdit` | función | 78 |  |
| `metaEdit` | función | 82 |  |
| `metaView` | función | 95 |  |
| `delTask` | función | 103 |  |
| `addTask` | función | 104 |  |
| `setTask` | función | 117 |  |
| `setMilestone` | función | 127 |  |
| `delMilestone` | función | 128 |  |
| `addMilestone` | función | 129 |  |
| `renderDashboard` | función | 136 | Panel |

## 17 · Tema

Archivo `src/js/17-tema.js` · 18 líneas · 4 declaraciones. Usa: —.

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `THEME_KEY` | dato | 2 | Tema claro / oscuro: botón ☀/☾; sin elección guardada sigue al sistema |
| `themeStored` | función | 3 |  |
| `applyTheme` | función | 4 |  |
| `toggleTheme` | función | 9 |  |

## 18 · Validación de datos

Archivo `src/js/18-validacion.js` · 165 líneas · 17 declaraciones. Usa: 00 (22), 03 (11), 09 (10), 02 (4), 08 (4), 01 (2), 06 (2), 20 (1), 05 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `VAL_LOG` | dato | 3 | Validación de datos (antes «módulo debug»): comprueba los datos introducidos sin modificarlos validateData() revisa el dashboard activo; validateData({ GN, team |
| `VAL_ISO` | función | 6 |  |
| `validateData` | función | 8 |  |
| `valCount` | función | 90 |  |
| `valInspect` | función | 93 | Inspector: ficha completa de un nodo, actividad o recurso |
| `VAL_COL` | dato | 109 | Lista de hallazgos (se reutiliza en el asistente y en la importación guiada) |
| `valListHTML` | función | 110 |  |
| `valState` | dato | 119 | Ventana «Validación de datos» |
| `ensureValModal` | función | 120 |  |
| `openValidation` | función | 129 |  |
| `closeValidation` | función | 130 |  |
| `valTab` | función | 131 |  |
| `valSet` | función | 132 |  |
| `drawValidation` | función | 133 |  |
| `valCopy` | función | 151 |  |
| `valTimer` | dato | 153 | Contador en el botón de la cabecera (errores en rojo, si no avisos en ámbar) |
| `refreshValBadge` | función | 154 |  |

## 19 · Asistente de datos

Archivo `src/js/19-asistente.js` · 236 líneas · 36 declaraciones. Usa: 00 (56), 02 (13), 03 (11), 06 (11), 16 (10), 07 (4), 18 (3), 12 (2), 08 (2), 01 (2), 20 (1), 04 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `WIZ_STEPS` | dato | 3 | Asistente de datos: creación guiada desde cero e importación guiada de CSV El borrador se guarda en DB.wizard, así que se puede cerrar y retomar más tarde. |
| `WIZ_IMPORT` | dato | 4 |  |
| `WIZ_PFX` | dato | 5 |  |
| `wizNew` | función | 6 |  |
| `W` | función | 7 |  |
| `wizSave` | función | 8 |  |
| `WI` | dato | 9 |  |
| `WB` | dato | 10 |  |
| `ensureWizModal` | función | 12 |  |
| `openWizard` | función | 21 |  |
| `closeWizard` | función | 27 |  |
| `wizDiscard` | función | 28 |  |
| `wizGo` | función | 29 |  |
| `wizSet` | función | 30 |  |
| `wizTeam` | función | 33 | utilidades del borrador |
| `wizTeamOpts` | función | 34 |  |
| `wizNodeId` | función | 35 |  |
| `wizDepth` | función | 41 |  |
| `wizOrdered` | función | 42 | árbol en orden padre → hijos |
| `wizStepOk` | función | 47 |  |
| `wizCsv` | función | 58 | construcción del CSV a partir del borrador |
| `lintCsv` | función | 69 | revisión previa de un CSV: todos los errores con su línea |
| `lintWarnHTML` | función | 103 |  |
| `lintHTML` | función | 104 |  |
| `treePreview` | función | 105 |  |
| `reviewHTML` | función | 110 |  |
| `wizApply` | función | 122 | aplicar |
| `wizRowNode` | función | 146 | pasos |
| `wizIsDesc` | función | 160 |  |
| `wizAddNode` | función | 161 |  |
| `wizNode` | función | 167 |  |
| `wizDelNode` | función | 177 |  |
| `wizList` | función | 183 |  |
| `wizItem` | función | 188 |  |
| `wizDelItem` | función | 189 |  |
| `drawWizard` | función | 191 |  |

## 20 · Manual integrado

Archivo `src/js/20-manual.js` · 44 líneas · 7 declaraciones. Usa: 00 (6).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `helpBtn` | función | 2 | Manual integrado: generado en el build a partir de docs/manual.md (MANUAL = [{ id, title, html, text, subs }]) |
| `manSec` | dato | 3 |  |
| `ensureManModal` | función | 4 |  |
| `openManual` | función | 16 |  |
| `closeManual` | función | 26 |  |
| `manSearch` | función | 27 |  |
| `drawManual` | función | 28 |  |

## 21 · escritorio

Archivo `src/js/21-escritorio.js` · 90 líneas · 11 declaraciones. Usa: 00 (90), 06 (9), 14 (2), 19 (2), 17 (1), 18 (1), 20 (1), 03 (1), 02 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `deskState` | función | 5 | 21 · Escritorio: integración con la app de escritorio (Electron). Sin window.pbsDesktop no hace nada El proyecto vive en un archivo .pbs.json (la copia completa |
| `deskFileLabel` | función | 6 |  |
| `deskRemember` | función | 7 |  |
| `deskChanged` | función | 8 | lo llama dbSave en cada guardado interno |
| `deskSafeName` | función | 13 |  |
| `deskSave` | función | 14 |  |
| `deskSaveAs` | función | 25 |  |
| `deskOpen` | función | 35 | Abre un archivo de proyecto (con diálogo si no se indica ruta) |
| `deskNew` | función | 47 |  |
| `deskExportCsv` | función | 59 |  |
| `deskDataHTML` | función | 61 | Bloque de la pestaña DATOS en escritorio (sustituye al «archivo vinculado» del navegador) |

