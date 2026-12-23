// Roadmap (2.0.13): los datos reales se enlazan desde la propia vista Iteraciones, con «Datos reales…» en cada hito
// (antes solo se podían crear las trazas por código: ningún panel ofrecía Roadmap).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Roadmap: enlazar un hito con Calificación y un nodo con la PBS desde «Datos reales…»', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000); // Planificación prepara la PBS de la demo (sus nodos son trazables)
  await page.ir('modulos/roadmap/index.html#iteraciones', 6000);
  const id = await page.evaluate(async () => { const RM = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    const hs = (await RM.leer(io, PR.CARPETA_DEMO)).escenario.incrementos.filter(h => (h.nodos || []).length || h.nodo);
    return hs.map(h => h.id).find(x => document.querySelector(`article.hito[data-id="${x}"] [data-act="ittrz"]`)); });
  assert.ok(id, 'cada hito ofrece «Datos reales…»');
  await page.click(`article.hito[data-id="${id}"] [data-act="ittrz"]`); await page.waitForTimeout(1500);
  const caja = page.locator('.rm-trz-caja');
  assert.match(await caja.innerText(), /Hito ↔ Calificación/);
  assert.match(await caja.innerText(), /Nodos tecnológicos ↔ Planificación/);
  // Nodo ↔ PBS: «Añadir traza…» abre el buscador común con los nodos de la PBS
  const panelNodo = page.locator('.rm-trz-g', { hasText: 'Planificación (PBS)' }).locator('.rm-trz-p').first();
  assert.equal(await panelNodo.count(), 1);
  {
    await panelNodo.locator('[data-trz-anadir]').click(); await page.waitForTimeout(800);
    const op = page.locator('.vx-buscador [role=option], .vx-buscador li').first();
    assert.ok(await op.count() > 0, 'el buscador ofrece objetos de la PBS');
    await op.click(); await page.waitForTimeout(1500);
    assert.equal(await panelNodo.locator('.vx-trz-lista li').count(), 1);
    const n = await page.evaluate(async () => { const EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
      return EN.activos(await EN.leerEnlaces(io, PR.CARPETA_DEMO)).filter(e => String(e.de).startsWith('road:') && String(e.a).startsWith('plan:')).length; });
    assert.equal(n, 1);
  }
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  assert.equal(await page.locator('.rm-trz').count(), 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
