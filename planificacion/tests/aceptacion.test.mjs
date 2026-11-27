// Pruebas de aceptación de la 1.0: caso grande de extremo a extremo y uso en ancho de móvil
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';
after(closeBrowser);

test('caso grande: cargar, ver inicio y Gantt, validar, exportar e importar sin pérdidas', async () => {
  const { page, close } = await openApp();
  const t0 = Date.now();
  await page.evaluate(() => toggleModal(true));
  await page.fill('#csv-input', fx('grande.csv'));
  await page.click('button[onclick="importCsv()"]');
  if (await page.locator('button[onclick="importCsv(true)"]').count()) await page.click('button[onclick="importCsv(true)"]');
  await page.waitForFunction(() => Object.keys(globalNodes).length === 111);
  await page.evaluate(() => goHome());
  assert.match(await page.textContent('body'), /Producto grande/);
  await page.click('button[onclick="openPlan()"]');
  await page.waitForTimeout(500);
  const bars = await page.locator('#plan-container [data-drag="move"]').count();
  assert.equal(bars, 400, 'una barra por tarea');
  await page.click('#val-btn');
  assert.match(await page.textContent('#val-counts'), /errores/);
  await page.keyboard.press('Escape');
  const same = await page.evaluate(() => {
    const csv = document.getElementById('csv-input').value, snap = n => Object.values(n).map(x => x.id + ':' + x.start + ':' + x.due + ':' + x.tasks.map(t => [t.text, t.pr, t.s, t.e, t.b].join('/')).join('|')).sort().join('\n');
    return snap(globalNodes) === snap(parsePbs(csv).nodes);
  });
  assert.equal(same, true);
  assert.ok(Date.now() - t0 < 15000, 'flujo completo en menos de 15 s');
  assert.deepEqual(page.errors, []);
  await close();
});

test('ancho de móvil (375 px): sin desbordamiento horizontal en inicio, ficha, Gantt, manual y asistente', async () => {
  const { page, close } = await openApp({ viewport: { width: 375, height: 760 } });
  await loadCsv(page, fx('mini.csv'));
  const views = [['inicio', () => goHome()], ['ficha', () => goNode('C1')], ['manual', () => openManual('csv')], ['asistente', () => { closeManual(); openWizard('create'); }], ['validación', () => { closeWizard(); openValidation(); }]];
  for (const [n, f] of views) {
    await page.evaluate(f); await page.waitForTimeout(250);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 1, `${n}: la página se desborda ${over} px en horizontal`);
  }
  await page.evaluate(() => { closeValidation(); openPlan(); }); await page.waitForTimeout(300);
  assert.ok(await page.locator('#plan-container [data-drag="move"]').count() >= 3, 'el Gantt se muestra en móvil (con su propio desplazamiento)');
  assert.deepEqual(page.errors, []);
  await close();
});
