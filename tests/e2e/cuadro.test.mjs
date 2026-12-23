// Cuadro de mando: indicadores de cada módulo a partir de lo que publican, alertas con enlace directo y rol «Dirección».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Cuadro de mando: un bloque por módulo con datos, alertas ordenadas con enlace y filtro; rol Dirección', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  for (const k of ['R', 'V', 'P', 'C', 'O', 'S']) await page.modulo(k, 5000);   // cada módulo publica su resumen al abrirse
  await page.modulo('U', 5000);
  assert.deepEqual(await page.locator('.cm-bloque h3').allInnerTexts(), ['Requisitos', 'V&V', 'Planificación', 'Calificación', 'Roadmap', 'Costes']);
  assert.equal(await page.locator('.cm-bloque').first().locator('.cm-kpi').count(), 4);
  // Alertas agrupadas por módulo y tipo: primero los grupos rojos; como mucho 5 por grupo; cada una enlaza con ?ir= a su módulo
  const gr = await page.locator('.cm-alertas > li.cm-grupo').evaluateAll(ls => ls.map(l => [l.dataset.n, l.querySelectorAll('.cm-al').length]));
  assert.ok(gr.length > 2, 'grupos: ' + gr.length);
  const orden = { rojo: 3, ambar: 2, azul: 1, verde: 0 };
  assert.ok(gr.every((g, i) => !i || orden[gr[i - 1][0]] >= orden[g[0]]), 'ordenados por gravedad');
  assert.ok(gr.every(([, n]) => n >= 1 && n <= 5), 'como mucho 5 por grupo');
  const al = await page.locator('.cm-al a').evaluateAll(as => as.map(a => a.getAttribute('href')));
  assert.ok(al.every(h => /^\.\.\/[a-z]+\/index\.html(\?ir=.+)?$/.test(h)), 'enlaces a los módulos');
  assert.ok(!/\d{4}-\d\d-\d\d/.test(await page.locator('.cm-alertas').innerText()), 'fechas en dd/mm/aaaa');
  assert.ok(!/At Risk|Delayed|On Track/.test(await page.locator('.cm-alertas').innerText()), 'estados de Planificación en español');
  assert.ok(!/\b1 productos\b|\b1 pendientes\b|\b1 fallos\b/.test(await page.locator('.cm-rejilla').innerText()), 'plurales');
  await page.selectOption('#cm-fil', 'Planificación'); await page.waitForTimeout(200);
  assert.ok(await page.locator('.cm-gcab b').evaluateAll(bs => bs.every(b => /^Planificación · /.test(b.textContent))));
  // El rol estándar «Revisor» se llama aquí «Dirección»
  assert.equal(await page.evaluate(async () => { const M = await import('/motor/modulos.js'); return M.catalogo(null, 'cuadro').map(r => r.nombre).join(','); }), 'Administrador,Dirección');
  // Costes: su resumen agregado (presupuesto, CPI, plazo, EAC) y enlace al módulo para quien tiene acceso
  const cos = page.locator('.cm-bloque', { has: page.locator('h3', { hasText: 'Costes' }) });
  assert.deepEqual(await cos.locator('.cm-kpi .lbl').allInnerTexts(), ['Presupuesto (BAC)', 'Rendimiento de coste (CPI)', 'Rendimiento de plazo', 'Estimación al final (EAC)']);
  assert.match(await cos.locator('.cm-kpi .v').first().innerText(), /€/);
  assert.equal(await cos.locator('a[href="../costes/index.html"]').count(), 1);
  // La demo solo presupuesta unas pocas actividades: el plazo dice sobre cuántas se calcula y hay aviso
  const cob = (await cos.locator('.cm-kpi .det').allInnerTexts())[2];
  assert.match(cob, /sobre (\d+) de (\d+) actividades/);
  await page.selectOption('#cm-fil', ''); await page.waitForTimeout(200);
  assert.equal(await page.locator('.cm-gcab b', { hasText: 'Costes · Cobertura' }).count(), 1);
  assert.deepEqual(erroresReales(page), []);
  // Marta (solo lectura en el cuadro) no ve el bloque de Costes ni los umbrales
  await page.ir('modulos/cuadro/index.html?usuario=DEMO%5Cmarta', 5000);
  assert.equal(await page.locator('.cm-bloque h3', { hasText: 'Costes' }).count(), 0);
  assert.equal(await page.locator('a[href^="../costes/"]').count(), 0);
  assert.equal(await page.locator('#cm-umb').count(), 0);
  // Eva (Dirección) sí ve Costes
  await page.ir('modulos/cuadro/index.html?usuario=DEMO%5Ceva', 5000);
  assert.equal(await page.locator('.cm-bloque h3', { hasText: 'Costes' }).count(), 1);
  assert.equal(await page.locator('#cm-umb').count(), 0, 'los umbrales solo los cambia el Administrador');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Cuadro de mando: cada bloque dice de cuándo son sus datos y avisa en ámbar con más de 3 días', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  for (const k of ['V', 'P']) await page.modulo(k, 5000);
  await page.modulo('U', 5000);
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
  const al = page.locator('.cm-al', { hasText: 'Datos de hace 5 días' });
  assert.equal(await al.count(), 1);
  assert.equal(await al.getAttribute('data-n'), 'ambar');
  assert.equal(await page.locator('.cm-grupo', { has: al }).locator('.cm-gcab b').innerText(), 'V&V · Datos antiguos');
  assert.equal(await al.locator('a').getAttribute('href'), '../vv/index.html');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Cuadro de mando: el Administrador cambia los umbrales y se guardan en el proyecto', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  for (const k of ['P', 'O']) await page.modulo(k, 5000);
  await page.modulo('U', 5000);
  const pbs = page.locator('.cm-bloque', { has: page.locator('h3', { hasText: 'Planificación' }) });
  assert.deepEqual((await pbs.locator('.cm-kpi .lbl').allInnerTexts())[2], 'Fin en 30 días');
  await page.click('#cm-umb summary');
  await page.fill('[data-umb="diasFin"]', '60'); await page.fill('[data-umb="porGrupo"]', '1');
  await page.click('#cm-umb-ok'); await page.waitForTimeout(800);
  assert.deepEqual((await pbs.locator('.cm-kpi .lbl').allInnerTexts())[2], 'Fin en 60 días');
  const gr = await page.locator('.cm-grupo').evaluateAll(ls => ls.map(l => l.querySelectorAll('.cm-al').length));
  assert.ok(gr.every(n => n === 1), 'una por grupo');
  assert.ok(await page.locator('.cm-resto a', { hasText: /… y \d+ más en / }).count() > 0, 'dice cuántas quedan y enlaza con el módulo');
  // Un valor fuera de rango no se guarda
  await page.fill('[data-umb="diasDatos"]', '0'); await page.click('#cm-umb-ok'); await page.waitForTimeout(400);
  assert.match(await page.locator('#toast').innerText(), /entre 1 y 60/);
  // Persisten al recargar (cuadro/cuadro.json)
  await page.reload(); await page.waitForSelector('.cm-bloque');
  assert.deepEqual((await pbs.locator('.cm-kpi .lbl').allInnerTexts())[2], 'Fin en 60 días');
  await page.click('#cm-umb summary'); await page.click('#cm-umb-def'); await page.waitForTimeout(800);
  assert.deepEqual((await pbs.locator('.cm-kpi .lbl').allInnerTexts())[2], 'Fin en 30 días');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
