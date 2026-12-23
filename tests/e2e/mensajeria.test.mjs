// Mensajería entre Requisitos y V&V (2.0.9): una petición enviada desde un requisito avisa a V&V aunque la sincronización
// del vínculo falle (requisitos.json ilegible, p. ej. a medio sincronizar por OneDrive), y el fallo se ve en V&V.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const aviso = page => page.evaluate(() => (document.querySelector('.vbz-btn')?.innerText || '').replace(/\W/g, ''));

test('Mensajería: la petición de Requisitos avisa a V&V aunque falle la sincronización del vínculo', { timeout: 180000 }, async () => {
  const vv = await pagina(E);
  await vv.modulo('V', 9000);
  assert.equal(await aviso(vv), '');
  // V&V ya abierto; requisitos.json queda ilegible y Requisitos envía una petición desde un requisito
  const [f, t] = await vv.evaluate(async () => {
    const RQ = await import('/modulos/requisitos/js/publico.js'), MEN = await import('/motor/mensajes.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO;
    const f = (await RQ.carpetaAlmacen(io, P)) + '/requisitos.json', t = (await io.leer(f)).texto; await io.escribir(f, t.slice(0, 100));
    await MEN.enviarMensaje(io, P, { tipo: 'peticion', de: 'requisitos', requisito: 'x', requisitoId: 'UAV-L0-001', texto: 'Necesito un ensayo', por: 'Ana', cuenta: 'DEMO\\ana', rol: true });
    return [f, t];
  });
  await vv.waitForTimeout(12000);
  assert.equal(await aviso(vv), '1', 'el buzón de V&V avisa de la petición');
  assert.match(await vv.locator('#vinc-err').innerText(), /No se pudo sincronizar con Requisitos/);
  // Se recupera: desaparece el aviso de error
  await vv.evaluate(async ([f, t]) => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); await io.escribir(f, t); }, [f, t]);
  await vv.waitForTimeout(8000);
  assert.equal(await vv.locator('#vinc-err').count(), 0);
  assert.deepEqual(erroresReales(vv), []);
  await vv.cerrar();
});
