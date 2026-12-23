// Trazas entre módulos en la interfaz: las de ejemplo se ven en los dos extremos, los enlaces directos abren el otro
// módulo en el objeto, se añaden y retiran con el panel común, y Calificación sugiere la evidencia de V&V.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const texto = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ');

test('trazas en los cuatro módulos: ver, abrir el otro extremo, añadir y retirar; sugerencia de evidencia', { timeout: 360000 }, async () => {
  const page = await pagina(E);
  for (const t of ['V', 'P', 'C']) await page.modulo(t);           // V&V publica su resumen; PBS y Calificación siembran sus trazas
  // Requisitos ve las de Planificación y Calificación
  await page.ir('modulos/requisitos/index.html?ir=req:EPS-L1-001', 6000);
  assert.ok((await texto(page, '#vx-trazas')).includes('TAC-AIR'));
  await page.ir('modulos/requisitos/index.html?ir=req:UAV-L0-001', 6000);
  assert.ok((await texto(page, '#vx-trazas')).includes('STANAG 4671'));
  // Enlace directo a Calificación: abre el requisito normativo con su panel
  await page.locator('#vx-trazas a.vx-trz-ref').first().click(); await page.waitForTimeout(6000);
  assert.match(page.url(), /modulos\/calificacion\/index\.html\?ir=cal/);
  assert.ok((await texto(page, '[data-trz]')).includes('UAV-L0-001'));
  // Planificación: nodo con requisito, actividad de V&V y elemento de Calificación; añadir y retirar
  await page.ir('modulos/planificacion/index.html?ir=plan:TAC-GCS', 7000);
  const t = await texto(page, '#vx-trazas');
  assert.ok(t.includes('COM-L0-001') && t.includes('SYS-04') && t.includes('Estación de control (GCS)'), t);
  await page.click('#vx-trazas [data-trz-anadir]'); await page.waitForTimeout(400); await page.keyboard.type('GNC-L0-001'); await page.waitForTimeout(400); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
  assert.ok((await texto(page, '#vx-trazas')).includes('GNC-L0-001'));
  await page.locator('#vx-trazas li', { hasText: 'GNC-L0-001' }).locator('[data-trz-quitar]').click();
  await page.fill('.vx-trz-motivo', 'Prueba'); await page.click('[data-trz-ok]'); await page.waitForTimeout(1500);
  assert.ok(!(await texto(page, '#vx-trazas')).includes('GNC-L0-001'));
  // V&V: la actividad I-01 muestra su nodo de la PBS
  await page.ir('modulos/vv/index.html?ir=vv:I-01', 9000);
  assert.ok((await texto(page, '#vx-trazas-vv')).includes('TAC-AIR'));
  // Calificación: un requisito normativo pendiente enlazado con una actividad que cumple (OK) sugiere «Evidencia emitida»
  // y el Responsable lo confirma. Se elige en este momento una actividad en OK (si se publica una revisión nueva de un
  // requisito, V&V marca sus ejecuciones como «Re-verificar» y entonces, con razón, no hay sugerencia).
  const { ref, act } = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), ENL = await import('/motor/enlaces.js'), C = await import('/modulos/calificacion/js/publico.js');
    const io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO, vv = JSON.parse((await io.leer(P + '/vv/resumen.json')).texto);
    const act = vv.ensayos.find(t => t.st === 'OK').id, item = (await C.leerResumen(io, P)).items.find(i => ['Propuesto', 'Acordado'].includes(i.estado));
    await ENL.crearTraza(io, P, { de: item.ref, a: 'vv:' + act, por: 'Ana Ruiz', cuenta: 'DEMO\\ana', perfil: 'calificacion' });
    return { ref: item.ref, act }; });
  await page.ir('modulos/calificacion/index.html?ir=' + encodeURIComponent(ref), 6000);
  const caja = `[data-trz="${ref}"]`;
  const hay = await page.waitForSelector(caja + ' .vx-trz-sug button', { timeout: 15000 }).catch(() => null);
  assert.ok(hay, 'sin sugerencia de evidencia: ' + await page.evaluate(r => document.querySelector(`[data-trz="${r}"]`)?.innerText + ' | ' + JSON.stringify(Store.roles), ref));
  await page.click(caja + ' .vx-trz-sug button'); await page.waitForTimeout(1500);
  const [estado, evidencia] = await page.evaluate(r => { const [p, i] = r.slice(4).split('/'); const x = S.programas.find(q => q.id === p).base.find(q => q.id === i); return [x.estado, x.evidencia]; }, ref);
  assert.equal(estado, 'Evidencia emitida'); assert.ok(evidencia.startsWith('V&V ' + act), evidencia);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('paquete .vertice con los cuatro módulos y sus trazas: se comprueba entero', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  for (const t of ['V', 'P', 'C']) await page.modulo(t);
  const r = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO;
    const paq = await PR.exportarPaquete(io, P, PR.DEMO_USUARIOS[0]), c = await PR.comprobarPaquete(paq), rs = paq.ficheros.map(f => f.ruta);
    return { ok: c.ok, problemas: c.problemas, partes: ['requisitos/', 'vv/', 'pbs/', 'calificacion/', 'enlaces/'].map(p => rs.some(x => x.startsWith(p))) }; });
  assert.ok(r.ok, r.problemas.join('; ')); assert.deepEqual(r.partes, [true, true, true, true, true]);
  await page.cerrar();
});

/* Deja el resumen de V&V publicado hace 5 días. */
const envejecerVV = page => page.evaluate(async () => {
  const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), f = PR.CARPETA_DEMO + '/vv/resumen.json';
  const r = JSON.parse((await io.leer(f)).texto); r.generado = new Date(Date.now() - 5 * 864e5).toISOString(); await io.escribir(f, JSON.stringify(r));
});

test('panel de trazas: de cuándo son los datos de cada módulo enlazado, en ámbar con más de 3 días', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  for (const t of ['V', 'P']) await page.modulo(t);
  await envejecerVV(page);
  await page.ir('modulos/planificacion/index.html?ir=plan:TAC-GCS', 7000);
  const f = page.locator('#vx-trazas .vx-trz-fechas');
  assert.match(await f.innerText(), /Requisitos: datos del \d\d\/\d\d \d\d:\d\d/);
  const vv = f.locator('[data-mod="vv"]');
  assert.match(await vv.innerText(), /^V&V: datos del /);
  assert.equal(await vv.getAttribute('data-antiguo'), '');
  assert.equal(await f.locator('[data-mod="requisitos"]').getAttribute('data-antiguo'), null);
  assert.match(await vv.getAttribute('title'), /hace 5 días/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
