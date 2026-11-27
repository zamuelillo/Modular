// Tests de extremo a extremo: la app como la usa una persona (clics, teclado, recargas)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

after(closeBrowser);
const noErrors = page => assert.deepEqual(page.errors, [], 'errores de JavaScript');

test('arranque limpio con los datos de ejemplo', async () => {
  const { page, close } = await openApp();
  const r = await page.evaluate(() => [Object.keys(globalNodes).length, document.body.innerText.includes('AVANCE GLOBAL') && document.body.innerText.includes('PROD-CRUISE')]);
  assert.equal(r[0], 34); assert.equal(r[1], true);
  noErrors(page); await close();
});

test('cargar un CSV desde la ventana de datos y verlo en el Gantt', async () => {
  const { page, close } = await openApp();
  await page.evaluate(() => toggleModal(true));
  await page.fill('#csv-input', fx('mini.csv'));
  await page.click('button[onclick="importCsv()"]');
  if (await page.locator('button[onclick="importCsv(true)"]').count()) await page.click('button[onclick="importCsv(true)"]');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => Object.keys(globalNodes).length), 5);
  await page.click('button[onclick="openPlan()"]');
  await page.waitForTimeout(400);
  const bars = await page.evaluate(() => [...document.querySelectorAll('#plan-container [data-drag="move"]')].map(b => { const r = b.getBoundingClientRect(), w = b.parentElement.getBoundingClientRect(); return { id: b.dataset.id, ok: r.width >= 2 && r.x >= w.x - 1 && r.x <= w.x + w.width }; }));
  assert.deepEqual(bars.map(b => b.id).sort(), ['C1-T1', 'C1-T2', 'C2-T1', 'C3-A']);
  assert.ok(bars.every(b => b.ok), 'todas las barras visibles y dentro del Gantt');
  noErrors(page); await close();
});

test('un CSV no válido muestra el error y conserva los datos anteriores', async () => {
  const { page, close } = await openApp();
  await page.evaluate(() => toggleModal(true));
  await page.fill('#csv-input', fx('err-duplicado.csv'));
  await page.click('button[onclick="importCsv()"]');
  if (await page.locator('button[onclick="importCsv(true)"]').count()) await page.click('button[onclick="importCsv(true)"]');
  await page.waitForTimeout(200);
  assert.match(await page.textContent('#csv-err'), /ID «.+» repetido/);
  assert.equal(await page.evaluate(() => Object.keys(globalNodes).length), 34);
  await close();
});

test('editar el avance de una tarea actualiza el nodo y se guarda tras recargar', async () => {
  const { page, close } = await openApp();
  await loadCsv(page, fx('mini.csv'));
  await page.evaluate(() => goNode('C2'));
  await page.click('#mode-btn');
  await page.selectOption("#dashboard-content select[onchange^=\"setProgress('C2',0\"]", '50');
  await page.waitForTimeout(800); // guardado diferido
  assert.equal(await page.evaluate(() => pctOf(agg(globalNodes.C2))), 50);
  await page.reload();
  await page.waitForFunction(() => typeof globalNodes !== 'undefined' && globalNodes.C2);
  assert.equal(await page.evaluate(() => globalNodes.C2.tasks[0].pr), 50);
  noErrors(page); await close();
});

async function planWithMini() {
  const app = await openApp();
  await loadCsv(app.page, fx('mini.csv'));
  await app.page.click('button[onclick="openPlan()"]');
  await app.page.waitForTimeout(400);
  return app;
}
const item = (page, id) => page.evaluate(id => { const i = planItems().find(x => x.id === id); return [i.start, i.dur]; }, id);

test('arrastrar una barra la mueve en el tiempo', async () => {
  const { page, close } = await planWithMini();
  const [s0, d0] = await item(page, 'C2-T1');
  const bar = page.locator('[data-drag="move"][data-id="C2-T1"]');
  await bar.scrollIntoViewIfNeeded();
  const b = await bar.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const [s1, d1] = await item(page, 'C2-T1');
  assert.ok(s1 > s0, `debería moverse a una fecha posterior (${s0} → ${s1})`); assert.equal(d1, d0);
  noErrors(page); await close();
});

test('tirar del borde derecho alarga la tarea y del izquierdo la acorta', async () => {
  const { page, close } = await planWithMini();
  const [, d0] = await item(page, 'C1-T2');
  const r = page.locator('[data-id="C1-T2"] [data-drag="r"]'); await r.scrollIntoViewIfNeeded();
  let b = await r.boundingBox();
  await page.mouse.move(b.x + 3, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + 63, b.y + b.height / 2, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const [, d1] = await item(page, 'C1-T2');
  assert.ok(d1 > d0, `más larga (${d0} → ${d1})`);
  b = await page.locator('[data-id="C1-T2"] [data-drag="l"]').boundingBox();
  await page.mouse.move(b.x + 3, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + 43, b.y + b.height / 2, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const [s2, d2] = await item(page, 'C1-T2');
  assert.ok(d2 < d1 && s2 > '2027-01-18', `más corta y empieza después (${d1} → ${d2}, ${s2})`);
  noErrors(page); await close();
});

test('plegar y desplegar el árbol de la planificación', async () => {
  const { page, close } = await planWithMini();
  const rows = () => page.locator('#plan-container .h-8').count();
  const n0 = await rows();
  await page.click('#plan-container button:has-text("COLAPSAR")'); await page.waitForTimeout(200);
  const n1 = await rows();
  await page.click('#plan-container button:has-text("EXPANDIR")'); await page.waitForTimeout(200);
  assert.ok(n1 < n0); assert.equal(await rows(), n0);
  noErrors(page); await close();
});

test('datos guardados dañados: la app arranca con la última versión válida y avisa', async () => {
  const { page, close } = await openApp();
  await loadCsv(page, fx('mini.csv'));
  await page.evaluate(async bad => { const d = cur(); d.lastGood = d.csv; d.csv = bad; dbSave(); await Store.flush(); }, fx('err-duplicado.csv'));
  await page.reload();
  await page.waitForFunction(() => typeof globalNodes !== 'undefined' && Object.keys(globalNodes).length > 0, null, { timeout: 15000 });
  const r = await page.evaluate(() => [Object.keys(globalNodes).sort().join(','), !!document.getElementById('rescue-bar'), !!(cur().rejected && cur().rejected.csv)]);
  assert.equal(r[0], 'C1,C2,C3,P1,S1'); assert.equal(r[1], true); assert.equal(r[2], true);
  await close();
});

test('descargas: en un navegador normal se descarga el archivo', async () => {
  const { page, close } = await openApp();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.evaluate(() => exportBackup())]);
  assert.match(dl.suggestedFilename(), /^pbs-portfolio-\d{4}-\d{2}-\d{2}\.pbs\.json$/);
  const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.evaluate(() => saveFile('pbs-' + today() + '.csv', document.getElementById('csv-input').value))]);
  assert.match(dl2.suggestedFilename(), /\.csv$/);
  noErrors(page); await close();
});

test('descargas: dentro del visor usan la capacidad «downloads» y respetan la cancelación', async () => {
  const { page, close } = await openApp();
  const r = await page.evaluate(async () => {
    const calls = []; window.claude = { use: async n => n === 'downloads' ? { save: async o => { calls.push(o.filename); if (calls.length === 2) throw { code: 'declined' }; return { status: 'saved' }; } } : null };
    const a = await saveFile('a.csv', 'x'), b = await saveFile('b.csv', 'y');
    window.claude = { use: async () => null }; const c = await saveFile('c.csv', 'z');
    return { a, b, c, calls, fallback: document.getElementById('list-title').textContent };
  });
  assert.deepEqual([r.a, r.b, r.c], [true, false, false]);
  assert.deepEqual(r.calls, ['a.csv', 'b.csv']);
  assert.match(r.fallback, /c\.csv/);
  noErrors(page); await close();
});

test('prueba de humo: todas las vistas sin errores de JavaScript', async () => {
  const { page, close } = await openApp();
  const steps = [
    () => goHome(), () => goNode(treeRoots[0].id), () => goNode('AERO-CTL'), () => toggleMode(), () => toggleMode(),
    () => openPlan(), () => { toggleMode(); refreshPlanView(); }, () => openAct(planItems().find(i => i.type === 'task').id), () => closeAct(), () => toggleMode(),
    () => { ganttOf = treeRoots[0].id; refreshPlanView(); }, () => openHires(), () => openSub(), () => openConfig(),
    () => ['base', 'team', 'prov', 'data', 'frame', 'dash'].forEach(showTab), () => exportPlanCsv(null), () => showHrAll(),
    () => openRep('dir'), () => openRep('team'), () => goHome(),
  ];
  for (const f of steps) { await page.evaluate(f); await page.waitForTimeout(120); }
  await page.keyboard.press('Control+Shift+D'); await page.waitForTimeout(300);
  noErrors(page); await close();
});
