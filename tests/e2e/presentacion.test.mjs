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
  for (const t of ['R', 'V', 'P', 'C']) await page.modulo(t, 5000);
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

test('ATALAYA-200: Marta recorre los cuatro módulos, Roadmap y Conexiones sin errores', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await cargar(page);
  await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'); PR.fijarIdentidadDemo('DEMO\\marta'); });
  for (const t of ['R', 'V', 'P', 'C']) await page.modulo(t, 5000);
  for (const r of ['modulos/roadmap/index.html', 'conexiones.html']) await page.ir(r, 4000);
  assert.equal(await page.evaluate(async () => (await import('/motor/proyecto.js')).identidadDemo().cuenta), 'DEMO\\marta');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Inicio: una importación interrumpida se rehace al pulsar el botón', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2000);
  // Solo los primeros ficheros del paquete (los de los módulos van antes que proyecto.json y usuarios/)
  await page.evaluate(async P => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), paq = await (await fetch('/demo/ATALAYA-200.vertice')).json();
    for (const f of paq.ficheros.slice(0, 20)) await io.escribir(P + '/' + f.ruta, f.texto); }, P);
  await cargar(page);
  const r = await page.evaluate(async P => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), i = await PR.infoProyecto(io, P); return { ficha: i.ficha?.codigo || null, registro: !!i.registro }; }, P);
  assert.deepEqual(r, { ficha: 'ATALAYA-200', registro: true });
  assert.deepEqual(erroresReales(page), []);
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

test('Inicio y Conexiones avisan cuando V&V publicó después de lo que recogió Requisitos', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await cargar(page);
  assert.equal(await page.locator('#sin-recoger').isHidden(), true, 'el proyecto asentado está al día');
  await page.evaluate(async P => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), l = await io.leer(P + '/vv/resumen.json');
    await io.escribir(P + '/vv/resumen.json', JSON.stringify({ ...JSON.parse(l.texto), generado: '2099-01-01T00:00:00.000Z' })); }, P);
  for (const r of ['inicio.html?elegir', 'conexiones.html']) {
    await page.ir(r, 3000);
    assert.match(await page.locator('#sin-recoger').innerText(), /Requisitos aún no ha recogido los últimos datos de V&V/, r);
  }
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Inicio: los botones del proyecto van en tres bloques (abrir, copia completa, este proyecto)', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await cargar(page);
  const g = await page.evaluate(() => [...document.querySelectorAll('#proy .acc .grp')].map(d => ({ t: d.querySelector('.lbl')?.textContent.trim(), b: [...d.querySelectorAll('button')].map(b => b.id) })));
  assert.deepEqual(g.map(x => x.t), ['Abrir', 'Copia completa (.vertice)', 'Este proyecto']);
  assert.deepEqual(g[0].b, ['p-abrir', 'p-rec', 'p-nuevo'].filter(id => g[0].b.includes(id)));
  assert.ok(g[0].b.includes('p-abrir') && g[0].b.includes('p-nuevo'));
  assert.deepEqual(g[1].b, ['p-imp', 'p-exp']);
  assert.deepEqual(g[2].b, ['p-conex', 'p-diag']);
  assert.ok(await page.locator('#p-abrir.p').count(), 'Abrir proyecto destaca');
  assert.equal((await page.textContent('#p-imp')).trim(), 'Importar…');
  assert.equal((await page.textContent('#p-exp')).trim(), 'Exportar…');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
