// Tipos de dependencia (FI, II, FF, IF), tramos, dependencias entre nodos, línea base y fecha límite (2.0.18).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const fresh = async (csv = fx('mini.csv')) => { await ev(() => { cur().nodePlans = {}; cur().seeded = {}; delete cur().lineasBase; delete cur().lineaBaseActiva; }); assert.equal(await loadCsv(page, csv), true); };
/* C2-T1 con un inicio y unas predecesoras; devuelve [inicio, último día] de C2-T1. */
const conPred = (start, pred) => ev(([start, pred]) => {
  const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = start; it.pred = pred;
  const s = schedule(gplan()).res['C2-T1']; return [fromDay(s.s), fromDay(s.e - 1)];
}, [start, pred]);

// ---------- Task 1: tipos de relación
test('II con desfase 2: la sucesora empieza 2 días hábiles después del inicio de la predecesora', async () => {
  await fresh();
  assert.deepEqual((await conPred('2027-01-04', [{ id: 'C1-T2', lag: 2, tipo: 'II' }]))[0], '2027-01-20');
});
test('FF: la sucesora acaba con la predecesora', async () => {
  await fresh();
  assert.deepEqual(await conPred('2027-01-04', [{ id: 'C1-T2', lag: 0, tipo: 'FF' }]), ['2027-02-15', '2027-02-26']);
});
test('IF: la sucesora acaba cuando empieza la predecesora', async () => {
  await fresh();
  assert.deepEqual(await conPred('2026-12-01', [{ id: 'C1-T2', lag: 0, tipo: 'IF' }]), ['2027-01-04', '2027-01-15']);
});
test('FF encadena el camino crítico', async () => {
  await fresh();
  const r = await ev(() => { nodePlans().C3 = []; const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = ''; it.pred = [{ id: 'C1-T2', lag: 0, tipo: 'FF' }]; const s = schedule(gplan()).res; return [s['C1-T2'].crit, s['C2-T1'].crit]; });   // sin la actividad de C3, que acaba más tarde
  assert.deepEqual(r, [true, true]);
});
test('II: holgura de la sucesora y la predecesora sigue en el camino crítico', async () => {
  await fresh();
  const r = await ev(() => { nodePlans().C3 = []; const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = ''; it.pred = [{ id: 'C1-T2', lag: 0, tipo: 'II' }]; const s = schedule(gplan()).res; return [s['C1-T2'].crit, s['C2-T1'].slack, fromDay(s['C2-T1'].s)]; });
  assert.deepEqual(r, [true, 20, '2027-01-18']);
});
test('sin tipo es fin-inicio (PBS de antes)', async () => {
  await fresh();
  const r = await ev(() => {
    const foto = () => { const s = schedule(gplan()).res; return JSON.stringify(Object.keys(s).sort().map(k => [k, s[k].es, s[k].ef, s[k].slack, s[k].crit])); };
    const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = ''; it.pred = [{ id: 'C1-T2', lag: 1 }]; const a = foto();
    it.pred = [{ id: 'C1-T2', lag: 1, tipo: 'FI' }]; return [a, foto()];
  });
  assert.equal(r[0], r[1]);
});
test('tipoDep acepta las formas inglesas', async () => {
  const r = await ev(() => [tipoDep({ tipo: 'SS' }), tipoDep({ tipo: 'SF' }), tipoDep({ tipo: 'FS' }), tipoDep({}), tipoDep({ tipo: 'FF' }), TIPOS_DEP.join()]);
  assert.deepEqual(r, ['II', 'IF', 'FI', 'FI', 'FF', 'FI,II,FF,IF']);
});

// ---------- Task 2: tramos
const T2 = [{ id: 't1', nombre: 'Diseño', dur: 3, hueco: 0 }, { id: 't2', nombre: 'Pruebas', dur: 2, hueco: 5 }];
/* C2-T1 con inicio, tramos y predecesoras; devuelve los tramos calculados [[inicio, último día], …] y dur. */
const conTramos = (start, tramos, pred = []) => ev(([start, tramos, pred]) => {
  const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = start; it.pred = pred; aplicarTramos(it, tramos);
  const r = schedule(gplan()).res['C2-T1']; return { dur: it.dur, tramos: (r.tramos || []).map(t => [fromDay(t.s), fromDay(t.e - 1)]), s: fromDay(r.s), u: fromDay(r.e - 1) };
}, [start, tramos, pred]);
test('tramos: hueco mínimo entre tramos', async () => {
  await fresh();
  const r = await conTramos('2027-03-01', T2);
  assert.equal(r.dur, 10);
  assert.deepEqual(r.tramos, [['2027-03-01', '2027-03-03'], ['2027-03-11', '2027-03-12']]);
  assert.deepEqual([r.s, r.u], ['2027-03-01', '2027-03-12']);
});
test('un enlace a un tramo lo retrasa sin mover los anteriores', async () => {
  await fresh();
  const r = await conTramos('2027-02-01', T2, [{ id: 'C1-T2', lag: 0, tipo: 'FI', a: 't2' }]);
  assert.deepEqual(r.tramos, [['2027-02-01', '2027-02-03'], ['2027-03-01', '2027-03-02']]);
});
test('un enlace desde un tramo', async () => {
  await fresh();
  await conTramos('2027-02-01', T2);
  const r = await ev(() => {
    nodeItems('C3').push({ id: 'A9', type: 'task', name: 'Retrofit pieza', start: '', dur: 2, pred: [{ id: 'C2-T1', lag: 0, tipo: 'FI', de: 't1' }], res: [], alloc: {} });
    return fromDay(schedule(gplan()).res.A9.s);
  });
  assert.equal(r, '2027-02-04');
});
test('la carga de recursos cuenta solo los días de tramo', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  const n = await ev(() => { const p = gplan(), s = schedule(p), o = resInfo(p, s).Luis; return Object.keys(o.load).filter(d => o.list.some(x => x.i.id === 'C2-T1' && d >= x.r.es && d < x.r.ef)).length; });
  assert.equal(n, 5);
});
test('un enlace a un tramo que ya no existe cuenta como a la tarea entera', async () => {
  await fresh();
  const a = await conTramos('2027-02-01', T2, [{ id: 'C1-T2', lag: 0, tipo: 'FI', a: 't9' }]);
  const b = await conTramos('2027-02-01', T2, [{ id: 'C1-T2', lag: 0, tipo: 'FI' }]);
  assert.deepEqual(a, b);
  assert.deepEqual(a.tramos[0], ['2027-03-01', '2027-03-03']);
});
test('quitar hasta un tramo deshace la división', async () => {
  await fresh();
  const r = await ev(() => { const it = nodeItems('C2').find(i => i.id === 'C2-T1'); aplicarTramos(it, [{ id: 't1', nombre: 'Diseño', dur: 3, hueco: 0 }, { id: 't2', nombre: 'P', dur: 2, hueco: 1 }]); aplicarTramos(it, [{ id: 't1', nombre: 'X', dur: 4, hueco: 0 }]); return [!!it.tramos, it.dur, tramosDe(it)]; });
  assert.deepEqual(r, [false, 4, null]);
});
test('otra tarea de la misma persona en el hueco no es sobrecarga de la tarea con tramos', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  const r = await ev(() => {
    nodeItems('C3').push({ id: 'A8', type: 'task', name: 'En el hueco', start: '2027-03-05', dur: 3, pred: [], res: ['Luis'], alloc: { Luis: 100 } });
    nodeItems('C2').find(i => i.id === 'C2-T1').res = ['Luis'];
    const p = gplan(), s = schedule(p), o = resInfo(p, s).Luis; return [o.over, isOver(o, o.list.find(x => x.i.id === 'C2-T1'))];
  });
  assert.deepEqual(r, [0, false]);
});

// ---------- Task 3: dependencias entre cualquier actividad de la PBS
test('la ficha ofrece predecesoras de cualquier nodo', async () => {
  await fresh();
  const r = await ev(() => { openAct(null, 'task', 'C3'); const o = actCtx.others.slice(); closeAct(); return o; });
  assert.ok(r.includes('C1-T1') && r.includes('C2-T1'), r.join());
});
test('mover una actividad a otro nodo conserva sus dependencias', async () => {
  await fresh();
  const r = await ev(() => { const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.pred = [{ id: 'C1-T2', lag: 0 }]; moverActividad('C2-T1', 'n:C3'); const x = planItems().find(i => i.id === 'C2-T1'); return [x.nodeId, x.pred.map(p => p.id)]; });
  assert.deepEqual(r, ['C3', ['C1-T2']]);
});
test('MS Project: una dependencia con una tarea de otro nodo se conserva', async () => {
  await fresh();
  const r = await ev(() => {
    const a = nodeItems('C3').find(i => i.id === 'C3-A'); a.pred = [{ id: 'C1-T2', lag: 0 }];
    const an = analizarProject(leerMspdi(planToMspdi()), { modo: 'nodos', nodo: 'P1' });
    const o = an.ops.find(x => x.it && x.it.id === 'C3-A');
    return { avisos: an.avisos.filter(t => /no está en su nodo/.test(t)), pred: o.pred.map(p => p.q.it && p.q.it.id) };
  });
  assert.deepEqual(r, { avisos: [], pred: ['C1-T2'] });
});
