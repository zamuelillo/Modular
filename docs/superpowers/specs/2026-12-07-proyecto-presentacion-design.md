# Proyecto de presentación y presentación en vídeo para Dirección

Estado: propuesta (pendiente de aprobación). Revisada por un lector independiente.

## Intención

Dirección tiene que ver que Vértice **cierra el ciclo completo de la gestión de un proyecto desde la ingeniería** y
que **permite su seguimiento económico**. La demo actual (UAV-X1) se queda a medias: tiene solo 18 trazas de requisito
a V&V. En «Sin conectar» aparecen 30 nodos PBS sin requisitos, 177 requisitos normativos sin evidencia y 19 capacidades
sin definir. Además, Costes no sale de la misma historia que la ingeniería.

Se entregan dos cosas:
1. un **proyecto de ejemplo completo**, distinto de la demo actual, en el que el ciclo se cierra de principio a fin;
2. una **presentación HTML con un vídeo por paso** del ciclo, grabada sobre la app real con ese proyecto.

## Objetivos

- Un proyecto coherente en el que cada módulo tenga datos y todos estén trazados entre sí. Sus «Sin conectar» deben
  quedar vacíos, o casi: cada elemento que quede suelto tiene que estar puesto a propósito y la presentación lo explica
  («esto es lo que Vértice te avisa»).
- Que se pueda cargar en el navegador (demo web) y en el escritorio, sin tocar a mano ningún fichero.
- Vídeos reproducibles: un script los regenera en cada versión.
- Una presentación que entienda Dirección: un mensaje por diapositiva, sin jerga del motor.

## Lo que no se hace

- No se sustituye ni se cambia la demo UAV-X1 ni sus datos. Las pruebas existentes no se tocan.
- No se crean funciones nuevas en los módulos. Si un paso del ciclo no se puede enseñar con lo que ya existe, se anota
  como hueco y se decide aparte.
- No se trae nada de la línea 2.5 (Configuración y Cuadro de mando).
- No se compilan instaladores.

## Fracasos aunque funcione

- Que el proyecto se confunda con UAV-X1: otro producto, otro código y otra carpeta.
- Que el ciclo «se cierre» con datos incoherentes que alguien de ingeniería detecte en la sala, por ejemplo un ensayo
  que verifica un requisito que no le corresponde, o un coste que no cuadra con su paquete.
- Que los vídeos enseñen errores, avisos no buscados o pantallas vacías. Los avisos puestos a propósito (trazas «por
  revisar» tras el cambio, el ensayo fallido, la desviación de coste) sí se enseñan, porque son el mensaje.

## Nombre (decisión mía, a confirmar)

**ATALAYA-200 · Dron de vigilancia forestal**:
- código `ATALAYA-200`;
- carpeta `demo/ATALAYA-200`;
- en Inicio, «Proyecto de presentación (ATALAYA-200)».

Es otro producto con otra misión, de modo que no se confunde con «UAV-X1 · Prototipo de inspección». Se mantiene el
dominio UAS porque el catálogo normativo de Calificación (STANAG 4703, SORA, DO-178C…) es de ese dominio.

Primero se llamó HALCÓN-200. Se cambió al ver que el escenario de ejemplo de Roadmap ya trae las familias «HALCÓN» y
«HALCÓN-X». ATALAYA no aparece en ningún dato de ejemplo de la app.

## Enfoques considerados

- **A. Sustituir la demo actual** reescribiendo los `sembrarDemo`. Habría una sola demo, pero obliga a rehacer las
  pruebas de navegador que dependen de sus datos, y aumenta el riesgo en la 2.0.x. Descartado.
- **B. Segundo proyecto generado por un script, que convive con la demo (elegido por el usuario).** No toca ni las
  pruebas ni la demo pequeña, y se puede enriquecer sin romper nada.
- **C. Crear el proyecto pulsando la interfaz con Playwright.** Demostraría el uso real, pero es lento, frágil y difícil
  de mantener coherente. Descartado como forma de generarlo; Playwright se usa solo para grabar.

## Diseño

### 1. Generador del proyecto, en dos fases

No todos los módulos tienen funciones de escritura que funcionen sin navegador:
- **Sí las tienen**: Roadmap (`guardar`), Costes (`guardar`), las trazas (`crearEnlace`), Requisitos (su sembrador), la
  ficha y el registro.
- **No las tienen**: V&V y Calificación, cuyos datos se guardan desde stores ligados a `window`. Planificación tampoco:
  su modelo real (`dash.csv`, planes de nodo, líneas base) vive en su `index.html`.

Además, cada módulo vuelve a publicar su resumen cuando lo abre un editor. Por eso:

- **Fase 1, en bruto (`herramientas/proyecto-presentacion.mjs`, Node).**
  - Construye el proyecto en un io en memoria:
    - con las funciones públicas donde existen;
    - escribiendo el documento nativo de cada módulo donde no existen: los proyectos de V&V, los documentos de
      Calificación, y el `dash.csv` y la PBS de Planificación.
  - Los formatos se copian de lo que esos módulos guardan hoy en la demo UAV-X1 y en sus pruebas.
- **Fase 2, asentado (`herramientas/proyecto-presentacion-asentar.mjs`, Playwright).**
  - Sirve la app en local, importa el paquete en bruto y abre cada módulo con Ana (superusuaria). Cada módulo calcula y
    publica así sus resúmenes, con sus ids, avances y líneas base.
  - Exporta el paquete desde el navegador con `exportarPaquete`. **Ese paquete asentado es el que se publica**: la
    verdad es el estado tras abrir los módulos, no lo escrito a mano.
  - Si en la fase 2 cambia algo de lo que dependen otros (por ejemplo, ids de actividad que usan las partidas de
    Costes), la fase 1 se ajusta para producir ya esos valores, y la fase 2 comprueba que una segunda pasada no cambia
    nada.
- **Usuarios**: los mismos de la demo (`DEMO_USUARIOS`), para que el selector de usuario de la web funcione igual.
- **Fechas** (decisión mía):
  - todas las fechas del proyecto son relativas a una **fecha de referencia** que recibe el generador (por defecto, hoy);
  - Costes usa el `hoy()` real, así que el proyecto se genera y los vídeos se graban el mismo día, y el «hoy» de los
    vídeos siempre cae en el mismo punto de la historia (CDR pasado, ensayos en curso);
  - el determinismo se exige con la misma fecha de referencia y un reloj falso (`M.ahora`, `Date.now`, `Math.random`
    fijados durante la generación).
- **Salida**: `app/demo/ATALAYA-200.vertice` (carpeta nueva). La copian la demo web (`empaquetar-demo.py`) y el
  instalador, porque ambos empaquetan `app/`.

### 2. Carga en la app

- **Web**: en Inicio, solo en la demo de navegador, un botón «Proyecto de presentación (ATALAYA-200)». Importa
  `demo/ATALAYA-200.vertice` con `importarPaquete` en la carpeta `demo/ATALAYA-200` si no existe y la activa (igual que
  un reciente). Si ya existe, solo la activa. Para volver a UAV-X1, se usa el selector de recientes que ya existe.
- **Escritorio** (decisión mía): se importa con la importación de paquetes que ya existe. El fichero se puede descargar
  desde la demo web (un enlace junto al botón) y también va en `app/demo/` dentro del instalador.

### 3. La historia del proyecto (contenido)

Se elige un subsistema estrella, la **autonomía de vuelo**: batería y propulsión. Es el hilo que recorre todos los
módulos. El resto del proyecto tiene datos suficientes para que nada parezca vacío.

| Paso | Módulo | Qué tiene que existir |
|---|---|---|
| 1 | Roadmap | Familia «Vigilancia forestal», capacidad «Autonomía ≥ 90 min» y decisión que lanza el proyecto. La capacidad está trazada a los requisitos que la definen. Hay un hito por cada revisión (SRR, PDR, CDR, TRR). |
| 2 | Requisitos | Sistema y subsistemas (`req:sis/…`), con unos 40 requisitos L0, L1 y L2 en EARS y con método de verificación. Hay una línea base aprobada y un cambio posterior en el requisito estrella, que deja sus trazas «por revisar». Ese aviso se enseña en el vídeo como el momento en que «Vértice te avisa», y no cuenta como fallo. |
| 3 | Planificación | PBS de unos 25 nodos, cada uno con requisitos asignados, y EDT con actividades, fechas, avance y responsables, con resumen publicado. |
| 4 | Costes (presupuesto) | Tarifas, una partida por paquete de trabajo (actividades de la EDT) y una línea base económica congelada. |
| 5 | V&V | Actividades que verifican **todos** los requisitos, con el tipo que pide su método: SIL, HIL y ensayo en vuelo para T y D, y actividades de análisis e inspección para A e I. La regla «Sin verificar» se aplica a cualquier método. Hay ensayos ejecutados con resultado (pasados y uno fallido con su no conformidad) y evidencias. |
| 6 | Calificación | Programa de calificación con su selección normativa reducida a lo aplicable (decenas de requisitos, no 179), cada requisito normativo trazado a la actividad de V&V que aporta la evidencia, y elementos colgados de la PBS. |
| 7 | Costes (seguimiento) | Reales de varios meses (horas y facturas), compromisos y subcontratos (por ejemplo, el ensayo en vuelo subcontratado), y valor ganado con alguna desviación visible y explicable (el ensayo fallido cuesta repetición). |
| 8 | Conexiones | El impacto de cambiar el requisito estrella de autonomía llega a V&V, a Calificación, a la PBS y a Costes. «Sin conectar» queda vacío salvo lo puesto a propósito. |

Las cifras exactas (número de requisitos, nodos, importes) las decide quien lo construya, dentro de estos órdenes de
magnitud, con la condición de que sean coherentes entre sí y creíbles para un ingeniero.

### 4. Grabación: `herramientas/grabar-presentacion.mjs`

- Usa Playwright (ya instalado) contra la app servida en local con el proyecto ATALAYA-200 cargado. Graba un vídeo por
  paso (`recordVideo`, webm, 1280×720) con un guion fijo: qué pantalla abrir, dónde pulsar, pausas para que se pueda leer.
- Al terminar comprueba que no haya habido errores de consola ni avisos de error en ningún paso; si los hay, falla.
- Deja los vídeos en una carpeta de salida fuera del repositorio. No se versionan binarios.

### 5. Presentación: `herramientas/presentacion/` (plantilla HTML) y artefacto publicado

- Una página HTML a pantalla completa, con una diapositiva por paso: título que dice el mensaje («La normativa se
  demuestra con los ensayos que ya hacemos»), el vídeo del paso y dos o tres datos del proyecto. Se navega con las flechas.
- Portada con el ciclo completo dibujado (los 8 pasos en círculo) y cierre con «qué gana Dirección»: trazabilidad de
  extremo a extremo, impacto de un cambio en segundos y coste real frente a la línea base.
- Se publica como artefacto de claude.ai con los vídeos como recursos. La plantilla y los scripts quedan en el
  repositorio para regenerarla.

### 6. Pruebas y documentación

- `tests/motor/proyecto-presentacion.test.mjs`:
  - genera el proyecto y comprueba que `comprobarPaquete` lo acepta;
  - comprueba que `sinConectar` solo devuelve los sueltos que la lista de excepciones declara;
  - comprueba que el impacto del requisito estrella llega a los seis módulos;
  - comprueba que el generador es determinista: dos ejecuciones con la misma fecha de referencia dan los mismos
    contenidos (hash de los textos de los ficheros, no del sobre del paquete, que lleva `creado`).
- La fase 2 hace las mismas comprobaciones de «Sin conectar» e impacto sobre el paquete asentado, que es el que vale.
- `tests/e2e/presentacion.test.mjs`: el botón de Inicio carga ATALAYA-200 y abre los módulos sin errores.
- Se apunta en `CAMBIOS.md` («Sin publicar») y en el manual de usuario (cómo cargar el proyecto de presentación).

## Lo que queda a quien lo construya

- Las cifras y textos concretos del proyecto, dentro de lo dicho en el punto 3.
- El guion exacto de cada vídeo y la duración (orientativo: de 30 a 60 s por paso).
- El diseño visual de la presentación, con el aspecto de Vértice (IBM Plex y el petróleo #0d6870).
- Si algún paso no se puede enseñar con lo que existe, anotarlo como hueco en vez de inventar una función.
