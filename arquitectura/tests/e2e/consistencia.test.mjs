/* Requisitos, Configuración y Arquitectura juntos en el mismo proyecto. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E;
before(async () => { E = await arrancar(); });
after(async () => { await E.cerrar(); });

test('los dos módulos abren en el mismo proyecto', async () => {
  const page = await pagina(E);
  try {
    await page.modulo(6, 1000); assert.match(await page.title(), /Configuración/);
    await page.modulo(9, 1000); assert.match(await page.title(), /Arquitectura/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

const cfg = async page => { await page.ir('modulos/configuracion/index.html'); await page.waitForFunction(() => typeof Store !== 'undefined' && Store.motor && Store.arbol && window.__VCFG && Topes.v, null, { timeout: 20000 }); };
/* Cambia un requisito en su documento oficial, como lo dejaría Requisitos al aprobarlo. */
const cambiarRequisito = (page, id, masa, estado) => page.evaluate(async ([id, masa, estado]) => {
  const PR = await import('../../motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io), f = P + '/requisitos/requisitos.json';
  const d = JSON.parse((await io.leer(f)).texto), r = Object.values(d.requisitos).find(x => x.id === id);
  d.revisiones[`${r.uid}@${r.rev}`] = { requisito: r.uid, rev: r.rev, estado: r.estado, datos: structuredClone(r) };
  r.rev++; r.estado = estado; r.swap.weight.asignado = String(masa); d.revision++;
  await io.escribir(f, JSON.stringify(d));
}, [id, masa, estado]);

test('Configuración asume la masa máxima del requisito aprobado y no la de un borrador', async () => {
  const page = await pagina(E), mtow = () => page.evaluate(() => Store.motor.state.aeronave.mtow_g);
  try {
    await page.ir('inicio.html?elegir', 1500); await cfg(page);
    assert.equal(await mtow(), 5000);
    await page.click('#pestanas [data-tab="arbol"]'); await page.click('vista-arbol [data-sec="aero"]');
    await page.selectOption('[data-vinculo="mtow_g"]', 'req:UAV-L0-001');
    await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g === 12000);
    await page.waitForSelector('[data-aero="mtow_g"][disabled]');
    await cambiarRequisito(page, 'UAV-L0-001', 11, 'En revisión'); await cfg(page); await page.waitForTimeout(800);
    assert.equal(await mtow(), 12000, 'un cambio sin aprobar no cuenta');
    await cambiarRequisito(page, 'UAV-L0-001', 10, 'Aprobado'); await cfg(page);
    await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g === 10000);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Requisitos con otra cuenta de la demo, en el mismo navegador y sobre el mismo requisito. */
const requisito = async (page, id, cuenta) => {
  await page.ir(`modulos/requisitos/index.html?usuario=${encodeURIComponent(cuenta)}`, 800);
  await page.fill('#fq', id); await page.click(`#arbol >> text=${id}`); await page.waitForSelector('#vx-trazas');
};
const encolar = (page, id, g) => page.evaluate(([id, g]) => { Store.encolar({ id, titulo: 'Batería mayor', cambios: [{ accion: 'MOD', objetivo: 'AVI-FCS-01', atributo: 'masa_g', op: '+', valor: g }] }); Store.ir('var'); return Store.uid; }, [id, g]);
const estadoEco = (page, id) => page.evaluate(id => Store.cola.find(i => i.delta.id === id)?.estado, id);
const guardado = page => page.evaluate(() => DB.guardar('sesion', Store.sesion())).then(() => page.waitForTimeout(400));

test('una variación que no cabe se solicita al requisito: aprobada se aplica y rechazada vuelve con su motivo', async () => {
  const page = await pagina(E);
  try {
    await page.ir('inicio.html?elegir', 1500); await cfg(page);
    await page.evaluate(() => window.__VCFG.vincular('mtow_g', 'req:UAV-L0-001'));
    const mtow = await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g > 5000 && Store.motor.state.aeronave.mtow_g).then(h => h.jsonValue());
    for (const id of ['ECO-SI', 'ECO-NO']) {
      const uid = await encolar(page, id, id === 'ECO-NO' ? 2 * mtow : mtow); await page.click(`[data-accion="aplicar"][data-uid="${uid}"]`);
      await page.fill(`[data-foco="mr-${uid}"]`, 'Más autonomía ' + id); await page.click(`[data-accion="solicitar"][data-uid="${uid}"]`);
      await page.waitForFunction(id => Store.cola.find(i => i.delta.id === id).estado === 'EN_ESPERA', id);
    }
    await guardado(page);
    // el Técnico rechaza una y prepara la otra
    await requisito(page, 'UAV-L0-001', 'DEMO\\luis');
    const nota = id => page.locator('[data-solicitud]', { hasText: id });
    await nota('ECO-NO').locator('[data-rechazar]').click(); await page.fill('.modal textarea', 'El cliente no lo admite'); await page.click('.modal button:has-text("Rechazar")');
    await nota('ECO-NO').waitFor({ state: 'detached' });
    await nota('ECO-SI').locator('[data-preparar]').click();
    const kg = await page.inputValue('[data-c="swap.weight.asignado"]'); assert.ok(+kg * 1000 > mtow, kg);
    assert.equal(await page.evaluate(() => document.querySelector('#guardar').disabled), false);
    // guardar y aprobar son el camino de siempre; aquí se deja el requisito aprobado con ese valor
    await cambiarRequisito(page, 'UAV-L0-001', kg, 'Aprobado');
    await cfg(page); await page.waitForFunction(() => Store.cola.find(i => i.delta.id === 'ECO-SI')?.estado === 'PENDIENTE');
    assert.equal(await estadoEco(page, 'ECO-NO'), 'RECHAZADA_REQ' ); assert.match(await page.evaluate(() => Store.cola.find(i => i.delta.id === 'ECO-NO').motivoReq), /cliente no lo admite/);
    const uid = await page.evaluate(() => { Store.ir('var'); return Store.cola.find(i => i.delta.id === 'ECO-SI').uid; }); await page.click(`[data-accion="aplicar"][data-uid="${uid}"]`);
    assert.equal(await estadoEco(page, 'ECO-SI'), 'APLICADO');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});
