// Configuración 2: las asignaciones SWaP del Árbitro se reflejan en Requisitos como requisitos gestionados («Aprobado por
// CCB/L1», no editables) y las variaciones aplicadas marcan en V&V las ejecuciones afectadas como pendientes de re-verificar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const leer = (page, ruta) => page.evaluate(async r => { const PR = await import('/motor/proyecto.js'); const io = await PR.abrirIo(PR.identidadDemo()); const l = await io.leer(PR.CARPETA_DEMO + '/' + r); return l ? JSON.parse(l.texto) : null; }, ruta);

test('Asignaciones del Árbitro → requisitos gestionados en Requisitos', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo(6, 8000);
  let r = null; for (let i = 0; i < 40 && !r?.asignaciones; i++) { await page.waitForTimeout(500); r = await leer(page, 'configuracion/resumen.json'); }
  assert.ok(r.asignaciones['L0.mtow'], 'asignación L0 de MTOW'); assert.equal(r.decisiones[0].id, 'D-001');
  await page.modulo(1, 6000);
  await page.waitForFunction(() => Object.values(window.__C?.d?.requisitos || {}).some(q => q.gestion?.clave === 'L0.mtow'), null, { timeout: 60000 });
  const g = await page.evaluate(() => { const q = Object.values(__C.d.requisitos).find(x => x.gestion?.clave === 'L0.mtow'); __C.irA('requisitos', q.uid); return { estado: q.estado, aut: q.gestion.autoridad, dec: q.gestion.decision?.id, obj: q.criterio?.obj }; });
  assert.deepEqual([g.estado, g.dec], ['Aprobado', 'D-001']); assert.ok(g.obj, 'valor asignado');
  await page.waitForTimeout(500);
  assert.match(await page.locator('body').innerText(), /Gestionado por Configuración/);
  assert.equal(await page.locator('#pedirArbitro').count(), 1, 'botón para pedir el cambio al Árbitro');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Variación aplicada en Configuración → V&V marca re-verificación por dependencia', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo(2, 8000);
  await page.waitForFunction(() => window.S && S.ensayos?.length, null, { timeout: 30000 });
  const st = await page.evaluate(async () => { const V = await import('/modulos/vv/js/vv.js');
    const t = V.S.ensayos.find(x => V.C.test[x.id]?.st === 'OK' && V.lastExec(x.id)?.medidoEn); if (!t) return null;
    const e = V.lastExec(t.id), antes = V.C.test[t.id].st;
    window.__VV_CFG = { cambios: [{ eco: 'ECO-0001', fecha: '9999-01-01T00:00:00Z', nivel: 'CCB', elementos: ['SIS-PROP'], categorias: ['MASA'] }], elementos: [], sistemas: [] };
    t.dependeDe = ['SIS-PROP']; t.sensibleA = ['ELECTRICO']; const insens = V.compute().test[t.id].st;
    t.sensibleA = ['MASA']; const sens = V.compute().test[t.id].st, motivo = V.suspectInfo(t, e).join(' | ');
    delete t.dependeDe; delete t.sensibleA; window.__VV_CFG = null;
    return { antes, insens, sens, motivo }; });
  assert.ok(st, 'hay una actividad conforme con ejecución en el ejemplo');
  assert.deepEqual([st.antes, st.insens, st.sens], ['OK', 'OK', 'SOSP']);
  assert.match(st.motivo, /Configuración: ECO-0001 cambia SIS-PROP/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
