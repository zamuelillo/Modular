// Matriz de trazabilidad en Requisitos (2.0.11): vista directa e inversa, solo huecos, exportación CSV y resumen publicado.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Requisitos: matriz de trazabilidad, CSV y resumen publicado', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('R', 5000);
  // Una traza de Roadmap a un requisito: aparece en la directa y en la inversa
  const id = await page.evaluate(async () => {
    const EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js'), RQ = await import('/modulos/requisitos/js/publico.js');
    const io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO, d = await RQ.leerOficial(io, P);
    const r = Object.values(d.requisitos).find(x => x.estado === 'Aprobado');
    await EN.crearTraza(io, P, { de: 'road:CAP-1', a: 'req:' + r.id, por: 'Ana', cuenta: 'DEMO\\ana', perfil: 'roadmap' });
    return r.id;
  });
  await page.waitForTimeout(6000);
  await page.click('nav.tabs [data-tab=matriz]'); await page.waitForTimeout(800);
  assert.match(await page.locator('.cab-matriz').innerText(), /Base: versión actual/);
  assert.match(await page.locator(`tr[data-req="${id}"]`).innerText(), /road:CAP-1/);
  const total = await page.locator('tr[data-req]').count();
  await page.check('#mz-huecos'); await page.waitForTimeout(300);
  assert.ok(await page.locator('tr[data-req]').count() <= total);
  assert.ok(await page.locator('.hueco').count() > 0, 'la demo tiene huecos');
  await page.uncheck('#mz-huecos');
  await page.fill('#mz-q', id); await page.waitForTimeout(200);
  assert.ok(await page.locator('tr[data-req]').count() >= 1);
  await page.fill('#mz-q', '');
  await page.click('[data-mz-vista=inversa]'); await page.waitForTimeout(400);
  assert.match(await page.locator('tr[data-obj="road:CAP-1"]').innerText(), new RegExp(id));
  // CSV de la inversa
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#mz-csv')]);
  const fs = await import('node:fs'), t = fs.readFileSync(await dl.path(), 'utf8');
  assert.match(dl.suggestedFilename(), /^matriz-inversa-.*\.csv$/);
  assert.ok(t.startsWith('﻿Objeto;')); assert.match(t, /road:CAP-1;Roadmap/);
  // Resumen publicado para los demás módulos
  const res = await page.evaluate(async id => { const PR = await import('/motor/proyecto.js'), RQ = await import('/modulos/requisitos/js/publico.js'), io = await PR.abrirIo(PR.identidadDemo());
    const r = await RQ.leerResumen(io, PR.CARPETA_DEMO); return r && { formato: r.formato, generado: !!r.generado, req: r.requisitos.find(x => x.id === id) }; }, id);
  assert.equal(res.formato, 'vertice-requisitos-resumen'); assert.ok(res.generado); assert.equal(res.req.ref, 'req:' + id);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
