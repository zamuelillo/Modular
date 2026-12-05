# Planificación: tipos de dependencia, tramos y línea base (2.0.18)

## Intención

Planificar como se trabaja en un programa de aeronaves: una tarea pasa por **diseño, pruebas de fabricación y retrofits**,
con huecos entre medias, y las tareas se encadenan de las cuatro maneras habituales. Hoy Planificación solo tiene
fin-inicio, una tarea es una barra continua, solo se enlaza con el mismo nodo o el superior y no hay forma de comparar lo
planificado con lo aprobado. La parte económica (valor ganado, costes) queda fuera: irá en un módulo de producto-proyecto.

## Objetivos

1. **Cuatro tipos de relación**: fin-inicio (FI), inicio-inicio (II), fin-fin (FF) e inicio-fin (IF), con desfase en
   días hábiles (positivo o negativo). Entran en el cálculo de fechas, camino crítico y holguras.
2. **Líneas de dependencia según el tipo**: salen del extremo de la predecesora (fin para FI/FF, inicio para II/IF) y
   llegan al extremo de la sucesora (inicio para FI/II, fin para FF/IF); rojas si las dos están en el camino crítico.
3. **Crear dependencias arrastrando**: asas en los extremos de la barra (solo con permiso de edición); el tipo sale de los
   extremos de origen y destino (fin→inicio = FI, inicio→inicio = II, fin→fin = FF, inicio→fin = IF).
4. **Dependencias entre cualquier actividad de la PBS** (se quita la limitación al mismo nodo o al superior, también al
   mover actividades y al importar de MS Project). Se siguen rechazando las circulares.
5. **Tramos con nombre (opción C)**: una tarea puede dividirse en tramos (p. ej. «Diseño», «Pruebas fab.», «Retrofit 1»).
   Una fila, una barra con huecos. Las dependencias van a la tarea entera por defecto; una dependencia puede salir de un
   tramo concreto de la predecesora y/o llegar a un tramo concreto de la sucesora.
6. **Línea base**: guardar la planificación (con nombre, fecha y autor), elegir cuál se compara, borrarla. Con una línea
   base activa, **la fila mantiene su altura**: la mitad superior es la barra actual y la inferior la de la línea base
   (línea base + actual = la altura de la barra sin línea base). Columna «Desvío» con el retraso del fin en días hábiles.
7. **Fecha límite por actividad**: aviso (marca en el Gantt y en la validación) si el fin calculado la sobrepasa.

## No objetivos

- Economía (valor ganado, costes por tramo).
- Tramos en el CSV de la PBS y en MS Project: los tramos viven en las actividades (JSON de la PBS). Al exportar a MS
  Project la tarea sale con su intervalo completo y los tramos en las notas; al importar no se leen divisiones.
- Nivelación automática de recursos.
- Varias líneas base a la vez en el Gantt (se compara una, la activa).

## Antiobjetivos

- Que la fila del Gantt crezca o que la vista sea más difícil de leer con línea base.
- Perder datos al guardar con esta versión sobre una PBS de una versión anterior (o al revés, más allá de lo descrito en
  Compatibilidad).
- Que una dependencia nueva cambie fechas de planes existentes: lo existente es fin-inicio y sigue igual.

## Enfoques considerados (tramos)

- **A. Tramos dentro de la tarea, sin enlaces propios** (como MS Project): lo más sencillo; no permite «el retrofit
  empieza cuando llegue la pieza».
- **B. Cada tramo es una subtarea**: enlaces y recursos propios; llena la PBS de filas y reparte avance, peso y
  responsable.
- **C. Tramos dentro de la tarea, con nombre y enlazables** — **elegido por el usuario**: se ve como A y permite enlazar
  un tramo cuando hace falta.

## Modelo de datos (actividades en `nodePlans`, JSON de la PBS)

- Dependencia: `pred: [{ id, lag, tipo?, de?, a? }]` — `tipo` ∈ `'FI'|'II'|'FF'|'IF'` (ausente = `'FI'`, lo de hoy);
  `de` = id del tramo de la predecesora; `a` = id del tramo de la sucesora. Sin `de`/`a`, la tarea entera.
- Tramos: `tramos: [{ id, nombre, dur, hueco }]` (al menos 2 para que cuente como dividida). `dur` en días hábiles (≥1);
  `hueco` = días hábiles mínimos antes del tramo (el primero, 0). `dur` de la actividad = Σ(hueco + dur) (intervalo
  mínimo), para que una versión anterior la vea como una barra que cubre todos los tramos.
- Fecha límite: `limite: 'AAAA-MM-DD'`.
- Líneas base (compartidas en la PBS): `lineasBase: [{ id, nombre, fecha, por, items: { <id>: { s, e, tramos?: [[s, e]] } } }]`
  Se guardan con las fechas calculadas en el momento de guardar. La línea base que se compara (`lineaBaseActiva`) es
  propia de cada equipo (no se publica: va en `VX_LOCAL`). Una actividad sin entrada en la línea base sale como «nueva»
  en la columna Desvío y sin barra inferior.

## Cálculo (motor de planificación)

Restricciones sobre el inicio (S) y el fin (F) de la sucesora (o de su tramo `a`) respecto a la predecesora (o su tramo
`de`), en días hábiles: FI `S ≥ F' + lag` · II `S ≥ S' + lag` · FF `F ≥ F' + lag` · IF `F ≥ S' + lag`. Una restricción
sobre el fin se traduce a inicio restando la duración (del tramo o de la tarea). Con tramos, cada tramo empieza en
`max(fin del anterior + hueco, restricciones que llegan a él)`; una dependencia a la tarea entera actúa sobre el primer
tramo (inicio) o el último (fin). La pasada hacia atrás (holgura, crítico) usa las mismas restricciones invertidas con las
duraciones calculadas en la pasada hacia delante. La carga de recursos cuenta solo los días de tramo, no los huecos. Se
mantiene la convención actual de hitos (duración 0).

## Interfaz

- **Ficha de actividad**: lista de predecesoras de toda la PBS agrupadas por nodo, con buscador; por cada una, tipo,
  desfase y, si procede, «tramo de la predecesora» y «aplica al tramo». Sección **Tramos**: «Dividir en tramos», filas
  (nombre, duración, hueco mínimo), añadir/quitar; quitar hasta uno deshace la división. Campo **Fecha límite**.
- **Gantt**: barra con huecos (cada tramo con su nombre en el tooltip, y en la barra si cabe); líneas por tipo; asas para
  arrastrar dependencias; marca de fecha límite (rombo rojo si se sobrepasa); con línea base activa, mitad superior actual
  y mitad inferior línea base (gris), columna «Desvío».
- **Líneas base**: menú «Línea base» en la vista Gantt: Guardar…, lista para elegir la activa (o ninguna) y borrar.
  Quien puede publicar la PBS puede guardar y borrar; todos pueden elegir cuál ver (la elección es local al equipo).

## Compatibilidad

- Lo existente no cambia: dependencias sin `tipo` son fin-inicio; actividades sin `tramos` son continuas.
- CSV, columna Predecessors: `ID` o `ID:desfase` para FI (como hoy); para los otros tipos `ID:desfase:TIPO`
  (`TIPO` = FI, II, FF, IF; también se aceptan FS, SS, FF, SF al leer). Los enlaces a tramos no van al CSV.
- MS Project: se exporta `<Type>` (0 FF, 1 FS, 2 SF, 3 SS) y se importan los cuatro tipos sin convertir.
- Versiones anteriores: verán todo como fin-inicio y continuo; algunas operaciones suyas (mover una actividad, cargar un
  CSV) pueden borrar tipos, tramos o enlaces entre nodos. **Hay que actualizar todos los equipos a la vez** (se dice en
  CAMBIOS y en el manual).

## Para quien lo construya

Decisiones de detalle (estilos, textos exactos, posición de las asas, buscador) a su criterio, siguiendo el estilo de la
PBS. Lo que sí está decidido: opción C, la regla de media altura de la línea base, los nombres de los tipos (FI, II, FF,
IF), el formato del CSV y que la economía queda fuera.
