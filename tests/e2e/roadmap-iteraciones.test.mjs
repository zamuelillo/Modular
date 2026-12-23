// Roadmap por iteraciones: vista Iteraciones (estado de cada hito por ventanas y ensayos), mover una ventana con motivo
// e historial, decisión de iteración del Responsable, que «Reiniciar simulación» no las borre, escenarios guardados antes
// de las ventanas y el Revisor sin botones de decisión ni de mover ventanas.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const doc = page => page.evaluate(async () => { const P = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return P.leer(io, PR.CARPETA_DEMO); });
const vista = async (page, v) => { await page.evaluate(v => { location.hash = '#' + v; }, v); await page.waitForTimeout(400); };
const hito = (page, id) => page.locator(`article.hito[data-id="${id}"]`);

test('Roadmap: iteraciones, ventanas movidas, decisiones y Revisor', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 6000);
  await vista(page, 'iteraciones');
  assert.equal(await hito(page, 'Q-INS').locator('.estado').textContent(), 'Entra');

  // Mover la ventana V1 del SIL más allá de la fecha de «INS calificada»
  await vista(page, 'calendario');
  await page.click('[data-act="vmovabrir"][data-i="INF-SIL"][data-v="V1"]');
  await page.fill('#vm-ini', '2028-06-01'); await page.fill('#vm-fin', '2028-08-31'); await page.fill('#vm-mot', 'Mantenimiento del laboratorio');
  await page.click('[data-act="vmov"]'); await page.waitForTimeout(500);
  assert.match(await page.locator('.vhist').first().innerText(), /Mantenimiento del laboratorio/);
  await vista(page, 'iteraciones');
  const q = hito(page, 'Q-INS');
  assert.equal(await q.locator('.estado').textContent(), 'No entra');
  assert.equal(await q.locator('.novedad').count(), 1);
  assert.match(await q.locator('.causas').innerText(), /E-INS-Q/);
  await page.waitForTimeout(1500);
  let d = await doc(page);
  assert.equal(d.iteracion.movimientos.length, 1);
  const v1 = d.escenario.ventanas.find(v => v.infra === 'INF-SIL' && v.id === 'V1');
  assert.equal(v1.inicio, '2028-06-01'); assert.equal(v1.inicioPlan, '2027-01-15');

  // Decisión de iteración: replanificar «INS calificada»
  await page.selectOption('#itd-acc-Q-INS', 'replanificar');
  await page.fill('#itd-fecha-Q-INS', '2028-12-31'); await page.fill('#itd-mot-Q-INS', 'Nueva ventana del SIL');
  await page.click('[data-act="itdec"][data-id="Q-INS"]'); await page.waitForTimeout(500);
  assert.equal(await hito(page, 'Q-INS').locator('.estado').textContent(), 'Entra');
  assert.equal(await hito(page, 'Q-INS').locator('.novedad').count(), 0);
  await page.waitForTimeout(1500);
  d = await doc(page);
  assert.equal(d.iteracion.decisiones[0].accion, 'replanificar'); assert.equal(d.iteracion.decisiones[0].motivo, 'Nueva ventana del SIL');

  // Reiniciar simulación no deshace la ventana ni la decisión
  await page.click('#resetBtn'); await page.click('#resetBtn'); await page.waitForTimeout(2000);
  d = await doc(page);
  assert.equal(d.escenario.ventanas.find(v => v.infra === 'INF-SIL' && v.id === 'V1').inicio, '2028-06-01');
  assert.equal(d.iteracion.decisiones.length, 1); assert.equal(d.iteracion.movimientos.length, 1);

  // Escenario guardado antes de las ventanas: se migra y no se rechaza
  await page.evaluate(async () => {
    const P = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), ident = await PR.identidad(io);
    await P.guardar(io, PR.CARPETA_DEMO, ident, d => { const e = d.escenario; delete e.ventanas; delete e.ensayos;
      e.incrementos = e.incrementos.filter(h => !/^Q-/.test(h.id)).map(({ nodo, requiere, ensayos, ...h }) => h); });
  });
  await page.ir('modulos/roadmap/index.html#iteraciones', 6000);
  assert.ok(!/error\(es\) y se ha cargado la demostración/.test(await page.locator('#log').innerText()));
  assert.match(await page.locator('#log').innerText(), /Añadidas las ventanas/);
  assert.ok(await page.locator('article.hito').count() > 0);

  // Revisor: sin decisiones ni movimientos de ventana
  await page.ir('modulos/roadmap/index.html?usuario=' + encodeURIComponent('DEMO\\mcastillo') + '#iteraciones', 6000);
  assert.equal(await page.locator('[data-act="itdec"]').count(), 0);
  await vista(page, 'calendario');
  assert.equal(await page.locator('[data-act="vmovabrir"]').count(), 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Roadmap: datos de iteracion manipulados no inyectan HTML y una copia JSON antigua se migra (revisión final)', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 5000);
  const malo = '<img src=x onerror="window.__xss=1">';
  await page.evaluate(async malo => {
    const P = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), ident = await PR.identidad(io);
    await P.guardar(io, PR.CARPETA_DEMO, ident, d => { d.iteracion = { decisiones: [{ id: 'DI-x', hito: 'Q-INS', accion: 'replanificar', fecha: malo, motivo: 'm', ts: '2026-01-01T00:00:00Z' }],
      revisado: {}, movimientos: [{ ts: '2026-01-01T00:00:00Z', infra: 'INF-SIL', ventana: 'V1', de: { inicio: malo, estado: 'confirmada' }, a: { inicio: '2027-01-01', fin: malo, estado: 'confirmada' }, motivo: 'm' }] }; });
  }, malo);
  await page.ir('modulos/roadmap/index.html#calendario', 6000);
  assert.equal(await page.locator('img[src="x"]').count(), 0, 'Infraestructura sin HTML inyectado');
  await page.evaluate(() => { location.hash = '#iteraciones'; }); await page.waitForTimeout(600);
  assert.equal(await page.locator('img[src="x"]').count(), 0, 'Iteraciones sin HTML inyectado');
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.ok(await page.locator('article.hito[data-id="Q-INS"]').count() === 1);
  // Copia JSON exportada antes de 2.0.6 (sin ventanas ni ensayos): al importarla se crean las ventanas V1
  const n = await page.evaluate(() => { const e = JSON.parse(JSON.stringify(S.data)); delete e.ventanas; delete e.ensayos;
    e.incrementos = e.incrementos.filter(h => !/^Q-/.test(h.id)).map(({ nodo, requiere, ensayos, ...h }) => h);
    const r = Persist.unpack({ app: 'SinerMap', escenario: e }); return { v: r.data.ventanas.length, i: r.data.infraestructuras.length, errs: validate(r.data).length }; });
  assert.equal(n.v, n.i); assert.equal(n.errs, 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Roadmap: motivo conservado, iteración incompleta, migración guardada y sin pisar el guardado de otro (2.0.8)', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 5000);
  const original = (await doc(page)).escenario;
  const guardarOtro = (caso, esc0) => page.evaluate(async ([caso, esc0]) => { const P = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), ident = await PR.identidad(io);
    await P.guardar(io, PR.CARPETA_DEMO, ident, d => { if (caso === 'antiguo') { const e = d.escenario; delete e.ventanas; delete e.ensayos; e.incrementos = e.incrementos.map(({ ensayos, ...h }) => h); d.iteracion = { decisiones: null }; } else if (caso === 'restaurar') { d.escenario = esc0; d.iteracion = { movimientos: 'x' }; } else d.escenario.meta.nombre = 'Cambiado por otro'; }); }, [caso, esc0 || null]);
  // Escenario antiguo e iteración incompleta: al cargar se convierte y se guarda solo
  await guardarOtro('antiguo');
  await page.ir('modulos/roadmap/index.html#calendario', 6000);
  await page.waitForTimeout(1500);
  let d = await doc(page);
  assert.ok(Array.isArray(d.escenario.ventanas) && d.escenario.ventanas.length > 0, 'migración guardada');
  // Escenario completo otra vez, con otra iteración incompleta
  await guardarOtro('restaurar', original);
  await page.ir('modulos/roadmap/index.html#calendario', 6000);
  // Mover la ventana del SIL con la iteración incompleta: no falla
  await page.click('[data-act="vmovabrir"][data-i="INF-SIL"][data-v="V1"]');
  await page.fill('#vm-ini', '2028-06-01'); await page.fill('#vm-fin', '2028-08-31'); await page.fill('#vm-mot', 'Mantenimiento');
  await page.click('[data-act="vmov"]'); await page.waitForTimeout(1500);
  d = await doc(page); assert.equal(d.iteracion.movimientos.length, 1);
  // El motivo escrito se conserva al cambiar la acción
  await vista(page, 'iteraciones');
  await page.fill('#itd-mot-Q-INS', 'Motivo a medias');
  await page.selectOption('#itd-acc-Q-INS', 'replanificar');
  assert.equal(await page.inputValue('#itd-mot-Q-INS'), 'Motivo a medias');
  // Otra persona guarda entretanto: la decisión no la pisa, se avisa y se recarga
  await guardarOtro('otro');
  await page.fill('#itd-fecha-Q-INS', '2028-12-31');
  await page.click('[data-act="itdec"][data-id="Q-INS"]');
  await page.waitForTimeout(5000);
  d = await doc(page);
  assert.equal(d.escenario.meta.nombre, 'Cambiado por otro');
  assert.equal(d.iteracion.decisiones.length, 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
