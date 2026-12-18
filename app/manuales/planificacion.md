# Manual de Planificación

Vértice 2.0 · manual del módulo Planificación · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Proyecto y carpeta**: todos los módulos trabajan sobre la carpeta del proyecto activo, que se elige en la pantalla inicial. En la demostración del navegador la carpeta está simulada.
- **Acceso**: el módulo solo aparece si tienes un rol en él o «solo lectura». Los roles los asigna el superusuario o el Administrador del módulo en la pantalla inicial › **Usuarios y roles**.
- **Cabecera común**: proyecto, estado de la carpeta, usuario y roles, **Proyecto…**, ✉ buzón de mensajes entre módulos, **Tutorial**, **Buscar** (Ctrl K) y **Cambiar perfil**.
- El funcionamiento común (instalación, trabajo en equipo, copias, paquete `.vertice`, atajos y solución de problemas) está en el [manual general](../manual-usuario.md).

## Para qué sirve

Planificación gestiona la PBS del proyecto (*Product Breakdown Structure*): el árbol de producto con sus tareas e hitos, el avance técnico, la planificación en Gantt con recursos, las contrataciones y la subcontratación. No lleva datos económicos. Dentro de Vértice hay una sola PBS por proyecto, guardada en la carpeta del proyecto (`pbs/pbs.json`).

## Conceptos

- **Nodo**: cada elemento del árbol. Los niveles son portfolio → categoría → producto → sistema → subsistema → componente. Cada nodo tiene tipo, nombre, descripción breve, responsable, equipo, fechas, TRL, estado, tareas e hitos.
- **Tarea**: trabajo dentro de un nodo, con avance (0, 25, 50, 75 o 100 %), fechas, peso y responsable.
- **Hito**: una fecha clave del nodo, con fecha fija o anclada a una tarea. En el Gantt es un rombo en la fila del nodo.
- **Actividad**: cada barra del Gantt. Cada tarea es una actividad con el mismo ID.

## Pestañas

PBS · Planificación · Contrataciones · Subcontratación · Validación · Asistente · Configuración, y el botón **✎ Editar** para pasar de lectura a edición.

## Pantalla de inicio

- **Indicadores**: productos, avance global, nodos en riesgo y nodos retrasados. Los que llevan ▸ abren el detalle.
- **Familias**: las tarjetas de producto se agrupan por familia y se pliegan con ▾ / ▸ (o Colapsar todo / Expandir todo).
- **Tarjeta de producto**: tipo e ID, nombre, descripción, estado, TRL, avance técnico, responsable, fechas y próximo hito. Al pulsarla (o con Intro) se abre el producto.
- **Vista dirección** y **Vista equipo**: informes de seguimiento.

## Ficha de un nodo

Al abrir un producto aparece el árbol a la izquierda y la ficha del nodo elegido a la derecha.

- **Avance técnico (ponderado)**: suma de peso × avance de las tareas del nodo, combinada con la de sus subniveles. Cada subnivel pesa según su **peso** (vacío = 1); las tareas propias del nodo cuentan como un componente de peso 1.
- **Peso de las tareas**: si todas tienen inicio y fin, es proporcional a su duración en días hábiles; si no, se usa el peso indicado o un reparto igual.
- **Fechas del nodo**: van de la tarea o subnivel más temprano al más tardío. Cuando se calculan así, aparecen bloqueadas: se cambian en las tareas o en los subniveles.
- **Tareas**: avance, texto, peso, inicio, fin y responsable. Una tarea al 100 % guarda quién la hizo («✔ Realizada por…»).
- **Hitos**: línea de tiempo del nodo.
- **Trazas**: requisitos que se asignan al nodo, actividades de V&V que lo verifican y elementos de Calificación que le corresponden (ver «Relación con los demás módulos»).

En modo edición se cambian los campos, se añaden o quitan tareas e hitos, se cambia el tipo, el padre o el peso, o se elimina el nodo. La descripción admite 400 caracteres.

**Activar y desactivar productos.** En modo edición, cada tarjeta de producto tiene la casilla **Activo**. Un producto desactivado se ve atenuado y marcado «DESACTIVADO» en edición, y en visualización desaparece del inicio, los indicadores, el Gantt global y los informes. Sus datos, tareas y trazas se conservan, y vuelve a verse al activarlo.

## Añadir productos y subniveles

En modo edición, **+ Añadir producto** (en el inicio) o **+ Añadir subnivel** (en la ficha) abren un formulario: ID (se propone a partir del tipo y el nombre y se puede cambiar: mayúsculas, números y guiones, de 2 a 40, sin repetir el de otro nodo, tarea o actividad), tipo, nombre, descripción, de quién depende, familia, responsable, estado, equipo, TRL, fechas, una tarea inicial y un hito. También se puede **cargar desde CSV**: **Revisar** muestra los errores con su número de línea y **Añadir** solo se activa sin errores.

## Planificación (Gantt)

- **Tarea = actividad**: lo que cambias en la ficha se ve en el Gantt, y lo que cambias en el Gantt (mover, alargar, editar) vuelve a la tarea y a las fechas del nodo. Una actividad nueva creada desde el Gantt (＋ de la fila de un nodo o «+ ACTIVIDAD») es también una tarea de su nodo en la PBS. Las actividades **sueltas** (de versiones anteriores, importadas de un CSV de planificación o de Project, no salen en la ficha del nodo: el botón «Pasar N sueltas a tareas» del Gantt (modo edición; en Vértice también en Configuración) las pasa a tareas de su nodo con el mismo ID, sin tocar fechas, dependencias ni recursos. La actividad automática de un nodo sin tareas no cuenta como suelta.
- **Arrastrar** una barra la mueve en el tiempo; tirar de sus bordes la alarga o acorta.
- **Calendario laboral**: de lunes a viernes, con festivos cargados por CSV.
- **Dependencias y ruta crítica**: cuatro tipos de relación, con desfase en días hábiles (positivo o negativo): **FI** fin-inicio (la de siempre), **II** inicio-inicio, **FF** fin-fin e **IF** inicio-fin. Las predecesoras pueden ser de cualquier nodo de la PBS (en la ficha, agrupadas por nodo y con buscador). Cada línea sale por fuera del extremo de la predecesora que marca el tipo (por la derecha si es el fin, por la izquierda si es el inicio) y llega con una flecha al extremo de la sucesora (o al borde del rombo de un hito). Si la sucesora queda detrás, rodea por el borde entre filas. Al pasar el ratón por una línea se resalta y dice el tipo, las actividades y el desfase. La ruta crítica se marca en rojo. Las dependencias circulares se rechazan. **Fechas automáticas, como en MS Project**: una actividad con predecesoras empieza en cuanto ellas lo permiten; si la predecesora se retrasa, se retrasa, y si acaba antes, se adelanta. Si la mueves a mano (arrastrándola, en su ficha o cambiando su fecha en la PBS), el hueco se guarda como desfase de sus predecesoras y sigue atada a ellas. Al importar (PBS, una rama o un CSV de planificación) mandan las fechas del fichero: si una tarea empieza más tarde de lo que permiten sus predecesoras, ese hueco pasa a desfase; si empieza antes, la empujan. Importar dos veces el mismo fichero da las mismas fechas. Una tarea sin fecha ni predecesoras empieza a la vez que su nodo; si el nodo no tiene fecha, con el primer nodo superior que la tenga. Las fechas pasan también a la PBS: a la tarea, a su nodo y a los nodos superiores (un nodo sin tareas sigue a su actividad). Un hito con fecha y predecesoras conserva su fecha como «no antes de»: si le empujan más allá, la PBS toma la fecha nueva y el Gantt lo marca en rojo con los días de retraso. **Predecesoras a la vista**: bajo el nombre de cada actividad en la lista del Gantt, y bajo cada tarea en la ficha del nodo, se lee en pequeño de qué depende (p. ej. «← Fabricación +10, Diseño II»: el tipo si no es FI y el desfase en días hábiles); al pasar el ratón salen sus IDs.
- **Recursos**: en edición, se pulsa una actividad para asignar personas y dedicación. Las sobrecargas (más del 100 % diario) se marcan.
- **Proponer reparto por peso**: reparte la dedicación de cada persona entre sus tareas simultáneas y propone contrataciones cuando no llega.
- **Exportar ▾** (para todos): CSV de la planificación, PDF del Gantt o Microsoft Project (XML), del nodo abierto y sus subniveles o de todo.

* **PDF del Gantt**: el Gantt en A3 apaisado, con la tabla EDT, nombre, inicio, fin, días, avance y recursos, y las barras con el avance, la ruta crítica en rojo, los hitos y la línea de hoy. Ocupa varias páginas si hace falta.
* **Microsoft Project (XML)**: un fichero XML que Microsoft Project abre directamente (Archivo › Abrir): la PBS como EDT, fechas, duración en días hábiles, avance, dependencias de los cuatro tipos con su desfase (los tramos van en las notas de la tarea), recursos con su dedicación y los festivos del calendario laboral.
* **Importar…** (modo edición, en el Gantt; también en Configuración y en el Asistente): un solo asistente en tres pasos y **Aplicar**. **1 Archivo**: abre o pega un CSV de la PBS (nodos y tareas), un CSV de planificación (`ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node`) o un XML de Microsoft Project (en Project, *Archivo › Guardar como › XML*; los .mpp no se leen); el tipo se reconoce solo. También puedes generar las actividades desde las tareas de la PBS o descargar las plantillas. **2 Alcance**: toda la PBS o un nodo y su rama (sale elegido el nodo del Gantt); con un CSV de la PBS, la rama se sustituye por lo que trae el fichero (lo que no venga se borra; las columnas que no trae se conservan); con actividades, se añaden o sustituyen. **3 Revisión**, en gráfico: cuatro recuadros (**Estructura**: lo que trae el fichero; **Se sustituye**: lo que ya existe y cambia; **Se duplica**: lo que trae otro ID con el nombre de algo que ya está en su nodo, y entraría como una segunda copia; **Nuevo**), y debajo **la estructura que se va a cargar** en árbol (nodos, tareas, actividades e hitos), cada elemento con su color: nuevo, se sustituye (con antes → después), se duplica (con qué elemento choca), se borra (tachado, en su sitio) o sin cambios. También lo que queda fuera del alcance (no se toca), los errores con su línea y los avisos; con errores no se puede aplicar. **Nada se duplica por reimportar**: en un CSV de planificación, una fila con el ID de una tarea, un hito o una actividad que ya existen los sustituye (las fechas y el avance pasan a la tarea de la PBS); de Project, una tarea sin la nota de Vértice se reconoce por su nombre dentro de su nodo. **Aplicar**: se guarda (en Vértice se publica) y queda anotado quién, cuándo, el fichero y el resumen en *Configuración › Historial › Registro de importaciones* (fuera de Vértice, *Configuración › Datos*). De Project, lo exportado desde aquí vuelve reconocido por su identificador; se importan los cuatro tipos de dependencia con su desfase, el avance se redondea al 25 % y los festivos pasan al calendario laboral (solo con alcance de toda la PBS).
* **Escala de tiempos**: en el desplegable «Escala», días, semanas, meses, trimestres o «Ajustar» (todo el plan en pantalla); «HOY» lleva el Gantt a la fecha actual. La escala elegida se recuerda. Los días no laborables se sombrean en las escalas de días, semanas y meses (en meses, como una trama fina); los del calendario laboral (festivos) en ámbar. En trimestres y «Ajustar» no se sombrean. La línea roja vertical marca hoy.
* **Ancho de los nombres**: la columna de nombres a la izquierda del Gantt se ensancha o estrecha arrastrando su borde derecho (o, con el borde seleccionado, con ← →). El ancho se recuerda en el equipo; con doble clic en el borde vuelve al automático. Un nombre que no cabe se corta y se ve entero al pasar el ratón.
* **Arrastrar hitos** (modo edición): el rombo está en la fila de su nodo y queda donde se suelta. A otra fecha en esa fila. Sobre la fila de otro nodo, pasa a ese nodo (también en la PBS). Sobre una actividad, si cae en el fin de la barra o después, se **ancla a su fin** (predecesora fin-inicio, con el desfase en días hábiles; a ±2 días del fin se imanta al fin; el rombo se ve con borde blanco). Si cae antes del fin, queda con fecha fija. En los dos casos el hito sigue en su nodo. Mientras arrastras, el rótulo dice qué pasará. Un hito anclado movido a la derecha conserva el ancla con desfase; llevado antes del fin se desancla con aviso. En la ficha del hito, «DESANCLAR» lo deja con la fecha que tiene.
* **Reordenar actividades** (modo edición): arrastra el asa ⠿ de una actividad arriba o abajo. Soltada en la mitad superior de otra actividad queda delante; en la inferior, detrás; sobre un nodo, pasa a ese nodo, al final. Las tareas de la PBS siguen el mismo orden y nodo; las dependencias se conservan.
* **Estructura desde el Gantt** (modo edición): al pasar por una fila aparecen ⇤ ⇥ (o, con el asa ⠿ seleccionada, Mayús+Tab y Tab). **⇥ en una actividad**: la actividad de encima pasa a ser un nodo del nivel siguiente, con su nombre, responsable y fechas, y esta actividad cuelga de él (la primera actividad de un nodo no se puede sangrar; las dependencias de la que pasa a nodo se quitan y se avisa de cuántas). **⇤ en una actividad**: pasa al nodo padre. **⇥ en un nodo**: cuelga del nodo hermano de encima; **⇤**: sube un nivel y queda justo detrás de su antiguo padre. El nodo lleva consigo su rama y su tipo se ajusta al nivel. **Ordenar nodos**: arrastra el asa ⠿ de un nodo arriba o abajo, entre sus hermanos (mismo padre). Todo se deshace con ↶. El responsable de un producto solo puede cambiar la estructura dentro de su producto.
* **Crear dependencias arrastrando** (modo edición): al pasar por una actividad aparecen dos asas, al inicio y al fin de la barra. Con tramos, cada tramo tiene las suyas, y la dependencia sale de ese tramo o llega a él (el inicio del primero y el fin del último son los de la tarea entera). Arrastra una hasta el inicio o el fin de otra actividad: fin → inicio crea FI, inicio → inicio II, fin → fin FF e inicio → fin IF. Si ya había una dependencia entre las dos, cambia de tipo.
* **Tramos** (diseño, pruebas de fabricación, retrofits…): en la ficha, «DIVIDIR EN TRAMOS» parte la tarea en tramos con nombre, duración y hueco mínimo antes de cada uno. Es una sola fila con un bloque por tramo (el nombre de cada tramo se ve al pasar el ratón y en la ficha). Una dependencia va a la tarea entera o puede salir de un tramo de la predecesora y llegar a un tramo concreto («aplica al tramo»). Quitar tramos hasta dejar uno deshace la división. **Mover un tramo** (modo edición): arrástralo. Cambian su hueco con el anterior y con el siguiente, y los demás tramos no se mueven. Si se solapa o se toca con el anterior o el siguiente, se fusionan en uno solo con el nombre del primero. Las dependencias del tramo absorbido pasan al fusionado, y si queda un solo tramo, la tarea vuelve a ser continua. **Alargar o acortar un tramo** (modo edición): tira de su borde izquierdo o derecho. Cambia el hueco con el tramo vecino y los demás no se mueven (el borde izquierdo del primero cambia el inicio de la tarea). Cada tramo dura al menos un día, y si llega a tocar a otro, se fusionan como al moverlo. La tarea entera se mueve arrastrando la raya entre tramos. La carga de recursos solo cuenta los días de tramo.
* **Fecha límite**: en la ficha. En el Gantt es un triángulo en la parte de arriba de la fila, apuntando a la fecha (media fila de alto; un cuarto con línea base), gris si se cumple y rojo si el fin calculado la sobrepasa; la validación también lo avisa.
* **Hitos anclados al inicio o al fin**: en la ficha del hito, «Anclado a la tarea», el extremo (inicio o fin) y el desfase en días hábiles, también negativo (p. ej. fin − 10 para una revisión diez días antes de acabar; inicio para un kick-off). El hito sigue a su tarea. Arrastrarlo funciona como siempre; si se lleva antes del extremo al que está anclado, se desancla. Si sus predecesoras no le dejan ir donde se suelta, se avisa.
* **Hitos del nodo**: un hito de la PBS y un hito de la planificación son lo mismo. Cada hito pertenece a un nodo y tiene fecha fija o va anclado al inicio o al fin de una tarea; si va anclado, su fecha la calcula la planificación y se escribe en la PBS. Cambiar a mano la fecha de un hito anclado lo desancla. En el Gantt el rombo va en la fila de su nodo (no tiene fila propia), las dependencias llegan a él y, con línea base, el rombo de la línea base va en la misma fila, más abajo, y el desvío del hito sale en su tooltip. Un hito que solo estaba en la planificación (versiones anteriores) pasa a los hitos de su nodo.
* **Cambiar el código de un nodo** (modo edición): en la ficha del nodo, «Cambiar código…». El código nuevo admite mayúsculas, números y guiones (de 2 a 40) y no puede repetir el de otro nodo, tarea o actividad, ni un código que ya tuvo otro nodo (sí el que tuvo ese mismo nodo, para volver atrás). Cambian el nodo, el padre de sus hijos y el nodo de sus actividades y de su subcontrato; las tareas, actividades e hitos **conservan su ID** (no se rompen dependencias, líneas base ni costes). En Vértice, las trazas de Requisitos, V&V, Calificación y Roadmap pasan al código nuevo (si se corta a medias o no se ha podido publicar, se termina al volver a abrir Planificación o al publicar) y Costes reconoce los compromisos de subcontrato con el código viejo. Los enlaces que aún llevan el código viejo (de otro módulo o guardados) abren el nodo con su código nuevo. Lo puede hacer quien puede cambiar la estructura de ese producto y publicar la PBS. **No se deshace con ↶**: para volver atrás, se cambia el código otra vez. Si otra persona tenía cambios sin publicar en ese nodo, quedan en «Conflictos».
* **Convertir una tarea en hito** (modo edición): en la ficha de la tarea, «Convertir en hito». La tarea pasa a ser un hito de su nodo con el mismo nombre e ID (lo que dependía de ella sigue dependiendo del hito), en la fecha en que acababa y con sus predecesoras: si tenía una sola (fin→inicio o inicio→inicio), queda anclado a ella y se mueve con ella; con varias, la fecha queda fija y solo se retrasa si alguna lo empuja. Las sucesoras no cambian de fecha. Se pierden duración, recursos, avance, tramos y el presupuesto y gasto que la PBS tuviera en la tarea. No se deja si la tarea tiene costes en Costes (presupuesto, horas, gastos o un subcontrato comprometido): primero hay que quitarlos o pasarlos a otra actividad. Se deshace como cualquier cambio.
* **Ficha desde la vista del nodo**: cada tarea y cada hito del nodo tienen «FICHA ›». En visualización se ve sin cambiarla; en modo edición se edita.
* **% de avance**: con línea base o con tramos, el % va junto al responsable, fuera de la barra.
* **Línea base**: «Línea base › GUARDAR…» guarda las fechas calculadas con un nombre (quien puede publicar la PBS; se comparte con todo el proyecto). En el desplegable cada equipo elige con cuál comparar, o «Ninguna». Con una línea base elegida, cada fila mantiene su altura: la mitad superior es la barra actual y la inferior, en gris, la de la línea base. La columna «Desvío» da el retraso del fin en días hábiles (en rojo si hay retraso; «nueva» si la actividad no estaba). 🗑 la borra para todos.
* **Versiones**: los tipos de relación, los tramos y las dependencias entre nodos llegan con la 2.0.18. Una versión anterior lo ve todo como fin-inicio y continuo, y al guardar puede perderlo: **actualiza todos los equipos a la vez**.
* **Productos desactivados**: no salen en el Gantt ni en las exportaciones en visualización, tampoco al abrir un portfolio o una categoría; solo al abrir el propio producto. En modo edición se ven atenuados.
* Las dos exportaciones incluyen todo el plan o, desde la ficha de un nodo, solo ese nodo y sus subniveles. Los productos desactivados no se exportan.

## Contrataciones y subcontratación

- **Contrataciones**: los perfiles que hay que contratar, cuando el reparto deja tareas sin cubrir. Para cada uno, las tareas que lo necesitan, el periodo y la carga. **Agrupar en el mínimo de personas** reasigna sin superar el 100 % diario. Incluye el texto del puesto para RR. HH. y el seguimiento de la búsqueda externa (Propuesta → Encargo → Candidatos → Entrevistas → Oferta → Incorporado).
- **Subcontratación**: lo asignado a «Subcontratación». Cada paquete sigue Propuesto → Solicitud de oferta → Adjudicado → En curso → Entregado → **Facturado** (ya no queda nada por facturar), con los proveedores de la lista del proyecto (Ajustes › Proveedores y socios en la pantalla inicial; dentro de Vértice, Planificación no tiene pestaña de proveedores). La primera vez que se abre Planificación, los proveedores que tenía la PBS pasan a esa lista. No se registran importes, y lo subcontratado no cuenta como sobrecarga. Desde que se adjudica, el paquete lleva su **número de pedido (PO)**, único en el proyecto: es la traza con **Costes**, que compromete el coste del subcontrato y liga sus facturas por ese número, y solo deja finalizarlo cuando aquí está en **Facturado**. Quitar la adjudicación no borra el PO.

El resumen público que lee Costes incluye, por cada actividad, si está en la **ruta crítica** y su **holgura**, los mismos que el Gantt: Costes los usa para calcular el fin previsto de la ruta crítica.

## Informes, validación y asistente

- **Vista dirección**: compara el estado actual con una foto guardada: avance, mejoras, retrasos, nodos que entran o salen de riesgo y tareas hechas en el periodo.
- **Vista equipo**: por persona, tareas hechas, pendientes y en nodos retrasados.
- **Validación** (Ctrl+Shift+D): revisa equipo, nodos, fechas, tareas, hitos, planificación y sobrecargas sin modificar nada. Desde cada aviso, **ir** abre el nodo.
- **Asistente**: crear la PBS desde cero paso a paso, o **Importar**, que abre el mismo asistente de importación del Gantt.

## Equipo y permisos dentro de Vértice

- El **equipo** de la PBS son las personas del registro de usuarios del proyecto. Las altas, bajas y nombres se gestionan en Usuarios y roles; un cambio de nombre se aplica a todas sus tareas. El perfil profesional de cada persona (el que usa Contrataciones) también se escribe en Usuarios y roles, en el bloque de Planificación de su ficha.
- Editan la PBS el **Técnico** y el **Responsable**. El responsable de un producto (dato del nodo) edita ese producto aunque no tenga rol. El **Revisor** y quien no tiene rol la ven en solo lectura.
- **Cambios en bloque** (importar, sustituir, restaurar o importar copias, vaciar, cargar el ejemplo, generar en modo sustituir, vaciar la planificación): toda la PBS, el **Administrador** de Planificación (y el superusuario); un nodo y su rama, su **responsable** (Owner del nodo o de un nodo superior, como el responsable de un producto). El Técnico edita con normalidad, pero no hace cambios en bloque.
- **Configuración** es una sola pantalla: arriba, el estado de la PBS del proyecto (revisión publicada, si está en la carpeta del proyecto, cuántos productos, nodos, tareas, actividades e hitos tiene y la última importación) con **Importar…** y **Exportar ▾** (CSV de la PBS, CSV de la planificación, PDF del Gantt, Microsoft Project y copia completa .json). Debajo, **Productos del proyecto** (la PBS admite varios productos: cada uno con su responsable, su familia, sus nodos y la casilla **Activo**; pulsar el nombre lo abre; **+ Añadir producto** da de alta otro), las **Familias de producto** (se editan ahí mismo) y el equipo, con el enlace a Usuarios y roles. Plegados: **Historial** (copias automáticas para restaurar y registro de importaciones), **Avanzado** (el CSV de la PBS tal como está) y **Acciones en bloque** (cargar el ejemplo, vaciar; solo quien puede hacer cambios en bloque en toda la PBS).
- Cada cambio se publica solo a los pocos segundos. Si dos personas cambian elementos distintos, se combinan; si cambian el mismo, se mantiene la versión que se publicó antes y la otra queda en **Conflictos** (se ven al pulsar el estado de la carpeta).

Planificación tiene además su propio **Manual** integrado, con el formato completo de los CSV.

## Roles en Planificación

| Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- |
| Calendario, parámetros y roles de Planificación | Aprueba la planificación; edita toda la PBS | Edita la PBS: productos, tareas, hitos, recursos, contrataciones y subcontratación | Revisa la planificación; no edita |


## Deshacer y rehacer

Los cambios de la PBS del proyecto (filas del CSV, actividades de cada nodo, líneas base y demás datos compartidos) se pueden deshacer (↶) y rehacer (↷), hasta 3 pasos; lo deshecho se publica como cualquier otro cambio. Lo que es solo de este equipo (planes guardados, línea base que se compara) no entra. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. Ver «Deshacer y rehacer» en el manual de usuario.

## Relación con los demás módulos

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **Requisitos** | Cada nodo de la PBS puede enlazarse con los requisitos que implementa. | Traza desde la ficha del nodo o del requisito |
| **V&V** | Un nodo puede enlazarse con las actividades que se hacen sobre él; su estado se ve en el panel de trazas. | Traza |
| **Calificación** | Los elementos del árbol de producto de Calificación se crean desde la PBS (**Añadir desde la PBS…**) y quedan enlazados con su nodo. | Calificación lee el resumen público de la PBS |
| **Roadmap** | Los nodos y productos se pueden enlazar con familias, nodos tecnológicos y decisiones del roadmap. En Roadmap › Datos, **Añadir desde…** crea nodos tecnológicos desde la PBS (con su TRL y fecha de fin) e hitos desde las revisiones de Planificación, enlazados por traza. | Traza |
| **Costes** | Costes toma la EDT (nodos y actividades, con la numeración de Project), las fechas, la ruta crítica y la holgura del resumen de Planificación; los subcontratos adjudicados llevan su número de pedido (PO) y Costes compromete su importe. Sus paquetes cuelgan de los nodos. | Resumen público y número de pedido |
| **Microsoft Project** | La planificación se exporta en XML (y en PDF y CSV) y se importa de Project con **Importar…**, que la revisa antes de aplicarla. | **Exportar ▾** e **Importar…** de la vista de planificación |

Planificación publica un resumen (avance de la PBS y estado de los nodos) que usan los demás módulos para mostrar el estado de un nodo enlazado.

En **Conexiones** (pantalla inicial) cada nodo cuelga de su nodo padre, y sus hitos (`plan:hito/<id>`) y los paquetes de Costes de sus actividades cuelgan del nodo: el impacto de cambiar un nodo incluye sus hijos, sus hitos y esos paquetes. Ver la sección *Conexiones* del manual de usuario.

**Flujo típico**: cargar o crear la PBS → planificar actividades, hitos y recursos en el Gantt (o importarlos de Project) → enlazar los nodos con sus requisitos y actividades de V&V → Calificación toma de aquí su árbol de producto.
