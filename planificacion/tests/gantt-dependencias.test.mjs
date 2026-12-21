// Gantt: cómo se ven las dependencias (2.0.56). Selector «Dependencias» (Selección por defecto, Ruta crítica, Todas,
// Ninguna), resaltado de la actividad enfocada, contador «← N» con mini lista y columna «Pred.» con números EDT.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => {
  app = await openApp(); page = app.page; assert.equal(await loadCsv(page, fx('mini.csv')), true);
  await ev(() => { storeSet('pbs_plan_deps', ''); storeSet('pbs_plan_colpred', '');
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 10 }, { id: 'C1-T1', tipo: 'II', lag: 0 }]; commitTaskEdits(); openPlan(); });
  await page.waitForTimeout(200);
});
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const lineas = () => ev(() => [...document.querySelectorAll('svg[data-lineas] [data-dep]')].map(g => g.dataset.dep).sort());

test('por defecto (Selección) no hay flechas; al pasar por una actividad salen solo las suyas y lo demás se atenúa', async () => {
  assert.equal(await ev(() => document.getElementById('plan-deps').value), 'sel');
  assert.deepEqual(await lineas(), []);
  await page.hover('[data-fila="a:C2-T1"] [data-drag="move"]');
  assert.deepEqual(await lineas(), ['C1-T1>C2-T1', 'C1-T2>C2-T1']);
  const r = await ev(() => ({ foco: document.getElementById('gantt-scroll').classList.contains('dep-foco'),
    rel: [...document.querySelectorAll('[data-fila][data-rel]')].map(f => f.dataset.fila).sort(),
    entra: document.querySelector('[data-dep="C1-T2>C2-T1"]').style.getPropertyValue('--dep') }));
  assert.equal(r.foco, true);
  assert.deepEqual(r.rel, ['a:C1-T1', 'a:C1-T2', 'a:C2-T1']);
  assert.match(r.entra, /cyan-400/);   // las que llegan, en cian
  await page.hover('[data-fila="a:C1-T2"] [data-drag="move"]');   // la predecesora: su flecha sale (gris)
  assert.deepEqual(await lineas(), ['C1-T2>C2-T1']);
  assert.match(await ev(() => document.querySelector('[data-dep="C1-T2>C2-T1"]').style.getPropertyValue('--dep')), /slate-400/);
  await page.mouse.move(2, 2);
  assert.deepEqual(await lineas(), []);
  assert.equal(await ev(() => document.getElementById('gantt-scroll').classList.contains('dep-foco')), false);
});

test('pulsar una actividad (modo vista) fija el resaltado; pulsar fuera lo quita', async () => {
  await page.click('[data-fila="a:C2-T1"] [data-drag="move"]');
  await page.mouse.move(2, 2);
  assert.deepEqual(await lineas(), ['C1-T1>C2-T1', 'C1-T2>C2-T1']);
  await page.click('[data-fila="a:C2-T1"] [data-drag="move"]');
  await page.mouse.move(2, 2);
  assert.deepEqual(await lineas(), []);
});

test('Todas, Ruta crítica y Ninguna; la elección se recuerda', async () => {
  const todas = await ev(() => JSON.parse(document.querySelector('svg[data-lineas]').dataset.lineas).map(d => d.k).sort());
  assert.ok(todas.length >= 2);
  await ev(() => setPlanDeps('todas')); assert.deepEqual(await lineas(), todas);
  await ev(() => setPlanDeps('crit'));
  const crit = await ev(() => JSON.parse(document.querySelector('svg[data-lineas]').dataset.lineas).filter(d => d.crit).map(d => d.k).sort());
  assert.deepEqual(await lineas(), crit);
  await ev(() => setPlanDeps('ninguna')); assert.deepEqual(await lineas(), []);
  assert.equal(await ev(() => { openPlan(); return document.getElementById('plan-deps').value; }), 'ninguna');
  await ev(() => setPlanDeps('sel'));
});

test('mini lista: pulsar una predecesora lleva a su barra y la deja resaltada', async () => {
  await page.click('[data-fila="a:C2-T1"] [data-predchip]');
  await page.click('#ms-bubble [data-irpred="C1-T2"]');
  const r = await ev(() => ({ oculta: document.getElementById('ms-bubble').classList.contains('hidden'),
    rel: [...document.querySelectorAll('[data-fila][data-rel]')].map(f => f.dataset.fila).sort() }));
  assert.equal(r.oculta, true);
  assert.deepEqual(r.rel, ['a:C1-T2', 'a:C2-T1']);
  await page.mouse.click(2, 2);
});

test('columna «Pred.»: apagada por defecto; encendida, número EDT delante del nombre y predecesoras por número', async () => {
  assert.equal(await ev(() => document.querySelectorAll('[data-colpred]').length), 0);
  const r = await ev(() => { setPlanColPred(true);
    const num = id => document.querySelector(`[data-fila="a:${id}"] [data-edt]`).textContent.trim();
    return { c2t1: num('C2-T1'), c1t2: num('C1-T2'), c1t1: num('C1-T1'), pred: document.querySelector('[data-fila="a:C2-T1"] [data-colpred]').textContent.trim() }; });
  assert.equal(r.pred, `${r.c1t2}+10; ${r.c1t1}II`);
  assert.match(r.c2t1, /^\d+(\.\d+)+$/);
  await ev(() => setPlanColPred(false));
  assert.equal(await ev(() => document.querySelectorAll('[data-colpred]').length), 0);
});
