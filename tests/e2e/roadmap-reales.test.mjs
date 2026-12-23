// Roadmap con datos reales: lo enlazado por traza con la PBS (fin y avance), V&V (resultado de la actividad) y Calificación
// (requisitos cerrados del elemento) cambia la evaluación de los hitos; se relee en vivo y una traza retirada deja de contar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const causas = (page, id) => page.locator(`article.hito[data-id="${id}"] .causas`).innerText();
const escribirCal = (page, cerrados) => page.evaluate(async cerrados => {
  const C = await import('/modulos/calificacion/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
  await io.escribir(C.rutaResumen(PR.CARPETA_DEMO), JSON.stringify({ formato: C.FORMATO_RESUMEN, estadoFinal: 'Cerrado', programas: [],
    elementos: [{ ref: 'cal:PR/el/INS', nombre: 'INS', padreRef: null }],
    items: [{ ref: 'cal:PR/1', elementoRef: 'cal:PR/el/INS', aplicabilidad: 'aplica', estado: 'Cerrado' }, { ref: 'cal:PR/2', elementoRef: 'cal:PR/el/INS', aplicabilidad: 'aplica', estado: cerrados ? 'Cerrado' : 'En curso' }] }));
}, cerrados);

test('Roadmap: datos reales de PBS, V&V y Calificación en las iteraciones', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 4000);
  const uidVV = await page.evaluate(async () => {
    const PL = await import('/modulos/planificacion/js/publico.js'), VV = await import('/modulos/vv/js/publico.js'), EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js');
    const io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO, ident = await PR.identidad(io), quien = { por: 'Ana', cuenta: ident.cuenta, perfil: 'roadmap' };
    await io.escribir(PL.rutaResumen(P), JSON.stringify({ formato: PL.FORMATO_RESUMEN, nodos: [{ id: 'P-EOIR', nombre: 'Buscador EO/IR', tipo: 'Componente', estado: 'En curso', avance: 40, inicio: '2026-01-01', fin: '2029-06-01' }] }));
    await VV.escribirResumen(io, P, { ensayos: [{ id: 'ACT-INS', nombre: 'Calificación INS', st: 'FALLO' }], ejecuciones: [{ id: 'X1', ensayo: 'ACT-INS', fecha: '2027-03-01', lvl: 'FALLO' }] });
    await EN.crearTraza(io, P, { de: 'road:N-EOIR', a: 'plan:P-EOIR', ...quien });
    const t = await EN.crearTraza(io, P, { de: 'vv:ACT-INS', a: 'road:E-INS-Q', ...quien });
    await EN.crearTraza(io, P, { de: 'road:Q-INS', a: 'cal:PR/el/INS', ...quien });
    return t.uid;
  });
  await escribirCal(page, false);
  await page.ir('modulos/roadmap/index.html#iteraciones', 6000);
  let c = await causas(page, 'Q-INS');
  assert.match(c, /falló/); assert.match(c, /1 de 2/);
  assert.notEqual((await page.locator('article.hito[data-id="Q-INS"] .origen').innerText()).trim(), 'Previstos');
  assert.match(await causas(page, 'INC-SQ-1'), /la PBS prevé/);
  assert.match(await page.locator('.fuentes').innerText(), /PBS.*V&V.*Calificación/);

  // Calificación cierra el segundo requisito: se relee en el sondeo, pero no se repinta mientras se escribe un motivo
  const mot = page.locator('[id^="itd-mot-"]').first();
  await mot.fill('Escribiendo el motivo'); await mot.focus();
  await escribirCal(page, true);
  await page.waitForTimeout(10000);
  assert.equal(await page.locator('[id^="itd-mot-"]').first().inputValue(), 'Escribiendo el motivo');
  await page.locator('h2').first().click(); await page.waitForTimeout(2500);
  c = await causas(page, 'Q-INS');
  assert.doesNotMatch(c, /1 de 2/); assert.match(c, /Calificación cerrada \(2 de 2\)/);
  assert.equal(await page.locator('article.hito[data-id="Q-INS"] .estado').textContent(), 'Cumplido');
  assert.match(await page.locator('#log').innerText(), /Datos reales actualizados/);

  // Traza de V&V retirada: deja de contar
  await page.evaluate(async uid => { const EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), ident = await PR.identidad(io);
    await EN.retirarEnlace(io, PR.CARPETA_DEMO, uid, { por: 'Ana', cuenta: ident.cuenta, perfil: 'roadmap' }); }, uidVV);
  await page.ir('modulos/roadmap/index.html#iteraciones', 6000);
  assert.doesNotMatch(await causas(page, 'Q-INS'), /falló/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
