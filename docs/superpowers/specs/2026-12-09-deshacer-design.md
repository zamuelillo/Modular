# Deshacer y rehacer en todos los módulos

**Fecha:** 9 de diciembre de 2026 · **Estado:** aprobado (opción 1)

## Por qué

Un error al editar (borrar una fila, mover una tarea, cambiar un valor) hoy solo se arregla rehaciéndolo a mano. Se quiere poder volver atrás **hasta tres pasos** y rehacerlos, con el mismo botón y comportamiento en los seis módulos.

## Qué

- En la cabecera común de cada módulo, junto a Tutorial y Buscar: **↶ Deshacer** y **↷ Rehacer** (`#vx-deshacer`, `#vx-rehacer`), con el paso que harían en el título («Deshacer: cambio en ENS-003»). Desactivados si no hay nada. Atajos **Ctrl+Z** y **Ctrl+Y** / **Ctrl+Mayús+Z** (⌘ en Mac), salvo dentro de un campo de texto, donde actúa el deshacer propio del campo.
- Un **paso** es un guardado del usuario: los elementos que cambió, cómo estaban y cómo quedaron. Se guardan los **3 últimos**; un paso nuevo vacía lo que hubiera para rehacer.
- **Deshacer** devuelve esos elementos a como estaban y lo guarda por el camino normal del módulo (sin pisar al resto del equipo). **Rehacer** hace lo contrario.
- **Regla de seguridad:** si alguno de esos elementos ha cambiado después (otra persona, o un acto de registro propio), **no se deshace nada** y se avisa: «No se puede deshacer: esos datos han cambiado después (…)». El paso se descarta.
- **No se deshacen los actos con valor de registro** (decisiones de aprobación de Requisitos, firmas de V&V, baselines, importaciones, publicaciones, restauraciones): no generan paso y vacían la pila, porque tienen su propio camino para revertirse.
- Los pasos viven mientras la página está abierta; al recargar se pierden. Cambiar de proyecto o de programa los vacía.
- Sin rol de edición (solo lectura) los botones no aparecen.

## Enfoques

1. **Pieza común del motor + adaptador por módulo, a nivel de elemento** — elegido. Cada módulo dice cuáles son sus elementos (requisito, actividad, fila de la PBS, fichero de programa, partida…), y el motor compara, guarda la pila, comprueba y pinta los botones.
2. Foto del documento entero — descartado: al restaurarla se pisa lo que otros guardaron entretanto.
3. Solo lo no guardado — descartado: casi todos los módulos guardan al momento.

## Diseño

### Motor: `app/motor/deshacer.js`

- `diferencias(antes: Map, despues: Map) → [{ clave, antes, despues }]` (valor `undefined` = no existía). Compara por JSON canónico.
- `crearDeshacer({ max = 3, aplicar, alCambiar })`. `aplicar(cambios, sentido)` lo da el módulo: lee el estado actual, comprueba y escribe; lanza `ErrorCambiado` si algo cambió. Expone `registrar({ etiqueta, cambios })`, `deshacer()`, `rehacer()`, `vaciar()`, `estado() → { deshacer: etiqueta|null, rehacer: etiqueta|null }`, y bloquea registrar mientras aplica.
- `comprobar(actual: Map, cambios, sentido) → claves cambiadas` (para deshacer, lo actual debe ser `despues`; para rehacer, `antes`).
- `ErrorCambiado` con mensaje común.
- Cabecera: `crearAcciones({ …, deshacer })` pinta los dos botones y los atajos, y se repinta con `alCambiar`. Los avisos usan el `toast` que pase el módulo.

### Adaptadores

| Módulo | Elementos | Dónde se registra | Cómo se deshace | Actos que vacían la pila |
| --- | --- | --- | --- | --- |
| Requisitos | `col/uid` de requisitos, planes de V&V, sistemas y relaciones (sin campos de sistema: `ver`, `rev`, `modificado`, `modificadoPor`) | `sync.guardar` llamado desde la interfaz | Nueva operación `guardar` con los datos de antes. Crear algo ya publicado no se deshace (se elimina con su flujo); si aún está pendiente, se descarta | decisiones, importaciones, migración, restauraciones |
| V&V | los documentos que ya sincroniza (`proyectos/<id>`, `…/<colección>/<id>`) | `syncProject`: sus cambios `{ p, old, neu }` | Reponer el elemento en `S` y `persist()` | cambios en `firmas` / `firmasAnuladas` |
| Planificación | filas del CSV por ID, actividades por nodo, líneas base, resto de claves compartidas | `vxChanged` (cada guardado local), comparando con la última foto | Reponer en el dashboard y recargarlo como al aplicar lo publicado | guardar o borrar línea base |
| Calificación | ficheros (`catalogo.json`, `config.json`, `reglas.json`, `programas/<id>.json`) | `persist(path, obj)` | Escribir el contenido anterior con el mismo control de versión | eliminar programa, baselines |
| Roadmap | tablas del escenario por id de fila, y parámetros | `Persist.save(rec)` | Reponer en el escenario y aplicar como el botón Aplicar | — |
| Costes | tarifas, partidas, reales, compromisos… por id; ajustes por clave | dentro de `guardar(cambio)` (antes y después de `cambio`) | `guardar` con un cambio que comprueba y repone | cifrado y cierres de mes |

## Decisiones del constructor

- El nombre de quien cambió el dato se da cuando el módulo lo sabe (Requisitos, Calificación); si no, el aviso es genérico.
- Planificación fuera de Vértice (página independiente) no tiene cabecera común: no lleva deshacer.
- Los pasos de Roadmap son los de los cambios ya aplicados al escenario; el borrador de Datos sigue teniendo su «Descartar borrador».

## Cambios al implementar

- Sin permiso de edición los botones salen **desactivados** (no ocultos), igual en todos los módulos.
- Requisitos: crear un elemento **no es un paso** (ni pendiente ni publicado); solo se registran cambios de elementos que ya existían. La comprobación de «cambiado después» no tiene en cuenta `estado` ni `pendienteRevision`, que el flujo recalcula. Publicar un documento también vacía la pila.
- Calificación: cambiar de programa **no** vacía la pila (cada paso lleva la ruta de su fichero); crear un fichero nuevo o cambiar baselines sí. Los guardados seguidos en 300 ms se agrupan en un paso.
- Planificación: las líneas base compartidas son elementos más (se deshacen) en vez de vaciar la pila; la foto inicial se toma al terminar de arrancar.
- Roadmap: la comprobación de «otra persona» la da también la revisión del almacén: si otro guarda, la página se recarga con su versión y los pasos se pierden.
- V&V: un paso por envío a la carpeta (los cambios de 250 ms se agrupan); el orden de las listas no cuenta como cambio y lo borrado se repone en su posición.
