# Motor de datos común (2.0.14 – 2.0.16)

Fecha: 5 de diciembre de 2026. Antes: 2.0.13.

## Por qué

Cada módulo guarda, lee, detecta cambios de otros y trata los conflictos a su manera. Cada fallo de sincronización
(2.0.9, 2.0.10, 2.0.13) se ha tenido que buscar y arreglar módulo a módulo. Objetivo: **una sola forma** de hacerlo, para
que un arreglo o una mejora del motor llegue a todos los módulos a la vez.

## Situación actual

Común ya hoy: el acceso a la carpeta (`io`: `IoTauri`, `IoSimulado`), el bloqueo con caducidad y la publicación
condicionada a la revisión (`io.bloquear`, `io.publicar`, `conBloqueo`).

| Módulo | En la carpeta | Copia local | Escritura | Cambios de otros | Conflictos | Resumen |
| --- | --- | --- | --- | --- | --- | --- |
| Requisitos | `requisitos/requisitos.json` | sí (cola de operaciones) | `SincronizadorDocumento` por operaciones | su `setInterval` + sondeo común (V&V) | pestaña Conflictos | `escribirResumen` propio |
| V&V | `vv/vertice/**` un sobre por elemento | IndexedDB propia (`vertice/kv`) | colección del motor + cola propia `SYNC.q/sent` (en 2.0.16 pasa al motor: `almacen/cola.js`) | sondeo de la colección + bucle del vínculo (en 2.0.16, un único sondeo común) | `vv/vertice/conflictos/` | escrito por el vínculo (hash) |
| Planificación | `pbs/pbs.json` | la del dashboard (`dbSave`) | **propia**: `io.bloquear/publicar` a mano + fusión a tres bandas propia (`vxMerge`) | bucle propio `vxSync` | lista propia `VX.conflictos` | `vxResumen` propio |
| Calificación | `calificacion/**` varios ficheros | no | `conBloqueo` + fecha de modificación por fichero | sin sondeo | error, sin fusión | escrito al cambiar |
| Roadmap | `roadmap/roadmap.json` | restos de SinerMap (`localStorage`) | `conBloqueo` + revisión | sondeo común | recarga si otro guardó | no publica |
| Motor | ficha, `usuarios/usuarios.json`, proveedores | no | `conBloqueo` + revisión | lectura al abrir | `revisionBase` (proveedores) | — |

## Objetivos

- Un **contrato** único de almacén para todos los módulos.
- Dos motores debajo: **documento** y **colección**.
- Servicios comunes: sondeo, resumen publicado, estado de sincronización, registro de conflictos.
- Quitar el código de sincronización duplicado de Planificación, Calificación, Roadmap y V&V.

## No objetivos

- Cambiar el formato de los ficheros, sus nombres, sus bloqueos o sus campos de revisión (decisión: **sin tocar
  ficheros**).
- Servidor o base de datos; tiempo real.
- Rediseñar la interfaz de los módulos, más allá del indicador de estado común.

## Antiobjetivos (sería un fracaso aunque funcione)

- Perder o pisar un cambio de otro usuario.
- Que dos equipos con versiones distintas (p. ej. 2.0.13 y 2.0.14) no puedan trabajar a la vez en la misma carpeta.
- Volver a romper lo arreglado en 2.0.9–2.0.13 (buzón separado, peticiones, trazas que mandan, datos reales).

## Enfoques considerados

- **A. Contrato común con dos motores debajo, por fases** (elegido): mismo uso para todos, sin tocar ficheros; cada
  fase se publica y prueba por separado.
- B. Solo servicios comunes: barato, pero deja la sincronización propia de la PBS y la de Calificación, que es donde
  más difieren. Queda incluido como fase 1 de A.
- C. Todo por operaciones (como Requisitos): obliga a rehacer los editores de la PBS y de Roadmap, que trabajan sobre el
  documento entero. Descartado por coste y riesgo.

## Diseño

### Contrato (`app/motor/almacen/almacen.js`)

```
abrirAlmacen({ io, P, modulo, ident, motor: 'documento' | 'coleccion', ...opciones }) → almacén
almacén.iniciar() · almacén.parar()
almacén.leer()                        documento: la vista actual · colección: acceso doc/collection
almacén.cambiar(cambio)               ver modos del motor documento; colección: escribir/borrar un elemento
almacén.estado                        { fase, revision, ultimaLectura, error, pendientes }
almacén.conflictos / resolver(id, elección)
almacén.on('cambio' | 'estado' | 'conflicto', cb)
almacén.publicarResumen(r)            escribe el resumen del módulo solo si cambia (con `generado`)
```

Fases de `estado.fase`, iguales en todos los módulos: `ok`, `pendiente`, `guardando`, `sin-conexion`, `solo-lectura`,
`conflicto`, `sin-datos`, `error`.

### Motor documento: tres modos

| Modo | Para | Cómo guarda | Versión de referencia |
| --- | --- | --- | --- |
| `operaciones` | Requisitos | lo actual de `SincronizadorDocumento` (cola, fusión por operación) | `revision` |
| `copia` | Planificación | copia local del módulo + publicación del documento entero con **fusión a tres bandas** (la de `vxMerge`, pasada al motor como `fusionar3(base, local, remota, reglas)`) | `revision` |
| `directo` | Roadmap, Calificación (cada fichero), ficha, usuarios, proveedores | `cambiar(fn, { base })`: bloqueo → leer → aplicar `fn` → publicar. Con `base` (la versión sobre la que se editó, p. ej. el escenario entero de Roadmap o un fichero de Calificación), si otro guardó entre medias **no se escribe**: conflicto, aviso y recarga (como Roadmap desde la 2.0.8). Sin `base` (cambios que son una suma, p. ej. añadir un proveedor), `fn` se aplica sobre la versión actual | `revision`, o la fecha de modificación si el fichero no tiene revisión (Calificación) |

Los tres modos usan los mismos `io.bloquear`/`io.publicar`, los mismos nombres de fichero y bloqueo y los mismos campos
de revisión que hoy: un equipo con la versión anterior sigue leyendo y escribiendo igual.

### Motor colección

`abrirColeccion` actual, con la cola de escritura dentro del motor (lo que hoy es `SYNC.q`/`SYNC.sent` de V&V) y el
mismo registro de conflictos (`vertice/conflictos/`).

### Servicios comunes

- **Sondeo** (`motor/sondeo.js`, ya existe): todos los almacenes detectan cambios de otros con él. Desaparecen el
  `setInterval` de `SincronizadorDocumento`, el bucle `vxSync` de la PBS y el bucle propio de V&V (su buzón sigue siendo
  una tarea aparte, como desde la 2.0.9).
- **Resumen** (`motor/almacen/resumen.js`): `publicarResumen(io, ruta, r)`, que escribe solo si cambia el contenido (sin
  contar `generado`). Lo usan Requisitos, V&V, Planificación y Calificación en vez de sus cuatro versiones.
- **Estado** (`motor/interfaz/estado.js`): indicador común (texto, color y detalle del error) para `estado.fase`.
- **Conflictos**: registro con la misma forma en todos (`{ id, modulo, que, mia, suya, por, fecha }`). Cada módulo
  conserva su manera de mostrarlos; el diagnóstico de sincronización los cuenta por módulo.

## Fases

| Versión | Contenido | Escrituras afectadas |
| --- | --- | --- |
| **2.0.14 · Lo común** | contrato (sobre los motores actuales), resumen único en todos, sondeo común en Requisitos y Planificación, indicador de estado común en Requisitos y Planificación, conflictos con la misma forma en el diagnóstico | ninguna |
| **2.0.15 · Documento** | motor documento con sus tres modos (indicador y sondeo comunes también en Roadmap y Calificación); Planificación (modo `copia`), Roadmap, Calificación, ficha, usuarios y proveedores (modo `directo`); Requisitos pasa a usarlo por el contrato (modo `operaciones`) | todas menos V&V |
| **2.0.16 · Colección** | cola de V&V dentro del motor colección; V&V deja su bucle propio y usa el indicador común | V&V |

## Pruebas

- **Contrato**: una misma batería contra los dos motores y los tres modos (leer, cambiar, cambio de otro, conflicto,
  sin conexión y vuelta, solo lectura).
- **Compatibilidad entre versiones**: la escritura nueva y la escritura de 2.0.13 (código actual conservado en las
  pruebas) sobre la misma carpeta, alternándose, sin perder cambios.
- **Ficheros intactos**: carpetas de ejemplo con el formato actual de cada módulo; tras leer y guardar con el motor
  nuevo, el formato, los nombres y los bloqueos siguen siendo los mismos.
- Las pruebas actuales de lógica, navegador y Planificación siguen pasando en cada fase.

## Decisiones tomadas al redactar (revísalas)

- Modo `directo` con `base` para quien edita el documento entero (Roadmap, Calificación): nunca reaplica a ciegas.
- Calificación sigue sin fusión: un conflicto se avisa como hoy; fusionar sus ficheros sería un cambio de comportamiento
  fuera de este alcance.
- Las copias locales siguen donde están (Requisitos: fichero o IndexedDB; Planificación: la del dashboard; V&V: su
  IndexedDB): moverlas obligaría a migrar datos locales sin ganar nada en la sincronización.
- Cada módulo conserva su forma de mostrar los conflictos; lo común es el registro y el indicador.

## Lo que queda a quien lo construya

- La forma interna del código de cada motor, siempre que respete el contrato y los ficheros.
- Las reglas de fusión por clave de la PBS: se trasladan tal cual desde `vxMerge` (CSV por fila, planes por actividad,
  objetos por clave).
- Si `SincronizadorDocumento` se envuelve o se reescribe como modo `operaciones`.
