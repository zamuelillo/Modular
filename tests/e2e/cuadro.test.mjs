// Cuadro de mando: indicadores de cada módulo a partir de lo que publican, alertas con enlace directo y rol «Dirección».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Cuadro de mando: un bloque por módulo con datos, alertas ordenadas con enlace y filtro; rol Dirección', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  for (const k of [1, 2, 3, 4, 5, 7]) await page.modulo(k, 5000);   // cada módulo publica su resumen al abrirse
  await page.modulo(8, 5000);
  assert.deepEqual(await page.locator('.cm-bloque h3').allInnerTexts(), ['Requisitos', 'V&V', 'Planificación', 'Calificación', 'Roadmap', 'Costes']);
  assert.equal(await page.locator('.cm-bloque').first().locator('.cm-kpi').count(), 4);
  // Alertas: primero las rojas; cada una enlaza con ?ir= a su módulo
  const al = await page.locator('.cm-alertas li').evaluateAll(ls => ls.map(l => [l.dataset.n, l.querySelector('a').getAttribute('href')]));
  assert.ok(al.length > 5, 'alertas: ' + al.length);
  const orden = { rojo: 3, ambar: 2, azul: 1, verde: 0 };
  assert.ok(al.every((a, i) => !i || orden[al[i - 1][0]] >= orden[a[0]]), 'ordenadas por gravedad');
  assert.ok(al.every(([, h]) => /^\.\.\/[a-z]+\/index\.html(\?ir=.+)?$/.test(h)), 'enlaces a los módulos');
  await page.selectOption('#cm-fil', 'Planificación'); await page.waitForTimeout(200);
  assert.ok(await page.locator('.cm-alertas li').evaluateAll(ls => ls.every(l => /Planificación/.test(l.textContent))));
  // El rol estándar «Revisor» se llama aquí «Dirección»
  assert.equal(await page.evaluate(async () => { const M = await import('/motor/modulos.js'); return M.catalogo(null, 'cuadro').map(r => r.nombre).join(','); }), 'Administrador,Dirección');
  // Costes: su resumen agregado (presupuesto, CPI, plazo, EAC) y enlace al módulo para quien tiene acceso
  const cos = page.locator('.cm-bloque', { has: page.locator('h3', { hasText: 'Costes' }) });
  assert.deepEqual(await cos.locator('.cm-kpi .lbl').allInnerTexts(), ['Presupuesto (BAC)', 'Rendimiento de coste (CPI)', 'Rendimiento de plazo', 'Estimación al final (EAC)']);
  assert.match(await cos.locator('.cm-kpi .v').first().innerText(), /€/);
  assert.equal(await cos.locator('a[href="../costes/index.html"]').count(), 1);
  assert.deepEqual(erroresReales(page), []);
  // Marta (solo lectura, sin rol en Costes) ve las cifras pero no el enlace a Costes
  await page.ir('modulos/cuadro/index.html?usuario=DEMO%5Cmarta', 5000);
  assert.equal(await page.locator('.cm-bloque h3', { hasText: 'Costes' }).count(), 1);
  assert.equal(await page.locator('a[href^="../costes/"]').count(), 0);
  assert.match(await page.locator('.cm-bloque', { has: page.locator('h3', { hasText: 'Costes' }) }).innerText(), /Sin acceso al módulo/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Cuadro de mando: cada bloque dice de cuándo son sus datos y avisa en ámbar con más de 3 días', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  for (const k of [2, 3]) await page.modulo(k, 5000);
  await page.modulo(8, 5000);
  const fecha = t => page.locator('.cm-bloque', { has: page.locator('h3', { hasText: t }) }).locator('.cm-fecha');
  assert.match(await fecha('V&V').innerText(), /^datos del \d\d\/\d\d \d\d:\d\d$/);
  assert.equal(await fecha('V&V').getAttribute('data-antiguo'), null);
  // El resumen de V&V se publicó hace 5 días (nadie con permiso lo ha abierto desde entonces)
  await page.evaluate(async () => {
    const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io), f = P + '/vv/resumen.json';
    const r = JSON.parse((await io.leer(f)).texto); r.generado = new Date(Date.now() - 5 * 864e5).toISOString(); await io.escribir(f, JSON.stringify(r));
  });
  await page.reload(); await page.waitForSelector('.cm-bloque');
  assert.equal(await fecha('V&V').getAttribute('data-antiguo'), '');
  assert.equal(await fecha('Planificación').getAttribute('data-antiguo'), null);
  const al = page.locator('.cm-alertas li', { hasText: 'Datos de hace 5 días' });
  assert.equal(await al.count(), 1);
  assert.equal(await al.getAttribute('data-n'), 'ambar');
  assert.match(await al.innerText(), /V&V/);
  assert.equal(await al.locator('a').getAttribute('href'), '../vv/index.html');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
