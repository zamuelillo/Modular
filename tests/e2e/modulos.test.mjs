// Pantalla inicial y los cuatro módulos: se llega a cada uno por su tecla, todos tienen la cabecera común, trabajan
// sobre el proyecto activo, cargan sin errores (ni rechazos de la política de seguridad) y caben en un móvil.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const MODULOS = [['R', 'requisitos', 'Requisitos'], ['V', 'vv', 'V&V'], ['P', 'planificacion', 'Planificación'], ['C', 'calificacion', 'Calificación'], ['O', 'roadmap', 'Roadmap'], ['S', 'costes', 'Costes'], ['U', 'cuadro', 'Cuadro de mando']];

test('pantalla inicial: los siete módulos con su tecla, y cada uno con la cabecera común sobre el proyecto activo', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2500);
  const tarjetas = await page.$$eval('.perfil h2', e => e.map(x => x.textContent.trim()));
  assert.equal(tarjetas.length, MODULOS.length, JSON.stringify(tarjetas));
  // Un módulo por línea (independiente de cuántos vea cada usuario), todos visibles sin desplazarse (1400×900); «Usuarios y roles» cerrado (botón de ajustes)
  const caja = await page.evaluate(() => ({ tops: [...new Set([...document.querySelectorAll('.perfil')].map(b => Math.round(b.getBoundingClientRect().top)))],
    fondo: Math.max(...[...document.querySelectorAll('.perfil')].map(b => b.getBoundingClientRect().bottom)), usu: !!document.querySelector('.lateral'),
    texto: [...document.querySelectorAll('.perfil')].map(b => b.innerText.replace(/\s+/g, ' ')) }));
  assert.equal(caja.tops.length, MODULOS.length, 'una línea por módulo'); assert.ok(caja.fondo < 900, 'visibles sin desplazarse'); assert.equal(caja.usu, false, 'usuarios plegado');
  assert.ok(await page.$$eval('.perfil', bs => bs.every(b => b.getBoundingClientRect().height < 64)), 'cada módulo en una sola línea');
  for (const [tecla, id, nombre] of MODULOS) {
    await page.modulo(tecla);
    assert.match(page.url(), new RegExp(`modulos/${id}/index\\.html`));
    const cab = await page.evaluate(() => ({ marca: document.querySelector('.vx-cab h1')?.textContent.replace(/\s+/g, ' ').trim(),
      acciones: ['#vx-tut', '#vx-buscar', '#vx-perfil'].map(s => !!document.querySelector(s)), buzon: !!document.querySelector('.vbz-btn'),
      csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]') }));
    assert.ok(cab.marca.includes('Vértice') && cab.marca.includes(nombre === 'V&V' ? 'V&V' : nombre), `${id}: ${cab.marca}`);
    assert.deepEqual(cab.acciones, [true, true, true], `${id}: acciones comunes`); assert.ok(cab.buzon, `${id}: buzón`); assert.ok(cab.csp, `${id}: política de seguridad`);
    assert.ok((await page.locator('.vx-cab').innerText()).includes('UAV-X1'), `${id}: proyecto activo en la cabecera`);
    // Buscador común
    await page.keyboard.press('Control+k'); await page.waitForTimeout(300);
    assert.equal(await page.locator('.vx-buscar').count(), 1, `${id}: buscador`); await page.keyboard.press('Escape');
    // «Cambiar perfil» vuelve a la pantalla inicial
    assert.match(await page.getAttribute('#vx-perfil', 'href'), /inicio\.html/);
  }
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('en un móvil (390 px) ningún módulo se sale de la pantalla', { timeout: 240000 }, async () => {
  const page = await pagina(E, { ancho: 390, alto: 800 });
  for (const [tecla, id] of MODULOS) {
    await page.modulo(tecla);
    const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(sw <= w + 1, `${id}: ancho ${sw} > ${w}`);
  }
  await page.cerrar();
});

test('modo oscuro: los cinco módulos usan la paleta oscura de Vértice', { timeout: 240000 }, async () => {
  const page = await pagina(E); await page.emulateMedia({ colorScheme: 'dark' });
  for (const [tecla, id] of MODULOS) {
    await page.modulo(tecla, 4000);
    const fondo = await page.evaluate(() => getComputedStyle(document.querySelector('.vx-cab')).backgroundColor);
    const [r, g, b] = fondo.match(/\d+/g).map(Number);
    assert.ok(r + g + b < 200, `${id}: cabecera oscura (${fondo})`);
  }
  await page.cerrar();
});

test('Pantalla inicial: manuales general y de cada módulo, con su relación con los demás, imprimir y descargar', { timeout: 90000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2500);
  const enlaces = await page.locator('#manuales a:not([hidden])').evaluateAll(as => as.map(a => a.getAttribute('href')));
  for (const m of ['general', 'requisitos', 'vv', 'planificacion', 'calificacion', 'roadmap']) assert.ok(enlaces.includes(`manuales/${m}.html`), m + ': ' + enlaces);
  await page.click('#manuales a[href="manuales/calificacion.html"]'); await page.waitForLoadState('load');
  assert.match(await page.title(), /Manual de Calificación/);
  assert.ok(await page.locator('h2', { hasText: 'Relación con los demás módulos' }).count(), 'sección de relaciones');
  assert.ok(await page.locator('h2', { hasText: 'Roles en Calificación' }).count());
  assert.ok(await page.locator('table').count() > 1);
  // Descargar el Markdown y volver al inicio
  const dl = page.waitForEvent('download', { timeout: 10000 });
  await page.click('#descargar');
  assert.equal((await dl).suggestedFilename(), 'vertice-manual-calificacion.md');
  await page.click('a[href="general.html"]'); await page.waitForLoadState('load');
  assert.ok(await page.locator('nav.toc li').count() > 10, 'índice del manual general');
  await page.click('text=← Volver al inicio'); await page.waitForURL(/inicio\.html/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
