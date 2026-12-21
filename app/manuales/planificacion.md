# Manual de Planificación

Vértice 2.0 · manual del módulo Planificación · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

Este manual explica el módulo entero: la PBS, la ficha de cada nodo, el Gantt, cómo se calculan las fechas, los hitos, las dependencias, los tramos, la estructura, la importación y la exportación, la validación, los permisos y la relación con los demás módulos. Al final hay una tabla de **casos concretos** («qué pasa si…») y el **historial de mejoras** versión a versión.

## Antes de empezar

- **Proyecto y carpeta**: todos los módulos trabajan sobre la carpeta del proyecto activo, que se elige en la pantalla inicial. En la demostración del navegador la carpeta está simulada.
- **Acceso**: el módulo solo aparece si tienes un rol en él o «solo lectura». Los roles los asigna el superusuario o el Administrador del módulo en la pantalla inicial › **Usuarios y roles**.
- **Cabecera común**: proyecto, estado de la carpeta, usuario y roles, **Proyecto…**, ✉ buzón de mensajes entre módulos, **Tutorial**, **Buscar** (Ctrl K) y **Cambiar perfil**.
- **Solo dentro de Vértice**: Planificación es un módulo de Vértice; no hay web suelta ni aplicación de escritorio propia. Se abre desde la tarjeta **PBS y planificación** de la pantalla inicial (o con la tecla **3**).
- El funcionamiento común (instalación, trabajo en equipo, copias, paquete `.vertice`, atajos y solución de problemas) está en el [manual general](../manual-usuario.md).

## Para qué sirve

Planificación gestiona la PBS del proyecto (*Product Breakdown Structure*): el árbol de producto con sus tareas e hitos, el avance técnico, la planificación en Gantt con fechas automáticas, dependencias y recursos, las contrataciones y la subcontratación. No lleva datos económicos (eso es Costes). Dentro de Vértice hay una sola PBS por proyecto, guardada en la carpeta del proyecto (`pbs/pbs.json`), y puede contener varios productos.

## Conceptos

| Concepto | Qué es |
| --- | --- |
| **Nodo** | Cada elemento del árbol. Los niveles son portfolio → categoría → producto → sistema → subsistema → componente. Cada nodo tiene código (ID), tipo, nombre, descripción breve, responsable, equipo, fechas, TRL, estado, peso, tareas e hitos |
| **Tarea** | Trabajo dentro de un nodo, con avance (0, 25, 50, 75 o 100 %), inicio, fin, peso y responsable |
| **Actividad** | Cada barra del Gantt. **Cada tarea es una actividad con el mismo ID**: lo que cambias en una se ve en la otra |
| **Actividad propia de un nodo** (`NODO-A`) | La barra que tiene un nodo final (sin hijos) que no tiene tareas, para que se vea en el Gantt. Va a la par con las fechas del nodo |
| **Actividad suelta** | Una actividad que no es tarea de la PBS (de versiones anteriores o importada). Se puede pasar a tarea con «Pasar N sueltas a tareas» |
| **Hito** | Una fecha clave de un nodo. En el Gantt es un rombo en la fila de su nodo. Tiene fecha fija («no antes de») o va **anclado** al inicio o al fin de una tarea |
| **Predecesora** | Actividad o hito del que depende otra, con un tipo (FI, II, FF, IF) y un desfase en días hábiles |
| **Desfase** | Días hábiles de separación entre la predecesora y la sucesora; puede ser negativo (solape) |
| **Tramo** | Una parte de una tarea dividida (diseño, pruebas, retrofit…), con huecos entre tramos |
| **Ruta crítica** | La cadena de actividades que, si se retrasa, retrasa el final. Se marca en rojo |
| **Línea base** | Una foto con nombre de las fechas calculadas, para comparar después |
| **Día hábil** | De lunes a viernes, menos los festivos del calendario laboral (y más los laborables extra) |

## Pestañas y modos

- **Pestañas**: PBS · Planificación · Contrataciones · Subcontratación · Validación · Asistente · Configuración.
- **✎ Editar** pasa de lectura a edición; **Visualizar** vuelve a lectura. Muchas acciones del Gantt (arrastrar, crear dependencias, sangrar, importar) solo están en modo edición.
- Todo cambio se guarda y **se publica solo** a los pocos segundos en la carpeta del proyecto. La cabecera dice «Sincronizado», «Cambios sin publicar», «Guardando…», «Sin conexión» o «Conflictos…».

## Pantalla de inicio

- **Indicadores**: productos, avance global, nodos en riesgo y nodos retrasados. Los que llevan ▸ abren el detalle.
- **Familias**: las tarjetas de producto se agrupan por familia y se pliegan con ▾ / ▸ (o Colapsar todo / Expandir todo).
- **Tarjeta de producto**: tipo e ID, nombre, descripción, estado, TRL, avance técnico, responsable, fechas y próximo hito. Al pulsarla (o con Intro) se abre el producto.
- **Vista dirección** y **Vista equipo**: informes de seguimiento (ver «Informes»).
- **Activar y desactivar productos**: en modo edición, cada tarjeta tiene la casilla **Activo**. Un producto desactivado se ve atenuado y marcado «DESACTIVADO» en edición; en visualización desaparece del inicio, los indicadores, el Gantt global, las exportaciones y los informes. Sus datos, tareas y trazas se conservan y vuelve a verse al activarlo.

## Ficha de un nodo

Al abrir un producto aparece el árbol a la izquierda y la ficha del nodo elegido a la derecha.

- **Avance técnico (ponderado)**: suma de peso × avance de las tareas del nodo, combinada con la de sus subniveles. Cada subnivel pesa según su **peso** (vacío = 1); las tareas propias del nodo cuentan como un componente de peso 1.
- **Peso de las tareas**: si todas tienen inicio y fin, es proporcional a su duración en días hábiles; si no, se usa el peso indicado o un reparto igual.
- **Fechas del nodo**: van de la tarea o subnivel más temprano al más tardío. Cuando se calculan así aparecen bloqueadas: se cambian en las tareas o en los subniveles. Un nodo final sin tareas tiene fechas propias, que van a la par con su actividad del Gantt (ver «Nodos sin tareas»).
- **Tareas**: avance, texto, peso, inicio, fin y responsable. Una tarea al 100 % guarda quién la hizo («✔ Realizada por…»).
  - **Predecesoras en pequeño**: bajo cada tarea se lee de qué depende, p. ej. «← Fabricación +10, Diseño II» (el tipo si no es FI y el desfase en días hábiles). Al pasar el ratón salen sus IDs. (En el Gantt, en cambio, solo se ve el contador «← N»: ver «Gantt».)
  - **Conflicto de inicio**: si una tarea con avance empezó antes de que acabara su predecesora, junto a sus predecesoras sale en ámbar «⚠ N d» (días hábiles de solape).
- **Hitos**: línea de tiempo del nodo. Un hito anclado muestra «⚓» y a qué está anclado (p. ej. «⚓ fin de «Fabricación» + 5 d háb.»).
- **FICHA ›**: cada tarea y cada hito tiene su ficha. En visualización se ve sin cambiarla; en edición se edita.
- **Trazas**: requisitos que se asignan al nodo, actividades de V&V que lo verifican y elementos de Calificación que le corresponden (ver «Relación con los demás módulos»).

En modo edición se cambian los campos, se añaden o quitan tareas e hitos, se cambia el tipo, el padre o el peso, o se elimina el nodo. La descripción admite 400 caracteres.

## Añadir productos y subniveles

En modo edición, **+ Añadir producto** (en el inicio) o **+ Añadir subnivel** (en la ficha) abren un formulario:

- **ID**: se propone a partir del tipo y el nombre y se puede cambiar. Mayúsculas, números y guiones, de 2 a 40 caracteres, sin repetir el de otro nodo, tarea o actividad.
- Tipo, nombre, descripción, de quién depende, familia, responsable, estado, equipo, TRL, fechas, una tarea inicial y un hito.
- **Cargar desde CSV**: **Revisar** muestra los errores con su número de línea y **Añadir** solo se activa sin errores.

## Cambiar el código de un nodo

En modo edición, en la ficha del nodo, **Cambiar código…**.

- El código nuevo admite mayúsculas, números y guiones (de 2 a 40) y no puede repetir el de otro nodo, tarea o actividad, ni un código que ya tuvo otro nodo (sí el que tuvo ese mismo nodo, para volver atrás).
- Cambian el nodo, el padre de sus hijos y el nodo de sus actividades y de su subcontrato. **Las tareas, actividades e hitos conservan su ID**: no se rompen dependencias, líneas base ni costes.
- En Vértice, las trazas de Requisitos, V&V, Calificación y Roadmap pasan al código nuevo. Si se corta a medias o no se ha podido publicar, se termina al volver a abrir Planificación o al publicar. Costes reconoce los compromisos de subcontrato con el código viejo.
- **Enlaces con el código viejo**: un enlace `?ir=plan:` guardado o de otro módulo que lleva el código anterior abre el nodo con su código nuevo.
- Lo puede hacer quien puede cambiar la estructura de ese producto y publicar la PBS.
- **No se deshace con ↶**: para volver atrás, se cambia el código otra vez. Si otra persona tenía cambios sin publicar en ese nodo, quedan en «Conflictos».

## El Gantt

**Planificación** muestra el Gantt de todos los nodos; desde la ficha de un nodo se abre el Gantt solo de ese nodo y sus subniveles.

### Lista y barras

- **Tarea = actividad**: lo que cambias en la ficha (nombre, fechas, avance, responsable) se ve en el Gantt, y lo que cambias en el Gantt (mover, alargar, editar) vuelve a la tarea, a las fechas del nodo y a la PBS. Borrar la actividad de una tarea borra la tarea (se pide confirmación).
- **Actividad nueva**: creada desde el Gantt (＋ de la fila de un nodo o «+ ACTIVIDAD») es también una tarea de su nodo en la PBS.
- **Actividades sueltas** (de versiones anteriores, o importadas de un CSV de planificación o de Project) no salen en la ficha del nodo. El botón **Pasar N sueltas a tareas** (Gantt en modo edición; en Vértice también en Configuración) las pasa a tareas de su nodo con el mismo ID, sin tocar fechas, dependencias ni recursos. La actividad propia de un nodo sin tareas no cuenta como suelta.
- **Predecesoras a la vista**: bajo el nombre de cada actividad, un contador «← 2» dice cuántas tiene. Al pasar el ratón salen en el título; al pulsarlo se abre una mini lista, una por línea («Fabricación · FI +10 d», «Diseño · II»), y pulsar una lleva a su barra.
- **Dependencias** (selector de la barra; se recuerda en el equipo, como la escala):
  - **Selección** (por defecto): no se dibuja ninguna flecha hasta que pasas el ratón por una actividad o un hito. Entonces salen solo las suyas: en **cian** las que llegan (sus predecesoras) y en **gris** las que salen (sus sucesoras); el resto de filas se atenúa. En modo vista, al pulsar una actividad el resaltado se queda fijo hasta que pulsas fuera.
  - **Ruta crítica**: solo las flechas rojas de la ruta crítica.
  - **Todas**: todas las flechas, como antes de la 2.0.56.
  - **Ninguna**: ninguna flecha.
- **Columna Pred.** (casilla de la barra; apagada por defecto): pone el número EDT delante de cada nodo y actividad y, a la derecha de los nombres, las predecesoras por su número, como en MS Project (`1.2.1.2+10; 1.2.1.1II`: el tipo si no es FI y el desfase en días hábiles). Los números son los mismos que al exportar.
- **Árbol plegable**: ▾ / ▸ junto a cada nodo.
- **Ancho de los nombres**: la columna de nombres se ensancha o estrecha arrastrando su borde derecho (o, con el borde seleccionado, con ← →). Se recuerda en el equipo; con doble clic vuelve al automático. Un nombre que no cabe se corta y se ve entero al pasar el ratón.

### Escala, calendario y hoy

- **Escala**: días, semanas, meses, trimestres o «Ajustar» (todo el plan en pantalla). Se recuerda. **HOY** lleva el Gantt a la fecha actual.
- **Calendario laboral**: de lunes a viernes, con festivos (y laborables extra) cargados por CSV `Fecha;Nombre;Tipo`. Los días no laborables se sombrean en días, semanas y meses (en meses, como una trama fina); los festivos en ámbar. En trimestres y «Ajustar» no se sombrean.
- **Línea roja vertical**: hoy.

### Colores y marcas de las barras

| Cómo se ve | Qué significa |
| --- | --- |
| Barra cian | Actividad normal |
| Barra **roja** | En la **ruta crítica** (solo eso: el rojo queda para la ruta crítica) |
| Barra **verde** | Tarea **terminada** (100 %); no cuenta para la ruta crítica |
| **Raya clara** al principio de la barra | El **inicio real está fijado** porque la tarea tiene avance (ver «Inicio real fijado») |
| Borde **ámbar discontinuo** y «⚠ N d» en el rótulo | La tarea **empezó antes de que acabara su predecesora** (N días hábiles de solape) |
| Parte rellena de la barra y % | Avance. Con línea base o con tramos, el % va junto al responsable, fuera de la barra |
| Rombo en la fila del nodo | Hito; rojo si va con retraso; con borde blanco si está anclado |
| Triángulo arriba de la fila | Fecha límite; gris si se cumple, rojo si el fin calculado la sobrepasa |
| Barra gris en la mitad inferior de la fila | La misma actividad en la línea base elegida |

Al pasar el ratón por una barra, su rótulo da fechas, duración, avance y, si aplica, «Inicio real fijado: …» y «⚠ Empezó antes de que acabara «…» (N d háb.)».

### Mover y alargar

- **Arrastrar** una barra la mueve en el tiempo; tirar de sus bordes la alarga o acorta.
- Si la actividad tiene predecesoras, el hueco que dejas al moverla se guarda como **desfase** (sigue atada a ellas). Si la llevas a un sábado o festivo, empieza el siguiente día hábil.
- Si la tarea tiene avance, su inicio es el real: moverla cambia ese inicio y **no** crea desfase.

## Fechas automáticas

Las fechas se calculan como en MS Project:

1. **Una actividad con predecesoras empieza en cuanto ellas lo permiten**. Si la predecesora se retrasa, se retrasa; si acaba antes, se adelanta.
2. **Moverla a mano** (arrastrando, en su ficha o cambiando su fecha en la PBS) guarda el hueco como desfase de sus predecesoras; sigue atada a ellas.
3. **Una tarea con avance ya empezó**: su inicio real queda fijo (ver la sección siguiente).
4. **Una tarea sin fecha ni predecesoras** empieza a la vez que su nodo; si el nodo no tiene fecha, con el primer nodo superior que la tenga. Si de ella depende otra, toma en la PBS la fecha calculada (así no se retrasa nada en cada guardado).
5. **Un hito sin fecha ni predecesoras** no empuja a lo que depende de él (no se va a hoy) y no se dibuja.
6. **Las fechas pasan a la PBS**: a la tarea, a su nodo y a los nodos superiores. Si la predecesora deja de empujar, la tarea vuelve a su fecha.
7. **Fechas imposibles**: una fecha con el año fuera de 1900–2199 (p. ej. 0207) no se tiene en cuenta: no sube a los nodos y la validación la marca. Un desfase enorme (más de 5000 días hábiles) se limita y no rompe el cálculo.

### Inicio real fijado (tareas con avance)

- Una tarea **en curso o terminada** (avance mayor que 0) conserva su inicio: **sus predecesoras ya no la mueven**, y al moverla a mano no se crea desfase.
- Si empezó **antes de que acabara su predecesora**, no se corrige: se avisa. Borde ámbar discontinuo y «⚠ N d» en el Gantt, el mismo «⚠ N d» en la ficha del nodo y un aviso en la validación («… empezó antes de que acabara «…» (N d háb.): su inicio real queda fijo»).
- Sus **sucesoras** siguen dependiendo de su fin real.
- Una tarea **terminada** se ve en verde y no cuenta para la ruta crítica.
- Con el **avance a 0** vuelve a seguir a sus predecesoras.
- Al recargar o importar la PBS, una tarea con avance **no gana desfase**.

### Nodos sin tareas

Un nodo final sin tareas tiene su actividad propia (`NODO-A`), y sus fechas van a la par:

- Cambiar en la PBS las fechas del nodo mueve su actividad en el Gantt.
- Mover o alargar la actividad cambia las fechas del nodo (y de sus nodos superiores).
- Si la actividad tiene predecesoras, el nodo toma las fechas calculadas.
- Una actividad movida desde otro nodo a un nodo sin tareas le da sus fechas al nodo.
- Si se borra la actividad propia, no vuelve sola; solo vuelve con una **carga manual de la PBS**. Si se movió a otro nodo, la carga manual no crea otra con el mismo ID.

## Dependencias

### Tipos

| Tipo | Nombre | Regla |
| --- | --- | --- |
| **FI** | fin-inicio | La sucesora empieza cuando acaba la predecesora (la de siempre) |
| **II** | inicio-inicio | La sucesora empieza cuando empieza la predecesora |
| **FF** | fin-fin | La sucesora acaba cuando acaba la predecesora |
| **IF** | inicio-fin | La sucesora acaba cuando empieza la predecesora |

- Cada una lleva un **desfase** en días hábiles, positivo (espera) o negativo (solape). Entran en las fechas, la ruta crítica y las holguras.
- Las predecesoras pueden ser de **cualquier nodo** de la PBS. En la ficha de la actividad salen agrupadas por nodo y con buscador.
- En los CSV se escriben `T1` (FI), `T1:2` (con desfase) o `T1:2:II` (con tipo; también se leen FS, SS, SF).

### Crearlas y verlas

- **Arrastrando** (modo edición): al pasar por una actividad aparecen dos asas, al inicio y al fin de la barra. Arrastra una hasta el inicio o el fin de otra actividad: fin → inicio crea FI, inicio → inicio II, fin → fin FF e inicio → fin IF. Si ya había una dependencia entre las dos, cambia de tipo. Un hito enlazado así se actualiza en la PBS en el acto.
- **En la ficha** de la actividad: arriba se ven **las predecesoras activas**, cada una con su nodo, su tipo, su desfase y, con tramos, a qué tramo aplica. Para añadir o quitar, **＋ AÑADIR O QUITAR PREDECESORAS** despliega todas las demás, agrupadas por nodo y con buscador: marcar una la sube a las activas y desmarcarla la devuelve a su nodo.
- **Líneas**: cada línea sale por fuera del extremo de la predecesora que marca el tipo (por la derecha si es el fin, por la izquierda si es el inicio) y llega con una flecha al extremo de la sucesora (o al borde del rombo de un hito). Si la sucesora queda detrás, rodea por el borde entre filas. Al pasar el ratón se resalta y dice el tipo, las actividades (y tramos) y el desfase.
- **Dependencias circulares**: se rechazan («No se crea: crearía una dependencia circular»), también al soltar un hito sobre una actividad que depende de él. Al importar un CSV de planificación, la revisión avisa de ellas y de predecesoras que no existen.
- **Ruta crítica**: en rojo. Un hito con fecha fija y sin predecesoras no alarga el proyecto ni es crítico si nada depende de él; una tarea terminada tampoco.

## Tramos

Para tareas que se hacen en varias partes (diseño, pruebas de fabricación, retrofits…):

- En la ficha, **DIVIDIR EN TRAMOS** parte la tarea en tramos con nombre, duración y hueco mínimo antes de cada uno. Es una sola fila con un bloque por tramo (el nombre se ve al pasar el ratón y en la ficha).
- **Dependencias con tramos**: una dependencia va a la tarea entera o puede salir de un tramo de la predecesora y llegar a un tramo concreto («aplica al tramo»). En el Gantt, cada tramo tiene sus asas de inicio y fin; el inicio del primero y el fin del último son los de la tarea entera.
- **Mover un tramo** (modo edición): arrástralo. Cambian su hueco con el anterior y con el siguiente; los demás tramos no se mueven. Si se solapa o se toca con otro, se fusionan en uno con el nombre del primero, y las dependencias del absorbido pasan al fusionado.
- **Alargar o acortar un tramo**: tira de su borde izquierdo o derecho. Cambia el hueco con el vecino; el borde izquierdo del primero cambia el inicio de la tarea. Cada tramo dura al menos un día; si llega a tocar a otro, se fusionan.
- **Mover la tarea entera**: arrastrando la raya entre tramos.
- Quitar tramos hasta dejar uno deshace la división. Al cambiar los tramos, el fin de la tarea y de su nodo se actualizan en el acto.
- La carga de recursos solo cuenta los días de tramo. En Project, los tramos van en las notas de la tarea; en el CSV de planificación no se exportan los enlaces a tramos.

## Hitos

### Qué es un hito

- **Un hito de la PBS y un hito de la planificación son lo mismo**. Cada hito pertenece a un nodo y se ve como un rombo en la fila de su nodo (no tiene fila propia). Las dependencias llegan a él.
- **Fecha fija («no antes de»)**: el hito tiene su propia fecha. Si además tiene predecesoras y le empujan más allá, la PBS toma la fecha nueva y el Gantt lo marca en rojo con los días de retraso.
- **Anclado**: el hito sigue al inicio o al fin de una tarea, con un desfase en días hábiles (también negativo). Su fecha la calcula la planificación y se escribe en la PBS.
- **Sin fecha**: no se dibuja, no empuja a nadie y no se exporta; las dependencias que tenga con otras actividades se conservan al reimportar lo exportado.

### Anclar y desanclar

- **En la ficha del hito**: «Anclado a la tarea», el extremo (inicio o fin) y el desfase (p. ej. fin − 10 para una revisión diez días antes de acabar; inicio para un kick-off). **Solo se ancla con «Ancla»**: un hito con fecha propia y una sola predecesora marcada en la lista sigue siendo «no antes de».
- **Arrastrando** el rombo (modo edición), queda donde se suelta:
  - a otra fecha en su fila: fecha fija;
  - sobre la fila de otro nodo: pasa a ese nodo (también en la PBS);
  - sobre una actividad, en el fin de la barra o después: **se ancla a su fin** (a ±2 días del fin se imanta al fin); antes del fin: fecha fija. El hito sigue en su nodo. Si esa actividad depende del hito, no se ancla y se avisa (sería circular).
  - Mientras arrastras, el rótulo dice qué pasará.
- Un hito anclado movido a la derecha conserva el ancla con más desfase; llevado antes del extremo al que está anclado, se desancla con aviso.
- **DESANCLAR** (en su ficha) lo deja con la fecha que tiene. **Cambiar a mano su fecha en la PBS** también lo desancla.
- Si la tarea de su ancla se borra, el hito **conserva su fecha**.
- Un hito con fecha propia y varias predecesoras **conserva su fecha** si se borra una de ellas (no se ancla solo a la que queda).

### Convertir una tarea en hito

En modo edición, en la ficha de la tarea, **Convertir en hito**:

- La tarea pasa a ser un hito de su nodo con el mismo nombre e ID (lo que dependía de ella sigue dependiendo del hito), en la fecha en que acababa y con sus predecesoras.
- Con una sola predecesora (fin-inicio o inicio-inicio) queda anclado a ella; con varias, la fecha queda fija y solo se retrasa si alguna la empuja. Las sucesoras no cambian de fecha.
- Se pierden duración, recursos, avance, tramos y el presupuesto y gasto que la PBS tuviera en la tarea.
- No se deja si la tarea tiene costes en Costes (presupuesto, horas, gastos o un subcontrato comprometido).
- Se deshace como cualquier cambio. Las tareas nuevas que se añadan después nunca repiten su ID.

## Estructura desde el Gantt

En modo edición:

- **Reordenar actividades**: arrastra el asa ⠿ arriba o abajo. Soltada en la mitad superior de otra queda delante; en la inferior, detrás; sobre un nodo, pasa a ese nodo, al final. Las tareas de la PBS siguen el mismo orden y nodo; las dependencias se conservan. Al cambiar de nodo, las fechas de los dos nodos se recalculan.
- **⇤ ⇥** (o, con el asa seleccionada, Mayús+Tab y Tab):
  - **⇥ en una actividad**: la actividad de encima pasa a ser un nodo del nivel siguiente (con su nombre, responsable y fechas) y esta cuelga de él. La primera actividad de un nodo no se puede sangrar; las dependencias de la que pasa a nodo se quitan y se avisa de cuántas.
  - **⇤ en una actividad**: pasa al nodo padre.
  - **⇥ en un nodo**: cuelga del nodo hermano de encima; **⇤**: sube un nivel y queda justo detrás de su antiguo padre. El nodo lleva su rama y su tipo se ajusta al nivel.
- **Ordenar nodos**: arrastra el asa ⠿ de un nodo entre sus hermanos (mismo padre).
- Todo se deshace con ↶. El responsable de un producto solo puede cambiar la estructura dentro de su producto.

## Fecha límite, recursos y reparto

- **Fecha límite**: en la ficha de la actividad. En el Gantt es un triángulo arriba de la fila (media fila de alto; un cuarto con línea base), gris si se cumple y rojo si el fin calculado la sobrepasa; la validación también lo avisa.
- **Recursos**: en edición, se pulsa una actividad para asignar personas y dedicación (1–100 %). En la ficha van plegados: la línea «Recursos» dice lo asignado (p. ej. «Luis 100 %») y al pulsarla se despliega la lista del equipo y **Proponer reparto**. Las sobrecargas (más del 100 % diario) se marcan; las tareas completadas y lo subcontratado no cuentan como carga.
- **Proponer reparto por peso**: reparte la dedicación de cada persona entre sus tareas simultáneas según su peso (con un mínimo por tarea) y propone contrataciones cuando no llega.

## Línea base

- **Línea base › GUARDAR…** guarda las fechas calculadas con un nombre (quien puede publicar la PBS; se comparte con todo el proyecto).
- En el desplegable, cada equipo elige con cuál comparar, o «Ninguna».
- Con una línea base elegida, cada fila mantiene su altura: la mitad superior es la barra actual y la inferior, en gris, la de la línea base. El rombo base de un hito va en la misma fila, más abajo, y su desvío sale en el tooltip.
- La columna **Desvío** da el retraso del fin en días hábiles (en rojo si hay retraso; «nueva» si la actividad no estaba).
- 🗑 la borra para todos. Costes puede fijar su línea base de coste sobre una línea base de Planificación.

## Importar

**Importar…** (modo edición, en el Gantt; también en Configuración y en el Asistente) es un solo asistente en tres pasos y **Aplicar**.

### 1 Archivo

- Abre o pega uno de estos ficheros; el tipo se reconoce solo:
  - **CSV de la PBS** (nodos y tareas; ver «Formato de los CSV»);
  - **CSV de planificación**: `ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node`;
  - **XML de Microsoft Project** (en Project, *Archivo › Guardar como › XML*; los `.mpp` no se leen).
- También puedes **generar las actividades** desde las tareas de la PBS o descargar las plantillas.

### 2 Alcance

- Toda la PBS o un nodo y su rama (sale elegido el nodo del Gantt).
- Con un **CSV de la PBS**, la rama se sustituye por lo que trae el fichero: lo que no venga se borra; las columnas que no trae se conservan.
- Con **actividades** (CSV de planificación o Project), se añaden o sustituyen.

### 3 Revisión (gráfica)

- Cuatro recuadros: **Estructura** (lo que trae el fichero), **Se sustituye** (lo que ya existe y cambia), **Se duplica** (lo que trae otro ID con el nombre de algo que ya está en su nodo, y entraría como una segunda copia) y **Nuevo**.
- Debajo, **la estructura que se va a cargar** en árbol (nodos, tareas, actividades e hitos), cada elemento con su color: nuevo, se sustituye (con antes → después), se duplica (con qué elemento choca), se borra (tachado, en su sitio) o sin cambios.
- Lo que queda fuera del alcance (no se toca), los errores con su línea y los avisos. **Con errores no se puede aplicar.**
- Avisos de un CSV de planificación: predecesoras que no están ni en el fichero ni en la planificación, y dependencias circulares.

### Aplicar

- Se guarda y se publica, y queda anotado quién, cuándo, el fichero y el resumen en *Configuración › Historial › Registro de importaciones*.
- **Mandan las fechas del fichero**: si una tarea empieza más tarde de lo que permiten sus predecesoras, ese hueco pasa a desfase una sola vez; si empieza antes, la empujan (salvo que tenga avance: su inicio es el real).
- **Importar dos veces el mismo fichero da las mismas fechas**, y **reimportar lo que se acaba de exportar deja el plan igual**:
  - nada se duplica: en un CSV de planificación, una fila con el ID de una tarea, un hito o una actividad que ya existen los sustituye (las fechas y el avance pasan a la tarea de la PBS); de Project, lo exportado desde aquí vuelve reconocido por su identificador, y una tarea sin la nota de Vértice se reconoce por su nombre dentro de su nodo;
  - las tareas y los hitos sin fecha siguen sin fecha (no toman la de hoy ni estiran sus nodos);
  - se conservan las dependencias con hitos sin fecha (que no viajan en el fichero).
- Únicas normalizaciones al volver de un fichero: un fin en fin de semana pasa al último día hábil, un inicio en fin de semana al siguiente, y un hito vuelve de Project con su fecha calculada (la misma que se ve).
- **De Project** se importan los cuatro tipos de dependencia con su desfase; el avance se redondea al 25 % y los festivos pasan al calendario laboral (solo con alcance de toda la PBS).

## Exportar

**Exportar ▾** (para todos), del nodo abierto y sus subniveles o de todo el plan. Los productos desactivados no se exportan.

| Formato | Qué lleva |
| --- | --- |
| **CSV de la planificación** | Una fila por actividad e hito con fecha: ID, nombre, tipo, inicio, duración, predecesoras (con tipo y desfase), recursos, avance, peso y nodo |
| **PDF del Gantt** | A3 apaisado, con la tabla EDT, nombre, inicio, fin, días, avance y recursos, y las barras con el avance, la ruta crítica en rojo, los hitos y la línea de hoy. Varias páginas si hace falta |
| **Microsoft Project (XML)** | Se abre en Project (Archivo › Abrir): la PBS como EDT, fechas, duración en días hábiles, avance, dependencias de los cuatro tipos con su desfase (los tramos en las notas), recursos con su dedicación y los festivos |
| **CSV de la PBS** y **copia completa .json** | Desde Configuración |

Las exportaciones CSV neutralizan las celdas que empiezan por `=`, `+`, `-` o `@` para que la hoja de cálculo no las ejecute como fórmulas.

## Formato de los CSV

Separador punto y coma (`;`); al importar también se aceptan coma y tabulador. Fechas `AAAA-MM-DD`, `DD/MM/AAAA` o `D/M/AA`, y fechas de Excel guardadas como número. Números en formato español o inglés. Comillas como en Excel. UTF-8 o el formato de Excel en Windows.

- **CSV de la PBS**: `ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors`. Las columnas se reconocen por su nombre, en cualquier orden, en inglés o en español. Solo son obligatorias *ID* y *Name*. Las filas de tarea llevan `Type = Task`. Los hitos van en *Milestones* como `Título:AAAA-MM-DD` separados por `|`.
- **Predecessors**: `T1` (fin → inicio), `T1:2` (con desfase en días hábiles) o `T1:2:II` (con el tipo: FI, II, FF, IF; también FS, SS, SF).
- El **avance** se redondea a pasos de 25 y la revisión indica qué filas se han redondeado. Los **responsables** se cotejan con el equipo («ana garcia» se toma como «Ana García»).
- Las columnas económicas antiguas (`Budget`, `Spent`, `RDI`) se aceptan y se conservan, pero no se usan.

El formato completo, columna a columna, está en el **Manual** integrado del módulo.

## Validación

**Validación** (Ctrl+Shift+D) revisa los datos sin modificar nada. Desde cada aviso, **ir** abre el nodo e **inspeccionar** muestra su ficha completa. Se filtra por gravedad o texto y se puede copiar el informe.

| Grupo | Qué revisa |
| --- | --- |
| Equipo | Nombres repetidos, personas sin perfil o sin asignaciones |
| Nodos | Padre inexistente, hijos con el mismo nombre |
| Fechas | Fechas no válidas (también años fuera de 1900–2199), fin antes del inicio, fechas que se salen de las del padre, tareas con una sola fecha o sin fechas |
| Tareas | Avance fuera de 0–100, pesos negativos o que no suman 1, nodos finales sin tareas |
| Hitos | Fecha no válida |
| Plan | Actividades de un nodo que ya no existe, ID de actividad duplicado, ciclo en las precedencias, predecesora inexistente o de sí misma, duración o fecha de inicio no válidas, actividades que se salen de las fechas de su nodo, fecha límite sobrepasada, **tareas que empezaron antes de que acabara su predecesora** |
| Asignaciones y recursos | Sin recurso, recurso repetido o fuera del equipo, dedicación fuera de 1–100 o por debajo del mínimo, sobrecargas |

## Contrataciones y subcontratación

- **Contrataciones**: los perfiles que hay que contratar, cuando el reparto deja tareas sin cubrir. Para cada uno, las tareas que lo necesitan, el periodo y la carga. **Agrupar en el mínimo de personas** reasigna sin superar el 100 % diario. Incluye el texto del puesto para RR. HH. y el seguimiento de la búsqueda externa (Propuesta → Encargo → Candidatos → Entrevistas → Oferta → Incorporado). Las tareas completadas no generan contratación.
- **Subcontratación**: lo asignado a «Subcontratación». Cada paquete sigue Propuesto → Solicitud de oferta → Adjudicado → En curso → Entregado → **Facturado**, con los proveedores de la lista del proyecto (Ajustes › Proveedores y socios en la pantalla inicial). No se registran importes, y lo subcontratado no cuenta como sobrecarga. Desde que se adjudica, el paquete lleva su **número de pedido (PO)**, único en el proyecto: es la traza con **Costes**, que compromete el coste del subcontrato y liga sus facturas por ese número, y solo deja finalizarlo cuando aquí está en **Facturado**. Quitar la adjudicación no borra el PO.

## Informes y asistente

- **Vista dirección**: compara el estado actual con una foto guardada: avance, mejoras, retrasos, nodos que entran o salen de riesgo y tareas hechas en el periodo.
- **Vista equipo**: por persona, tareas hechas, pendientes y en nodos retrasados.
- **Asistente**: crear la PBS desde cero paso a paso (organización, árbol, tareas, hitos, revisión), o **Importar**, que abre el mismo asistente de importación del Gantt.

## Equipo y permisos dentro de Vértice

- El **equipo** de la PBS son las personas del registro de usuarios del proyecto. Las altas, bajas y nombres se gestionan en Usuarios y roles; un cambio de nombre se aplica a todas sus tareas. El perfil profesional de cada persona (el que usa Contrataciones) también se escribe en Usuarios y roles, en el bloque de Planificación de su ficha.
- Editan la PBS el **Técnico** y el **Responsable**. El responsable de un producto (dato del nodo) edita ese producto aunque no tenga rol. El **Revisor** y quien no tiene rol la ven en solo lectura.
- **Cambios en bloque** (importar, sustituir, restaurar o importar copias, vaciar, cargar el ejemplo, generar en modo sustituir, vaciar la planificación): toda la PBS, el **Administrador** de Planificación (y el superusuario); un nodo y su rama, su **responsable** (Owner del nodo o de un nodo superior). El Técnico edita con normalidad, pero no hace cambios en bloque.
- **Configuración** es una sola pantalla: arriba, el estado de la PBS del proyecto (revisión publicada, si está en la carpeta, productos, nodos, tareas, actividades, hitos y última importación) con **Importar…** y **Exportar ▾**. Debajo, **Productos del proyecto** (cada uno con su responsable, familia, nodos y casilla **Activo**; **+ Añadir producto**), las **Familias de producto** y el equipo. Plegados: **Historial** (copias automáticas para restaurar y registro de importaciones), **Avanzado** (el CSV de la PBS tal como está) y **Acciones en bloque** (cargar el ejemplo, vaciar).
- Cada cambio se publica solo a los pocos segundos. Si dos personas cambian elementos distintos, se combinan; si cambian el mismo, se mantiene la versión que se publicó antes y la otra queda en **Conflictos** (se ven al pulsar el estado de la carpeta).
- **Versiones**: los tipos de relación, los tramos y las dependencias entre nodos llegan con la 2.0.18. Una versión anterior lo ve todo como fin-inicio y continuo, y al guardar puede perderlo: **actualiza todos los equipos a la vez**.

## Roles en Planificación

| Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- |
| Calendario, parámetros y roles de Planificación; cambios en bloque en toda la PBS | Aprueba la planificación; edita toda la PBS | Edita la PBS: productos, tareas, hitos, recursos, contrataciones y subcontratación | Revisa la planificación; no edita |

## Deshacer y rehacer

Los cambios de la PBS del proyecto (filas del CSV, actividades de cada nodo, líneas base y demás datos compartidos) se pueden deshacer (↶) y rehacer (↷), hasta 3 pasos; lo deshecho se publica como cualquier otro cambio. Lo que es solo de este equipo (planes guardados, línea base que se compara) no entra. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. **El cambio de código de un nodo no se deshace con ↶.**

## Casos concretos

| Si… | Entonces… |
| --- | --- |
| La predecesora de una tarea se retrasa | La tarea se retrasa con ella, en el Gantt y en la PBS (y su nodo y los superiores) |
| La predecesora acaba antes | La tarea se adelanta (fechas automáticas) |
| Muevo a mano una tarea enlazada | El hueco pasa a desfase y sigue atada a su predecesora |
| La muevo a un sábado o festivo | Empieza el siguiente día hábil |
| La tarea tiene avance y su predecesora se retrasa | La tarea no se mueve (inicio real); si se solapa, sale el aviso ámbar «⚠ N d» |
| Pongo el avance a 0 | Vuelve a seguir a su predecesora |
| Termino una tarea (100 %) | Se ve verde y sale de la ruta crítica |
| Una tarea no tiene fecha ni predecesoras | Empieza con su nodo (o el primer superior con fecha) |
| Una tarea sin fecha es predecesora de otra | Toma en la PBS la fecha calculada; las fechas no se mueven al volver a guardar |
| Escribo un año imposible (0207) | No se tiene en cuenta, no sube a los nodos y la validación lo marca |
| Pongo un desfase enorme | Se limita a 5000 días hábiles; el cálculo y el Gantt no se rompen |
| Enlazo una dependencia que cierra un círculo | No se crea y se avisa |
| Una tarea depende de un hito sin fecha | No se va a hoy: el hito no la empuja |
| Borro la tarea a la que está anclado un hito | El hito conserva su fecha |
| Un hito con fecha propia tiene dos predecesoras y borro una | Conserva su fecha (no se ancla solo) |
| Suelto un hito sobre una actividad que depende de él | No se ancla (sería circular) y se avisa |
| Cambio en la PBS la fecha de un hito anclado | Se desancla y queda con esa fecha |
| Convierto una tarea en hito | Mismo ID y nombre; sus dependencias siguen; con una predecesora queda anclado |
| Cambio las fechas de un nodo sin tareas | Su actividad se mueve con ellas |
| Muevo una actividad a un nodo sin tareas | El nodo toma las fechas de la actividad |
| Borro la actividad propia de un nodo sin tareas | No vuelve sola; vuelve con una carga manual de la PBS |
| Reimporto el CSV o el XML que acabo de exportar | El plan queda igual: no se duplica nada, no aparecen fechas nuevas ni se pierden dependencias |
| Importo dos veces el mismo fichero | Las mismas fechas las dos veces (sin desfases acumulados) |
| Cambio el código de un nodo | Trazas, enlaces y costes lo siguen; tareas e hitos conservan su ID |

## Fiabilidad: prueba de estrés

Además de las pruebas de cada función, Planificación tiene una **prueba de estrés** automática: genera PBS grandes y hace miles de operaciones al azar (dependencias de los cuatro tipos, desfases, quitar predecesoras, cambiar fechas en la PBS, arrastrar y estirar barras, avance, crear y borrar tareas, hitos, anclar y mover hitos, convertir en hito, mover actividades entre nodos, tramos, sangrías, cambios de código, recargar la PBS y reimportar el CSV de planificación y el XML de Project exportados). Tras cada operación comprueba que:

- nada da error y todas las fechas son válidas;
- no hay IDs repetidos ni predecesoras que no existen, ni ciclos;
- las tareas con avance no se mueven;
- la PBS y el Gantt dan las mismas fechas (tareas, hitos y nodos sin tareas);
- volver a guardar no cambia nada;
- recargar la PBS o reimportar lo exportado deja el plan igual.

Con una PBS de 862 elementos, cada operación tarda como mucho unas décimas de segundo; el cálculo del plan, unos 2 ms.

## Relación con los demás módulos

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **Requisitos** | Cada nodo de la PBS puede enlazarse con los requisitos que implementa. | Traza desde la ficha del nodo o del requisito |
| **V&V** | Un nodo puede enlazarse con las actividades que se hacen sobre él; su estado se ve en el panel de trazas. | Traza |
| **Calificación** | Los elementos del árbol de producto de Calificación se crean desde la PBS (**Añadir desde la PBS…**) y quedan enlazados con su nodo. | Calificación lee el resumen público de la PBS |
| **Roadmap** | Los nodos y productos se pueden enlazar con familias, nodos tecnológicos y decisiones del roadmap. En Roadmap › Datos, **Añadir desde…** crea nodos tecnológicos desde la PBS (con su TRL y fecha de fin) e hitos desde las revisiones de Planificación, enlazados por traza. Los hitos de los nodos raíz salen en su línea de tiempo. | Traza y resumen público |
| **Costes** | Costes toma la EDT (nodos y actividades, con la numeración de Project), las fechas, los tramos, el calendario laboral, las líneas base, la ruta crítica y la holgura del resumen de Planificación; los subcontratos adjudicados llevan su número de pedido (PO) y Costes compromete su importe. Sus paquetes cuelgan de los nodos. | Resumen público y número de pedido |
| **Cuadro de mando** | Los indicadores y alertas de Planificación, cada alerta con enlace a su nodo. | Resumen público |
| **Microsoft Project** | La planificación se exporta en XML (y en PDF y CSV) y se importa de Project con **Importar…**, que la revisa antes de aplicarla. | **Exportar ▾** e **Importar…** |

Planificación publica un resumen (avance de la PBS, estado de los nodos en español, actividades con su número EDT, hitos, tramos, calendario, líneas base, ruta crítica, holguras, subcontratos sin importes y cambios de código) que usan los demás módulos.

En **Conexiones** (pantalla inicial) cada nodo cuelga de su nodo padre, y sus hitos (`plan:hito/<id>`) y los paquetes de Costes de sus actividades cuelgan del nodo: el impacto de cambiar un nodo incluye sus hijos, sus hitos y esos paquetes. Ver la sección *Conexiones* del manual de usuario.

**Flujo típico**: cargar o crear la PBS → planificar actividades, hitos y recursos en el Gantt (o importarlos de Project) → enlazar los nodos con sus requisitos y actividades de V&V → Calificación toma de aquí su árbol de producto → Costes presupuesta sobre sus actividades.

## Historial de mejoras

| Versión | Mejora |
| --- | --- |
| 2.0.56 | Gantt más limpio: selector **Dependencias** (Selección por defecto, Ruta crítica, Todas, Ninguna), contador «← N» con mini lista en lugar del texto de predecesoras y **columna Pred.** opcional con números EDT |
| 2.0.55 | Ficha de la actividad más clara: predecesoras activas arriba y el resto plegado con buscador; recursos plegados con su resumen |
| 2.0.54 | **Prueba de estrés** y lo que encontró: el Gantt ya no se rompe con una predecesora inicio-fin o fin-fin sobre una actividad muy larga; sin IDs repetidos al convertir en hito ni al cargar la PBS tras mover una actividad propia; un hito con fecha propia conserva su fecha al perder una predecesora y solo se ancla con «Ancla»; soltar un hito sobre una actividad que depende de él no crea un ciclo; un hito enlazado con flecha pasa a la PBS en el acto; recargar la PBS no añade desfase a tareas con avance; reimportar lo exportado (CSV o Project) deja el plan igual (sin fechas nuevas en tareas e hitos sin fecha, con sus dependencias); tareas sin fecha y tramos se asientan en un guardado; una actividad movida a un nodo sin tareas le da sus fechas |
| 2.0.53 | **Inicio real fijado**: una tarea con avance conserva su inicio y no gana desfase; terminada en verde y fuera de la ruta crítica; raya de inicio fijado; conflicto en ámbar con «⚠ N d» en el Gantt, la ficha y la validación |
| 2.0.52 | Revisión de casos límite: fechas que se retrasaban solas con tareas sin fecha; desfases enormes y años mal escritos ya no rompen el cálculo; hitos sin fecha no mandan a hoy; nodos sin tareas y su actividad a la par; mover a sábado; avisos de predecesoras inexistentes y ciclos al importar |
| 2.0.51 | **Importar sin duplicar** (mismo ID sustituye; de Project, por nombre en su nodo) y **revisión gráfica** (estructura, se sustituye, se duplica, nuevo, árbol con colores) |
| 2.0.50 | Tareas sin fecha empiezan con su nodo; **importar no mueve las fechas** (el mismo fichero da siempre las mismas) |
| 2.0.49 | **Fechas automáticas como MS Project**; **predecesoras a la vista** en el Gantt y la ficha |
| 2.0.48 | Las fechas por predecesoras pasan a las tareas, nodos e hitos de la PBS |
| 2.0.47 | Enlaces `?ir=plan:` con el código viejo abren el nodo con su código nuevo |
| 2.0.46 | **Cambiar el código de un nodo**, con trazas y costes que lo siguen |
| 2.0.45 | El código de un nodo nuevo se propone y se puede cambiar |
| 2.0.44 | Las actividades nuevas del Gantt son tareas de su nodo; «Pasar N sueltas a tareas» |
| 2.0.43 | **Convertir una tarea en hito** |
| 2.0.42 | Ancho de la columna de nombres ajustable |
| 2.0.37 | Estados de los nodos en español en el resumen |
| 2.0.35 | Planificación solo dentro de Vértice; mejor contraste |
| 2.0.32 | Configuración en una sola pantalla; perfil profesional en Usuarios y roles |
| 2.0.31 | **Estructura desde el Gantt** (⇤ ⇥, ordenar nodos); **un solo asistente de importación**; «Exportar ▾»; cambios en bloque según responsable; correcciones de la línea de hoy y el sombreado |
| 2.0.30 | Alargar y acortar tramos desde sus bordes |
| 2.0.23 | Número de pedido (PO) y estado Facturado en subcontratación; ruta crítica y holgura en el resumen para Costes |
| 2.0.21–2.0.22 | Resumen con actividades, tramos, calendario y líneas base para Costes |
| 2.0.20 | Líneas de dependencia por el extremo correcto, con flecha y resaltado |
| 2.0.19 | **Hitos del nodo** (PBS y plan son lo mismo), sin fila propia; tramos con dependencias y arrastre |
| 2.0.18 | **Cuatro tipos de relación** (FI, II, FF, IF), dependencias arrastrando y entre cualquier nodo, **tramos**, **línea base**, fecha límite, hitos anclados al inicio o al fin |
| 2.0.1 | Productos activables; exportar a PDF y a Project; importar de Project con vista previa |
| 2.0 | Planificación entra en Vértice: PBS con tareas e hitos, avance técnico, Gantt, recursos, contrataciones y subcontratación |
