# Costes fase 3: subcontratos comprometidos e informe para Dirección — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Planificación publica sus subcontratos con PO y el estado Facturado; Costes compromete su coste, liga las facturas por PO, muestra pendiente y coste atado, y exporta un informe PDF y un CSV por tabla para Dirección.

**Architecture:** Igual que la línea base: Planificación publica en su resumen (`resumenActividades`) y Costes lo lee con un accesor de `app/modulos/planificacion/js/publico.js`. La lógica nueva de Costes va en un `compromisos.js` sin DOM y en `exportar.js` (CSV); la interfaz, en `vistas.js`/`app.js`/`index.html`.

**Tech Stack:** JavaScript ES modules sin dependencias; pruebas con `node --test` (lógica), Playwright (e2e) y la batería de Planificación (`planificacion/run-tests.sh`).

**Spec:** `docs/superpowers/specs/2026-12-06-costes-fase3-design.md`

## Global Constraints

- Rama `main`, línea 2.0.x; no se fuerza push; sin dependencias nuevas; `python3 herramientas/aplicar-csp.py --comprobar` → «al día».
- Céntimos enteros en todas las sumas; la lógica nueva sin DOM.
- Permisos en los manejadores: comprometer y finalizar, Administrador o Responsable (`puede()`); reabrir, Administrador (`esAdmin()`).
- El comprometido **no** entra en CR, CPI, EAC ni VP. `costes/resumen.json` no cambia.
- En pantalla se dice «tasa», no «tarifa». Textos en español.
- Cambios en `CAMBIOS.md` («Sin publicar»); manuales regenerados con `python3 herramientas/manuales.py`.

## Review Focus

1. **Factura con un PO que no existe o con PO antiguo** tras una corrección en Planificación: aviso, y su importe sigue en el CR de su actividad (Tarea 2).
2. **Compromiso con fecha posterior al corte** y **finalizado después del corte**: el primero no cuenta en ningún total; el segundo cuenta su pendiente hasta la fecha de finalización (Tarea 2).
3. **Facturado por encima de lo comprometido**: pendiente 0 y exceso visible, sin pendiente negativo (Tarea 2).
4. **Intentar finalizar sin Facturado en Planificación o sin permisos** manipulando el DOM: el manejador lo rechaza (Tarea 4).
5. **CSV con texto que lleva «;», comillas o saltos de línea** (nombres de paquete o proveedor): se entrecomilla y se abre bien (Tarea 5).

---

### Task 1: Planificación publica sus subcontratos con PO y estado Facturado

**Files:**
- Modify: `planificacion/src/js/12-proveedores-y-subcontratacion.js` (`SUB_ST`, `SUB_COL`, ficha del paquete, `subSet`)
- Modify: `planificacion/src/js/15-actividades-y-generar-plan.js` (`resumenActividades`)
- Modify: `planificacion/src/js/22-vertice.js` (`vxResumen` copia `subcontratos`)
- Modify: `app/modulos/planificacion/js/publico.js` (accesor)
- Modify: manual de Planificación (sección Subcontratación) donde vive (`planificacion/` o `docs/manuales/planificacion.md`, el que use `herramientas/manuales.py`)
- Test: `planificacion/tests/resumen.test.mjs`

**Interfaces:**
- Produces: `resumenActividades().subcontratos: [{ id, po, nombre, nodo, actividades: string[], proveedor, estado }]` (`id` = id del nodo del paquete; `po` = '' si no hay; `proveedor` = `d.award || ''`; `estado` uno de `SUB_ST`).
- Produces: `SUB_ST = ['Propuesto', 'Solicitud de oferta', 'Adjudicado', 'En curso', 'Entregado', 'Facturado']`; dato del paquete `d.po`.
- Produces: `subcontratos(r) => Array` en `app/modulos/planificacion/js/publico.js` (`[]` si no hay).
- Produces: `subPo(id, valor) => boolean` (guarda el PO; `false` y toast si otro paquete ya lo tiene).

- [ ] **Step 1: Write the failing tests** en `planificacion/tests/resumen.test.mjs`:

```js
test('resumen: subcontratos con PO, proveedor, estado y actividades', async () => {
  const r = await ev(() => {
    const n = treeRoots.flatMap(allNodes).find(x => (nodePlans()[x.id] || []).some(i => i.type === 'task'));
    n.owner = SUBC; const d = subD(n.id); d.offers = [{ prov: 'Acme', st: 'Recibida' }]; subAward(n.id, 0);
    subPo(n.id, 'PO-2026-001'); subSet(n.id, 'st', 'Facturado');
    return { r: resumenActividades(), id: n.id, propias: allNodes(n).flatMap(m => (nodePlans()[m.id] || []).filter(i => i.type === 'task').map(i => i.id)) };
  });
  const s = r.r.subcontratos.find(x => x.id === r.id);
  assert.deepEqual({ po: s.po, proveedor: s.proveedor, estado: s.estado, nodo: s.nodo }, { po: 'PO-2026-001', proveedor: 'Acme', estado: 'Facturado', nodo: r.id });
  assert.deepEqual([...s.actividades].sort(), [...r.propias].sort(), 'nodo entero: las actividades del nodo y sus descendientes');
});
test('resumen: un PO repetido no se guarda', async () => {
  const ok = await ev(() => { const [a, b] = treeRoots.flatMap(allNodes).slice(1, 3); a.owner = b.owner = SUBC; subPo(a.id, 'PO-X'); return subPo(b.id, 'PO-X'); });
  assert.equal(ok, false);
});
```

- [ ] **Step 2: Run** `cd planificacion && ./run-tests.sh` — Expected: los dos tests nuevos FAIL (`subPo is not defined` / sin `subcontratos`).
- [ ] **Step 3: Implement**: `Facturado` al final de `SUB_ST` (color verde oscuro en `SUB_COL`); `subPo`; campo «Nº de pedido (PO)» en la ficha del paquete visible desde Adjudicado; al quitar la adjudicación, toast si había PO (no se borra). En `resumenActividades`, `subcontratos` desde `subPackages()`: `actividades` = ids de `p.acts`; si `p.acts` está vacío, todas las actividades (no hitos) de `p.n` y sus descendientes. `vxResumen` publica `subcontratos`. Accesor `subcontratos` en `publico.js`. Manual de Planificación: PO y Facturado.
- [ ] **Step 4: Run** `cd planificacion && ./run-tests.sh` — Expected: todo PASS (179 + 2).
- [ ] **Step 5: Commit** «Planificación: PO y estado Facturado en los subcontratos, publicados para Costes».

### Task 2: Lógica de compromisos (sin DOM) y PO en los incurridos

**Files:**
- Create: `app/modulos/costes/js/compromisos.js`
- Modify: `app/modulos/costes/js/reales.js` (columna opcional `Pedido` → `po`)
- Modify: `app/modulos/costes/js/publico.js` (`documentoVacio`/`completar`: `compromisos: {}`)
- Test: `tests/costes/compromisos.test.mjs`, `tests/costes/reales.test.mjs`

**Interfaces:**
- Produces: `compromisosA(subs, compromisos, reales, tarifas, corte) => { filas, total: { comprometido, facturado, pendiente, exceso }, avisos: { sinComprometer, poDesconocido, fueraDePaquete, facturadoSinFinalizar, huerfanos, finalizadoSinFacturado } }` donde `filas = [{ id, po, nombre, nodo, proveedor, estado, comprometido, facturado, pendiente, exceso, fecha, finalizado, facturas: [real] }]` (euros). `subs` = `subcontratos(resPlan)`; `compromisos` = `doc.compromisos`.
- Produces: `pendientePorNodo(filas, edt) => Map<idNodo, euros>` (suma el pendiente de cada fila en su nodo y todos sus ancestros).
- Produces: `comprometer(compromisos, sub, importe, fecha, ident) => compromisos` (nuevo objeto; error `'sin-po'` si `!sub.po`; `importe` a céntimos exactos); `finalizar(compromisos, sub, ident, ahora) => compromisos` (error `'no-facturado'` si `sub.estado !== 'Facturado'`, `'sin-compromiso'`); `reabrir(compromisos, id) => compromisos`.
- Produces: `CABECERA_REALES = 'Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia;Pedido'`; el lector acepta la cabecera sin `Pedido`.

- [ ] **Step 1: Write the failing tests** (`tests/costes/compromisos.test.mjs`), con `SUBS = [{ id: 'N1', po: 'PO-1', nombre: 'Ensayo', nodo: 'N1', actividades: ['A1'], proveedor: 'Acme', estado: 'En curso' }, { id: 'N2', po: 'PO-2', …, estado: 'Facturado' }, { id: 'N3', po: '', …, estado: 'Adjudicado' }]`:
  - `comprometido 10.000, facturas 3.000 y 2.500,50 → facturado 5.500,50, pendiente 4.499,50`;
  - `facturado 12.000 sobre 10.000 → pendiente 0, exceso 2.000`;
  - `finalizado con fecha ≤ corte → pendiente 0; finalizado después del corte → pendiente como abierto`;
  - `compromiso con fecha > corte → no entra en ningún total`;
  - `facturas de PO-2 sin compromiso → facturado en su fila y en el total, pendiente 0, aviso sinComprometer`;
  - `factura con PO 'PO-9' → avisos.poDesconocido`; `factura de PO-1 en A7 → avisos.fueraDePaquete`;
  - `compromiso de 'NX' que ya no está en subs → avisos.huerfanos, sigue en la tabla`;
  - `N2 Facturado sin finalizar → avisos.facturadoSinFinalizar`; `finalizado con estado 'Entregado' → avisos.finalizadoSinFacturado`;
  - `comprometer` sin PO lanza `code 'sin-po'`; `finalizar` con estado ≠ Facturado lanza `'no-facturado'`; `comprometer` guarda `po` y `fecha`; si el PO cambia en `subs`, la fila usa el PO nuevo y su compromiso (clave `id`);
  - `pendientePorNodo` suma en el nodo y sus ancestros.
  En `reales.test.mjs`: la cabecera con `Pedido` lee `po`; sin la columna sigue valiendo.
- [ ] **Step 2: Run** `node --test tests/costes/*.test.mjs` — Expected: FAIL (`compromisos.js` no existe; `po` undefined).
- [ ] **Step 3: Implement** `compromisos.js` (reales valorados con `importeReal` de `reales.js`; facturado = reales con `po` igual al PO de la fila y `fecha ≤ corte`; sumas en céntimos) y el `Pedido` opcional en `leerRealesCsv` (`r.po`, solo si no está vacío; `firma` de fusión incluye `po`).
- [ ] **Step 4: Run** `npm run pruebas` — Expected: todo PASS.
- [ ] **Step 5: Commit** «Costes: lógica de compromisos de subcontratos y pedido en los incurridos».

### Task 3: Indicadores y cierres con comprometido pendiente y coste atado

**Files:**
- Modify: `app/modulos/costes/js/indicadores.js` (`indicadores`, `cierreDe`)
- Test: `tests/costes/indicadores.test.mjs`

**Interfaces:**
- Consumes: `compromisosA`, `pendientePorNodo` (Tarea 2).
- Produces: `indicadores(edt, totales, resumen, corte, reales = null, lb = null, comp = null)`, con `comp` = resultado de `compromisosA`. Añade `comprometido`, `pendiente`, `facturadoSub`, `atado` (= `ac` + `pendiente`, o `pendiente` si no hay reales), `atadoSobreEac: boolean`, y `porNodo.get(id).pendiente`. Sin `comp`, todo eso a 0/false.
- Produces: `cierreDe(...)` guarda `comprometido`, `facturado`, `pendiente` totales.

- [ ] **Step 1: Write the failing tests**: con `comp` de pendiente 4.499,50 en N1 → `ind.pendiente === 4499.5`, `ind.atado === ind.ac + 4499.5`, `porNodo` del producto lleva el pendiente; `ind.cpi` y `ind.eac` **iguales** que sin `comp`; `atadoSobreEac` true cuando `atado > eac`; el cierre guarda los tres totales.
- [ ] **Step 2: Run** `node --test tests/costes/indicadores.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement** el parámetro `comp` (sumas en céntimos).
- [ ] **Step 4: Run** `npm run pruebas` — Expected: PASS.
- [ ] **Step 5: Commit** «Costes: comprometido pendiente y coste atado en el cuadro y los cierres».

### Task 4: Vista «Subcontratos», pedido en Incurridos y avisos en el Resumen

**Files:**
- Modify: `app/modulos/costes/js/vistas.js` (`VISTAS` añade `['subcontratos', 'Subcontratos']` entre Incurridos y Tasas; `htmlSubcontratos`; Pedido en `htmlReales`; KPIs, columna y avisos en `htmlResumen`; cierres con pendiente)
- Modify: `app/modulos/costes/js/app.js` (estado `X.doc.compromisos`; `comp()` = `compromisosA(subcontratos(X.resPlan), X.doc.compromisos, X.doc.reales, X.doc.tarifas, X.corte)`; manejadores `data-comprometer`, `data-finalizar`, `data-reabrir`; campo Pedido; tutorial)
- Modify: `app/modulos/costes/index.html` (estilos mínimos)
- Modify: `app/modulos/costes/js/motor.js` (demo: un subcontrato comprometido y dos facturas con PO, coherente con la demo de Planificación si la PBS de ejemplo tiene subcontratos; si no, los avisos se ven vacíos)
- Test: `tests/e2e/costes.test.mjs`

**Interfaces:**
- Consumes: Tareas 1–3.
- Produces (DOM para las pruebas): `#subcontratos` (tabla, `tr[data-sub="<id>"]`), botones `[data-comprometer="<id>"]`, `[data-finalizar="<id>"]`, `[data-reabrir="<id>"]`; formulario de compromiso `#f-comprometer` con `#c-importe`, `#c-fecha`; en Incurridos `#r-po` (select con los PO conocidos y vacío); en el Resumen `#kpi-pendiente`, `#kpi-atado`.

- [ ] **Step 1: Write the failing e2e test** «Costes: comprometer un subcontrato, facturar con su PO y finalizar»: con un resumen de Planificación que trae un subcontrato `PO-PRUEBA` en estado `Entregado` (sembrado como en la prueba de línea base: Planificación de la demo o el resumen escrito antes de abrir Costes), comprometer 10.000 → `#kpi-pendiente` 10.000; anotar un incurrido de 4.000 con `#r-po` = PO-PRUEBA → pendiente 6.000 y `#kpi-atado` = CR + 6.000; `[data-finalizar]` deshabilitado y, si se fuerza el clic quitando `disabled`, toast y sin cambios; con el estado a `Facturado`, finalizar → pendiente 0. Más: un usuario sin rol de Administrador (Responsable `DEMO\eva`) no ve `[data-reabrir]`.
- [ ] **Step 2: Run** `node --test tests/e2e/costes.test.mjs` — Expected: el test nuevo FAIL (`#subcontratos` no existe).
- [ ] **Step 3: Implement** la vista, los manejadores (comprobando `puede()`/`esAdmin()` y capturando `err.code` de Tarea 2 para el toast), el Pedido en Incurridos y los avisos del Resumen.
- [ ] **Step 4: Run** `node --test tests/e2e/costes.test.mjs tests/e2e/modulos.test.mjs` — Expected: todo PASS.
- [ ] **Step 5: Commit** «Costes: vista Subcontratos, pedido en las facturas y coste atado en el Resumen».

### Task 5: CSV por tabla

**Files:**
- Create: `app/modulos/costes/js/exportar.js` (sin DOM)
- Modify: `app/modulos/costes/js/app.js` (menú «Exportar CSV» y descarga con el mismo patrón que `descargar` de `app/modulos/requisitos/js/ui.js`: diálogo de Tauri en escritorio, enlace con Blob en navegador)
- Test: `tests/costes/exportar.test.mjs`

**Interfaces:**
- Consumes: `indicadores` (Tarea 3), `compromisosA` (Tarea 2).
- Produces: `csvIndicadores(ind, edt)`, `csvMeses(ind)`, `csvCierres(cierres)`, `csvSubcontratos(comp)`: cada una devuelve el texto CSV con BOM `'﻿'`, separador `;`, coma decimal sin separador de miles (`1234,5`), fin de línea `\r\n`. `nombreCsv(tabla, codigoProyecto, corte) => 'costes-<tabla>-<proyecto>-<corte>.csv'`.
- Cabeceras exactas:
  - indicadores: `EDT;Nodo;Tipo;BAC;VP;VG;CR;Pendiente;SV;SPI;CV;CPI;EAC;VAC`
  - meses: `Mes;VP del mes;VP acumulado;CR del mes;CR acumulado`
  - cierres: `Mes;Corte;Línea base;BAC;VP;VG;CR;CPI;SPI;EAC;Comprometido;Facturado;Pendiente`
  - subcontratos: `PO;Paquete;Proveedor;Estado;Comprometido;Facturado;Pendiente;Exceso;Finalizado`

- [ ] **Step 1: Write the failing tests**: cabeceras exactas; BOM; `1234.5 → '1234,5'`; `null → ''`; un nombre con `;`, `"` o salto de línea sale entre comillas con `""`; una fila por nodo de la EDT en orden; `nombreCsv('meses', 'DEMO', '2026-12-06') === 'costes-meses-DEMO-2026-12-06.csv'`.
- [ ] **Step 2: Run** `node --test tests/costes/exportar.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement** `exportar.js` y el menú (`#exportar-csv` con botones `[data-csv="indicadores|meses|cierres|subcontratos"]`).
- [ ] **Step 4: Run** `npm run pruebas` — Expected: PASS.
- [ ] **Step 5: Commit** «Costes: exportar a CSV cada tabla del cuadro».

### Task 6: Informe para Dirección (PDF desde el navegador)

**Files:**
- Modify: `app/modulos/costes/js/vistas.js` (`htmlInforme({ ind, comp, cierres, proyecto, corte, avisos, emitido })`)
- Modify: `app/modulos/costes/js/app.js` (botón `#informe` en el Resumen; `X.informe = true` pinta el informe en lugar de la app; `#imprimir` → `window.print()`; `#volver`)
- Modify: `app/modulos/costes/index.html` (`@media print`: claro siempre, A4 vertical, oculta `.no-imprimir`, `tr { break-inside: avoid }`, la cabecera común de la app oculta)
- Test: `tests/e2e/costes.test.mjs`

**Interfaces:**
- Consumes: `ind` (Tarea 3), `comp` (Tarea 2), `curvaSvg` existente.
- Produces (DOM): `#doc-informe` con secciones en este orden: `#inf-cabecera` (proyecto, corte, línea base, emisión), `#inf-kpis` (BAC, VP, VG, CR, comprometido pendiente, coste atado, CPI, SPI, EAC, VAC, SPI(t), fin previsto), `#inf-curva`, `#inf-productos` (BAC, VG, CR, CPI, pendiente), `#inf-meses`, `#inf-subcontratos`, `#inf-cierres` (hasta 6, los más recientes) y avisos; botones `#imprimir`, `#volver` con clase `no-imprimir`.

- [ ] **Step 1: Write the failing e2e test** «Costes: informe para Dirección»: desde el Resumen, `#informe` → existe `#doc-informe` con las 7 secciones en orden, el corte del Resumen en `#inf-cabecera`, `#inf-cierres tr[data-mes]` ≤ 6; con `page.emulateMedia({ media: 'print', colorScheme: 'dark' })`, `#imprimir` y la cabecera de la app no son visibles y el fondo de `body` es blanco; `#volver` vuelve a `#cuadro`; sin errores de JavaScript.
- [ ] **Step 2: Run** `node --test tests/e2e/costes.test.mjs` — Expected: el test nuevo FAIL.
- [ ] **Step 3: Implement** el informe y la hoja de impresión.
- [ ] **Step 4: Run** `node --test tests/e2e/costes.test.mjs tests/e2e/modulos.test.mjs` — Expected: PASS.
- [ ] **Step 5: Commit** «Costes: informe para Dirección listo para imprimir o guardar en PDF».

### Task 7: Manuales, cambios y revisión visual

**Files:** `docs/manuales/costes.md` (Subcontratos, Pedido en Incurridos, coste atado, informe y CSV), `docs/manual-usuario.md` (9 ter), manual de Planificación si no se hizo en la Tarea 1, `CAMBIOS.md` («Sin publicar»), `docs/superpowers/specs/2026-12-06-costes-valor-ganado-design.md` («Estado por fases»: subcontratos y exportación hechos).

- [ ] **Step 1:** documentar lo anterior.
- [ ] **Step 2:** `python3 herramientas/manuales.py && python3 herramientas/manuales.py --comprobar` y `python3 herramientas/aplicar-csp.py --comprobar` — Expected: «al día».
- [ ] **Step 3:** `npm run pruebas`, `cd planificacion && ./run-tests.sh` y `npm run e2e` (en segundo plano) — Expected: todo PASS.
- [ ] **Step 4:** capturas del Resumen, la vista Subcontratos y el informe (claro, oscuro, 400 px y vista de impresión), sin desbordamiento horizontal; regenerar el artefacto de revisión.
- [ ] **Step 5:** commit y push «Costes fase 3: manuales y cambios».
