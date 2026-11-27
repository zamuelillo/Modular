# Anexo · Catálogo de pruebas {#catalogo}

Generado de `tests/*.test.mjs` (`tools/gen-test-catalog.mjs`). Última ejecución: tests 99 · pass 99 · fail 0.

## Lógica (cálculo, CSV, planificación) · `logic.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-001 | detecta el separador ; , y tabulador | ✔ |
| P-002 | lee el CSV mini: nodos, tareas por filas Task y jerarquía | ✔ |
| P-003 | el mismo CSV separado por comas da el mismo resultado | ✔ |
| P-004 | rechaza CSV no válido (…) (varios casos) | ✔ (6) |
| P-005 | una carga no válida no cambia los datos (rollback) | ✔ |
| P-006 | exporta con ; y cabecera completa; ida y vuelta sin pérdidas | ✔ |
| P-007 | formato antiguo (columna Tasks) se lee y se exporta como filas Task equivalentes | ✔ |
| P-008 | pesos por duración cuando todas las tareas tienen fechas | ✔ |
| P-009 | avance del nodo = Σ peso × avance de sus tareas | ✔ |
| P-010 | sin fechas en todas las tareas se respetan los pesos del CSV | ✔ |
| P-011 | fechas: cada nodo toma el mínimo y máximo de sus tareas y nodos inferiores | ✔ |
| P-012 | cambiar una fecha de tarea sube por el árbol | ✔ |
| P-013 | fechas calculadas se marcan como derivadas | ✔ |
| P-014 | al cargar un CSV las tareas pasan a la planificación con sus fechas | ✔ |
| P-015 | calendario: la duración cuenta días hábiles (salta fines de semana) | ✔ |
| P-016 | predecesora fin-inicio retrasa la sucesora | ✔ |
| P-017 | sobrecarga: dos tareas solapadas de la misma persona al 100 % | ✔ |
| P-018 | una tarea completada no cuenta para sobrecargas ni conserva recursos | ✔ |
| P-019 | una tarea completada de la PBS guarda quién la hizo dentro de la tarea | ✔ |
| P-020 | saneado de datos dañados: fecha inválida y duración no numérica | ✔ |
| P-021 | cada tarea tiene siempre su actividad; la actividad propia de un nodo sin tareas, borrada, no reaparece salvo en carga manual | ✔ |
| P-022 | carga manual quita del Gantt las actividades de tareas eliminadas del CSV | ✔ |
| P-023 | carga manual reescribe fechas/avance de la tarea en el Gantt; conserva recursos | ✔ |
| P-024 | contrataciones: una tarea pendiente con perfil de contratación cuenta; una completada no | ✔ |
| P-025 | proponer reparto ignora tareas completadas | ✔ |
| P-026 | caso grande (111 nodos, 400 tareas) carga y planifica en menos de 3 s | ✔ |

## Extremo a extremo (uso real) · `e2e.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-027 | arranque limpio con los datos de ejemplo | ✔ |
| P-028 | cargar un CSV desde la ventana de datos y verlo en el Gantt | ✔ |
| P-029 | un CSV no válido muestra el error y conserva los datos anteriores | ✔ |
| P-030 | editar el avance de una tarea actualiza el nodo y se guarda tras recargar | ✔ |
| P-031 | arrastrar una barra la mueve en el tiempo | ✔ |
| P-032 | tirar del borde derecho alarga la tarea y del izquierdo la acorta | ✔ |
| P-033 | plegar y desplegar el árbol de la planificación | ✔ |
| P-034 | datos guardados dañados: la app arranca con la última versión válida y avisa | ✔ |
| P-035 | descargas: en un navegador normal se descarga el archivo | ✔ |
| P-036 | descargas: dentro del visor usan la capacidad «downloads» y respetan la cancelación | ✔ |
| P-037 | prueba de humo: todas las vistas sin errores de JavaScript | ✔ |

## Tema y contraste · `theme.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-038 | sin elección guardada sigue la preferencia del sistema | ✔ |
| P-039 | el botón ☀/☾ cambia el tema y la elección se recuerda al recargar | ✔ |
| P-040 | una elección guardada manda sobre la preferencia del sistema | ✔ |
| P-041 | en claro, los botones de color mantienen el texto blanco y los títulos pasan a oscuro | ✔ |
| P-042 | contraste suficiente en todas las pantallas principales (…) (varios casos) | ✔ (2) |

## Validación de datos y asistente · `f4.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-043 | validación: detecta errores en datos aún no cargados (fechas, avance, responsables) | ✔ |
| P-044 | validación: en datos reales revisa también la planificación (sobrecargas, recursos inexistentes) | ✔ |
| P-045 | validación: ventana con contadores, pestañas, inspector y enlace al nodo; atajo Ctrl+Shift+D | ✔ |
| P-046 | validación: el botón de la cabecera muestra el número de errores | ✔ |
| P-047 | la validación está en producción (no depende del build de desarrollo) | ✔ |
| P-048 | importación: lista todos los errores del CSV con su línea | ✔ |
| P-049 | importación guiada: CSV con errores no deja importar; CSV válido crea un dashboard nuevo | ✔ |
| P-050 | asistente: crea un dashboard completo paso a paso y el borrador sobrevive a una recarga | ✔ |
| P-051 | asistente: no avanza sin título ni con nodos sin nombre | ✔ |

## Productos: descripción y alta = CSV · `producto.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-052 | descripción: se lee de la columna Description, se exporta y vuelve igual; CSV antiguo sin columna sigue cargando | ✔ |
| P-053 | descripción: sin «;» ni saltos de línea y límite de 400 caracteres al editar | ✔ |
| P-054 | descripción: visible en la tarjeta del inicio y en la ficha; editable en modo edición | ✔ |
| P-055 | validación: producto sin descripción es un aviso; más de 400 caracteres, error | ✔ |
| P-056 | nuevo producto: la ventana muestra las columnas del CSV y lo que se introduce coincide con el CSV exportado | ✔ |
| P-057 | nuevo producto desde CSV: plantilla, revisión con errores por línea, IDs renombrados y alta | ✔ |
| P-058 | importación: avisa de columnas de más y de Budget/Progress que se recalculan | ✔ |
| P-059 | asistente: la descripción de cada nodo llega al dashboard creado | ✔ |

## Manual integrado · `manual.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-060 | el manual incluye todas las secciones y sus enlaces internos apuntan a secciones que existen | ✔ |
| P-061 | los botones «?» de la app apuntan a secciones del manual | ✔ |
| P-062 | el formato CSV del manual documenta las 20 columnas | ✔ |
| P-063 | abrir el manual, navegar, buscar, ayuda contextual, F1 y Escape | ✔ |

## Aceptación 1.0 (caso grande y móvil) · `aceptacion.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-064 | caso grande: cargar, ver inicio y Gantt, validar, exportar e importar sin pérdidas | ✔ |
| P-065 | ancho de móvil (375 px): sin desbordamiento horizontal en inicio, ficha, Gantt, manual y asistente | ✔ |

## Equipo: cambio de nombre · `equipo.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-066 | renombrar desde la lista del equipo actualiza nodos, tareas, CSV y planificación | ✔ |
| P-067 | no permite un nombre vacío ni repetido | ✔ |
| P-068 | CSV de equipo en modo sustituir: un nombre cambiado en la misma posición se trata como cambio de nombre | ✔ |

## Escritorio: variante sin CDN e integración con archivos (puente simulado) · `escritorio.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-069 | escritorio: funciona sin red con los estilos incluidos (sin CDN) y en ambos temas | ✔ |
| P-070 | escritorio: proyecto sin título → Guardar pide ubicación; después se guarda solo al editar | ✔ |
| P-071 | escritorio: abrir un proyecto sustituye los datos y muestra su nombre; Nuevo proyecto abre el asistente | ✔ |
| P-072 | escritorio: exportaciones con el diálogo nativo, pestaña DATOS propia y guardar antes de cerrar | ✔ |
| P-073 | escritorio: al arrancar reabre el último proyecto; si el archivo es más reciente, carga el archivo | ✔ |

## Perfil PBS dentro de Vértice · `vertice.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-074 | vértice: la pantalla inicial ofrece el perfil PBS y lleva a él; «Cambiar perfil» vuelve | ✔ |
| P-075 | vértice: en el escritorio, las exportaciones usan el diálogo «Guardar como» y DATOS explica dónde están los datos | ✔ |
| P-076 | vértice: la web independiente no muestra nada del perfil | ✔ |

## Importación robusta y tarea única · `importacion.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-077 | importación: columnas por su nombre, en cualquier orden y en español; faltan columnas opcionales | ✔ |
| P-078 | importación: formato de Excel en español (fechas dd/mm/aaaa y serie, miles y decimales, comillas, avance en pasos de 25) | ✔ |
| P-079 | importación: «IMPORTAR DATOS» revisa como el asistente (errores con su línea; avisos a confirmar); padre inexistente es un error | ✔ |
| P-080 | importación: archivos de Excel en Windows-1252 y UTF-8 con BOM | ✔ |
| P-081 | importación: si las tareas tienen fechas, avisa de que el peso se calcula por duración | ✔ |
| P-082 | tarea única: editar fechas y responsable en la ficha cambia la actividad del Gantt | ✔ |
| P-083 | tarea única: mover o editar la actividad en la planificación cambia la tarea, el nodo y el CSV | ✔ |
| P-084 | tarea única: borrar una tarea intermedia no desordena las demás (ID estables, dedicaciones y dependencias) | ✔ |
| P-085 | tarea única: borrar la actividad de una tarea desde la planificación borra la tarea (con confirmación) | ✔ |
| P-086 | dependencias: columna Predecessors al importar, en la planificación y al exportar | ✔ |
| P-087 | migración: los datos guardados con versiones anteriores conservan dedicaciones y dependencias | ✔ |

## Proyecto compartido de Vértice · `proyecto.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-088 | proyecto: sin PBS se ofrece crearla; al crearla queda en la carpeta del proyecto con el equipo del registro | ✔ |
| P-089 | proyecto: los cambios propios se publican solos; los de otros se fusionan por elemento y lo que choca gana lo publicado | ✔ |
| P-090 | proyecto: sin rol en la PBS se ve en solo lectura y nada se publica | ✔ |
| P-091 | proyecto: un responsable de producto edita solo sus productos | ✔ |
| P-092 | proyecto: el equipo es el registro de usuarios; un cambio de nombre en el registro llega a las tareas | ✔ |
| P-093 | proyecto: la página de usuarios y roles muestra y asigna los roles de la PBS | ✔ |

