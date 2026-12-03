# Importar requisitos de DOORS por CSV (Requisitos, Vértice 2.0.x)

## Para qué

Los requisitos ya cerrados viven en **DOORS**, que sigue siendo quien los gestiona. Vértice los necesita para trabajar su
**validación** (planes de V&V, actividades, trazas). Hoy Requisitos solo exporta a CSV; la única carga masiva es la
Migración desde la carpeta compartida del formato antiguo.

En el mismo proyecto conviven dos clases de requisitos («formato mixto»):

- **De DOORS**: entran por CSV, bloqueados, con su ID de DOORS. Solo cambian al reimportar.
- **De Vértice**: creados aquí, con el flujo normal de edición y revisión. Se relacionan con los de DOORS.

## Objetivos

1. Importar un CSV exportado de DOORS con cualquier juego de cabeceras (aún no están fijadas).
2. Reimportar el mismo tipo de CSV las veces que haga falta: cada requisito se reconoce por **módulo de DOORS + ID** y
   se actualiza con una revisión nueva solo si su contenido cambió. Se importa de **varios módulos** de DOORS.
3. Ver antes de aplicar qué pasará con cada línea; aplicar todo o nada.
4. Crear los planes de V&V a partir del **método de verificación** que viene de DOORS.
5. Impedir que un requisito de DOORS se edite en Vértice, pero permitir trabajar su V&V y sus relaciones.

## No objetivos

- Exportar a DOORS ni sincronizar en los dos sentidos (los requisitos creados en Vértice no vuelven a DOORS).
- ReqIF (podría añadirse más adelante sobre la misma lógica de análisis y aplicación).
- Guardar las columnas de DOORS no asignadas a ningún campo.
- Texto con formato (negritas, tablas, imágenes OLE): se importa como texto plano.

## Anti-objetivos (sería un fracaso aunque funcione)

- Que una reimportación duplique requisitos o pierda la V&V ya trabajada sobre ellos.
- Que un requisito de DOORS pueda divergir de DOORS por una edición en Vértice.
- Que un CSV con errores deje el almacén a medias.

## Enfoques considerados

| Enfoque | Ventajas | Inconvenientes |
| --- | --- | --- |
| **1. Asistente con correspondencia de columnas** (elegido) | Funciona con las cabeceras que salgan de DOORS; la correspondencia se guarda y la reimportación no pide nada; vista previa por línea | Más interfaz que una plantilla fija |
| 2. Plantilla fija de Vértice | Poco código | Cualquier cambio en la vista de DOORS rompe la importación; el mantenimiento recae en el usuario |
| 3. ReqIF | Formato nativo de intercambio de DOORS, con jerarquía e IDs | El más caro; se pidió CSV |

Elegido el 1 por el usuario: las cabeceras no están cerradas y se va a reimportar con frecuencia.

## Diseño

### Dónde vive

Nueva entrada **«Importar de DOORS»** en ⚙ Ajustes de Requisitos (junto a Migración), vista `v-doors.js`; la lógica, sin
DOM, en `doors.js` (probable en Node como `modelo.js` y `migracion.js`). Solo la usa el **Administrador** de Requisitos
(como la Migración).

### Pasos del asistente

1. **Fichero.** Se elige el CSV. Lectura tolerante:
   - codificación: UTF-8 (con o sin BOM); si no es UTF-8 válido, Windows-1252 (habitual en exportaciones de DOORS);
   - separador detectado en la cabecera: `;`, `,` o tabulador;
   - comillas dobles con saltos de línea y `""` dentro del campo.
2. **Módulo de DOORS.** Se elige el módulo al que pertenece el fichero (lista de los ya importados o uno nuevo por
   nombre, p. ej. «SRS»), o se asigna una columna que lo traiga si el CSV mezcla módulos. Cada módulo guarda su propia
   correspondencia de columnas.
3. **Correspondencia de columnas.** Para cada campo de Vértice, un desplegable con las cabeceras del CSV (o «—»):

   | Campo de Vértice | Obligatorio | Notas |
   | --- | --- | --- |
   | ID de DOORS | sí | Clave de reconciliación (p. ej. «Object Identifier» o «Absolute Number») |
   | Texto | sí | Si encaja en EARS se lee como EARS; si no, texto libre (regla existente `modoInicial`) |
   | Título | no | Si falta, las primeras palabras del texto |
   | Sistema | sí, columna o valor fijo | Por código o nombre del sistema; o un sistema elegido para todo el fichero |
   | Nivel | sí, columna o valor fijo | L0/L1/L2; o un nivel elegido para todo el fichero |
   | Tipo | no | Por código o nombre de los tipos configurados; desconocido → vacío con aviso |
   | Padre (ID de DOORS) | no | Se resuelve dentro del mismo módulo, contra el proyecto o el propio fichero |
   | Método de verificación | no | Ver «Planes de V&V» más abajo |
   | Justificación, Notas | no | |

   La primera vez se propone la correspondencia por parecido de nombres. Se guarda en la configuración del proyecto
   por módulo (`d.config.doors.modulos[<módulo>]`: columnas, valores fijos y correspondencia de métodos) y se reutiliza
   en la siguiente importación de ese módulo.
4. **Vista previa** (no toca el almacén). Una línea por fila con su acción:
   - **Nuevo**: no hay requisito con ese ID de DOORS.
   - **Cambia**: existe y difiere algún campo de contenido; se listan los campos.
   - **Sin cambios**.
   - **Error**: falta el ID o el texto, ID repetido en el fichero, sistema o nivel desconocido, padre que no existe.
   - Aparte, **desaparecidos**: requisitos de DOORS **del mismo módulo** que no vienen en el fichero. Casilla «Marcar como
     Eliminado» (desmarcada por defecto), porque el CSV puede ser una vista parcial.

   Resumen con los totales y descarga del informe en CSV (como en Migración).
5. **Importar.** Deshabilitado si hay algún error. Se publica como una sola revisión del almacén con un evento
   `importacion-doors` en el registro (fichero, totales, cuenta). Todo o nada.

### Modelo

Cada requisito importado lleva `doors: { modulo, id, importado, por, fichero }`. La clave de reconciliación es
`modulo + id`; un mismo ID en dos módulos son dos requisitos distintos.

- **Nuevo**: `requisitoNuevo` con su sistema y nivel, ID de Vértice generado como siempre (`SIS-L0-001`), estado
  **Aprobado** (vienen cerrados), `rev: 1`.
- **Cambia**: se guarda la revisión anterior (como hoy al editar contenido), `rev + 1`, sigue **Aprobado**. Al cambiar la
  revisión, los avisos existentes de V&V («por revisar si cambia un requisito enlazado») marcan su validación.
- **Sin cambios**: no se toca.
- **Desaparecido** con la casilla marcada: estado Eliminado, con su evento.
- Un requisito de DOORS **no pasa por el flujo de revisión de Vértice** (no se propone, revisa ni aprueba aquí).

### Planes de V&V desde el método de verificación

- En el paso de correspondencia, si se asigna la columna del método, aparece una tabla con los **valores distintos**
  que trae (p. ej. «Test», «Analysis», «Inspection», «T/A») y, para cada uno, el método de Vértice (Ensayo, Análisis,
  Inspección, Demostración, Similaridad, o «ignorar»). Se propone por parecido y se guarda por módulo.
- Una celda con varios métodos (separados por `/`, `,`, `;` o espacio) crea un plan por método.
- Fase y MOC de los planes creados: valores por defecto elegidos en ese mismo paso para cada método (inicialmente la
  primera fase y el MOC por defecto de `planNuevo`); luego se editan en Vértice como cualquier plan.
- **Nuevo requisito**: se crean sus planes, en «No probado».
- **Reimportación**: se añaden los planes de métodos nuevos; **nunca se borran ni se cambian** los existentes (en ellos
  está el trabajo de validación). Si un método desaparece en DOORS, la vista previa lo avisa y el plan queda como está.
- Los planes no son contenido gestionado por DOORS: siguen editables en Vértice.

### Interfaz del requisito de DOORS

- Aviso en la ficha: «Gestionado por DOORS · módulo … · ID … · importado el … por …. Para cambiarlo, cámbialo en DOORS y vuelve
  a importar.»
- Contenido (texto, título, tipo, nivel, sistema, padre, justificación) en solo lectura; también bloqueado en el
  modelo, no solo en la interfaz (un `guardar` de contenido sobre un requisito con `doors` se rechaza).
- Sigue editable: planes de V&V, relaciones, notas.
- El módulo e ID de DOORS se ven junto al ID de Vértice en la lista y la ficha, entra en la búsqueda, y hay un filtro
  «Origen: DOORS / Vértice».

### Pruebas

- Lógica (Node): mismo ID en dos módulos, correspondencia de métodos y celdas con varios métodos, planes añadidos
  (nunca borrados) al reimportar, lectura de CSV (codificaciones, separadores, comillas multilínea), correspondencia propuesta,
  análisis de cada acción, aplicación con revisión nueva, reimportación idéntica sin cambios, desaparecidos, todo o
  nada ante un error, bloqueo de `guardar` sobre un requisito de DOORS.
- Navegador: recorrido del asistente con un CSV de ejemplo y la ficha bloqueada.

## Decisiones tomadas por el usuario

- DOORS manda sobre sus requisitos; en Vértice se trabaja la validación.
- Formato mixto: los requisitos añadidos en Vértice se trabajan aquí con normalidad.
- Importación con asistente de correspondencia de columnas (enfoque 1).
- Se importa de varios módulos de DOORS: la clave es módulo + ID.
- El método de verificación viene de DOORS y genera los planes de V&V.

## Decisiones mías (revisables)

- ID de Vértice generado como siempre y el de DOORS aparte (`doors.id`), visible y buscable, en lugar de usar el de DOORS
  como ID de Vértice: así los IDs siguen el patrón por sistema y nivel y no chocan con los nativos.
- Los importados entran como **Aprobado**.
- Desaparecidos: no se eliminan salvo que se marque la casilla.
- Solo el Administrador de Requisitos importa.
- Sistema o nivel desconocido es error (no se crean sistemas automáticamente).

## Queda para quien lo construya

- Heurística de propuesta de columnas y de métodos y textos exactos de la interfaz.
- Formato del informe CSV.
- Entradas en `CAMBIOS.md` y en el manual de Requisitos.
