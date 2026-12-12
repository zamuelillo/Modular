# Anexo · Inventario de funciones por módulo {#inventario}

Generado automáticamente desde `src/js` (`tools/gen-arch.mjs`). «Usa» indica los módulos de los que depende (número de referencias).

## 00 · Núcleo

Archivo `src/js/00-nucleo.js` · 80 líneas · 21 declaraciones. Usa: 06 (2), 08 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `APP_VERSION` | dato | 2 | 00 · Núcleo: estado persistente, almacenamiento base, constantes y utilidades compartidas por todos los módulos |
| `DB_KEY` | dato | 3 |  |
| `DEMO_FAMILIES` | dato | 4 |  |
| `DB` | dato | 5 |  |
| `Store` | dato | 6 |  |
| `mem` | dato | 9 | La app trabaja con una copia en memoria (lectura síncrona); cada cambio se escribe a IndexedDB y se refleja en localStorage como respaldo. La copia oficial se p |
| `SCHEMA` | dato | 10 |  |
| `newId` | función | 11 |  |
| `DAY` | dato | 12 |  |
| `HIRE_PREFIX` | dato | 13 |  |
| `esc` | función | 14 |  |
| `clean` | función | 15 |  |
| `cleanText` | función | 17 | Nombres de nodos, tareas y actividades: admiten comas y «;» (el CSV los exporta entre comillas); sin saltos de línea |
| `r4` | función | 19 | Redondeo a 4 decimales (pesos) |
| `toast` | función | 20 |  |
| `uiConfirm` | función | 27 |  |
| `today` | función | 34 | Descargas: en el visor de Claude pasan por la capacidad «downloads» (el visor pide confirmación); abierto directamente en un navegador se usa un enlace de desca |
| `saveFile` | función | 35 |  |
| `txtName` | dato | 65 |  |
| `showText` | función | 66 |  |
| `copyTxt` | función | 73 |  |

## 01 · Estado y datos de ejemplo

Archivo `src/js/01-estado-y-datos-ejemplo.js` · 49 líneas · 4 declaraciones. Usa: 06 (7), 00 (3), 04 (1), 07 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `globalNodes` | dato | 1 |  |
| `treeRoots` | dato | 2 |  |
| `DEMO_TEAM` | dato | 4 |  |
| `SAMPLE_CSV` | dato | 9 |  |

## 02 · CSV y cálculo PBS

Archivo `src/js/02-csv-y-calculo-pbs.js` · 405 líneas · 51 declaraciones. Usa: 03 (17), 01 (17), 19 (15), 06 (14), 00 (13), 08 (7), 22 (6), 16 (2), 04 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `toggleModal` | función | 2 |  |
| `loadSample` | función | 7 |  |
| `clearMemory` | función | 17 |  |
| `collapsed` | dato | 27 |  |
| `selectedId` | dato | 28 |  |
| `currentRoot` | dato | 29 |  |
| `editMode` | dato | 30 |  |
| `DESC_MAX` | dato | 32 | Descripción de nodo: texto libre de hasta DESC_MAX caracteres; sin «;» (separador del CSV) ni saltos de línea |
| `descClean` | función | 33 |  |
| `syncNodeDates` | función | 36 | Fechas: el nodo empieza con la primera de sus tareas y termina con la última; el peso se reparte por duración |
| `datesDerived` | función | 48 | Cada nodo empieza con la fecha más temprana y termina con la más tardía de sus tareas y de sus nodos inferiores |
| `rollDates` | función | 49 |  |
| `fixSum` | función | 63 |  |
| `normW` | función | 70 | Pesos: las tareas de cada nodo suman siempre 1 |
| `setWeight` | función | 77 | Fija el peso de una tarea y reparte el resto proporcionalmente |
| `KEYS` | dato | 87 | Avance propio = suma(peso x avance de sus tareas); null si no hay tareas. Sin datos económicos: el avance es solo técnico. |
| `zeroAgg` | función | 88 |  |
| `planFrac` | función | 90 | Fracción del plazo del nodo ya transcurrida (null sin fechas): para el estado automático |
| `aggOwn` | función | 94 |  |
| `combine` | función | 103 | Agrega componentes ponderando por su peso: el de cada hijo es su columna Weight (si falta, todos pesan igual); las tareas propias del nodo cuentan como un compo |
| `pesoNodo` | función | 110 |  |
| `agg` | función | 111 |  |
| `aggCalc` | dato | 112 |  |
| `pctOf` | función | 113 |  |
| `SEP` | dato | 117 | Lectura de CSV Separador: «;» por defecto (Excel en español); al leer se aceptan también «,» y tabulador. Comillas dobles como en Excel (RFC 4180): un texto ent |
| `detectSep` | función | 118 |  |
| `csvRows` | función | 131 | Filas del CSV: [{ ln: línea donde empieza, cells: [...] }]; las filas vacías se omiten |
| `cellOut` | función | 151 | Celda de salida: sin saltos de línea; entre comillas si lleva «;» o comillas Un texto que empieza por = + - @ va precedido de «'» para que la hoja de cálculo no |
| `listIn` | función | 152 |  |
| `fold` | función | 154 | Texto sin acentos, en minúsculas y sin espacios: para comparar cabeceras y nombres |
| `dateIn` | función | 156 | Fechas: AAAA-MM-DD, DD/MM/AAAA, D/M/AA (también con «-» o «.»), y el número de serie de Excel. Devuelve AAAA-MM-DD, '' o null (no válida) |
| `numIn` | función | 169 | Números en formato español o inglés: 12.500 · 12.500,75 · 1,5 · 0.25 · 1 234 € · 60 %. Devuelve número, NaN (no válido) o null (vacío). Con miles = false (pesos |
| `progressIn` | función | 182 | Avance en pasos de 25 (0, 25, 50, 75, 100); «x» = hecho. Devuelve { pr, raw } o null si no es válido |
| `parseTasks` | función | 191 |  |
| `parseMilestones` | función | 201 |  |
| `PBS_COLS` | dato | 210 | CSV de la PBS Columnas en el orden en que se exportan; al importar se reconocen por su nombre (en cualquier orden, en inglés o en español) |
| `PBS_HEADER` | función | 213 |  |
| `COL_ALIAS` | dato | 214 |  |
| `headKey` | función | 223 |  |
| `nameKey` | función | 224 |  |
| `analyzeCsv` | función | 227 | Analiza un CSV de la PBS sin tocar el estado. Devuelve los nodos y TODOS los errores y avisos con su línea. opts.team: personas del equipo para cotejar responsa |
| `parsePbs` | función | 318 | Lee el CSV de nodos sin tocar el estado; lanza Error con la línea del primer error |
| `lastCsvErr` | dato | 323 |  |
| `importCsv` | función | 325 | Botón «IMPORTAR DATOS»: misma revisión que el asistente (todos los errores con su línea; los avisos se confirman) |
| `processData` | función | 338 | Carga transaccional: si algo falla se vuelve al estado anterior y se explica el motivo |
| `ensureTaskIds` | función | 367 | Identificador estable de cada tarea: el del CSV o, si es nueva, NODO-T<n> libre (no cambia aunque se borren o reordenen otras) |
| `PRED_RE` | dato | 374 | Predecesoras en el CSV: ID (fin-inicio), ID:desfase o ID:desfase:TIPO (FI, II, FF, IF; al leer también FS, SS, SF). FI no se escribe; con otro tipo el desfase v |
| `predIn` | función | 375 |  |
| `predOut` | función | 380 |  |
| `persist` | función | 382 | Serializa el estado actual a CSV y lo guarda |
| `propagateRisk` | función | 399 |  |

## 03 · Árbol y navegación

Archivo `src/js/03-arbol-y-navegacion.js` · 201 líneas · 15 declaraciones. Usa: 02 (33), 00 (32), 01 (14), 16 (11), 12 (8), 07 (8), 06 (5), 05 (5), 14 (4), 08 (4), 10 (3), 13 (3), 11 (1).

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
| `team` | dato | 200 | Equipo del área |

## 04 · Equipo

Archivo `src/js/04-equipo.js` · 137 líneas · 22 declaraciones. Usa: 03 (39), 00 (15), 06 (14), 01 (7), 02 (7), 16 (3), 08 (3), 14 (2), 09 (2), 07 (1).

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
| `quitarDePlan` | función | 68 | Quita a una persona de las actividades de esos nodos (recurso y dedicación). La actividad de una tarea que se queda sin nadie no vuelve a tomar al responsable. |
| `delMember` | función | 74 |  |
| `affectedBy` | función | 86 |  |
| `toggleTeam` | función | 95 | Al desactivar a alguien de un nivel, se muestran sus asignaciones por debajo para reasignarlas |
| `pendingRs` | dato | 103 |  |
| `openReassign` | función | 104 |  |
| `closeReassign` | función | 113 |  |
| `confirmReassign` | función | 114 |  |
| `TAB` | dato | 121 |  |
| `initResizer` | función | 122 |  |

## 05 · KPIs y económico

Archivo `src/js/05-kpis-y-economico.js` · 55 líneas · 12 declaraciones. Usa: 00 (12), 01 (10), 03 (5), 02 (3), 16 (2).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `sinActivos` | función | 6 | TRL Productos desactivados (se activan y desactivan en modo edición): en visualización no aparecen en el inicio, los indicadores, el Gantt global ni los informe |
| `visible` | función | 7 |  |
| `productsList` | función | 8 |  |
| `TRL_DESC` | dato | 9 |  |
| `trlDesc` | función | 10 |  |
| `openTrl` | función | 11 |  |
| `pickTrl` | función | 17 |  |
| `prodOf` | función | 19 | Listas de nodos en riesgo / retrasados |
| `scopeNodes` | función | 20 |  |
| `showList` | función | 24 |  |
| `closeList` | función | 41 |  |
| `goNode` | función | 42 |  |

## 06 · Dashboards y configuración

Archivo `src/js/06-dashboards-y-configuracion.js` · 415 líneas · 58 declaraciones. Usa: 00 (91), 03 (50), 02 (47), 01 (37), 16 (25), 04 (12), 14 (7), 08 (6), 12 (3), 18 (3), 22 (2), 19 (1), 07 (1), 05 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `cur` | función | 1 |  |
| `dbSave` | función | 2 |  |
| `saveCsv` | función | 3 |  |
| `mkDash` | función | 5 |  |
| `initDB` | función | 6 |  |
| `setTitle` | función | 22 |  |
| `loadDash` | función | 26 |  |
| `quarantine` | función | 44 | Datos guardados que no se pueden cargar: se apartan (nunca se borran) y se vuelve a la última versión válida |
| `rescueBar` | función | 54 |  |
| `showRejected` | función | 64 |  |
| `dropRejected` | función | 65 |  |
| `rescueScreen` | función | 67 | Pantalla de rescate si el arranque falla por cualquier otra causa |
| `rescueText` | función | 75 |  |
| `rescueLastGood` | función | 76 |  |
| `rescueSample` | función | 77 |  |
| `openConfig` | función | 78 |  |
| `openDashSwitcher` | función | 79 |  |
| `closeDashSwitcher` | función | 83 |  |
| `openDash` | función | 84 |  |
| `renderDashList` | función | 85 |  |
| `delDash` | función | 94 |  |
| `toggleNewDash` | función | 103 |  |
| `createDash` | función | 104 |  |
| `renderFrame` | función | 121 | Cabecera del dashboard: título y cabeceras de producto |
| `setTitleCfg` | función | 130 |  |
| `addFam` | función | 131 |  |
| `renameFam` | función | 136 |  |
| `moveFam` | función | 143 |  |
| `delFam` | función | 149 |  |
| `familySelect` | función | 155 |  |
| `parseTeamCsv` | función | 161 | Equipo: importar CSV |
| `teamCsvText` | función | 170 |  |
| `applyTeamCsv` | función | 171 |  |
| `decodeText` | función | 198 | Texto de un archivo: UTF-8 y, si no lo es (CSV guardado por Excel en Windows), Windows-1252 |
| `readFileInto` | función | 202 |  |
| `showTab` | función | 210 |  |
| `NODE_TYPES` | dato | 224 | Crear nodos desde la interfaz |
| `NEXT_TYPE` | dato | 225 |  |
| `TYPE_PREFIX` | dato | 226 |  |
| `ADD_BTN` | dato | 227 |  |
| `newNodeCtx` | dato | 228 |  |
| `uniqueId` | función | 229 |  |
| `NN_SEL` | dato | 238 | parentId vacío = añadir producto; con parentId = añadir subnivel de ese nodo. Los campos siguen el orden y los nombres de las columnas del CSV (se muestran junt |
| `nnLab` | función | 239 |  |
| `openNewNode` | función | 240 |  |
| `nnVal` | función | 288 |  |
| `nnPreview` | función | 289 |  |
| `nnTeamPaint` | función | 290 |  |
| `nnOwner` | función | 291 | el responsable entra en el equipo y es el responsable por defecto de la tarea inicial |
| `nnDates` | función | 296 | la tarea inicial y el hito toman por defecto las fechas del nodo |
| `nnTemplate` | función | 301 | Plantilla con todas las columnas: nodo + subnivel + dos tareas + hito |
| `nnPending` | dato | 312 | Revisión del CSV antes de añadirlo: IDs renombrados, errores por línea, recálculos y validación |
| `nnPrepare` | función | 314 | CSV pegado en «Añadir desde CSV»: con cabecera (columnas por nombre, en cualquier orden) o sin ella (orden del CSV exportado) |
| `nnReview` | función | 335 |  |
| `importNodesCsv` | función | 356 | Añade los nodos revisados sin tocar lo que ya existe |
| `delNode` | función | 372 |  |
| `closeNewNode` | función | 390 |  |
| `createNode` | función | 391 |  |

## 07 · Productos e hitos

Archivo `src/js/07-productos-e-hitos.js` · 85 líneas · 7 declaraciones. Usa: 00 (22), 05 (7), 02 (6), 03 (4), 06 (2), 01 (2), 15 (1), 16 (1), 08 (1).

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

Archivo `src/js/08-motor-planificacion.js` · 805 líneas · 95 declaraciones. Usa: 06 (45), 01 (45), 00 (29), 02 (19), 22 (14), 03 (9), 07 (6), 09 (6), 10 (3), 12 (3), 16 (3), 05 (2), 11 (1), 13 (1), 15 (1).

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
| `isWork` | función | 24 |  |
| `countWork` | función | 25 |  |
| `CAL_SAMPLE` | dato | 26 |  |
| `openCal` | función | 27 |  |
| `closeCal` | función | 33 |  |
| `applyCal` | función | 34 |  |
| `TIPOS_DEP` | dato | 38 | Tipos de relación entre actividades: fin-inicio (FI, lo de siempre), inicio-inicio (II), fin-fin (FF) e inicio-fin (IF). Una dependencia sin tipo es FI. Se acep |
| `tipoDep` | función | 39 |  |
| `desdeInicio` | función | 40 | la predecesora cuenta desde su inicio |
| `alFin` | función | 41 | la restricción es sobre el fin de la sucesora |
| `tramosDe` | función | 44 | Tramos de una tarea (diseño, pruebas de fabricación, retrofits…): [{ id, nombre, dur, hueco }], dur en días hábiles y hueco = días hábiles mínimos antes del tra |
| `aplicarTramos` | función | 47 | Guarda los tramos saneados (ids únicos, dur ≥ 1, primer hueco 0) y fija dur = Σ(hueco + dur): el intervalo mínimo, que es lo que ve una versión anterior. Con un |
| `schedule` | función | 57 | Planificación hacia delante y hacia atrás en días hábiles (índices sobre la lista de días laborables) |
| `resInfo` | función | 123 | Carga por recurso: esfuerzo = días hábiles × dedicación; sobrecarga cuando la suma de dedicaciones supera el 100 % |
| `isOver` | función | 139 |  |
| `nodePlans` | función | 141 |  |
| `nodeItems` | función | 142 |  |
| `planItems` | función | 144 | Todas las actividades del dashboard, en el orden del árbol; cada una pertenece a un nodo |
| `doneNoRes` | función | 151 | Tarea al 100 %: sin recursos asignados; quien la realizó queda como track record dentro de la tarea de la PBS |
| `gplan` | función | 164 |  |
| `taskOf` | función | 168 | Tarea de la PBS = actividad de la planificación Cada tarea tiene un ID estable (t.id) y una sola actividad con el mismo ID (marca tk). Nombre, fechas, avance, p |
| `workEnd` | función | 170 | Último día hábil de una actividad que empieza en el día s y dura dur días hábiles |
| `nodeSpan` | función | 171 |  |
| `taskToItem` | función | 172 |  |
| `itemToTask` | función | 190 | Lo editado en la planificación (Gantt, ficha de la actividad) vuelve a la tarea de la PBS |
| `commitTaskEdits` | función | 201 | Guarda una edición de la planificación que afecta a tareas: recalcula fechas de nodos, actividades y CSV |
| `syncTaskPlan` | función | 204 | Sincroniza las actividades con las tareas. preds (carga manual de un CSV con columna Predecessors) fija las predecesoras. Los nodos hoja sin tareas tienen una a |
| `msOf` | función | 242 | Hito del nodo = hito de la planificación (2.0.19) Cada hito de la PBS (n.milestones) tiene un ID estable (m.id) y un solo hito en la planificación con el mismo  |
| `fechaOk` | función | 243 |  |
| `sincronizarHitos` | función | 244 |  |
| `itemToMs` | función | 273 | Lo editado en la planificación (Gantt, ficha del hito) vuelve al hito de la PBS |
| `conFecha` | función | 281 | Un hito sin fecha ni predecesoras no se dibuja (ni cuenta para las fechas del Gantt) |
| `autoPlan` | función | 282 |  |
| `migratePlans` | función | 283 |  |
| `planDrag` | dato | 301 | Arrastrar barras de la planificación: mover y alargar/acortar desde los bordes |
| `nextWork` | función | 302 |  |
| `dragRange` | función | 303 |  |
| `endDrag` | función | 338 |  |
| `intervalosTramos` | función | 371 | Mover un tramo dw días hábiles: cambian su hueco con el anterior y con el siguiente; los demás tramos no se mueven (mover el primero cambia el inicio de la tare |
| `moverTramo` | función | 372 |  |
| `redimTramo` | función | 383 | Alargar o acortar un tramo dw días hábiles tirando de su borde izquierdo ('tl') o derecho ('tr'). Los demás tramos no se mueven: cambia el hueco con el vecino ( |
| `rehacerTramos` | función | 392 | Rehace los tramos de la tarea a partir de sus intervalos: fusiona los que se tocan o solapan (nombre del primero; las dependencias del absorbido pasan al fusion |
| `puedeLineaBase` | función | 409 | Líneas base (2.0.18): fotos de las fechas calculadas, compartidas en la PBS (cur().lineasBase). La que se compara (cur().lineaBaseActiva) es de cada equipo. Gua |
| `lineaBaseActiva` | función | 410 |  |
| `quienSoy` | función | 411 |  |
| `guardarLineaBase` | función | 412 |  |
| `elegirLineaBase` | función | 427 |  |
| `borrarLineaBase` | función | 431 |  |
| `desvioDe` | función | 438 | Retraso del fin respecto a la línea base activa, en días hábiles (negativo = adelanto); 'nueva' si no estaba |
| `tramoEnlace` | función | 450 | Crear dependencias arrastrando (modo edición): de un asa (inicio/fin de una barra) al inicio o el fin de otra actividad. El tipo sale de los extremos: fin→inici |
| `crearDependencia` | función | 451 |  |
| `destinoDep` | función | 470 | Destino bajo el puntero: un asa, una barra o hito (mitad izquierda = inicio) o la fila de una actividad |
| `depDrag` | dato | 478 |  |
| `ancla` | función | 512 | Arrastrar hitos (modo edición; el rombo está en la fila de su nodo). En horizontal cambian de fecha (día hábil). En vertical se sueltan en otra fila: sobre otro |
| `extremoAncla` | función | 513 |  |
| `anclaTxt` | función | 514 |  |
| `idxDia` | función | 515 |  |
| `soltarEnActividad` | función | 518 | Soltar un hito sobre una actividad: queda donde se suelta. Después del fin (o a ±2 días hábiles, imán) se ancla al fin con el desfase correspondiente; antes del |
| `msDrag` | dato | 523 |  |
| `moverHito` | función | 554 |  |
| `guardarHito` | función | 584 | Guarda un hito editado en la planificación: su nombre y fecha pasan a la PBS (con sus fechas y el CSV) |
| `botonesSangria` | función | 590 | Reordenar actividades arrastrando su asa (⠿) en el Gantt: sobre una actividad se coloca delante o detrás (mitad superior o inferior de la fila); sobre un nodo,  |
| `actDrag` | dato | 602 |  |
| `limpiarMarca` | función | 603 |  |
| `moverActividad` | función | 632 |  |
| `estructuraPermitida` | función | 655 | Estructura desde el Gantt (2.0.31): sangrar / quitar sangría y ordenar nodos Quien solo es responsable de un producto no puede sacar nada de su producto. |
| `guardarEstructura` | función | 662 | El orden de globalNodes es el de las filas del CSV: se rehace recorriendo el árbol |
| `tipoBajo` | función | 670 |  |
| `retipar` | función | 671 |  |
| `moverRama` | función | 672 |  |
| `sangrar` | función | 681 | ⇥ Actividad: la de encima pasa a ser un nodo del nivel siguiente (mismo nombre) y esta cuelga de él. ⇥ Nodo: su hermano de encima pasa a ser su padre. |
| `quitarSangria` | función | 717 | ⇤ Actividad: pasa al nodo padre. ⇤ Nodo: sube un nivel y queda justo detrás de su antiguo padre. |
| `moverNodo` | función | 732 | Ordenar nodos entre hermanos (mismo padre) |
| `desanclarHito` | función | 740 |  |
| `setPlanStart` | función | 741 |  |
| `ganttOf` | dato | 742 |  |
| `planCollapsed` | dato | 743 |  |
| `togglePlan` | función | 744 |  |
| `planCollapseAll` | función | 745 |  |
| `refreshPlanView` | función | 750 |  |
| `cfYes` | dato | 758 | Confirmación dentro de la página (los diálogos del navegador no funcionan dentro del visor) |
| `cfClose` | función | 759 |  |
| `clearPlan` | función | 764 |  |
| `bubbleAt` | función | 773 |  |
| `showOverlap` | función | 789 | Al pulsar un recurso en rojo: tareas que se solapan con la suya |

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

Archivo `src/js/10-gantt.js` · 286 líneas · 16 declaraciones. Usa: 08 (77), 00 (72), 01 (11), 15 (9), 09 (9), 05 (7), 16 (5), 07 (5), 19 (3), 02 (3), 06 (3), 03 (3), 14 (2), 11 (1), 20 (1), 22 (1), 23 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `pbsWho` | función | 4 | Planificación por nodo (Gantt del nodo) y agregada Responsable en la PBS de la actividad de una tarea o de un nodo (NODO-A) |
| `ESCALAS` | dato | 10 | Escala de tiempos del Gantt: píxeles por día (null = todo el plan ajustado al ancho). Se recuerda en el equipo. |
| `planEscala` | función | 11 |  |
| `setPlanEscala` | función | 12 |  |
| `planIrHoy` | función | 13 |  |
| `MES3` | dato | 19 |  |
| `escalaTicks` | función | 20 |  |
| `planHTML` | función | 28 |  |
| `renderPlan` | función | 214 |  |
| `showNodePlan` | función | 221 | Gantt del nodo = planificación del nodo y de todo lo que cuelga de él |
| `showGantt` | función | 232 |  |
| `pintarLineas` | función | 236 | Dibuja las dependencias en píxeles: un tramo corto (8 px) hacia fuera del extremo de salida, codo, y entrada en horizontal con la punta de la flecha en el extre |
| `showCritical` | función | 260 |  |
| `pedirNombreLineaBase` | función | 273 | Línea base: guardar con nombre (en la barra del Gantt) y borrar con confirmación |
| `guardarLineaBaseUI` | función | 278 |  |
| `confirmarBorrarLineaBase` | función | 282 |  |

## 11 · Contrataciones, headhunter y utilidades

Archivo `src/js/11-contrataciones-headhunter-y-utilidades.js` · 194 líneas · 25 declaraciones. Usa: 00 (24), 08 (16), 06 (14), 07 (6), 05 (3), 12 (2), 02 (2), 03 (2), 09 (2), 01 (2), 20 (1).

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
| `hhAddCand` | función | 146 |  |
| `hhCand` | función | 153 |  |
| `hhDelCand` | función | 160 |  |
| `hhBrief` | función | 161 |  |
| `hhText` | función | 162 |  |
| `showHh` | función | 167 | Ficha de seguimiento de la búsqueda con headhunter |
| `showHr` | función | 188 |  |
| `showHrAll` | función | 189 |  |

## 12 · Proveedores y subcontratación

Archivo `src/js/12-proveedores-y-subcontratacion.js` · 181 líneas · 25 declaraciones. Usa: 00 (31), 06 (15), 07 (10), 08 (8), 16 (5), 01 (5), 05 (4), 02 (3), 03 (2), 20 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `provs` | función | 3 | Proveedores (configuración): lista cargada por CSV Dentro de Vértice la lista es del proyecto (motor): la carga 22-vertice.js en window.VX_PROVS (solo lectura a |
| `parseProvCsv` | función | 4 |  |
| `renderProv` | función | 13 |  |
| `SUB_ST` | dato | 23 | Módulo de Subcontratación Cada paquete admite varias solicitudes de oferta (a varios proveedores) y se adjudica a uno de ellos. Facturado: ya no queda nada por  |
| `SUB_COL` | dato | 24 |  |
| `OFF_ST` | dato | 25 |  |
| `subData` | función | 26 |  |
| `openSub` | función | 27 |  |
| `subPackages` | función | 29 | Paquetes: un paquete por nodo con nodo, tareas PBS o actividades de planificación asignadas a Subcontratación |
| `subD` | función | 47 |  |
| `subPo` | función | 49 |  |
| `subSet` | función | 54 |  |
| `subRequest` | función | 59 |  |
| `subOffer` | función | 70 |  |
| `subAward` | función | 71 |  |
| `subUnaward` | función | 79 |  |
| `subDelOffer` | función | 86 |  |
| `subRfq` | función | 87 |  |
| `subRelease` | función | 102 |  |
| `renderSub` | función | 112 |  |
| `subNodeIds` | función | 156 | Subcontratación: marcas en el dashboard y resumen |
| `subSummary` | función | 162 |  |
| `subTable` | función | 169 | Tabla de subcontratación (vista de dirección) |
| `repMode` | dato | 179 | Vistas de seguimiento (dirección / equipo) comparando con una foto anterior |
| `RANK` | dato | 180 |  |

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

Archivo `src/js/14-almacenamiento.js` · 164 líneas · 21 declaraciones. Usa: 00 (86), 22 (14), 06 (3), 02 (2), 23 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `idbOpen` | función | 2 | Persistencia local: IndexedDB + copias automáticas (estado base en 00 Núcleo). La PBS oficial vive en la carpeta del proyecto (22 Vértice) |
| `idbReq` | función | 12 |  |
| `idbGet` | función | 17 |  |
| `idbPut` | función | 18 |  |
| `idbDel` | función | 19 |  |
| `idbKeys` | función | 20 |  |
| `idbAll` | función | 21 |  |
| `savedAtOf` | función | 22 |  |
| `storeGet` | función | 41 |  |
| `storeSet` | función | 42 |  |
| `storeDel` | función | 50 |  |
| `resumenCopia` | función | 73 | Valida e instala una copia completa (se guarda antes una copia de seguridad de lo actual) Revisión antes de sustituir los datos por una copia: nodos y tareas de |
| `applyImport` | función | 78 |  |
| `exportBackup` | función | 91 |  |
| `importBackup` | función | 96 |  |
| `pasteImport` | función | 110 |  |
| `backupNow` | función | 117 |  |
| `restoreBackup` | función | 118 |  |
| `renderData` | función | 127 |  |
| `dataBanner` | función | 160 | Dentro de Vértice la PBS se guarda en la carpeta del proyecto: el estado lo dicen el indicador y el aviso de Vértice |
| `actCtx` | dato | 163 | Editar actividades e hitos (de cualquier nodo) |

## 15 · Actividades y generar plan

Archivo `src/js/15-actividades-y-generar-plan.js` · 498 líneas · 37 declaraciones. Usa: 08 (114), 00 (49), 01 (35), 14 (23), 02 (18), 03 (14), 06 (13), 16 (10), 09 (7), 19 (5), 12 (3), 05 (2).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `nextItemId` | función | 1 |  |
| `TITULO_TIPO` | dato | 8 | Predecesoras: cualquier actividad de la PBS (en el orden del árbol); las circulares se rechazan al guardar |
| `predList` | función | 11 | Predecesoras de toda la PBS agrupadas por nodo (en el orden del árbol); por cada una: tipo, desfase y, con tramos, el tramo de la predecesora del que sale (#ad- |
| `filtrarPreds` | función | 27 |  |
| `opcionesA` | función | 33 | Tramos en la ficha (actCtx.tramos mientras se edita; null = tarea continua) |
| `htmlTramos` | función | 34 |  |
| `leerTramos` | función | 41 |  |
| `tramosEditados` | función | 49 |  |
| `pintarTramos` | función | 58 |  |
| `dividirTramos` | función | 59 |  |
| `anadirTramo` | función | 64 |  |
| `quitarTramo` | función | 69 |  |
| `actNodeChanged` | función | 76 |  |
| `openAct` | función | 77 |  |
| `closeAct` | función | 122 |  |
| `saveAct` | función | 123 |  |
| `delAct` | función | 162 |  |
| `planFromNode` | función | 180 | Generar actividades desde las tareas de la PBS o importar un CSV, para un nodo |
| `parsePlanCsv` | función | 191 |  |
| `exportPlanCsv` | función | 208 |  |
| `applyPlanToPbs` | función | 219 |  |
| `planExportRows` | función | 235 | Exportar la planificación: PDF (Gantt) y Microsoft Project (XML) Filas en orden de la PBS: cada nodo es una fila resumen (con las fechas de sus actividades y su |
| `resumenActividades` | función | 260 | Para el resumen público (lo lee Costes): toda la PBS, sin el filtro de vista. Número EDT de cada nodo y actividades sin hitos (los hitos van aparte, con su fech |
| `planFileBase` | función | 286 |  |
| `slugFile` | función | 287 |  |
| `xmlEsc` | función | 288 |  |
| `MSP_TIPOS` | dato | 292 | Microsoft Project (MSPDI): Archivo › Abrir › XML en Project. Jerarquía PBS (EDT), fechas, duración en días hábiles, avance, dependencias de los cuatro tipos con |
| `planToMspdi` | función | 293 |  |
| `exportPlanProject` | función | 326 |  |
| `cargarJsPdf` | función | 332 | PDF: Gantt apaisado (A3) con la tabla EDT · nombre · inicio · fin · días · % · recursos y las barras en el tiempo. |
| `guardarBinario` | función | 337 |  |
| `planToPdf` | función | 346 |  |
| `exportPlanPdf` | función | 390 |  |
| `leerMspdi` | función | 400 | Importación desde Microsoft Project (XML MSPDI: en Project, Archivo › Guardar como › XML). Sin bibliotecas externas. Las tareas exportadas desde aquí llevan su  |
| `tipoHijo` | función | 428 |  |
| `analizarProject` | función | 430 | Propuesta de cambios (sin tocar nada): opciones { modo: 'nodos' / 'nodo', nodo } |
| `aplicarProject` | función | 471 |  |

## 16 · Edición y ficha de nodo

Archivo `src/js/16-edicion-y-ficha-de-nodo.js` · 281 líneas · 24 declaraciones. Usa: 00 (60), 02 (26), 01 (8), 03 (7), 08 (5), 06 (5), 04 (3), 05 (3), 07 (2), 10 (1), 15 (1), 20 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `update` | función | 3 | Edición en vivo |
| `autoStatus` | función | 15 | Estado según fecha límite y avance: vencido sin terminar = Delayed; avance muy por debajo de lo esperado (o plazo inminente con poco avance) = At Risk; en otro  |
| `typesFor` | función | 25 | Tipos permitidos según el nivel de jerarquía (el padre) |
| `typeSelect` | función | 29 |  |
| `setField` | función | 33 |  |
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
| `metaView` | función | 94 |  |
| `delTask` | función | 101 |  |
| `addTask` | función | 102 |  |
| `fichaBtn` | función | 115 | Botón para abrir la ficha de la actividad (dependencias, tramos, fecha límite) desde la vista del nodo |
| `setTask` | función | 116 |  |
| `setMilestone` | función | 126 |  |
| `delMilestone` | función | 127 |  |
| `addMilestone` | función | 128 |  |
| `renderDashboard` | función | 135 | Panel |

## 17 · Tema

Archivo `src/js/17-tema.js` · 7 líneas · 1 declaraciones. Usa: —.

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `applyTheme` | función | 2 | Tema claro / oscuro: sigue al sistema, como el resto de Vértice |

## 18 · Validación de datos

Archivo `src/js/18-validacion.js` · 165 líneas · 17 declaraciones. Usa: 00 (20), 03 (11), 09 (10), 02 (4), 08 (4), 01 (2), 06 (2), 20 (1), 05 (1).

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

Archivo `src/js/19-asistente.js` · 205 líneas · 36 declaraciones. Usa: 00 (56), 03 (15), 06 (11), 02 (11), 16 (10), 07 (4), 18 (3), 12 (2), 22 (2), 08 (2), 01 (2), 20 (1), 23 (1), 04 (1).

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
| `lintCsv` | función | 70 | revisión previa de un CSV: todos los errores con su línea Revisión de un CSV de la PBS: la misma que la carga (analyzeCsv); errores y avisos con su línea |
| `lintWarnHTML` | función | 71 |  |
| `lintHTML` | función | 72 |  |
| `treePreview` | función | 73 |  |
| `reviewHTML` | función | 78 |  |
| `wizApply` | función | 90 | aplicar |
| `wizRowNode` | función | 115 | pasos |
| `wizIsDesc` | función | 129 |  |
| `wizAddNode` | función | 130 |  |
| `wizNode` | función | 136 |  |
| `wizDelNode` | función | 146 |  |
| `wizList` | función | 152 |  |
| `wizItem` | función | 157 |  |
| `wizDelItem` | función | 158 |  |
| `drawWizard` | función | 160 |  |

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

## 22 · vertice

Archivo `src/js/22-vertice.js` · 513 líneas · 65 declaraciones. Usa: 02 (57), 06 (35), 00 (31), 03 (18), 01 (15), 12 (13), 04 (13), 07 (9), 08 (7), 16 (5), 05 (4), 11 (2), 15 (1), 18 (1), 19 (1), 20 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `VERTICE_INICIO` | dato | 11 | Módulo Planificación de Vértice (motor común + módulos) Planificación solo existe como módulo de Vértice (ya no hay versión independiente). · Motor: proyecto ac |
| `VX_FORMATO` | dato | 12 |  |
| `VX` | dato | 13 |  |
| `verticeCambiarPerfil` | función | 15 |  |
| `verticeDataHTML` | función | 16 |  |
| `vxJ` | función | 21 |  |
| `vxDir` | función | 22 |  |
| `vxDash` | función | 23 |  |
| `vxLinked` | función | 24 |  |
| `vxMe` | función | 25 |  |
| `vxCanWrite` | función | 28 | Roles estándar del módulo: editan el Técnico y el Responsable (el Administrador configura y asigna; el Revisor revisa). Sin registro de usuarios (proyecto antig |
| `vxOwner` | función | 30 | El responsable de un producto (dato del nodo: Owner = su nombre) edita ese producto aunque no tenga rol. |
| `vxOwnsAny` | función | 31 |  |
| `vxCanPublish` | función | 32 |  |
| `bloqueRol` | función | 36 | Cambios en bloque (2.0.31): importar, sustituir, restaurar, vaciar, cargar ejemplo Toda la PBS: Administrador de Planificación (el superusuario tiene todos los  |
| `puedeBloque` | función | 41 |  |
| `alcancesBloque` | función | 47 |  |
| `negarBloque` | función | 54 |  |
| `vxCanEditHere` | función | 55 |  |
| `VX_LOCAL` | dato | 60 | Lo que se comparte de un dashboard (sin lo propio de este equipo) |
| `vxShared` | función | 61 |  |
| `vxOrden` | función | 66 | Fusión a tres bandas (base = última versión común, l = local, r = publicada) La del motor común (motor/almacen/fusion.js); aquí solo las reglas de la PBS: filas |
| `VX_REGLAS` | dato | 67 |  |
| `vxMerge` | función | 78 |  |
| `vxReadOfficial` | función | 81 | Lectura y publicación en la carpeta del proyecto |
| `vxPending` | función | 86 |  |
| `vxApply` | función | 88 | Aplica una versión publicada en el dashboard local (y repinta conservando dónde estaba el usuario) |
| `vxPublish` | función | 107 | Publicación con el almacén común en modo copia (motor/almacen/almacen.js): bloqueo, fusión con lo publicado por otros y nueva revisión solo si cambia algo. La c |
| `vxCopia` | dato | 119 | Copia local para el almacén: lo compartido del dashboard, la versión común (base) y su revisión |
| `vxVaciarConflictos` | función | 128 |  |
| `vxSep` | dato | 133 | Deshacer / rehacer (motor/deshacer.js) Un paso por guardado local de la PBS del proyecto: los elementos que cambió (filas del CSV, actividades y líneas base por |
| `vxFoto` | función | 134 |  |
| `vxNombre` | función | 139 |  |
| `vxAnotarPaso` | función | 140 |  |
| `vxAplicarDeshacer` | función | 151 |  |
| `vxChanged` | función | 171 | Tras cada guardado local (dbSave): publica a los pocos segundos si es la PBS del proyecto |
| `vxProveedores` | función | 180 |  |
| `vxSync` | función | 200 |  |
| `vxCreateLocal` | función | 224 |  |
| `vxAdopt` | función | 231 | Primera vez: usar un dashboard de este equipo (o uno vacío) como la PBS del proyecto |
| `vxTeam` | función | 244 | Equipo = personas activas del registro; el perfil profesional se escribe en «Usuarios y roles» (planPerfil). d.perfiles queda como respaldo de los perfiles escr |
| `vxRegistro` | función | 260 |  |
| `VX_TEAM_MSG` | dato | 270 | El equipo se gestiona en «Usuarios y roles» de Vértice |
| `vxTeamLocked` | función | 271 |  |
| `vxUsuarios` | función | 272 |  |
| `vxHeader` | función | 275 | Aspecto de Vértice |
| `VX_SIGLAS` | dato | 301 |  |
| `vxFrase` | función | 302 |  |
| `vxCasoEn` | función | 315 |  |
| `vxCaso` | función | 321 |  |
| `vxTrazas` | función | 330 |  |
| `vxIr` | función | 339 |  |
| `vxResT` | dato | 345 |  |
| `vxResumenLuego` | función | 346 |  |
| `vxResumen` | función | 347 |  |
| `vxDemoTrazas` | función | 362 |  |
| `vxTabs` | función | 367 |  |
| `vxGuard` | función | 381 | Edición según el rol: sin rol, solo lectura; responsable de producto, solo sus productos |
| `VX_FASE` | dato | 388 |  |
| `vxPaint` | función | 389 |  |
| `vxBanner` | función | 399 |  |
| `vxPrepararPBS` | función | 408 |  |
| `vxBuscar` | función | 414 |  |
| `VX_TUT` | dato | 421 |  |
| `vxEstadoModal` | función | 427 |  |

## 23 · asistente importacion

Archivo `src/js/23-asistente-importacion.js` · 265 líneas · 23 declaraciones. Usa: 01 (30), 00 (28), 02 (10), 08 (10), 06 (9), 22 (8), 03 (8), 15 (5), 20 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `asi` | dato | 4 | Asistente único de importación (2.0.31) Archivo → Alcance → Revisión → Aplicar. Sustituye a «Importar datos», «Importación guiada», «Generar / importar» e «Impo |
| `ASI_PASOS` | dato | 5 |  |
| `PBS_CAMPOS` | dato | 6 |  |
| `ASI_NODO` | dato | 8 | Columna del CSV → campos del nodo / de la tarea |
| `ASI_TAREA` | dato | 9 |  |
| `asiTipo` | función | 10 |  |
| `openImport` | función | 20 |  |
| `closeImport` | función | 28 |  |
| `asiCargar` | función | 29 |  |
| `asiArchivo` | función | 37 |  |
| `asiGenerar` | función | 41 |  |
| `asiSet` | función | 42 |  |
| `asiIr` | función | 43 |  |
| `asiRama` | función | 48 | Nodos de la rama del alcance (null = toda la PBS) |
| `asiFilas` | función | 50 | Filas comparables de una PBS (nodos y tareas), por ID |
| `asiAceptados` | función | 60 | Qué entra de un CSV de la PBS con alcance de nodo: la rama del nodo (sus nodos y los nuevos que cuelgan de ella) |
| `asiRevisar` | función | 97 |  |
| `asiAplicar` | función | 147 |  |
| `fusionarPbs` | función | 165 | La rama del alcance se sustituye por lo que trae el fichero; lo demás de la PBS queda igual |
| `aplicarActividades` | función | 183 | Actividades de un CSV de planificación o generadas desde las tareas: se añaden o sustituyen las de sus nodos |
| `ASI_PLANTILLAS` | dato | 191 |  |
| `asiPintar` | función | 195 |  |
| `registroImportHTML` | función | 260 | Registro de importaciones (Configuración › Datos) |

## 24 · configuracion vertice

Archivo `src/js/24-configuracion-vertice.js` · 108 líneas · 7 declaraciones. Usa: 22 (19), 00 (17), 06 (6), 03 (4), 15 (3), 02 (3), 14 (2), 01 (2), 16 (1), 23 (1), 08 (1).

| Nombre | Tipo | Línea | Descripción |
|---|---|---|---|
| `vxCfgMontar` | función | 6 | Configuración dentro de Vértice: una sola pantalla Fuera de Vértice, Configuración conserva sus pestañas (dashboards, equipo, proveedores…). Dentro, el equipo,  |
| `vxCfgResumen` | función | 55 |  |
| `vxCfgProductos` | función | 68 |  |
| `vxCfgActivo` | función | 81 |  |
| `vxCfgAbrir` | función | 85 |  |
| `vxCfgAlta` | función | 86 |  |
| `renderVxConfig` | función | 90 |  |

