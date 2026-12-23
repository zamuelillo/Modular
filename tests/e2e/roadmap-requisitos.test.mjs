// Requisitos en Roadmap (2.0.12): una capacidad enlazada con requisitos cuenta su verificación (resumen de Requisitos)
// en el hito que la pone en servicio; un fallo lo deja como mínimo en riesgo; Requisitos aparece como fuente real.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Roadmap: capacidad enlazada con requisitos', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 4000);
  // Hito futuro que pone en servicio una capacidad, y sus objetos trazables incluyen las capacidades
  const { hito, cap, trazable } = await page.evaluate(async () => {
    const MOT = await import('/modulos/roadmap/js/motor.js'), RM = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    const objs = await MOT.objetosTrazables(io, PR.CARPETA_DEMO), d = await RM.leer(io, PR.CARPETA_DEMO), h = (d.escenario.incrementos || []).find(x => (x.capacidades || []).length && x.fecha > '2027-06-01');
    return { trazable: objs.some(o => o.tipo === 'capacidad'), hito: h.id, cap: h.capacidades[0] };
  });
  assert.ok(trazable, 'las capacidades se pueden enlazar');
  await page.evaluate(async cap => {
    const EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js'), RQ = await import('/modulos/requisitos/js/publico.js');
    const io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO;
    await io.escribir(RQ.rutaResumen(P), JSON.stringify({ formato: RQ.FORMATO_RESUMEN, revision: 1, baseline: null, generado: '2026-12-01T10:00:00Z', requisitos: [
      { ref: 'req:X-L0-001', uid: 'u1', id: 'X-L0-001', titulo: 'Raíz', estado: 'Aprobado', rev: 1, padre: null, revBaseline: null, verificado: true, fallido: false, planes: [] },
      { ref: 'req:X-L1-001', uid: 'u2', id: 'X-L1-001', titulo: 'Hijo', estado: 'Aprobado', rev: 2, padre: 'X-L0-001', revBaseline: null, verificado: false, fallido: true, planes: [] }] }));
    await EN.crearTraza(io, P, { de: 'road:' + cap, a: 'req:X-L0-001', por: 'Ana', cuenta: 'DEMO\\ana', perfil: 'roadmap' });
  }, cap);
  await page.ir('modulos/roadmap/index.html#iteraciones', 6000);
  const c = await page.locator(`article.hito[data-id="${hito}"] .causas`).innerText();
  assert.match(c, new RegExp(`${cap}: verificados 1 de 2, 1 fallidos`));
  assert.match(c, /X-L1-001: verificación fallida/);
  assert.notEqual(await page.locator(`article.hito[data-id="${hito}"] .estado`).textContent(), 'Entra');
  assert.match(await page.locator('.fuentes').innerText(), /Requisitos/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
