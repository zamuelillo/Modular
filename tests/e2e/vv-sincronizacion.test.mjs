// V&V sobre el almacén común del motor colección (2.0.16): escribe por la cola del motor, pinta su chip con el
// indicador común y lee la carpeta con un único sondeo común (colección y vínculo con Requisitos).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const vv = (page, cuerpo, a) => page.evaluate(`(async () => { const V = await import('/modulos/vv/js/vv.js'); const { SYNC } = await import('/modulos/vv/js/40-sync.js'); const a = ${JSON.stringify(a ?? null)}; ${cuerpo} })()`);
async function esperar(page, expr, a, ms = 20000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { if (await vv(page, `return !!(${expr})`, a)) return; await page.waitForTimeout(250); }
  throw new Error('No se cumplió: ' + expr);
}
async function abrirVV(E) {
  const page = await pagina(E);
  await page.modulo('V', 8000);
  await page.waitForFunction(() => window.S && S.vinculo && S.ensayos?.length && S.requisitos?.length, null, { timeout: 30000 });
  await esperar(page, `V.lastExec('SYS-05') && V.C && V.C.test && V.C.test['SYS-05']`, null, 30000);
  return page;
}
/* Documentos de una colección del proyecto activo, leídos de la carpeta. */
const docs = (page, col) => vv(page, `return (await SYNC.db.collection(V.projBase(V.S) + '/' + a).get()).docs.map(d => d.data())`, col);

test('V&V: escribe por la cola del motor y el chip usa el indicador común', { timeout: 120000 }, async () => {
  const page = await abrirVV(E);
  await esperar(page, `SYNC.cola && SYNC.cola.tamano === 0 && !SYNC.cola.ocupada && !SYNC.loading`);
  assert.equal(await vv(page, `return SYNC.q`), undefined, 'sin cola propia');
  await page.waitForFunction(() => /Sincronizado/.test(document.getElementById('syncst')?.textContent || ''), null, { timeout: 15000 });
  assert.match(await page.getAttribute('#syncst', 'class'), /h-verde/);
  const id = await vv(page, `const t = V.S.ensayos[0]; t.nombre = 'X-cola'; V.markDirty(); V.persist(); return t.id`);
  await esperar(page, `SYNC.cola.tamano === 0 && !SYNC.cola.ocupada && !SYNC.timer`, null, 15000);
  const t = (await docs(page, 'ensayos')).find(x => x.id === id);
  assert.equal(t.nombre, 'X-cola', 'el cambio está en la carpeta');
  await page.cerrar();
});

test('V&V: una copia de seguridad y un evento de auditoría se guardan por la cola', { timeout: 120000 }, async () => {
  const page = await abrirVV(E);
  await esperar(page, `SYNC.cola && SYNC.cola.tamano === 0 && !SYNC.loading`);
  const antes = (await docs(page, 'eventos')).reduce((n, b) => n + (b.eventos || []).length, 0);
  const rec = await vv(page, `const t = V.S.ensayos[1]; t.nombre = t.nombre + ' (auditado)'; V.markDirty(); V.persist(); return V.backupProject(V.S, 'prueba de cola').id`);
  await esperar(page, `SYNC.cola.tamano === 0 && !SYNC.cola.ocupada && !SYNC.timer`, null, 15000);
  const copias = await docs(page, 'copias');
  assert.ok(copias.some(c => c.id === rec && c.motivo === 'prueba de cola'), 'la copia está en la carpeta');
  const despues = (await docs(page, 'eventos')).reduce((n, b) => n + (b.eventos || []).length, 0);
  assert.ok(despues > antes, 'hay eventos de auditoría nuevos');
  await page.cerrar();
});

test('V&V: un solo sondeo; el cambio de otra sesión llega por él', { timeout: 120000 }, async () => {
  const page = await abrirVV(E);
  await esperar(page, `SYNC.cola && SYNC.cola.tamano === 0 && !SYNC.loading`);
  const r = await vv(page, `const { VINC } = await import('/modulos/vv/js/42-vinculo.js');
    return { sondeo: !!SYNC.sondeo, vv: !!(SYNC.sondeo && SYNC.sondeo.estado('vv')), vinculo: !!(SYNC.sondeo && SYNC.sondeo.estado('vinculo')), poll: VINC.poll ?? null }`);
  assert.deepEqual(r, { sondeo: true, vv: true, vinculo: true, poll: null });
  // Otra sesión (otro equipo) cambia una actividad directamente en la carpeta, con su propia colección del motor
  const id = await vv(page, `const { DESK } = await import('/modulos/vv/js/41-escritorio.js'); const { VINC } = await import('/modulos/vv/js/42-vinculo.js');
    const otra = V.VINCULO.abrirColeccion(VINC.io, DESK.root, { quien: () => 'OTRA\\\\persona', cliente: 'otro', sondeoMs: 2 ** 30 });
    const t = V.S.ensayos[2], p = V.projBase(V.S) + '/ensayos/' + V.encId(t.id), d = await otra.doc(p).get();
    await otra.doc(p).set({ ...d.data(), nombre: 'De otra sesión' }); otra.parar(); return t.id`);
  await esperar(page, `V.S.ensayos.find(t => t.id === a).nombre === 'De otra sesión'`, id, 15000);
  await page.cerrar();
});

test('V&V: sin poder leer la carpeta, el chip cuenta los cambios pendientes', { timeout: 120000 }, async () => {
  const page = await abrirVV(E);
  await esperar(page, `SYNC.cola && SYNC.cola.tamano === 0 && !SYNC.loading`);
  const e = await vv(page, `const { DESK } = await import('/modulos/vv/js/41-escritorio.js'); const err = DESK.err;
    DESK.err = 'La carpeta del proyecto no responde'; SYNC.cola.poner('zz/prueba', { a: 1 }); DESK.alm.estado.pendientes = SYNC.cola.tamano;
    const r = V.vvEstado(); SYNC.cola.quitar('zz/prueba'); DESK.alm.estado.pendientes = 0; DESK.err = err; return r`);
  assert.equal(e.fase, 'sin-conexion'); assert.equal(e.h, 'rojo');
  assert.match(e.texto, /^Sin conexión · 1 pendiente$/);
  await page.cerrar();
});
