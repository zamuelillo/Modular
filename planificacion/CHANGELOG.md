# Cambios · PBS Dashboard

A partir de Vértice 2.0 los cambios se anotan en `CAMBIOS.md` del repositorio. Desde la 2.0.35 Planificación solo existe como módulo de Vértice: se retiraron la página web independiente, la app de escritorio, el archivo vinculado y la línea base v60.

## Vértice Modular · sin parte económica

- Fuera todo lo económico: línea base y presupuesto, valor ganado, coste real, CPI/SPI/EAC, análisis económico, techo de gasto y marca I+D+I, importes de Subcontratación (presupuesto de referencia, ofertas, importe adjudicado) y honorarios del headhunter.
- **Avance entre niveles**: cada hijo pesa según su columna `Weight` (vacío = 1, todos iguales); las tareas propias del nodo cuentan como un componente de peso 1. Antes pesaba el presupuesto. Campo «Peso» en la ficha del nodo (✎ EDITAR).
- **Datos antiguos**: `Budget`, `Spent` y `RDI` (y los importes de las tareas) se aceptan y se conservan tal cual al guardar, pero ni se validan, ni se muestran, ni intervienen en ningún cálculo.

## 1.4.0 · 2026-11-26 · Proyecto compartido de Vértice (P2)

- **Aspecto de Vértice** dentro de Vértice: cabecera común (proyecto, dashboard, estado de la carpeta, Manual, Cambiar perfil), pestañas, tipografía IBM Plex, paleta y componentes de Vértice; claro u oscuro según el sistema. La web independiente conserva su aspecto.
- **La PBS del proyecto en la carpeta del proyecto** (`pbs/pbs.json`): primera vez, «Usar este dashboard para el proyecto» o «Crear una PBS vacía»; publicación automática con bloqueo y revisión (como Requisitos); copia local para trabajar sin conexión; sondeo de cambios de otros.
- **Fusión por elemento** (filas del CSV, actividades, claves de datos); si dos personas cambian lo mismo, se mantiene lo publicado y lo propio queda en **Conflictos**.
- **Roles de la PBS** del registro común: Dirección de programa, Planificación y Responsable de producto (solo sus productos); sin rol, solo lectura.
- **Equipo = registro de usuarios** del proyecto: nombres desde *Usuarios y roles* (un cambio de nombre llega a todas las tareas); en la PBS se edita el perfil profesional.
- 6 pruebas nuevas (99 en total).

## 1.3.0 · 2026-11-26 · Importación robusta y tarea única (P1)

### Importación
- Las columnas del CSV se reconocen **por su nombre**, en cualquier orden y en inglés o español (*Nombre*, *Padre*, *Responsable*, *Inicio*, *Fin*, *Avance*, *Peso*…); solo ID y Name son obligatorias.
- **Comillas como en Excel** (un texto puede llevar «;»); al exportar, los textos con «;» salen entre comillas. Los nombres de nodos y tareas ya admiten comas y «;».
- **Fechas** `DD/MM/AAAA`, `D/M/AA` y fechas de Excel como número; **números** en formato español (`12.500`, `1.200,50`, `0,3`); **archivos** de Excel en Windows-1252.
- El avance sigue en pasos de 25, pero la revisión indica qué filas se redondean. Responsables cotejados con el equipo (mayúsculas y acentos). Un padre inexistente es un error.
- **IMPORTAR DATOS** hace la misma revisión que el asistente: todos los errores con su línea; los avisos se confirman con «IMPORTAR IGUALMENTE». Los datos ya guardados se recargan en modo tolerante.
- Equipo, proveedores, calendario y CSV de planificación también aceptan comillas.

### Tarea = actividad
- Cada tarea tiene un **ID estable** y es la actividad del Gantt con el mismo ID: lo editado en la ficha llega al Gantt y lo editado o arrastrado en el Gantt vuelve a la tarea, a las fechas del nodo y al CSV.
- Borrar una tarea intermedia ya no desordena las demás; borrar la actividad de una tarea borra la tarea (con confirmación).
- Columna nueva **Predecessors** (dependencias fin → inicio con desfase, `T1:2|T3`) al importar y exportar.
- Los datos guardados con versiones anteriores se migran solos (conservan dedicaciones y dependencias).

### Pruebas
- 11 pruebas nuevas con los casos de la revisión (93 en total).

## 1.2.0 · 2026-11-26 · Perfil de Vértice (P0)

- La PBS pasa a ser el perfil **PBS y planificación** de Vértice (repositorio `zamuelillo/PBS`, carpeta `pbs/`); `npm run build` genera también `app/pbs/index.html` con el CSS compilado.
- Botón ⇄ CAMBIAR PERFIL y guardado con el diálogo «Guardar como» del escritorio de Vértice; DATOS explica que, de momento, los datos se guardan en el equipo.
- Las pruebas se ejecutan sobre el build con CSS compilado (Tailwind 3.4, el mismo que se distribuye). Se retiran las pruebas de la app Electron; 3 pruebas nuevas del perfil (82 en total).

## 1.1.0 · 2026-11-18 · App de escritorio (Mac)

### Nuevo
- **PBS Dashboard para Mac** (Apple Silicon e Intel, macOS 12+), con Electron: funciona sin navegador ni Internet (estilos compilados, sin CDN).
- **Archivos de proyecto** `.pbs.json`: Nuevo, Abrir, Abrir reciente, Guardar, Guardar como; autoguardado tras cada cambio, versión anterior en `.bak`, reapertura del último proyecto, abrir arrastrando al Dock.
- Menús nativos en español con atajos (⌘N, ⌘O, ⌘S, ⇧⌘S, ⌘⇧D, F1); aviso Guardar / No guardar / Cancelar al cerrar; título con «— editado».
- Exportaciones (CSV, informes, copias) con el diálogo de guardar de macOS.
- Pestaña DATOS adaptada: muestra el archivo del proyecto y su estado.
- 8 pruebas nuevas (5 con puente simulado y 3 con Electron real); 82 en total.

### Notas
- La app no está firmada por Apple (firma ad-hoc): la primera apertura requiere clic derecho → Abrir. Ver `LEEME-Mac.md`.
- La versión web no cambia de comportamiento (el módulo 21 solo actúa dentro de la app).

## 1.0.1 · 2026-11-18

### Correcciones
- Cambiar el nombre de una persona del equipo ahora se actualiza en todas sus asignaciones (responsable y equipo de nodos, tareas, recursos, dedicaciones y «realizada por» de la planificación). El nombre y el rol se editan directamente en la lista del equipo; no se admiten nombres vacíos ni repetidos.
- Al sustituir el equipo por CSV, un nombre cambiado en la misma posición se detecta como cambio de nombre (con confirmación) en lugar de quitar a la persona y dejar sus tareas sin responsable.

## 1.0.0 · 2026-11-18

Primera versión congelada. Parte de la línea base v60 (artefacto) y llega a la v67.

### Nuevo
- **Tema claro / oscuro** con botón ☀/☾; sigue la preferencia del sistema y recuerda la elección; impresión siempre en claro.
- **Validación de datos** (✓ VALIDAR, Ctrl+Shift+D): 37 comprobaciones de equipo, nodos, fechas, tareas, hitos, descripción, planificación y sobrecargas; contador en la cabecera; inspector; informe descargable. Sustituye al antiguo módulo de depuración y está en producción.
- **Asistente de datos** (🧭 ASISTENTE): creación paso a paso desde cero e importación guiada de CSV con todos los errores y su número de línea; borrador que se conserva.
- **Descripción breve** en cualquier nodo (máx. 400 caracteres, recomendada en productos); columna CSV `Description`.
- **Ventana de alta de producto/subnivel alineada con las columnas del CSV**; alta desde CSV con plantilla, revisión por líneas e ID renombrados.
- **Manual integrado** (📖 MANUAL, F1) con búsqueda y ayuda contextual «?».
- **Descargas** que funcionan dentro del visor de Claude (con confirmación) y en el navegador.
- Fechas de nodo calculadas bloqueadas en edición.
- Versión visible en CONFIGURACIÓN y en Validación → Datos.

### Correcciones
- Al cargar un CSV sin algunas tareas, sus actividades ya no quedan huérfanas en el Gantt.
- Fechas imposibles con formato correcto (p. ej. 2027-13-45) ya no descuadran la planificación.
- La cabecera ya no se desborda en pantallas estrechas (móvil).

### Interno
- Código organizado en 21 módulos (`src/js/00…20`) con construcción a HTML único; constantes y utilidades compartidas en **00 Núcleo**.
- Batería de 71 pruebas automatizadas (lógica, extremo a extremo, tema y contraste, validación, asistente, productos, manual y aceptación).
- Documentación: manual de uso, documento de diseño, diseño de arquitectura con diagramas, estructuras de datos y validación y pruebas (PDF + Markdown).

### Limitaciones conocidas
- Los datos son por navegador (el artefacto y el HTML abierto en Chrome no los comparten): usar la copia `.pbs.json` o el CSV para pasarlos.
- En el Gantt, una tarea se identifica por su posición en el nodo (`NODO-Tn`).
- El CSV no admite comillas: un `;` dentro de un texto desplaza columnas (se avisa al importar).

### Siguiente
- 1.1 / F7: aplicación de escritorio para Mac (Electron, sin firmar), después Windows.
