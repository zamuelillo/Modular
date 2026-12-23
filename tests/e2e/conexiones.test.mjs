// Conexiones del proyecto: impacto de un cambio y elementos sin conectar (página del motor).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

/* Datos del proyecto de demostración vistos con el mismo cálculo que la página. */
const calcular = page => page.evaluate(async () => {
  const PR = await import('/motor/proyecto.js'), T = await import('/motor/interfaz/trazas.js'), C = await import('/motor/conexiones.js');
  const io = await PR.abrirIo(PR.identidadDemo()), d = await T.datosTrazas(io, PR.CARPETA_DEMO, true), G = C.grafo(d.enlaces, d.objetos);
  const reqs = [...G.nodos.keys()].filter(r => G.tipo(r) === 'requisitos:requisito');
  const conHijos = reqs.find(r => G.vecinos(r).some(v => v.clase === 'baja') && G.vecinos(r).some(v => v.clase === 'traza'))
    || reqs.find(r => G.vecinos(r).some(v => v.clase === 'baja'));
  const conPaquete = [...G.nodos.keys()].find(r => r.startsWith('plan:') && C.impacto(G, r).some(x => x.ref.startsWith('cos:')));
  const lleno = [...G.nodos.keys()].find(r => C.columnas(C.impacto(G, r)).cols.some(c => c.grupos.length));
  return { conHijos, conPaquete, lleno, hijos: G.vecinos(conHijos).filter(v => v.clase === 'baja').map(v => v.ref) };
});

test('Conexiones: impacto de un requisito con hijos, profundidad y entorno acotado', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000); // Planificación publica la PBS y sus actividades
  const d = await calcular(page);
  assert.ok(d.conHijos, 'la demo tiene un requisito con hijos');
  await page.ir('conexiones.html?ref=' + encodeURIComponent(d.conHijos), 4000);
  assert.match(await page.locator('#origen').innerText(), new RegExp(d.conHijos.slice(4)));
  assert.equal(await page.locator('#p-sueltos').isVisible(), false);
  assert.ok(await page.locator('#impacto-lista section[data-saltos="1"] li').count() > 0);
  for (const h of d.hijos) assert.equal(await page.locator(`#impacto-lista li[data-ref="${h}"]`).count(), 1, `sale el hijo ${h}`);
  assert.ok(await page.locator('svg#impacto-svg g.cx-n').count() <= 1 + 6 * 11, 'como mucho 11 filas por columna');
  assert.equal(await page.locator('svg#impacto-svg g.origen').getAttribute('data-ref'), d.conHijos);
  assert.match(await page.locator('svg#impacto-svg text.col').nth(1).textContent(), /^Directo · \d+$/);
  const a = page.locator(`#impacto-lista li[data-ref="${d.hijos[0]}"] a`).first();
  assert.equal(await a.getAttribute('href'), 'modulos/requisitos/index.html?ir=' + encodeURIComponent(d.hijos[0]));
  await page.selectOption('#prof', '1'); await page.waitForTimeout(300);
  assert.equal(await page.locator('#impacto-lista section[data-saltos="2"]').count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Conexiones: recorrido por columnas; pulsar una caja la centra y se puede volver atrás', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  const d = await calcular(page);
  await page.ir('conexiones.html?volver=' + encodeURIComponent('inicio.html?elegir') + '&ref=' + encodeURIComponent(d.conHijos), 4000);
  assert.equal(await page.locator('#atras').count(), 0, 'sin recorrido previo no hay «Volver a»');
  const destino = await page.locator('svg#impacto-svg g.cx-n[data-clic]').first().getAttribute('data-ref');
  await page.locator(`svg#impacto-svg g.cx-n[data-ref="${destino}"]`).click(); await page.waitForTimeout(400);
  assert.equal(await page.locator('svg#impacto-svg g.origen').getAttribute('data-ref'), destino, 'se recentra');
  assert.equal(new URL(page.url()).searchParams.get('ref'), destino);
  assert.equal(new URL(page.url()).searchParams.get('volver'), 'inicio.html?elegir', 'conserva a dónde vuelve la página');
  await page.click('#atras'); await page.waitForTimeout(400);
  assert.equal(await page.locator('svg#impacto-svg g.origen').getAttribute('data-ref'), d.conHijos, '«Volver a» deshace el recentrado');
  await page.goForward(); await page.waitForTimeout(400);
  assert.equal(await page.locator('svg#impacto-svg g.origen').getAttribute('data-ref'), destino);
  await page.goBack(); await page.waitForTimeout(400);
  assert.equal(await page.locator('svg#impacto-svg g.origen').getAttribute('data-ref'), d.conHijos, 'Atrás del navegador también');
  // Con teclado: Tab hasta una caja e Intro
  await page.locator('svg#impacto-svg g.cx-n[data-clic]').first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  assert.notEqual(await page.locator('svg#impacto-svg g.origen').getAttribute('data-ref'), d.conHijos);
  // Lo que no cabe en una columna se agrupa por módulo
  assert.ok(d.lleno, 'la demo tiene un elemento con más de 11 en alguna columna');
  await page.ir('conexiones.html?ref=' + encodeURIComponent(d.lleno), 4000);
  assert.ok(await page.locator('svg#impacto-svg g.cx-g').count() > 0);
  assert.match(await page.locator('svg#impacto-svg g.cx-g text').first().textContent(), /^\+\d+ más en /);
  // Filtro de módulo: atenúa sin quitar
  const antes = await page.locator('svg#impacto-svg g.cx-n').count();
  const mod = await page.locator('#fmod-imp option').nth(1).getAttribute('value');
  await page.selectOption('#fmod-imp', mod); await page.waitForTimeout(300);
  assert.equal(await page.locator('svg#impacto-svg g.cx-n').count(), antes);
  assert.equal(await page.locator(`svg#impacto-svg g.cx-n.tenue[data-modulo="${mod}"]`).count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'el gráfico se desplaza dentro de su recuadro');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Conexiones: sin conectar, filtros, CSV y enlace a la ficha', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000); // con la PBS hay reglas que comprobar
  await page.ir('conexiones.html', 4000);
  await page.click('#tab-sueltos'); await page.waitForTimeout(300);
  assert.equal(await page.getAttribute('#tab-sueltos', 'aria-selected'), 'true');
  assert.equal(await page.locator('#p-impacto').isVisible(), false, 'solo se ve la pestaña elegida');
  const filas = page.locator('table#sueltos tbody tr');
  assert.ok(await filas.count() > 0);
  const regla = await filas.first().getAttribute('data-regla');
  await page.selectOption('#fregla', regla); await page.waitForTimeout(200);
  const reglas = await page.locator('table#sueltos tbody tr').evaluateAll(tr => [...new Set(tr.map(x => x.dataset.regla))]);
  assert.deepEqual(reglas, [regla]);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exportar-csv')]);
  assert.equal(dl.suggestedFilename(), 'conexiones-sin-conectar.csv');
  const txt = await readFile(await dl.path(), 'utf8');
  assert.ok(txt.startsWith('﻿Módulo;Referencia;Elemento;Regla\r\n'));
  const ref = await page.locator('table#sueltos tbody tr').first().getAttribute('data-ref');
  const href = await page.locator('table#sueltos tbody tr').first().locator('a').getAttribute('href');
  assert.ok(href.endsWith('?ir=' + encodeURIComponent(ref)), href);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Conexiones: sin acceso a Costes no aparece ningún cos:', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  const d = await calcular(page);
  assert.ok(d.conPaquete, 'con acceso hay paquetes de Costes bajo algún nodo');
  await page.ir('conexiones.html?ref=' + encodeURIComponent(d.conPaquete), 4000);
  assert.ok(await page.locator('#impacto-lista li[data-ref^="cos:"]').count() > 0, 'Ana (superusuario) los ve');
  await page.ir('conexiones.html?usuario=' + encodeURIComponent('DEMO\\marta') + '&ref=' + encodeURIComponent(d.conPaquete), 4000);
  assert.equal(await page.locator('#impacto-lista li[data-ref^="cos:"], svg#impacto-svg [data-ref^="cos:"]').count(), 0);
  await page.click('#tab-sueltos'); assert.equal(await page.locator('table#sueltos tr[data-ref^="cos:"]').count(), 0);
    await page.cerrar();
});

test('Conexiones: de cuándo son los datos de cada módulo, en ámbar con más de 3 días', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('V', 6000);
  await page.evaluate(async () => {
    const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), f = PR.CARPETA_DEMO + '/vv/resumen.json';
    const r = JSON.parse((await io.leer(f)).texto); r.generado = new Date(Date.now() - 5 * 864e5).toISOString(); await io.escribir(f, JSON.stringify(r));
  });
  await page.ir('conexiones.html', 4000);
  const f = page.locator('#cx-fechas');
  assert.match(await f.innerText(), /Requisitos: datos del \d\d\/\d\d \d\d:\d\d/);
  assert.equal(await f.locator('[data-mod="vv"]').getAttribute('data-antiguo'), '');
  assert.equal(await f.locator('[data-mod="requisitos"]').getAttribute('data-antiguo'), null);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Inicio: el botón Conexiones abre la página', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2000);
  await Promise.all([page.waitForURL(/conexiones\.html/), page.click('#p-conex')]);
  await page.waitForSelector('#tab-impacto');
  await page.cerrar();
});

test('Conexiones: se ve bien a 390 px sin desplazamiento horizontal', { timeout: 120000 }, async () => {
  const page = await pagina(E, { ancho: 390, alto: 800 });
  await page.ir('conexiones.html', 3000); await page.click('#tab-sueltos'); await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.cerrar();
});

test('Enlaces ?ir= de Costes y Roadmap abren el elemento, y «Volver» no admite otro sitio', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  const act = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), PL = await import('/modulos/planificacion/js/publico.js');
    const io = await PR.abrirIo(PR.identidadDemo()); return PL.actividades(await PL.leerResumen(io, PR.CARPETA_DEMO))[0]; });
  await page.ir('modulos/costes/index.html?ir=' + encodeURIComponent('cos:' + act.id));
  await page.waitForSelector('#ventana #v-tit', { timeout: 20000 });
  assert.match(await page.locator('#ventana').innerText(), new RegExp('Actividad ' + act.id));
  const fam = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), RM = await import('/modulos/roadmap/js/publico.js');
    const io = await PR.abrirIo(PR.identidadDemo()); return (await RM.leer(io, PR.CARPETA_DEMO))?.escenario?.decisiones?.[0]?.id || null; });
  if (fam) {
    await page.ir('modulos/roadmap/index.html?ir=' + encodeURIComponent('road:' + fam), 6000);
    assert.equal(await page.evaluate(() => location.hash), '#decisiones');
  }
  await page.ir('conexiones.html?volver=' + encodeURIComponent('//evil.example/x.html'), 2500);
  assert.equal(await page.getAttribute('#volver', 'href'), 'inicio.html?elegir');
  await page.ir('conexiones.html?volver=' + encodeURIComponent('modulos/vv/index.html'), 2500);
  assert.equal(await page.getAttribute('#volver', 'href'), 'modulos/vv/index.html');
  await page.cerrar();
});
