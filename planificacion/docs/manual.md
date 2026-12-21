---
title: PBS Dashboard · Manual de uso
version: 1.0
---

# Introducción {#introduccion}

PBS Dashboard es una herramienta de gestión de ingeniería para seguir una cartera de productos organizada como **árbol PBS** (*Product Breakdown Structure*): portfolio → categoría → producto → sistema → subsistema → componente. Sobre ese árbol se registran **tareas** e **hitos**, se calcula el **avance** técnico, se **planifica** en un Gantt con recursos y se gestionan **contrataciones** y **subcontrataciones**.

Conceptos básicos:

- **Dashboard**: un conjunto de datos independiente (su árbol, equipo, familias, proveedores, calendario y planificación). Puedes tener varios y cambiar entre ellos pulsando el título.
- **Nodo**: cada elemento del árbol. Tiene tipo, nombre, descripción breve, responsable, equipo, fechas, TRL, estado, tareas e hitos.
- **Tarea**: trabajo dentro de un nodo, con avance (0, 25, 50, 75 o 100 %), fechas, peso y responsable. Las tareas determinan el avance y las fechas del nodo. La PBS no lleva datos económicos.
- **Actividad**: cada barra del Gantt. Las tareas de la PBS se convierten en actividades de la planificación automáticamente.

# Primeros pasos {#primeros-pasos}

1. **Ver el ejemplo.** Al abrir la herramienta por primera vez se carga un dashboard de ejemplo para explorar.
2. **Crear tus datos.** Usa el botón **🧭 ASISTENTE**: *Crear desde cero* te guía paso a paso; *Importar* abre el asistente de importación, que revisa el fichero antes de cargarlo (ver [Asistente de datos](#asistente)).
3. **Validar.** El botón **✓ VALIDAR** revisa los datos y señala errores y avisos (ver [Validación de datos](#validacion)).
4. **Planificar.** Abre **📅 PLANIFICACIÓN** para ver el Gantt (ver [Planificación](#planificacion)).
5. **Tema.** El botón **☀/☾** cambia entre tema claro y oscuro (ver [Tema](#tema)).

Todo lo que cambias se publica solo en la carpeta del proyecto. Para tener una copia aparte usa **Exportar ▾** en **⚙ CONFIGURACIÓN** (ver [Datos, copias y recuperación](#datos)).

# Pantalla de inicio {#inicio}

- **Indicadores**: número de productos, avance global, nodos en riesgo y nodos retrasados. Los que llevan ▸ abren el detalle.
- **Familias**: las tarjetas de producto se agrupan por familia (cabeceras de producto). Puedes plegarlas y desplegarlas (▾ / ▸, o *COLAPSAR TODO* / *EXPANDIR TODO*).
- **Tarjeta de producto**: tipo e ID, nombre, **descripción breve**, estado, TRL, avance técnico, responsable, fechas y próximo hito. Pulsa la tarjeta para abrir el producto.
- **📈 VISTA DIRECCIÓN** y **👥 VISTA EQUIPO**: informes de seguimiento (ver [Informes](#informes)).

# Ficha de un nodo {#nodo}

Al abrir un producto aparece el árbol a la izquierda y la ficha del nodo seleccionado a la derecha.

- **Cabecera**: tipo e ID, nombre, descripción, familia, de quién depende, responsable, fechas, equipo, estado y TRL.
- **Avance técnico (ponderado)**: suma de *peso × avance* de las tareas del nodo, combinada con la de sus subniveles. Cada subnivel pesa según su **peso** (columna `Weight` del nodo, editable en ✎ EDITAR; vacío = 1, todos iguales); las tareas propias del nodo cuentan como un componente de peso 1.
- **Pesos de las tareas**: si todas las tareas del nodo tienen inicio y fin, el peso de cada una es proporcional a su duración en días hábiles; si no, se usan los pesos del CSV (o reparto igual).
- **Fechas del nodo**: el inicio es la fecha más temprana y el fin la más tardía de sus tareas y de sus nodos inferiores. Cuando se calculan así aparecen bloqueadas en edición (cámbialas en las tareas o en los subniveles).
- **Tareas**: avance, texto, peso, inicio, fin y responsable. En una tarea al 100 % el responsable queda como *track record* («✔ Realizada por…»).
- **Hitos**: línea de tiempo del nodo.

## Editar {#edicion}

Pulsa **✎ EDITAR** para cambiar campos, añadir o quitar tareas e hitos, cambiar el tipo, el padre o el peso del nodo, editar la descripción (máximo 400 caracteres, con contador) o eliminar el nodo. Pulsa **VISUALIZAR** para volver al modo lectura. Los cambios se guardan al momento.

# Añadir productos y subniveles {#alta}

En modo edición, **+ AÑADIR PRODUCTO** (inicio) o **+ AÑADIR SUBNIVEL** (ficha) abren una ventana cuyos campos siguen las **columnas del CSV** (cada etiqueta muestra el nombre de su columna):

| Campo | Columna CSV |
|---|---|
| ID (se genera a partir del tipo y el nombre) | `ID` |
| Tipo · Nombre · Descripción breve | `Type` · `Name` · `Description` |
| Depende de · Familia | `Parent_ID` · `Family` |
| Responsable · Estado · Equipo | `Owner` · `Status` · `Team` |
| TRL · Inicio · Fecha límite | `TRL` · `Start` · `Due` |
| Tarea inicial: nombre, inicio, fin, responsable | fila `Task` |
| Hito: título y fecha | `Milestones` |

El responsable se añade al equipo y es el responsable por defecto de la tarea inicial; la tarea y el hito toman por defecto las fechas del nodo. *Progress* del nodo se calcula a partir de sus tareas.

**Cargar desde CSV**: despliega *⬆ O CARGAR DESDE CSV*, descarga la **plantilla** si la necesitas, pega o abre el CSV y pulsa **REVISAR**. Verás los errores con el número de línea del texto pegado, los ID que se renombrarán por existir ya y la validación. **AÑADIR** solo se activa cuando no hay errores.

# Equipo {#equipo}

En **⚙ CONFIGURACIÓN → EQUIPO** se gestionan las personas del dashboard (nombre y rol).

- **Cambiar un nombre o un rol**: edita el campo directamente en la lista. Al cambiar un nombre se actualiza en todas sus asignaciones: responsable y equipo de los nodos, responsable o «realizada por» de las tareas, y recursos y dedicaciones de la planificación. No se admiten nombres vacíos ni repetidos.
- **Quitar a una persona** (✕): si tiene asignaciones, se ofrece reasignarlas a otra persona.
- **Cargar el equipo por CSV** (`Name;Role`): *Añadir* incorpora o actualiza roles; *Sustituir* reemplaza la lista. Si en *Sustituir* una persona cambia de nombre en la misma posición, se detecta como cambio de nombre y, tras confirmarlo, se conservan sus asignaciones.

# Planificación {#planificacion}

**📅 PLANIFICACIÓN** muestra el Gantt de todos los nodos; desde la ficha de un nodo puedes abrir el Gantt solo de ese nodo.

- **Tarea = actividad**: cada tarea de la PBS es una actividad del Gantt, con el mismo ID. Lo que cambies en la ficha del nodo (nombre, fechas, avance, responsable) se ve en el Gantt, y lo que cambies en el Gantt (mover, alargar, editar la actividad) vuelve a la tarea, a las fechas del nodo y al CSV. Borrar la actividad de una tarea borra la tarea (se pide confirmación). Los hitos del nodo aparecen como rombos en su fila.
- **Calendario laboral**: de lunes a viernes; los festivos (o laborables extra) se cargan en *CALENDARIO LABORAL* con un CSV `Fecha;Nombre;Tipo`. Los días no laborables se sombrean en las escalas de días, semanas y meses (en meses, como una trama fina); los del calendario laboral (festivos) en ámbar. En trimestres y «Ajustar» no se sombrean. La línea roja vertical marca hoy.
- **Arrastrar**: arrastra una barra para moverla en el tiempo y tira de sus bordes para alargarla o acortarla.
- **Árbol plegable**: ▾ / ▸ junto a cada nodo, o *▸ COLAPSAR* / *▾ EXPANDIR*.
- **Dependencias y ruta crítica**: cuatro tipos de relación, con desfase en días hábiles (positivo o negativo): **FI** fin-inicio (la de siempre), **II** inicio-inicio, **FF** fin-fin e **IF** inicio-fin. Las predecesoras pueden ser de cualquier nodo de la PBS (en la ficha, agrupadas por nodo y con buscador). Cada línea sale por fuera del extremo de la predecesora que marca el tipo (por la derecha si es el fin, por la izquierda si es el inicio) y llega con una flecha al extremo de la sucesora (o al borde del rombo de un hito). Si la sucesora queda detrás, rodea por el borde entre filas. El selector **Dependencias** de la barra decide qué flechas se ven: **Selección** (por defecto: solo las de la actividad bajo el ratón, en cian las que llegan y en gris las que salen, con el resto atenuado; al pulsarla en modo vista se queda fija), **Ruta crítica**, **Todas** o **Ninguna**. Bajo cada nombre, «← N» dice cuántas predecesoras tiene: púlsalo para verlas en una mini lista e ir a su barra. La casilla **Columna Pred.** pone el número EDT delante de cada nombre y las predecesoras por número, como en MS Project (`1.2.1.2+10; 1.2.1.1II`). Al pasar el ratón por una línea se resalta y dice el tipo, las actividades y el desfase. La ruta crítica se marca en rojo. Las dependencias circulares se rechazan.
- **Fechas automáticas, como en MS Project**: una actividad con predecesoras empieza en cuanto ellas lo permiten; si la predecesora se retrasa, se retrasa, y si acaba antes, se adelanta. Si la mueves a mano (arrastrándola, en su ficha o cambiando su fecha en la PBS), el hueco se guarda como desfase y sigue atada a sus predecesoras; llevada a un sábado o festivo, empieza el siguiente día hábil. Una tarea sin fecha ni predecesoras empieza con su nodo (o con el primer nodo superior con fecha). Un hito sin fecha no empuja a nadie. Las fechas pasan a la tarea, a su nodo y a los nodos superiores de la PBS. Bajo cada actividad y cada tarea se lee en pequeño de qué depende («← Fabricación +10, Diseño II»).
- **Inicio real fijado**: una tarea con avance (en curso o terminada) ya empezó: su inicio queda fijo, sus predecesoras no la mueven y moverla no crea desfase; con el avance a 0 vuelve a seguirlas. Terminada se ve en **verde** y no cuenta para la ruta crítica; la raya al principio de la barra indica el inicio fijado; si empezó antes de que acabara su predecesora, borde **ámbar** discontinuo y «⚠ N d» (también en la ficha y en la validación). El **rojo** es solo la ruta crítica.
- **Hitos con fecha propia**: un hito con fecha y predecesoras es «no antes de»; si pierde una de ellas, conserva su fecha. Solo se ancla con «Ancla» en su ficha o soltándolo en el fin de una barra (nunca sobre una actividad que depende de él).
- **Crear dependencias arrastrando** (modo edición): al pasar por una actividad aparecen dos asas, al inicio y al fin de la barra. Con tramos, cada tramo tiene las suyas, y la dependencia sale de ese tramo o llega a él (el inicio del primero y el fin del último son los de la tarea entera). Arrastra una hasta el inicio o el fin de otra actividad: fin → inicio crea FI, inicio → inicio II, fin → fin FF e inicio → fin IF. Si ya había una dependencia entre las dos, cambia de tipo.
- **Estructura desde el Gantt** (modo edición): al pasar por una fila aparecen ⇤ ⇥ (o, con el asa ⠿ seleccionada, Mayús+Tab y Tab). **⇥ en una actividad**: la actividad de encima pasa a ser un nodo del nivel siguiente, con su nombre, responsable y fechas, y esta actividad cuelga de él (la primera actividad de un nodo no se puede sangrar; las dependencias de la que pasa a nodo se quitan y se avisa de cuántas). **⇤ en una actividad**: pasa al nodo padre. **⇥ en un nodo**: cuelga del nodo hermano de encima; **⇤**: sube un nivel y queda justo detrás de su antiguo padre. El nodo lleva consigo su rama y su tipo se ajusta al nivel. **Ordenar nodos**: arrastra el asa ⠿ de un nodo arriba o abajo, entre sus hermanos (mismo padre). Todo se deshace con ↶. El responsable de un producto solo puede cambiar la estructura dentro de su producto.
- **Tramos** (diseño, pruebas de fabricación, retrofits…): en la ficha, «DIVIDIR EN TRAMOS» parte la tarea en tramos con nombre, duración y hueco mínimo antes de cada uno. Es una sola fila con un bloque por tramo (el nombre de cada tramo se ve al pasar el ratón y en la ficha). Una dependencia va a la tarea entera o puede salir de un tramo de la predecesora y llegar a un tramo concreto («aplica al tramo»). Quitar tramos hasta dejar uno deshace la división. **Mover un tramo** (modo edición): arrástralo. Cambian su hueco con el anterior y con el siguiente, y los demás tramos no se mueven. Si se solapa o se toca con el anterior o el siguiente, se fusionan en uno solo con el nombre del primero. Las dependencias del tramo absorbido pasan al fusionado, y si queda un solo tramo, la tarea vuelve a ser continua. **Alargar o acortar un tramo** (modo edición): tira de su borde izquierdo o derecho. Cambia el hueco con el tramo vecino y los demás no se mueven (el borde izquierdo del primero cambia el inicio de la tarea). Cada tramo dura al menos un día, y si llega a tocar a otro, se fusionan como al moverlo. La tarea entera se mueve arrastrando la raya entre tramos. La carga de recursos solo cuenta los días de tramo.
- **Fecha límite**: en la ficha. En el Gantt es un triángulo en la parte de arriba de la fila, apuntando a la fecha (media fila de alto; un cuarto con línea base), gris si se cumple y rojo si el fin calculado la sobrepasa; la validación también lo avisa.
- **Hitos anclados al inicio o al fin**: en la ficha del hito, «Anclado a la tarea», el extremo (inicio o fin) y el desfase en días hábiles, también negativo (p. ej. fin − 10 para una revisión diez días antes de acabar; inicio para un kick-off). El hito sigue a su tarea. Arrastrarlo funciona como siempre; si se lleva antes del extremo al que está anclado, se desancla. Si sus predecesoras no le dejan ir donde se suelta, se avisa.
- **Hitos del nodo**: un hito de la PBS y un hito de la planificación son lo mismo. Cada hito pertenece a un nodo y tiene fecha fija o va anclado al inicio o al fin de una tarea; si va anclado, su fecha la calcula la planificación y se escribe en la PBS. Cambiar a mano la fecha de un hito anclado lo desancla. En el Gantt el rombo va en la fila de su nodo (no tiene fila propia), las dependencias llegan a él y, con línea base, el rombo de la línea base va en la misma fila, más abajo, y el desvío del hito sale en su tooltip. Un hito que solo estaba en la planificación (versiones anteriores) pasa a los hitos de su nodo.
- **Ficha desde la vista del nodo**: cada tarea y cada hito del nodo tienen «FICHA ›». En visualización se ve sin cambiarla; en modo edición se edita.
- **% de avance**: con línea base o con tramos, el % va junto al responsable, fuera de la barra.
- **Línea base**: «Línea base › GUARDAR…» guarda las fechas calculadas con un nombre (quien puede publicar la PBS; se comparte con todo el proyecto). En el desplegable cada equipo elige con cuál comparar, o «Ninguna». Con una línea base elegida, cada fila mantiene su altura: la mitad superior es la barra actual y la inferior, en gris, la de la línea base. La columna «Desvío» da el retraso del fin en días hábiles (en rojo si hay retraso; «nueva» si la actividad no estaba). 🗑 la borra para todos.
- **Versiones**: los tipos de relación, los tramos y las dependencias entre nodos llegan con la 2.0.18. Una versión anterior lo ve todo como fin-inicio y continuo, y al guardar puede perderlo: **actualiza todos los equipos a la vez**.
- **Avance**: el % aparece al final de la parte completada de cada barra.
- **Recursos**: en modo edición, pulsa una actividad para asignar recursos y dedicación. Las sobrecargas (más del 100 % diario) se marcan; las tareas completadas no cuentan como carga.
- **Proponer reparto por peso**: reparte la dedicación de cada persona entre sus tareas simultáneas según su peso (con un mínimo por tarea) y propone contrataciones cuando no llega.
- **EXPORTAR ▾**: CSV de la planificación, PDF del Gantt o Microsoft Project (XML), para cualquiera.
- **Importar…** (modo edición, en el Gantt; también en Configuración y en el Asistente): un solo asistente en tres pasos y **Aplicar**. **1 Archivo**: abre o pega un CSV de la PBS (nodos y tareas), un CSV de planificación (`ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node`) o un XML de Microsoft Project (en Project, *Archivo › Guardar como › XML*; los .mpp no se leen); el tipo se reconoce solo. También puedes generar las actividades desde las tareas de la PBS o descargar las plantillas. **2 Alcance**: toda la PBS o un nodo y su rama (sale elegido el nodo del Gantt); con un CSV de la PBS, la rama se sustituye por lo que trae el fichero (lo que no venga se borra; las columnas que no trae se conservan); con actividades, se añaden o sustituyen. **3 Revisión**: lo nuevo, lo que cambia (antes → después), lo que se borra, lo que queda fuera del alcance (no se toca), los errores con su línea y los avisos; con errores no se puede aplicar. **Aplicar**: se guarda (en Vértice se publica) y queda anotado quién, cuándo, el fichero y el resumen en *Configuración › Historial › Registro de importaciones* (fuera de Vértice, *Configuración › Datos*). De Project, lo exportado desde aquí vuelve reconocido por su identificador; se importan los cuatro tipos de dependencia con su desfase, el avance se redondea al 25 % y los festivos pasan al calendario laboral (solo con alcance de toda la PBS).

Al cargar un CSV de la PBS, sus tareas son las actividades del Gantt (conservan recursos y dedicaciones). Si el CSV trae la columna *Predecessors*, fija las dependencias.

**Importar sin sorpresas**: la revisión es gráfica (estructura, se sustituye, se duplica, nuevo y el árbol de lo que se carga). Una fila con el ID de algo que ya existe lo sustituye, sin copias. Mandan las fechas del fichero, e importar dos veces el mismo fichero da las mismas fechas. Reimportar el CSV de planificación o el XML de Project que se acaba de exportar deja el plan igual: las tareas y los hitos sin fecha siguen sin fecha y se conservan sus dependencias.

El manual de Planificación de Vértice (pantalla inicial › Manuales) recoge todos los casos, con una tabla de «qué pasa si…» y el historial de mejoras.

# Contrataciones {#contrataciones}

**💼 CONTRATACIONES** reúne los perfiles que hay que contratar: aparecen cuando el reparto deja tareas sin cubrir o cuando se asigna un perfil «Contratación · …» en la planificación.

- Por cada perfil: tareas que lo necesitan (con enlace al nodo), periodo y carga.
- **Optimizar / Agrupar en el mínimo de personas**: reasigna las tareas pendientes al menor número de personas sin superar el 100 % diario y sin solapes.
- **Perfil RRHH**: texto del puesto listo para copiar o descargar.
- **Headhunter**: externaliza la búsqueda con seguimiento por estados (Propuesta → Encargo enviado → Candidatos presentados → Entrevistas → Oferta → Incorporado), candidatos, salario estimado.
- Las tareas completadas no generan contratación.

# Subcontratación {#subcontratacion}

**🤝 SUBCONTRATACIÓN** recoge lo asignado a «Subcontratación» (nodos, tareas o actividades). Cada paquete sigue los estados Propuesto → Solicitud de oferta → Adjudicado → En curso → Entregado: solicitud de oferta a proveedores de la lista (⚙ Proveedores), registro de ofertas, adjudicación (se elige el proveedor; no se registran importes) y seguimiento. Lo subcontratado no cuenta como sobrecarga ni genera contrataciones.

# Informes {#informes}

- **Vista dirección**: compara el estado actual con una **foto de seguimiento** guardada (*GUARDAR FOTO ACTUAL*, *Comparar con*): avance, mejorado, retrasado, entra en riesgo, sale de riesgo, tareas hechas en el periodo y resumen de la parte subcontratada.
- **Vista equipo**: por persona, tareas hechas en el periodo, pendientes y en nodos retrasados.

# Validación de datos {#validacion}

**✓ VALIDAR** (o Ctrl+Shift+D) revisa los datos sin modificarlos. El contador del botón muestra los errores (rojo) o, si no hay, los avisos (ámbar).

- **Comprobaciones**: equipo, nodos, fechas (no válidas, invertidas o fuera de las del padre), tareas (avance, pesos, responsables), hitos, descripción (aviso si un producto no tiene; error si supera 400 caracteres), planificación (predecesoras, recursos, dedicaciones) y sobrecargas. Filtra por gravedad o texto; **ir** abre el nodo e **inspeccionar** muestra su ficha completa.
- **Recursos**: actividades, esfuerzo y días de sobrecarga por persona.
- **Inspector**: ficha de cualquier nodo, actividad o recurso.
- **Datos** y **Errores**: tamaño de los datos y errores de ejecución.
- **Copiar informe**: el informe en texto, para copiar o descargar.

# Asistente de datos {#asistente}

**🧭 ASISTENTE** ofrece dos caminos. El borrador se guarda solo: puedes cerrar y retomarlo, o descartarlo.

- **Crear desde cero**: 1 Dashboard (nuevo o sustituir el actual) → 2 Organización (equipo `Nombre;Rol`, familias, proveedores, calendario) → 3 Árbol PBS (tipos permitidos según el padre, ID automático, responsable, familia, descripción) → 4 Tareas → 5 Hitos → 6 Revisión (estructura y validación) → **Crear**. No deja avanzar sin título ni con nodos sin nombre.
- **Importar**: abre el asistente de importación (Archivo → Alcance → Revisión → Aplicar; ver *Planificación*). Para importar en un dashboard nuevo, créalo antes y abre el asistente en él.

# Formato CSV {#csv}

Separador **punto y coma (`;`)** (al importar también se aceptan coma y tabulador). Primera línea: cabecera. Así se exporta:

```
ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors
```

Al importar:

- Las columnas se reconocen **por su nombre**, en cualquier orden, en inglés o en español (*Nombre*, *Padre*, *Tipo*, *Responsable*, *Inicio*, *Fin*, *Avance*, *Peso*, *Descripción*, *Predecesoras*…). Solo son obligatorias *ID* y *Name*; las columnas que no se reconocen se avisan.
- **Comillas como en Excel**: un texto entre comillas puede llevar `;` (al exportar, los textos con `;` salen entre comillas).
- **Fechas** `AAAA-MM-DD`, `DD/MM/AAAA` o `D/M/AA` (también con `-` o `.`), y fechas de Excel guardadas como número.
- **Números** en formato español o inglés: `12.500`, `12.500,75`, `0,3`, `1,5`, `60 %`.
- **Archivos** en UTF-8 o en el formato de Excel en Windows (los acentos y la ñ se leen bien).
- El **avance** se redondea a pasos de 25 (0, 25, 50, 75, 100) y la revisión indica qué filas se han redondeado.
- Los **responsables** se cotejan con el equipo: «ana garcia» se toma como «Ana García»; los que no están en el equipo se avisan.
- Todas las vías de importación (*Importar…*, alta desde CSV) hacen la **misma revisión**: los errores, todos con su línea, impiden cargar; los avisos se muestran y se confirma con *IMPORTAR IGUALMENTE*.

| Columna | Nodos | Filas de tarea (`Type = Task`) |
|---|---|---|
| ID | Identificador único | Identificador único y estable de la tarea (p. ej. `NODO-T1`); no cambia aunque se borren o reordenen otras |
| Parent_ID | Nodo padre (vacío = raíz; si no existe, es un error) | Nodo al que pertenece la tarea |
| Type | Portfolio, Category, Product, System, Subsystem, Component | `Task` (o `Tarea`) |
| Name | Nombre | Texto de la tarea |
| TRL | 1–9 | — |
| Status | On Track, Delayed, At Risk | — |
| Progress | Se recalcula desde las tareas | 0, 25, 50, 75 o 100 |
| Tasks | Formato antiguo (opcional) | — |
| Milestones | `Título:AAAA-MM-DD` separados por barra vertical (`\|`) | — |
| Family | Familia (productos) | — |
| Owner | Responsable | Responsable (o quién la realizó) |
| Team | Personas separadas por barra vertical (`\|`) | — |
| Start / Due | Fechas (se calculan si hay tareas o subniveles con fechas) | Inicio / fin |
| Weight | Peso del nodo en el avance de su padre (vacío = 1) | Peso (se recalcula por duración si todas las tareas del nodo tienen fechas) |

Las columnas económicas de versiones anteriores (`Budget`, `Spent`, `RDI`) ya no se usan: se aceptan y se conservan tal cual al guardar, pero no se muestran ni intervienen en ningún cálculo.
| Description | Descripción breve (máx. 400) | — |
| Predecessors | — | Tareas de las que depende, separadas por `\|`: `T1` (fin → inicio), `T1:2` (con desfase en días hábiles) o `T1:2:II` (con el tipo: FI, II, FF, IF; también se leen FS, SS, SF). Los enlaces a tramos no van en el CSV |

Formato antiguo de tareas (columna *Tasks*), aún admitido: `[x] Texto~peso~€~Responsable~CosteReal` (los importes se conservan pero no se usan) separadas por `|`. Los CSV sin las columnas *Description* o *Predecessors* se cargan igual. Una carga con errores no cambia los datos: se mantiene lo anterior y se indica la línea del error.

# Datos, copias y recuperación {#datos}

- La PBS del proyecto se guarda en la carpeta del proyecto (`pbs/pbs.json`); en el equipo queda una copia para trabajar sin conexión, con copias automáticas periódicas (se conservan las 10 últimas, restaurables desde **Historial** en Configuración).
- **⚙ CONFIGURACIÓN**: **Importar…** y **Exportar ▾** (copia `.pbs.json` o CSV). Las exportaciones preguntan dónde guardar con el diálogo del sistema.
- **Recuperación**: si los datos guardados no se pueden cargar, se apartan (nunca se borran), se restaura la última versión válida y aparece un aviso con acceso a los datos apartados y a las copias.
- **Varios dashboards**: pulsa el título para cambiar, crear o eliminar dashboards. Equipo, familias, proveedores, calendario y planificación son propios de cada uno.

# Dentro de Vértice {#vertice}

Planificación es un módulo de **Vértice** y solo existe dentro de él. Se instala con Vértice (Windows y Mac), no necesita navegador ni Internet y tiene el mismo aspecto que el resto de Vértice (claro u oscuro según el sistema).

- En la pantalla inicial de Vértice, elige la tarjeta **PBS y planificación** (o pulsa **3**). Arriba: el proyecto, el dashboard (pulsa para cambiarlo) y el **estado de la carpeta**; **Manual** y **Cambiar perfil** a la derecha. Debajo, las pestañas: PBS, Planificación, Contrataciones, Subcontratación, Validación, Asistente y Configuración, y **✎ Editar**.
- **La PBS del proyecto está en la carpeta del proyecto** (`pbs/pbs.json`), compartida por todo el equipo. La primera vez, quien tiene rol en la PBS elige qué dashboard usar para el proyecto (o crea uno vacío). Cada cambio se **publica solo** a los pocos segundos; los cambios de los demás llegan solos. En el equipo queda una copia para trabajar sin conexión.
- Si dos personas cambian a la vez **elementos distintos** (tareas, nodos, actividades), se combinan. Si cambian **el mismo elemento**, se mantiene la versión que se publicó antes y la tuya queda en **Conflictos** (pulsa el estado de la carpeta).
- **Roles de la PBS** (en *Usuarios y roles* de Vértice): **Dirección de programa** (asigna los roles de la PBS y edita todo), **Planificación** (edita todo) y **Responsable de producto** (edita los productos de los que es responsable). Sin rol, la PBS se ve en **solo lectura**.
- **Configuración en Vértice**: una sola pantalla, sin pestañas. Arriba, el estado de la PBS del proyecto (revisión publicada, carpeta del proyecto, productos, nodos, tareas, actividades, hitos y última importación) con **Importar…** y **Exportar ▾**; debajo, **Productos del proyecto** (varios productos en la misma PBS: responsable, familia, nodos, casilla **Activo**, abrir con un clic y **+ Añadir producto**), **Familias de producto** y el enlace a *Usuarios y roles* para el equipo. Plegados: **Historial** (copias automáticas e importaciones), **Avanzado** (el CSV de la PBS) y **Acciones en bloque** (cargar el ejemplo, vaciar).
- **Cambios en bloque** (importar, sustituir, restaurar o importar copias, vaciar, cargar el ejemplo, generar en modo sustituir, vaciar la planificación): toda la PBS, el **Administrador** de Planificación (y el superusuario); un nodo y su rama, su **responsable** (Owner del nodo o de un nodo superior, como el responsable de un producto). El Técnico edita con normalidad, pero no hace cambios en bloque.
- **Equipo**: son las personas del registro de usuarios del proyecto. Altas, bajas y nombres se gestionan en *Usuarios y roles*; si cambias un nombre allí, se actualiza en todas sus tareas. El perfil profesional de cada persona (el que usa Contrataciones) se escribe en *Usuarios y roles*, en el bloque de Planificación de su ficha.
- Los demás dashboards siguen **solo en este equipo** (lo indica junto a su nombre). Las exportaciones preguntan dónde guardar con el diálogo del sistema.

# Tema claro / oscuro {#tema}

El botón **☀/☾** cambia el tema. Sin elección guardada se sigue la preferencia del sistema; tu elección se recuerda en este equipo. Al imprimir se usa siempre el tema claro.

# Limitaciones conocidas {#limitaciones}

- Solo la PBS del proyecto va a la carpeta del proyecto; los demás dashboards quedan en este equipo. Para pasarlos usa la copia `.pbs.json` o el CSV.
- Las tareas sin fechas toman las del nodo; el asistente para completarlas llegará en una próxima versión.
