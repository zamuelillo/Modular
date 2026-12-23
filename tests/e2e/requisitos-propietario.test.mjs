// Requisitos: propietario externo (proveedor o socio de la lista del proyecto) en la ficha, el árbol y el filtro.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Requisitos: propietario externo en la ficha, etiqueta en el árbol y filtro', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\ana'), 1500);
  const id = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), PV = await import('/motor/proveedores.js'), io = await PR.abrirIo(PR.identidadDemo());
    const d = await PV.guardarProveedores(io, PR.CARPETA_DEMO, await PR.identidad(io), [{ nombre: 'Acme Aero', tipo: 'proveedor' }, { nombre: 'Univ. Norte', tipo: 'socio' }], { revisionBase: 0 });
    return d.lista[0].id; });
  await page.modulo('R', 5000);
  await page.locator('#arbol .node').first().click(); await page.waitForTimeout(500);
  await page.check('#prop-on'); await page.waitForTimeout(300);
  assert.equal(await page.locator('#prop-sel optgroup').count(), 2);
  await page.selectOption('#prop-sel', id); await page.waitForTimeout(200);
  await page.click('#guardar'); await page.waitForTimeout(1500);
  assert.equal(await page.locator('#arbol .node .prop', { hasText: 'Acme Aero' }).count(), 1);
  await page.selectOption('#fp', id); await page.waitForTimeout(400);
  assert.equal(await page.locator('#arbol .node').count(), 1);
  await page.selectOption('#fp', '-'); await page.waitForTimeout(400);
  assert.ok(await page.locator('#arbol .node').count() > 1);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
