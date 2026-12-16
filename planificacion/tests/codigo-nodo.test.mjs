// El código de un nodo: se propone al crearlo y se puede cambiar, y en un nodo que ya existe se puede renombrar.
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

const FORMATO = 'El código solo admite mayúsculas, números y guiones (de 2 a 40).';
const REPE = c => `Ya hay un nodo, tarea o actividad con el código «${c}».`;

test('codigoNodoError: formato, repetidos (nodos, tareas y actividades) y el propio', async () => {
  await ev(() => nodeItems('C1').push({ id: 'A1', nodeId: 'C1', name: 'S', type: 'task', dur: 1, pred: [], res: [], alloc: {}, pr: 0, w: 1 }));
  const r = await ev(() => [codigoNodoError('ab'), codigoNodoError('A'), codigoNodoError('C1'), codigoNodoError('C1-T1'), codigoNodoError('A1'), codigoNodoError('NUEVO-1'), codigoNodoError('C1', 'C1'), codigoNodoError('X'.repeat(41))]);
  assert.deepEqual(r, [FORMATO, FORMATO, REPE('C1'), REPE('C1-T1'), REPE('A1'), '', '', FORMATO]);
});

test('al crear un nodo el código propuesto se puede cambiar', async () => {
  await ev(() => openNewNode('S1'));
  await page.fill('#nn-name', 'Radar');
  assert.match(await page.inputValue('#nn-id'), /^SUB-RADAR$/);
  await page.fill('#nn-id', 'rdr-01');
  assert.equal(await page.inputValue('#nn-id'), 'RDR-01', 'se pasa a mayúsculas');
  await page.fill('#nn-name', 'Radar de vigilancia');
  assert.equal(await page.inputValue('#nn-id'), 'RDR-01', 'una vez tocado, el nombre ya no lo cambia');
  await ev(() => createNode());
  assert.equal(await ev(() => !!globalNodes['RDR-01'] && globalNodes['RDR-01'].parentId), 'S1');
});

test('con un código repetido no se crea y se dice por qué', async () => {
  await ev(() => openNewNode('S1'));
  await page.fill('#nn-name', 'Otro'); await page.fill('#nn-id', 'C2');
  const n0 = await ev(() => Object.keys(globalNodes).length);
  await ev(() => createNode());
  assert.equal(await ev(() => Object.keys(globalNodes).length), n0);
  assert.match(await page.textContent('body'), /Ya hay un nodo, tarea o actividad con el código «C2»\./);
  assert.equal(await page.isVisible('#node-modal'), true);
});

const items = id => ev(id => nodeItems(id).map(i => i.id).sort(), id);

test('renombrar: el nodo, sus hijos, sus actividades y el anotado del cambio', async () => {
  const antes = await items('C1');
  await ev(() => openNewNode('C1')); await page.fill('#nn-name', 'Hijo'); await page.fill('#nn-id', 'HIJO-1'); await ev(() => createNode());
  assert.equal(await ev(() => renombrarNodo('C1', 'CMP-01')), '');
  assert.deepEqual(await ev(() => [!!globalNodes['CMP-01'], !!globalNodes.C1, globalNodes['HIJO-1'].parentId, globalNodes['CMP-01'].id]), [true, false, 'CMP-01', 'CMP-01']);
  assert.deepEqual(await items('CMP-01'), antes, 'las actividades conservan sus IDs');
  assert.equal(await ev(() => nodeItems('CMP-01').every(i => i.nodeId === 'CMP-01')), true);
  assert.deepEqual(await ev(() => { const r = cur().renombres.at(-1); return [r.de, r.a, typeof r.fecha]; }), ['C1', 'CMP-01', 'string']);
});

test('renombrar: tras recalcular y recargar la PBS no aparecen actividades nuevas ni el nodo viejo', async () => {
  const antes = await items('C1');
  await ev(() => { renombrarNodo('C1', 'CMP-01'); syncTaskPlan(true); });
  assert.deepEqual(await items('CMP-01'), antes);
  await ev(() => { processData(false); syncTaskPlan(false); });
  assert.deepEqual(await items('CMP-01'), antes);
  assert.equal(await ev(() => !!globalNodes.C1 || !!nodePlans().C1), false);
});

test('renombrar: la vista sigue en el nodo y su subcontrato se conserva', async () => {
  await ev(() => { cur().subc = cur().subc || {}; cur().subc.C1 = { po: 'PO-1' }; goNode('C1'); renombrarNodo('C1', 'CMP-01'); });
  assert.deepEqual(await ev(() => [selectedId, (cur().subc['CMP-01'] || {}).po, !!cur().subc.C1]), ['CMP-01', 'PO-1', false]);
});

test('renombrar: un nodo sin tareas conserva su actividad automática sin crear otra', async () => {
  await ev(() => { renombrarNodo('C3', 'CMP-03'); syncTaskPlan(true); });
  assert.deepEqual(await items('CMP-03'), ['C3-A']);
});

test('renombrar: con un código malo o repetido no cambia nada', async () => {
  assert.equal(await ev(() => renombrarNodo('C1', 'C2')), 'Ya hay un nodo, tarea o actividad con el código «C2».');
  assert.equal(await ev(() => renombrarNodo('C1', 'x')), 'El código solo admite mayúsculas, números y guiones (de 2 a 40).');
  assert.equal(await ev(() => !!globalNodes.C1 && !(cur().renombres || []).length), true);
});

test('la ficha del nodo ofrece «Cambiar código…» en edición y la ventana lo explica', async () => {
  await ev(() => goNode('C1'));
  await page.click('button:has-text("Cambiar código…")');
  const t = await page.textContent('#codigo-modal');
  assert.match(t, /No se puede deshacer con ↶: para volver atrás, cambia el código otra vez\./);
  assert.match(t, /Si otra persona tiene cambios sin publicar en este nodo, quedarán en «Conflictos»\./);
  await page.fill('#cod-nuevo', 'cmp-01');
  await page.click('#cod-ok');
  assert.equal(await ev(() => !!globalNodes['CMP-01']), true);
  assert.equal(await page.isVisible('#codigo-modal'), false);
});
