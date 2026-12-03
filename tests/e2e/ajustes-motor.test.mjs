// Pantalla inicial: un botón pequeño por ajuste del motor (Usuarios y roles, Proveedores y socios) con su panel lateral.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Ajustes del motor: usuarios y proveedores en paneles laterales', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\ana'), 2500);
  assert.equal(await page.locator('button.ajb').count(), 2);
  assert.match(await page.textContent('button.ajb[data-ajuste=usuarios]'), /Usuarios y roles · \d+/);
  await page.click('button.ajb[data-ajuste=proveedores]');
  await page.waitForSelector('.lateral #pv-nombre');
  await page.fill('#pv-nombre', 'Acme'); await page.selectOption('#pv-tipo', 'socio'); await page.fill('#pv-area', 'Estructuras');
  await page.click('#pv-add'); await page.waitForTimeout(600);
  assert.match(await page.textContent('.lateral'), /Acme/);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  assert.equal(await page.locator('.lateral').count(), 0);
  assert.match(await page.textContent('button.ajb[data-ajuste=proveedores]'), /Proveedores y socios · 1/);
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\ana'), 2500);
  assert.match(await page.textContent('button.ajb[data-ajuste=proveedores]'), /· 1/);
  await page.click('button.ajb[data-ajuste=usuarios]'); await page.waitForSelector('.lateral table.t');
  assert.match(await page.textContent('.lateral'), /Luis Gómez/);
  await page.click('.lateral-cerrar'); await page.waitForTimeout(200);
  // Quien no es administrador ve la lista en solo lectura
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\luis'), 2500);
  await page.click('button.ajb[data-ajuste=proveedores]'); await page.waitForTimeout(500);
  assert.equal(await page.locator('#pv-add').count(), 0);
  assert.match(await page.textContent('.lateral'), /solo lectura/i);
  // Enlace directo a un ajuste
  await page.ir('inicio.html?elegir&ajuste=proveedores&usuario=' + encodeURIComponent('DEMO\\ana'), 2500);
  assert.equal(await page.locator('.lateral').count(), 1);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Pantalla inicial: recientes en un desplegable con nombre, ruta corta y quitar', { timeout: 90000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 1500);
  await page.evaluate(() => localStorage.setItem('vertice-recientes', JSON.stringify([
    { carpeta: 'demo/UAV-X1', nombre: 'UAV-X1', codigo: 'UAV' }, { carpeta: 'red/proyectos/2026/Radar-Costa', nombre: 'Radar costero', codigo: 'RDC' }, 'red/proyectos/antiguo/Viejo'])));
  await page.ir('inicio.html?elegir', 2000);
  assert.equal(await page.locator('.proy .rec').count(), 0, 'sin la fila de chips antigua');
  assert.equal(await page.isVisible('.recs'), false);
  await page.click('#p-rec'); await page.waitForTimeout(800);
  const items = await page.locator('.recs [data-rec]').allInnerTexts();
  assert.equal(items.length, 2, 'el proyecto activo no se repite');
  assert.match(items[0], /Radar costero/); assert.match(items[0], /RDC/); assert.match(items[0], /2026\/Radar-Costa/);
  assert.equal(await page.getAttribute('.recs [data-rec]:first-child', 'title'), 'red/proyectos/2026/Radar-Costa');
  assert.equal(await page.locator('.recs .falta').count(), 2, 'carpetas que no existen, atenuadas');
  await page.click('.recs [data-quitar="red/proyectos/antiguo/Viejo"]'); await page.waitForTimeout(400);
  assert.equal(await page.locator('.recs [data-rec]').count(), 1);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('vertice-recientes')).length), 2);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
