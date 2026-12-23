// Roadmap · Datos › «Añadir desde…»: el mismo panel en las cuatro tablas (nodos ← PBS, ensayos ← V&V,
// capacidades ← Requisitos, hitos ← Planificación y Calificación). Buscar filtra, el botón cuenta lo marcado,
// «Añadir» crea la fila con lo copiado, lo ya traído se marca al volver a abrirlo y Esc cierra.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

/* Orígenes conocidos en el almacenamiento de la prueba; Requisitos es el de la demostración. */
const preparar = page => page.evaluate(async () => {
  const PL = await import('/modulos/planificacion/js/publico.js'), VV = await import('/modulos/vv/js/publico.js'), CAL = await import('/modulos/calificacion/js/publico.js');
  const RQ = await import('/modulos/requisitos/js/publico.js'), PR = await import('/motor/proyecto.js');
  const io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO;
  await io.escribir(PL.rutaResumen(P), JSON.stringify({ formato: PL.FORMATO_RESUMEN, nodos: [
    { id: 'PBS-ALA', nombre: 'Ala de carbono', tipo: 'Componente', estado: 'En curso', avance: 10, inicio: '2026-01-01', fin: '2027-06-30' },
    { id: 'PBS-TREN', nombre: 'Tren de aterrizaje', tipo: 'Componente', estado: 'En curso', avance: 10, inicio: '2026-01-01', fin: '2027-09-30' }],
    hitos: [{ id: 'H-CDR', nodo: 'PBS-ALA', nombre: 'Revisión crítica del ala', fecha: '2027-02-15' }] }));
  await VV.escribirResumen(io, P, { ensayos: [{ id: 'ACT-VIB', nombre: 'Ensayo de vibración', tipo: 'ensayo', st: 'PEND' },
    { id: 'ACT-EMC', nombre: 'Compatibilidad electromagnética', tipo: 'ensayo', st: 'PEND' }], ejecuciones: [] });
  await io.escribir(CAL.rutaResumen(P), JSON.stringify({ formato: CAL.FORMATO_RESUMEN, programas: [], items: [],
    elementos: [{ ref: 'cal:PRG/el/N1', programa: 'Programa X', nombre: 'Aeronave completa', tipo: 'sistema' }] }));
  const req = Object.values((await RQ.leerOficial(io, P))?.requisitos || {}).filter(r => r?.id && !['Eliminado', 'Rechazado'].includes(r.estado))
    .sort((a, b) => String(a.id).localeCompare(String(b.id), 'es', { numeric: true }));
  return { capacidades: req.map(r => ({ ref: 'req:' + r.id, id: r.id, titulo: r.titulo || r.id })) };
});

const visibles = page => page.locator('.rm-desde-lista label:visible').count();
const boton = page => page.locator('.rm-desde [data-desde-add]');
const filas = page => page.locator('table.edit tbody tr').count();
const abrir = async page => { await page.click('[data-act="desde"]'); await page.waitForSelector('.rm-desde [data-desde-add]', { timeout: 10000 }); };

test('Roadmap: «Añadir desde…» en las cuatro tablas — buscar, contar, añadir, marcar lo traído y cerrar', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 4000);
  const { capacidades } = await preparar(page);
  assert.ok(capacidades.length >= 2, 'la demostración tiene requisitos');
  const casos = [
    { t: 'nodos', total: 2, buscar: 'carbono', ref: 'plan:PBS-ALA', id: 'PBS-ALA', campo: ['nombre', 'Ala de carbono'] },
    { t: 'ensayos', total: 2, buscar: 'vibra', ref: 'vv:ACT-VIB', id: 'ACT-VIB', campo: ['nombre', 'Ensayo de vibración'] },
    { t: 'capacidades', total: capacidades.length, buscar: capacidades[0].id.toLowerCase(), ref: capacidades[0].ref, id: capacidades[0].id.toUpperCase(), campo: ['corto', capacidades[0].id] },
    { t: 'incrementos', total: 2, buscar: 'crítica', ref: 'plan:hito/H-CDR', id: 'H-CDR', campo: ['fecha', '2027-02-15'], hitos: true },
  ];
  await page.ir('modulos/roadmap/index.html#datos', 6000);
  for (const c of casos) {
    await page.click(`[data-act="dtab"][data-t="${c.t}"]`); await page.waitForTimeout(400);
    const n0 = await filas(page);
    await abrir(page);
    assert.equal(await page.locator('.rm-desde-lista label').count(), c.total, `${c.t}: todo lo del origen`);
    assert.equal(await boton(page).isDisabled(), true, `${c.t}: nada marcado → no se puede añadir`);
    // Buscar filtra por título, detalle o referencia; sin coincidencias no queda ninguno; vaciarlo los devuelve
    await page.fill('.rm-desde [data-desde-buscar]', c.buscar);
    assert.ok(await visibles(page) >= 1 && await page.locator(`.rm-desde-lista label:visible input[data-ref="${c.ref}"]`).count() === 1, `${c.t}: «${c.buscar}» deja el buscado`);
    if (c.total > 1 && c.t !== 'capacidades') assert.equal(await visibles(page), 1, `${c.t}: y solo ese`);
    await page.fill('.rm-desde [data-desde-buscar]', 'zzz-no-existe'); assert.equal(await visibles(page), 0, `${c.t}: sin coincidencias`);
    await page.fill('.rm-desde [data-desde-buscar]', ''); assert.equal(await visibles(page), c.total, `${c.t}: vaciar devuelve todos`);
    // Marcar y desmarcar cuenta en el botón
    const casilla = page.locator(`.rm-desde input[data-ref="${c.ref}"]`);
    await casilla.check(); assert.equal(await boton(page).innerText(), 'Añadir 1 al borrador');
    await casilla.uncheck(); assert.equal(await boton(page).innerText(), 'Añadir 0 al borrador'); assert.equal(await boton(page).isDisabled(), true);
    if (c.hitos) assert.equal(await page.inputValue(`.rm-desde select[data-tipo-ref="${c.ref}"]`), 'revision', 'el hito de un nodo raíz llega como revisión del proyecto');
    await casilla.check(); await boton(page).click(); await page.waitForTimeout(500);
    assert.equal(await page.locator('.rm-desde').count(), 0, `${c.t}: el panel se cierra al añadir`);
    assert.equal(await filas(page), n0 + 1, `${c.t}: una fila más en el borrador`);
    assert.equal(await page.inputValue(`#c-${c.t}-${n0}-id`), c.id, `${c.t}: id libre a partir del origen`);
    assert.equal(await page.inputValue(`#c-${c.t}-${n0}-${c.campo[0]}`), c.campo[1], `${c.t}: copia ${c.campo[0]}`);
    // Al volver a abrirlo, lo traído aparece «ya en el borrador»: sin casilla, salvo los hitos (pueden ir a varias familias)
    await abrir(page);
    const fila = page.locator('.rm-desde-lista label', { hasText: 'ya en el borrador' });
    assert.equal(await fila.count(), 1, `${c.t}: marcado como ya en el borrador`);
    assert.equal(await fila.locator('input[type=checkbox]').count(), c.hitos ? 1 : 0, `${c.t}: casilla según la tabla`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    assert.equal(await page.locator('.rm-desde').count(), 0, `${c.t}: Esc cierra`);
  }
  // Hitos: también los elementos de Calificación, con su tipo de hito
  await page.click('[data-act="dtab"][data-t="incrementos"]'); await abrir(page);
  assert.equal(await page.inputValue('.rm-desde select[data-tipo-ref="cal:PRG/el/N1"]'), 'calificacion-sistema');
  await page.click('.rm-desde [data-desde-cerrar]'); assert.equal(await page.locator('.rm-desde').count(), 0, '«Cerrar» cierra');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Roadmap: «Añadir desde…» sin nada publicado en el origen avisa y no rompe', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 4000);
  await page.evaluate(async () => { const M = await import('/motor/modulos.js'), PR = await import('/motor/proyecto.js');
    const io = await PR.abrirIo(PR.identidadDemo()); await io.escribir(M.carpetaDatos(PR.CARPETA_DEMO, 'vv') + '/resumen.json', 'no es un resumen'); });
  await page.ir('modulos/roadmap/index.html#datos', 6000);
  await page.click('[data-act="dtab"][data-t="ensayos"]'); await page.waitForTimeout(400);
  await abrir(page);
  const txt = await page.locator('.rm-desde').innerText();
  assert.match(txt, /V&V: sin resumen publicado/);
  assert.equal(await page.locator('.rm-desde-lista label').count(), 0);
  assert.equal(await boton(page).isDisabled(), true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
