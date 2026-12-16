# Tareas del Gantt en su nodo y cambiar el código de un nodo — diseño

## Por qué

- Una actividad creada desde el Gantt («＋» de la fila de un nodo o «+ ACTIVIDAD») queda solo en la planificación, con un ID tipo `A12`: no sale en las tareas del nodo en la PBS. El usuario quiere que toda tarea del Gantt sea tarea de su nodo.
- El código de un nodo (`PROD-ATALAYA`) se genera solo al crearlo y no se puede cambiar. El usuario necesita poner el suyo, **también en nodos que ya existen**.

## Parte 1 · Las tareas del Gantt son tareas de su nodo

- **Nuevas:** al guardar una actividad nueva (no hito) desde el Gantt, se crea la tarea en la PBS del nodo elegido, con un ID `NODO-T<n>` libre (`ensureTaskIds`). Lleva el nombre, el inicio, el fin (inicio + duración en días hábiles), el responsable (el primer recurso que sea una persona del equipo) y el peso. La actividad es esa tarea (`tk: true`, mismo ID) y conserva lo puesto en la ficha: predecesoras, recursos y dedicación, tramos y fecha límite.
- **Las que ya hay:** en Configuración, una acción **«Pasar actividades sueltas a tareas de su nodo»** (modo edición, quien puede cambiar la PBS de esos nodos). Antes de aplicarse dice cuántas son y de qué nodos. Cada actividad suelta (ni tarea ni hito) pasa a tarea de su nodo **conservando su ID**, para que no se rompan las dependencias, las líneas base, los costes ni las trazas. Incluye la actividad automática `NODO-A` de los nodos sin tareas. Se deshace con ↶.
  - Mi decisión: una acción explícita, no una migración automática al abrir. Abrir no debe cambiar datos compartidos ni intentar publicar sin permiso.
- **Sin cambios:** importar un CSV de planificación o un XML de Project sigue creando actividades sueltas. Tras importar se puede usar la acción de arriba. Mi decisión: los reimportes emparejan por ID y se sustituyen las sueltas, así que cambiarlo ahora rompería reimportar.

## Parte 2 · Cambiar el código de un nodo

### Dónde y quién

- **Al crear el nodo:** el código sale propuesto en un campo editable.
- **En un nodo que ya existe:** en la ficha del nodo (modo edición), «Cambiar código…» abre una ventana con el código nuevo y lo que se va a cambiar: hijos, actividades y trazas de otros módulos (cuántas y de qué módulos).
- **Quién:** quien puede cambiar la estructura de ese producto (`estructuraPermitida`). En Vértice, además, quien puede publicar la PBS.
- **Validación:**
  - mayúsculas, números y guiones, de 2 a 40 caracteres;
  - no puede coincidir con otro nodo ni con un ID de tarea o de actividad;
  - en Vértice, hay que estar al día: sin cambios propios pendientes de publicar.

### Qué cambia (en un solo guardado de la PBS)

- **El nodo y lo que depende directamente de él:**
  - la clave del nodo y su `id`;
  - el `parentId` de sus hijos;
  - `nodeId` en sus actividades y la clave en `nodePlans`;
  - las claves de `seeded` y de `subc` (subcontrato del nodo);
  - la selección y lo plegado en pantalla.
- **Lo que no cambia:** los **IDs de tareas, actividades e hitos se conservan** (`PROD-ATALAYA-T1` sigue igual). Así no se rompen los costes, las líneas base, las dependencias ni las trazas a hitos (`plan:hito/<id>`). El ID es un identificador, no tiene por qué llevar el código del nodo.
- La actividad automática de un nodo sin tareas se reconoce por ser la única actividad suelta del nodo, no por llamarse `NODO-A`. Así un cambio de código no hace aparecer otra.
- Se anota el cambio en la PBS: `renombres: [{ de, a, fecha, por }]`, y se publica en el resumen de Planificación.
- **Deshacer:** el cambio de código vacía el historial de ↶, porque las trazas de los otros módulos no se pueden deshacer con él. Para volver atrás se cambia el código otra vez. La ventana lo avisa.

### Los otros módulos

- **Trazas** (Requisitos, V&V, Calificación, Roadmap: `plan:<código>`):
  - cada traza activa que nombra `plan:VIEJO` se retira y se vuelve a crear con `plan:NUEVO`;
  - conserva sus campos y versiones, con el motivo «Código de nodo cambiado VIEJO → NUEVO»;
  - es una función nueva del motor, `renombrarRef(io, P, viejo, nuevo, autor)` en `app/motor/enlaces.js`.
  - Si se corta a medias, Planificación lo **termina al abrirse**: con el anotado en `renombres`, retoma las trazas que aún nombren el código viejo. Es idempotente.
- **Costes:** sus compromisos de subcontrato van por el código del nodo (paquete).
  - Costes lee `renombres` del resumen de Planificación y trata un compromiso con el código viejo como del nuevo, sin darlo por huérfano.
  - En su siguiente guardado lo reescribe con el código nuevo.
  - Las partidas y los reales van por ID de actividad, que no cambia.
- **Conexiones y Cuadro:** leen el resumen y las trazas, así que no necesitan cambios.

### Choques con otro equipo

- La fusión a tres bandas empareja filas del CSV y actividades por su ID. Si otro equipo tenía cambios sin publicar en ese nodo con el código viejo, chocan con el borrado de esa fila y se resuelven con la versión publicada: quedan en «Conflictos», como cualquier choque. No reaparece el nodo viejo. La ventana del cambio lo avisa.
- Los planes guardados por cada equipo (locales) y las copias del historial no se migran.

## Fuera de alcance

- Cambiar el código de una tarea o actividad.
- Que la importación cree tareas de la PBS.

## Enfoques considerados

- **Cambiar también los IDs de tareas y actividades del nodo:** descartado, porque rompe costes, líneas base y trazas a hitos sin aportar nada.
- **Alias permanente del código viejo en todos los módulos:** descartado. Cada módulo tendría que resolverlo para siempre. Renombrar las trazas una vez es más limpio, y solo Costes necesita leer `renombres`, porque su fichero no lo puede escribir Planificación.
