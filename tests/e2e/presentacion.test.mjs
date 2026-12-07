// Proyecto de presentación ATALAYA-200: se carga desde Inicio en la demo web y convive con UAV-X1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const P = 'demo/ATALAYA-200';

/* Inicio → botón del proyecto de presentación → recarga con ATALAYA-200 activo. */
async function cargar(page) {
  await page.ir('inicio.html?elegir', 2000);
  await Promise.all([page.waitForEvent('load'), page.click('#p-presentacion')]);
  await page.waitForFunction(() => /ATALAYA-200/.test(document.querySelector('#proy')?.textContent || ''), null, { timeout: 20000 });
}
const ficha = page => page.evaluate(async P => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return { activo: await PR.carpetaProyecto(io), ficha: await PR.leerFicha(io, P) }; }, P);

test('Inicio: el botón carga ATALAYA-200 y la ficha dice ATALAYA-200', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2000);
  assert.equal(await page.locator('#p-presentacion-descarga').getAttribute('href'), 'demo/ATALAYA-200.vertice');
  assert.notEqual(await page.locator('#p-presentacion-descarga').getAttribute('download'), null);
  await cargar(page);
  const f = await ficha(page);
  assert.equal(f.activo, P); assert.equal(f.ficha.codigo, 'ATALAYA-200');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Inicio: pulsar otra vez el botón no reimporta el proyecto', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await cargar(page);
  await page.evaluate(async P => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); await PR.cambiarFicha(io, P, PR.identidadDemo(), { codigo: 'ATALAYA-200', nombre: 'ATALAYA-200 · Dron de vigilancia forestal', descripcion: 'Cambiada en la prueba' }); }, P);
  await cargar(page);
  assert.equal((await ficha(page)).ficha.descripcion, 'Cambiada en la prueba');
  await page.cerrar();
});

test('ATALAYA-200: abre los cuatro módulos, Costes, Roadmap y Conexiones sin errores', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await cargar(page);
  for (const t of [1, 2, 3, 4]) await page.modulo(t, 5000);
  for (const r of ['modulos/costes/index.html', 'modulos/roadmap/index.html', 'conexiones.html']) await page.ir(r, 4000);
  assert.match(await page.locator('#proj').innerText(), /ATALAYA-200/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('ATALAYA-200: Marta no ve Costes y Conexiones no le muestra paquetes de Costes', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await cargar(page);
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\marta'), 2000);
  await page.waitForFunction(() => document.querySelector('#perfiles [data-p="costes"]')?.hidden === true, null, { timeout: 15000 });
  await page.ir('conexiones.html?usuario=' + encodeURIComponent('DEMO\\marta') + '&ref=' + encodeURIComponent('plan:ATA-ENE'), 4000);
  assert.ok(await page.locator('#impacto-lista li').count() > 0);
  assert.equal(await page.locator('#impacto-lista li[data-ref^="cos:"], svg#impacto-svg [data-ref^="cos:"]').count(), 0);
  await page.cerrar();
});

test('volver a UAV-X1 por recientes la deja intacta', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2000);
  const antes = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return PR.infoProyecto(io, PR.CARPETA_DEMO); });
  await cargar(page);
  await page.click('#p-rec');
  await Promise.all([page.waitForEvent('load'), page.click('[data-rec="demo/UAV-X1"]')]);
  await page.waitForFunction(() => /UAV-X1/.test(document.querySelector('#proy')?.textContent || ''), null, { timeout: 20000 });
  const despues = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return { activo: await PR.carpetaProyecto(io), inf: await PR.infoProyecto(io, PR.CARPETA_DEMO) }; });
  assert.equal(despues.activo, 'demo/UAV-X1');
  assert.equal(despues.inf.codigo, antes.codigo); assert.deepEqual(despues.inf.modulos, antes.modulos);
  await page.cerrar();
});
