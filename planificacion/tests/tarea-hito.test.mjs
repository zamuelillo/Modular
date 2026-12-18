// Convertir una tarea en hito de su nodo (ficha de la tarea › «Convertir en hito»), salvo que Costes diga que tiene costes.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
const ev = (fn, arg) => page.evaluate(fn, arg);
beforeEach(async () => {
  if (app) await app.close();
  app = await openApp(); page = app.page; assert.equal(await loadCsv(page, fx('mini.csv')), true);
  await ev(() => { if (!editMode) toggleMode(); openPlan(); });
});
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });

const BLOQUEO = '«C1-T2» tiene costes en Costes (presupuesto, horas, gastos o un subcontrato comprometido): quítalos o pásalos a otra actividad antes de convertirla en hito.';
const CONFIRMA = 'La tarea pasa a ser un hito de «Componente 1». Se pierden su duración, recursos, avance y tramos.';
const SIN_LISTA = ' No se ha podido comprobar Costes: ábrelo una vez para que publique la lista.';
const estado = () => ev(() => {
  const it = planItems().find(i => i.id === 'C1-T2');
  return { tipo: it && it.type, nombre: it && it.name, pred: it && (it.pred || []).map(p => p.id), start: it && it.start, nodo: it && it.nodeId,
    tarea: globalNodes.C1.tasks.some(t => t.id === 'C1-T2'), hito: globalNodes.C1.milestones.find(m => m.id === 'C1-T2') || null };
});

test('sin predecesoras queda en la fecha en que acababa la tarea', async () => {
  const fin = await ev(() => { const it = planItems().find(i => i.id === 'C1-T2'); it.pred = []; return fromDay(schedule(gplan()).res['C1-T2'].e - 1); });
  await ev(() => convertirEnHito('C1-T2'));
  assert.equal((await estado()).start, fin); assert.equal(await ev(() => fromDay(schedule(gplan()).res['C1-T2'].s)), fin);
});

test('convertir: la tarea pasa a hito del nodo con su ID, nombre, predecesoras y la fecha en que acababa', async () => {
  const antes = await ev(() => { const it = planItems().find(i => i.id === 'C1-T2'); it.pred = [{ id: 'C1-T1', lag: 0 }];
    const r = schedule(gplan()).res['C1-T2']; return { nombre: it.name, fin: fromDay(r.e - 1) }; });
  assert.equal(await ev(() => convertirEnHito('C1-T2')), true);
  const s = await estado(), cae = await ev(() => fromDay(schedule(gplan()).res['C1-T2'].s));
  assert.deepEqual({ tipo: s.tipo, nombre: s.nombre, pred: s.pred, nodo: s.nodo, tarea: s.tarea, cae },
    { tipo: 'ms', nombre: antes.nombre, pred: ['C1-T1'], nodo: 'C1', tarea: false, cae: antes.fin });
  // anclado a su única predecesora: si esta se retrasa, el hito se mueve con ella
  const mueve = await ev(() => { const p = planItems().find(i => i.id === 'C1-T1'), r0 = schedule(gplan()).res['C1-T2'].s; p.dur = +p.dur + 5; return schedule(gplan()).res['C1-T2'].s - r0; });
  assert.ok(mueve > 0, 'se mueve con la predecesora');
  assert.deepEqual(s.hito, { id: 'C1-T2', title: antes.nombre, date: antes.fin });
  assert.equal(await ev(() => { const it = planItems().find(i => i.id === 'C1-T2'); return !!(it.tramos || it.tk || (it.res || []).length || it.dur); }), false, 'sin restos de tarea');
});

test('las sucesoras siguen dependiendo de él y no hay ciclos', async () => {
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; convertirEnHito('C1-T2'); });
  assert.deepEqual(await ev(() => planItems().find(i => i.id === 'C2-T1').pred.map(p => p.id)), ['C1-T2']);
  assert.equal(await ev(() => !!schedule(gplan()).cyc), false);
});

test('al recalcular la PBS sigue siendo un hito y la tarea no reaparece', async () => {
  await ev(() => { convertirEnHito('C1-T2'); syncTaskPlan(false); });
  const s = await estado(); assert.equal(s.tipo, 'ms'); assert.equal(s.tarea, false); assert.ok(s.hito);
});

test('con costes no se convierte y la ficha lo dice', async () => {
  await ev(() => { window.vxConCoste = async () => ({ hay: true, lista: ['C1-T2'] }); openAct('C1-T2'); });
  await page.click('#act-ms'); await page.waitForTimeout(200);
  assert.equal(await page.textContent('#act-err'), BLOQUEO);
  assert.equal(await page.isVisible('#confirm-modal'), false);
  assert.equal((await estado()).tipo, 'task');
});

test('sin costes pide confirmación y al aceptar la convierte', async () => {
  await ev(() => { window.vxConCoste = async () => ({ hay: true, lista: ['OTRA'] }); openAct('C1-T2'); });
  await page.click('#act-ms'); await page.waitForTimeout(200);
  assert.equal(await page.textContent('#cf-msg'), CONFIRMA);
  await page.click('#confirm-modal button[onclick="cfClose(true)"]');
  await page.waitForTimeout(300);
  assert.equal(await page.isVisible('#act-modal'), false);
  assert.equal((await estado()).tipo, 'ms');
});

test('si Costes no publica la lista, la confirmación lo avisa; sin Costes, no', async () => {
  await ev(() => { window.vxConCoste = async () => ({ hay: true, lista: null }); openAct('C1-T2'); });
  await page.click('#act-ms'); await page.waitForTimeout(200);
  assert.equal(await page.textContent('#cf-msg'), CONFIRMA + SIN_LISTA);
  await ev(() => { document.getElementById('confirm-modal').classList.add('hidden'); window.vxConCoste = async () => ({ hay: false, lista: null }); });
  await page.click('#act-ms'); await page.waitForTimeout(200);
  assert.equal(await page.textContent('#cf-msg'), CONFIRMA);
});

test('el botón no sale en hitos, en actividades nuevas ni en solo lectura', async () => {
  const vis = () => page.isVisible('#act-ms');
  await ev(() => openAct('C1-T2')); assert.equal(await vis(), true);
  await ev(() => { closeAct(); const h = planItems().find(i => i.type === 'ms'); openAct(h.id); }); assert.equal(await vis(), false, 'hito');
  await ev(() => { closeAct(); openAct(null, 'task', 'C1'); }); assert.equal(await vis(), false, 'nueva');
  await ev(() => { closeAct(); toggleMode(); openAct('C1-T2'); }); assert.equal(await vis(), false, 'solo lectura');
});

test('con inicio fijado lejos de su predecesora, el hito cae igualmente donde acababa la tarea', async () => {
  const fin = await ev(() => { const it = planItems().find(i => i.id === 'C1-T2'); it.pred = [{ id: 'C1-T1', lag: 0 }];
    const r1 = schedule(gplan()).res['C1-T1']; it.start = fromDay(r1.e + 63);
    return fromDay(schedule(gplan()).res['C1-T2'].e - 1); });
  await ev(() => convertirEnHito('C1-T2'));
  assert.equal(await ev(() => fromDay(schedule(gplan()).res['C1-T2'].s)), fin);
  assert.equal((await estado()).hito.date, fin);
  await ev(() => syncTaskPlan(false));
  assert.equal((await estado()).hito.date, fin, 'la PBS guarda la misma fecha');
});

test('las sucesoras no se mueven: ni las fin→inicio ni las inicio→inicio', async () => {
  const antes = await ev(() => { const a = planItems().find(i => i.id === 'C2-T1'); a.pred = [{ id: 'C1-T2', lag: 0 }]; a.start = '';
    const b = planItems().find(i => i.id === 'C1-T1'); b.pred = [{ id: 'C1-T2', lag: 2, tipo: 'II' }]; b.start = ''; b.pr = 0; globalNodes.C1.tasks[0].pr = 0;   // sin avance: una tarea con avance no se mueve
    const s = schedule(gplan()).res; return [s['C2-T1'].s, s['C1-T1'].s]; });
  await ev(() => convertirEnHito('C1-T2'));
  assert.deepEqual(await ev(() => { const s = schedule(gplan()).res; return [s['C2-T1'].s, s['C1-T1'].s]; }), antes);
});

test('si era la única tarea de su nodo, no aparece una actividad nueva del nodo', async () => {
  const solo = await ev(() => globalNodes.C2.tasks.map(t => t.id));
  assert.deepEqual(solo, ['C2-T1'], 'C2 tiene una sola tarea en mini.csv');
  await ev(() => { convertirEnHito('C2-T1'); syncTaskPlan(false); });
  assert.deepEqual(await ev(() => nodeItems('C2').map(i => i.id + ':' + i.type)), ['C2-T1:ms']);
});
