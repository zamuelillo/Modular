// Costes: EDT desde Planificación, presupuesto, tarifas desde CSV, acceso solo con rol y cifrado opcional.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
/* Planificación publica su resumen (con actividades) al abrirse; luego, Costes. */
async function abrirCostes(page, usuario = '') {
  await page.modulo('P', 4000);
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
  await page.modulo('P', 4000); await page.waitForTimeout(2500);
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  const kpi = id => page.locator(`[data-kpi="${id}"] b`).innerText();
  assert.match(await kpi('bac'), /€/); assert.match(await kpi('pv'), /€/); assert.match(await kpi('ev'), /€/);
  assert.match(await kpi('ac'), /€/, 'la demo trae costes incurridos'); assert.match(await kpi('cpi'), /^\d,\d\d$/); assert.match(await kpi('eac'), /€/);
  assert.equal(await page.locator('#curva svg path.c-ac').count(), 1, 'curva S con el CR acumulado');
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

test('Costes: costes incurridos a mano y desde CSV suben el CR del cuadro', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 4000); await page.waitForTimeout(2500);
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  const cr = async () => euros(await page.locator('[data-kpi="ac"] b').innerText());
  const ac0 = await cr();
  await page.click('[data-vista="reales"]'); await page.waitForSelector('#reales');
  const filas0 = await page.locator('#reales tbody tr[data-real]').count();
  assert.ok(filas0 > 10, 'apuntes de la demo');
  // A mano: un importe de 1.000 € en una actividad de la EDT, con fecha anterior al corte
  await page.fill('#r-fecha', '2026-11-02'); await page.selectOption('#r-actividad', 'AERO-FUS-T3');
  await page.selectOption('#r-tipo', 'importe'); await page.locator('#r-tipo').dispatchEvent('change');
  assert.equal(await page.locator('#r-importe').isVisible(), true); assert.equal(await page.locator('#r-horas').isVisible(), false);
  await page.fill('#r-importe', '1000'); await page.fill('#r-concepto', 'Galgas extensométricas');
  await page.click('#nuevo-real button[type="submit"]');
  await page.waitForFunction(n => document.querySelectorAll('#reales tbody tr[data-real]').length === n + 1, filas0);
  // CSV: 8 h de ING-JR (42 €/h) con referencia; volver a cargarlo no duplica
  const csv = 'Fecha;Actividad;Tipo;Categoría;Concepto;Tarifa;Horas;Importe;Referencia\n03/11/2026;AERO-FUS-T3;horas;mano de obra;Parte;ING-JR;8;;PH-PRUEBA';
  await page.fill('#reales-texto', csv); await page.click('#reales-revisar'); await page.waitForSelector('#revision-reales');
  assert.match(await page.locator('#revision-reales').innerText(), /1 costes nuevos/);
  await page.click('#reales-aplicar'); await page.waitForFunction(n => document.querySelectorAll('#reales tbody tr[data-real]').length === n + 2, filas0);
  await page.fill('#reales-texto', csv); await page.click('#reales-revisar'); await page.waitForSelector('#revision-reales');
  assert.match(await page.locator('#revision-reales').innerText(), /0 costes nuevos y 1 que sustituyen/);
  await page.click('#reales-descartar');
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  assert.equal(Math.round((await cr() - ac0) * 100) / 100, 1336, '1.000 € + 8 h × 42 €');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: línea base de coste fijada sobre una de Planificación, con avisos de coherencia', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  page.on('dialog', d => d.accept());
  await page.modulo('P', 3000);
  await page.evaluate(() => guardarLineaBase('Aprobada CDR')); await page.waitForTimeout(5000);   // Planificación la publica en su resumen
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  assert.match(await page.locator('#contra').innerText(), /sin línea base/);
  await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#lineas-base');
  await page.selectOption('#lb-plan', { label: await page.locator('#lb-plan option', { hasText: 'Aprobada CDR' }).first().innerText() });
  await page.click('#fijar-lb'); await page.waitForSelector('#tabla-lb tr.activa');
  assert.match(await page.locator('#coherencia').innerText(), /Coherente/);
  // Presupuesto en una actividad que no estaba en la línea base: alcance sin línea base
  await page.locator('tr.act[data-act="PROD-CRUISE-T1"] [data-abrir]').click();
  await page.locator('[data-nueva="importe"]').click();
  await page.locator('#lineas tr[data-linea]').last().locator('[data-c="importe"]').fill('5000');
  await page.locator('#lineas tr[data-linea]').last().locator('[data-c="importe"]').dispatchEvent('change');
  await page.locator('[data-guardar-lineas]').click(); await page.waitForSelector('#ventana', { state: 'detached' });
  await page.waitForFunction(() => /Alcance sin línea base/.test(document.querySelector('#coherencia')?.textContent || ''));
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  assert.match(await page.locator('#contra').innerText(), /Aprobada CDR/);
  assert.match(await page.locator('[data-kpi="bac"]').innerText(), /\(BAC, línea base\)[\s\S]*presupuesto actual/);
  assert.match(await page.locator('#avisos-cuadro').innerText(), /Alcance sin línea base/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: el Responsable fija la línea base; borrarla es del Administrador', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  page.on('dialog', d => d.accept());
  await page.modulo('P', 3000);
  await page.evaluate(() => guardarLineaBase('Revisión PDR')); await page.waitForTimeout(5000);
  await page.ir('modulos/costes/index.html?usuario=' + encodeURIComponent('DEMO\\eva')); await page.waitForSelector('#cuadro', { timeout: 20000 });
  await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#lineas-base');
  await page.selectOption('#lb-plan', { label: await page.locator('#lb-plan option', { hasText: 'Revisión PDR' }).first().innerText() });
  await page.click('#fijar-lb'); await page.waitForSelector('#tabla-lb tr.activa');
  assert.match(await page.locator('#tabla-lb tr.activa').innerText(), /Revisión PDR/);
  assert.equal(await page.locator('#tabla-lb [data-borrar-lb]').count(), 0, 'el Responsable no borra líneas base');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: perfil de reparto de una línea y tabla por meses', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  page.on('dialog', d => d.accept());
  await page.modulo('P', 4000); await page.waitForTimeout(2500);
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#edt');
  if (await page.locator('[data-usar-lb=""]').count()) { await page.click('[data-usar-lb=""]'); await page.waitForSelector('#tabla-lb tr.activa', { state: 'detached' }); }
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#meses');
  await page.fill('#corte', '2026-09-30'); await page.locator('#corte').dispatchEvent('change'); await page.waitForTimeout(300);
  const vpSep = async () => euros(await page.locator('#meses tr[data-mes="2026-09"] td').nth(1).innerText());
  assert.ok(await page.locator('#meses tr[data-mes]').count() >= 3, 'varios meses');
  const antes = await vpSep();
  await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#edt');
  await page.locator('tr.act[data-act="AERO-FUS-T3"] [data-abrir]').click();
  await page.locator('[data-nueva="importe"]').click();
  const ult = () => page.locator('#lineas tr[data-linea]').last();
  await ult().locator('[data-c="importe"]').fill('3000'); await ult().locator('[data-c="importe"]').dispatchEvent('change'); await page.waitForTimeout(150);   // la ventana se repinta tras cada cambio
  await ult().locator('[data-c="perfil"]').selectOption('fecha'); await ult().locator('[data-c="perfil"]').dispatchEvent('change'); await page.waitForTimeout(150);   // la ventana se repinta tras cada cambio
  await ult().locator('[data-c="fechaReparto"]').waitFor({ state: 'visible' });
  await ult().locator('[data-c="fechaReparto"]').fill('2026-09-15'); await ult().locator('[data-c="fechaReparto"]').dispatchEvent('change'); await page.waitForTimeout(150);   // la ventana se repinta tras cada cambio
  await page.locator('[data-guardar-lineas]').click(); await page.waitForSelector('#ventana', { state: 'detached' });
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#meses');
  assert.equal(Math.round((await vpSep() - antes) * 100) / 100, 3000, 'los 3.000 € caen en septiembre');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

/* Fase 3: subcontrato en Planificación (PO y estado) → comprometer en Costes, facturar con su PO y finalizar. */
async function subcontratoEnPlan(page, estado) {
  await page.modulo('P', 3000);
  await page.evaluate(est => { const n = globalNodes['AERO-FUS']; n.owner = SUBC; const d = subD(n.id);
    if (!d.award) { d.offers = [{ prov: 'Acme', st: 'Recibida' }]; subAward(n.id, 0); }
    subPo(n.id, 'PO-PRUEBA'); subSet(n.id, 'st', est); }, estado);
  await page.waitForTimeout(5000);   // Planificación publica su resumen
}
const kpiVal = async (page, k) => euros(await page.locator(`[data-kpi="${k}"] b`).innerText());
test('Costes: comprometer un subcontrato, facturar con su PO y finalizar', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  page.on('dialog', d => d.accept());
  await subcontratoEnPlan(page, 'Entregado');
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  await page.click('[data-vista="subcontratos"]'); await page.waitForSelector('#subcontratos');
  const fila = page.locator('tr[data-sub="AERO-FUS"]');
  assert.match(await fila.innerText(), /PO-PRUEBA/);
  await page.click('[data-comprometer="AERO-FUS"]'); await page.waitForSelector('#f-comprometer');
  await page.fill('#c-importe', '10000'); await page.fill('#c-fecha', '2026-07-01');
  await page.click('#f-comprometer [type="submit"]'); await page.waitForTimeout(500);
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  const cr0 = await kpiVal(page, 'ac');
  assert.equal(await kpiVal(page, 'comp-pendiente'), 10000);
  // Factura de 4.000 con su PO
  await page.click('[data-vista="reales"]'); await page.waitForSelector('#nuevo-real');
  await page.fill('#r-fecha', '2026-08-03'); await page.selectOption('#r-actividad', 'AERO-FUS-T3');
  await page.selectOption('#r-tipo', 'importe'); await page.locator('#r-tipo').dispatchEvent('change');
  await page.selectOption('#r-categoria', 'subcontratación'); await page.fill('#r-importe', '4000'); await page.fill('#r-concepto', 'Factura 1');
  await page.selectOption('#r-po', 'PO-PRUEBA');
  await page.click('#nuevo-real [type="submit"]'); await page.waitForTimeout(500);
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  assert.equal(await kpiVal(page, 'comp-pendiente'), 6000);
  assert.equal(await kpiVal(page, 'atado'), Math.round((cr0 + 4000 + 6000) * 100) / 100, 'coste atado = CR + pendiente');
  // Sin Facturado en Planificación no se finaliza, ni forzando el botón
  await page.click('[data-vista="subcontratos"]'); await page.waitForSelector('#subcontratos');
  assert.equal(await page.locator('[data-finalizar="AERO-FUS"]').isDisabled(), true);
  await page.evaluate(() => { const b = document.querySelector('[data-finalizar="AERO-FUS"]'); b.disabled = false; b.click(); });
  await page.waitForTimeout(500);
  assert.match(await page.locator('#toast').innerText(), /Facturado/);
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  assert.equal(await kpiVal(page, 'comp-pendiente'), 6000, 'sigue pendiente');
  // Planificación lo marca como Facturado: ya se puede finalizar y el pendiente pasa a 0
  await subcontratoEnPlan(page, 'Facturado');
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  await page.click('[data-vista="subcontratos"]'); await page.waitForSelector('#subcontratos');
  await page.click('[data-finalizar="AERO-FUS"]'); await page.waitForTimeout(500);
  assert.ok(await page.locator('[data-reabrir="AERO-FUS"]').count(), 'el Administrador puede reabrir');
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  assert.equal(await kpiVal(page, 'comp-pendiente'), 0);
  assert.deepEqual(erroresReales(page), []);
  // El Responsable no reabre
  await page.ir('modulos/costes/index.html?usuario=' + encodeURIComponent('DEMO\\eva')); await page.waitForSelector('#cuadro', { timeout: 20000 });
  await page.click('[data-vista="subcontratos"]'); await page.waitForSelector('#subcontratos');
  assert.equal(await page.locator('[data-reabrir="AERO-FUS"]').count(), 0);
  await page.cerrar();
});

test('Costes: informe para Dirección y CSV por tabla', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  await page.fill('#corte', '2026-10-31'); await page.locator('#corte').dispatchEvent('change'); await page.waitForTimeout(300);
  // CSV: se descarga con su nombre y su cabecera
  await page.locator('#exportar-csv summary').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-csv="meses"]')]);
  assert.match(dl.suggestedFilename(), /^costes-meses-.+-2026-10-31\.csv$/);
  const fs = await import('node:fs'); const txt = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(txt.startsWith('﻿Mes;PV del mes;PV acumulado;AC del mes;AC acumulado\r\n'));
  // Informe
  await page.click('#informe'); await page.waitForSelector('#doc-informe');
  const ids = await page.locator('#doc-informe > section').evaluateAll(es => es.map(e => e.id));
  assert.deepEqual(ids, ['inf-cabecera', 'inf-kpis', 'inf-curva', 'inf-productos', 'inf-meses', 'inf-subcontratos', 'inf-cierres']);
  assert.match(await page.locator('#inf-cabecera').innerText(), /2026-10-31/);
  assert.ok(await page.locator('#inf-cierres tr[data-mes]').count() <= 6);
  assert.equal(await page.locator('#tabs').count(), 0, 'sin las pestañas de la app');
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  assert.equal(await page.locator('#imprimir').isVisible(), false, 'los botones no se imprimen');
  assert.equal(await page.locator('#cab').isVisible(), false, 'la cabecera de la app no se imprime');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(255, 255, 255)', 'en claro aunque la app esté en oscuro');
  await page.emulateMedia({ media: 'screen', colorScheme: 'light' });
  await page.click('#volver'); await page.waitForSelector('#cuadro');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: el informe para Dirección cabe en el móvil sin desbordar', { timeout: 120000 }, async () => {
  const page = await pagina(E, { ancho: 400, alto: 900 });
  await abrirCostes(page);
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  await page.click('#informe'); await page.waitForSelector('#doc-informe');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 400, 'sin desbordamiento horizontal a 400 px');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: finalizar no pisa una corrección hecha en otra pestaña; el Administrador quita un compromiso huérfano', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  page.on('dialog', d => d.accept());
  await subcontratoEnPlan(page, 'Facturado');
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  await page.click('[data-vista="subcontratos"]'); await page.waitForSelector('#subcontratos');
  await page.click('[data-comprometer="AERO-FUS"]'); await page.fill('#c-importe', '10000'); await page.fill('#c-fecha', '2026-07-01');
  await page.click('#f-comprometer [type="submit"]'); await page.waitForTimeout(800);
  // Otra pestaña corrige el importe; la primera, sin recargar, finaliza
  const otra = await page.context().newPage(); otra.on('dialog', d => d.accept());
  await otra.goto(page.url()); await otra.waitForSelector('#cuadro', { timeout: 20000 });
  await otra.click('[data-vista="subcontratos"]'); await otra.waitForSelector('#subcontratos');
  await otra.click('[data-comprometer="AERO-FUS"]'); await otra.fill('#c-importe', '20000');
  await otra.click('#f-comprometer [type="submit"]'); await otra.waitForTimeout(800); await otra.close();
  await page.click('[data-finalizar="AERO-FUS"]'); await page.waitForTimeout(800);
  const fila = page.locator('tr[data-sub="AERO-FUS"]');
  assert.match(await fila.innerText(), /Finalizado/);
  assert.match(await fila.innerText(), /20\.000,00/, 'la corrección de la otra pestaña se conserva');
  // El paquete vuelve a medios propios en Planificación: su compromiso queda huérfano y el Administrador lo quita
  await page.modulo('P', 3000);
  await page.evaluate(() => { delete subData()['AERO-FUS']; update('AERO-FUS', x => { x.owner = ''; }); });
  await page.waitForTimeout(5000);
  await page.ir('modulos/costes/index.html'); await page.waitForSelector('#cuadro', { timeout: 20000 });
  await page.click('[data-vista="subcontratos"]'); await page.waitForSelector('#subcontratos');
  await page.click('[data-quitar="AERO-FUS"]'); await page.waitForTimeout(800);
  assert.equal(await page.locator('tr[data-sub="AERO-FUS"]').count(), 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: EAC alternativos, TSPI(t) y curva S y plazo por nodo', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  await page.click('[data-vista="resumen"]'); await page.waitForSelector('#cuadro');
  await page.fill('#corte', '2026-10-31'); await page.locator('#corte').dispatchEvent('change'); await page.waitForTimeout(300);
  for (const k of ['eac-plan', 'eac-cpispit', 'tspit', 'factor-p', 'fin-critica']) assert.equal(await page.locator(`[data-kpi="${k}"]`).count(), 1, k);
  assert.match(await page.locator('[data-kpi="fin-critica"]').innerText(), /ruta crítica/i);
  // Con una fuente del sistema ancha (la que se usa si no cargan las de la app, como DejaVu Sans en Linux) también cabe
  await page.addStyleTag({ content: '#productos{font-family:"DejaVu Sans",Verdana,sans-serif !important}' }); await page.waitForTimeout(200);
  assert.ok(await page.locator('#productos').evaluate(t => t.parentElement.scrollWidth <= t.parentElement.clientWidth), 'la tabla por producto cabe sin desplazamiento a 1400 px');
  const finProyecto = await page.locator('[data-kpi="fin-plan"] b').innerText();
  const opciones = await page.locator('#ambito option').evaluateAll(os => os.map(o => o.value));
  assert.equal(opciones[0], '', 'la primera opción es todo el proyecto');
  assert.ok(opciones.length > 3, 'un nodo por opción');
  // Un producto sin presupuesto: su curva lo dice y el plazo no se calcula
  const vacio = await page.locator('#productos tr[data-producto]').evaluateAll(trs => trs.map(tr => tr.dataset.producto).at(-1));
  await page.selectOption('#ambito', vacio); await page.waitForTimeout(300);
  assert.equal(await page.locator('#ambito').inputValue(), vacio, 'el ámbito se conserva al repintar');
  assert.match(await page.locator('#curva').innerText(), /Sin presupuesto repartido/);
  // El producto con presupuesto tiene su propia curva y fin planificado
  const lleno = await page.locator('#productos tr[data-producto]').evaluateAll(trs => trs[0].dataset.producto);
  await page.selectOption('#ambito', lleno); await page.waitForTimeout(300);
  assert.equal(await page.locator('#curva svg').count(), 1);
  assert.equal(await page.locator('[data-kpi="fin-critica"]').count(), 0, 'la ruta crítica es del proyecto');
  assert.equal(await page.locator('[data-kpi="factor-p"]').count(), 1, 'el factor P también por nodo');
  assert.ok(await page.locator('[data-kpi="fin-plan"] b').innerText(), finProyecto);
  await page.selectOption('#ambito', ''); await page.waitForTimeout(300);
  assert.equal(await page.locator('[data-kpi="fin-plan"] b').innerText(), finProyecto);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
