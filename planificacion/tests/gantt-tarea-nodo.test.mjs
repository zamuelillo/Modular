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
