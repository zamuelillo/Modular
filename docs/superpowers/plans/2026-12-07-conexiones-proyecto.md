# Conexiones del proyecto — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página del motor «Conexiones» que, para un proyecto, calcula el impacto transitivo de un cambio en un elemento y lista los elementos que incumplen las reglas de conexión esperada.

**Architecture:** Cada módulo amplía su gancho `objetosTrazables` con `cuelgaDe` (jerarquía); Costes estrena el gancho. Un módulo puro del motor (`app/motor/conexiones.js`) une esos objetos con las trazas de `enlaces/` y calcula impacto y reglas en memoria. Una página nueva (`app/conexiones.html` + `app/motor/v-conexiones.js`) lo muestra; nada se escribe.

**Tech Stack:** JavaScript ES modules sin framework ni dependencias; `node:test` para lógica; Playwright (`tests/e2e/entorno.mjs`) para navegador; SVG propio.

**Spec:** `docs/superpowers/specs/2026-12-07-conexiones-proyecto-design.md`

## Global Constraints

- Línea 2.0.x en `main`; no se sube versión (no se pide); cambios anotados en `CAMBIOS.md`, «Sin publicar».
- Nada de librerías externas (CSP): el SVG se pinta a mano. La página nueva pasa `python3 herramientas/aplicar-csp.py --comprobar`.
- Solo lectura: Conexiones no crea, retira ni revisa trazas.
- Costes: sus objetos y aristas solo para quien tenga acceso a Costes (`PR.accesoModulo(R, cuenta, 'costes') !== 'no'`); el gancho de Costes no abre el fichero de Costes (puede ir cifrado) ni da importes.
- Los requisitos `Rechazado` se quitan en Conexiones; el gancho de Requisitos no cambia su filtro (sigue quitando solo `Eliminado`).
- Rendimiento: grafo + impacto + reglas < 300 ms con 1.000 elementos y 3.000 trazas en memoria.
- Interfaz y textos en español, tono de las páginas del motor (`usuarios.html`).
- Pruebas: `npm run pruebas`, `npm run e2e` (o los ficheros e2e afectados), `cd planificacion && ./run-tests.sh` si se toca Planificación.

## Review Focus

1. Ciclos en «cuelga» (datos corruptos: A padre de B y B padre de A) → impacto y herencia terminan sin bucle infinito.
2. Traza a un objeto que ya no existe en su módulo → sale en el impacto como «no existe en su módulo», no se recorre, no rompe las reglas.
3. Proyecto sin datos de un módulo (sin V&V) → sus reglas no se evalúan y la pestaña lo dice; la página no falla.
4. Usuario sin acceso a Costes → ningún `cos:` en impacto, entorno SVG, sueltos ni CSV.
5. Referencias con caracteres especiales (`cal:q1/el/x`, `road:INF-SJV/V1`) → `?ref=` y `?ir=` codificados; el texto escapado en HTML.

Cada línea tiene su prueba en la tarea que posee el código (Tasks 3 y 5).

---

## Tipos comunes (los usan todas las tareas)

```
Objeto  = { ref, tipo, titulo, sub?, etiqueta?, version?, estado?, cuelgaDe?: string[] }   // salida de objetosTrazables
clase de tipo = `${modulo}:${tipo}`   // modulo = MOD.leerRef(ref).modulo, p. ej. 'requisitos:requisito', 'planificacion:nodo'
```

---

### Task 1: `cuelgaDe` en los ganchos de Requisitos, Planificación, Calificación y Roadmap

**Files:**
- Modify: `app/modulos/requisitos/js/motor.js` (objetosTrazables), `app/modulos/requisitos/modulo.json` (`trazas.objetos.sistema`)
- Modify: `app/modulos/planificacion/js/motor.js`
- Modify: `app/modulos/calificacion/js/motor.js`
- Modify: `app/modulos/roadmap/js/motor.js`
- Test: `tests/motor/conexiones-ganchos.test.mjs` (nuevo), `tests/roadmap/trazables.test.mjs`

**Interfaces:**
- Produces: cada objeto puede llevar `cuelgaDe: string[]` (omitido o `[]` si no cuelga de nada). Requisitos publica además objetos `tipo: 'sistema'` con `ref: 'req:sis/<código>'`.

Qué publica cada uno (spec §1):

| Elemento | `cuelgaDe` |
|---|---|
| requisito `req:<id>` | `['req:<id del padre>']` si `d.requisitos[r.padre]` existe y su estado no es Eliminado ni Rechazado, más `'req:sis/<d.sistemas[r.sistema].codigo>'` si tiene sistema |
| sistema `req:sis/<código>` (nuevo; `titulo: s.nombre`, `etiqueta: s.codigo`, `sub: 'Sistema'`) | `['req:sis/<código del padre>']` si lo tiene |
| nodo `plan:<id>` | `['plan:<padre>']` si `padre` (de `nodos()` o del resumen; si el resumen no trae `padre`, tomarlo de `nodos(leerPBS)`) |
| elemento Calificación | `[padreRef]` si lo hay; si no, `['cal:<programa id>']` (la `ref` del programa) |
| requisito normativo Calificación | `[elementoRef]` |
| capacidad, hito Roadmap | `['road:<familia>']` si tiene familia |
| ventana | `['road:<infra>']` |
| ensayo | `['road:<infra>/<ventana>']` si tiene ventana; si no `['road:<infra>']` |

Ruling ya tomado: los sistemas usan `req:sis/<código>` para no chocar con ids de requisito. `?ir=req:sis/…` no abre ficha en Requisitos (no es objetivo); el enlace abre el módulo.

- [ ] **Step 1: Prueba que falla** — `tests/motor/conexiones-ganchos.test.mjs`, con un `IoSimulado` montado como `proyecto()` de `tests/motor/trazas.test.mjs` y además un `requisitos.json` oficial (en `carpetaAlmacen(io, P)`, formato `M.FORMATO`) con sistemas `S` (código `SYS`) y `S1` (código `SUB`, padre `S`) y requisitos `R-1` (sistema S1) y `R-1.1` (padre R-1), y `R-2` Rechazado padre de `R-3`:

```js
test('Requisitos: requisitos y sistemas con cuelgaDe', async () => {
  const o = (await MOD.llamar('objetosTrazables', io, P)).requisitos, de = r => o.find(x => x.ref === r)?.cuelgaDe || [];
  assert.deepEqual(de('req:R-1.1').sort(), ['req:R-1']);              // sin sistema propio
  assert.deepEqual(de('req:R-1'), ['req:sis/SUB']);
  assert.deepEqual(de('req:sis/SUB'), ['req:sis/SYS']);
  assert.equal(o.find(x => x.ref === 'req:sis/SYS').tipo, 'sistema');
  assert.deepEqual(de('req:R-3'), []);                               // su padre está Rechazado
});
test('Planificación: el nodo cuelga de su padre', async () => {
  const o = (await MOD.llamar('objetosTrazables', io, P)).planificacion;
  assert.deepEqual(o.find(x => x.ref === 'plan:TAC-AIR').cuelgaDe, ['plan:TAC']);
  assert.deepEqual(o.find(x => x.ref === 'plan:TAC').cuelgaDe || [], []);
});
test('Calificación: elemento → padre o programa; requisito normativo → elemento', async () => {
  const o = (await MOD.llamar('objetosTrazables', io, P)).calificacion, de = r => o.find(x => x.ref === r)?.cuelgaDe;
  assert.deepEqual(de('cal:q1/el/s'), ['cal:q1']);
  assert.deepEqual(de('cal:q1/el/e'), ['cal:q1/el/s']);
  assert.deepEqual(de(o.find(x => x.tipo === 'requisito').ref), ['cal:q1/el/e']);
});
```

En `tests/roadmap/trazables.test.mjs`, añadir a la prueba existente: capacidad con familia → `['road:<familia>']`, ventana → `['road:<infra>']`, ensayo con ventana → `['road:<infra>/<ventana>']`.

- [ ] **Step 2:** `node --test tests/motor/conexiones-ganchos.test.mjs tests/roadmap/trazables.test.mjs` → FALLA (`cuelgaDe` undefined).
- [ ] **Step 3:** Añadir `cuelgaDe` en los cuatro ganchos según la tabla; actualizar en `app/modulos/requisitos/modulo.json` la descripción de `trazas.objetos.sistema` a `'Sistema o subsistema: req:sis/<código>'`.
- [ ] **Step 4:** Mismas pruebas → PASAN; `npm run pruebas` → todo verde (en especial `tests/motor/trazas.test.mjs` y `manifiestos.test.mjs`).
- [ ] **Step 5: Commit** — `git commit -m "Conexiones: los módulos publican de qué cuelga cada elemento trazable"`

---

### Task 2: Gancho `objetosTrazables` de Costes

**Files:**
- Modify: `app/modulos/costes/js/motor.js`
- Test: `tests/costes/trazables.test.mjs` (nuevo)

**Interfaces:**
- Consumes: resumen público de Planificación (`leerResumen` y `actividades(r)` de `app/modulos/planificacion/js/publico.js`), cada actividad `{ id, nodo, nombre, edt }`.
- Produces: `objetosTrazables(io, P) → [{ ref: 'cos:<id>', tipo: 'paquete', titulo: nombre, etiqueta: id, sub: 'Paquete de trabajo · EDT <edt>', cuelgaDe: nodo ? ['plan:<nodo>'] : [] }]`; `[]` si no hay resumen o no tiene actividades.

- [ ] **Step 1: Prueba que falla** — con un resumen de Planificación escrito en el `IoSimulado` (dos actividades, una con nodo y otra sin él) y **sin** fichero de Costes:

```js
test('Costes: paquetes desde el resumen de Planificación, sin abrir Costes', async () => {
  const o = await COS.objetosTrazables(io, P);
  assert.deepEqual(o.map(x => [x.ref, x.tipo, x.cuelgaDe]), [['cos:A1', 'paquete', ['plan:TAC']], ['cos:A2', 'paquete', []]]);
  assert.ok(o.every(x => !('bac' in x) && !/€|EUR/.test(x.sub)));
});
test('Costes: sin resumen de Planificación no hay paquetes', async () => { assert.deepEqual(await COS.objetosTrazables(vacio, P), []); });
```

- [ ] **Step 2:** `node --test tests/costes/trazables.test.mjs` → FALLA (no existe la exportación).
- [ ] **Step 3:** Implementar `objetosTrazables` en `app/modulos/costes/js/motor.js` (import dinámico del `publico.js` de Planificación, como hace V&V con el suyo).
- [ ] **Step 4:** La prueba → PASA; `npm run pruebas` verde. Comprobar que el panel Trazas de otros módulos no ofrece ahora `cos:` donde no se pide (los paneles filtran por `con`, así que no debe cambiar nada; `node --test tests/e2e/trazas.test.mjs`).
- [ ] **Step 5: Commit** — `git commit -m "Costes publica sus paquetes como objetos trazables (sin importes)"`

---

### Task 3: Modelo del grafo, impacto y reglas — `app/motor/conexiones.js`

**Files:**
- Create: `app/motor/conexiones.js` (sin DOM)
- Test: `tests/motor/conexiones.test.mjs`

**Interfaces:**
- Consumes: `MOD.leerRef`, `trazaCambiada` de `enlaces.js`; `Objeto` de Tasks 1–2; enlaces de `leerEnlaces`.
- Produces:
  - `grafo(enlaces, objetos, { ocultos = [] } = {}) → G` con `G.nodos: Map<ref, Objeto>`, `G.tipo(ref) → 'modulo:tipo' | null`, `G.vecinos(ref) → [{ ref, clase: 'traza' | 'baja' | 'sube', uid?, porRevisar: boolean }]`, `G.existe(ref) → boolean`, `G.modulosConDatos: Set<moduloId>`.
    Reglas de construcción: solo enlaces activos; quita objetos y aristas de módulos en `ocultos`; quita requisitos de Requisitos con `estado === 'Rechazado'` (y sus aristas); `cuelgaDe` da aristas `baja` (padre→hijo) y su inversa `sube`; una traza cuyo extremo no está en `nodos` (y su módulo no está oculto) se conserva con `existe(ref) === false`; `porRevisar` = `trazaCambiada({ otro, versiones }, nodos.get(otro)?.version)` para cada extremo.
  - `impacto(G, ref, { profundidad = Infinity } = {}) → [{ ref, saltos, camino: [{ ref, clase }], porRevisar, existe }]` sin el propio `ref`, ordenado por `saltos`, módulo y `ref`.
  - `REGLAS` (array) y `sinConectar(G, reglas = REGLAS) → { sueltos: [{ ref, regla }], omitidas: [reglaId] }`.

**Impacto (algoritmo que la firma no determina):** anchura con estado `(ref, bloqueado)`, donde `bloqueado` es la clase de tipo desde la que se llegó a `ref` por traza (o `null`). Desde `(N, b)`:
- traza a `M`: se salta si `G.tipo(M) === b`; si no, estado `(M, G.tipo(N))`;
- `baja` a `C`: estado `(C, null)`;
- `sube`: no se recorre;
- `M` con `existe === false`: se anota y no se expande.
Visitados por clave `ref|b`; cada `ref` se informa una vez, con su menor `saltos` y ese camino. `saltos ≤ profundidad`.

**REGLAS** (ids y textos fijos):

| id | nombre | de | con | herencia |
|---|---|---|---|---|
| `sin-verificar` | Sin verificar | `requisitos:requisito` | `['vv:actividad']` | `sube` |
| `fuera-pbs` | Fuera de la PBS | `requisitos:requisito` | `['planificacion:nodo']` | `baja` |
| `nodo-sin-requisitos` | Nodo sin requisitos | `planificacion:nodo` | `['requisitos:requisito']` | `sube` |
| `sin-evidencia` | Sin evidencia prevista | `calificacion:requisito` | `['vv:actividad']` | `sube` |
| `elemento-fuera-pbs` | Elemento fuera de la PBS | `calificacion:elemento` | `['planificacion:nodo']` | `baja` |
| `actividad-sin-objeto` | Actividad que no verifica nada | `vv:actividad` | `['requisitos:requisito', 'calificacion:requisito']` | — |
| `capacidad-sin-definir` | Capacidad sin definir | `roadmap:capacidad` | `['requisitos:requisito']` | — |

- Conectado directo: alguna traza (que exista) hacia un objeto de una clase de `con`.
- `sube`: conectado si directo, o si tiene hijos (`baja` a objetos de su misma clase) y todos están conectados (recursivo).
- `baja`: conectado si directo o si lo está algún antecesor por `sube` de su misma clase (recursivo). En Requisitos esto sigue al padre y no al sistema (otra clase).
- Recursión con memo y protección de ciclos (un nodo en curso cuenta como no conectado).
- Una regla va a `omitidas` si no hay ningún objeto de la clase `de` o ningún objeto de los módulos de `con` (`G.modulosConDatos`).

- [ ] **Step 1: Pruebas que fallan** — fixture común (objetos y enlaces escritos a mano en la prueba):

```
req:A (requisito), req:A1 (requisito, cuelgaDe [req:A, req:sis/S]), req:B (requisito), req:sis/S (sistema),
req:R (requisito, estado Rechazado), vv:T1, plan:P, plan:P1 (cuelgaDe [plan:P]),
cal:q (programa), cal:q/el/e (elemento, cuelgaDe [cal:q]), cal:q/b1 (requisito, cuelgaDe [cal:q/el/e]), cos:K (paquete, cuelgaDe [plan:P1])
trazas activas: req:A–vv:T1, req:B–vv:T1, vv:T1–cal:q/b1, req:A–plan:P, cal:q/el/e–plan:P, req:B–vv:BORRADO, req:R–plan:P1
traza retirada: req:B–plan:P
```

```js
test('impacto: trazas en los dos sentidos, cuelga solo hacia abajo y regla de parada', () => {
  const r = impacto(grafo(E, O), 'req:A'), s = Object.fromEntries(r.map(x => [x.ref, x.saltos]));
  assert.deepEqual(s, { 'req:A1': 1, 'vv:T1': 1, 'plan:P': 1, 'plan:P1': 2, 'cal:q/b1': 2, 'cal:q/el/e': 2, 'cos:K': 3 });
  assert.ok(!('req:B' in s), 'desde T1 no se vuelve a requisitos'); assert.ok(!('req:sis/S' in s), 'no sube');
  assert.deepEqual(r.find(x => x.ref === 'cal:q/b1').camino.map(c => c.ref), ['req:A', 'vv:T1', 'cal:q/b1']);
});
test('impacto: un sistema afecta a lo que cuelga de él', () => { assert.ok(impacto(grafo(E, O), 'req:sis/S').some(x => x.ref === 'req:A1')); });
test('impacto: profundidad', () => { assert.ok(impacto(grafo(E, O), 'req:A', { profundidad: 1 }).every(x => x.saltos === 1)); });
test('impacto: objeto borrado se informa y no se expande', () => {
  const x = impacto(grafo(E, O), 'req:B').find(x => x.ref === 'vv:BORRADO'); assert.equal(x.existe, false);
});
test('grafo: ocultos quita Costes; Rechazado fuera; trazas retiradas fuera', () => {
  const G = grafo(E, O, { ocultos: ['costes'] });
  assert.ok(!impacto(G, 'req:A').some(x => x.ref.startsWith('cos:'))); assert.equal(G.existe('req:R'), false);
  assert.ok(!G.vecinos('req:B').some(v => v.ref === 'plan:P'));
});
test('grafo: porRevisar si el otro extremo cambió de versión', () => { /* traza con versiones {'req:A':'rev 1'} y req:A en 'rev 2' → porRevisar true en el impacto desde vv:T1 */ });
test('impacto: ciclo en cuelga termina', () => { /* plan:X cuelgaDe [plan:Y], plan:Y cuelgaDe [plan:X] → impacto(plan:X) devuelve plan:Y y termina */ });
test('sinConectar: herencias y omitidas', () => {
  const { sueltos, omitidas } = sinConectar(grafo(E, O)), de = id => sueltos.filter(s => s.regla === id).map(s => s.ref).sort();
  assert.deepEqual(de('fuera-pbs'), ['req:B']);          // req:A1 hereda de req:A (baja)
  assert.deepEqual(de('sin-verificar'), ['req:A1']);     // req:A tiene traza directa con T1; A1 no
  assert.deepEqual(de('nodo-sin-requisitos'), ['plan:P1']);
  assert.deepEqual(de('elemento-fuera-pbs'), []);
  assert.deepEqual(de('sin-evidencia'), []);
  assert.ok(omitidas.includes('capacidad-sin-definir'));  // no hay Roadmap
});
test('sinConectar: sube, un padre con todos los hijos verificados cuenta como verificado', () => { /* req:H con hijos H1,H2 trazados a vv:T1 → req:H no sale en sin-verificar */ });
test('sinConectar: sin datos de V&V se omiten sus reglas', () => { /* objetos sin vv:* → omitidas incluye sin-verificar, sin-evidencia y actividad-sin-objeto */ });
test('rendimiento: 1.000 elementos y 3.000 trazas en menos de 300 ms', () => { /* generar sintético con jerarquías; medir grafo+impacto(primer req)+sinConectar con performance.now() */ });
```

(Los comentarios `/* … */` dicen el fixture y la aserción exacta; el implementador los escribe.)

- [ ] **Step 2:** `node --test tests/motor/conexiones.test.mjs` → FALLA (módulo inexistente).
- [ ] **Step 3:** Implementar `grafo`, `impacto`, `REGLAS`, `sinConectar` en `app/motor/conexiones.js`.
- [ ] **Step 4:** La prueba → PASA; `npm run pruebas` verde.
- [ ] **Step 5: Commit** — `git commit -m "Motor: grafo de conexiones del proyecto, impacto de un cambio y reglas de sin conectar"`

---

### Task 4: `leerEnlaces` en paralelo por lotes

**Files:**
- Modify: `app/motor/enlaces.js` (`leerEnlaces`)
- Test: `tests/motor/trazas.test.mjs`

**Interfaces:**
- Produces: misma firma y mismo resultado que hoy (`leerEnlaces(io, P) → Promise<Enlace[]>` ordenados por `ts`, con `baja` y `activo`); lee los ficheros en lotes de 32 con `Promise.all`.

- [ ] **Step 1: Pruebas que fallan**

```js
test('leerEnlaces lee en paralelo por lotes y conserva el resultado', async () => {
  // io envuelto que cuenta lecturas simultáneas; 70 enlaces, 5 retirados, 1 fichero corrupto
  assert.ok(maxSimultaneas > 1 && maxSimultaneas <= 32);
  assert.equal(r.length, 69); assert.equal(r.filter(e => !e.activo).length, 5);
  assert.deepEqual(r.map(e => e.ts), [...r.map(e => e.ts)].sort());
});
```

- [ ] **Step 2:** `node --test tests/motor/trazas.test.mjs` → FALLA (`maxSimultaneas === 1`).
- [ ] **Step 3:** Reescribir la lectura de `leerEnlaces` por lotes de 32 (primero bajas, luego enlaces, como ahora).
- [ ] **Step 4:** `npm run pruebas` verde; `node --test tests/e2e/trazas.test.mjs tests/e2e/vv-sincronizacion.test.mjs tests/e2e/sincronizacion.test.mjs` verde.
- [ ] **Step 5: Commit** — `git commit -m "Enlaces: lectura en paralelo por lotes"`

---

### Task 5: Página Conexiones

**Files:**
- Create: `app/conexiones.html` (copia la estructura de `app/usuarios.html`: CSP, fuentes, `motor/comun.css`, `motor/interfaz/interfaz.css`, cabecera con `#proj`, `#sesion`, `#volver`), `app/motor/v-conexiones.js`
- Modify: `app/motor/interfaz/trazas.js` (exportar `datosTrazas(io, P, forzar)`: la actual `datos`, renombrada, y uso interno actualizado)
- Modify: `app/motor/inicio.js` (botón `#p-conex` «Conexiones» junto a `#p-diag`, visible si hay `X.P`; navega a `conexiones.html`)
- Test: `tests/e2e/conexiones.test.mjs`

**Interfaces:**
- Consumes: `grafo`, `impacto`, `sinConectar`, `REGLAS` (Task 3); `datosTrazas` → `{ enlaces, objetos: Map }`; `abrirBuscador` (`interfaz/buscador.js`); `MOD.urlRef(ref, '')`, `MOD.nombre`; `PR.abrirIo`, `PR.identidad`, `PR.carpetaProyecto`, `PR.asegurarDemo`, `PR.leerRegistro`, `PR.accesoModulo` (arranque como `v-usuarios.js`).
- Produces (selectores que usa el e2e):
  - pestañas `button#tab-impacto`, `button#tab-sueltos` (`aria-selected`);
  - Impacto: `#elegir` (abre el buscador), `#origen` (elemento elegido), `select#prof` (`1`, `2`, `3`, `todo`; por defecto `todo`), `select#fmod-imp`, `#impacto-lista section[data-saltos] li[data-ref]` (cada fila: módulo, etiqueta enlazada a `MOD.urlRef`, título, «← <ref anterior> por traza|cuelga», marca `.por-revisar` y `.no-existe`), `svg#impacto-svg`;
  - Sin conectar: recuentos `#sueltos-resumen [data-regla]`, `select#fmod-suel`, `select#fregla`, `table#sueltos tbody tr[data-ref][data-regla]`, nota `#omitidas` con las reglas omitidas y por qué, `button#exportar-csv`.
- `?ref=<referencia>` abre directamente el impacto de ese elemento.
- CSV: `Módulo;Referencia;Elemento;Regla`, BOM UTF-8, `;`, `\r\n` (como `app/modulos/costes/js/exportar.js`); nombre `conexiones-sin-conectar.csv`.
- SVG del entorno: origen en el centro, anillos para saltos 1 y 2, como mucho 40 nodos; lo que no cabe se agrupa en un nodo por módulo «+N en <Módulo>». Traza: línea continua; cuelga: discontinua; por revisar: color de aviso del motor. Cada nodo es un enlace a su ficha. Todo texto con `esc`.
- Costes oculto: `ocultos = PR.accesoModulo(R, ident.cuenta, 'costes') === 'no' ? ['costes'] : []`.

- [ ] **Step 1: e2e que falla** — `tests/e2e/conexiones.test.mjs` (proyecto de demostración; preparar la PBS con `page.modulo(3, 6000)` como `roadmap-trazas.test.mjs`):

```js
test('Conexiones: impacto de un requisito con hijos y trazas', async () => {
  // elegir por ?ref= un requisito de la demo con hijos y con alguna traza (buscarlo con conexiones.js en page.evaluate)
  await page.ir('conexiones.html?ref=' + encodeURIComponent(ref), 4000);
  assert.ok(await page.locator('#impacto-lista section[data-saltos="1"] li').count() > 0);
  assert.ok(await page.locator('#impacto-lista li[data-ref^="req:"]').count() > 0, 'salen sus hijos');
  assert.ok(await page.locator('svg#impacto-svg g[data-ref]').count() <= 41);
  await page.selectOption('#prof', '1'); assert.equal(await page.locator('#impacto-lista section[data-saltos="2"]').count(), 0);
  assert.deepEqual(erroresReales(page), []);
});
test('Conexiones: sin conectar, filtros, CSV y enlace a la ficha', async () => {
  await page.click('#tab-sueltos');
  assert.ok(await page.locator('table#sueltos tbody tr').count() > 0);
  // filtro por regla deja solo esa regla; CSV descargado empieza por BOM y cabecera exacta
  // clic en el enlace de la primera fila abre modulos/<m>/index.html?ir=<ref codificada>
});
test('Conexiones: sin acceso a Costes no aparece ningún cos:', async () => { /* identidad demo sin rol en Costes; ni en lista, ni SVG, ni tabla */ });
test('Inicio: el botón Conexiones abre la página', async () => { /* #p-conex → conexiones.html */ });
```

- [ ] **Step 2:** `node --test tests/e2e/conexiones.test.mjs` → FALLA (página inexistente).
- [ ] **Step 3:** Exportar `datosTrazas` en `interfaz/trazas.js`; crear `conexiones.html` y `v-conexiones.js`; botón en `inicio.js`; `python3 herramientas/aplicar-csp.py` sobre la página.
- [ ] **Step 4:** e2e → PASA; `node --test tests/e2e/trazas.test.mjs tests/e2e/modulos.test.mjs` verde; `python3 herramientas/aplicar-csp.py --comprobar` OK; a 1400 px y a 390 px la página no tiene desplazamiento horizontal (comprobación en la prueba con `document.documentElement.scrollWidth <= innerWidth`).
- [ ] **Step 5: Commit** — `git commit -m "Página Conexiones: impacto de un cambio y elementos sin conectar"`

---

### Task 6: Documentación y cierre

**Files:**
- Modify: `docs/manual-usuario.md` (sección 10, trazas: Conexiones, regla de parada, reglas y herencias, Costes con acceso)
- Modify: `docs/manuales/requisitos.md`, `planificacion.md`, `calificacion.md`, `roadmap.md`, `costes.md` (qué publica cada uno en `cuelgaDe`; Costes: sus paquetes son trazables)
- Modify: `CAMBIOS.md` («Sin publicar»)
- Modify: `docs/superpowers/specs/2026-12-07-conexiones-proyecto-design.md` (estado: implementado)

- [ ] **Step 1:** Escribir la documentación.
- [ ] **Step 2:** `python3 herramientas/manuales.py` y luego `python3 herramientas/manuales.py --comprobar` → OK.
- [ ] **Step 3:** `npm run pruebas` verde; `npm run e2e` en segundo plano → verde.
- [ ] **Step 4: Commit y push** — `git commit -m "Conexiones: documentación"` y `git push -q origin main`.
