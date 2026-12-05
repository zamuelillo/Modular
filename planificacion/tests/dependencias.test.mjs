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
