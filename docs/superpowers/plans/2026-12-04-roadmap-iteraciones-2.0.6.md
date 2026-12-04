# Roadmap 2.0.6 · Hitos, ventanas y decisiones de iteración · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** que Roadmap calcule, solo con los datos previstos de su propio escenario, si cada hito entra en su fecha.
Las causas son las ventanas de las infraestructuras, los ensayos que se hacen en ellas, el estado de los nodos y los
hitos requeridos. Si un hito no entra, el Responsable registra una decisión de iteración.

**Arquitectura:**
- Un módulo puro `js/iteraciones.js` (ESM, sin DOM) hace la migración, la evaluación, las novedades, las decisiones y
  los movimientos de ventana. Lo prueba `node --test`.
- `js/app.js` lo publica en `window.ITERACIONES` antes de arrancar SinerMap.
- SinerMap (`js/sinermap.js`, script clásico) aporta:
  - tablas nuevas en `SCHEMA` y en `SEED`;
  - la migración al cargar;
  - el paso 8 de `_compute`;
  - la vista **Iteraciones** y las ventanas en la vista Infraestructura.
- Las decisiones, lo revisado y los movimientos de ventana se guardan en `roadmap.json` › `iteracion`, fuera del
  escenario.

**Tecnología:** JavaScript ESM sin dependencias, `node:test`, Playwright (`tests/e2e`).

**Diseño:** `docs/superpowers/specs/2026-12-04-roadmap-hitos-ventanas-design.md` (aquí solo la entrega 1).

## Restricciones globales

- Rama `main`, línea 2.0.x. Al terminar: `node herramientas/subir-version.mjs` → **2.0.6**, con la entrada en
  `CAMBIOS.md` › «Sin publicar».
- Textos de la interfaz en español, con el estilo de Vértice (sin «por favor», etiquetas con mayúscula inicial solo en la
  primera palabra).
- Roadmap sigue **sin costes**: ninguna columna ni texto con coste o €. La prueba e2e de `tests/e2e/roadmap.test.mjs`
  lo comprueba en todas las vistas, y habrá que añadir `iteraciones` a su lista.
- Lo calculado no se guarda. En `roadmap.json` solo se guardan el escenario y `iteracion` (`decisiones`, `revisado`,
  `movimientos`).
- Los datos reales (PBS, V&V, Calificación) **no** entran en esta entrega. Todo es `origen: 'previsto'`.
- Pruebas: `npm run pruebas` y `npm run e2e`, esta última en segundo plano con un tiempo límite de 3600000 ms.
  Si cambian los manuales: `python3 herramientas/manuales.py`.
- Nunca se fuerza un push. No se compilan instaladores.

## Puntos de revisión

1. **Escenario guardado antes de 2.0.6** (sin `ventanas` ni `ensayos`). `validate` exige todas las tablas, así que sin
   migración el escenario se rechaza y se carga la demostración. La migración tiene que ir antes de validar (prueba en
   la tarea 1 y en la e2e de la tarea 4).
2. **Ventana con `fin < inicio`, hito que se requiere a sí mismo o ciclo en `requiere`**: error de validación legible,
   sin que se cuelgue el cálculo (tarea 3).
3. **Ensayo cuya infraestructura no tiene ventanas, o todas están canceladas**: el hito queda en «no entra» con la causa
   «sin ventana», sin excepción (tarea 1).
4. **Revisor o solo lectura**: no ve los botones de decisión ni de mover ventana, y si llama a la acción no se guarda
   nada (tarea 4).
5. **Reiniciar simulación** no deshace las ventanas movidas, las decisiones ni lo revisado (tarea 3).

---

## Mapa de ficheros

| Fichero | Cambio |
|---|---|
| `app/modulos/roadmap/js/iteraciones.js` | **Nuevo.** Lógica pura (tareas 1 y 2) |
| `tests/roadmap/iteraciones.test.mjs` | **Nuevo.** Pruebas de lógica |
| `tests/roadmap/trazables.test.mjs` | **Nuevo.** Objetos enlazables nuevos |
| `package.json` | `pruebas` incluye `tests/roadmap/*.test.mjs` |
| `app/modulos/roadmap/js/sinermap.js` | Esquema, demostración, migración, validación, paso 8, vista Iteraciones, ventanas en Infraestructura, acciones |
| `app/modulos/roadmap/js/app.js` | `window.ITERACIONES`, `puedeDecidir`, leer y guardar `iteracion` |
| `app/modulos/roadmap/js/publico.js` | `documentoVacio()` con `iteracion` |
| `app/modulos/roadmap/js/motor.js` | `objetosTrazables` añade infraestructura, ventana, hito y ensayo |
| `app/modulos/roadmap/index.html` | Pestaña «Iteraciones» |
| `tests/e2e/roadmap-iteraciones.test.mjs` | **Nuevo** |
| `tests/e2e/roadmap.test.mjs` | Añadir `iteraciones` a la comprobación de que no hay costes |
| `docs/manuales/roadmap.md`, `CAMBIOS.md`, `app/manuales/` | Documentación (tarea 5) |

---

### Tarea 1: Migración y evaluación (`iteraciones.js`)

**Ficheros:**
- Crear `app/modulos/roadmap/js/iteraciones.js`.
- Crear `tests/roadmap/iteraciones.test.mjs`.
- Modificar `package.json` (`"pruebas"` añade `tests/roadmap/*.test.mjs`).

**Interfaces que produce:**

```js
export const TIPOS_HITO = ['demostrador','IOC','bloque','mejora','FOC','calificacion-componente','calificacion-sistema'];
export const ESTADOS_VENTANA = ['prevista','confirmada','cancelada'];
export const TIPOS_ENSAYO = ['desarrollo','calificacion','sistema'];
export function iteracionVacia()            // → { decisiones: [], revisado: {}, movimientos: [] }
export function migrarEscenario(ds)         // muta ds; → true si cambió algo
export function evaluar(ds, ctx)            // → Evaluacion (abajo)
export function huella(h)                   // h = Evaluacion.hitos[id] → string
export function novedades(ev, revisado)     // → ids de hito, en el orden de ds.incrementos
```

`ctx = { hoy, margenMeses, mesesPorTRL, retrasoNodo = {}, retrasoInfra = {}, bloqueosHito = {} }`. Las fechas van en
formato `AAAA-MM-DD`.

```js
Evaluacion = {
  hitos:   { [id]: { estado: 'cumplido'|'entra'|'riesgo'|'no-entra', fechaPosible, causas: [{ clave, texto, fecha }], origen: 'previsto' } },
  ensayos: { [id]: { infra, ventana: id|null, inicio: fecha|null, fin: fecha|null, perdidas: [{ ventana, motivo: 'no-listo'|'llena' }] } }
}
```

**Reglas** (las que la firma y las pruebas no fijan por sí solas):

- **Migración:**
  - Si falta `ds.ventanas`, se crea una ventana por infraestructura:
    `{ infra, id:'V1', inicioPlan: fechaDisponible, finPlan: fechaDisponible + duracionMeses, inicio: inicioPlan, fin: finPlan, estado:'confirmada', paralelos:1 }`.
  - `retrasoMeses` **no** se suma: es simulación, y en la evaluación entra por `ctx.retrasoInfra`. Esto se aparta de lo
    que dice el diseño, para no contarlo dos veces.
  - Si falta `ds.ensayos`, se crea vacía.
- **Fechas:** funciones propias `sumarMeses(f, n)` (mismo comportamiento que `D.add` de SinerMap, que ajusta al último
  día del mes), `sumarDias(f, n)` y `meses(a, b) = días / 30.4375`.
- **Componente listo** (nodo `n`, TRL objetivo `t`):
  - `n.fechaLista` si existe; si no, `hoy + max(0, t − n.trl) × mesesPorTRL` meses;
  - después, `+ retrasoNodo[n.id]` meses;
  - nunca antes de `hoy`.
  - El TRL objetivo de un hito es el `trlRequerido` de su familia. El de un ensayo es el máximo `trlRequerido` de las
    familias que dependen de su nodo (tabla `dependencias`), o 6 si no hay ninguna.
- **Colocar ensayos:**
  - **Orden:** inicio más temprano (componente listo de su nodo, u `hoy` si no tiene nodo); a igualdad, la menor `fecha`
    de los hitos que lo usan; a igualdad, el id.
  - **Ventanas candidatas:** las de su infraestructura no canceladas, desplazadas `retrasoInfra[infra]` meses y
    ordenadas por inicio.
  - Cada ventana tiene `paralelos` carriles con su «libre desde». En cada ventana, el carril elegido es el que queda
    libre antes, y el inicio es `max(inicio más temprano, inicio de la ventana, libre desde de ese carril)`.
  - **Cabe** si `inicio + duracionSemanas×7 días ≤ fin de la ventana`.
  - Cuando no cabe, la ventana se apunta en `perdidas`:
    - `'no-listo'` si la ventana termina antes de `inicio más temprano + duración`;
    - `'llena'` en el resto de casos.
  - Si no cabe en ninguna, `ventana: null`.
- **Hitos:**
  - Se recorren en orden topológico de `requiere`.
  - `fechaPosible = max(hoy, componente listo de h.nodos y de h.nodo, fin de h.ensayos, fechaPosible de h.requiere)`.
  - **Bloqueante** si:
    - algún ensayo suyo no tiene ventana;
    - algún hito requerido es bloqueante;
    - o `bloqueosHito[h.id]` no está vacío.
  - **Estado:**
    - `cumplido` si `h.fecha ≤ hoy` y `fechaPosible ≤ h.fecha` y no es bloqueante;
    - si no, `no-entra` si es bloqueante o `fechaPosible > h.fecha`;
    - si no, `riesgo` si `meses(fechaPosible, h.fecha) < margenMeses`;
    - si no, `entra`.
- **Causas:** solo los factores cuya fecha es posterior a `h.fecha − margenMeses` y todos los bloqueantes, de la fecha
  más tardía a la más temprana. Las claves son estables y no llevan fechas:
  - `nodo:<id>` · «N-EOIR listo el 2028-11-30 (TRL 5→6, estimación)» o «… (fecha estimada)»;
  - `ensayo:<id>` · «E-7 en la ventana V2 de INF-SJV, fin 2029-04-10». Si perdió ventanas, se añade «; pierde V1 (no
    está listo)» o «; pierde V1 (llena)»;
  - `sinventana:<ensayo>` · «E-7 no cabe en ninguna ventana de INF-SJV»;
  - `requiere:<hito>` · «Requiere Q-SQ (no entra)» o «Requiere Q-SQ, posible el 2029-02-01»;
  - `bloqueo:<n>` · el texto de `bloqueosHito`.
- **Huella:** `estado + '|' + claves de las causas ordenadas, unidas por coma`.
- **Novedades:**
  - un hito sin entrada en `revisado` es novedad solo si su estado es `riesgo` o `no-entra`;
  - un hito con entrada es novedad si `huella ≠ revisado[id]`.

- [ ] **Paso 1: Pruebas que fallan.** En `tests/roadmap/iteraciones.test.mjs`, con un constructor de escenario mínimo
  `esc({...})`: dos familias (`trlRequerido` 6), nodos `N-A` (TRL 6) y `N-B` (TRL 5), una infraestructura `INF-1` y
  tablas vacías del resto. Con `ctx = { hoy:'2027-01-01', margenMeses:1, mesesPorTRL:12 }`:
  - `migra infraestructuras a V1 sin sumar el retraso`: infraestructura `fechaDisponible '2027-03-01'`,
    `duracionMeses 3`, `retrasoMeses 2` → `ventanas[0]` es
    `{infra:'INF-1',id:'V1',inicioPlan:'2027-03-01',finPlan:'2027-06-01',inicio:'2027-03-01',fin:'2027-06-01',estado:'confirmada',paralelos:1}`;
    `ensayos` vale `[]`; `migrarEscenario` devuelve `true` y la segunda vez `false`.
  - `ensayo que cabe en V1: el hito entra`: ventana V1 de `2027-03-01` a `2027-06-01`, ensayo `E-1` (`N-A`, 4 semanas) y
    hito `H-1` con fecha `2027-12-31` y `ensayos:['E-1']` → `ensayos['E-1']` vale
    `{ventana:'V1',inicio:'2027-03-01',fin:'2027-03-29',…}` y `hitos['H-1'].estado` es `'entra'`.
  - `pierde V1 por no estar listo y pasa a V2`: `E-1` sobre `N-B` (listo `2028-01-01`); ventanas V1 (2027-03-01 a
    2027-06-01) y V2 (2028-02-01 a 2028-05-01); hito con fecha `2028-01-31` → ventana `'V2'`, `perdidas` vale
    `[{ventana:'V1',motivo:'no-listo'}]`, estado `'no-entra'`, y alguna causa tiene la clave `'ensayo:E-1'` y un texto que
    incluye `'pierde V1'`.
  - `ventana llena con paralelos 1`: dos ensayos de 10 semanas en V1 (2027-03-01 a 2027-06-01) → el segundo tiene
    `perdidas[0].motivo === 'llena'` y `ventana === null` si no hay más ventanas.
  - `sin ventanas o todas canceladas: no entra con causa sin ventana`: ninguna excepción, estado `'no-entra'` y causa con
    la clave `'sinventana:E-1'`.
  - `retrasoInfra desplaza las ventanas`: `retrasoInfra:{'INF-1':2}` → `E-1` empieza el `'2027-05-01'`.
  - `riesgo dentro del margen y cumplido en el pasado`: hito cuya `fechaPosible` cae 15 días antes de su fecha →
    `'riesgo'`; hito con `fecha '2026-12-01'` sin nada que lo retrase → `'cumplido'`.
  - `previsto por TRL y por fechaLista`: hito con `nodos:['N-B']` → `fechaPosible '2028-01-01'`; con
    `N-B.fechaLista '2027-04-15'` → `'2027-04-15'`; con `retrasoNodo:{'N-B':3}` → `'2027-07-15'`.
  - `hito que requiere otro hereda su fecha y su bloqueo`: `H-2` con `requiere:['H-1']`, y `H-1` sin ventana → `H-2` es
    `'no-entra'` con causa `'requiere:H-1'`.
  - `bloqueosHito bloquea`: `{'H-1':['CAP bajo umbral']}` → `'no-entra'` con causa `'bloqueo:0'`.
  - `huella y novedades`: un hito en riesgo sin revisar → `novedades` lo incluye; con `revisado[id] = huella(h)` → no;
    al cambiar a `no-entra` → vuelve a incluirse; un hito que entra y no está revisado no se incluye.
- [ ] **Paso 2:** `npm run pruebas` → FALLAN porque falta `iteraciones.js` (y `package.json` aún no incluye
  `tests/roadmap`: añádelo primero).
- [ ] **Paso 3:** implementar las funciones de la interfaz de la tarea 1 en `iteraciones.js`, con las reglas de arriba.
- [ ] **Paso 4:** `npm run pruebas` → todas pasan.
- [ ] **Paso 5:** commit «Roadmap: evaluación de hitos por ventanas de oportunidad (lógica)».

### Tarea 2: Decisiones de iteración y movimientos de ventana

**Ficheros:** modificar `app/modulos/roadmap/js/iteraciones.js` y `tests/roadmap/iteraciones.test.mjs`.

**Interfaces que produce:**

```js
export const ACCIONES = ['pasar','mantener','sacar','replanificar'];
export function elementosDe(hito)                 // → [{ tipo:'capacidad'|'nodo'|'ensayo', id }] (de capacidades, nodos y ensayos)
export function aplicarDecision(ds, dec)          // muta ds.incrementos; lanza Error con mensaje en español si no es válida
//   dec = { hito, accion, elemento?: {tipo,id}, destino?: hitoId, fecha?: 'AAAA-MM-DD', motivo }
export function moverVentana(ds, { infra, ventana, inicio, fin, estado })  // muta la fila; → { de:{inicio,fin,estado}, a:{inicio,fin,estado} }
```

**Reglas:**

- `motivo` es obligatorio (sin espacios sobrantes) en todas las acciones: si falta, «Indica el motivo de la decisión».
- `pasar`:
  - `elemento` tiene que estar en el hito;
  - `destino` tiene que ser otro hito de la **misma familia** con `fecha` posterior. Si no, «El destino tiene que ser un
    hito posterior de la misma familia»;
  - quita el elemento de la lista que corresponda (`capacidades`, `nodos` o `ensayos`) y lo añade al destino, sin
    duplicarlo.
- `sacar`: quita el elemento.
- `mantener`: no cambia nada.
- `replanificar`: `fecha` válida y distinta de la actual → `h.fecha = fecha`.
  - Es una decisión mía, añadida a las tres del diseño: la necesitan los hitos de calificación, que no tienen
    capacidades que mover.
- `moverVentana`:
  - «La ventana no existe» si no se encuentra;
  - «El fin de la ventana no puede ser anterior al inicio» si `fin < inicio`;
  - `estado` tiene que estar en `ESTADOS_VENTANA`;
  - no cambia `inicioPlan` ni `finPlan`.

- [ ] **Paso 1: Pruebas que fallan:**
  - `pasar mueve la capacidad al hito posterior de la familia`;
  - `pasar a otra familia o a un hito anterior lanza error`;
  - `sacar quita el ensayo`;
  - `mantener no cambia el escenario` (comparar el JSON antes y después);
  - `replanificar cambia la fecha y exige motivo`;
  - `moverVentana devuelve de/a y conserva el plan`;
  - `moverVentana con fin anterior al inicio lanza error`.
- [ ] **Paso 2:** `npm run pruebas` → FALLAN.
- [ ] **Paso 3:** implementar las funciones de la interfaz de la tarea 2.
- [ ] **Paso 4:** `npm run pruebas` → pasan.
- [ ] **Paso 5:** commit «Roadmap: decisiones de iteración y movimiento de ventanas (lógica)».

### Tarea 3: Datos en SinerMap, guardado de `iteracion` y objetos enlazables

**Ficheros:**
- Modificar `sinermap.js`, `app.js`, `publico.js` y `motor.js`.
- Crear `tests/roadmap/trazables.test.mjs`.

**Usa:** la tarea 1 (`migrarEscenario`, `evaluar`, `huella`, `novedades`, `iteracionVacia`), por `window.ITERACIONES`.

**Produce, para la tarea 4:**
- `S.m.it` (Evaluacion o `null`);
- `S.it` (`{decisiones, revisado, movimientos}`);
- `S.novedades()` → ids;
- los métodos `S.moverVentana(...)`, `S.decidir(...)` y `S.marcarRevisado(id)`;
- `window.ROADMAP.puedeDecidir()`;
- `window.ROADMAP.guardarIteracion(it)`.

**Cambios:**

- **`SCHEMA`:**
  - `nodos` añade `col('evolucionaDe','ref',0,'nodos','evolución de otro nodo')` y
    `col('fechaLista','date',0,null,'estimación; vacío = por TRL')`.
  - `incrementos`:
    - `tipo` pasa a usar `TIPOS_HITO`, copiado como literal: SinerMap es un script clásico y no puede importar;
    - añade `col('nodo','ref',0,'nodos','componente que se califica')`, `col('requiere','list',0,'incrementos','hitos
      que tienen que cumplirse antes')` y `col('ensayos','list',0,'ensayos','ensayos necesarios')`;
    - el título visible de la tabla pasa a «Hitos (incrementos)».
  - Tabla nueva `ventanas`, con `pk ['infra','id']`: `infra` (ref infraestructuras, obligatorio), `id`, `inicioPlan`,
    `finPlan`, `inicio`, `fin` (fechas obligatorias), `estado` (enum `ESTADOS_VENTANA`) y `paralelos` (entero).
  - Tabla nueva `ensayos`, con `pk ['id']`: `id`, `nombre`, `infra` (ref, obligatorio), `nodo` (ref), `duracionSemanas`
    (entero, obligatorio) y `tipo` (enum `TIPOS_ENSAYO`).
  - Añadir a `DOC` las descripciones de las columnas nuevas. Con eso funcionan las plantillas CSV y la ayuda de Datos.
- **`validate`:**
  - `fin ≥ inicio` y `finPlan ≥ inicioPlan` en ventanas;
  - `paralelos ≥ 1` cuando tiene valor;
  - `duracionSemanas ≥ 1`;
  - un hito no puede requerirse a sí mismo;
  - ciclo en `requiere` → «Ciclo en los hitos requeridos: A → B → A», con un recorrido como el de `topo`.
- **`SEED`:**
  - pasa las infraestructuras por la migración (todas con V1) y añade
    `{infra:'INF-SJV',id:'V2',inicioPlan:'2028-04-01',finPlan:'2028-08-01',inicio:'2028-04-01',fin:'2028-08-01',estado:'prevista',paralelos:1}`;
  - ensayos:
    - `E-INS-Q` («Calificación ambiental INS», `INF-SIL`, `N-INS`, 8 semanas, calificacion);
    - `E-EOIR` («Ensayo en vuelo del buscador», `INF-SJV`, `N-EOIR`, 6 semanas, desarrollo);
    - `E-SQ-VUELO` («Campaña de calificación SQUALL», `INF-SJV`, sin nodo, 10 semanas, sistema);
  - hitos:
    - `Q-INS` (`F-SQUALL`, «INS calificada», calificacion-componente, `2028-04-30`, nodo `N-INS`, ensayos `['E-INS-Q']`);
    - `Q-SQ` (`F-SQUALL`, «SQUALL calificado», calificacion-sistema, `2029-03-31`, requiere `['Q-INS']`, ensayos
      `['E-SQ-VUELO']`);
    - `INC-SQ-1` añade requiere `['Q-SQ']` y ensayos `['E-EOIR']`;
  - el resto de hitos con `requiere:[]` y `ensayos:[]`.
  - Las tablas tienen que quedar válidas con `validate` (la e2e lo comprueba al arrancar sin avisos de rechazo).
- **`Store.constructor`:** justo después de la migración de `incrementos` que ya existe y **antes** de validar:
  `if (saved?.data && window.ITERACIONES?.migrarEscenario(saved.data)) this.push('info','Añadidas las ventanas de las infraestructuras (V1) y la tabla de ensayos.')`.
  Además, `this.it = boot?.rec?.it || window.ITERACIONES?.iteracionVacia() || {decisiones:[],revisado:{},movimientos:[]}`.
- **`_compute` paso 8**, después del paso 7:
  - `bloqueosHito[inc.id]` recoge:
    - las capacidades del hito en estado `CRITICA` («<corto> bajo umbral»);
    - las decisiones de su familia en `INVIABLE` o `CRITICA` («<id>: sin ruta viable»).
  - `retrasoNodo[n.id] = N.get(id).retraso` (fallo simulado).
  - `retrasoInfra[i.id] = i.retrasoMeses || 0`.
  - `this.m.it = window.ITERACIONES ? window.ITERACIONES.evaluar(ds, { hoy, margenMeses: MR, mesesPorTRL: +M.mesesPorTRL || 18, retrasoNodo, retrasoInfra, bloqueosHito }) : null`.
- **Métodos de `Store`:**
  - `novedades()` → `window.ITERACIONES.novedades(this.m.it, this.it.revisado)`, o `[]`.
  - `moverVentana(infra, ventana, {inicio, fin, estado, motivo})`:
    - exige `puedeEditar` y motivo;
    - llama a `ITERACIONES.moverVentana`;
    - añade `{ts, por, infra, ventana, de, a, motivo}` a `this.it.movimientos`;
    - registra en el log «INF-SJV · V1 movida: 01/04/2028–01/08/2028 → … (motivo)» con nivel `warn`;
    - llama a `commit()` y `guardarIteracion()`.
  - `decidir(dec)`:
    - exige `puedeDecidir`;
    - llama a `ITERACIONES.aplicarDecision(this.data, dec)`;
    - `compute()`;
    - añade `{id:'DI-'+Date.now().toString(36), ...dec, por, ts, huella}` a `this.it.decisiones` y guarda
      `this.it.revisado[dec.hito] = huella` actual;
    - log, `save()`, `render()` y `guardarIteracion()`.
  - `marcarRevisado(id)` (exige `puedeDecidir`): guarda en `revisado` la huella actual y llama a `guardarIteracion()`.
  - `guardarIteracion()`: `window.ROADMAP?.puedeEditar() && window.ROADMAP.guardarIteracion(this.it)`, y si falla,
    toast «No se pudo guardar: …».
  - `por` = `window.ROADMAP?.nombre?.()` o `''`.
  - Fuera de Vértice (sin puente) todo funciona en memoria.
  - `resetSim` **no** toca `ventanas`, `ensayos`, `incrementos` ni `this.it`. Ya es así; la prueba lo confirma.
- **`app.js`:**
  - `import * as ITER from './iteraciones.js'`;
  - `window.ITERACIONES = ITER` antes de `arrancarSinerMap`;
  - `puedeDecidir = () => roles().some(r => ['admin','resp'].includes(r))`;
  - `window.ROADMAP.puedeDecidir` y `window.ROADMAP.nombre`;
  - `leer()` devuelve además `it: d.iteracion || ITER.iteracionVacia()`;
  - `guardarIteracion(it)` → `guardar(io, P, ident, d => { d.iteracion = it; })`, actualizando `X.rev`.
- **`publico.js`:** `documentoVacio()` incluye `iteracion: { decisiones: [], revisado: {}, movimientos: [] }`.
- **`motor.js` › `objetosTrazables`** añade:
  - `road:<infra.id>` (tipo `infraestructura`, sub `Infraestructura · <ubicación>`);
  - `road:<infra>/<ventana>` (tipo `ventana`, sub `Ventana · <inicio> → <fin> · <estado>`);
  - `road:<hito.id>` (tipo `hito`, sub `Hito · <tipo> · <fecha>`);
  - `road:<ensayo.id>` (tipo `ensayo`, sub `Ensayo previsto · <infra>`).
  - Si el escenario no tiene ventanas, se llama a `migrarEscenario` sobre una copia para calcularlas.
- **`tests/roadmap/trazables.test.mjs`:** con `IoSimulado` y `KvMemoria` (como `tests/motor/proveedores.test.mjs`),
  guardar con `publico.guardar` un escenario con una infraestructura sin ventanas, un hito y un ensayo.
  `objetosTrazables` devuelve los tipos `infraestructura`, `ventana` (ref `road:INF-1/V1`), `hito` y `ensayo`.
  `documentoVacio().iteracion` vale `{decisiones:[],revisado:{},movimientos:[]}`.

- [ ] **Paso 1:** escribir `tests/roadmap/trazables.test.mjs` y ejecutar `npm run pruebas` → FALLA.
- [ ] **Paso 2:** implementar `publico.js` y `motor.js` → `npm run pruebas` pasa.
- [ ] **Paso 3:** implementar los cambios de `sinermap.js` y `app.js` descritos arriba.
- [ ] **Paso 4:** comprobación rápida en el navegador. Arrancar el entorno de las e2e, o ejecutar solo
  `tests/e2e/roadmap.test.mjs`: tiene que seguir pasando y la consola no puede tener errores (`erroresReales` vacío).
- [ ] **Paso 5:** commit «Roadmap: ventanas, ensayos e hitos de calificación en el escenario; decisiones guardadas aparte».

### Tarea 4: Vista Iteraciones y ventanas en Infraestructura

**Ficheros:**
- Modificar `sinermap.js` e `index.html`.
- Crear `tests/e2e/roadmap-iteraciones.test.mjs`.
- Modificar `tests/e2e/roadmap.test.mjs`.

**Usa:** lo que produce la tarea 3.

**Interfaz** (ids y atributos de los que dependen las pruebas):

- **Pestaña:** `<a href="#iteraciones" data-v="iteraciones">Iteraciones</a>` después de Roadmap. Añadir `'iteraciones'`
  a `VIEWS` y `iteraciones: vIteraciones` al mapa de `render`.
- **`vIteraciones()`:**
  - Panel 1: línea de tiempo SVG con la misma escala y el mismo estilo que `vCalendario`:
    - una fila por infraestructura con sus ventanas: plan en contorno discontinuo, actual rellena, `prevista` rayada
      (patrón SVG), `cancelada` con contorno `var(--crit)`, y la flecha plan→actual si se movió;
    - los ensayos colocados, como barras finas dentro de su fila;
    - una fila por hito: rombo hueco en la fecha objetivo y rombo del color del estado en la fecha posible, unidos.
  - Panel 2: `#it-lista`, con un `article.hito[data-id]` por hito ordenado por fecha. Cada uno lleva:
    - nombre y familia;
    - `.estado` con el texto «Entra», «En riesgo», «No entra» o «Cumplido»;
    - fechas objetivo y posible;
    - `<ul class="causas">`;
    - la etiqueta `.novedad` («Novedad») si está en `S.novedades()`.
  - Encima de la lista, `button[data-act="itnov"]` con el texto «Novedades · n»: alterna `ui.itnov`, que muestra solo
    las novedades.
- **Formulario de decisión:** solo si `ROADMAP.puedeDecidir()` (o fuera de Vértice) y el estado es `riesgo` o
  `no-entra`. Dentro del artículo:
  - `select#itd-acc-<id>`: pasar, mantener, sacar, replanificar;
  - `select#itd-elem-<id>`: `elementosDe(hito)`, con el texto «capacidad CAP-…»;
  - `select#itd-dest-<id>`: hitos posteriores de la familia;
  - `input[type=date]#itd-fecha-<id>`;
  - `input#itd-mot-<id>`;
  - `button[data-act="itdec"][data-id]` («Registrar decisión»).
  - Los campos que no aplican a la acción elegida se ocultan con `hidden`.
  - Los errores de `aplicarDecision` se muestran con `toast(e.message)`.
  - `button[data-act="itrev"]` («Marcar revisado») aparece si es novedad.
  - Debajo, las decisiones ya tomadas sobre ese hito en `ul.decisiones`, con acción, motivo, quién y cuándo.
- **Infraestructura** (`infraCard`):
  - bloque «Ventanas» con `li` por ventana: id, fechas actuales, estado y «(plan …)» si difiere;
  - `button[data-act="vmovabrir"][data-i][data-v]`, si `puedeEditar`, que despliega en la tarjeta un formulario con
    `#vm-ini`, `#vm-fin`, `select#vm-est`, `#vm-mot` y `button[data-act="vmov"]`;
  - `ul.vhist` con los movimientos de `S.it.movimientos` de esa infraestructura.
- Delegar los clics en el `switch` de `data-act` que ya existe: `itnov`, `itdec`, `itrev`, `vmovabrir` y `vmov`.
- **Buscador** de `app.js`: añadir los hitos (sub «Hito · <estado>», abre `#iteraciones`).

**Prueba e2e** (`tests/e2e/roadmap-iteraciones.test.mjs`, mismo patrón que `roadmap.test.mjs`; la demo empieza con
`fechaSituacion 2026-11-07`):

1. `page.modulo(5)`. En `#iteraciones` hay `article.hito[data-id="Q-INS"]` con `.estado` «Entra».
2. En `#calendario`, mover `INF-SIL / V1` a `2028-06-01`–`2028-08-31` con el motivo «Mantenimiento del laboratorio».
   - Volver a `#iteraciones`: `Q-INS` es «No entra», tiene `.novedad`, y una causa contiene «E-INS-Q».
   - El documento guardado tiene `iteracion.movimientos.length === 1`, y la ventana tiene `inicio '2028-06-01'` e
     `inicioPlan '2027-01-15'`.
3. Decisión sobre `Q-INS`: replanificar a `2028-12-31` con el motivo «Nueva ventana del SIL».
   - `Q-INS` pasa a «Entra» y ya no tiene `.novedad`.
   - `iteracion.decisiones[0]` tiene `accion 'replanificar'` y el motivo indicado.
4. **Reiniciar simulación** (dos clics en `#resetBtn`): la ventana sigue en `2028-06-01` y la decisión sigue guardada.
5. Escenario guardado con el formato anterior: escribir con `publico.guardar` un `escenario` sin `ventanas` ni
   `ensayos` (la demo sin esas tablas) y recargar.
   - No aparece el aviso de datos rechazados.
   - `article.hito` existe.
   - El log contiene «Añadidas las ventanas».
6. **Revisor** (`?usuario=DEMO\mcastillo`): en `#iteraciones` no hay `[data-act="itdec"]`; en `#calendario` no hay
   `[data-act="vmovabrir"]`.
7. `erroresReales(page)` vacío.

Y en `tests/e2e/roadmap.test.mjs`, añadir `'iteraciones'` a la lista de vistas sin costes.

- [ ] **Paso 1:** escribir la e2e. Ejecutar solo ese fichero (patrón `npx playwright`/`node --test` que use `npm run e2e`)
  → FALLA.
- [ ] **Paso 2:** implementar la vista, la tarjeta de infraestructura y las acciones.
- [ ] **Paso 3:** la e2e nueva y `roadmap.test.mjs` pasan.
- [ ] **Paso 4:** commit «Roadmap: vista Iteraciones, ventanas movibles y decisiones de iteración».

### Tarea 5: Documentación, versión y verificación completa

**Ficheros:** `docs/manuales/roadmap.md`, `CAMBIOS.md`, `app/manuales/` (generado) y los ficheros de versión
(`subir-version.mjs`).

- [ ] **Paso 1:** en `docs/manuales/roadmap.md`:
  - añadir a la tabla de conceptos *Ventana*, *Ensayo previsto* e *Hito de calificación*;
  - añadir la vista **Iteraciones** a la lista de vistas;
  - una sección «Iteraciones y decisiones»: estados, causas, novedades, las cuatro acciones y quién las toma;
  - en la vista Infraestructura, mover ventanas con motivo e historial;
  - en «Guardado y permisos», que las decisiones y los movimientos se guardan aparte y no se borran al reiniciar la
    simulación.
- [ ] **Paso 2:** ejecutar `python3 herramientas/manuales.py`.
- [ ] **Paso 3:** en `CAMBIOS.md` › «Sin publicar», una entrada que resuma la entrega para el usuario.
- [ ] **Paso 4:** `npm run pruebas` (todo verde) y `npm run e2e` en segundo plano con un tiempo límite de 3600000 ms
  (todo verde).
- [ ] **Paso 5:** `node herramientas/subir-version.mjs` → 2.0.6. `npm run pruebas` otra vez, porque `version.test.mjs`
  comprueba que las versiones coinciden.
- [ ] **Paso 6:** commit «Versión 2.0.6: Roadmap por iteraciones (hitos, ventanas y decisiones)» y `git push origin main`.
