# Roadmap 2.0.7 · Datos reales de Planificación, V&V y Calificación · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** que la evaluación de iteraciones de Roadmap use, para lo que está enlazado por traza, los datos reales de
los demás módulos, y que se vea qué es real y qué previsto. Las fuentes son:

- la fecha de fin y el avance del nodo de la PBS;
- el resultado de la actividad de V&V;
- el estado de la base de calificación del elemento.

**Arquitectura:**
- Una función pura `construirReales({ enlaces, pbs, vv, cal })` en `js/iteraciones.js` traduce las trazas activas y los
  tres resúmenes públicos a `reales`, por id de Roadmap.
- `evaluar(ds, ctx)` recibe `ctx.reales` y lo usa por encima de lo previsto.
- `js/app.js` lee los resúmenes y las trazas al arrancar y en el sondeo de 8 s. Si cambian, recalcula SinerMap: los hitos
  cuyo estado cambia aparecen como novedad, con el mecanismo de la 2.0.6.
- Calificación publica en su resumen lo que falta para saber si un elemento está cerrado.

**Tecnología:** JavaScript ESM, `node:test`, Playwright.

**Diseño:** `docs/superpowers/specs/2026-12-04-roadmap-hitos-ventanas-design.md`, sección «Lectura de datos reales
(entrega 2)».

## Restricciones globales

- Rama `main`. Al terminar, `node herramientas/subir-version.mjs` → **2.0.7**, con la entrada en `CAMBIOS.md`.
- Roadmap solo **lee** de otros módulos y solo importa su `publico.js` (lo comprueba `tests/motor/manifiestos.test.mjs`).
  El único cambio fuera de Roadmap es el resumen de Calificación.
- Un escenario sin trazas a otros módulos tiene que evaluar exactamente igual que en 2.0.6.
- Los datos reales cambian el estado de un hito, nunca su contenido.
- Pruebas: `npm run pruebas` y `npm run e2e`, esta última en segundo plano con un tiempo límite de 3600000 ms. Si cambia
  el manifiesto, `python3 herramientas/indice-modulos.py`. Si cambian los manuales, `python3 herramientas/manuales.py`.

## Puntos de revisión

1. **Traza en cualquier sentido** (`road:X → plan:Y` o `plan:Y → road:X`) y trazas retiradas: solo cuentan las activas,
   en los dos sentidos (tarea 1).
2. **Resumen ausente o de un formato que no es el suyo**, o un objeto enlazado que ya no está en el resumen: se ignora y
   queda lo previsto, sin excepción (tarea 1).
3. **Nodo de la PBS vencido** (fin pasado y avance < 100): no puede dar una fecha anterior a hoy; se trata como listo hoy
   y la causa lo dice (tarea 1).
4. **Actividad de V&V con fallo en su última ejecución**: se recoloca después de esa ejecución. Si no hay ventana
   posterior, el hito queda «no entra» (tarea 1).
5. **Calificación con requisitos «no aplica»**: no cuentan para el cierre (tarea 2).

---

### Tarea 1: `construirReales` y su uso en `evaluar`

**Ficheros:** modificar `app/modulos/roadmap/js/iteraciones.js` y `tests/roadmap/iteraciones.test.mjs`.

**Interfaces que produce:**

```js
export function construirReales({ enlaces = [], pbs = null, vv = null, cal = null })
// → { nodos: { [nodoId]: [{ ref, nombre, fin, avance, estado }] },
//     ensayos: { [ensayoId]: [{ ref, nombre, st, ultima: { fecha, lvl } | null }] },
//     hitos: { [hitoId]: [{ ref, nombre, total, cerrados, completo }] } }
// evaluar(ds, ctx): ctx.reales (opcional, mismo formato); hitos[id].origen pasa a ser 'real' | 'previsto' | 'mixto'
```

**Reglas:**

- **Trazas:** solo las `activo !== false`, de `{ de, a }`. Un extremo es `road:<id>` y el otro, `plan:<id>`, `vv:<id>` o
  `cal:<ref>`. Se aceptan los dos sentidos.
  - `road:` apunta a un nodo de Roadmap ↔ `plan:` → `nodos`.
  - `road:` apunta a un ensayo ↔ `vv:` → `ensayos`.
  - `road:` apunta a un hito ↔ `cal:` → `hitos`.
  - `construirReales` no conoce el escenario: agrupa por el id que va detrás de `road:`, y `evaluar` solo mira las claves
    que existen.
- **PBS:** `pbs.formato === 'vertice-pbs-resumen'`. Se busca por `nodos[].id` el id que va detrás de `plan:`.
- **V&V:** `vv.ensayos[]` por id (`st`). La última ejecución es la de mayor `fecha` en `vv.ejecuciones` con
  `ensayo === id`.
- **Calificación:** `cal.formato === 'vertice-calificacion-resumen'`.
  - Elementos: el enlazado y sus descendientes, siguiendo `elementos[].padreRef` (tarea 2).
  - Items: `items[].elementoRef` de esos elementos con `aplicabilidad !== 'no_aplica'`.
  - `cerrados` es cuántos tienen `estado === cal.estadoFinal`; `completo = total > 0 && cerrados === total`.
- **En `evaluar`:**
  - **Componente listo**, si `reales.nodos[n]` tiene entradas:
    - todas con `avance >= 100` → ya listo (no condiciona);
    - si no, la fecha es `max(hoy, mayor fin válido de las no terminadas)`, con el texto
      «N-EOIR: la PBS prevé el fin el 2028-11-30 (avance 40 %)» o «… estaba previsto el 2026-10-01 y va con retraso
      (avance 40 %)»;
    - se suma `retrasoNodo`, como en lo previsto, y el origen es real.
    - Una entrada sin `fin` válido y sin terminar → se trata como previsto.
  - **Ensayo**, si `reales.ensayos[e]` tiene entradas: se toma la peor (cada clase gana a las que van detrás):
    - cualquier `st === 'FALLO'`, o última ejecución con `lvl === 'FALLO'` → **repetir**: inicio más temprano =
      `max(temprano, día siguiente a la última ejecución)`, se coloca en ventanas igual que lo previsto, y la causa añade
      «; la última ejecución falló el 2027-05-10»;
    - todas en `OK`, `DESV`, `DEG` o `CONC` → **hecho**, en la fecha de la última ejecución (o `hoy` si no la tiene): no
      ocupa ventana, y su factor es esa fecha con «E-7 hecho en V&V el 2027-05-10»;
    - el resto (sin ejecutar, pendiente, bloqueado…) → se coloca como previsto, con origen real («E-7 sin ejecutar en
      V&V; en la ventana …»).
    - El supuesto de la 2.0.6 «los ensayos de hitos ya pasados se dan por hechos» **solo** se aplica a ensayos sin traza a
      V&V.
  - **Hito de calificación**, si `reales.hitos[h]` tiene entradas:
    - todas `completo` → `cumplido`, con la causa «Calificación cerrada (12 de 12)»;
    - si no, se añade la causa `cal:<ref>` «Calificación: 7 de 12 requisitos cerrados», que no bloquea. El hito no puede
      quedar `cumplido`: si su fecha ya pasó, queda `no-entra`.
  - **`origen`:** `real` si todos los factores que fijan la fecha y los datos de calificación son reales; `previsto` si
    ninguno lo es; `mixto` en el resto de casos. Sin factores, `real` si hay datos reales de calificación y `previsto`
    si no.

- [ ] **Paso 1: Pruebas que fallan** (`tests/roadmap/iteraciones.test.mjs`):
  - `construirReales en los dos sentidos y solo con trazas activas`;
  - `resumen ausente o de otro formato no rompe nada`;
  - `nodo de la PBS fija la fecha y es origen real`;
  - `nodo terminado en la PBS no condiciona`;
  - `nodo de la PBS vencido se trata como listo hoy`;
  - `ensayo hecho en V&V no ocupa ventana`;
  - `ensayo con fallo se recoloca tras la última ejecución`;
  - `ensayo con fallo sin ventana posterior: no entra`;
  - `calificación cerrada: cumplido; abierta en el pasado: no entra`;
  - `origen mixto`;
  - `sin reales evalúa igual que antes` (mismo resultado con `reales` vacío o ausente).
- [ ] **Paso 2:** `npm run pruebas` → FALLAN.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** `npm run pruebas` → pasan.
- [ ] **Paso 5:** commit «Roadmap: datos reales de PBS, V&V y Calificación en la evaluación (lógica)».

### Tarea 2: Resumen de Calificación con lo necesario para el cierre

**Ficheros:** modificar `app/modulos/calificacion/js/publico.js` (`resumir`) y añadir la prueba en
`tests/motor/trazas.test.mjs` (ya usa `resumir`), o en `tests/roadmap/calificacion-resumen.test.mjs` si no encaja allí.

**Interfaces que produce:**
- `resumir(...)` devuelve además `estadoFinal` (el último de `estados`, o `null`).
- `items[].elementoRef` vale `refElemento(programa, b.nodoId)`.
- `elementos[].padreRef` vale el `refElemento` del padre (`parentId ?? padre`), o `null`.

- [ ] **Paso 1:** prueba `resumen de calificación con estadoFinal, elementoRef y padreRef` → FALLA.
- [ ] **Paso 2:** implementar. Ningún campo existente cambia.
- [ ] **Paso 3:** `npm run pruebas` → pasan.
- [ ] **Paso 4:** commit «Calificación: el resumen publica el estado final y la jerarquía de elementos».

### Tarea 3: Lectura en vivo en Roadmap y la interfaz

**Ficheros:**
- Modificar `app/modulos/roadmap/js/app.js` y `sinermap.js`.
- Crear `tests/e2e/roadmap-reales.test.mjs`.

**Usa:** `construirReales` (tarea 1), `PL.leerResumen`, `VV.leerResumen`, `CAL.leerResumen` y `leerEnlaces` +
`activos` de `motor/enlaces.js`.

**Cambios:**

- **`app.js`:**
  - `cargarReales()` lee los tres resúmenes (`.catch(() => null)`) y las trazas, construye los reales y los guarda en
    `window.ROADMAP.reales`. Devuelve `true` si cambió la huella (`JSON.stringify`).
  - Se llama antes de `arrancarSinerMap` y en el sondeo de 8 s. Si cambió, `window.SINERMAP.S.compute(); render()`;
    `render` es global en el script clásico, así que se llama `window.SINERMAP.render?.()`, que hay que exponer.
- **`sinermap.js`:**
  - el paso 8 pasa `reales: window.ROADMAP?.reales`;
  - `window.SINERMAP` expone `render`;
  - en `hitoCard`, «Datos» muestra «Reales», «Previstos» o «Mixtos» según `origen`;
  - en la línea de tiempo, la línea objetivo→posible va punteada si el origen es `previsto`;
  - el texto de la vista explica que lo enlazado con la PBS, V&V o Calificación usa sus datos;
  - el log registra, cuando cambian los reales, «Datos reales actualizados: …» con el número de hitos que cambian de
    estado (`warn` si alguno empeora).
- **E2e** (`tests/e2e/roadmap-reales.test.mjs`):
  1. Desde la página, escribir:
     - con `io.escribir` en `PL.rutaResumen(P)`, un resumen de la PBS con el nodo `P-EOIR` (fin `2028-11-30`, avance 40);
     - con `VV.escribirResumen`, un resumen de V&V con la actividad `ACT-INS` en `FALLO` y una ejecución
       `{ensayo:'ACT-INS', fecha:'2027-03-01', lvl:'FALLO'}`;
     - con `io.escribir` en `CAL.rutaResumen(P)`, un resumen de Calificación con `estadoFinal 'Cerrado'`, el elemento
       `cal:PR/el/INS` y dos items, uno cerrado y otro no.
  2. Crear las trazas con `crearTraza`: `road:N-EOIR ↔ plan:P-EOIR`, `vv:ACT-INS → road:E-INS-Q` (en sentido inverso) y
     `road:Q-INS ↔ cal:PR/el/INS`.
  3. Abrir Roadmap, ir a `#iteraciones` y comprobar:
     - `Q-INS` tiene una causa que contiene «falló» y otra que contiene «1 de 2»;
     - su «Datos» no es «Previstos»;
     - `INC-SQ-1` tiene una causa que contiene «la PBS prevé».
  4. Reescribir el resumen de Calificación con los dos items cerrados y esperar al sondeo, unos 9 s: las causas de
     `Q-INS` ya no contienen «1 de 2».
  5. Retirar la traza de V&V con `retirarEnlace` y recargar: ninguna causa de `Q-INS` contiene «falló».
  6. `erroresReales` vacío.

- [ ] **Paso 1:** escribir la e2e → FALLA.
- [ ] **Paso 2:** implementar.
- [ ] **Paso 3:** la e2e nueva y las dos de Roadmap pasan.
- [ ] **Paso 4:** commit «Roadmap: lectura en vivo de los datos reales y origen en la vista Iteraciones».

### Tarea 4: Documentación, versión y verificación

- [ ] **Paso 1:** en `docs/manuales/roadmap.md`:
  - en «Iteraciones y decisiones», un apartado «Datos reales», con qué traza usar para cada caso y cómo se interpreta;
  - cambiar la frase de «en esta versión todo sale de los datos de Roadmap»;
  - en «Relación con los demás módulos», sustituir «Queda pendiente que…» por lo que ya hace.
  - En `docs/manuales/calificacion.md`, si menciona el resumen, una línea.
  - Después, `python3 herramientas/manuales.py`.
- [ ] **Paso 2:** entrada en `CAMBIOS.md` › «Sin publicar».
- [ ] **Paso 3:** `npm run pruebas` y `npm run e2e` (en segundo plano), todo verde.
- [ ] **Paso 4:** revisión final independiente del conjunto y una sola pasada de correcciones.
- [ ] **Paso 5:** `node herramientas/subir-version.mjs` → 2.0.7. `npm run pruebas`, commit
  «Versión 2.0.7: Roadmap con datos reales de los módulos» y push a `main`.
