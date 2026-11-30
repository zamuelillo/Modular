// Planificación: un producto desactivado en modo edición no se ve en visualización (inicio, indicadores, Gantt global,
// informes), pero sus datos se conservan y vuelve a verse al activarlo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Planificación: desactivar un producto lo oculta en visualización sin borrar sus datos', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo(3, 6000);
  const id = 'PROD-TAC';
  const estado = () => page.evaluate(i => ({ tarjeta: document.getElementById('home-container').innerText.includes(i), productos: productsList().length,
    gantt: planHTML(null).includes(globalNodes[i].name), informes: scopeNodes().some(n => n.id === i), existe: !!globalNodes[i], tareas: globalNodes[i].tasks.length }), id);
  const antes = await estado();
  assert.ok(antes.tarjeta && antes.gantt && antes.informes, JSON.stringify(antes));
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  await page.locator('#home-container > * >> text=' + id).first().locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]').locator('input[type=checkbox]').uncheck();
  await page.waitForTimeout(400);
  assert.ok((await page.locator('#home-container').innerText()).includes('DESACTIVADO'), 'en edición se ve, marcado');
  await page.click('#mode-btn'); await page.waitForTimeout(600);
  const despues = await estado();
  assert.deepEqual({ tarjeta: despues.tarjeta, gantt: despues.gantt, informes: despues.informes }, { tarjeta: false, gantt: false, informes: false });
  assert.equal(despues.productos, antes.productos - 1);
  assert.equal(despues.existe, true); assert.equal(despues.tareas, antes.tareas, 'sus datos se conservan');
  // Se guarda (columna Active del CSV) y se puede reactivar
  assert.match(await page.evaluate(() => document.getElementById('csv-input').value), /;no\s*$/m);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  await page.locator('#home-container > * >> text=' + id).first().locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]').locator('input[type=checkbox]').check();
  await page.click('#mode-btn'); await page.waitForTimeout(600);
  assert.equal((await estado()).tarjeta, true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
