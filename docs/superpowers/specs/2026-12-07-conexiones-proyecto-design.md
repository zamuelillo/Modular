# Conexiones del proyecto: impacto de un cambio y elementos sin conectar

Estado: implementado · 2026-12-07 · línea 2.0.x

## Intención

Ver, en un proyecto concreto, cómo están cosidos sus elementos entre módulos (requisitos, nodos de la PBS, actividades
de V&V, requisitos normativos y elementos de Calificación, elementos del Roadmap, paquetes de Costes) para responder a
dos preguntas:

1. **¿A qué afecta si cambio esto?** Desde un elemento, todo lo que queda tocado en cadena: por trazas y, dentro de
   cada módulo, por lo que cuelga de él (hijos y lo que cuelga de ellos).
2. **¿Qué ha quedado suelto?** Elementos a los que les falta la conexión que deberían tener (un requisito sin
   actividad de V&V, un nodo de la PBS sin requisitos…).

El diagrama de `docs/arquitectura-uso.html` relaciona módulos; esto relaciona los elementos de un proyecto.

## Objetivos

- Página nueva del motor, **Conexiones**, con dos pestañas: **Impacto** y **Sin conectar**.
- Impacto transitivo con el camino que explica por qué cada elemento queda afectado.
- Las relaciones internas de cada módulo (jerarquías) cuentan para el impacto.
- Reglas fijas de «conexión esperada» por tipo de elemento.
- Cada elemento enlaza a su ficha (`?ir=<referencia>`).

## No objetivos

- Editar trazas desde esta página (se siguen creando y retirando en el panel Trazas de cada ficha).
- Reglas configurables por el usuario: las reglas son una tabla fija en el motor.
- Dibujar el proyecto entero en un grafo.
- Guardar el grafo o un índice: se calcula cada vez.
- Avisos o mensajes automáticos cuando algo queda suelto.

## Anti-objetivos (sería un fracaso aunque funcione)

- Un grafo ilegible: un ovillo de cientos de nodos.
- Mostrar a quien no tiene acceso a Costes elementos o cifras de Costes.
- Un impacto que no explique por qué un elemento sale afectado.
- Ficheros nuevos compartidos que varios equipos escriban a la vez (choques con OneDrive).

## Situación actual (en qué se apoya)

- **Aristas entre módulos:** `app/motor/enlaces.js` · `leerEnlaces(io, P)` lee `enlaces/<uid>.json` y sus
  `<uid>.baja.json`. Todas las trazas, incluidos los vínculos «V&V verifica requisito», tienen `de` y `a` con prefijo.
  Solo cuentan las activas.
- **Nodos:** cada módulo responde al gancho `objetosTrazables(io, P)` (`MOD.llamar`) con
  `[{ ref, tipo, titulo, sub, etiqueta, version, estado }]`. Lo tienen Requisitos, V&V, Planificación, Calificación y
  Roadmap; Costes no.
- **Por revisar:** `trazaCambiada` (enlaces.js) y `porRevisar` (`interfaz/trazas.js`) ya detectan la traza cuyo otro
  extremo cambió de versión.
- **Jerarquías ya publicadas en los resúmenes, pero no en el gancho:**
  - Requisitos (`publico.js`): `padre` del requisito, su `sistema` y el `padre` del sistema.
  - Planificación (`publico.js` · `nodos()`): `padre` del nodo PBS; el resumen trae `actividades` con su nodo.
  - Calificación (`publico.js`): `padreRef` del elemento y `elementoRef` del requisito normativo.
  - Roadmap: capacidad → familia, ventana → infraestructura, ensayo → ventana / infraestructura, hito → familia.
  - Costes: sus paquetes son actividades de Planificación (`cos:<actividad>`), cuyo nodo PBS da Planificación.

## Enfoques considerados

- **A. El motor monta el grafo al abrir la página (elegido).** Cada módulo amplía su gancho con «de qué cuelga» cada
  elemento; el motor lo une con las trazas y calcula en memoria. Sin estado nuevo, siempre al día; coste: unos segundos
  al abrir en un proyecto grande, como el panel de trazas.
- **B. Cada módulo publica su parte del grafo en su resumen.** Duplica el gancho y obliga a republicar en cada cambio.
- **C. El motor guarda un índice del grafo.** Rápido, pero queda desfasado y es un fichero compartido escrito por
  varios, lo que el diseño actual (un fichero por enlace) evita.

Se eligió A con el usuario.

## Diseño

### 1. Gancho ampliado: `cuelgaDe`

Cada objeto de `objetosTrazables` puede llevar `cuelgaDe: [ref, …]`: las referencias (del mismo módulo o de otro) de
las que depende jerárquicamente. Campo opcional; quien no lo da sigue funcionando. Lo que publica cada módulo:

| Módulo | Elemento | `cuelgaDe` |
|---|---|---|
| Requisitos | `req:<id>` (requisito) | los dos: `req:<padre>` si tiene padre vigente y `req:<sistema>` |
| Requisitos | `req:<código>` (sistema, **nuevo en el gancho**, tipo `sistema`) | `req:<sistema padre>` |
| Planificación | `plan:<id>` (nodo PBS) | `plan:<padre>` |
| Calificación | elemento `cal:<prog>/el/<id>` | su `padreRef`, o el programa `cal:<prog>` si es raíz |
| Calificación | requisito normativo | su `elementoRef` |
| Roadmap | capacidad, hito | `road:<familia>` |
| Roadmap | ventana | `road:<infraestructura>` |
| Roadmap | ensayo | `road:<infraestructura>` (la ventana de un ensayo se calcula en Iteraciones, no se guarda) |
| Costes | `cos:<actividad>` (paquete, **gancho nuevo**) | `plan:<nodo de la actividad>` |
| V&V | actividad | — (sin jerarquía) |

Las referencias de un sistema de Requisitos usan el código del sistema; si choca con el id de un requisito, el
constructor elige un prefijo interno que no choque (p. ej. `req:sis/<código>`) y lo documenta en el manifiesto.

**Costes:** el gancho `objetosTrazables` de Costes lee el resumen público de Planificación (actividades con nodo y
nombre): sin importes, sin abrir el fichero de Costes (que puede ir cifrado). Solo se muestran los paquetes `cos:` en
Conexiones si el usuario actual tiene acceso a Costes (`acceso: 'rol'`, comprobado como lo hace el motor al listar
módulos); si no, los nodos `cos:` y sus aristas se quitan antes de calcular.

### 2. Modelo del grafo (motor, sin DOM): `app/motor/conexiones.js`

```
grafo(enlaces, objetos) → { nodos: Map<ref, objeto>, aristas: [{ de, a, clase: 'traza' | 'cuelga', uid?, versiones? }] }
impacto(grafo, ref, { profundidad = Infinity }) → [{ ref, saltos, camino: [{ ref, clase, sentido }] }]
sinConectar(grafo, reglas = REGLAS) → [{ ref, regla }]
```

- **Trazas:** aristas no dirigidas para el impacto (un cambio en cualquier extremo afecta al otro).
- **Cuelga:** dirigidas de padre a hijo; el impacto solo baja (cambiar un padre afecta a sus hijos y a lo que cuelga de
  ellos; cambiar un hijo no impacta al padre). Hacia arriba se muestra como contexto, no como impacto.
- **Regla de parada (decidida con el usuario):** al cruzar una traza no se pasa a un elemento del mismo tipo que el
  elemento desde el que se llegó a ese nodo por traza. Ejemplo: requisito X → (traza) ACT-12 → no se sigue a los otros
  requisitos que verifica ACT-12; sí a nodos PBS o requisitos normativos enlazados con ACT-12. Formalmente: si se llegó a
  N por una traza desde un elemento de tipo T (módulo + tipo), desde N no se recorren trazas hacia elementos de tipo T.
  Cada elemento se visita una sola vez, por su llegada más corta (decidido al implementar: con varias llegadas, un
  camino más largo volvía a abrir la actividad con otra clase y se colaban los requisitos hermanos).
  Lo que cuelga de cada elemento alcanzado (aristas «cuelga» hacia abajo) se recorre siempre y lo alcanzado por
  «cuelga» vuelve a poder cruzar trazas con normalidad. El selector de profundidad es un freno adicional.
- Recorrido en anchura desde el elemento elegido; cada elemento afectado aparece una vez, con su menor número de saltos
  y el camino más corto, que es el «por qué».
- Referencias de trazas que no existen en su módulo (objeto borrado) se muestran como «no existe en su módulo», igual que
  el panel Trazas, y no se recorren más allá.
- Se señalan las trazas por revisar (`trazaCambiada`) que aparecen en el resultado.

### 3. Reglas de «sin conectar» (tabla fija `REGLAS`)

| Regla | Elemento | Le falta |
|---|---|---|
| Sin verificar | requisito de Requisitos | traza o vínculo con una actividad de V&V |
| Fuera de la PBS | requisito de Requisitos | traza con un nodo de la PBS |
| Nodo sin requisitos | nodo PBS | traza con un requisito |
| Sin evidencia prevista | requisito normativo de Calificación | traza con una actividad de V&V |
| Elemento fuera de la PBS | elemento de Calificación | traza con un nodo de la PBS |
| Actividad que no verifica nada | actividad de V&V | traza con un requisito o un requisito normativo |
| Capacidad sin definir | capacidad del Roadmap | traza con un requisito |

- Una regla solo se evalúa si los dos módulos implicados tienen datos en el proyecto (sin V&V, no hay «sin verificar»).
- **Herencia (decidida con el usuario):**
  - Asignación a la PBS («Fuera de la PBS», «Elemento fuera de la PBS») se hereda **hacia abajo**: un requisito o un
    elemento de Calificación está conectado si lo está él o cualquiera de sus antecesores por «cuelga» del mismo módulo.
  - Verificación («Sin verificar», «Sin evidencia prevista») se mira en las hojas y sube: un elemento con hijos cuenta
    como conectado si lo está él o si lo están todos sus hijos vigentes.
  - «Nodo sin requisitos»: un nodo PBS con hijos cuenta como conectado si lo está él o todos sus hijos (llamada mía,
    mismo criterio que la verificación).
  - En Requisitos, la herencia sigue solo la arista al requisito padre, no la del sistema.
- Requisitos en estado Eliminado o Rechazado no entran. El gancho de Requisitos solo quita los Eliminado y **no se cambia** (el panel Trazas sigue igual): los Rechazado se quitan en Conexiones, por su `estado`. (Llamada mía.)

### 4. Página Conexiones: `app/conexiones.html` + `app/motor/v-conexiones.js`

Página del motor al estilo de `usuarios.html`, con enlace desde el inicio del proyecto (junto a Diagnóstico).

**Pestaña Impacto**

```
[ Buscar elemento… (buscador común) ]   Profundidad: [Todo ▾]
EPS-L1-001 · Requisito · rev 3
Afectados: 14 · por revisar: 2
┌ 1 salto ───────────────────────────────┐  ┌ Entorno (SVG) ─────────┐
│ Planificación  P-01 Cámara · traza     │  │      ○ ACT-12          │
│ Requisitos     EPS-L2-004 · cuelga     │  │   ○──● EPS-L1-001      │
│ V&V            ACT-12 · por revisar ⚠  │  │      ○ P-01 ──○ P-01.2 │
├ 2 saltos ──────────────────────────────┤  └────────────────────────┘
│ Calificación   ISO 9001 7.3 ← ACT-12   │
│ …                                      │
└────────────────────────────────────────┘
```

- Lista agrupada por saltos y, dentro, por módulo; cada fila muestra cómo llega («← ACT-12 por traza») y enlaza a su
  ficha. Filtro por módulo.
- Entorno dibujado en SVG propio (sin librerías, por la CSP): el elemento en el centro y anillos por salto, como mucho
  dos saltos o unos 40 nodos; si hay más, se agrupan («+12 en V&V»). Trazas en línea continua, «cuelga» en discontinua,
  por revisar en color de aviso.
- Se puede abrir con `conexiones.html?ref=<referencia>`; las fichas pueden enlazar «Ver impacto» (opcional, lo decide el
  constructor por módulo).

**Pestaña Sin conectar**

- Tabla: módulo, elemento, regla incumplida, enlace a la ficha. Recuento por regla arriba; filtro por módulo y por regla.
- Exportar a CSV (mismas columnas).

### 5. Acceso y rendimiento

- Cualquier usuario con acceso al proyecto ve Conexiones; Costes, solo con acceso a Costes.
- Lectura de solo lectura; nada se escribe.
- Datos con la misma caché breve que el panel de trazas (reutilizar `datos()` de `interfaz/trazas.js`, exportándola o
  moviéndola a un sitio común).
- Objetivo: el cálculo (grafo, impacto y reglas) en menos de 300 ms con 1.000 elementos y 3.000 trazas, en memoria (prueba con datos sintéticos). Para la lectura de la carpeta, `leerEnlaces` pasa a leer los ficheros en paralelo por lotes (p. ej. de 32), con su prueba; beneficia también al panel Trazas y a la sincronización de V&V. (Llamada mía.)

### 6. Documentación y pruebas

- `docs/manual-usuario.md` (sección 10, trazas): Conexiones, impacto y reglas. `docs/manuales/` de cada módulo: qué
  publica en `cuelgaDe`. Manifiestos (`modulo.json` · `trazas.objetos`): el tipo `sistema` de Requisitos y el `paquete`
  de Costes coinciden con lo publicado.
- `CAMBIOS.md`, «Sin publicar».
- Lógica: `tests/motor/conexiones.test.mjs` (grafo, impacto en los dos tipos de arista, solo baja por «cuelga», camino
  más corto, objeto borrado, reglas con herencia de hijos, reglas omitidas sin datos, Costes filtrado sin acceso) y
  pruebas del gancho de cada módulo con `cuelgaDe`.
- e2e: `tests/e2e/conexiones.test.mjs` sobre el proyecto de demostración: impacto de un requisito con hijos y trazas,
  la pestaña Sin conectar muestra al menos una fila por regla aplicable, enlace `?ir=` abre la ficha.
- `python3 herramientas/aplicar-csp.py` sobre la página nueva.

## Lo que queda al constructor

- Disposición exacta del SVG y agrupación de nodos sobrantes.
- Nombre del prefijo interno de los sistemas de Requisitos si hiciera falta.
- Si las fichas de cada módulo enlazan «Ver impacto».
- Textos de la interfaz, siguiendo el tono de las demás páginas del motor.
