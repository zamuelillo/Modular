// Requisitos: las vistas de administración van dentro de «⚙ Ajustes» (menú lateral) y el diagrama usa colores bien distintos con icono.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Requisitos: cinco pestañas y Ajustes con Registro, Copias, Usuarios, Configuración, Migración y Prueba técnica', { timeout: 90000 }, async () => {
  const page = await pagina(E);
  await page.modulo(1, 5000);
  assert.deepEqual((await page.locator('nav.tabs button').allInnerTexts()).map(t => t.replace(/\d+$/, '').trim()), ['Requisitos', 'Diagrama', 'Matriz', 'Baselines', 'Conflictos', '⚙ Ajustes']);
  await page.click('nav.tabs [data-tab=ajustes]'); await page.waitForTimeout(500);
  assert.deepEqual(await page.locator('nav.subtabs button').allInnerTexts(), ['Registro', 'Copias', 'Usuarios y roles', 'Configuración', 'Migración', 'Importar de DOORS', 'Prueba técnica']);
  await page.click('nav.subtabs [data-tab=registro]'); await page.waitForTimeout(400);
  assert.equal(await page.getAttribute('nav.tabs [data-tab=ajustes]', 'aria-selected'), 'true');
  assert.equal(await page.getAttribute('nav.subtabs [data-tab=registro]', 'aria-selected'), 'true');
  // Volver a Ajustes recuerda la última sección
  await page.click('nav.tabs [data-tab=diagrama]'); await page.waitForTimeout(800);
  // Diagrama: cada estado de la leyenda tiene un color distinto y su icono
  const ley = await page.locator('#legend > div').evaluateAll(ds => ds.map(d => ({ c: getComputedStyle(d.querySelector('i')).backgroundColor, ic: d.querySelector('b')?.textContent || '' })));
  const estados = ley.filter(x => x.ic);
  assert.ok(estados.length >= 7, JSON.stringify(ley));
  assert.equal(new Set(estados.map(x => x.c)).size, estados.length, 'colores repetidos en la leyenda');
  assert.equal(new Set(estados.map(x => x.ic)).size, estados.length, 'iconos repetidos en la leyenda');
  await page.click('nav.tabs [data-tab=ajustes]'); await page.waitForTimeout(400);
  assert.equal(await page.getAttribute('nav.subtabs [data-tab=registro]', 'aria-selected'), 'true');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
