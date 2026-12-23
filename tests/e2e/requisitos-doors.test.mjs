// Requisitos: importar de DOORS por CSV (asistente en Ajustes) y ficha bloqueada del requisito importado.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

const CSV = 'Object Identifier;Object Text;Verification Method\nSRS-1;the UAV shall hover for 20 min;Test\nSRS-2;"The UAV shall land\non a 2 m pad.";Test / Analysis\n';

test('Requisitos: importar de DOORS, vista previa, importación y ficha bloqueada', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('R', 5000);
  await page.click('nav.tabs [data-tab=ajustes]'); await page.waitForTimeout(400);
  await page.click('nav.subtabs [data-tab=doors]'); await page.waitForTimeout(400);
  await page.click('[data-imp-modo=doors]'); await page.waitForTimeout(300);
  await page.locator('#dr-fich').setInputFiles({ name: 'srs.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
  await page.waitForSelector('#dr-modnuevo');
  await page.fill('#dr-modnuevo', 'SRS'); await page.press('#dr-modnuevo', 'Enter'); await page.waitForTimeout(300);
  await page.selectOption('#dr-sis', await page.$eval('#dr-sis', s => [...s.options].find(o => o.text.trim().startsWith('GNC')).value)); await page.waitForTimeout(200);
  await page.selectOption('#dr-niv', 'L1'); await page.waitForTimeout(300);
  assert.match(await page.textContent('#dr-resumen'), /2 nuevos/);
  assert.equal(await page.isDisabled('#dr-imp'), false);
  await page.click('#dr-imp');
  await page.click('#ok');
  await page.waitForSelector('nav.tabs [data-tab=requisitos][aria-selected=true]', { timeout: 10000 });
  await page.fill('#fq', 'SRS-2'); await page.waitForTimeout(400);
  const nodo = page.locator('#arbol .node', { hasText: 'SRS:SRS-2' });
  assert.equal(await nodo.count(), 1);
  await nodo.click(); await page.waitForTimeout(500);
  assert.match(await page.textContent('#doors-aviso'), /Gestionado por DOORS · módulo SRS · ID SRS-2/);
  assert.equal(await page.isDisabled('[data-c=titulo]'), true);
  assert.equal(await page.isDisabled('[data-c=notas]'), false);
  assert.equal(await page.locator('[data-dec]').count(), 0);
  // Notas y propietario se guardan aunque el texto de DOORS no esté escrito como lo redactaría Vértice
  await page.fill('#fq', 'SRS-1'); await page.waitForTimeout(400);
  await page.locator('#arbol .node', { hasText: 'SRS:SRS-1' }).click(); await page.waitForTimeout(500);
  await page.fill('[data-c=notas]', 'Revisar con el proveedor'); await page.waitForTimeout(200);
  await page.click('#guardar'); await page.waitForTimeout(2500);
  assert.equal(await page.locator('.note.err').count(), 0, 'sin conflicto');
  assert.equal(await page.inputValue('[data-c=notas]'), 'Revisar con el proveedor');
  const guardado = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), RQ = await import('/modulos/requisitos/js/publico.js'), io = await PR.abrirIo(PR.identidadDemo());
    const d = await RQ.leerOficial(io, PR.CARPETA_DEMO); const r = Object.values(d.requisitos).find(x => x.doors?.id === 'SRS-1'); return { notas: r.notas, texto: r.texto }; });
  assert.deepEqual(guardado, { notas: 'Revisar con el proveedor', texto: 'the UAV shall hover for 20 min' });
  await page.selectOption('#fo', 'doors'); await page.fill('#fq', ''); await page.waitForTimeout(400);
  assert.equal(await page.locator('#arbol .node').count(), 2);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
