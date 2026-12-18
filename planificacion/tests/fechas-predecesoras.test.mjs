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

// ---- Como MS Project: con predecesoras, la tarea empieza en cuanto lo permiten (se adelanta y se retrasa sola) ----
const fechasC2 = () => ev(() => { const t = globalNodes.C2.tasks[0]; return [t.s, t.e]; });
const acortarC1T2 = () => ev(() => { const t = globalNodes.C1.tasks.find(x => x.id === 'C1-T2'); t.e = '2027-02-12'; commitTaskEdits(); });

test('si la predecesora acaba antes, la tarea se adelanta', async () => {
  await ev(() => { const t = globalNodes.C2.tasks[0]; t.s = '2027-03-15'; t.e = '2027-03-26'; commitTaskEdits(); });   // con hueco de dos semanas
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; commitTaskEdits(); });
  assert.deepEqual(await fechasC2(), ['2027-03-01', '2027-03-12'], 'al enlazarla queda pegada a su predecesora');
  await acortarC1T2();
  assert.deepEqual(await fechasC2(), ['2027-02-15', '2027-02-26']);
});

test('moverla más tarde guarda el hueco como desfase y sigue atada a la predecesora', async () => {
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; commitTaskEdits(); });
  const lag = await ev(() => { const it = planItems().find(i => i.id === 'C2-T1'); it.start = '2027-03-15'; itemToTask(it); commitTaskEdits(); return planItems().find(i => i.id === 'C2-T1').pred[0].lag; });
  assert.equal(lag, 10);
  assert.deepEqual(await fechasC2(), ['2027-03-15', '2027-03-26']);
  await acortarC1T2();
  assert.deepEqual(await fechasC2(), ['2027-03-01', '2027-03-12'], 'se adelanta con su predecesora y conserva el hueco');
});

test('una actividad suelta o automática con predecesoras también se pega a ellas', async () => {
  const r = await ev(() => { planItems().find(i => i.id === 'C3-A').pred = [{ id: 'C2-T1', lag: 0 }]; commitTaskEdits();
    return { s: fromDay(schedule(gplan()).res['C3-A'].s), nodo: globalNodes.C3.start }; });
  assert.equal(r.s, '2027-03-15');
  assert.equal(r.nodo, '2027-03-15');
});

test('al abrir una PBS de la 2.0.48 no se pierde el desfase ni se mueve lo que ya estaba empujado', async () => {
  const r = await ev(() => {
    const it = planItems().find(i => i.id === 'C2-T1'), t = globalNodes.C2.tasks[0];
    it.pred = [{ id: 'C1-T2', lag: 10 }]; it.start = '2027-03-01'; it.fp = { s: '2027-03-15', e: '2027-03-26' }; t.s = '2027-03-15'; t.e = '2027-03-26';
    delete cur().asap; syncTaskPlan(false);
    const x = planItems().find(i => i.id === 'C2-T1'); return { lag: x.pred[0].lag, fechas: [t.s, t.e] };
  });
  assert.equal(r.lag, 10);
  assert.deepEqual(r.fechas, ['2027-03-15', '2027-03-26']);
});

// ---- Las predecesoras se leen en pequeño en la lista del Gantt y en la ficha del nodo ----
test('la lista del Gantt y la ficha del nodo dicen las predecesoras de cada tarea', async () => {
  const r = await ev(() => {
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 10 }, { id: 'C1-T1', tipo: 'II', lag: 0 }]; commitTaskEdits();
    openPlan(); const fila = document.querySelector('[data-fila="a:C2-T1"]').textContent;
    goNode('C2'); const ficha = document.body.textContent;
    return { fila, ficha, txt: predsTxt(planItems().find(i => i.id === 'C2-T1')) };
  });
  assert.equal(r.txt, '← Fabricación +10, Diseño II');
  assert.match(r.fila, /← Fabricación \+10, Diseño II/);
  assert.match(r.ficha, /← Fabricación \+10, Diseño II/);
});
