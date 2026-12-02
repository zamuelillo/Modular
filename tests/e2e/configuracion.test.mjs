// Configuración (Árbitro SWaP) dentro de Vértice: almacén del motor en la carpeta del proyecto, equipo y persona activa
// desde el registro de usuarios, CCB (solo sus miembros disponen o revierten con L2 bloqueada), solo lectura sin rol y
// resumen público para el Cuadro de mando.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const leer = (page, ruta) => page.evaluate(async r => { const PR = await import('/motor/proyecto.js'); const io = await PR.abrirIo(PR.identidadDemo()); const l = await io.leer(PR.CARPETA_DEMO + '/' + r); return l ? JSON.parse(l.texto) : null; }, ruta);

test('Configuración: almacén del motor, equipo del registro, resumen público y CCB', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo(6, 8000);
  const est = await page.evaluate(() => ({ modo: DB.modo, equipo: Store.proyecto.equipo.map(p => p.nombre), activa: Store.proyecto.activa, nivel: Store.motor.esc.nivelActual }));
  assert.equal(est.modo, 'carpeta'); assert.equal(est.nivel, 'L2'); assert.equal(est.activa, 'c:demo\\ana');
  assert.ok(est.equipo.includes('Ana Ruiz') && est.equipo.includes('Luis Gómez'), est.equipo.join(', '));
  assert.ok(await leer(page, 'configuracion/kv/sesion.json'), 'la sesión del Árbitro se guarda en la carpeta del proyecto');
  assert.equal(await page.locator('[data-ir="proyectos"]').count(), 0, 'sin multiproyecto propio');
  // Resumen público
  await page.waitForTimeout(3500);
  const r = await leer(page, 'configuracion/resumen.json');
  assert.equal(r.formato, 'vertice-configuracion-resumen'); assert.equal(r.nivel, 'L2'); assert.ok(r.elementos.length > 5 && r.sistemas.length >= 3, JSON.stringify(r).slice(0, 200));
  // Ana es presidenta del CCB en la demo
  assert.equal(await page.evaluate(() => window.VERTICE_CFG.esCCB()), true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Configuración: sin rol, solo lectura (no se guarda nada); sin CCB no se dispone', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo(6, 8000);
  await page.ir('modulos/configuracion/index.html?usuario=' + encodeURIComponent('DEMO\\marta'), 6000);
  assert.equal(await page.locator('#ro').isVisible(), true, 'aviso de solo lectura');
  const r = await page.evaluate(async () => { let err = ''; try { await DB.almacen.put('prueba', { x: 1 }); } catch (e) { err = e.message; }
    const antes = Store.motor.esc; Store.motor.esc = { ...antes, bloqueado: true, nivelActual: 'L2', nivel: 'L0' }; const ok = Store.motor.disposicion(); Store.motor.esc = antes;
    return { err, ok, ccb: window.VERTICE_CFG.esCCB(), editar: window.VERTICE_CFG.puedeEditar() }; });
  assert.match(r.err, /solo lectura/); assert.equal(r.ok, false, 'sin CCB no se registra la disposición'); assert.deepEqual([r.ccb, r.editar], [false, false]);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
