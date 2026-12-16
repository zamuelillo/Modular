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
