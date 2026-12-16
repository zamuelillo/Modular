// Las actividades del Gantt son tareas de su nodo en la PBS: las nuevas (＋ del nodo, + ACTIVIDAD) y las sueltas que ya había.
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

const nueva = async (rellenar) => {
  await ev(() => openAct('', 'task', 'C1'));
  await page.fill('#ac-name', 'Ensayo nuevo'); await page.fill('#ac-start', '2027-02-01'); await page.fill('#ac-dur', '3');
  if (rellenar) await rellenar();
  await page.click('#act-save');
  return ev(() => { const t = globalNodes.C1.tasks.find(t => t.text === 'Ensayo nuevo'), it = t && planItems().find(i => i.id === t.id);
    return t && { id: t.id, s: t.s, e: t.e, o: t.o, tk: !!(it && it.tk), pred: it && (it.pred || []).map(p => p.id), limite: it && it.limite }; });
};

test('una actividad nueva desde el ＋ del nodo es una tarea del nodo', async () => {
  const t = await nueva();
  assert.ok(t, 'la tarea está en la PBS del nodo');
  assert.match(t.id, /^C1-T\d+$/);
  assert.deepEqual({ s: t.s, e: t.e, tk: t.tk }, { s: '2027-02-01', e: '2027-02-03', tk: true });
});

test('conserva predecesoras y fecha límite, también tras recalcular', async () => {
  const t = await nueva(async () => {
    await ev(() => { const k = actCtx.others.indexOf('C1-T1'); document.getElementById('ap-' + k).checked = true; });
    await page.fill('#ac-lim', '2027-03-01');
  });
  assert.deepEqual({ pred: t.pred, limite: t.limite }, { pred: ['C1-T1'], limite: '2027-03-01' });
  await ev(() => syncTaskPlan(false));
  const it = await ev(id => { const i = planItems().find(i => i.id === id); return { pred: i.pred.map(p => p.id), limite: i.limite }; }, t.id);
  assert.deepEqual(it, { pred: ['C1-T1'], limite: '2027-03-01' });
});

test('sin ninguna persona del equipo la tarea se crea sin responsable', async () => {
  const t = await nueva(async () => {
    await ev(() => { document.querySelectorAll('#act-body input[id^="ar-"]').forEach(c => { c.checked = false; }); document.getElementById('ar-sub').checked = true; });
  });
  assert.ok(t); assert.equal(t.o, '');
});

const suelta = (id, nodeId, extra = {}) => ev(([id, nodeId, extra]) => { nodeItems(nodeId).push(Object.assign({ id, nodeId, name: 'Suelta ' + id, type: 'task', start: '2027-02-01', dur: 4, pred: [], res: ['Ana'], alloc: {}, pr: 0, w: 1 }, extra)); }, [id, nodeId, extra]);

test('la actividad automática de un nodo sin tareas no cuenta como suelta (es el propio nodo)', async () => {
  assert.deepEqual(await ev(() => actividadesSueltas().map(a => a.id)), []);
  assert.equal(await ev(() => pasarSueltasATareas()), 0);
  assert.deepEqual(await ev(() => globalNodes.C3.tasks.length), 0);
});

test('una actividad nueva no deja a cero el peso de las demás tareas del nodo', async () => {
  const antes = await ev(() => globalNodes.C1.tasks.map(t => t.w));
  await nueva();
  const ws = await ev(() => globalNodes.C1.tasks.map(t => t.w));
  assert.ok(ws[0] > 0 && ws[1] > 0, JSON.stringify(ws));
  assert.ok(Math.abs(ws[0] / ws[1] - antes[0] / antes[1]) < 1e-3, 'se mantiene el reparto entre las que había: ' + JSON.stringify([antes, ws]));
});

test('el ID de la tarea nueva no choca con una actividad suelta que ya lo tenga', async () => {
  await suelta('C1-T3', 'C1');
  const t = await nueva();
  assert.notEqual(t.id, 'C1-T3');
  assert.deepEqual(await ev(id => [planItems().filter(i => i.id === 'C1-T3').length, planItems().filter(i => i.id === id).length], t.id), [1, 1]);
});

test('una suelta pasa a tarea con el mismo id, tramos, avance y fechas', async () => {
  await ev(() => pasarSueltasATareas());
  await suelta('A9', 'C1', { pr: 50, tramos: [{ id: 't1', nombre: 'Uno', dur: 2, hueco: 0 }, { id: 't2', nombre: 'Dos', dur: 2, hueco: 1 }] });
  await ev(() => aplicarTramos(planItems().find(i => i.id === 'A9'), planItems().find(i => i.id === 'A9').tramos));
  const antes = await ev(() => { const r = schedule(gplan()).res.A9; return [r.s, r.e]; });
  assert.equal(await ev(() => pasarSueltasATareas()), 1);
  const t = await ev(() => { const t = globalNodes.C1.tasks.find(t => t.id === 'A9'), i = planItems().find(i => i.id === 'A9'); return { pr: t && t.pr, s: t && t.s, tk: i.tk, tramos: (i.tramos || []).length }; });
  assert.deepEqual(t, { pr: 50, s: '2027-02-01', tk: true, tramos: 2 });
  assert.deepEqual(await ev(() => { const r = schedule(gplan()).res.A9; return [r.s, r.e]; }), antes);
});

test('al pasarla, las dependencias siguen y no se duplica al recalcular', async () => {
  await ev(() => pasarSueltasATareas()); await suelta('A9', 'C1');
  await ev(() => { planItems().find(i => i.id === 'C1-T2').pred = [{ id: 'A9', lag: 0 }]; pasarSueltasATareas(); syncTaskPlan(false); });
  assert.deepEqual(await ev(() => planItems().find(i => i.id === 'C1-T2').pred.map(p => p.id)), ['A9']);
  assert.equal(await ev(() => planItems().filter(i => i.id === 'A9').length), 1);
});

test('pide confirmación diciendo cuántas y de qué nodos', async () => {
  await ev(() => pasarSueltasATareas()); await suelta('A9', 'C1'); await suelta('A10', 'C2');
  await ev(() => pedirPasarSueltas());
  assert.equal(await page.textContent('#cf-msg'), 'Pasan a tareas de su nodo 2 actividades sueltas (Componente 1, Componente 2). Conservan su ID, fechas, dependencias y recursos.');
  await page.click('#confirm-modal button[onclick="cfClose(true)"]');
  assert.equal(await ev(() => actividadesSueltas().length), 0);
});

test('sin sueltas lo dice', async () => {
  await ev(() => pasarSueltasATareas());
  await ev(() => pedirPasarSueltas());
  assert.match(await page.textContent('#toast-container, body'), /No hay actividades sueltas: todas son ya tareas de su nodo\./);
});

test('el Gantt ofrece pasar las sueltas solo en edición y si las hay', async () => {
  await ev(() => refreshPlanView());
  assert.equal(await page.$('[data-pasar-sueltas]'), null, 'la actividad automática de C3 no cuenta');
  await suelta('A8', 'C1'); await ev(() => refreshPlanView());
  assert.match(await page.textContent('[data-pasar-sueltas]'), /pasar 1 suelta a tareas/i);
  await ev(() => { pasarSueltasATareas(); refreshPlanView(); });
  assert.equal(await page.$('[data-pasar-sueltas]'), null, 'sin sueltas no se ofrece');
  await ev(() => { nodeItems('C1').push({ id: 'A9', nodeId: 'C1', name: 'S', type: 'task', start: '', dur: 2, pred: [], res: [], alloc: {}, pr: 0, w: 1 }); toggleMode(); refreshPlanView(); });
  assert.equal(await page.$('[data-pasar-sueltas]'), null, 'fuera de edición no se ofrece');
});
