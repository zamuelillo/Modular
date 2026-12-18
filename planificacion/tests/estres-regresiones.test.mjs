// Fallos que encontró la prueba de estrés (estres.test.mjs), cada uno fijado con su caso mínimo.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
const ev = (fn, arg) => page.evaluate(fn, arg);
beforeEach(async () => {
  if (app) await app.close();
  app = await openApp(); page = app.page; assert.equal(await loadCsv(page, fx('mini.csv')), true);
  await ev(() => { if (!editMode) toggleMode(); window.uiConfirm = (m, ok) => ok && ok(); });
});
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });

test('un hito con fecha propia y dos predecesoras conserva su fecha si se borra la tarea de una de ellas', async () => {
  const r = await ev(() => {
    globalNodes.C1.milestones.push({ id: 'H9', title: 'Revisión', date: '2027-06-01' }); syncTaskPlan(false);
    const h = planItems().find(i => i.id === 'H9'); h.pred = [{ id: 'C1-T1', lag: 0 }, { id: 'C2-T1', lag: 0, tipo: 'II' }]; commitTaskEdits();
    delTask('C1', 0);
    const a = [globalNodes.C1.milestones[0].date, schedule(gplan()).res.H9.s];
    commitTaskEdits();
    return { a, b: [globalNodes.C1.milestones[0].date, schedule(gplan()).res.H9.s], d: toDay('2027-06-01'), anclado: !!ancla(planItems().find(i => i.id === 'H9')) };
  });
  assert.equal(r.a[0], '2027-06-01');
  assert.deepEqual(r.b, r.a, 'estable al volver a guardar');
  assert.equal(r.b[1], r.d);
  assert.equal(r.anclado, false);
});

test('soltar un hito sobre una actividad que depende de él no crea una dependencia circular', async () => {
  const r = await ev(() => {
    globalNodes.C1.milestones.push({ id: 'H9', title: 'Revisión', date: '2027-06-01' }); syncTaskPlan(false);
    const t = planItems().find(i => i.id === 'C2-T1'); t.pred = [{ id: 'H9', lag: 0 }]; commitTaskEdits();
    const h = planItems().find(i => i.id === 'H9');
    const fin = schedule(gplan()).res['C2-T1'].e;   // soltado después del fin de la barra: se anclaría a su fin
    moverHito({ kind: 'plan', id: 'H9', d: fin + 3, delta: 0, destino: 'a:C2-T1' });
    return { cyc: !!schedule(gplan()).cyc, pred: h.pred.map(p => p.id), fecha: globalNodes.C1.milestones[0].date };
  });
  assert.equal(r.cyc, false);
  assert.deepEqual(r.pred, []);
  assert.equal(r.fecha, '2027-06-01');
});

const conHitoSinFecha = () => ev(() => {
  globalNodes.C1.milestones.push({ id: 'H9', title: 'Revisión', date: '' }); syncTaskPlan(false);
  planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'H9', lag: 0, tipo: 'FF' }]; commitTaskEdits();
});
const predsC2 = () => ev(() => JSON.stringify(planItems().find(i => i.id === 'C2-T1').pred));

test('reimportar el XML de Project exportado conserva la dependencia con un hito sin fecha', async () => {
  await conHitoSinFecha(); const antes = await predsC2();
  await ev(() => aplicarProject(analizarProject(leerMspdi(planToMspdi()), { modo: 'nodos', nodo: treeRoots[0].id })));
  assert.equal(await predsC2(), antes);
});

test('reimportar el CSV de planificación exportado conserva la dependencia con un hito sin fecha', async () => {
  await conHitoSinFecha(); const antes = await predsC2();
  await ev(() => { exportPlanCsv(); const t = document.getElementById('txt-out').value; document.getElementById('list-modal').classList.add('hidden');
    openImport(''); asiCargar(t, 'plan.csv'); asiIr(2); asiAplicar(); closeImport(); });
  assert.equal(await predsC2(), antes);
});

test('mover una actividad a un nodo sin tareas ni actividades: el nodo toma sus fechas y queda estable', async () => {
  const csv = fx('mini.csv').trim() + '\nC4;S1;Component;Componente 4;5;0;On Track;0;;;Familia A;Luis;Luis;2027-09-01;2027-09-30;;;\n';
  assert.equal(await loadCsv(page, csv), true);
  const r = await ev(() => {
    if (!editMode) toggleMode();
    nodePlans().C4 = []; dbSave();   // la actividad propia de C4 se borró
    moverActividad('C3-A', 'n:C4', 'dentro');
    const a = [globalNodes.C4.start, globalNodes.C4.due, planItems().find(i => i.id === 'C3-A').start];
    commitTaskEdits();
    return { a, b: [globalNodes.C4.start, globalNodes.C4.due, planItems().find(i => i.id === 'C3-A').start] };
  });
  assert.deepEqual(r.a, ['2027-05-03', '2027-05-31', '2027-05-03']);
  assert.deepEqual(r.b, r.a, 'estable al volver a guardar');
});

test('cargar la PBS a mano no duplica la actividad propia de un nodo que se movió a otro nodo', async () => {
  const r = await ev(() => {
    moverActividad('C3-A', 'n:C1', 'dentro');
    document.getElementById('csv-input').value = cur().csv; processData(true);
    return planItems().filter(i => i.id === 'C3-A').map(i => i.nodeId);
  });
  assert.deepEqual(r, ['C1']);
});

test('convertir una tarea en hito no deja dos elementos con el mismo ID', async () => {
  const r = await ev(() => {
    convertirEnHito('C1-T2'); commitTaskEdits();
    update('C1', n => { n.tasks.push({ text: 'Nueva', done: false, pr: 0, w: 0, o: '', s: '2027-03-01', e: '2027-03-05' }); normW(n.tasks); });
    const ids = planItems().map(i => i.id); return ids.filter((x, k) => ids.indexOf(x) !== k);
  });
  assert.deepEqual(r, []);
});

test('una tarea sin fecha no toma fecha al reimportar el CSV de planificación ni el XML de Project', async () => {
  const r = await ev(() => {
    update('C1', n => { n.tasks.push({ text: 'Sin fecha', done: false, pr: 0, w: 0, o: '', s: '', e: '' }); normW(n.tasks); });
    exportPlanCsv(); const t = document.getElementById('txt-out').value; document.getElementById('list-modal').classList.add('hidden');
    openImport(''); asiCargar(t, 'plan.csv'); asiIr(2); asiAplicar(); closeImport();
    const csv = globalNodes.C1.tasks.at(-1).s;
    aplicarProject(analizarProject(leerMspdi(planToMspdi()), { modo: 'nodos', nodo: treeRoots[0].id }));
    return [csv, globalNodes.C1.tasks.at(-1).s];
  });
  assert.deepEqual(r, ['', '']);
});

test('una predecesora inicio-fin sobre una tarea larga no rompe el Gantt', async () => {
  const r = await ev(() => {
    const t = planItems().find(i => i.id === 'C3-A'); t.dur = 400; t.pred = [{ id: 'C1-T1', lag: 0, tipo: 'IF' }]; fechasPorPredecesoras(); dbSave();
    try { openPlan(); const r = schedule(gplan()).res['C3-A']; return isFinite(r.s) && document.querySelectorAll('[data-id="C3-A"]').length > 0; } catch (e) { return e.message; }
  });
  assert.equal(r, true);
});
