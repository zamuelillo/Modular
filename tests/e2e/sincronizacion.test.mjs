// Sincronización entre módulos (2.0.10): petición sobre un requisito que V&V aún no tiene (aviso en la Bandeja, no queda
// sin explicación), atender una petición deja la traza con su uid (cuenta como atendida aunque falte la respuesta) y una
// copia desfasada de V&V no retira la asignación que hizo otra persona.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const api = (page, fn, arg) => page.evaluate(fn, arg);

test('Sincronización: peticiones, respuesta por traza y asignaciones que no se pisan', { timeout: 240000 }, async () => {
  const vv = await pagina(E);
  await vv.modulo('V', 9000);
  const { reqUid, reqId, act, act2 } = await vv.evaluate(() => { const r = S.requisitos.find(x => x.uidReq); return { reqUid: r.uidReq, reqId: r.id, act: S.ensayos[0].id, act2: S.ensayos.find(t => !t.verifica.includes(r.id) && t.id !== S.ensayos[0].id).id }; });
  // 1. Petición sobre un requisito que V&V aún no tiene y otra sobre uno que sí
  const [mx, mok] = await api(vv, async ([reqUid, reqId]) => { const MEN = await import('/motor/mensajes.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO;
    const a = await MEN.enviarMensaje(io, P, { tipo: 'peticion', de: 'requisitos', requisito: 'r-sin-publicar', requisitoId: 'UAV-L9-999', rev: 1, plan: 'p1', planCopia: { metodo: 'T', moc: 4, fase: 'Calificación' }, texto: 'Ensayo nuevo', por: 'Ana', cuenta: 'DEMO\\ana', rol: true });
    const b = await MEN.enviarMensaje(io, P, { tipo: 'peticion', de: 'requisitos', requisito: reqUid, requisitoId: reqId, rev: 1, texto: 'Ensayo existente', por: 'Ana', cuenta: 'DEMO\\ana', rol: true });
    return [a.uid, b.uid]; }, [reqUid, reqId]);
  await vv.waitForTimeout(7000);
  await vv.click('#vincst'); await vv.waitForTimeout(400); await vv.click(`#modalRoot [data-accion="openModal('bandeja')"]`); await vv.waitForTimeout(500);
  assert.match(await vv.locator('#modalRoot').innerText(), /todavía no está en la copia de V&V/);
  // 2. Atender la petición asignando una actividad existente: traza con el uid de la petición
  await vv.selectOption(`#vp-${mok}`, act2); await vv.click(`[data-accion="vincAsignarPeticion('${mok}')"]`); await vv.waitForTimeout(1500);
  const tz = await api(vv, async uid => { const EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return EN.activos(await EN.leerEnlaces(io, PR.CARPETA_DEMO)).filter(e => e.peticion === uid).length; }, mok);
  assert.equal(tz, 1);
  // 3. Otra persona asigna act a reqId y su sincronización ya actualizó las «conocidas», pero esta copia de V&V no
  //    tiene la asignación: no se retira, se incorpora
  await vv.keyboard.press('Escape'); await vv.waitForTimeout(300);
  const uid = await api(vv, async ([act, reqUid, reqId]) => { const EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    const e = await EN.crearEnlace(io, PR.CARPETA_DEMO, { de: 'vv:' + act, a: 'req:' + reqId, ensayo: act, requisito: reqUid, requisitoId: reqId, plan: null, por: 'Otra persona', cuenta: 'DEMO\\luis', perfil: 'vv' });
    const t = S.ensayos.find(x => x.id === act); t.verifica = t.verifica.filter(r => r !== reqId);
    S.vinculo.conocidos = [...new Set([...(S.vinculo.conocidos || []), act + '|' + reqId])]; return e.uid; }, [act, reqUid, reqId]);
  await vv.waitForTimeout(8000);
  const est = await api(vv, async ([uid, act, reqId]) => { const EN = await import('/motor/enlaces.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    return { activa: EN.activos(await EN.leerEnlaces(io, PR.CARPETA_DEMO)).some(e => e.uid === uid), local: S.ensayos.find(x => x.id === act).verifica.includes(reqId) }; }, [uid, act, reqId]);
  assert.deepEqual(est, { activa: true, local: true });
  assert.deepEqual(erroresReales(vv), []);
  await vv.cerrar();
});

test('Diagnóstico de sincronización en la pantalla inicial', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2500);
  await page.evaluate(async () => { const MEN = await import('/motor/mensajes.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    await MEN.enviarMensaje(io, PR.CARPETA_DEMO, { tipo: 'peticion', de: 'requisitos', requisito: 'r1', requisitoId: 'UAV-L0-001', texto: 'Ensayo', por: 'Ana', cuenta: 'DEMO\\ana', rol: true }); });
  await page.click('#p-diag'); await page.waitForTimeout(1500);
  const t = await page.locator('.mdl [role=dialog]').innerText();
  assert.match(t, /Peticiones y solicitudes sin atender \(1\)/); assert.match(t, /UAV-L0-001/); assert.match(t, /Lo que publica cada módulo/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Requisitos: sincroniza por el contrato común; el cambio de otra sesión llega con el sondeo de la página', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('R', 5000);
  assert.ok(await page.evaluate(() => !!window.__C.alm && !window.__C.sync.sondeo$), 'almacén común y sin sondeo propio del sincronizador');
  assert.match(await page.locator('#chipSync').innerText(), /Sincronizado · r\d+/);
  const rev = await page.evaluate(async () => {
    const PR = await import('/motor/proyecto.js'), SY = await import('/modulos/requisitos/js/sync.js'), M = await import('/modulos/requisitos/js/modelo.js');
    const io = await PR.abrirIo(PR.identidadDemo()), ident = window.__C.ident;
    const s = new SY.Sincronizador({ io, local: new SY.LocalMemoria(), ident, carpeta: window.__C.sync.carpeta }); s.programar = () => {};
    await s.iniciar(); await s.guardar('sistemas', M.sistemaNuevo({ codigo: 'OTRO', nombre: 'Sistema de otra sesión' })); const r = await s.publicar();
    return r.revision;
  });
  await page.waitForFunction(r => window.__C.sync.oficial?.revision === r, rev, { timeout: 20000 });
  await page.waitForFunction(r => document.querySelector('#chipSync')?.textContent.includes('· r' + r), rev, { timeout: 5000 });   // repinta al poco
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
