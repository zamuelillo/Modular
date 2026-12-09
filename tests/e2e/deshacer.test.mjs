// Deshacer y rehacer (↶ ↷ de la cabecera común y Ctrl+Z / Ctrl+Y) en cada módulo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const esperar = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 15000 });

// ---------------------------------------------------------------- Costes
async function abrirCostes(page) {
  await page.modulo(3, 4000); await page.waitForTimeout(2500);
  await page.ir('modulos/costes/index.html');
  await page.waitForSelector('#tabs, #frase-card, #sin-edt', { timeout: 20000 });
  if (await page.locator('[data-vista="presupuesto"]').count() && !(await page.locator('#edt').count())) { await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#edt'); }
}
const euros = t => Number(t.replace(/[^\d,-]/g, '').replace(',', '.'));
const bac = async page => euros(await page.locator('tr.nodo[data-nodo="AERO-FUS"]').first().locator('td.num').innerText());
async function lineaNueva(page) {
  await page.locator('tr.act[data-act="AERO-FUS-T3"] [data-abrir]').click();
  await page.locator('[data-nueva="horas"]').click();
  const f = page.locator('#lineas tr[data-linea]').last();
  await f.locator('[data-c="tarifa"]').selectOption('ING-JR'); await f.locator('[data-c="horas"]').fill('10'); await f.locator('[data-c="horas"]').dispatchEvent('change');
  await page.locator('[data-guardar-lineas]').click(); await page.waitForSelector('#ventana', { state: 'detached' });
}

test('Costes: deshacer y rehacer un presupuesto, con botones y con Ctrl+Z / Ctrl+Y', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  assert.equal(await page.isDisabled('#vx-deshacer'), true); assert.equal(await page.isDisabled('#vx-rehacer'), true);
  const antes = await bac(page);
  await lineaNueva(page);
  assert.equal(await bac(page), antes + 420);
  assert.match(await page.getAttribute('#vx-deshacer', 'title'), /Deshacer: Presupuesto guardado/);
  await page.click('#vx-deshacer');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes);
  assert.equal(await page.isDisabled('#vx-rehacer'), false);
  await page.click('#vx-rehacer');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes + 420);
  await page.locator('body').click({ position: { x: 5, y: 5 } }); await page.keyboard.press('Control+z');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes);
  await page.keyboard.press('Control+y');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes + 420);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: si otra persona cambia lo mismo después, no se deshace y se avisa', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  await lineaNueva(page);
  const tras = await bac(page);
  await page.evaluate(async () => { const C = await import('/modulos/costes/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    await C.guardar(io, await PR.carpetaProyecto(io), { cuenta: 'otra', equipo: 'X' }, d => { d.partidas['AERO-FUS-T3'] = [...d.partidas['AERO-FUS-T3'], { ...d.partidas['AERO-FUS-T3'].at(-1) }]; }); });
  await page.click('#vx-deshacer');
  await esperar(page, () => /No se puede deshacer: esos datos han cambiado después/.test(document.querySelector('#toast')?.textContent || ''));
  assert.notEqual(await bac(page), tras - 420, 'no se ha deshecho');
  assert.equal(await page.isDisabled('#vx-deshacer'), true, 'el paso se descarta');
  await page.cerrar();
});
