# Proyecto de presentación ATALAYA-200 — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un proyecto de ejemplo, «ATALAYA-200 · Dron de vigilancia forestal», que cierra el ciclo de ingeniería y de
seguimiento económico en todos los módulos. Se carga desde Inicio, y de él salen los vídeos y la presentación HTML
para Dirección.

**Architecture:**
- Una sola fuente de la historia (`historia.mjs`), con fechas relativas a una fecha de referencia.
- Un constructor por módulo que la convierte en los documentos nativos de ese módulo, escritos en un io en memoria con
  un reloj falso.
- Fase 1 (Node): genera el paquete en bruto.
- Fase 2 (Playwright): abre cada módulo para que publique sus resúmenes y exporta el paquete asentado,
  `app/demo/ATALAYA-200.vertice`, que es el que se publica.
- Grabación y presentación a partir de ese paquete.

**Tech Stack:** Node 22 (ESM), `node:test`, Playwright 1.63 (ya instalado), los módulos de `app/` sin modificar salvo
Inicio.

**Spec:** `docs/superpowers/specs/2026-12-07-proyecto-presentacion-design.md`

## Global Constraints

- Rama `main`, línea 2.0.x. No se sube versión salvo que se pida. Los cambios se apuntan en `CAMBIOS.md`, en
  «Sin publicar».
- Nombre: «ATALAYA-200 · Dron de vigilancia forestal». Código `ATALAYA-200`. Carpeta `demo/ATALAYA-200`. Botón
  «Proyecto de presentación (ATALAYA-200)».
- No se toca la demo UAV-X1, sus `sembrarDemo` ni las pruebas existentes. No se añaden funciones a los módulos: solo
  Inicio cambia en `app/`.
- Usuarios: `PR.DEMO_USUARIOS` (Ana, superusuaria, graba y asienta).
- Fechas relativas a `fechaRef` (por defecto, hoy). El determinismo se mide con la misma `fechaRef` y sobre el texto de
  los ficheros, no sobre el sobre del paquete.
- Los vídeos no se versionan; salen de la carpeta de salida que se indique. No se compilan instaladores.
- Al final: `npm run pruebas`, `npm run e2e`, `python3 herramientas/aplicar-csp.py --comprobar` y
  `python3 herramientas/manuales.py --comprobar` en verde.
- Commits con el pie de sesión y push con `git push -q origin main`, nunca forzado.

## Review Focus

1. **Paquete importado en un navegador que ya tiene `demo/ATALAYA-200`.** El botón la activa sin reimportar ni
   sobrescribir. Prueba e2e en la Task 10.
2. **Un módulo republica al abrirse y descoloca lo que otro necesita** (ids de actividad de la EDT que usan las
   partidas de Costes). La segunda pasada de asentado no cambia ningún fichero, salvo las marcas de tiempo
   (`actualizado`, `generado`, `ts`). Comprobado en la Task 9.
3. **Abrir ATALAYA-200 con Marta (solo lectura, sin Costes).** No hay errores: Costes no aparece y Conexiones oculta
   `cos:`. Prueba e2e en la Task 10.
4. **Volver a UAV-X1 después de usar ATALAYA-200.** El selector de recientes devuelve la demo intacta, y
   `asegurarDemo` no siembra nada en `demo/ATALAYA-200`. Prueba e2e en la Task 10.
5. **Grabar un día distinto del de generación.** Si la `fechaRef` del paquete no es hoy, el script de grabación se
   niega y explica cómo regenerar. Prueba en la Task 11.

---

### Task 1: Reloj falso y referencia de formatos

**Files:**
- Create: `herramientas/presentacion/reloj.mjs`
- Create: `herramientas/presentacion/capturar-referencia.mjs` (herramienta; su salida no se versiona)
- Test: `tests/motor/presentacion-reloj.test.mjs`

**Interfaces:**
- Produces:
  - `fijarReloj(fechaRef: string /*AAAA-MM-DD*/, { semilla = 1 }) -> () => void`. Sustituye `Date.now`, `new Date()`
    sin argumentos y `Math.random` por un reloj que arranca a las 09:00 UTC de `fechaRef` y avanza 1 s por llamada, y
    un generador con semilla (mulberry32). Devuelve la función que lo restaura.
  - `dia(fechaRef: string, desplazamiento: number) -> 'AAAA-MM-DD'`.
  - `capturar-referencia.mjs <salida.vertice>`: abre la demo UAV-X1 en Playwright (los cuatro módulos, más Costes,
    Roadmap y Conexiones), la exporta con `PR.exportarPaquete` y la escribe. Es la referencia de los formatos nativos
    para las Tasks 3–7.

- [ ] **Step 1: Write the failing test.**
  - `dos ejecuciones con la misma fecha dan la misma secuencia`: tres `Date.now()` y tres `Math.random()` iguales entre
    dos `fijarReloj('2026-12-07')`.
  - `restaura el reloj real`: tras llamar a la función devuelta, `Date.now()` está a menos de 5 s de la hora real.
  - `dia('2026-12-07', -30) === '2026-11-07'`.
- [ ] **Step 2:** `node --test tests/motor/presentacion-reloj.test.mjs`. Expected: FAIL, módulo no encontrado.
- [ ] **Step 3:** Implement `reloj.mjs`. Implement `capturar-referencia.mjs` reutilizando `arrancar` y `pagina` de
  `tests/e2e/entorno.mjs`.
- [ ] **Step 4:** Run the test (PASS). Run `node herramientas/presentacion/capturar-referencia.mjs <scratch>/uavx1.vertice`.
  Expected: unos 109 ficheros, entre ellos `pbs/pbs.json`, `vv/vertice/proyectos/*.json`,
  `calificacion/programas/*.json` y `costes/costes.json`.
- [ ] **Step 5:** Commit `herramientas: reloj fijo y captura de referencia para el proyecto de presentación`.

### Task 2: La historia

**Files:**
- Create: `herramientas/presentacion/historia.mjs`
- Create: `herramientas/presentacion/excepciones.mjs`
- Test: `tests/motor/presentacion-historia.test.mjs`

**Interfaces:**
- Produces:
  - `historia(fechaRef) -> H`, un objeto plano y sin ids aleatorios:
    - `H.proyecto = { codigo: 'ATALAYA-200', nombre: 'ATALAYA-200 · Dron de vigilancia forestal' }`
    - `H.sistemas: [{ codigo, nombre, padre }]`
    - `H.requisitos: [{ id, nivel: 'L0'|'L1'|'L2', sistema, titulo, texto /*EARS*/, metodo: 'T'|'D'|'A'|'I', padre }]`
    - `H.pbs: [{ id, padre, tipo, nombre, responsable, inicio, fin, avance, estado, requisitos: [id] }]`
    - `H.edt: [{ id, nodo, nombre, inicio, fin, avance, responsable }]`
    - `H.vv: [{ id, tipo: 'SIL'|'HIL'|'VUELO'|'ANALISIS'|'INSPECCION', nombre, requisitos: [id], ejecuciones: [{ fecha, resultado: 'OK'|'FALLO'|'DESV', nota }] }]`
    - `H.calificacion: { programa, elementos: [{ id, nombre, padre, nodoPbs }], requisitos: [{ norma, ref, titulo, elemento, actividad }] }`
    - `H.roadmap: { familia, capacidades: [{ id, nombre, requisitos: [id] }], decision, hitos: [{ id, nombre, fecha }] }`
    - `H.costes: { tarifas, partidas: { [actividadEdt]: … }, reales: [...], compromisos: [...], subcontratos: [...] }`
    - `H.cambio = { requisito: 'AUT-L1-001', antes, despues }`: el cambio tras la línea base.
  - `SUELTOS_PREVISTOS: [{ ref, regla, motivo }]`. Contiene solo
    `{ ref: 'road:<id de la capacidad «Detección nocturna de focos»>', regla: 'capacidad-sin-definir', motivo: 'Capacidad futura: aún sin requisitos' }`.

Valores fijados (spec, punto 3):
- **Volumen:** unos 40 requisitos (L0, L1 y L2), unos 25 nodos PBS, 10 o más actividades de V&V con al menos una de
  ANALISIS y otra de INSPECCION, y unos 30 requisitos normativos (no 179).
- **Requisito estrella:** `AUT-L1-001`, «Autonomía de vuelo ≥ 90 min», de método T. Cuelga de `AUT-L0-001` y del
  sistema `EPS`.
- **Ejecuciones:** un ensayo en vuelo con una ejecución `FALLO` seguida de otra `OK`, y una no conformidad.
- **Hitos (relativos a `fechaRef`):** SRR −150 días, PDR −90, CDR −30 y TRR +45.
- **Costes:** reales mensuales desde −150 días hasta hoy. La repetición del ensayo fallido suma unos 18.000 € en
  subcontratación, y es la desviación visible. El ensayo en vuelo está subcontratado, con un compromiso abierto.

- [ ] **Step 1: Write the failing test (coherencia de la historia):**
  - todo requisito tiene método y al menos una actividad de `H.vv` que lo incluye (los de A e I, en una ANALISIS o
    INSPECCION);
  - todo nodo hoja de la PBS tiene al menos un requisito, y todo requisito está asignado a algún nodo (directamente o
    a través de un nodo antecesor);
  - toda clave de `H.costes.partidas` existe en `H.edt`;
  - todo requisito normativo tiene `actividad`, que existe en `H.vv`;
  - todas las capacidades tienen requisitos salvo la de `SUELTOS_PREVISTOS`;
  - `historia('2026-12-07')` deep-equals una segunda llamada;
  - ninguna fecha cae fuera de [−200, +200] días.
- [ ] **Step 2:** Run. Expected: FAIL, módulo no encontrado.
- [ ] **Step 3:** Escribe `historia.mjs` (títulos y cifras al criterio de quien lo construya, creíbles para un
  ingeniero) y `excepciones.mjs`.
- [ ] **Step 4:** Run (PASS).
- [ ] **Step 5:** Commit `herramientas: historia del proyecto de presentación ATALAYA-200`.

### Task 3: Constructores de motor, Requisitos y trazas

**Files:**
- Create: `herramientas/presentacion/construir/motor.mjs` (ficha y registro)
- Create: `herramientas/presentacion/construir/requisitos.mjs`
- Create: `herramientas/presentacion/construir/trazas.mjs`
- Test: `tests/motor/presentacion-construir.test.mjs` (crece en las Tasks 4–7)

**Interfaces:**
- Consumes: `historia(fechaRef)` y `fijarReloj`.
- Produces: cada constructor es `async (io, P, H, ana) -> void`, escribe con las funciones públicas y se ejecuta dentro
  de `fijarReloj`.
  - `motor.mjs`: el registro con los roles de `modulo.json → demo` de cada módulo, igual que
    `crearRegistroDemo(io, P)` (se puede llamar tal cual), más `cambiarFicha` con el código y el nombre de ATALAYA-200.
  - `requisitos.mjs`:
    - escribe el documento oficial con la misma función de escritura que usa `app/modulos/requisitos/js/demo.js`
      (sistemas, requisitos y padres);
    - crea la línea base «LB-CDR» con la API de `baselines.js`, fechada en el CDR;
    - aplica después `H.cambio` (sube la revisión de `AUT-L1-001`).
  - `trazas.mjs`: `crearEnlace` para req↔vv, plan↔req, cal↔vv, cal↔plan, road↔req y plan↔vv, con
    `versiones` = la versión de cada objeto en el momento de la traza. Así, las de `AUT-L1-001` quedan «por revisar»
    tras el cambio.

- [ ] **Step 1: Write the failing test** sobre un `IoSimulado(new KvMemoria())`:
  - `leerOficial(io, P)` devuelve los requisitos de `H` con su padre;
  - `leerBaselines` tiene «LB-CDR»;
  - `leerEnlaces` da una traza por cada par de la historia;
  - `infoProyecto(io, P).codigo === 'ATALAYA-200'`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implementa los tres constructores.
- [ ] **Step 4:** Run (PASS).
- [ ] **Step 5:** Commit.

### Task 4: Constructor de Planificación

**Files:**
- Create: `herramientas/presentacion/construir/planificacion.mjs`
- Test: `tests/motor/presentacion-construir.test.mjs`

**Interfaces:**
- Produces: `async (io, P, H, ana)`. Escribe `pbs/pbs.json` (`formato: 'vertice-pbs'`) con su `dash.csv`, usando las
  mismas columnas y separador que la referencia de la Task 1:
  ```
  ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors;Active
  ```
  Cada nodo de `H.pbs` da una fila, y cada actividad de `H.edt` una fila `Task` colgada de su nodo. Los hitos van en
  la columna `Milestones` de la raíz. No escribe `resumen.json`: lo publica la herramienta en la fase 2.
- [ ] **Step 1: Test:**
  - `nodos(await leerPBS(io, P))` contiene todos los `H.pbs` con su padre;
  - `comprobarPaquete` de Planificación no da problemas.
- [ ] **Step 2–4:** RED → implementar → GREEN.
- [ ] **Step 5:** Commit.

### Task 5: Constructor de V&V

**Files:**
- Create: `herramientas/presentacion/construir/vv.mjs`
- Test: `tests/motor/presentacion-construir.test.mjs`

**Interfaces:**
- Produces: `async (io, P, H, ana)`. Escribe con
  `abrirColeccion(io, P + '/vv', { quien: () => ana.cuenta, sondeoMs: 1e9 })` (como `tests/motor/paquete.test.mjs`)
  los documentos con la forma de la referencia:
  - `proyectos/<id>` con `vinculo: { carpeta: P }` y las plantillas;
  - `proyectos/<id>/ensayos/<actividad>`;
  - `proyectos/<id>/ejecuciones/E<n>`, con resultado y fechas de `H.vv`.

  El espejo `proyectos/<id>/requisitos/*` no se escribe: V&V lo crea al vincular en la fase 2.
- [ ] **Step 1: Test:** la colección relee los ensayos y ejecuciones de `H.vv`. Una ejecución `FALLO` y su posterior
  `OK` existen para el ensayo en vuelo.
- [ ] **Step 2–4:** RED → implementar → GREEN.
- [ ] **Step 5:** Commit.

### Task 6: Constructor de Calificación

**Files:**
- Create: `herramientas/presentacion/construir/calificacion.mjs`
- Test: `tests/motor/presentacion-construir.test.mjs`

**Interfaces:**
- Produces: `async (io, P, H, ana)`. Escribe:
  - `calificacion/catalogo.json`, `config.json` y `reglas.json`, copiados de `seed.js` (sin DOM: se importa o se
    replica su contenido);
  - `calificacion/programas/<id>.json`, con los nodos de `H.calificacion.elementos` y los ítems de
    `H.calificacion.requisitos` (estado, mocs y evidencia coherentes con la ejecución de su actividad: `Cerrado` si
    la actividad tiene un OK).

  Los ids salen del reloj fijado.
- [ ] **Step 1: Test:**
  - `leerProgramas(io, P)` devuelve un programa con todos los elementos e ítems;
  - unos 30 ítems con `aplicabilidad: 'aplica'`.
- [ ] **Step 2–4:** RED → implementar → GREEN.
- [ ] **Step 5:** Commit.

### Task 7: Constructores de Roadmap y Costes

**Files:**
- Create: `herramientas/presentacion/construir/roadmap.mjs`
- Create: `herramientas/presentacion/construir/costes.mjs`
- Test: `tests/motor/presentacion-construir.test.mjs`

**Interfaces:**
- Produces:
  - `roadmap.mjs`: `guardar` de Roadmap con la familia, las capacidades, la decisión y los hitos de `H.roadmap`.
  - `costes.mjs`: `guardar` de Costes con tarifas, partidas por actividad de la EDT, reales, compromisos y
    subcontratos, y una línea base congelada en el CDR con la función de `lineabase.js`.
- [ ] **Step 1: Test:**
  - `leer` de Roadmap y de Costes devuelve lo de `H`;
  - la línea base de Costes tiene fecha del CDR;
  - la suma de reales de subcontratación incluye la repetición del ensayo.
- [ ] **Step 2–4:** RED → implementar → GREEN.
- [ ] **Step 5:** Commit.

### Task 8: Fase 1, el paquete en bruto

**Files:**
- Create: `herramientas/proyecto-presentacion.mjs`
- Test: `tests/motor/presentacion-construir.test.mjs`

**Interfaces:**
- Produces:
  - `export async function generarBruto({ fechaRef }) -> paquete`. Dentro de `fijarReloj(fechaRef)`, usa un io en
    memoria con `P = 'demo/ATALAYA-200'`, ejecuta los constructores de las Tasks 3–7 en ese orden (motor, requisitos,
    planificación, V&V, calificación, roadmap, costes y trazas) y exporta con `PR.exportarPaquete(io, P, ana)`.
  - El paquete lleva `fechaRef` en la ficha (`proyecto.json → presentacion: { fechaRef }`), para la Task 11.
  - CLI: `node herramientas/proyecto-presentacion.mjs [--fecha AAAA-MM-DD] --salida <fichero>`.
- [ ] **Step 1: Test:**
  - `comprobarPaquete(await generarBruto({ fechaRef: '2026-12-07' })).ok`;
  - dos generaciones dan el mismo `ficheros.map(f => [f.ruta, f.sha256])`.
- [ ] **Step 2–4:** RED → implementar → GREEN.
- [ ] **Step 5:** Commit.

### Task 9: Fase 2, asentado y comprobación

**Files:**
- Create: `herramientas/proyecto-presentacion-asentar.mjs`
- Create: `app/demo/ATALAYA-200.vertice` (generado)
- Test: `tests/motor/proyecto-presentacion.test.mjs`

**Interfaces:**
- Consumes: `generarBruto`, `SUELTOS_PREVISTOS`, y `grafo`, `impacto` y `sinConectar` de `app/motor/conexiones.js`.
- Produces: `node herramientas/proyecto-presentacion-asentar.mjs [--fecha]`. Hace, en orden:
  1. genera el paquete en bruto;
  2. sirve `app/` con `arrancar()`;
  3. como Ana, en la carpeta `demo/ATALAYA-200`, lo importa con `PR.importarPaquete` desde `page.evaluate` y fija la
     carpeta con la clave de `carpetaProyecto`;
  4. abre Requisitos, V&V (para vincular y crear el espejo), Planificación, Calificación, Costes, Roadmap y
     Conexiones, esperando a que cada uno publique;
  5. exporta;
  6. repite la importación y la apertura sobre el resultado y comprueba que ningún fichero cambia salvo sus marcas de
     tiempo (`actualizado`, `generado`, `ts`, `creado`);
  7. escribe `app/demo/ATALAYA-200.vertice` y termina con un código distinto de 0 si hubo errores de consola.
- [ ] **Step 1: Write the failing test** sobre `app/demo/ATALAYA-200.vertice`, cargado en un io en memoria con
  `importarPaquete`:
  - `comprobarPaquete(paq).ok`;
  - `sinConectar(G).sueltos` es exactamente `SUELTOS_PREVISTOS` (por `ref` y `regla`);
  - `impacto(G, 'req:AUT-L1-001')` toca los módulos `vv`, `planificacion`, `calificacion`, `costes` y `roadmap`, y al
    menos una de sus trazas tiene `porRevisar`;
  - `resumen.json` de Planificación tiene actividades, y las partidas de Costes apuntan a ids que existen en él.
- [ ] **Step 2:** Run. Expected: FAIL, el fichero no existe.
- [ ] **Step 3:** Implementa el asentado y genéralo. Si las comprobaciones fallan por lo que publica un módulo, se
  corrige la historia o el constructor (spec: la fase 1 produce ya los valores de la fase 2), nunca el módulo.
- [ ] **Step 4:** Run (PASS) y `npm run pruebas`.
- [ ] **Step 5:** Commit con el `.vertice`.

### Task 10: Cargar desde Inicio

**Files:**
- Modify: `app/inicio.html` (junto al bloque `#demo`) y `app/motor/inicio.js` (junto a `$('#demo').hidden = false`)
- Modify: `herramientas/empaquetar-demo.py` (si no copia ya `app/demo/`)
- Modify: `docs/manual-usuario.md`, `CAMBIOS.md`. Regenera `app/manuales/*` con `python3 herramientas/manuales.py`.
- Test: `tests/e2e/presentacion.test.mjs`

**Interfaces:**
- Produces:
  - Botón `#p-presentacion` «Proyecto de presentación (ATALAYA-200)» y enlace `#p-presentacion-descarga`
    («Descargar el .vertice», con `href="demo/ATALAYA-200.vertice"` y `download`). Ambos solo en la web
    (`!PR.ESCRITORIO`).
  - El botón hace `fetch('demo/ATALAYA-200.vertice')`. Importa con `PR.importarPaquete` en `demo/ATALAYA-200` solo si
    `infoProyecto` no encuentra proyecto ahí, y la activa como un reciente (la misma ruta que `activar(P)` tras
    importar).
  - CSP: comprueba con `aplicar-csp.py --comprobar` que `fetch` del mismo origen está permitido.
- [ ] **Step 1: Write the failing e2e tests:**
  - `el botón carga ATALAYA-200 y la ficha dice ATALAYA-200`;
  - `pulsarlo dos veces no reimporta`: tras cambiar algo, sigue ahí;
  - `abre los siete destinos sin errores`: los cuatro módulos más Costes, Roadmap y Conexiones, con `erroresReales`
    vacío;
  - `Marta no ve Costes y Conexiones no muestra cos:`;
  - `volver a UAV-X1 por recientes la deja intacta`.
- [ ] **Step 2:** `node --test tests/e2e/presentacion.test.mjs`. Expected: FAIL, falta `#p-presentacion`.
- [ ] **Step 3:** Implementa. Documenta en el manual (sección de Inicio: cómo cargar el proyecto de presentación y,
  en el escritorio, importar el `.vertice`) y en `CAMBIOS.md`.
- [ ] **Step 4:** Run (PASS). Luego `npm run e2e`, `aplicar-csp.py --comprobar` y `manuales.py --comprobar`.
- [ ] **Step 5:** Commit.

### Task 11: Grabación de los vídeos

**Files:**
- Create: `herramientas/presentacion/guion.mjs`
- Create: `herramientas/grabar-presentacion.mjs`
- Test: `tests/motor/presentacion-guion.test.mjs`

**Interfaces:**
- Produces:
  - `GUION: [{ id: '1-roadmap'…'8-conexiones', titulo, mensaje, datos: (H) => [string], pasos: async (page) => void }]`.
    Hay ocho entradas, en el orden de la tabla del spec. `mensaje` es la frase para Dirección; `pasos` usa la página
    con pausas de lectura y dura de 30 a 60 s.
  - `comprobarFecha(paq, hoy) -> { ok, texto }`. Da `ok: false`, con el texto «El proyecto se generó para <fecha>;
    regenéralo hoy con node herramientas/proyecto-presentacion-asentar.mjs», si la `fechaRef` de la ficha no es hoy.
  - `node herramientas/grabar-presentacion.mjs --salida <dir>`:
    1. aplica `comprobarFecha`;
    2. por cada entrada de `GUION`, abre un contexto con `recordVideo: { dir, size: { width: 1280, height: 720 } }`;
    3. carga ATALAYA-200 con el botón de la Task 10 y ejecuta los pasos;
    4. guarda `<dir>/<id>.webm` y `<dir>/guion.json` (los ids, títulos, mensajes y datos);
    5. termina con un código distinto de 0 si `erroresReales` no está vacío.
- [ ] **Step 1: Test:**
  - `GUION` tiene 8 entradas con ids únicos, en orden;
  - `comprobarFecha` con una fecha distinta da `ok: false` y un texto que contiene «regenéralo»; con la misma, da
    `ok: true`.
- [ ] **Step 2–4:** RED → implementar → GREEN. Después, graba en el scratch y revisa a ojo un fotograma de cada vídeo
  (sin pantallas vacías ni toasts de error).
- [ ] **Step 5:** Commit (sin vídeos).

### Task 12: Presentación

**Files:**
- Create: `herramientas/presentacion/plantilla.html`
- Create: `herramientas/construir-presentacion.mjs`

**Interfaces:**
- Consumes: `<dir>/guion.json` y `<dir>/*.webm` de la Task 11.
- Produces: `node herramientas/construir-presentacion.mjs --videos <dir> --salida <fichero.html>`. Genera una página
  con:
  - portada (el ciclo de 8 pasos en círculo);
  - una diapositiva por entrada (título = `mensaje`, vídeo y `datos`);
  - cierre («qué gana Dirección»: trazabilidad de extremo a extremo, impacto de un cambio en segundos y coste real
    frente a la línea base);
  - navegación con flechas y teclado.

  Aspecto: IBM Plex, el petróleo #0d6870, y modo claro y oscuro. Los vídeos se referencian por ruta relativa
  (`videos/<id>.webm`).
- [ ] **Step 1:** Genera la página en el scratch y ábrela con Playwright. Expected: 10 diapositivas, los vídeos cargan
  (`readyState >= 2`) y no hay errores de consola.
- [ ] **Step 2:** Publica como artefacto: sube los `.webm` como recursos del artefacto (capacidad `assets`), sustituye
  las rutas por sus URL y publica con `icon: "slides"`.
- [ ] **Step 3:** Commit de la plantilla y del script. Apunta en `CAMBIOS.md` cómo regenerar los vídeos y la
  presentación.
