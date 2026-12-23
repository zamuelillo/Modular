// Requisitos: importar requisitos nuevos por CSV (no de DOORS). Plantilla, vista previa e importación como Propuesto.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Requisitos: plantilla, importar CSV de requisitos nuevos y quedan Propuesto y editables', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('R', 5000);
  await page.click('nav.tabs [data-tab=ajustes]'); await page.waitForTimeout(400);
  await page.click('nav.subtabs [data-tab=doors]'); await page.waitForTimeout(400);
  assert.equal(await page.getAttribute('[data-imp-modo=nuevos]', 'aria-selected'), 'true');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#cn-plantilla')]);
  const plantilla = await readFile(await dl.path(), 'utf8');
  assert.match(plantilla, /^﻿Texto\*;Sistema\*;Nivel\*;Título;Tipo;Padre;Métodos;Justificación;Notas/);
  const sis = plantilla.split('\r\n')[1].split(';')[1];
  const csv = `Texto*;Sistema*;Nivel*;Título;Métodos\nThe UAV shall log every flight.;${sis};L1;Registro de vuelos;T\n"The UAV shall <b>beep</b> on low battery.";${sis};L1;;D\n`;
  await page.locator('#cn-fich').setInputFiles({ name: 'cliente.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.waitForSelector('#cn-resumen');
  assert.match(await page.textContent('#cn-resumen'), /2 nuevos · 0 con error/);
  assert.equal(await page.locator('#imp-cuerpo b:text("beep")').count(), 0, 'el texto del CSV no se interpreta como HTML');
  await page.click('#cn-imp'); await page.click('#ok');
  await page.waitForSelector('nav.tabs [data-tab=requisitos][aria-selected=true]', { timeout: 10000 });
  const r = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), RQ = await import('/modulos/requisitos/js/publico.js'), io = await PR.abrirIo(PR.identidadDemo());
    const d = await RQ.leerOficial(io, PR.CARPETA_DEMO); const x = Object.values(d.requisitos).find(r => r.titulo === 'Registro de vuelos'); return { id: x.id, estado: x.estado, doors: !!x.doors }; });
  assert.equal(r.estado, 'Propuesto'); assert.equal(r.doors, false);
  await page.fill('#fq', r.id); await page.waitForTimeout(400);
  await page.locator('#arbol .node', { hasText: r.id }).click(); await page.waitForTimeout(500);
  assert.equal(await page.locator('#doors-aviso').count(), 0);
  assert.equal(await page.isDisabled('[data-c=titulo]'), false, 'se edita como cualquier requisito');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
