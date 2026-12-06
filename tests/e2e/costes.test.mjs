// Costes: EDT desde Planificación, presupuesto, tarifas desde CSV, acceso solo con rol y cifrado opcional.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
/* Planificación publica su resumen (con actividades) al abrirse; luego, Costes. */
async function abrirCostes(page, usuario = '') {
  await page.modulo(3, 4000);
  await page.waitForFunction(() => true); await page.waitForTimeout(2500);
  await page.ir('modulos/costes/index.html' + (usuario ? '?usuario=' + usuario : ''));
  await page.waitForSelector('#tabs, #frase-card, #sin-edt', { timeout: 20000 });
  if (await page.locator('[data-vista="presupuesto"]').count() && !(await page.locator('#edt').count())) { await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#edt'); }
}
const bacDe = (page, sel) => page.locator(sel).first().locator('td.num').innerText();
const euros = t => Number(t.replace(/[^\d,-]/g, '').replace(',', '.'));

test('Costes: EDT con BAC, una línea nueva sube el BAC del nodo y el resumen para Dirección', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  assert.ok(await page.locator('#edt tr.act').count() > 20, 'actividades de Planificación en la EDT');
  const fila = 'tr.act[data-act="AERO-FUS-T3"]', nodo = 'tr.nodo[data-nodo="AERO-FUS"]';
  const antes = euros(await bacDe(page, nodo));
  assert.ok(antes > 0, 'la demo trae presupuesto');
  await page.locator(fila + ' [data-abrir]').click();
  await page.locator('[data-nueva="horas"]').click();
  await page.locator('#lineas tr[data-linea]').last().locator('[data-c="tarifa"]').selectOption('ING-JR');
  await page.locator('#lineas tr[data-linea]').last().locator('[data-c="horas"]').fill('10');
  await page.locator('#lineas tr[data-linea]').last().locator('[data-c="horas"]').dispatchEvent('change');
  await page.locator('[data-guardar-lineas]').click();
  await page.waitForSelector('#ventana', { state: 'detached' });
  assert.equal(euros(await bacDe(page, nodo)), antes + 420);
  const r = await page.evaluate(async () => { const { leerResumen } = await import('/modulos/costes/js/publico.js'); const PR = await import('/motor/proyecto.js');
    const io = await PR.abrirIo(PR.identidadDemo()); return leerResumen(io, await PR.carpetaProyecto(io)); });
  assert.equal(r.formato, 'vertice-costes-resumen'); assert.equal(r.estado, 'ok'); assert.ok(r.bac > 0);
  assert.ok(!JSON.stringify(r).includes('ING-JR'), 'sin tarifas en el resumen');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: sin rol en Costes no se abre (vuelve a la pantalla inicial)', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\marta'), 2000);
  await page.waitForFunction(() => document.querySelector('#perfiles [data-p="costes"]')?.hidden === true, null, { timeout: 15000 });
  assert.equal(await page.locator('#perfiles [data-p="requisitos"]').isVisible(), true, 'los demás, en solo lectura, sí');
  await page.ir('modulos/costes/index.html?usuario=' + encodeURIComponent('DEMO\\luis'));
  await page.waitForURL(/inicio\.html.*sinacceso=costes/, { timeout: 20000 });
  await page.cerrar();
});

test('Costes: cargar tarifas de un CSV con una fila mala', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  await page.click('[data-vista="tarifas"]');
  await page.fill('#csv-texto', ['Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta', 'ING-SR;Ingeniero senior;Ingeniero;hora;"66,5";01/01/2027;',
    'ING-JR;Ingeniero junior;Ingeniero;hora;42;;', 'TEC-TALLER;Técnico;Técnico;día;300;;', 'JP;Jefe de proyecto;JP;hora;75;;', 'MAL;Mala;X;semana;10;;'].join('\n'));
  await page.click('#csv-revisar');
  assert.match(await page.locator('#revision').innerText(), /Fila 6: MAL: unidad/);
  await page.click('#csv-aplicar');
  await page.waitForSelector('#revision', { state: 'detached' });
  const t = await page.locator('#tarifas').innerText();
  assert.match(t, /66,50/); assert.doesNotMatch(t, /MAL/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: activar el cifrado; con frase mala no se abre y con la buena sí', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  page.on('dialog', d => d.accept());
  await abrirCostes(page);
  const total = await page.locator('#bac-total').innerText();
  await page.click('[data-vista="ajustes"]');
  await page.fill('#frase1', 'frase de prueba larga'); await page.fill('#frase2', 'frase de prueba larga');
  await page.click('#activar-cifrado');
  await page.waitForSelector('#desactivar-cifrado');
  assert.equal(await page.locator('#estado-cifrado').innerText(), 'cifrado');
  await page.reload(); await page.waitForSelector('#frase-card');
  await page.fill('#frase', 'otra'); await page.click('#frase-form button');
  await page.waitForSelector('#frase-card .note.err');
  await page.fill('#frase', 'frase de prueba larga'); await page.click('#frase-form button');
  await page.waitForSelector('#cuadro');
  await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#bac-total');
  assert.equal(await page.locator('#bac-total').innerText(), total);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: el cuadro resumen abre primero, con indicadores, curva, productos y cierre mensual', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo(3, 4000); await page.waitForTimeout(2500);
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  const kpi = id => page.locator(`[data-kpi="${id}"] b`).innerText();
  assert.match(await kpi('bac'), /€/); assert.match(await kpi('pv'), /€/); assert.match(await kpi('ev'), /€/);
  assert.match(await page.locator('[data-kpi="ac"]').innerText(), /pendiente/i);
  assert.ok(await page.locator('#curva svg path').count() >= 1, 'curva S');
  assert.ok(await page.locator('#productos tbody tr').count() >= 1, 'tabla por producto');
  assert.ok(await page.locator('#categorias [data-cat]').count() >= 2, 'reparto por categoría');
  // La fecha de corte mueve el VP
  const pv1 = await kpi('pv');
  await page.fill('#corte', '2026-08-31'); await page.locator('#corte').dispatchEvent('change'); await page.waitForTimeout(300);
  assert.notEqual(await kpi('pv'), pv1);
  // Cierre del mes de la fecha de corte
  await page.click('#guardar-cierre'); await page.waitForSelector('#cierres tbody tr[data-mes="2026-08"]');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
