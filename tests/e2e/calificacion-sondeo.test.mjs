// Calificación con el sondeo común (2.0.15): los cambios que guarda otro aparecen solos, sin interrumpir lo que se escribe.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

/* Otro equipo cambia el nombre del programa activo directamente en la carpeta. */
const cambiarFuera = (page, nombre) => page.evaluate(async nombre => {
  const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), f = Store.ruta('programas/' + S.progId + '.json');
  const p = JSON.parse((await io.leer(f)).texto); p.nombre = nombre; await io.escribir(f, JSON.stringify(p, null, 2));
}, nombre);
const nombreEnSelector = page => page.evaluate(() => document.querySelector('#selProg option:checked')?.textContent || '');
async function esperar(fn, ms) { const fin = Date.now() + ms; while (Date.now() < fin) { if (await fn()) return true; await new Promise(r => setTimeout(r, 500)); } return false; }

test('Calificación: los cambios de otro programa aparecen solos y el estado es el común', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C', 6000);
  assert.match(await page.locator('#cab').innerText(), /Sincronizado/);
  await cambiarFuera(page, 'Cambiado por otro equipo');
  assert.ok(await esperar(async () => (await nombreEnSelector(page)) === 'Cambiado por otro equipo', 15000), 'llega solo');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Calificación: no recarga mientras se escribe en un campo; al dejarlo, sí', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C', 6000);
  const antes = await nombreEnSelector(page);
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'campo-prueba'; i.type = 'text'; document.querySelector('main, body').append(i); });
  // el campo es de la propia página: un campo de texto con el foco, como cualquier otro del módulo
  await page.focus('#campo-prueba'); await page.keyboard.type('escribiendo');
  await cambiarFuera(page, 'Otro nombre');
  await page.waitForTimeout(10000);
  assert.equal(await nombreEnSelector(page), antes, 'no interrumpe');
  assert.equal(await page.inputValue('#campo-prueba'), 'escribiendo');
  assert.match(await page.locator('#cab').innerText(), /Cambios de otros/);
  await page.evaluate(() => document.activeElement.blur());
  assert.ok(await esperar(async () => (await nombreEnSelector(page)) === 'Otro nombre', 8000), 'al dejar el campo, se cargan');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
