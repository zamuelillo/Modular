// Calificación: «PDF (imprimir)» del documento de base. En el escritorio (la vista web de macOS ignora la impresión de un
// iframe) se muestra el documento a pantalla completa y se abre el diálogo nativo; «Volver» lo cierra.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Calificación: imprimir el documento en el escritorio usa el diálogo nativo', { timeout: 200000 }, async () => {
  const page = await pagina(E);
  await page.ir('modulos/calificacion/index.html', 6000);
  await page.evaluate(() => { window.__TAURI__ = { core: { invoke: async o => { window.__inv = (window.__inv || []).concat(o); } } }; });
  await page.evaluate(() => window.imprimirDocumento('<!doctype html><html><head><style>h1{color:#123456}</style></head><body><h1>Base de calificación X</h1><p>Texto</p></body></html>'));
  await page.waitForTimeout(500);
  assert.match(await page.locator('#cal-imp').innerText(), /Base de calificación X/);
  assert.deepEqual(await page.evaluate(() => window.__inv), ['imprimir']);
  await page.click('#cal-imp [data-volver]'); await page.waitForTimeout(300);
  assert.equal(await page.locator('#cal-imp').count(), 0);
  await page.evaluate(() => { delete window.__TAURI__; });
  assert.deepEqual(erroresReales(page), []);
});
