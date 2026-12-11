// Estructura desde el Gantt: sangrar / quitar sangría (actividades y nodos) y ordenar nodos arrastrando (2.0.31).
// mini.csv: P1 (Product) › S1 (System) › C1, C2, C3 (Component); C1 tiene C1-T1 «Diseño» y C1-T2 «Fabricación».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const fresh = async () => { await ev(() => { cur().nodePlans = {}; cur().seeded = {}; }); assert.equal(await loadCsv(page, fx('mini.csv')), true); };
const hijos = id => ev(id => (id ? globalNodes[id].children : treeRoots).map(n => n.id), id);
const fila = id => ev(id => document.getElementById('csv-input').value.split('\n').find(l => l.split(';')[0] === id) || '', id);

test('⇥ en una actividad: la de encima pasa a ser un nodo del nivel siguiente y esta cuelga de él', async () => {
  await fresh();
  assert.equal(await ev(() => sangrar('a:C1-T2')), true);
  const r = await ev(() => { const n = Object.values(globalNodes).find(x => x.parentId === 'C1' && x.name === 'Diseño');
    return n && { id: n.id, type: n.type, items: nodeItems(n.id).map(i => i.id), tareas: n.tasks.map(t => t.id), c1: nodeItems('C1').map(i => i.id) }; });
  assert.ok(r, 'nodo «Diseño» bajo C1');
  assert.equal(r.type, 'Component');
  assert.deepEqual(r.items, ['C1-T2']); assert.deepEqual(r.tareas, ['C1-T2']);
  assert.deepEqual(r.c1, [], 'C1-T1 ya no es una actividad de C1');
  assert.match(await fila('C1-T2'), new RegExp('^C1-T2;' + r.id + ';Task;'));
});

test('⇥ en la primera actividad de un nodo no hace nada', async () => {
  await fresh();
  const antes = await ev(() => document.getElementById('csv-input').value);
  assert.equal(await ev(() => sangrar('a:C1-T1')), false);
  assert.equal(await ev(() => document.getElementById('csv-input').value), antes);
});

test('⇥ quita las dependencias de la actividad que pasa a nodo y avisa', async () => {
  await fresh();
  await ev(() => { nodeItems('C2').find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T1', lag: 0 }]; });
  await ev(() => sangrar('a:C1-T2'));
  assert.deepEqual(await ev(() => planItems().find(i => i.id === 'C2-T1').pred), []);
  assert.match(await ev(() => document.body.textContent), /1 dependencia/);
});

test('⇤ en una actividad: pasa al nodo padre', async () => {
  await fresh();
  assert.equal(await ev(() => quitarSangria('a:C1-T2')), true);
  assert.deepEqual(await ev(() => [nodeItems('S1').map(i => i.id), globalNodes.S1.tasks.map(t => t.id), nodeItems('C1').map(i => i.id)]), [['C1-T2'], ['C1-T2'], ['C1-T1']]);
  assert.match(await fila('C1-T2'), /^C1-T2;S1;Task;/);
});

test('⇤ en una actividad de un nodo raíz no hace nada', async () => {
  await fresh();
  await ev(() => { moverActividad('C1-T1', 'n:P1', 'dentro'); });
  assert.equal(await ev(() => quitarSangria('a:C1-T1')), false);
});

test('⇥ / ⇤ en un nodo: cambia de padre, ajusta su tipo y lleva su rama', async () => {
  await fresh();
  assert.equal(await ev(() => sangrar('n:C2')), true);
  assert.deepEqual([await ev(() => [globalNodes.C2.parentId, globalNodes.C2.type]), await hijos('S1'), await hijos('C1')], [['C1', 'Component'], ['C1', 'C3'], ['C2']]);
  assert.equal(await ev(() => quitarSangria('n:C2')), true);
  assert.deepEqual(await hijos('S1'), ['C1', 'C2', 'C3'], 'vuelve justo detrás de su antiguo padre');
  assert.equal(await ev(() => quitarSangria('n:C1')), true);
  assert.deepEqual([await ev(() => [globalNodes.C1.parentId, globalNodes.C1.type]), await hijos('P1')], [['P1', 'System'], ['S1', 'C1']]);
  assert.match(await fila('C1-T1'), /^C1-T1;C1;Task;/, 'sus tareas siguen con él');
  assert.equal(await ev(() => sangrar('n:S1')), false, 'sin hermano encima no se sangra');
});

test('ordenar nodos entre hermanos (y no entre padres distintos)', async () => {
  await fresh();
  assert.equal(await ev(() => moverNodo('C3', 'C1', 'antes')), true);
  assert.deepEqual(await hijos('S1'), ['C3', 'C1', 'C2']);
  const csv = await ev(() => document.getElementById('csv-input').value.split('\n').map(l => l.split(';')[0]).filter(x => /^C\d$/.test(x)));
  assert.deepEqual(csv, ['C3', 'C1', 'C2'], 'el orden queda en el CSV');
  assert.equal(await ev(() => moverNodo('C1', 'S1', 'despues')), false);
});

test('en modo edición: botones ⇥ ⇤, Tab en el asa y arrastre de nodos en el Gantt', async () => {
  await fresh();
  await ev(() => { editMode = true; openPlan(); }); await page.waitForTimeout(300);
  await page.click('[data-fila="a:C1-T2"] [data-sangrar="mas"]', { force: true });
  assert.equal(await ev(() => Object.values(globalNodes).some(x => x.parentId === 'C1' && x.name === 'Diseño')), true);
  await page.focus('[data-fila="a:C1-T2"] [data-actdrag]'); await page.keyboard.press('Shift+Tab');
  assert.equal(await ev(() => planItems().find(i => i.id === 'C1-T2').nodeId), 'C1');
  // arrastrar C3 delante de C1
  const h = await page.locator('[data-fila="n:C3"] [data-nodedrag]').boundingBox(), d = await page.locator('[data-fila="n:C1"]').boundingBox();
  await page.mouse.move(h.x + 3, h.y + 3); await page.mouse.down(); await page.mouse.move(h.x + 3, d.y + 6, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(200);
  assert.deepEqual((await hijos('S1')).filter(x => /^C\d$/.test(x)), ['C3', 'C1', 'C2']);
  await ev(() => { editMode = false; });
});
