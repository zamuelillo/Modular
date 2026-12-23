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
