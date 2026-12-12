# Anexo · Catálogo de pruebas {#catalogo}

Generado de `tests/*.test.mjs` (`tools/gen-test-catalog.mjs`). Última ejecución: tests 205 · pass 205 · fail 0.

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
| P-027 | sin datos económicos: el avance de cada nivel pondera a los hijos por su Weight (vacío = 1) y conserva Budget/Spent/RDI | ✔ |

## Extremo a extremo (uso real) · `e2e.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-028 | arranque limpio con los datos de ejemplo | ✔ |
| P-029 | cargar un CSV desde la ventana de datos y verlo en el Gantt | ✔ |
| P-030 | un CSV no válido muestra el error y conserva los datos anteriores | ✔ |
| P-031 | editar el avance de una tarea actualiza el nodo y se guarda tras recargar | ✔ |
| P-032 | arrastrar una barra la mueve en el tiempo | ✔ |
| P-033 | tirar del borde derecho alarga la tarea y del izquierdo la acorta | ✔ |
| P-034 | plegar y desplegar el árbol de la planificación | ✔ |
| P-035 | datos guardados dañados: la app arranca con la última versión válida y avisa | ✔ |
| P-036 | descargas: en un navegador normal se descarga el archivo | ✔ |
| P-037 | descargas: dentro del visor usan la capacidad «downloads» y respetan la cancelación | ✔ |
| P-038 | prueba de humo: todas las vistas sin errores de JavaScript | ✔ |

## Tema y contraste · `theme.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-039 | sin elección guardada sigue la preferencia del sistema | ✔ |
| P-040 | el tema sigue al sistema aunque quede una elección antigua guardada (pbs_theme) | ✔ |
| P-041 | en claro, el botón ✎ Editar activo se lee bien y los títulos pasan a oscuro | ✔ |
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
| P-049 | asistente de inicio: «Importar» lleva al asistente único de importación; un CSV con errores no deja aplicar | ✔ |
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
| P-058 | importación: avisa de columnas de más y de Progress que se recalcula; Budget ya no se usa | ✔ |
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
| P-066 | un nombre cambiado en «Usuarios y roles» actualiza nodos, tareas, CSV y planificación | ✔ |
| P-067 | no permite un nombre vacío ni repetido | ✔ |

## Perfil PBS dentro de Vértice · `vertice.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-068 | vértice: la pantalla inicial ofrece el módulo Planificación y lleva a él; «Cambiar perfil» vuelve | ✔ |
| P-069 | vértice: en el escritorio, las exportaciones usan el diálogo «Guardar como» y DATOS explica dónde están los datos | ✔ |
| P-070 | vértice: sin copia exportada en 7 días no sale el aviso «solo están en este navegador» (los datos van a la carpeta del proyecto) | ✔ |

## Importación robusta y tarea única · `importacion.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-071 | importación: columnas por su nombre, en cualquier orden y en español; faltan columnas opcionales | ✔ |
| P-072 | importación: formato de Excel en español (fechas dd/mm/aaaa y serie, miles y decimales, comillas, avance en pasos de 25) | ✔ |
| P-073 | importación: el asistente revisa (errores con su línea; los avisos se ven antes de aplicar); padre inexistente es un error | ✔ |
| P-074 | importación: archivos de Excel en Windows-1252 y UTF-8 con BOM | ✔ |
| P-075 | importación: si las tareas tienen fechas, avisa de que el peso se calcula por duración | ✔ |
| P-076 | tarea única: editar fechas y responsable en la ficha cambia la actividad del Gantt | ✔ |
| P-077 | tarea única: mover o editar la actividad en la planificación cambia la tarea, el nodo y el CSV | ✔ |
| P-078 | tarea única: borrar una tarea intermedia no desordena las demás (ID estables, dedicaciones y dependencias) | ✔ |
| P-079 | tarea única: borrar la actividad de una tarea desde la planificación borra la tarea (con confirmación) | ✔ |
| P-080 | dependencias: columna Predecessors al importar, en la planificación y al exportar | ✔ |
| P-081 | migración: los datos guardados con versiones anteriores conservan dedicaciones y dependencias | ✔ |
| P-082 | CSV: ida y vuelta con los cuatro tipos | ✔ |
| P-083 | CSV: Predecessors en inglés | ✔ |
| P-084 | MS Project: exporta el tipo e importa los cuatro sin convertir | ✔ |
| P-085 | MS Project: una tarea con tramos sale entera y con los tramos en las notas | ✔ |

## Proyecto compartido de Vértice · `proyecto.test.mjs`

| ID | Prueba | Resultado |
|---|---|---|
| P-086 | proyecto: sin PBS, quien no puede editar ve el aviso; al abrirlo quien puede, la PBS se crea sola en la carpeta del proyecto con el equipo del registro | ✔ |
| P-087 | proyecto: los cambios propios se publican solos; los de otros se fusionan por elemento y lo que choca gana lo publicado | ✔ |
| P-088 | proyecto: sin rol en la PBS se ve en solo lectura y nada se publica | ✔ |
| P-089 | proyecto: el responsable de un producto (dato del nodo) edita ese producto aunque su rol no le deje editar | ✔ |
| P-090 | proyecto: el equipo es el registro de usuarios; un cambio de nombre en el registro llega a las tareas | ✔ |
| P-091 | proyecto: la página de usuarios y roles muestra y asigna los roles estándar de Planificación | ✔ |
| P-092 | proyecto: mientras el almacén publica lo pendiente al leer, el chip dice «Guardando…» (no «Sincronizado») | ✔ |
| P-093 | proyecto: las líneas base viajan con la PBS; la elegida no | ✔ |
| P-094 | proyecto: dos equipos guardan cada uno una línea base a la vez: quedan las dos | ✔ |

