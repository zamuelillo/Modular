// Roadmap (SinerMap simplificado, sin costes): dentro de Vértice con la cabecera común; el escenario se guarda en la
// carpeta del proyecto; sin rol se ve en solo lectura y no se guarda; sus familias, nodos y decisiones se pueden trazar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const doc = page => page.evaluate(async () => { const P = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return P.leer(io, PR.CARPETA_DEMO); });

test('Roadmap: escenario en la carpeta del proyecto, sin costes, con vistas, trazas y solo lectura sin rol', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 6000);
  const d = await doc(page);
  assert.ok(d.revision >= 1 && d.escenario.familias.length > 0, 'escenario guardado en roadmap/roadmap.json');
  // Sin costes: ni importes ni columnas de coste
  for (const v of ['cartera', 'sinergias', 'decisiones', 'capacidades', 'roadmap', 'iteraciones', 'grafos', 'datos']) {
    await page.evaluate(v => { location.hash = '#' + v; }, v); await page.waitForTimeout(500);
    const t = await page.locator('body').innerText();
    assert.ok(!/M€|Ahorro|Coste/i.test(t), `${v}: sin costes`);
  }
  assert.equal(await page.evaluate(() => SCHEMA.familias.cols.some(c => /coste/i.test(c.k)) || SCHEMA.nodos.cols.some(c => /coste/i.test(c.k))), false);
  // Una acción de simulación se guarda (nueva revisión)
  const rev = d.revision;
  await page.evaluate(() => { location.hash = '#cartera'; }); await page.fill('#fecha', '2027-06-30'); await page.dispatchEvent('#fecha', 'change'); await page.waitForTimeout(2000);
  assert.ok((await doc(page)).revision > rev, 'guardado tras un cambio');
  // Trazas: familias, nodos y decisiones como objetos enlazables
  const objs = await page.evaluate(async () => { const M = await import('/modulos/roadmap/js/motor.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return (await M.objetosTrazables(io, PR.CARPETA_DEMO)).map(o => o.tipo); });
  for (const t of ['familia', 'nodo', 'decision']) assert.ok(objs.includes(t), t);
  // Revisor (M. Castillo en la demo): solo lectura, no se guarda
  await page.ir('modulos/roadmap/index.html?usuario=' + encodeURIComponent('DEMO\\mcastillo'), 6000);
  assert.match(await page.locator('#ro').innerText(), /Solo lectura/);
  const r2 = (await doc(page)).revision;
  await page.fill('#fecha', '2027-09-30'); await page.dispatchEvent('#fecha', 'change'); await page.waitForTimeout(2000);
  assert.equal((await doc(page)).revision, r2, 'sin rol de edición no se guarda');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Roadmap: estado común y, si otro guarda mientras tanto, no se pisa y se recarga con su versión', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 6000);
  assert.match(await page.locator('#cab').innerText(), /Sincronizado · r\d+/);
  // Otra sesión guarda y, enseguida (antes de que el sondeo lo vea), la página intenta guardar sobre su versión anterior
  const r = await page.evaluate(async () => {
    const RM = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    await RM.guardar(io, PR.CARPETA_DEMO, { cuenta: 'DEMO\\otro', usuario: 'otro', equipo: 'PC-otro' }, d => { d.escenario.familias[0].nombre = 'Cambiada por otro'; });
    const antes = (await RM.leer(io, PR.CARPETA_DEMO)).revision;
    const msg = await window.ROADMAP.guardarIteracion({ decisiones: [], revisado: {}, movimientos: [{ x: 1 }] }).then(() => 'guardado', e => e.message);
    return { msg, antes, despues: (await RM.leer(io, PR.CARPETA_DEMO)).revision };
  });
  assert.match(r.msg, /otra persona ha guardado cambios en Roadmap/);
  assert.equal(r.despues, r.antes, 'no se escribe');
  await page.waitForTimeout(6000);   // recarga a los 2,5 s
  assert.equal(await page.evaluate(() => window.SINERMAP.S.data.familias[0].nombre), 'Cambiada por otro');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
