// Buscador común (Ctrl K): teclado, accesos «Ir a», escape de lo que pinta y cierre; y en cada módulo,
// que encuentra cosas propias y que Intro abre el resultado elegido.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

const filas = page => page.locator('.vx-buscador .vx-fila');
const elegida = page => page.locator('.vx-buscador .vx-fila.on .t').innerText();

test('buscador: ↑ ↓ eligen, Intro abre, Esc y el fondo cierran, «Ir a» sin acentos y nada se pinta como HTML', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('U', 3000);
  const abrir = () => page.evaluate(async () => {
    const B = await import('/motor/interfaz/buscador.js');
    window.__abierto = null; window.__cerrado = 0;
    const datos = [{ id: 'A-1', titulo: 'Alfa' }, { id: 'B-2', titulo: 'Beta', sub: 'segundo' }, { id: 'X-3', titulo: '<img src=x data-malo>', chip: { texto: '<b>chip</b>' } }];
    B.abrirBuscador({ placeholder: 'Prueba…', vacio: 'Nada de nada',
      buscar: q => q === 'falla' ? (() => { throw new Error('a propósito'); })() : datos.filter(d => !q || (d.id + d.titulo).toLowerCase().includes(q.toLowerCase())).map(d => ({ ...d, abrir: () => { window.__abierto = d.id; } })),
      irA: [{ titulo: 'Calificación', sub: 'otro módulo', href: '#calificacion' }], alCerrar: () => { window.__cerrado++; } });
  });
  await abrir();
  assert.equal(await filas(page).count(), 3);
  assert.equal(await page.locator('.vx-buscador img').count(), 0, 'el título no se pinta como HTML');
  assert.match(await page.locator('.vx-buscador').innerText(), /<img src=x data-malo>[\s\S]*<b>chip<\/b>/);
  assert.equal(await elegida(page), 'Alfa', 'el primero, elegido');
  await page.keyboard.press('ArrowDown'); assert.match(await elegida(page), /^Beta/);
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  assert.match(await elegida(page), /img/, '↓ se para en el último');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  assert.equal(await elegida(page), 'Alfa', '↑ se para en el primero');
  // Escribir vuelve a elegir el primero; «Ir a» aparece solo si coincide, sin tener en cuenta acentos
  await page.fill('.vx-buscador input', 'beta'); assert.equal(await filas(page).count(), 1);
  assert.equal(await page.locator('.vx-buscador .vx-fila.ir').count(), 0);
  await page.fill('.vx-buscador input', 'calif');
  assert.equal(await page.locator('.vx-buscador .vx-fila.ir').count(), 1, '«Ir a» Calificación');
  await page.fill('.vx-buscador input', 'nadaquever'); assert.equal(await page.locator('.vx-buscador .vx-vacio').innerText(), 'Nada de nada');
  // Si la búsqueda del módulo falla, el buscador sigue abierto y vacío
  await page.fill('.vx-buscador input', 'falla'); assert.equal(await filas(page).count(), 0); assert.equal(await page.locator('.vx-buscador').count(), 1);
  // Intro abre el elegido y cierra (avisa al cerrar)
  await page.fill('.vx-buscador input', 'b'); await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => [window.__abierto, window.__cerrado]), ['B-2', 1]);
  assert.equal(await page.locator('.vx-buscador').count(), 0);
  // Esc cierra sin abrir; pulsar fuera también
  await abrir(); await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(() => [window.__abierto, window.__cerrado]), [null, 1]);
  await abrir(); await page.click('.vx-buscador .vx-scrim', { position: { x: 5, y: 5 } });
  assert.equal(await page.locator('.vx-buscador').count(), 0);
  // Abrir otro cierra el anterior: nunca hay dos
  await abrir(); await abrir(); assert.equal(await page.locator('.vx-buscador').count(), 1);
  assert.deepEqual(erroresReales(page).filter(e => !/a propósito/.test(e)), []);
  await page.cerrar();
});

/* [tecla, módulo, texto que buscar en la demostración] */
const MODULOS = [['R', 'Requisitos', 'sistema'], ['V', 'V&V', 'ensayo'], ['P', 'Planificación', 'a'], ['C', 'Calificación', 'a'], ['O', 'Roadmap', 'a'], ['S', 'Costes', 'a']];

test('buscador en cada módulo: Ctrl K encuentra datos propios y Intro abre el elegido', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  for (const [tecla, nombre, q] of MODULOS) {
    await page.modulo(tecla, 4000);
    await page.keyboard.press('Control+k'); await page.waitForSelector('.vx-buscador input');
    await page.fill('.vx-buscador input', q); await page.waitForTimeout(300);
    const propios = await page.locator('.vx-buscador .vx-fila:not(.ir)').count();
    assert.ok(propios > 0, `${nombre}: «${q}» encuentra datos del módulo`);
    await page.keyboard.press('Enter'); await page.waitForTimeout(800);
    assert.equal(await page.locator('.vx-buscador').count(), 0, `${nombre}: Intro abre y cierra el buscador`);
  }
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
