// Accesibilidad básica en la pantalla inicial y los cuatro módulos:
//  - todo lo que se activa con un clic se alcanza con Tab (control nativo o tabindex) y se activa con Intro o Espacio
//  - todo campo de formulario visible tiene nombre (etiqueta, aria-label o title)
// El motor (interfaz/accesibilidad.js, instalado por la cabecera común) da foco y papel de botón a los clicables no nativos
// y nombre a los campos que no lo tienen (encabezado de columna o texto de ejemplo).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

/* Se ejecuta en la página: clicables sin teclado y campos sin nombre. */
function revisar() {
  const NATIVO = 'button,a[href],input,select,textarea,summary,label,option,[contenteditable="true"],[tabindex]:not([tabindex="-1"])';
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const desc = el => {
    const c = typeof el.className === 'string' ? el.className : el.className?.baseVal || '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' «' + (el.textContent || '').trim().slice(0, 30).replace(/\s+/g, ' ') + '»';
  };
  const clic = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || getComputedStyle(el).cursor !== 'pointer' || el.closest(NATIVO)) continue;
    // Un hijo que hereda el cursor de un contenedor sin manejador no es un clicable por sí mismo
    const padre = el.parentElement;
    if (!el.hasAttribute('onclick') && !el.matches('.cursor-pointer,[data-clic]') && padre && getComputedStyle(padre).cursor === 'pointer') continue;
    if (el.closest('svg') && !el.closest('[onclick],[data-accion],[data-clic]')) continue; // gráficos sin acción
    clic.push(desc(el));
  }
  const campos = [...document.querySelectorAll('input:not([type=hidden]):not([type=button]):not([type=submit]),select,textarea')]
    .filter(el => visible(el) && !el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.title)
    .map(el => desc(el) + (el.placeholder ? ' «' + el.placeholder + '»' : ''));
  return { clic, campos };
}

async function sinFallos(page, donde) {
  await page.waitForTimeout(400); // el motor prepara los clicables en el fotograma siguiente
  const r = await page.evaluate(revisar);
  assert.deepEqual(r.clic, [], `${donde}: clicables sin teclado`);
  assert.deepEqual(r.campos, [], `${donde}: campos sin nombre`);
}

test('pantalla inicial: campos con nombre y nada clicable fuera del teclado', async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2000);
  await page.evaluate(() => { const d = document.querySelector('details'); if (d) d.open = true; });
  await sinFallos(page, 'inicio');
  await page.cerrar();
});

test('Requisitos: árbol, ficha y plan de verificación accesibles; Intro sobre un nodo lo selecciona', { timeout: 90000 }, async () => {
  const page = await pagina(E);
  await page.modulo('R', 5000);
  await sinFallos(page, 'Requisitos · lista');
  const nodos = page.locator('.node[data-sel]');
  const segundo = nodos.nth(1), uid = await segundo.getAttribute('data-sel');
  await segundo.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  assert.equal(await page.locator(`.node[data-sel="${uid}"]`).getAttribute('aria-selected'), 'true', 'Intro selecciona el nodo');
  await sinFallos(page, 'Requisitos · ficha');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('V&V: todas las pestañas sin clicables fuera del teclado ni campos sin nombre', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await page.modulo('V', 8000);
  // Todas las pestañas de todos los grupos
  const pestanas = await page.evaluate(async () => { const V = await import('/modulos/vv/js/vv.js'); return V.TAB_GROUPS.flatMap(g => g[2].map(t => t[0])); });
  assert.ok(pestanas.length > 10, 'pestañas: ' + pestanas);
  for (const v of pestanas) {
    await page.evaluate(async v => { const V = await import('/modulos/vv/js/vv.js'); V.go(v); }, v);
    await sinFallos(page, 'V&V · ' + v);
  }
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: tarjetas e indicadores con foco; Intro sobre una tarjeta de producto la abre', { timeout: 90000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  await sinFallos(page, 'Planificación · inicio');
  const tarjeta = page.locator('[data-vx-tecla]', { hasText: 'PROD-' }).first();
  const antes = await page.evaluate(() => document.body.innerText.length);
  await tarjeta.focus(); assert.equal(await tarjeta.evaluate(el => el === document.activeElement), true, 'la tarjeta recibe el foco');
  await page.keyboard.press('Enter'); await page.waitForTimeout(800);
  assert.notEqual(await page.evaluate(() => document.body.innerText.length), antes, 'Intro abre el producto');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Calificación: segmentos y avisos con foco y campos con nombre', { timeout: 90000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C', 6000);
  await sinFallos(page, 'Calificación · inicio');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
