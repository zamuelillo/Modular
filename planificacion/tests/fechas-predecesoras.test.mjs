// Las fechas de la PBS (tareas, nodos e hitos) siguen a las predecesoras, como las barras del Gantt.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
const ev = (fn, arg) => page.evaluate(fn, arg);
beforeEach(async () => {
  if (app) await app.close();
  app = await openApp(); page = app.page; assert.equal(await loadCsv(page, fx('mini.csv')), true);
  await ev(() => { if (!editMode) toggleMode(); });
});
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });

// C2-T1 (1–12 mar) depende de C1-T2 (acaba el 26 feb) con 10 días hábiles de desfase: pasa al 15–26 mar
const empujar = lag => ev(lag => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag }]; commitTaskEdits();
  const n = globalNodes.C2, t = n.tasks[0]; return { tarea: [t.s, t.e], nodo: [n.start, n.due], s1: globalNodes.S1.due }; }, lag);

test('una tarea empujada por su predecesora cambia sus fechas en la PBS y las de su nodo', async () => {
  const r = await empujar(10);
  assert.deepEqual(r.tarea, ['2027-03-15', '2027-03-26']);
  assert.deepEqual(r.nodo, ['2027-03-15', '2027-03-26']);
});

test('si la predecesora deja de empujar, la tarea vuelve a su fecha', async () => {
  await empujar(10);
  const r = await empujar(0);
  assert.deepEqual(r.tarea, ['2027-03-01', '2027-03-12']);
  assert.deepEqual(r.nodo, ['2027-03-01', '2027-03-12']);
});

test('una fecha puesta a mano en la PBS después de la que permite la predecesora se respeta', async () => {
  await empujar(10);
  const r = await ev(() => { const t = globalNodes.C2.tasks[0]; t.s = '2027-04-05'; t.e = '2027-04-16'; commitTaskEdits(); return [t.s, t.e]; });
  assert.deepEqual(r, ['2027-04-05', '2027-04-16']);
});

test('un hito con varias predecesoras toma en la PBS la fecha a la que le empujan y el Gantt sigue avisando del retraso', async () => {
  const r = await ev(() => {
    globalNodes.C2.milestones.push({ id: 'HB', title: 'Revisión', date: '2027-03-12' }); syncTaskPlan(false);
    planItems().find(i => i.id === 'HB').pred = [{ id: 'C2-T1', lag: 0 }, { id: 'C1-T2', lag: 0 }];
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 10 }]; commitTaskEdits();
    const sch = schedule(gplan()); return { fecha: globalNodes.C2.milestones.find(m => m.id === 'HB').date, late: sch.res.HB.late, dias: sch.res.HB.lateDays };
  });
  assert.equal(r.fecha, '2027-03-26');
  assert.equal(r.late, true);
});

test('un nodo sin tareas sigue a su actividad cuando la empujan', async () => {
  const r = await ev(() => { planItems().find(i => i.id === 'C3-A').pred = [{ id: 'C2-T1', lag: 60 }]; commitTaskEdits(); return [globalNodes.C3.start, globalNodes.C3.due]; });
  assert.notEqual(r[0], '2027-05-03');
  assert.ok(r[0] > '2027-05-03' && r[1] > '2027-05-31', JSON.stringify(r));
});
