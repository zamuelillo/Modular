// Planificación: un producto desactivado en modo edición no se ve en visualización (inicio, indicadores, Gantt global,
// informes), pero sus datos se conservan y vuelve a verse al activarlo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Planificación: desactivar un producto lo oculta en visualización sin borrar sus datos', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo(3, 6000);
  const id = 'PROD-TAC';
  const estado = () => page.evaluate(i => ({ tarjeta: document.getElementById('home-container').innerText.includes(i), productos: productsList().length,
    gantt: planHTML(null).includes(globalNodes[i].name), informes: scopeNodes().some(n => n.id === i), existe: !!globalNodes[i], tareas: globalNodes[i].tasks.length }), id);
  const antes = await estado();
  assert.ok(antes.tarjeta && antes.gantt && antes.informes, JSON.stringify(antes));
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  await page.locator('#home-container > * >> text=' + id).first().locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]').locator('input[type=checkbox]').uncheck();
  await page.waitForTimeout(400);
  assert.ok((await page.locator('#home-container').innerText()).includes('DESACTIVADO'), 'en edición se ve, marcado');
  await page.click('#mode-btn'); await page.waitForTimeout(600);
  const despues = await estado();
  assert.deepEqual({ tarjeta: despues.tarjeta, gantt: despues.gantt, informes: despues.informes }, { tarjeta: false, gantt: false, informes: false });
  assert.equal(despues.productos, antes.productos - 1);
  assert.equal(despues.existe, true); assert.equal(despues.tareas, antes.tareas, 'sus datos se conservan');
  // Se guarda (columna Active del CSV) y se puede reactivar
  assert.match(await page.evaluate(() => document.getElementById('csv-input').value), /;no\s*$/m);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  await page.locator('#home-container > * >> text=' + id).first().locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]').locator('input[type=checkbox]').check();
  await page.click('#mode-btn'); await page.waitForTimeout(600);
  assert.equal((await estado()).tarjeta, true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: la planificación se exporta en PDF (Gantt) y para Microsoft Project (XML)', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo(3, 6000);
  await page.evaluate(() => openPlan()); await page.waitForTimeout(800);
  const bajar = async texto => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click(`button:has-text("${texto}")`)]);
    const fs = await import('node:fs'); return { nombre: dl.suggestedFilename(), bytes: fs.readFileSync(await dl.path()) }; };
  // Una dependencia fin-inicio con 2 días de desfase entre dos actividades
  await page.evaluate(() => { const its = planItems().filter(i => i.type !== 'ms'); its[1].pred = [{ id: its[0].id, lag: 2 }]; });
  // Project: XML bien formado, con la jerarquía de la PBS, actividades, dependencias, recursos y calendario
  const x = await bajar('EXPORTAR A PROJECT');
  assert.match(x.nombre, /^planificacion-.*\.xml$/);
  const r = await page.evaluate(t => { const d = new DOMParser().parseFromString(t, 'application/xml'), q = s => d.getElementsByTagName(s);
    const tareas = [...q('Task')], acts = planExportRows(null).rows;
    return { error: !!q('parsererror').length, ns: d.documentElement.namespaceURI, tareas: tareas.length, filas: acts.length, resumen: tareas.filter(t => t.querySelector('Summary').textContent === '1').length,
      niveles: Math.max(...tareas.map(t => +t.querySelector('OutlineLevel').textContent)), preds: q('PredecessorLink').length, recursos: q('Resource').length, asignaciones: q('Assignment').length,
      dias: q('WeekDay').length, predsDatos: acts.filter(a => a.kind === 'act').reduce((n, a) => n + (a.i.pred || []).filter(p => acts.some(b => b.kind === 'act' && b.i.id === p.id)).length, 0), hitos: tareas.filter(t => t.querySelector('Milestone').textContent === '1').length,
      fechas: tareas.every(t => /^\d{4}-\d{2}-\d{2}T08:00:00$/.test(t.querySelector('Start').textContent) && t.querySelector('Start').textContent.slice(0, 10) <= t.querySelector('Finish').textContent.slice(0, 10)) }; }, x.bytes.toString('utf8'));
  assert.equal(r.error, false); assert.equal(r.ns, 'http://schemas.microsoft.com/project');
  assert.equal(r.tareas, r.filas); assert.ok(r.resumen > 0 && r.niveles >= 3, JSON.stringify(r));
  assert.equal(r.preds, r.predsDatos, 'una dependencia por cada predecesora'); assert.ok(r.preds >= 1); assert.ok(x.bytes.toString('utf8').includes('<LinkLag>9600</LinkLag>'), 'desfase de 2 días en décimas de minuto'); assert.ok(r.recursos > 0 && r.asignaciones > 0 && r.dias === 7 && r.fechas, JSON.stringify(r));
  // PDF: un fichero PDF real (jsPDF), con una página o más
  const p = await bajar('EXPORTAR PDF');
  assert.match(p.nombre, /^planificacion-.*\.pdf$/); assert.equal(p.bytes.subarray(0, 5).toString(), '%PDF-');
  assert.ok((p.bytes.toString('latin1').match(/\/Type \/Page\b/g) || []).length >= 1);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: escala de tiempos (días, semanas, meses, trimestres, ajustar), «Hoy» y la escala se recuerda', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo(3, 6000);
  await page.evaluate(() => openPlan()); await page.waitForTimeout(600);
  const medir = () => page.evaluate(() => { const s = document.getElementById('gantt-scroll'); return { ancho: s.scrollWidth, visible: s.clientWidth, x: s.scrollLeft,
    marcas: [...s.querySelectorAll('.h-6 span.absolute')].slice(0, 3).map(e => e.textContent) }; });
  const ajustar = await medir();
  assert.ok(ajustar.ancho <= ajustar.visible + 2, 'ajustar: todo el plan cabe');
  const anchos = {};
  for (const [k, n] of [['trimestres', 'Trimestres'], ['meses', 'Meses'], ['semanas', 'Semanas'], ['dias', 'Días']]) {
    await page.click(`button[title="Escala: ${n}"]`); await page.waitForTimeout(500); anchos[k] = await medir();
  }
  assert.ok(anchos.trimestres.ancho < anchos.meses.ancho && anchos.meses.ancho < anchos.semanas.ancho && anchos.semanas.ancho < anchos.dias.ancho, JSON.stringify(anchos));
  assert.match(anchos.trimestres.marcas[0], /^T[1-4] \d{4}$/); assert.match(anchos.semanas.marcas[0], /^\d{2}\/\d{2}$/); assert.match(anchos.dias.marcas[0], /^\d{1,2}( [a-z]{3})?$/);
  assert.ok(anchos.dias.x > 0, '«Hoy» desplaza el calendario');
  // La columna de nombres no se va al desplazar
  await page.evaluate(() => { document.getElementById('gantt-scroll').scrollLeft = 3000; });
  assert.ok(await page.evaluate(() => { const c = document.querySelector('#gantt-scroll .sticky'); return c.getBoundingClientRect().left - document.getElementById('gantt-scroll').getBoundingClientRect().left < 2; }));
  // Se recuerda
  await page.evaluate(() => { goHome(); openPlan(); }); await page.waitForTimeout(500);
  assert.equal(await page.getAttribute('button[title="Escala: Días"]', 'aria-pressed'), 'true');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
