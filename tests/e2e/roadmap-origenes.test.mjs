// Roadmap: crear nodos, ensayos, capacidades e hitos desde los otros módulos (Datos › «Añadir desde…»): borrador, traza, foto
// del origen y aviso cuando el origen cambia.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

const nodosPBS = nombreDos => [
  { id: 'X-UNO', nombre: 'Motor eléctrico', tipo: 'Componente', estado: 'En curso', avance: 10, inicio: '2026-01-01', fin: '2027-06-30' },
  { id: 'X-DOS', nombre: nombreDos, tipo: 'Componente', estado: 'En curso', avance: 10, inicio: '2026-01-01', fin: '2027-09-30' },
  { id: 'X-TRES', nombre: 'Tren de aterrizaje', tipo: 'Componente', estado: 'En curso', avance: 10, inicio: '2026-01-01', fin: '2028-01-31' }];
const escribirPBS = (page, nombreDos) => page.evaluate(async ns => {
  const PL = await import('/modulos/planificacion/js/publico.js'), PR = await import('/motor/proyecto.js');
  const io = await PR.abrirIo(PR.identidadDemo());
  await io.escribir(PL.rutaResumen(PR.CARPETA_DEMO), JSON.stringify({ formato: PL.FORMATO_RESUMEN, nodos: ns }));
}, nodosPBS(nombreDos));
const estado = page => page.evaluate(async () => {
  const RM = await import('/modulos/roadmap/js/publico.js'), EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js');
  const io = await PR.abrirIo(PR.identidadDemo()), d = await RM.leer(io, PR.CARPETA_DEMO), en = await EN.leerEnlaces(io, PR.CARPETA_DEMO);
  return { origenes: d.origenes || {}, nodos: d.escenario.nodos.map(n => ({ id: n.id, nombre: n.nombre, codigo: n.codigo, trl: n.trl })),
    trazas: en.filter(e => e.activo !== false).map(e => [e.de, e.a]) };
});
const tabNodos = async page => { await page.click('[data-act="dtab"][data-t="nodos"]'); await page.waitForTimeout(400); };
const contador = page => page.locator('[data-act="dtab"][data-t="nodos"] .mute').innerText().then(Number);
const filas = page => page.locator('table.edit tbody tr').count();
const fijar = async (page, sel, v) => { await page.fill(sel, v); await page.dispatchEvent(sel, 'change'); };
const abrirPanel = async page => { await page.click('[data-act="desde"]'); await page.waitForSelector('.rm-desde [data-desde-add]', { timeout: 10000 }); };

test('Roadmap: crear nodos desde la PBS, con traza y aviso de cambio', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 4000);
  await escribirPBS(page, 'Batería de litio');
  await page.ir('modulos/roadmap/index.html#datos', 6000);
  await tabNodos(page);
  const n0 = await contador(page);
  await abrirPanel(page);
  const caja = page.locator('.rm-desde');
  assert.match(await caja.innerText(), /Motor eléctrico/);
  await caja.locator('input[data-ref="plan:X-UNO"]').check();
  await caja.locator('input[data-ref="plan:X-DOS"]').check();
  assert.match(await caja.locator('[data-desde-add]').innerText(), /Añadir 2 al borrador/);
  await caja.locator('[data-desde-add]').click(); await page.waitForTimeout(500);
  assert.equal(await contador(page), n0 + 2);
  // El de X-UNO se renombra en el borrador; a los dos se les pone el riesgo (obligatorio)
  const i1 = n0, i2 = n0 + 1;
  assert.equal(await page.inputValue(`#c-nodos-${i1}-id`), 'X-UNO');
  assert.equal(await page.inputValue(`#c-nodos-${i1}-codigo`), 'X-UNO');
  assert.equal(await page.inputValue(`#c-nodos-${i1}-fechaLista`), '2027-06-30');
  await fijar(page, `#c-nodos-${i1}-id`, 'NUEVO-1');
  for (const i of [i1, i2]) await fijar(page, `#c-nodos-${i}-riesgo`, '30');
  // Un tercero que se borra antes de aplicar
  await abrirPanel(page);
  assert.match(await page.locator('.rm-desde').innerText(), /ya en el borrador/);
  await page.locator('.rm-desde input[data-ref="plan:X-TRES"]').check();
  await page.locator('.rm-desde [data-desde-add]').click(); await page.waitForTimeout(500);
  assert.equal(await contador(page), n0 + 3);
  await page.click(`[data-act="delrow"][data-i="${n0 + 2}"]`); await page.waitForTimeout(300);
  await page.click('[data-act="apply"]'); await page.waitForTimeout(3000);
  let s = await estado(page);
  assert.equal(s.origenes['nodos/NUEVO-1']?.ref, 'plan:X-UNO', 'la foto usa el id final');
  assert.equal(s.origenes['nodos/X-DOS']?.ref, 'plan:X-DOS');
  assert.ok(!Object.values(s.origenes).some(f => f.ref === 'plan:X-TRES'), 'la fila borrada no deja foto');
  assert.ok(s.trazas.some(([de, a]) => de === 'road:NUEVO-1' && a === 'plan:X-UNO'), 'traza road:NUEVO-1 ↔ plan:X-UNO');
  assert.ok(!s.trazas.some(([de, a]) => [de, a].includes('plan:X-TRES')), 'la fila borrada no deja traza');
  // Ya en Roadmap
  await tabNodos(page); await abrirPanel(page);
  assert.match(await page.locator('.rm-desde').innerText(), /ya en Roadmap \(NUEVO-1\)/);
  assert.equal(await page.locator('.rm-desde input[data-ref="plan:X-UNO"]').count(), 0);
  await page.click('.rm-desde [data-desde-cerrar]');

  // Cambia el nombre en la PBS: aviso; «Mantener» lo quita sin tocar la fila
  await escribirPBS(page, 'Batería de estado sólido');
  await page.ir('modulos/roadmap/index.html#datos', 6000); await tabNodos(page); await page.waitForTimeout(1500);
  const aviso = page.locator('.rm-oriav');
  assert.match(await aviso.innerText(), /X-DOS/); assert.match(await aviso.innerText(), /Batería de estado sólido/);
  await aviso.locator('[data-act="orimant"]').first().click(); await page.waitForTimeout(2500);
  assert.equal(await page.locator('.rm-oriav').count(), 0);
  s = await estado(page);
  assert.equal(s.nodos.find(n => n.id === 'X-DOS').nombre, 'Batería de litio');
  assert.equal(s.origenes['nodos/X-DOS'].campos.nombre, 'Batería de estado sólido');

  // Otro cambio: «Actualizar» lo lleva al borrador
  await escribirPBS(page, 'Batería de sodio');
  await page.ir('modulos/roadmap/index.html#datos', 6000); await tabNodos(page); await page.waitForTimeout(1500);
  await page.locator('.rm-oriav [data-act="oriact"]').first().click(); await page.waitForTimeout(2500);
  const fila = await page.evaluate(() => [...document.querySelectorAll('[id$="-id"][data-cell="nodos"]')].find(x => x.value === 'X-DOS').dataset.i);
  assert.equal(await page.inputValue(`#c-nodos-${fila}-nombre`), 'Batería de sodio');
  assert.match(await page.locator('#dirty').innerText(), /Cambios sin aplicar/);
  assert.equal(await page.locator('.rm-oriav').count(), 0, 'pendiente de aplicar: no avisa');
  // Descartar el borrador: el «Actualizar» no se guardó y el aviso vuelve
  await page.click('[data-act="discard"]'); await page.waitForTimeout(400); await tabNodos(page); await page.waitForTimeout(2500);
  assert.match(await page.locator('.rm-oriav').innerText(), /Batería de sodio/);
  assert.equal((await estado(page)).origenes['nodos/X-DOS'].campos.nombre, 'Batería de estado sólido');
  // Actualizar y aplicar: se guardan la fila y la foto
  await page.locator('.rm-oriav [data-act="oriact"]').first().click(); await page.waitForTimeout(500);
  await page.click('[data-act="apply"]'); await page.waitForTimeout(3000);
  s = await estado(page);
  assert.equal(s.nodos.find(n => n.id === 'X-DOS').nombre, 'Batería de sodio');
  assert.equal(s.origenes['nodos/X-DOS'].campos.nombre, 'Batería de sodio');
  await tabNodos(page); await page.waitForTimeout(2500);
  assert.equal(await page.locator('.rm-oriav').count(), 0);
  assert.deepEqual(erroresReales(page), []);
});

test('Roadmap: un ensayo creado desde V&V sin infraestructura no se puede aplicar', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 4000);
  await page.evaluate(async () => {
    const VV = await import('/modulos/vv/js/publico.js'), PR = await import('/motor/proyecto.js');
    const io = await PR.abrirIo(PR.identidadDemo());
    await VV.escribirResumen(io, PR.CARPETA_DEMO, { ensayos: [{ id: 'ACT-ORI', nombre: 'Vuelo de prueba', tipo: 'ensayo', st: 'PEND' }], ejecuciones: [] });
  });
  await page.ir('modulos/roadmap/index.html#datos', 6000);
  await page.click('[data-act="dtab"][data-t="ensayos"]'); await page.waitForTimeout(400);
  const n = await filas(page);
  await abrirPanel(page);
  await page.locator('.rm-desde input[data-ref="vv:ACT-ORI"]').check();
  await page.locator('.rm-desde [data-desde-add]').click(); await page.waitForTimeout(500);
  assert.equal(await filas(page), n + 1);
  await page.click('[data-act="apply"]'); await page.waitForTimeout(1000);
  assert.match(await page.locator('.errs').innerText(), /error/);
  assert.deepEqual(erroresReales(page), []);
});

test('Roadmap: un hito de Planificación se trae enlazado (plan:hito/<id>) y su enlace abre el nodo del hito', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 8000);   // Planificación publica sus hitos en el resumen
  const h = await page.evaluate(async () => { const PL = await import('/modulos/planificacion/js/publico.js'), PR = await import('/motor/proyecto.js');
    const io = await PR.abrirIo(PR.identidadDemo()); return PL.hitos(await PL.leerResumen(io, PR.CARPETA_DEMO)).find(x => x.nodo); });
  assert.ok(h, 'la demo tiene hitos');
  await page.ir('modulos/roadmap/index.html#datos', 6000);
  await page.click('[data-act="dtab"][data-t="incrementos"]'); await page.waitForTimeout(400);
  const n = await page.locator('table.edit tbody tr').count();
  await abrirPanel(page);
  await page.locator(`.rm-desde input[data-ref="plan:hito/${h.id}"]`).check();
  await page.click('.rm-desde [data-desde-add]'); await page.waitForTimeout(500);
  const id = await page.inputValue(`#c-incrementos-${n}-id`);
  assert.equal(await page.inputValue(`#c-incrementos-${n}-fecha`), h.fecha);
  await page.selectOption(`#c-incrementos-${n}-familia`, { index: 1 }); await page.dispatchEvent(`#c-incrementos-${n}-familia`, 'change');
  await page.click('[data-act="apply"]'); await page.waitForTimeout(3000);
  assert.equal(await page.locator('.errs').count(), 0, 'se aplica sin errores');
  const s = await estado(page);
  assert.ok(s.trazas.some(([de, a]) => de === 'road:' + id && a === 'plan:hito/' + h.id), 'traza road ↔ plan:hito: ' + JSON.stringify(s.trazas.filter(t => t.join().includes('hito'))));
  await page.ir('modulos/planificacion/index.html?ir=' + encodeURIComponent('plan:hito/' + h.id), 8000);
  assert.equal(await page.locator('#vx-trazas').getAttribute('data-ref'), 'plan:' + h.nodo, 'abre el nodo del hito');
  assert.deepEqual(erroresReales(page), []);
});

test('Roadmap: hitos por categoría — revisiones de la PBS como sugerencia, «Añadir» con su tipo, leyenda que filtra y comprobaciones', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 8000);   // Planificación publica sus hitos (los de los nodos raíz son las revisiones)
  const rv = await page.evaluate(async () => { const PL = await import('/modulos/planificacion/js/publico.js'), PR = await import('/motor/proyecto.js');
    const io = await PR.abrirIo(PR.identidadDemo()), r = await PL.leerResumen(io, PR.CARPETA_DEMO), raiz = new Set(r.nodos.filter(n => !n.padre).map(n => n.id));
    return PL.hitos(r).find(h => raiz.has(h.nodo) && h.fecha); });
  assert.ok(rv, 'la demo tiene una revisión del proyecto');
  await page.ir('modulos/roadmap/index.html#roadmap', 6000);
  const nFam = await page.evaluate(() => S.data.familias.length);
  const sug = () => page.locator(`[data-act="revadd"][data-h="${rv.id}"]`).count();
  assert.equal(await sug(), nFam, 'la revisión se sugiere (en gris) en cada familia');
  // Leyenda: tres categorías con su recuento, y filtran
  for (const c of ['entrega', 'calificacion', 'proyecto']) assert.equal(await page.locator(`[data-act="rcat"][data-c="${c}"]`).count(), 1, c);
  const calif = () => page.locator('[data-act="rinc"][data-tipo^="calificacion"]').count();
  assert.ok(await calif() > 0, 'la demo tiene hitos de calificación');
  await page.click('[data-act="rcat"][data-c="calificacion"]'); await page.waitForTimeout(300);
  assert.equal(await calif(), 0, 'al quitar la categoría no se pintan');
  await page.click('[data-act="rcat"][data-c="calificacion"]'); await page.waitForTimeout(300);
  // Pulsar la sugerencia abre «Añadir desde…» buscando esa revisión, con el tipo ya puesto
  await page.locator(`[data-act="revadd"][data-h="${rv.id}"]`).first().click();
  await page.waitForSelector('.rm-desde [data-desde-add]', { timeout: 10000 });
  assert.equal(await page.inputValue('.rm-desde [data-desde-buscar]'), rv.nombre.toLowerCase());
  assert.equal(await page.locator('.rm-desde-lista label:visible').count(), await page.locator('.rm-desde-lista label').evaluateAll(ls => ls.filter(l => l.dataset.txt.includes(l.closest('.rm-trz-caja').querySelector('[data-desde-buscar]').value)).length), 'la búsqueda deja solo lo que coincide');
  const tipoSel = `.rm-desde select[data-tipo-ref="plan:hito/${rv.id}"]`;
  assert.equal(await page.inputValue(tipoSel), 'revision');
  const n = await page.locator('table.edit tbody tr').count();
  await page.locator(`.rm-desde input[data-ref="plan:hito/${rv.id}"]`).check();
  await page.click('.rm-desde [data-desde-add]'); await page.waitForTimeout(500);
  assert.equal(await page.inputValue(`#c-incrementos-${n}-tipo`), 'revision');
  assert.deepEqual(await page.locator(`#c-incrementos-${n}-tipo optgroup`).evaluateAll(gs => gs.map(g => g.label)), ['Entrega de producto', 'Calificación', 'Proyecto']);
  assert.equal(await page.locator(`#c-incrementos-${n}-tipo option[value="revision"]`).innerText(), 'Revisión del proyecto');
  const fam = await page.evaluate(() => S.data.familias[0].id);
  assert.equal(await page.inputValue(`#c-incrementos-${n}-familia`), fam, 'nace en la familia de la sugerencia pulsada');
  await page.click('[data-act="apply"]'); await page.waitForTimeout(3000);
  assert.equal(await page.locator('.errs').count(), 0, 'se aplica sin errores');
  // Ya añadida a esa familia: deja de sugerirse en ella y se pinta como hito de proyecto
  await page.evaluate(() => { ui.view = 'roadmap'; render(); }); await page.waitForTimeout(500);
  assert.equal(await sug(), nFam - 1);
  assert.ok(await page.locator('[data-act="rinc"][data-tipo="revision"]').count() >= 1);
  // Comprobaciones: un hito de proyecto no pone capacidades en servicio; uno de calificación necesita su nodo
  const avisos = await page.evaluate(() => { const ds = JSON.parse(JSON.stringify(S.data)), r = ds.incrementos.find(x => x.tipo === 'revision'), q = ds.incrementos.find(x => x.tipo === 'calificacion-componente');
    r.capacidades = [ds.capacidades.find(c => c.familia === r.familia).id]; delete q.nodo;
    return coherence(ds).filter(x => x.t === 'incrementos').map(x => [x.id, x.msg, !!x.fix]); });
  assert.ok(avisos.some(([, m, f]) => /proyecto no pone capacidades/.test(m) && f), JSON.stringify(avisos));
  assert.ok(avisos.some(([, m]) => /calificación.*nodo/i.test(m)), JSON.stringify(avisos));
  assert.deepEqual(erroresReales(page), []);
});
