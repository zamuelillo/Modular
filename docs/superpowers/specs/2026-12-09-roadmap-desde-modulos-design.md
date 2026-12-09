# Roadmap: crear elementos desde los otros módulos

## Para qué

Hoy el escenario de Roadmap se escribe a mano o se importa por CSV, aunque buena parte ya está en otros módulos:
- los nodos tecnológicos están en la PBS;
- los ensayos están en V&V;
- las capacidades salen de requisitos;
- los hitos son revisiones de Planificación o hitos de Calificación.

El usuario quiere crear esos elementos de Roadmap desde su origen, sin meter dos veces lo mismo.

## Decisiones del usuario

- **Copia y traza (A).** El elemento se crea en Roadmap con los datos del origen y queda enlazado por traza. Después se edita en Roadmap con libertad, porque Roadmap mira a futuro y un nodo puede evolucionar distinto a como está hoy en la PBS. Si el origen cambia, Roadmap avisa y el usuario decide si actualiza. Descartado: el espejo (campos siempre leídos del origen y bloqueados en Roadmap).
- **«Añadir desde…» en cada tabla de Datos (1).** El botón está junto a «Añadir fila» en las tablas Nodos, Ensayos, Capacidades e Hitos. Descartados:
  - un asistente único con las cuatro fuentes a la vez: más pantalla, y tras la primera carga se añade de uno en uno;
  - un botón «Llevar a Roadmap» en cada módulo: toca cuatro módulos y sus permisos.

## Objetivos

1. En la pestaña **Datos** de Roadmap, las tablas `nodos`, `ensayos`, `capacidades` e `incrementos` tienen un botón **«Añadir desde…»** junto a «Añadir fila».
2. El botón abre un panel con la lista de objetos del módulo de origen:
   - buscador de texto y una casilla por objeto;
   - los que ya están en Roadmap salen marcados «ya en Roadmap (id)» y sin casilla;
   - un botón **«Añadir n al borrador»**.
3. Las filas entran en el **borrador** de esa tabla con lo que trae el origen. Lo que el origen no tiene queda vacío y la validación de siempre lo señala. Nada se guarda hasta **Aplicar**.
4. Al **Aplicar** se crean las trazas `road:<id>` ↔ origen y se guarda la «foto» de los campos copiados de cada elemento. Así los datos reales (Iteraciones) llegan sin pasar por «Datos reales…».
5. Si después cambia en su origen un campo copiado, Datos avisa en esa tabla. Por elemento se puede elegir:
   - **«Actualizar»**: copia los valores nuevos al borrador;
   - **«Mantener»**: guarda la foto nueva sin tocar la fila.
   Si el objeto ya no existe en el origen, el aviso lo dice y no se borra nada.

## Fuera de alcance

- Crear desde otros módulos las familias, dependencias, infraestructuras, ventanas, decisiones, rutas y efectos: no tienen origen.
- Borrar en Roadmap lo que se borra en el origen.
- Cambiar los otros módulos. Lo que haga falta se lee de lo que ya publican; ver la excepción del TRL más abajo.

## Errores a evitar

Aunque funcione técnicamente, sería un fallo:
- que se cree algo en Roadmap sin pasar por el borrador y la validación;
- que un aviso de cambio en el origen modifique Roadmap sin que el usuario lo pida;
- que se dupliquen elementos ya creados.

## Mapeo por tabla

| Tabla Roadmap | Origen (lista) | ref de la traza | Campos copiados | Lo que queda vacío y se completa en el borrador |
| --- | --- | --- | --- | --- |
| `nodos` | Nodos de la PBS, sin tareas ni hitos | `plan:<id>` | `nombre`, `codigo` = id de la PBS, `trl` (de la PBS; 1 si no tiene), `fechaLista` = fecha de fin del nodo | `riesgo` (obligatorio), `dominio`, `descripcion` |
| `ensayos` | Actividades de V&V (resumen de V&V) | `vv:<id>` | `nombre` | `infra` (obligatorio, V&V no lo guarda), `duracionSemanas` (obligatorio), `tipo` (por defecto `desarrollo`), `nodo` |
| `capacidades` | Requisitos vigentes (no eliminados ni rechazados), con su nivel a la vista | `req:<id>` | `nombre` = título, `corto` = id del requisito | `familia`, `base`, `objetivo`, `umbral` (obligatorios) |
| `incrementos` (hitos) | Hitos de Planificación (resumen) y elementos de Calificación | `plan:<hito>` / `cal:<prog>/el/<nodo>` | `nombre`; `fecha` (solo los de Planificación); `tipo`: `calificacion-sistema` si el elemento es un sistema, `calificacion-componente` si es subsistema o equipo, `bloque` si es un hito de Planificación | `familia` (obligatorio), `fecha` (los de Calificación) y las listas |

**Campos vigilados para el aviso de cambio:** los de la columna «Campos copiados». Se compara el valor actual del origen con la foto guardada, no con la fila de Roadmap. Así, editar la fila en Roadmap no provoca avisos.

**Identificador del nuevo elemento:**
- Es el identificador legible del origen: id del nodo, de la actividad, del requisito o del hito, o el nombre del elemento de Calificación pasado a mayúsculas y sin espacios.
- Si ya existe en esa tabla, se le añade `-2`, `-3`…
- El usuario puede cambiarlo en el borrador antes de aplicar. La traza y la foto usan el id que quede al aplicar.

## Dónde se guarda

- **Las filas:** en el escenario, como cualquier otra.
- **Las fotos:** fuera del escenario, en `roadmap.json`, junto a `iteracion`, como `origenes: { "<tabla>/<id>": { ref, campos: {…}, fecha } }`. Así «Reiniciar simulación» y la validación no las tocan.
  - Se guardan con el mismo guardado sin pisar que usa la iteración.
  - Si al aplicar un elemento creado desde el origen cambió de id en el borrador, la clave usa el id final.
  - Si se borra la fila, su foto se descarta al aplicar.
- **Las trazas:** con los enlaces del motor (`crearTraza`), con el autor y el perfil de Roadmap y el motivo «Creado en Roadmap desde <módulo>». Si la traza ya existe, no se duplica.

## Cómo se arma (para quien lo construye)

- `sinermap.js` es un script clásico. Las listas de origen y las trazas las sirve `app.js` (módulo) por `window.ROADMAP`:
  - `origenes(tabla)` → `Promise<[{ ref, id, titulo, sub, campos, enRoadmap }]>`;
  - `fotos()`;
  - `aplicarOrigenes(nuevos, borrados)`.
  `sinermap.js` solo pinta el panel y mete filas en `ui.draft`.
- **Fuentes:** los `publico.js` de cada módulo (`leerResumen`, `nodos`, `hitos`, `leerOficial`) y los resúmenes de Calificación. Si falta el resumen de un módulo, el panel lo dice con el mismo texto que ya usa Iteraciones («sin resumen publicado: se publica al abrir ese módulo con permiso de edición»).
- **TRL:** la PBS lo guarda en su CSV (columna `TRL`), pero `nodos()` de `planificacion/js/publico.js` no lo devuelve. Se añade `trl` a lo que devuelve `nodos()`. Es un cambio de solo lectura en el API público y no toca Planificación.
- **«Ya en Roadmap»:** el objeto tiene una traza activa con algún `road:` de esa tabla, o una foto con su `ref`.
- **Permisos:** el botón y los avisos solo aparecen para quien puede editar Roadmap (`puedeEditar()`), igual que «Añadir fila».
- **Seguridad:** todo lo leído de otros módulos se escapa al pintarlo, como el resto de Roadmap.

## Pruebas

- **Unidad**, con una función pura en `iteraciones.js` o un fichero nuevo:
  - mapeo por tabla;
  - id sin choque;
  - detección de cambios contra la foto;
  - «ya en Roadmap».
- **Navegador:**
  - desde Datos > Nodos, «Añadir desde la PBS…» añade dos nodos al borrador; tras Aplicar existen las filas, las trazas y las fotos;
  - el panel marca «ya en Roadmap»;
  - al cambiar el nombre en el resumen de Planificación aparece el aviso; «Actualizar» lo lleva al borrador y «Mantener» lo quita sin cambiar la fila;
  - un ensayo creado sin infraestructura no se puede aplicar.
- Ayuda de Roadmap y manual: una línea en la ayuda de «Datos» y en `docs/manual-usuario.md`.
- `CAMBIOS.md`, en «Sin publicar».

## Lo que queda a criterio de quien lo construye

- Aspecto del panel: se reutiliza el estilo de `.rm-trz`.
- Dónde se pinta el aviso de cambio, siempre que esté en la tabla afectada de Datos.
- Orden de la lista: el natural de cada origen.
