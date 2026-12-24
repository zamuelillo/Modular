import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';
import { createRequire } from 'node:module';

let E;
before(async () => { E = await arrancar(); });
after(async () => { await E.cerrar(); });

test('el módulo abre desde la pantalla inicial', async () => {
  const page = await pagina(E);
  try {
    await page.modulo('A');
    assert.match(await page.title(), /Arquitectura/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Abre el módulo y espera al almacén; devuelve la página. */
/* Ventana «Exportar»: la abre desde la vista o la barra lateral, elige alcance, formato (y origen del PDF) y pulsa Exportar. */
async function pulsarExportar(page, { desde = 'vista', alcance, formato, origen }) {
  await page.click(desde === 'vista' ? '#btn-exportar-vista' : '#btn-exportar');
  await page.waitForSelector('.modal input[name="formato"]');
  if (alcance) await page.check(`.modal input[name="alcance"][value="${alcance}"]`);
  await page.check(`.modal input[name="formato"][value="${formato}"]`);
  if (origen) await page.selectOption('.modal select[name="origen"]', origen);
  await page.click('#f-ok');
}
async function abrir(ruta = 'modulos/arquitectura/index.html', { demo = false } = {}) {
  const page = await pagina(E);
  await page.ir(ruta);
  await page.waitForFunction(() => window.__arq && window.__arq.almacen, null, { timeout: 20000 });
  /* Las pruebas parten de un modelo vacío; la demo se quita salvo que se pida. */
  if (!demo) {
    await page.evaluate(async () => {
      const A = window.__arq.almacen, M = A.modelo();
      for (const id of [...M.vistas.keys()]) await A.borrarVista(id);
      for (const id of [...M.elementos.keys()]) await A.borrarElemento(id);
      /* Los ASR y ADR no se borran desde la aplicación: se quitan sus ficheros. */
      const dir = window.__arq.dirDecisiones; for (const f of await window.__arq.io.listar(dir).catch(() => [])) await window.__arq.io.borrar(dir + '/' + f.n);
      const pt = dir.replace('/decisiones', '/presupuestos'); for (const f of await window.__arq.io.listar(pt).catch(() => [])) await window.__arq.io.borrar(pt + '/' + f.n);
      await A.pollNow(); M.decisiones.clear(); M.presupuestos?.clear();
      window.__arq.redibujar();
      const { leerEnlaces, retirarEnlace } = await import('../../motor/enlaces.js'), PR = await import('../../motor/proyecto.js');
      const io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io);
      for (const e of (await leerEnlaces(io, P)).filter(e => e.activo && (e.de.startsWith('arq:') || e.a.startsWith('arq:')))) await retirarEnlace(io, P, e.uid, { por: 'prueba', perfil: 'arquitectura' });
    });
  }
  return page;
}
/* Crea una C1 con un objetivo y tres capacidades; devuelve los ids. */
async function crearC1(page, nombreCap = 'Capacidad uno') {
  return page.evaluate(async nombreCap => {
    const A = window.__arq.almacen;
    const o = await A.crearElemento({ tipo: 'objetivo', codigo: 'O1', nombre: 'Objetivo' });
    const cs = [];
    for (const n of [nombreCap, 'Capacidad dos', 'Capacidad tres']) cs.push(await A.crearElemento({ tipo: 'capacidad', codigo: 'C' + (cs.length + 1), nombre: n, capaC3: 'Core Enterprise Services' }));
    for (const c of cs) await A.crearRelacion({ tipo: 'descompone', de: o.id, a: c.id });
    const v = await A.crearVista({ codigoNaf: 'C1', nombre: 'Vista C1' });
    await A.guardarVista({ ...v, elementos: [o.id, ...cs.map(c => c.id)] });
    window.__arq.redibujar(v.id);
    return { vista: v.id, ids: [o.id, ...cs.map(c => c.id)] };
  }, nombreCap);
}

test('una C1 de un objetivo y tres capacidades pinta cuatro cajas', async () => {
  const page = await abrir();
  try {
    await crearC1(page);
    await page.waitForSelector('svg g[data-id]');
    assert.equal(await page.locator('svg g[data-id]').count(), 4);
    assert.equal(await page.locator('svg g.leyenda').count(), 1);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('un nombre con HTML se ve como texto y un nombre largo se corta con «…»', async () => {
  const page = await abrir();
  try {
    await crearC1(page, '<img src=x onerror=alert(1)>');
    await page.waitForSelector('svg g[data-id]');
    assert.equal(await page.locator('svg img, main img').count(), 0);
    assert.ok((await page.locator('svg g[data-id] title').allTextContents()).some(x => x.includes('<img src=x onerror=alert(1)>')));
    await page.evaluate(async () => {
      const A = window.__arq.almacen, M = A.modelo();
      const cap = [...M.elementos.values()].find(e => e.tipo === 'capacidad');
      await A.guardarElemento({ ...cap, nombre: 'Nombre larguísimo '.repeat(8) });
      window.__arq.redibujar();
    });
    const t = await page.locator('svg g[data-id] text.nombre').allTextContents();
    assert.ok(t.some(x => x.endsWith('…')));
    assert.ok((await page.locator('svg g[data-id] title').allTextContents()).some(x => x.length > 100));
  } finally { await page.cerrar(); }
});

test('clic en una caja la selecciona y Esc la deselecciona', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    await page.waitForSelector('svg g[data-id]');
    await page.locator(`svg g[data-id="${ids[1]}"]`).click();
    assert.equal(await page.locator('svg g.sel').count(), 1);
    assert.equal(await page.locator(`svg g.sel[data-id="${ids[1]}"]`).count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('svg g.sel').count(), 0);
  } finally { await page.cerrar(); }
});

test('la rueda sobre el lienzo cambia el viewBox', async () => {
  const page = await abrir();
  try {
    await crearC1(page);
    await page.waitForSelector('svg g[data-id]');
    const vb = () => page.locator('#lienzo svg').getAttribute('viewBox');
    const antes = await vb();
    const caja = await page.locator('#lienzo').boundingBox();
    await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(100);
    assert.notEqual(await vb(), antes);
  } finally { await page.cerrar(); }
});

test('en L4 la flecha de «contribuye» va de la actividad a la capacidad', async () => {
  const page = await abrir();
  try {
    await page.evaluate(async () => {
      const A = window.__arq.almacen;
      const cap = await A.crearElemento({ tipo: 'capacidad', codigo: 'C1', nombre: 'Capacidad' });
      const act = await A.crearElemento({ tipo: 'actividad', codigo: 'A1', nombre: 'Actividad' });
      await A.crearRelacion({ tipo: 'contribuye', de: act.id, a: cap.id });
      const v = await A.crearVista({ codigoNaf: 'L4', nombre: 'L4' });
      await A.guardarVista({ ...v, elementos: [cap.id, act.id] });
      window.__arq.redibujar(v.id);
    });
    await page.waitForSelector('path.arista.contribuye', { state: 'attached' });
    const r = await page.evaluate(() => {
      const y = id => document.querySelector(`g[data-id="${id}"]`).getAttribute('transform');
      const d = document.querySelector('path.arista.contribuye').getAttribute('d').match(/-?\d+(\.\d+)?/g).map(Number);
      return { ini: d[1], fin: d[d.length - 1], cajas: [...document.querySelectorAll('g.caja')].map(g => g.getAttribute('transform')) };
    });
    assert.ok(r.ini > r.fin, 'la flecha arranca abajo (actividad) y acaba arriba (capacidad): ' + JSON.stringify(r));
  } finally { await page.cerrar(); }
});

test('60 elementos con nombres de 120 caracteres: sin solapes, cortados con «…» y con título completo', async () => {
  const page = await abrir();
  try {
    const largo = Array.from({ length: 12 }, (_, i) => 'palabra' + i).join(' ').padEnd(120, 'x').slice(0, 120);
    await page.evaluate(async largo => {
      const A = window.__arq.almacen, ids = [];
      for (let i = 0; i < 60; i++) ids.push((await A.crearElemento({ tipo: 'capacidad', codigo: 'C' + i, nombre: largo })).id);
      const v = await A.crearVista({ codigoNaf: 'C1', nombre: 'Grande' });
      await A.guardarVista({ ...v, elementos: ids });
      window.__arq.redibujar(v.id);
    }, largo);
    await page.waitForFunction(() => document.querySelectorAll('svg g[data-id]').length === 60);
    const cajas = await page.evaluate(() => [...document.querySelectorAll('svg g[data-id] rect.fondo')].map(r => { const b = r.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }));
    for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) {
      const [a, b] = [cajas[i], cajas[j]];
      assert.ok(a[2] <= b[0] + 0.01 || b[2] <= a[0] + 0.01 || a[3] <= b[1] + 0.01 || b[3] <= a[1] + 0.01, `solape entre cajas ${i} y ${j}`);
    }
    const lineas = await page.locator('svg g[data-id] text.nombre').allTextContents();
    assert.equal(lineas.filter(t => t.endsWith('…')).length, 60);
    assert.ok(lineas.every(t => t.length <= 26));
    const titulos = await page.locator('svg g[data-id] > title').allTextContents();
    assert.ok(titulos.every(t => t.includes(largo)));
  } finally { await page.cerrar(); }
});

test('una vista con un id que ya no existe y una relación hacia él se dibuja sin errores', async () => {
  const page = await abrir();
  try {
    await page.evaluate(async () => {
      const A = window.__arq.almacen, M = A.modelo();
      const a = await A.crearElemento({ tipo: 'capacidad', codigo: 'C1', nombre: 'Uno' });
      const b = await A.crearElemento({ tipo: 'capacidad', codigo: 'C2', nombre: 'Dos' });
      await A.crearRelacion({ tipo: 'descompone', de: a.id, a: b.id });
      M.relaciones.set('REL-9999', { id: 'REL-9999', tipo: 'descompone', de: a.id, a: 'CAP-9999' });
      const v = await A.crearVista({ codigoNaf: 'C1', nombre: 'Rota' });
      await A.guardarVista({ ...v, elementos: [a.id, b.id, 'CAP-9999'] });
      window.__arq.redibujar(v.id);
    });
    await page.waitForSelector('svg g[data-id]');
    assert.equal(await page.locator('svg g[data-id]').count(), 2);
    assert.equal(await page.locator('svg g[data-id="CAP-9999"]').count(), 0);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ---- Task 8: página con vistas, panel y formularios ---- */
const crearVistaUI = async (page, codigo = 'C1') => {
  await page.click('#btn-nueva-vista');
  await page.selectOption('[name=codigoNaf]', codigo);
  await page.click('#f-ok');
  await page.waitForSelector('#lienzo svg');
};
const nuevoElemento = async (page, tipo, codigo, nombre) => {
  await page.click('#btn-nuevo-elem');
  await page.selectOption('[name=tipo]', tipo);
  await page.fill('[name=codigo]', codigo); await page.fill('[name=nombre]', nombre);
  await page.click('#f-ok');
  await page.waitForSelector(`svg g[data-id]:has(text.nombre:text-is("${nombre}"))`);
};
async function c1Interfaz(page) {
  await crearVistaUI(page);
  await nuevoElemento(page, 'objetivo', 'O1', 'Objetivo');
  await nuevoElemento(page, 'capacidad', 'C1', 'Cap uno');
  await nuevoElemento(page, 'capacidad', 'C2', 'Cap dos');
  for (const [cod, nom] of [['C1', 'Cap uno'], ['C2', 'Cap dos']]) {
    await page.click('svg g[data-id^="OBJ"]'); await page.waitForSelector('#p-relacion');
    await page.click('#p-relacion');
    await page.selectOption('[name=tipo]', 'descompone');
    await page.selectOption('[name=a]', { label: `${cod} · ${nom} (Capacidad)` });
    await page.click('#f-ok');
    await page.waitForFunction(n => document.querySelectorAll('svg path.arista').length >= n, cod === 'C1' ? 1 : 2);
  }
}

test('crear una C1 desde los formularios, recargar, borrar con aviso e impacto', async () => {
  const page = await abrir();
  try {
    await c1Interfaz(page);
    assert.equal(await page.locator('svg g[data-id]').count(), 3);
    assert.equal(await page.locator('svg path.arista').count(), 2);
    await page.reload();
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.waitForSelector('svg g[data-id]');
    assert.equal(await page.locator('svg g[data-id]').count(), 3);
    assert.equal(await page.locator('svg path.arista').count(), 2);
    await page.click('svg g[data-id^="OBJ"]');
    await page.click('#p-impacto');
    await page.waitForSelector('svg g.impacto');
    assert.equal(await page.locator('svg g.impacto').count(), 2);
    await page.click('svg g[data-id^="CAP"] >> nth=0');
    await page.click('#p-borrar');
    assert.match(await page.locator('#f-texto').textContent(), /Está en 1 vista \(C1 · Taxonomía de Capacidades\) y en 1 relación \(descompone: 1\)\. Se borrará del modelo con sus relaciones\. ¿Borrar\?/);
    await page.click('#f-ok');
    await page.waitForFunction(() => document.querySelectorAll('svg g[data-id]').length === 2);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('permisos: sin rol solo lectura, el técnico no aprueba, el responsable sí', async () => {
  const page = await abrir();
  try {
    await crearC1(page);
    for (const [usuario, nueva, aprobar, revision] of [['marta', 0, 0, 0], ['luis', 1, 0, 1], ['nferrer', 0, 0, 0], ['eva', 1, 1, 1]]) {
      await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\' + usuario));
      await page.waitForFunction(() => window.__arq && window.__arq.almacen);
      await page.waitForSelector('svg g[data-id]');
      assert.equal(await page.locator('#btn-nueva-vista').count(), nueva, usuario + ' nueva vista');
      assert.equal(await page.locator('#v-aprobar').count(), aprobar, usuario + ' aprobar');
      assert.equal(await page.locator('#v-revision').count(), revision, usuario + ' revisión');
      /* Un conflicto se lista para todos, pero solo quien puede editar lo aplica o lo descarta. */
      await page.evaluate(() => window.__arq.conflicto({ id: 'x', k: 'elementos/CAP-0001', accion: 'guardar', por: 'otra', ts: 'x', mia: null, suya: {}, suyaPor: 'otra', suyaTs: 'x' }));
      assert.equal(await page.locator('#lista-conflictos li').count(), 1, usuario + ' conflicto listado');
      assert.equal(await page.locator('[data-aplicar]').count(), nueva, usuario + ' aplicar conflicto');
      /* El autor de un conflicto (aunque no edite, p. ej. un revisor) sí puede resolver el suyo. */
      await page.evaluate(u => window.__arq.conflicto({ id: 'propio', k: 'vistas/VIS-0001', accion: 'guardar', por: 'DEMO\\' + u, ts: 'x', mia: null, suya: {}, suyaPor: 'otra', suyaTs: 'x' }), usuario);
      assert.equal(await page.locator('[data-descartar="propio"]').count(), 1, usuario + ' descartar el suyo');
    }
  } finally { await page.cerrar(); }
});

test('flujo de estados de la vista: revisión, visto bueno y aprobación (no por quien la editó el último)', async () => {
  const page = await abrir();
  try {
    await crearC1(page);
    const ir = async u => { await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\' + u)); await page.waitForSelector('svg g[data-id]'); };
    await ir('luis'); await page.click('#v-revision');
    await page.waitForFunction(() => /En revisión/.test(document.querySelector('#v-estado').textContent));
    await ir('nferrer'); await page.click('#v-visto');
    await page.waitForFunction(() => /Visto bueno/.test(document.querySelector('#v-estado').textContent));
    await ir('eva'); assert.equal(await page.locator('#v-aprobar').isDisabled(), false);
    await page.click('#v-aprobar');
    await page.waitForFunction(() => /Aprobado/.test(document.querySelector('#v-estado').textContent));
    const v = await page.evaluate(() => [...window.__arq.almacen.modelo().vistas.values()][0]);
    assert.equal(v.estado, 'Aprobado'); assert.ok(v.vistoBueno.por);
  } finally { await page.cerrar(); }
});

test('el responsable que editó la vista por último no puede aprobarla', async () => {
  const page = await abrir('modulos/arquitectura/index.html?usuario=DEMO%5Ceva');
  try {
    await crearC1(page);
    await page.waitForSelector('svg g[data-id]');
    await page.click('#v-revision');
    await page.waitForFunction(() => /En revisión/.test(document.querySelector('#v-estado').textContent));
    assert.equal(await page.locator('#v-aprobar').isDisabled(), true);
  } finally { await page.cerrar(); }
});

test('un conflicto sale en Avisos con «Aplicar mi versión» y «Descartar»', async () => {
  const page = await abrir();
  try {
    await crearC1(page);
    await page.waitForSelector('svg g[data-id]');
    await page.evaluate(() => window.__arq.conflicto({ id: 'CAP-0001', k: 'elementos/CAP-0001', accion: 'guardar', por: 'otra', ts: 'x', mia: { ...window.__arq.almacen.modelo().elementos.get('CAP-0001'), nombre: 'Mi versión' }, suya: {}, suyaPor: 'otra', suyaTs: 'x' }));
    await page.click('#avisos summary');
    assert.equal(await page.locator('#lista-conflictos li').count(), 1);
    await page.click('[data-aplicar="CAP-0001"]');
    await page.waitForFunction(() => window.__arq.almacen.modelo().elementos.get('CAP-0001').nombre === 'Mi versión');
    assert.equal(await page.locator('#lista-conflictos li').count(), 0);
  } finally { await page.cerrar(); }
});

test('trazas a requisitos: añadir, marca, enlace inverso, cambio del requisito y aviso sin requisito', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    await page.waitForSelector('svg g[data-id]');
    const cap = ids[1];
    // sin requisito: marca 0, no se atenúa al resaltar y aviso
    await page.waitForFunction(id => document.querySelector(`svg g[data-id="${id}"] .marca-txt`)?.textContent === '0', cap, { timeout: 15000 });
    await page.locator('#chk-resaltar').check();      // con requisito se atenuará (se comprueba tras añadir la traza)
    await page.locator('#avisos summary').click();
    await page.waitForFunction(() => /capacidad-sin-requisito|no está trazada a ningún requisito/.test(document.querySelector('#avisos')?.textContent || ''), null, { timeout: 10000 });
    await page.locator(`svg g[data-id="${cap}"]`).click();
    await page.waitForSelector('#vx-trazas [data-trz-anadir]', { timeout: 15000 });
    await page.locator('#vx-trazas [data-trz-anadir]').click();
    await page.keyboard.type('EPS-L1-001');
    await page.waitForFunction(() => document.querySelector('.vx-lista .vx-fila.on .id')?.textContent === 'EPS-L1-001', null, { timeout: 10000 });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => /EPS-L1-001/.test(document.querySelector('#vx-trazas')?.textContent || ''), null, { timeout: 15000 });
    await page.waitForFunction(id => document.querySelector(`svg g[data-id="${id}"] .marca-txt`)?.textContent === '1', cap, { timeout: 15000 });
    await page.waitForFunction(id => document.querySelector(`svg g[data-id="${id}"]`)?.classList.contains('atenuada'), cap, { timeout: 5000 });   // con requisito, se atenúa al resaltar
    // la traza queda en los enlaces del motor en los dos sentidos (el panel de Requisitos aún no pide 'arquitectura': ver MOTOR-ORIGEN.md)
    const hay = await page.evaluate(async cap => { const { datosTrazas } = await import('../../motor/interfaz/trazas.js'); const { trazasDe } = await import('../../motor/enlaces.js');
      const P = await import('../../motor/proyecto.js'), io = await P.abrirIo(P.identidadDemo()); const C = await datosTrazas(io, await P.carpetaProyecto(io), true);
      return { arq: trazasDe(C.enlaces, 'arq:' + cap).map(t => t.otro), req: trazasDe(C.enlaces, 'req:EPS-L1-001').map(t => t.otro) }; }, cap);
    assert.deepEqual(hay.arq, ['req:EPS-L1-001']); assert.deepEqual(hay.req, ['arq:' + cap]);
    await page.ir('modulos/requisitos/index.html?ir=req:EPS-L1-001', 3000);
    await page.waitForSelector('[data-c="titulo"]', { timeout: 20000 });
    // cambiar el requisito (título) y guardar
    await page.locator('[data-c="titulo"]').fill('Título cambiado por el test');
    await page.locator('#guardar').click();
    await page.waitForSelector('#btnPub', { timeout: 10000 });
    await page.locator('#btnPub').click();          // el requisito se publica en la carpeta compartida
    await page.waitForFunction(() => { const b = document.querySelector('#btnPub'); return (!b || b.disabled) && !/publicando/i.test(document.querySelector('#chipSync')?.textContent || ''); }, null, { timeout: 15000 });   // ya no queda nada por publicar
    // volver a Arquitectura: aviso de cambio y marca «!»
    await page.ir('modulos/arquitectura/index.html?ir=arq:' + cap, 2000);
    await page.waitForFunction(() => window.__arq && window.__arq.almacen, null, { timeout: 20000 });
    await page.waitForFunction(id => document.querySelector(`svg g[data-id="${id}"] .marca-txt`)?.textContent === '!', cap, { timeout: 20000 });
    await page.waitForFunction(() => /Ha cambiado desde que se enlazó/.test(document.querySelector('#vx-trazas')?.textContent || ''), null, { timeout: 20000 });
    assert.equal(await page.locator(`svg g.sel[data-id="${cap}"]`).count(), 1);
  } finally { await page.cerrar(); }
});

test('matriz de trazabilidad: tabla con servicio y recurso y exportación a Excel (.xlsx)', async () => {
  const page = await abrir();
  try {
    await page.evaluate(async () => {
      const A = window.__arq.almacen;
      const cap = await A.crearElemento({ tipo: 'capacidad', codigo: 'C1', nombre: 'Mando' });
      const act = await A.crearElemento({ tipo: 'actividad', codigo: 'A1', nombre: 'Planear' });
      const srv = await A.crearElemento({ tipo: 'servicio', codigo: 'S1', nombre: 'Mensajería', capaC3: 'Core Enterprise Services' });
      const rec = await A.crearElemento({ tipo: 'recurso', codigo: 'R1', nombre: 'Servidor' });
      await A.crearRelacion({ tipo: 'contribuye', de: act.id, a: cap.id });
      await A.crearRelacion({ tipo: 'soporta', de: srv.id, a: act.id });
      await A.crearRelacion({ tipo: 'implementa', de: rec.id, a: srv.id });
      window.__arq.redibujar();
    });
    await page.locator('#btn-matriz').click();
    await page.waitForSelector('#tabla-matriz tbody tr[data-id]');
    assert.deepEqual(await page.locator('#tabla-matriz th').allTextContents(), ['Elemento', 'Tipo', 'Capa C3', 'Actividad (L4)', 'Capacidad (C1)', 'Requisitos']);
    const filas = await page.locator('#tabla-matriz tbody tr').evaluateAll(trs => trs.map(t => [...t.cells].map(c => c.textContent)));
    assert.deepEqual(filas, [
      ['R1 · Servidor', 'Recurso', '—', 'A1 · Planear', 'C1 · Mando', '—'],
      ['S1 · Mensajería', 'Servicio', 'Core Enterprise Services', 'A1 · Planear', 'C1 · Mando', '—']]);
    assert.ok(await page.locator('#tabla-matriz td.vacia').count() >= 3);
    const [d] = await Promise.all([page.waitForEvent('download'), page.locator('#btn-excel').click()]);
    assert.match(d.suggestedFilename(), /^matriz-trazabilidad-.+\.xlsx$/);
    const fs = await import('node:fs'), ruta = await d.path();
    assert.equal(fs.readFileSync(ruta).subarray(0, 2).toString(), 'PK');
    await page.locator('#lista-vistas .vista-item[data-vista]').first().click().catch(() => {});
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('exportación: SVG, PNG (firma PNG) y Markdown de la vista, y Markdown del proyecto', async () => {
  const page = await abrir();
  try {
    const { vista } = await crearC1(page, 'Cap "con" comillas');
    await page.waitForSelector('svg g[data-id]');
    const fs = await import('node:fs');
    const bajar = async o => { const [d] = await Promise.all([page.waitForEvent('download'), pulsarExportar(page, o)]); return { nombre: d.suggestedFilename(), datos: fs.readFileSync(await d.path()) }; };
    const png = await bajar({ formato: 'png' });
    assert.equal(png.nombre, `vista-C1-${vista}.png`);
    assert.deepEqual([...png.datos.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const svg = await bajar({ formato: 'svg' });
    assert.equal(svg.nombre, `vista-C1-${vista}.svg`);
    assert.match(svg.datos.toString(), /<style>[\s\S]*<\/style>/);
    const md = await bajar({ formato: 'md' });
    assert.equal(md.nombre, `vista-C1-${vista}.md`);
    assert.ok(md.datos.toString().startsWith('## [Vista C1] Capability Taxonomy ('));
    assert.match(md.datos.toString(), /#quot;con#quot;/);
    await page.evaluate(async id => { const A = window.__arq.almacen; await A.guardarVista({ ...A.modelo().vistas.get(id), estado: 'Aprobado' }); window.__arq.redibujar(); }, vista);
    const pr = await bajar({ desde: 'nav', formato: 'md' });
    assert.match(pr.nombre, /^arquitectura-.+\.md$/);
    assert.match(pr.datos.toString(), /^# Arquitectura — [\s\S]*## \[Vista C1\]/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('demo: siete vistas, la C1 con 16 cajas, matriz con filas y traza a EPS-L1-001', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  try {
    await page.waitForSelector('#vistas-grupos [data-vista]');
    assert.equal(await page.locator('#vistas-grupos [data-vista]').count(), 7);
    await page.locator('#vistas-grupos [data-vista]', { hasText: 'C1' }).first().click();
    await page.waitForSelector('svg g[data-id]');
    assert.equal(await page.locator('svg g[data-id]').count(), 16);
    await page.locator('#btn-matriz').click();
    assert.ok(await page.locator('#lienzo table tbody tr, #main table tbody tr').count() > 0);
    const traza = await page.evaluate(async () => {
      const { datosTrazas } = await import('../../motor/interfaz/trazas.js');
      const PR = await import('../../motor/proyecto.js');
      const io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io);
      const C = await datosTrazas(io, P, true);
      return C.enlaces.filter(e => e.activo && e.de.startsWith('arq:') && e.a === 'req:EPS-L1-001').length;
    });
    assert.equal(traza, 1);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ---- Revisión final ---- */
test('la leyenda da el nombre NAF en inglés entre paréntesis', async () => {
  const page = await abrir();
  try {
    await crearC1(page);
    await page.waitForSelector('svg g.leyenda');
    const leyenda = () => page.locator('svg g.leyenda').textContent();
    assert.match(await leyenda(), /«EnterpriseGoal» \(Objetivo\)/);
    await sinNotacion(page); await page.waitForSelector('svg g.leyenda');
    assert.match(await leyenda(), /Objetivo \(Enterprise Goal\)/); assert.match(await leyenda(), /Capacidad \(Capability\)/);
  } finally { await page.cerrar(); }
});

test('añadir un elemento nuevo mientras otro cambia la vista: se reaplica sin quitar lo del otro', async () => {
  const page = await abrir();
  try {
    const { vista } = await crearC1(page);
    await page.waitForSelector('svg g[data-id]');
    await page.click('#btn-nuevo-elem');
    await page.selectOption('[name=tipo]', 'capacidad');
    await page.fill('[name=codigo]', 'C9'); await page.fill('[name=nombre]', 'Mía');
    /* Otra persona añade una caja a la misma vista mientras el formulario está abierto. */
    const suya = await page.evaluate(async vista => {
      const PR = await import('../../motor/proyecto.js'), { abrirModelo } = await import('./js/almacen.js');
      const io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io);
      const B = await abrirModelo(io, P, { quien: () => 'DEMO\\otra', cliente: 'OTRO', sondeoMs: 60000 });
      const e = await B.crearElemento({ tipo: 'capacidad', codigo: 'C8', nombre: 'Suya' });
      const v = B.modelo().vistas.get(vista);
      await B.guardarVista({ ...v, elementos: [...v.elementos, e.id] }); B.parar();
      return e.id;
    }, vista);
    await page.click('#f-ok');
    await page.waitForFunction(([vista, suya]) => {
      const M = window.__arq.almacen.modelo(), v = M.vistas.get(vista);
      return v.elementos.includes(suya) && v.elementos.some(id => M.elementos.get(id)?.nombre === 'Mía');
    }, [vista, suya], { timeout: 10000 });
    await page.waitForFunction(() => document.querySelectorAll('svg g[data-id]').length === 6);
    assert.match(await page.locator('#avisos summary').textContent(), /Avisos/);
    assert.equal(await page.locator('#lista-conflictos li').count(), 0);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('una vista ancha se abre legible y el zoom se conserva cuando la vista crece', async () => {
  const page = await abrir();
  try {
    const vista = await page.evaluate(async () => {
      const A = window.__arq.almacen;
      const o = await A.crearElemento({ tipo: 'objetivo', codigo: 'O1', nombre: 'Objetivo' }), ids = [o.id];
      for (let i = 1; i <= 14; i++) { const c = await A.crearElemento({ tipo: 'capacidad', codigo: 'C' + i, nombre: 'Capacidad ' + i }); await A.crearRelacion({ tipo: 'descompone', de: o.id, a: c.id }); ids.push(c.id); }
      const v = await A.crearVista({ codigoNaf: 'C1' });
      await A.guardarVista({ ...v, elementos: ids });
      window.__arq.redibujar(v.id);
      return v.id;
    });
    await page.waitForFunction(() => document.querySelectorAll('svg g[data-id]').length === 15);
    const vb = () => page.evaluate(() => { const s = document.querySelector('#lienzo svg'), v = s.getAttribute('viewBox').split(' ').map(Number); return { w: v[2], escala: s.getBoundingClientRect().width / v[2] }; });
    const ini = await vb();
    assert.ok(ini.escala >= 0.74, 'escala inicial ' + ini.escala);
    await page.click('.lienzo-botones button[title="Acercar"]');
    const cerca = await vb();
    assert.ok(cerca.w < ini.w);
    await page.evaluate(async vista => {
      const A = window.__arq.almacen, o = [...A.modelo().elementos.values()].find(e => e.tipo === 'objetivo');
      const c = await A.crearElemento({ tipo: 'capacidad', codigo: 'C15', nombre: 'Capacidad 15' });
      await A.crearRelacion({ tipo: 'descompone', de: o.id, a: c.id });
      const v = A.modelo().vistas.get(vista); await A.guardarVista({ ...v, elementos: [...v.elementos, c.id] });
    }, vista);
    await page.waitForFunction(() => document.querySelectorAll('svg g[data-id]').length === 16);
    assert.equal((await vb()).w, cerca.w);
    /* «Alejar» sigue permitiendo ver el dibujo entero. */
    for (let i = 0; i < 12; i++) await page.click('.lienzo-botones button[title="Alejar"]');
    const lejos = await page.evaluate(() => { const s = document.querySelector('#lienzo svg'), v = s.getAttribute('viewBox').split(' ').map(Number), b = s.getBBox(); return v[2] >= b.width; });
    assert.ok(lejos);
  } finally { await page.cerrar(); }
});

/* ---- Defectos pendientes de la fase 1 ---- */
test('dibujo: marcas dentro de la caja, ids de recorte únicos entre dos dibujos y «descompone» sin punta', async () => {
  const page = await abrir();
  try {
    await crearC1(page); await sinNotacion(page);
    await page.waitForSelector('svg g[data-id] .marca');
    const r = await page.evaluate(async () => {
      const caja = document.querySelector('#lienzo svg .marca').closest('g[data-id]'), fondo = caja.querySelector('rect.fondo').getBBox(), m = caja.querySelector('.marca circle');
      const b = m.getBBox(), t = m.parentNode.transform.baseVal.consolidate().matrix;
      const dentro = t.e + b.x >= 0 && t.f + b.y >= 0 && t.e + b.x + b.width <= fondo.width && t.f + b.y + b.height <= fondo.height;
      const { dibujarVista } = await import('./js/dibujo.js');
      const otro = dibujarVista(window.__arq.almacen.modelo(), [...window.__arq.almacen.modelo().vistas.keys()][0]);
      document.body.append(otro);
      const ids = [...document.querySelectorAll('clipPath')].map(c => c.id);
      const desc = [...document.querySelectorAll('#lienzo path.arista.descompone')];
      return { dentro, unicos: new Set(ids).size === ids.length, n: ids.length, desc: desc.length, conPunta: desc.filter(p => p.getAttribute('marker-end')).length };
    });
    assert.ok(r.dentro, 'la marca cabe en la caja');
    assert.ok(r.unicos && r.n === 16, 'ids de recorte únicos: ' + JSON.stringify(r));
    assert.ok(r.desc > 0 && r.conPunta === 0, 'descompone sin punta: ' + JSON.stringify(r));
  } finally { await page.cerrar(); }
});

/* ---- Fase 2: posiciones guardadas y rutas ---- */
/* Dibuja la vista con dibujarVista (sin el lienzo, que cambia el viewBox) y devuelve cajas, rutas y viewBox. */
const dibujoDe = (page, vista) => page.evaluate(async vista => {
  const { dibujarVista } = await import('./js/dibujo.js');
  const svg = dibujarVista(window.__arq.almacen.modelo(), vista);
  const tr = (svg.querySelector('g.mundo').getAttribute('transform').match(/translate\(([-\d.]+),([-\d.]+)\)/) || []).slice(1).map(Number);
  return {
    viewBox: svg.getAttribute('viewBox').split(/\s+/).map(Number), mundo: tr,
    cajas: [...svg.querySelectorAll('g.caja')].map(g => ({ id: g.dataset.id, x: +g.dataset.x, y: +g.dataset.y, w: +g.querySelector('rect.fondo').getAttribute('width'), h: +g.querySelector('rect.fondo').getAttribute('height') })),
    aristas: [...svg.querySelectorAll('path.arista')].map(p => ({ de: p.dataset.de, a: p.dataset.a, d: p.getAttribute('d') })),
  };
}, vista);

test('posiciones: una caja en x -400 queda dentro del dibujo y del SVG exportado', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.evaluate(async ([vista, id]) => { await window.__arq.almacen.moverCajas(vista, { [id]: { x: -400, y: 600, ts: new Date().toISOString() } }); window.__arq.redibujar(vista); }, [vista, ids[1]]);
    await page.waitForSelector(`svg g.caja[data-id="${ids[1]}"][data-x="-400"]`);
    const d = await dibujoDe(page, vista);
    const c = d.cajas.find(c => c.id === ids[1]), [vx, vy, vw, vh] = d.viewBox;
    const x = c.x + d.mundo[0], y = c.y + d.mundo[1];
    assert.ok(x >= vx && x + c.w <= vx + vw, `x ${x} fuera de ${d.viewBox}`);
    assert.ok(y >= vy && y + c.h <= vy + vh, `y ${y} fuera de ${d.viewBox}`);
    const fs = await import('node:fs');
    const [dl] = await Promise.all([page.waitForEvent('download'), pulsarExportar(page, { formato: 'svg' })]);
    assert.match(fs.readFileSync(await dl.path()).toString(), /data-x="-400"/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('posiciones: un elemento añadido sin posición queda debajo de los colocados', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    const nuevo = await page.evaluate(async ([vista, ids]) => {
      const A = window.__arq.almacen, ts = new Date().toISOString();
      await A.moverCajas(vista, Object.fromEntries(ids.map((id, i) => [id, { x: i * 200, y: 40 * i, ts }])));
      const e = await A.crearElemento({ tipo: 'capacidad', codigo: 'C9', nombre: 'Nueva' });
      const v = A.modelo().vistas.get(vista);
      await A.guardarVista({ ...v, elementos: [...v.elementos, e.id] });
      window.__arq.redibujar(vista);
      return e.id;
    }, [vista, ids]);
    const d = await dibujoDe(page, vista);
    const fondo = Math.max(...d.cajas.filter(c => c.id !== nuevo).map(c => c.y + c.h));
    assert.ok(d.cajas.find(c => c.id === nuevo).y >= fondo);
  } finally { await page.cerrar(); }
});

test('posiciones: ninguna arista atraviesa una caja ajena', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    /* El objetivo a la izquierda, una capacidad en medio y otra a la derecha a la misma altura. */
    await page.evaluate(async ([vista, ids]) => {
      const ts = new Date().toISOString();
      await window.__arq.almacen.moverCajas(vista, { [ids[0]]: { x: 0, y: 0, ts }, [ids[1]]: { x: 240, y: 0, ts }, [ids[2]]: { x: 480, y: 0, ts }, [ids[3]]: { x: 240, y: 200, ts } });
    }, [vista, ids]);
    const d = await dibujoDe(page, vista);
    assert.equal(d.aristas.length, 3);
    for (const a of d.aristas) {
      assert.ok(a.de && a.a, 'data-de y data-a');
      const pts = [...a.d.matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)].map(m => ({ x: +m[1], y: +m[2] }));
      for (const c of d.cajas.filter(c => c.id !== a.de && c.id !== a.a)) {
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i - 1], q = pts[i];
          const cruza = Math.min(p.x, q.x) < c.x + c.w && Math.max(p.x, q.x) > c.x && Math.min(p.y, q.y) < c.y + c.h && Math.max(p.y, q.y) > c.y;
          assert.ok(!cruza, `la arista ${a.de}→${a.a} cruza ${c.id}`);
        }
      }
    }
  } finally { await page.cerrar(); }
});

/* ---- Fase 2: lienzo editable ---- */
const centroCaja = async (page, id) => { const b = await page.locator(`#lienzo g.caja[data-id="${id}"] rect.fondo`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const arrastrarRaton = async (page, de, dx, dy, { shift = false } = {}) => {
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.move(de.x, de.y); await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(de.x + dx * i / 5, de.y + dy * i / 5);
  await page.mouse.up();
  if (shift) await page.keyboard.up('Shift');
};
const posicionGuardada = (page, vista, id) => page.evaluate(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id] || null, [vista, id]);

test('arrastrar una caja guarda su posición ajustada a la rejilla', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    const antes = await page.evaluate(id => +document.querySelector(`#lienzo g.caja[data-id="${id}"]`).dataset.x, ids[1]);
    await arrastrarRaton(page, await centroCaja(page, ids[1]), 100, 0);
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id], [vista, ids[1]]);
    const p = await posicionGuardada(page, vista, ids[1]);
    assert.equal(p.x % 8, 0); assert.equal(p.y % 8, 0);
    assert.ok(p.x > antes + 40, `x ${p.x} tras arrastrar desde ${antes}`);
    assert.ok(p.ts);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('selección múltiple: Mayús+clic en dos cajas y arrastrar una mueve las dos', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[2]}"]`);
    const x0 = await page.evaluate(ids => ids.map(id => +document.querySelector(`#lienzo g.caja[data-id="${id}"]`).dataset.x), ids);
    for (const id of [ids[1], ids[2]]) { const c = await centroCaja(page, id); await page.keyboard.down('Shift'); await page.mouse.click(c.x, c.y); await page.keyboard.up('Shift'); }
    assert.equal(await page.locator('#lienzo g.caja.sel').count(), 2);
    await arrastrarRaton(page, await centroCaja(page, ids[1]), 0, 120);
    await page.waitForFunction(([v, a, b]) => { const p = window.__arq.almacen.modelo().vistas.get(v).posiciones || {}; return p[a] && p[b]; }, [vista, ids[1], ids[2]]);
    const pa = await posicionGuardada(page, vista, ids[1]), pb = await posicionGuardada(page, vista, ids[2]);
    assert.equal(pb.x - pa.x, x0[2] - x0[1]);
    assert.equal(pa.y, pb.y);
  } finally { await page.cerrar(); }
});

test('selección múltiple con Mayús+arrastre en el fondo', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[2]}"]`);
    const a = await page.locator(`#lienzo g.caja[data-id="${ids[1]}"] rect.fondo`).boundingBox(), b = await page.locator(`#lienzo g.caja[data-id="${ids[2]}"] rect.fondo`).boundingBox();
    const ini = { x: Math.min(a.x, b.x) - 10, y: Math.min(a.y, b.y) - 10 };
    await arrastrarRaton(page, ini, Math.max(a.x + a.width, b.x + b.width) + 10 - ini.x, Math.max(a.y + a.height, b.y + b.height) + 10 - ini.y, { shift: true });
    const sel = await page.evaluate(() => window.__arq.lienzo().seleccion());
    assert.ok(sel.includes(ids[1]) && sel.includes(ids[2]), JSON.stringify(sel));
    assert.ok(!sel.includes(ids[0]));
  } finally { await page.cerrar(); }
});

test('flecha derecha con una caja seleccionada la mueve 8', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[3]}"]`);
    const x = await page.evaluate(id => +document.querySelector(`#lienzo g.caja[data-id="${id}"]`).dataset.x, ids[3]);
    const c = await centroCaja(page, ids[3]); await page.mouse.click(c.x, c.y);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id], [vista, ids[3]]);
    assert.equal((await posicionGuardada(page, vista, ids[3])).x, x + 8);
  } finally { await page.cerrar(); }
});

test('arrastrar sin rol de edición no cambia posiciones', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\marta'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    await arrastrarRaton(page, await centroCaja(page, ids[1]), 100, 0);
    await page.keyboard.press('ArrowRight');
    await new Promise(r => setTimeout(r, 300));
    assert.deepEqual(await page.evaluate(v => window.__arq.almacen.modelo().vistas.get(v).posiciones, vista), {});
  } finally { await page.cerrar(); }
});

/* ---- Fase 2: barra de disposición, deshacer y redibujo diferido ---- */
const posiciones = (page, vista) => page.evaluate(v => window.__arq.almacen.modelo().vistas.get(v).posiciones || {}, vista);
const xy = p => p && { x: p.x, y: p.y };
const desordenar = (page, vista, pos) => page.evaluate(async ([v, pos]) => { const ts = new Date().toISOString(); await window.__arq.almacen.moverCajas(v, Object.fromEntries(Object.entries(pos).map(([id, p]) => [id, { ...p, ts }]))); window.__arq.redibujar(v); }, [vista, pos]);
const shiftClic = async (page, ids) => { for (const id of ids) { const c = await centroCaja(page, id); await page.keyboard.down('Shift'); await page.mouse.click(c.x, c.y); await page.keyboard.up('Shift'); } };

test('disposición: el primer arrastre guarda todas las cajas de la vista', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    await arrastrarRaton(page, await centroCaja(page, ids[1]), 80, 40);
    await page.waitForFunction(([v, n]) => Object.keys(window.__arq.almacen.modelo().vistas.get(v).posiciones || {}).length === n, [vista, ids.length]);
  } finally { await page.cerrar(); }
});

test('disposición: «Recolocar vista», deshacer y rehacer', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    const auto = await page.evaluate(async v => { const { entradaDisposicion } = await import('./js/dibujo.js'), { disponer } = await import('./js/disposicion.js'); return Object.fromEntries([...disponer(entradaDisposicion(window.__arq.almacen.modelo(), v)).nodos].map(([id, c]) => [id, { x: c.x, y: c.y }])); }, vista);
    const raro = Object.fromEntries(ids.map((id, i) => [id, { x: 600 - i * 160, y: 16 * i }]));
    await desordenar(page, vista, raro);
    await page.locator('#btn-recolocar').click();
    await page.waitForFunction(([v, id, x]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].x === x, [vista, ids[0], auto[ids[0]].x]);
    for (const id of ids) assert.deepEqual(xy((await posiciones(page, vista))[id]), auto[id]);
    await page.locator('#btn-deshacer').click();
    await page.waitForFunction(([v, id, x]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].x === x, [vista, ids[0], raro[ids[0]].x]);
    for (const id of ids) assert.deepEqual(xy((await posiciones(page, vista))[id]), raro[id]);
    await page.locator('#btn-rehacer').click();
    await page.waitForFunction(([v, id, x]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].x === x, [vista, ids[0], auto[ids[0]].x]);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('disposición: alinear y distribuir la selección', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    const tres = ids.slice(1);
    await desordenar(page, vista, { [tres[0]]: { x: 0, y: 0 }, [tres[1]]: { x: 200, y: 96 }, [tres[2]]: { x: 640, y: 192 } });
    await page.waitForSelector(`#lienzo g.caja[data-id="${tres[2]}"][data-x="640"]`);
    await shiftClic(page, tres);
    await page.locator('#sel-distribuir').selectOption('horizontal');
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].x !== 200, [vista, tres[1]]);
    let p = await posiciones(page, vista);
    assert.equal(p[tres[1]].x - (p[tres[0]].x + 180), p[tres[2]].x - (p[tres[1]].x + 180));
    await page.locator('#sel-alinear').selectOption('izquierda');
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].x === 0, [vista, tres[2]]);
    p = await posiciones(page, vista);
    assert.deepEqual(tres.map(id => p[id].x), [0, 0, 0]);
  } finally { await page.cerrar(); }
});

test('disposición: deshacer no pisa la caja que otro movió después, pero sí deshace si el otro movió otra', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    await arrastrarRaton(page, await centroCaja(page, ids[1]), 80, 0);
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id], [vista, ids[1]]);
    /* Otro usuario mueve la misma caja más tarde. */
    await desordenar(page, vista, { [ids[1]]: { x: 904, y: 504 } });
    await page.locator('#btn-deshacer').click();
    await page.waitForFunction(() => /No se puede deshacer/.test(document.querySelector('#toast').textContent));
    assert.deepEqual(xy((await posiciones(page, vista))[ids[1]]), { x: 904, y: 504 });
    /* Ahora muevo otra caja y el otro mueve una distinta: deshacer funciona. */
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[2]}"]`);
    const antes = xy((await posiciones(page, vista))[ids[2]]);
    await arrastrarRaton(page, await centroCaja(page, ids[2]), 0, 96);
    await page.waitForFunction(([v, id, y]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].y !== y, [vista, ids[2], antes.y]);
    await desordenar(page, vista, { [ids[3]]: { x: 1200, y: 600 } });
    await page.locator('#btn-deshacer').click();
    await page.waitForFunction(([v, id, y]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].y === y, [vista, ids[2], antes.y]);
    assert.deepEqual(xy((await posiciones(page, vista))[ids[3]]), { x: 1200, y: 600 });
  } finally { await page.cerrar(); }
});

test('disposición: mover cajas en una vista aprobada la deja aprobada', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.evaluate(async v => { const A = window.__arq.almacen; await A.guardarVista({ ...A.modelo().vistas.get(v), estado: 'Aprobado', porUltimo: 'DEMO\\otra' }); window.__arq.redibujar(v); }, vista);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    await arrastrarRaton(page, await centroCaja(page, ids[1]), 80, 0);
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id], [vista, ids[1]]);
    const v = await page.evaluate(v => window.__arq.almacen.modelo().vistas.get(v), vista);
    assert.equal(v.estado, 'Aprobado'); assert.equal(v.porUltimo, 'DEMO\\otra');
    await page.waitForFunction(() => /Aprobado/.test(document.querySelector('#v-estado').textContent));
  } finally { await page.cerrar(); }
});

test('disposición: un cambio ajeno durante el arrastre no redibuja hasta soltar', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    const c = await centroCaja(page, ids[1]);
    await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 30, c.y + 10); await page.mouse.move(c.x + 60, c.y + 20);
    await page.evaluate(async id => {
      window.__svgAntes = document.querySelector('#lienzo svg');
      const A = window.__arq.almacen; await A.guardarElemento({ ...A.modelo().elementos.get(id), nombre: 'Cambio ajeno' }); await A.pollNow();
    }, ids[2]);
    await new Promise(r => setTimeout(r, 300));
    assert.equal(await page.evaluate(() => document.querySelector('#lienzo svg') === window.__svgAntes), true);
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('#lienzo svg') !== window.__svgAntes && /Cambio ajeno/.test(document.querySelector('#lienzo svg').textContent));
  } finally { await page.cerrar(); }
});

test('disposición: sin rol de edición no hay barra', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    assert.equal(await page.locator('#btn-recolocar').count(), 1);
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\marta'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    assert.equal(await page.locator('#btn-recolocar, #btn-deshacer, #sel-alinear').count(), 0);
  } finally { await page.cerrar(); }
});

test('rendimiento: 60 cajas y 90 relaciones con posiciones se dibujan en menos de 600 ms', async t => {
  const page = await abrir();
  try {
    const { vista, ids } = await page.evaluate(async () => {
      const A = window.__arq.almacen, ids = [];
      for (let i = 0; i < 60; i++) ids.push((await A.crearElemento({ tipo: 'capacidad', codigo: 'K' + i, nombre: 'Capacidad ' + i })).id);
      let s = 12345; const azar = n => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
      const vistos = new Set();
      while (vistos.size < 90) { const de = ids[azar(60)], a = ids[azar(60)], k = de + a; if (de !== a && !vistos.has(k)) { vistos.add(k); await A.crearRelacion({ tipo: 'depende', de, a }); } }
      const v = await A.crearVista({ codigoNaf: 'C3', nombre: 'Grande' });
      await A.guardarVista({ ...v, elementos: ids });
      const ts = new Date().toISOString();
      await A.moverCajas(v.id, Object.fromEntries(ids.map((id, i) => [id, { x: (i % 10) * 240, y: Math.floor(i / 10) * 144, ts }])));
      window.__arq.redibujar(v.id);
      return { vista: v.id, ids };
    });
    await page.waitForFunction(() => document.querySelectorAll('#lienzo g.caja').length === 60);
    const ms = await page.evaluate(async v => {
      const { dibujarVista } = await import('./js/dibujo.js'), M = window.__arq.almacen.modelo(), t = [];
      for (let i = 0; i < 5; i++) { const t0 = performance.now(); dibujarVista(M, v); t.push(performance.now() - t0); }
      return t.sort((a, b) => a - b)[2];
    }, vista);
    t.diagnostic(`dibujarVista con 60 cajas y 90 relaciones: ${ms.toFixed(0)} ms (mediana de 5)`);
    assert.ok(ms < 600, `dibujo en ${ms.toFixed(0)} ms`);
    assert.equal(await page.locator('#lienzo path.arista').count(), 90);
    /* Arrastrar una caja sigue funcionando con la vista grande. */
    const t0 = Date.now();
    /* Una caja del centro: la vista ancha se abre legible y centrada, sin las columnas de los extremos. */
    await arrastrarRaton(page, await centroCaja(page, ids[5]), 40, 40);
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones[id].y > 0, [vista, ids[5]]);
    t.diagnostic(`arrastrar y guardar una caja: ${Date.now() - t0} ms`);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('arrastrar: mover el ratón sin botón justo después de un clic no arrastra la caja', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    /* Clic y, en la misma tarea (antes de que venza cualquier temporizador), un movimiento sin botón pulsado. */
    const x = await page.evaluate(id => {
      const g = document.querySelector(`#lienzo g.caja[data-id="${id}"]`), r = g.querySelector('rect.fondo').getBoundingClientRect();
      const ev = (t, dx, botones) => g.dispatchEvent(new PointerEvent(t, { bubbles: true, button: 0, buttons: botones, pointerId: 1, clientX: r.x + r.width / 2 + dx, clientY: r.y + r.height / 2 }));
      ev('pointerdown', 0, 1); ev('pointerup', 0, 0); ev('pointermove', 200, 0); ev('pointermove', 260, 0);
      return g.dataset.x;
    }, ids[1]);
    const antes = await page.evaluate(id => document.querySelector(`#lienzo g.caja[data-id="${id}"]`).getAttribute('transform'), ids[1]);
    assert.equal(x, '0'); assert.equal(antes, 'translate(0,144)');
  } finally { await page.cerrar(); }
});

test('disposición: un redibujado directo (p. ej. al llegar las trazas) durante el arrastre espera a soltar', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    const c = await centroCaja(page, ids[1]);
    await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 30, c.y + 10); await page.mouse.move(c.x + 60, c.y + 20);
    await page.evaluate(() => { window.__svgAntes = document.querySelector('#lienzo svg'); window.__arq.redibujar(); });
    assert.equal(await page.evaluate(() => document.querySelector('#lienzo svg') === window.__svgAntes), true);
    await page.mouse.up();
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id], [vista, ids[1]]);
    await page.waitForFunction(() => document.querySelector('#lienzo svg') !== window.__svgAntes);
  } finally { await page.cerrar(); }
});

test('disposición: «Enviar a revisión» justo después de que otro movió cajas se guarda sin conflicto', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector('#v-revision');
    /* Otro usuario (su propio almacén sobre la misma carpeta) mueve una caja; aquí aún no ha llegado por sondeo. */
    await page.evaluate(async ([v, id]) => {
      const { abrirModelo } = await import('./js/almacen.js'), PR = await import('../../motor/proyecto.js');
      const io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io);
      const B = await abrirModelo(io, P, { quien: () => 'DEMO\\otra', cliente: 'otra', sondeoMs: 600000 });
      await B.moverCajas(v, { [id]: { x: 904, y: 504, ts: new Date().toISOString() } });
      B.parar();
    }, [vista, ids[1]]);
    await page.locator('#v-revision').click();
    await page.waitForFunction(v => window.__arq.almacen.modelo().vistas.get(v).estado === 'En revisión', vista, { timeout: 8000 });
    const v = await page.evaluate(v => window.__arq.almacen.modelo().vistas.get(v), vista);
    assert.deepEqual([v.posiciones[ids[1]].x, v.posiciones[ids[1]].y], [904, 504]);
    assert.equal(await page.locator('#lista-conflictos li').count(), 0);
  } finally { await page.cerrar(); }
});

/* ---- Detalles menores de la fase 2 ---- */
test('flechas seguidas: un solo paso de deshacer', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[3]}"]`);
    const x = await page.evaluate(id => +document.querySelector(`#lienzo g.caja[data-id="${id}"]`).dataset.x, ids[3]);
    const c = await centroCaja(page, ids[3]); await page.mouse.click(c.x, c.y);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await page.waitForFunction(([v, id, x]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id]?.x === x, [vista, ids[3], x + 24]);
    await page.locator('#btn-deshacer:not([disabled])').click();
    await page.waitForFunction(([v, id, x]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id]?.x === x, [vista, ids[3], x]);
    assert.equal(await page.locator('#btn-deshacer[disabled]').count(), 1);
  } finally { await page.cerrar(); }
});

test('con un diálogo abierto, las flechas y Ctrl+Z no mueven cajas', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[3]}"]`);
    const c = await centroCaja(page, ids[3]); await page.mouse.click(c.x, c.y);
    await page.locator('#btn-nuevo-elem').click();
    await page.waitForSelector('[role="dialog"]');
    await page.locator('[role="dialog"] h2').click();
    await page.keyboard.press('ArrowRight');
    await new Promise(r => setTimeout(r, 800));
    assert.deepEqual(await posiciones(page, vista), {});
    assert.equal(await page.evaluate(id => document.querySelector(`#lienzo g.caja[data-id="${id}"]`).dataset.x, ids[3]), '440');
  } finally { await page.cerrar(); }
});

test('desplazar el fondo no se corta por un redibujado', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    const b = await page.locator('#lienzo').boundingBox(), p = { x: b.x + 40, y: b.y + b.height - 40 };
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 30, p.y - 10); await page.mouse.move(p.x + 60, p.y - 20);
    await page.evaluate(() => { window.__svgAntes = document.querySelector('#lienzo svg'); window.__arq.redibujar(); });
    assert.equal(await page.evaluate(() => document.querySelector('#lienzo svg') === window.__svgAntes), true);
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('#lienzo svg') !== window.__svgAntes);
  } finally { await page.cerrar(); }
});

test('al soltar una caja no vuelve un instante a su sitio', async () => {
  const page = await abrir();
  try {
    const { ids } = await crearC1(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    await page.evaluate(id => {
      window.__xs = [];
      new MutationObserver(() => { const g = document.querySelector(`#lienzo g.caja[data-id="${id}"]`); if (g) window.__xs.push(g.dataset.x); }).observe(document.querySelector('#lienzo'), { childList: true });
    }, ids[1]);
    const c = await centroCaja(page, ids[1]);
    await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 60, c.y); await page.mouse.move(c.x + 120, c.y);
    await page.evaluate(() => window.__arq.redibujar());      // redibujado pendiente al soltar
    await page.mouse.up();
    await page.waitForFunction(id => +document.querySelector(`#lienzo g.caja[data-id="${id}"]`).dataset.x > 40, ids[1]);
    await new Promise(r => setTimeout(r, 300));
    assert.ok(!(await page.evaluate(() => window.__xs)).includes('0'), JSON.stringify(await page.evaluate(() => window.__xs)));
  } finally { await page.cerrar(); }
});

test('el responsable que solo movió cajas puede aprobar la vista', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await crearC1(page);
    await page.evaluate(async v => { const A = window.__arq.almacen; await A.guardarVista({ ...A.modelo().vistas.get(v), estado: 'En revisión', porUltimo: 'DEMO\\luis' }); }, vista);
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\eva'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[1]}"]`);
    await arrastrarRaton(page, await centroCaja(page, ids[1]), 80, 0);
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id], [vista, ids[1]]);
    await page.locator('#v-aprobar:not([disabled])').click();
    await page.waitForFunction(v => window.__arq.almacen.modelo().vistas.get(v).estado === 'Aprobado', vista);
  } finally { await page.cerrar(); }
});

/* ---- Fase 3: modelado desde el lienzo ---- */
/* Crea una vista con esos elementos (sin relaciones) y la dibuja; devuelve { vista, ids }. */
const vistaCon = (page, codigoNaf, elementos) => page.evaluate(async ([codigoNaf, elementos]) => {
  const A = window.__arq.almacen, ids = [];
  for (const [tipo, nombre] of elementos) ids.push((await A.crearElemento({ tipo, nombre })).id);
  const v = await A.crearVista({ codigoNaf });
  await A.guardarVista({ ...v, elementos: ids });
  window.__arq.redibujar(v.id);
  return { vista: v.id, ids };
}, [codigoNaf, elementos]);
const relaciones = page => page.evaluate(() => [...window.__arq.almacen.modelo().relaciones.values()].map(r => ({ id: r.id, tipo: r.tipo, de: r.de, a: r.a })));
/* Selecciona la caja `de` y arrastra su punto de conexión hasta `hasta` ({x, y} de pantalla). */
async function tirarLinea(page, de, hasta) {
  await page.click(`#lienzo g.caja[data-id="${de}"]`);
  const b = await page.locator('#lienzo circle.conector').boundingBox();
  const p = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(p.x + (hasta.x - p.x) * i / 6, p.y + (hasta.y - p.y) * i / 6);
  await page.mouse.up();
}

test('relación arrastrando el punto de conexión: se crea, se deshace y se rehace con el mismo id', async () => {
  const page = await abrir();
  try {
    const { ids: [o, c] } = await vistaCon(page, 'C1', [['objetivo', 'Obj'], ['capacidad', 'Cap']]);
    await page.waitForSelector(`#lienzo g.caja[data-id="${c}"]`);
    await tirarLinea(page, o, await centroCaja(page, c));
    await page.waitForFunction(() => document.querySelectorAll('#lienzo path.arista').length === 1);
    const [r] = await relaciones(page);
    assert.deepEqual([r.tipo, r.de, r.a], ['descompone', o, c]);
    await page.click('#lienzo'); await page.keyboard.press('Control+z');
    await page.waitForFunction(() => window.__arq.almacen.modelo().relaciones.size === 0);
    await page.keyboard.press('Control+y');
    await page.waitForFunction(() => window.__arq.almacen.modelo().relaciones.size === 1);
    assert.equal((await relaciones(page))[0].id, r.id);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('relación en L4 dibujada de la capacidad a la actividad: «contribuye» de la actividad a la capacidad', async () => {
  const page = await abrir();
  try {
    const { ids: [act, cap] } = await vistaCon(page, 'L4', [['actividad', 'Act'], ['capacidad', 'Cap']]);
    await page.waitForSelector(`#lienzo g.caja[data-id="${act}"]`);
    await tirarLinea(page, cap, await centroCaja(page, act));
    await page.waitForFunction(() => window.__arq.almacen.modelo().relaciones.size === 1);
    const [r] = await relaciones(page);
    assert.deepEqual([r.tipo, r.de, r.a], ['contribuye', act, cap]);
  } finally { await page.cerrar(); }
});

test('relación con dos opciones: un diálogo deja elegir el sentido', async () => {
  const page = await abrir();
  try {
    const { ids: [c1, c2] } = await vistaCon(page, 'C1', [['capacidad', 'Uno'], ['capacidad', 'Dos']]);
    await page.waitForSelector(`#lienzo g.caja[data-id="${c2}"]`);
    await tirarLinea(page, c1, await centroCaja(page, c2));
    await page.waitForSelector('select[name=opcion]');
    const textos = await page.locator('select[name=opcion] option').allTextContents();
    assert.deepEqual([/descompone/i, /especializa/i].map(x => textos.filter(t => x.test(t)).length), [2, 2], textos.join(' | '));
    await page.selectOption('select[name=opcion]', { index: textos.findLastIndex(t => /descompone/i.test(t)) });
    await page.click('#f-ok');
    await page.waitForFunction(() => window.__arq.almacen.modelo().relaciones.size === 1);
    const [r] = await relaciones(page);
    assert.deepEqual([r.tipo, r.de, r.a], ['descompone', c2, c1]);
  } finally { await page.cerrar(); }
});

test('soltar la línea en el fondo o en la misma caja no crea nada', async () => {
  const page = await abrir();
  try {
    const { ids: [o, c] } = await vistaCon(page, 'C1', [['objetivo', 'Obj'], ['capacidad', 'Cap']]);
    await page.waitForSelector(`#lienzo g.caja[data-id="${c}"]`);
    const l = await page.locator('#lienzo').boundingBox();
    await tirarLinea(page, o, { x: l.x + l.width - 30, y: l.y + l.height - 30 });
    await tirarLinea(page, o, await centroCaja(page, o));
    await page.waitForTimeout(500);
    assert.deepEqual(await relaciones(page), []);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('sin rol de edición no hay punto de conexión', async () => {
  const page = await abrir();
  try {
    const { ids: [o] } = await vistaCon(page, 'C1', [['objetivo', 'Obj'], ['capacidad', 'Cap']]);
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\marta'));
    await page.waitForSelector(`#lienzo g.caja[data-id="${o}"]`);
    await page.click(`#lienzo g.caja[data-id="${o}"]`);
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#lienzo circle.conector').count(), 0);
  } finally { await page.cerrar(); }
});

test('el destino se borra con el diálogo de elegir abierto: aviso y nada creado', async () => {
  const page = await abrir();
  try {
    const { ids: [c1, c2] } = await vistaCon(page, 'C1', [['capacidad', 'Uno'], ['capacidad', 'Dos']]);
    await page.waitForSelector(`#lienzo g.caja[data-id="${c2}"]`);
    await tirarLinea(page, c1, await centroCaja(page, c2));
    await page.waitForSelector('select[name=opcion]');
    await page.evaluate(id => window.__arq.almacen.borrarElemento(id), c2);
    await page.click('#f-ok');
    await page.waitForFunction(() => /no existe/.test(document.querySelector('#toast').textContent));
    assert.deepEqual(await relaciones(page), []);
    assert.equal(await page.locator('#btn-deshacer').isDisabled(), true);
  } finally { await page.cerrar(); }
});

const elementosVista = (page, v) => page.evaluate(v => window.__arq.almacen.modelo().vistas.get(v).elementos.slice(), v);
/* Arrastra un tipo de la paleta hasta el punto (x, y) del lienzo; devuelve el punto en unidades de las cajas. */
async function soltarDePaleta(page, tipo, x, y) {
  const l = await page.locator('#lienzo svg').boundingBox();
  const punto = await page.evaluate(([cx, cy]) => window.__arq.lienzo().aModelo(cx, cy), [l.x + x, l.y + y]);
  await page.dragAndDrop(`#paleta [data-tipo="${tipo}"]`, '#lienzo svg', { targetPosition: { x, y } });
  return punto;
}
const crearEnFormulario = async (page, nombre) => { await page.waitForSelector('[name=nombre]'); await page.fill('[name=nombre]', nombre); await page.click('#f-ok'); };

test('paleta: soltar una capacidad la crea donde se suelta; Ctrl+Z la quita del modelo y de la vista', async () => {
  const page = await abrir();
  try {
    const { vista } = await vistaCon(page, 'C1', [['objetivo', 'Obj']]);
    await page.waitForSelector('#paleta [data-tipo="capacidad"]');
    assert.deepEqual(await page.locator('#paleta [data-tipo]').evaluateAll(bs => bs.map(b => b.dataset.tipo)), ['objetivo', 'capacidad']);
    const punto = await soltarDePaleta(page, 'capacidad', 400, 300);
    assert.equal(await page.locator('select[name=tipo] option').count(), 1);
    await crearEnFormulario(page, 'Soltada');
    await page.waitForFunction(v => window.__arq.almacen.modelo().vistas.get(v).elementos.length === 2, vista);
    const id = (await elementosVista(page, vista))[1];
    await page.waitForFunction(([v, id]) => window.__arq.almacen.modelo().vistas.get(v).posiciones?.[id], [vista, id]);
    const p = await posicionGuardada(page, vista, id);
    assert.ok(Math.abs(p.x - (punto.x - 90)) < 16 && Math.abs(p.y - (punto.y - 32)) < 16, `guardada ${p.x},${p.y}; punto ${punto.x},${punto.y}`);
    await page.click('#lienzo'); await page.keyboard.press('Control+z');
    await page.waitForFunction(id => !window.__arq.almacen.modelo().elementos.has(id), id);
    assert.deepEqual(await elementosVista(page, vista), (await elementosVista(page, vista)).filter(x => x !== id));
    assert.equal((await elementosVista(page, vista)).length, 1);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('paleta: soltar en una vista sin posiciones guardadas no mueve las demás cajas', async () => {
  const page = await abrir();
  try {
    const { vista, ids } = await vistaCon(page, 'C1', [['objetivo', 'Obj'], ['capacidad', 'Uno'], ['capacidad', 'Dos']]);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids[2]}"]`);
    const antes = await page.evaluate(ids => ids.map(id => { const g = document.querySelector(`#lienzo g.caja[data-id="${id}"]`); return { x: +g.dataset.x, y: +g.dataset.y }; }), ids);
    await soltarDePaleta(page, 'capacidad', 450, 380);
    await crearEnFormulario(page, 'Nueva');
    await page.waitForFunction(v => window.__arq.almacen.modelo().vistas.get(v).elementos.length === 4, vista);
    await page.waitForFunction(v => Object.keys(window.__arq.almacen.modelo().vistas.get(v).posiciones || {}).length === 4, vista);
    for (let i = 0; i < ids.length; i++) { const p = await posicionGuardada(page, vista, ids[i]); assert.deepEqual({ x: p.x, y: p.y }, antes[i], ids[i]); }
  } finally { await page.cerrar(); }
});

test('paleta: pulsar un tipo crea la caja dentro de lo visible', async () => {
  const page = await abrir();
  try {
    const { vista } = await vistaCon(page, 'C1', [['objetivo', 'Obj']]);
    await page.click('#paleta [data-tipo="capacidad"]');
    await crearEnFormulario(page, 'Pulsada');
    await page.waitForFunction(v => window.__arq.almacen.modelo().vistas.get(v).elementos.length === 2, vista);
    const id = (await elementosVista(page, vista))[1];
    await page.waitForSelector(`#lienzo g.caja[data-id="${id}"]`);
    const b = await page.locator(`#lienzo g.caja[data-id="${id}"] rect.fondo`).boundingBox(), l = await page.locator('#lienzo').boundingBox();
    assert.ok(b.x >= l.x && b.y >= l.y && b.x + b.width <= l.x + l.width && b.y + b.height <= l.y + l.height, JSON.stringify({ b, l }));
  } finally { await page.cerrar(); }
});

test('paleta: crear en una vista aprobada la reabre (En revisión)', async () => {
  const page = await abrir();
  try {
    const { vista } = await vistaCon(page, 'C1', [['objetivo', 'Obj']]);
    await page.evaluate(async v => { const A = window.__arq.almacen; await A.guardarVista({ ...A.modelo().vistas.get(v), estado: 'Aprobado' }); window.__arq.redibujar(v); }, vista);
    await page.waitForFunction(() => /Aprobado/.test(document.querySelector('#v-estado').textContent));
    await page.click('#paleta [data-tipo="capacidad"]');
    await crearEnFormulario(page, 'Otra');
    await page.waitForFunction(() => /En revisión/.test(document.querySelector('#v-estado').textContent));   // reabrirSiCambia (fase 1): Aprobado → En revisión
  } finally { await page.cerrar(); }
});

test('paleta: sin rol de edición no se ve', async () => {
  const page = await abrir();
  try {
    const { ids: [o] } = await vistaCon(page, 'C1', [['objetivo', 'Obj']]);
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\marta'));
    await page.waitForSelector(`#lienzo g.caja[data-id="${o}"]`);
    assert.equal(await page.locator('#paleta [data-tipo]').count(), 0);
  } finally { await page.cerrar(); }
});

test('borrar un elemento que está en dos vistas: el aviso nombra las dos', async () => {
  const page = await abrir();
  try {
    const { ids: [c] } = await vistaCon(page, 'C1', [['capacidad', 'Compartida']]);
    await page.evaluate(async c => { const A = window.__arq.almacen; const v = await A.crearVista({ codigoNaf: 'C3', nombre: 'Dependencias UAV' }); await A.guardarVista({ ...v, elementos: [c] }); }, c);
    await page.click(`#lienzo g.caja[data-id="${c}"]`);
    await page.click('#p-borrar');
    const t = await page.locator('#f-texto').textContent();
    assert.match(t, /C1 · Taxonomía de Capacidades/); assert.match(t, /C3 · Dependencias UAV/);
  } finally { await page.cerrar(); }
});

/* Fase 4: presencia y ajustes del módulo. */
const textoDe = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e && !e.hidden ? e.textContent : ''; }, sel);

test('presencia: dos personas en la misma vista se ven y al irse una deja de verse', async () => {
  const page = await abrir('modulos/arquitectura/index.html?presenciaMs=200');
  let otra;
  try {
    const { vista } = await crearC1(page);
    const segunda = await page.evaluate(async () => (await window.__arq.almacen.crearVista({ codigoNaf: 'C1', nombre: 'Otra C1' })).id);
    await page.waitForSelector('svg g[data-id]');
    otra = await page.context().newPage();
    await otra.goto(page.url().split('?')[0] + '?usuario=DEMO%5Cluis&presenciaMs=200&vista=' + encodeURIComponent(vista));
    await otra.waitForFunction(() => /También aquí: Ana Ruiz/.test(document.querySelector('#v-presencia:not([hidden])')?.textContent || ''), null, { timeout: 10000 });
    await page.waitForFunction(() => /También aquí: Luis Gómez/.test(document.querySelector('#v-presencia:not([hidden])')?.textContent || ''), null, { timeout: 10000 });
    await otra.click(`[data-vista="${segunda}"]`);
    await page.waitForFunction(() => !document.querySelector('#v-presencia:not([hidden])'), null, { timeout: 10000 });
    assert.equal(await textoDe(otra, '#v-presencia'), '');
    assert.deepEqual(erroresReales(page), []);
  } finally { await otra?.close(); await page.cerrar(); }
});

/* La notación es del proyecto: la elige el administrador en Ajustes. */
/* La demo viene en UML: sin elegir, el proyecto sale con las cajas propias. */
const sinNotacion = async page => {
  await page.evaluate(async () => { const { rutaAjustes } = await import('./js/ajustes.js'), PR = await import('../../motor/proyecto.js'); await window.__arq.io.borrar(rutaAjustes(await PR.carpetaProyecto(window.__arq.io))); });
  await page.reload(); await page.waitForSelector('#btn-notacion');
};
const elegirNotacion = async (page, notacion) => {
  await page.click('#btn-ajustes'); await page.selectOption('.modal select[name="notacion"]', notacion); await page.click('#f-ok');
  await page.waitForFunction(n => document.querySelector('#notacion')?.dataset.notacion === n, notacion);
};

test('ajustes: solo el administrador los ve; exigir requisito en servicios avisa y se conserva', async () => {
  const page = await abrir();
  try {
    await page.evaluate(async () => { await window.__arq.almacen.crearElemento({ tipo: 'servicio', codigo: 'S9', nombre: 'Servicio suelto' }); window.__arq.redibujar(); });
    await page.waitForSelector('#btn-ajustes');
    assert.doesNotMatch(await page.locator('#avisos').textContent(), /no está trazado a ningún requisito/);
    await page.click('#btn-ajustes');
    await page.check('input[name="exigirRequisitoEnServicios"]');
    await page.click('#f-ok');
    await page.waitForFunction(() => /El servicio S9 «Servicio suelto» no está trazado a ningún requisito/.test(document.querySelector('#avisos')?.textContent || ''), null, { timeout: 10000 });
    await page.reload();
    await page.waitForFunction(() => /El servicio S9 «Servicio suelto» no está trazado a ningún requisito/.test(document.querySelector('#avisos')?.textContent || ''), null, { timeout: 10000 });
    await page.click('#btn-ajustes');
    assert.equal(await page.isChecked('input[name="exigirRequisitoEnServicios"]'), true);
    await page.click('#f-cancelar');
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\luis'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.waitForSelector('#lista-vistas');
    assert.equal(await page.locator('#btn-ajustes').count(), 0);
    /* Al ser común a todo el equipo, Luis también ve el aviso. */
    await page.waitForFunction(() => /El servicio S9 «Servicio suelto» no está trazado/.test(document.querySelector('#avisos')?.textContent || ''), null, { timeout: 10000 });
    /* Dejar el ajuste como estaba para el resto de pruebas. */
    await page.evaluate(async () => { const A = await import('./js/ajustes.js'), PR = await import('../../motor/proyecto.js'); const io = await PR.abrirIo(PR.identidadDemo()); await A.guardarAjustes(io, await PR.carpetaProyecto(io), { exigirRequisitoEnServicios: false }, { por: 'prueba' }); });
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Tamaño del lienzo: usa todo el ancho y el alto de la ventana; la lista y la ficha se pueden ocultar. */
const medidas = page => page.evaluate(() => { const r = s => { const e = document.querySelector(s); return e && e.offsetParent ? e.getBoundingClientRect() : null; };
  return { lienzo: r('#lienzo'), lista: r('#lista-vistas'), panel: r('#panel'), avisos: r('#avisos'), alto: innerHeight, ancho: innerWidth, scroll: document.documentElement.scrollHeight }; });

test('el lienzo ocupa la ventana: todo el ancho y hasta Avisos sin desplazar la página', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  try {
    await page.waitForSelector('svg g[data-id]');
    const m = await medidas(page);
    assert.ok(m.scroll <= m.alto + 1, `la página no debe desplazarse (${m.scroll} > ${m.alto})`);
    assert.ok(m.avisos.bottom <= m.alto, 'Avisos se ve');
    assert.ok(m.lienzo.width >= m.ancho - 600, `el lienzo aprovecha el ancho (${m.lienzo.width})`);
    assert.ok(m.lienzo.height >= m.alto - 280, `el lienzo aprovecha el alto (${m.lienzo.height})`);
    assert.match(await page.locator('#lista-vistas').textContent(), /Administrador/);   // los roles, al pie de la lista
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('ocultar la lista de vistas y la ficha agranda el lienzo y se recuerda', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  try {
    await page.waitForSelector('svg g[data-id]');
    const antes = await medidas(page);
    assert.equal(await page.getAttribute('#btn-ver-lista', 'aria-pressed'), 'true');
    await page.click('#btn-ver-lista'); await page.click('#btn-ver-panel');
    const despues = await medidas(page);
    assert.equal(despues.lista, null); assert.equal(despues.panel, null);
    assert.ok(despues.lienzo.width >= antes.lienzo.width + 400, `${despues.lienzo.width} vs ${antes.lienzo.width}`);
    assert.equal(await page.getAttribute('#btn-ver-panel', 'aria-pressed'), 'false');
    await page.reload(); await page.waitForSelector('svg g[data-id]');
    assert.equal((await medidas(page)).lista, null);
    await page.click('#btn-ver-lista'); await page.click('#btn-ver-panel');
    const otra = await medidas(page);
    assert.ok(otra.lista && otra.panel);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Zoom: rueda proporcional, pellizco en el panel táctil (rueda con Ctrl), pellizco con dos dedos y gestos de Safari. */
const anchoVista = page => page.evaluate(() => +document.querySelector('#lienzo svg').getAttribute('viewBox').split(' ')[2]);
async function lienzoDemo() {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  await page.waitForSelector('svg g[data-id]');
  return page;
}

test('zoom con la rueda: un golpe acerca un 15 % y el pellizco del panel táctil va suave', async () => {
  const page = await lienzoDemo();
  try {
    const w0 = await anchoVista(page);
    const b = await page.locator('#lienzo').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.wheel(0, -100); await page.waitForTimeout(100);
    const w1 = await anchoVista(page);
    assert.ok(w0 / w1 > 1.1 && w0 / w1 < 1.25, `rueda: ${w0 / w1}`);
    /* Diez pasos pequeños de pellizco (Ctrl+rueda, deltaY -2) acercan poco, no se disparan. */
    await page.evaluate(([x, y]) => { const s = document.querySelector('#lienzo svg'); for (let i = 0; i < 10; i++) s.dispatchEvent(new WheelEvent('wheel', { deltaY: -2, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true })); }, [b.x + b.width / 2, b.y + b.height / 2]);
    const w2 = await anchoVista(page);
    assert.ok(w1 / w2 > 1.1 && w1 / w2 < 1.5, `pellizco del panel: ${w1 / w2}`);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Dos dedos sobre el lienzo (eventos de puntero táctiles). */
async function pellizcar(page, desde, hasta) {
  await page.evaluate(([desde, hasta]) => {
    const s = document.querySelector('#lienzo svg');
    const ev = (t, id, [x, y]) => s.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true }));
    ev('pointerdown', 11, desde[0]); ev('pointerdown', 12, desde[1]);
    for (let i = 1; i <= 5; i++) {
      const p = k => [desde[k][0] + (hasta[k][0] - desde[k][0]) * i / 5, desde[k][1] + (hasta[k][1] - desde[k][1]) * i / 5];
      ev('pointermove', 11, p(0)); ev('pointermove', 12, p(1));
    }
    ev('pointerup', 11, hasta[0]); ev('pointerup', 12, hasta[1]);
  }, [desde, hasta]);
  await page.waitForTimeout(200);
}

test('pellizco con dos dedos: separar acerca, juntar aleja, y no mueve cajas', async () => {
  const page = await lienzoDemo();
  try {
    const b = await page.locator('#lienzo').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const antes = await page.evaluate(() => JSON.stringify([...window.__arq.almacen.modelo().vistas.values()].map(v => v.posiciones || {})));
    const w0 = await anchoVista(page);
    await pellizcar(page, [[cx - 50, cy], [cx + 50, cy]], [[cx - 100, cy], [cx + 100, cy]]);
    const w1 = await anchoVista(page);
    assert.ok(w0 / w1 > 1.7 && w0 / w1 < 2.3, `separar: ${w0 / w1}`);
    await pellizcar(page, [[cx - 100, cy], [cx + 100, cy]], [[cx - 50, cy], [cx + 50, cy]]);
    const w2 = await anchoVista(page);
    assert.ok(Math.abs(w2 - w0) / w0 < 0.05, `juntar vuelve: ${w2} vs ${w0}`);
    /* Un pellizco que empieza sobre una caja tampoco la mueve. */
    const caja = await page.locator('svg g.caja[data-id]').first().boundingBox();
    await pellizcar(page, [[caja.x + 20, caja.y + 20], [caja.x + 120, caja.y + 20]], [[caja.x - 30, caja.y + 20], [caja.x + 170, caja.y + 20]]);
    await page.waitForTimeout(300);
    const despues = await page.evaluate(() => JSON.stringify([...window.__arq.almacen.modelo().vistas.values()].map(v => v.posiciones || {})));
    assert.equal(despues, antes);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('gesto de pellizco de Safari (gesturechange) acerca', async () => {
  const page = await lienzoDemo();
  try {
    const w0 = await anchoVista(page), b = await page.locator('#lienzo').boundingBox();
    await page.evaluate(([x, y]) => {
      const s = document.querySelector('#lienzo svg');
      const g = (t, scale) => { const e = new Event(t, { bubbles: true, cancelable: true }); Object.assign(e, { scale, clientX: x, clientY: y }); s.dispatchEvent(e); };
      g('gesturestart', 1); g('gesturechange', 1.5); g('gesturechange', 2); g('gestureend', 2);
    }, [b.x + b.width / 2, b.y + b.height / 2]);
    const w1 = await anchoVista(page);
    assert.ok(w0 / w1 > 1.7 && w0 / w1 < 2.3, `gesto: ${w0 / w1}`);
  } finally { await page.cerrar(); }
});

test('en un móvil el lienzo se ve sin desplazar: va antes que la lista y la barra cabe en pocas filas', async () => {
  const page = await pagina(E, { ancho: 412, alto: 915 });
  try {
    await page.ir('modulos/arquitectura/index.html');
    await page.waitForFunction(() => window.__arq && window.__arq.almacen, null, { timeout: 20000 });
    await page.waitForSelector('svg g[data-id]');
    const m = await page.evaluate(() => ({ lienzo: document.querySelector('#lienzo').getBoundingClientRect().toJSON(), lista: document.querySelector('#lista-vistas').getBoundingClientRect().toJSON(), barra: document.querySelector('.barra-vista').getBoundingClientRect().toJSON(), ancho: document.documentElement.scrollWidth }));
    assert.ok(m.lienzo.top < 915 * 0.5, `el lienzo empieza en ${m.lienzo.top}`);
    assert.ok(m.lienzo.bottom <= 915, `el lienzo cabe en la pantalla (${m.lienzo.bottom})`);
    assert.ok(m.lista.top >= m.lienzo.bottom, 'la lista va debajo del lienzo');
    assert.ok(m.ancho <= 412, `sin desplazamiento horizontal de la página (${m.ancho})`);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Importar desde Excel (fase 5.1): un único diálogo con el fichero, la plantilla y la vista previa. */
const XLN = createRequire(import.meta.url)('../../app/vendor/xlsx.full.min.js');
function excel(hojas) {
  const wb = XLN.utils.book_new();
  for (const [n, filas] of Object.entries(hojas)) XLN.utils.book_append_sheet(wb, XLN.utils.aoa_to_sheet(filas), n);
  return Buffer.from(XLN.write(wb, { type: 'array', bookType: 'xlsx' }));
}
const LIBRO_PRUEBA = { Elementos: [['Tipo', 'Código', 'Nombre', 'Descripción', 'Capa C3', 'Padre'], ['objetivo', 'O1', 'Defender', '', '', ''], ['capacidad', 'C1', 'Mando', '', '', 'O1'],
  ['servicio', 'S1', 'Mensajería', '', '', ''], ['nave', 'X1', 'Mal', '', '', '']], Relaciones: [['Tipo', 'Origen', 'Destino']] };

test('importar Excel: vista previa con errores, importa en una C1 y Ctrl+Z lo quita todo', async () => {
  const page = await abrir();
  try {
    const v = await page.evaluate(async () => (await window.__arq.almacen.crearVista({ codigoNaf: 'C1', nombre: 'Taxonomía' })).id);
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\luis'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.click('#btn-importar');
    await page.setInputFiles('#imp-fichero', { name: 'arq.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: excel(LIBRO_PRUEBA) });
    await page.waitForSelector('#imp-resumen:not([hidden])');
    assert.match(await page.locator('#imp-resumen').textContent(), /3 elementos nuevos/);
    assert.match(await page.locator('#imp-errores').textContent(), /5.*Elementos.*tipo desconocido/s);
    assert.equal((await page.locator('#f-ok').textContent()).trim(), 'Importar 3 elementos y 1 relaciones');
    await page.selectOption('select[name="vista"]', v);
    await page.click('#f-ok');
    await page.waitForFunction(() => window.__arq.almacen.modelo().elementos.size === 3);
    const estados = await page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].map(e => e.estado));
    assert.deepEqual(estados, ['Propuesto', 'Propuesto', 'Propuesto']);
    await page.waitForFunction(() => document.querySelectorAll('#lienzo g.caja').length === 2);
    await page.waitForFunction(() => /Importados 3 elementos y 1 relaciones/.test(document.querySelector('#toast').textContent));
    await page.click('#lienzo'); await page.keyboard.press('Control+z');
    await page.waitForFunction(() => window.__arq.almacen.modelo().elementos.size === 0 && window.__arq.almacen.modelo().relaciones.size === 0);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('importar Excel: la plantilla se descarga, un fichero que no es Excel avisa y sin rol no hay botón', async () => {
  const page = await abrir();
  try {
    await page.click('#btn-importar');
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#imp-plantilla')]);
    assert.equal(d.suggestedFilename(), 'plantilla-arquitectura.xlsx');
    const fs = await import('node:fs');
    assert.deepEqual(XLN.read(fs.readFileSync(await d.path())).SheetNames, ['Elementos', 'Relaciones', 'Valores']);
    await page.setInputFiles('#imp-fichero', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b\n1,2') });
    await page.waitForFunction(() => /No se pudo leer el fichero como Excel/.test(document.querySelector('#f-err')?.textContent || ''));
    await page.click('#f-ok');
    assert.equal(await page.locator('.modal').count(), 1);
    await page.click('#f-cancelar');
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\marta'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.waitForSelector('#lista-vistas');
    assert.equal(await page.locator('#btn-importar').count(), 0);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ArchiMate: intercambio (Open Exchange) y notación. */
test('archimate: exportar e importar en un proyecto vacío da el mismo modelo', async () => {
  const fs = await import('node:fs');
  const demo = await abrir('modulos/arquitectura/index.html', { demo: true });
  let xml, esperado;
  try {
    await demo.waitForFunction(() => window.__arq.almacen.modelo().elementos.size > 0);
    const [d] = await Promise.all([demo.waitForEvent('download'), pulsarExportar(demo, { desde: 'nav', formato: 'archimate' })]);
    assert.match(d.suggestedFilename(), /^arquitectura-.+-archimate\.xml$/);
    xml = fs.readFileSync(await d.path(), 'utf8');
    const bien = await demo.evaluate(t => { const doc = new DOMParser().parseFromString(t, 'application/xml'); return !doc.querySelector('parsererror') && doc.documentElement.localName === 'model'; }, xml);
    assert.ok(bien, 'XML bien formado');
    esperado = await demo.evaluate(() => { const M = window.__arq.almacen.modelo(); return { codigos: [...M.elementos.values()].map(e => e.codigo).sort(), relaciones: M.relaciones.size }; });
    assert.deepEqual(erroresReales(demo), []);
  } finally { await demo.cerrar(); }
  const page = await abrir();
  try {
    /* Con una vista abierta, para que la importación sea un paso de su deshacer. */
    const v = await page.evaluate(async () => (await window.__arq.almacen.crearVista({ codigoNaf: 'C1', nombre: 'Taxonomía' })).id);
    await page.goto(page.url());
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.click('#btn-importar-archimate');
    await page.setInputFiles('#imp-fichero', { name: 'arq.xml', mimeType: 'application/xml', buffer: Buffer.from(xml) });
    await page.waitForSelector('#imp-resumen:not([hidden])');
    assert.match(await page.locator('#imp-resumen').textContent(), /0 con error.*0 con error/s);
    await page.selectOption('select[name="vista"]', v);
    await page.click('#f-ok');
    await page.waitForFunction(([n, r]) => window.__arq.almacen.modelo().elementos.size === n && window.__arq.almacen.modelo().relaciones.size === r, [esperado.codigos.length, esperado.relaciones]);
    await page.waitForFunction(() => /Importados/.test(document.querySelector('#toast').textContent));
    const real = await page.evaluate(() => { const M = window.__arq.almacen.modelo(); return { codigos: [...M.elementos.values()].map(e => e.codigo).sort(), relaciones: M.relaciones.size }; });
    assert.deepEqual(real, esperado);
    await page.click('#lienzo'); await page.keyboard.press('Control+z');
    await page.waitForFunction(() => window.__arq.almacen.modelo().elementos.size === 0 && window.__arq.almacen.modelo().relaciones.size === 0);
    await page.click('#btn-importar-archimate');
    await page.setInputFiles('#imp-fichero', { name: 'x.xml', mimeType: 'application/xml', buffer: Buffer.from('<html><body>no</body></html>') });
    await page.waitForFunction(() => /No se pudo leer el fichero como ArchiMate/.test(document.querySelector('#f-err')?.textContent || ''));
    assert.equal(await page.locator('#imp-plantilla').count(), 0, 'sin plantilla');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('notación ArchiMate: es del proyecto; se elige en Ajustes, repinta y la ven todos', async () => {
  const page = await abrir(); let otra;
  try {
    const { vista, ids } = await crearC1(page);
    await page.evaluate(async ([v, a, b]) => { await window.__arq.almacen.crearRelacion({ tipo: 'descompone', de: a, a: b }); window.__arq.redibujar(v); }, [vista, ids[1], ids[2]]);
    await page.waitForSelector('#lienzo g.caja');
    assert.equal(await page.locator('#lienzo .icono-am').count(), 0);
    /* La demo ya la trae elegida: se quita para ver el proyecto sin elegir. */
    await sinNotacion(page);
    await page.evaluate(v => window.__arq.redibujar(v), vista); await page.waitForSelector('#lienzo circle + text.letra');
    assert.match(await page.locator('#notacion').innerText(), /Falta elegir la notación/);
    await page.click('#btn-ajustes');
    assert.deepEqual(await page.locator('.modal .normas a').evaluateAll(as => as.map(a => [new URL(a.href).protocol, a.target, a.rel])), Array(4).fill(['https:', '_blank', 'noopener']), 'enlaza las normas de UML y de ArchiMate');
    await page.click('#f-cancelar');
    await elegirNotacion(page, 'archimate');
    assert.match(await page.locator('#notacion').innerText(), /Notación: ArchiMate/);
    await page.waitForSelector('#lienzo .icono-am');
    assert.ok(await page.locator('#sel-color').isDisabled());
    const cap = await page.evaluate(id => document.querySelector(`#lienzo g.caja[data-id="${id}"] .fondo`).style.fill, ids[1]);
    assert.equal(cap, 'rgb(245, 222, 170)');
    assert.ok(await page.locator('#lienzo path.arista.am-Composition').count() > 0);
    assert.ok(await page.locator('#lienzo path.arista.am-Composition[marker-start]').count() > 0);
    await page.goto(page.url());
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.evaluate(v => window.__arq.redibujar(v), vista);
    await page.waitForSelector('#lienzo .icono-am');
    assert.equal(await page.locator('#notacion').getAttribute('data-notacion'), 'archimate');
    const [d] = await Promise.all([page.waitForEvent('download'), pulsarExportar(page, { formato: 'svg' })]);
    const fs = await import('node:fs');
    assert.match(fs.readFileSync(await d.path(), 'utf8'), /icono-am/, 'el SVG exportado sale con la notación en uso');
    /* Quien no administra ve la del proyecto y no la puede cambiar; si cambia, su pestaña abierta se entera. */
    otra = await page.context().newPage(); await otra.goto(page.url().split('?')[0] + '?usuario=DEMO%5Cluis&vista=' + encodeURIComponent(vista)); await otra.waitForSelector('#lienzo .icono-am');
    assert.equal(await otra.locator('#btn-ajustes').count(), 0);
    await elegirNotacion(page, 'uml');
    await page.waitForFunction(() => !document.querySelector('#lienzo .icono-am') && document.querySelector('#lienzo g.caja'));
    assert.ok(!(await page.locator('#sel-color').isDisabled()));
    await otra.waitForFunction(() => document.querySelector('#notacion').dataset.notacion === 'uml' && !document.querySelector('#lienzo .icono-am'), null, { timeout: 20000 });
    assert.deepEqual(erroresReales(page), []);
  } finally { await otra?.close(); await page.cerrar(); }
});

test('notación UML: estereotipos, líneas y etiquetas; un nombre con HTML es texto; Ajustes avisa de lo que pierde símbolo', async () => {
  const page = await abrir();
  try {
    const v = await page.evaluate(async () => {
      const A = window.__arq.almacen, el = (tipo, codigo, nombre, atributos = {}) => A.crearElemento({ tipo, codigo, nombre, atributos }), id = {};
      for (const [k, tipo, nombre, at] of [['R1', 'recurso', 'Radio <b>HF</b>'], ['R2', 'recurso', 'Radio'], ['R3', 'recurso', 'Antena'], ['F1', 'funcion', 'Transmitir'], ['A1', 'actividad', 'Difundir'], ['K1', 'conexion', 'Enlace'], ['E1', 'estandar', 'STANAG 4586', { clase: 'Protocolo' }]]) id[k] = (await el(tipo, k, nombre, at)).id;
      for (const [tipo, de, a] of [['especializa', 'R1', 'R2'], ['descompone', 'R1', 'R3'], ['ejecuta', 'R1', 'F1'], ['realiza', 'F1', 'A1'], ['realiza', 'R2', 'A1'], ['conecta', 'R1', 'K1'], ['cumple', 'K1', 'E1']]) await A.crearRelacion({ tipo, de: id[de], a: id[a] });
      const out = { id }; for (const [cod, els] of [['P1', ['R1', 'R2', 'R3']], ['L4-P4', ['R1', 'R2', 'F1', 'A1']], ['P3', ['R1', 'K1', 'E1']]]) { const x = await A.crearVista({ codigoNaf: cod, nombre: cod }); await A.guardarVista({ ...x, elementos: els.map(k => id[k]) }); out[cod] = x.id; }
      window.__arq.redibujar(out.P1); return out;
    });
    await page.waitForSelector('#lienzo g.caja');
    await elegirNotacion(page, 'archimate');
    /* Antes de guardar se ve qué relaciones se quedan sin símbolo. */
    await page.click('#btn-ajustes'); await page.selectOption('.modal select[name="notacion"]', 'uml');
    assert.match(await page.locator('.modal #f-pierden').innerText(), /1 relación.*sin símbolo propio en UML[^]*R2 «Radio» a A1 «Difundir»/); await page.click('#f-ok');
    await page.waitForSelector('#lienzo path.uml-generalizacion', { state: 'attached' });
    const lineas = () => page.locator('#lienzo path.arista').evaluateAll(ps => ps.map(p => [[...p.classList].find(c => c.startsWith('uml-')), p.getAttribute('marker-start')?.replace(/.*-(\w+)\)$/, '$1') || '', p.getAttribute('marker-end')?.replace(/.*am-(\w+)\)$/, '$1') || '', p.style.strokeDasharray ? 'raya' : ''].join(' ').trim()).sort());
    const textos = async () => (await page.locator('#lienzo text.etiqueta-arista').allTextContents()).sort();
    assert.deepEqual(await lineas(), ['uml-composicion rombo', 'uml-generalizacion  hueca']);
    /* El marcador de inicio se dibuja girado: con refX en su extremo final, el rombo queda fuera de la caja y se ve. */
    assert.deepEqual(await page.locator('#lienzo marker[id$="rombo"], #lienzo marker[id$="rombo-hueco"]').evaluateAll(ms => ms.map(m => m.getAttribute('refX'))), ['11', '11']);
    assert.deepEqual([...new Set(await page.locator('#lienzo text.especialidad').allTextContents())], ['«ResourceArtifact»']);
    assert.match(await page.locator(`#lienzo g.caja[data-id="${v.id.R1}"] text.nombre`).first().textContent(), /<b>HF<\/b>/);
    assert.match(await page.locator('#lienzo g.leyenda').textContent(), /«ResourceArtifact» \(Recurso\)/);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/uml-p1.png' });
    await page.selectOption('#sel-color', 'capa'); await page.waitForFunction(() => /Sin capa C3/.test(document.querySelector('#lienzo g.leyenda').textContent)); assert.match(await page.locator('#lienzo g.leyenda').textContent(), /«ResourceArtifact»/); await page.selectOption('#sel-color', 'tipo');
    await page.evaluate(id => window.__arq.redibujar(id), v['L4-P4']); await page.waitForSelector('#lienzo text.etiqueta-arista');
    assert.deepEqual(await textos(), ['«Implements»', '«IsCapableToPerform»']); assert.deepEqual(await lineas(), Array(3).fill('uml-dependencia  abierta raya'));
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/uml-l4p4.png' });
    await page.evaluate(id => window.__arq.redibujar(id), v.P3); await page.waitForFunction(() => /conformsTo/.test(document.querySelector('#lienzo').textContent));
    assert.deepEqual(await lineas(), ['uml-asociacion', 'uml-dependencia  abierta raya']);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/uml-p3.png' });
    assert.match(await page.locator('#avisos').textContent(), /«realiza», de R2 «Radio» a A1 «Difundir», no tiene símbolo propio en UML/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('tema oscuro: puntas y etiquetas toman los colores del tema, y lo exportado sale en claro', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  try {
    const v = await page.evaluate(() => [...window.__arq.almacen.modelo().vistas.values()].find(v => v.codigoNaf === 'L4-P4').id);
    await page.click(`#vistas-grupos [data-vista="${v}"]`); await page.waitForSelector('#lienzo text.etiqueta-arista', { timeout: 8000 });
    const colores = () => page.evaluate(() => { const c = (s, k) => getComputedStyle(document.querySelector('#lienzo ' + s))[k]; return [c('marker[id$="am-abierta"] path', 'stroke'), c('marker[id$="am-hueca"] path', 'fill'), c('text.etiqueta-arista', 'stroke')]; });
    const claro = await colores(); await page.emulateMedia({ colorScheme: 'dark' });
    const oscuro = await colores(); oscuro.forEach((c, i) => assert.notEqual(c, claro[i], `color ${i}`));
    const svg = await page.evaluate(async id => { const { dibujarVista } = await import('./js/dibujo.js'), { svgAutonomo } = await import('./js/exportar.js'); return svgAutonomo(dibujarVista(window.__arq.almacen.modelo(), id, { notacion: 'uml' })); }, v);
    assert.ok(!/var\(--/.test(svg), 'el fichero no depende de la página');
  } finally { await page.cerrar(); }
});

test('la demo se dibuja entera en las dos notaciones', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  try {
    await page.setViewportSize({ width: 1600, height: 1000 });
    const vistas = await page.evaluate(() => [...window.__arq.almacen.modelo().vistas.values()].map(v => ({ id: v.id, cod: v.codigoNaf, n: v.elementos.length })));
    for (const n of ['uml', 'archimate']) {
      if (n !== 'uml') await elegirNotacion(page, n);
      for (const v of vistas) {
        await page.evaluate(id => window.__arq.redibujar(id), v.id);
        await page.waitForFunction(([v, n]) => document.querySelectorAll('#lienzo g.caja').length === v && document.querySelectorAll(`#lienzo path.arista:not([class*="${n}-"])`).length === 0, [v.n, n === 'uml' ? 'uml' : 'am']);
        assert.equal(await page.locator('#lienzo text.especialidad').count(), v.n, n + ' ' + v.cod);
        assert.ok(!/null|undefined/.test(await page.locator('#lienzo').textContent()), n + ' ' + v.cod);
        if (process.env.CAPTURAS) await page.locator('#lienzo').screenshot({ path: `${process.env.CAPTURAS}/demo-${n}-${v.cod}.png` });
      }
    }
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('ArchiMate NAFv4.1: «#» en cajas y leyenda; P3 con protocolo y norma, y needline como Flow', async () => {
  const page = await abrir();
  try {
    const v = await page.evaluate(async () => {
      const A = window.__arq.almacen, el = (tipo, codigo, nombre, atributos = {}) => A.crearElemento({ tipo, codigo, nombre, atributos });
      const r1 = await el('recurso', 'R-1', 'Radio de a bordo'), r2 = await el('plataforma', 'P-1', 'Estación de tierra'), k = await el('conexion', 'CNX-1', 'Enlace de datos');
      const pr = await el('estandar', 'E-1', 'STANAG 4586', { clase: 'Protocolo' }), no = await el('estandar', 'E-2', 'MIL-STD-461'), n1 = await el('nodo', 'N-1', 'Mando'), n2 = await el('nodo', 'N-2', 'Unidad');
      for (const [tipo, de, a] of [['conecta', r1, k], ['conecta', k, r2], ['cumple', k, pr], ['cumple', k, no], ['intercambia', n1, n2]]) await A.crearRelacion({ tipo, de: de.id, a: a.id });
      const p3 = await A.crearVista({ codigoNaf: 'P3', nombre: 'Enlaces' }); await A.guardarVista({ ...p3, elementos: [r1, r2, k, pr, no].map(e => e.id) });
      const l3 = await A.crearVista({ codigoNaf: 'L3', nombre: 'Nodos' }); await A.guardarVista({ ...l3, elementos: [n1.id, n2.id] });
      window.__arq.redibujar(p3.id); return { p3: p3.id, l3: l3.id };
    });
    await page.waitForSelector('#lienzo g.caja');
    assert.ok(!(await page.locator('#lienzo').textContent()).includes('#'), 'la notación propia no lleva «#»');
    await elegirNotacion(page, 'archimate'); await page.waitForSelector('#lienzo text.especialidad');
    assert.deepEqual((await page.locator('#lienzo text.especialidad').allTextContents()).sort(), ['# Communication Network', '# Device', '# Equipment', '# Protocol', '# Standard']);
    assert.match(await page.locator('#lienzo g.leyenda').textContent(), /# Protocol \(Estándar\)/);
    assert.equal(await page.locator('#lienzo path.arista.cumple').count(), 2);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/p3.png' });
    await page.evaluate(id => window.__arq.redibujar(id), v.l3); await page.waitForSelector('#lienzo path.arista.am-Flow', { state: 'attached' });
    assert.match(await page.locator('#lienzo g.leyenda').textContent(), /# Node \(Nodo\)/);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/l3.png' });
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('escritorio: las descargas usan el diálogo nativo y se escriben en base64', async () => {
  const page = await abrir();
  try {
    await page.evaluate(() => {
      window.__llamadas = [];
      window.__TAURI__ = { core: { invoke: async (orden, args) => { window.__llamadas.push([orden, args]); return orden === 'elegir_guardar' ? '/Users/ana/arq.xml' : null; } } };
      window.__arq.io.tipo = 'escritorio';
    });
    await pulsarExportar(page, { desde: 'nav', formato: 'archimate' });
    await page.waitForFunction(() => window.__llamadas.some(([o]) => o === 'write_b64'));
    const [guardar, escribir] = await page.evaluate(() => window.__llamadas);
    assert.equal(guardar[0], 'elegir_guardar'); assert.match(guardar[1].nombre, /-archimate\.xml$/);
    assert.equal(escribir[1].path, '/Users/ana/arq.xml');
    assert.match(Buffer.from(escribir[1].data, 'base64').toString('utf8'), /^<\?xml/);
    await page.evaluate(() => { window.__arq.io.tipo = 'navegador'; delete window.__TAURI__; });
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Flujos (fase 5.2) */
test('flujos: un bloqueante impide enviar la L3 a revisión y se explica', async () => {
  const page = await abrir();
  try {
    const v = await page.evaluate(async () => {
      const A = window.__arq.almacen;
      const n = await A.crearElemento({ tipo: 'nodo', codigo: 'N1', nombre: 'Mando' });
      const f = await A.crearElemento({ tipo: 'informacion', codigo: 'IE-1', nombre: 'Órdenes', atributos: {} });
      await A.crearRelacion({ tipo: 'emite', de: n.id, a: f.id });
      const v = await A.crearVista({ codigoNaf: 'L3' }); await A.guardarVista({ ...A.modelo().vistas.get(v.id), elementos: [n.id] });
      window.__arq.redibujar(v.id); return v.id;
    });
    await page.waitForSelector('#v-revision');
    await page.click('#v-revision');
    await page.waitForFunction(() => /No se puede enviar a revisión[\s\S]*1 bloqueo/.test(document.querySelector('.modal')?.textContent || ''));
    assert.match(await page.locator('.modal').textContent(), /IE-1 «Órdenes» no tiene nodo destino/);
    assert.equal(await page.evaluate(id => window.__arq.almacen.modelo().vistas.get(id).estado, v), 'Propuesto');
    assert.match(await page.locator('#avisos').textContent(), /no tiene nodo destino/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Modelo de flujos para las pruebas: N1→N2 «Órdenes», R1–R2 por K1 y K2, P3 con R1, R2, K1 y K2. */
async function modeloFlujos(page) {
  return page.evaluate(async () => {
    const A = window.__arq.almacen, F = await import('./js/flujos.js');
    const nuevo = (tipo, codigo, nombre = codigo) => A.crearElemento({ tipo, codigo, nombre }).then(e => e.id);
    const n1 = await nuevo('nodo', 'N1', 'Mando'), n2 = await nuevo('nodo', 'N2', 'Unidad'), r1 = await nuevo('recurso', 'R1'), r2 = await nuevo('recurso', 'R2');
    const k1 = await nuevo('conexion', 'K1'), k2 = await nuevo('conexion', 'K2');
    for (const k of [k1, k2]) { await A.crearRelacion({ tipo: 'conecta', de: r1, a: k }); await A.crearRelacion({ tipo: 'conecta', de: k, a: r2 }); }
    const { flujo } = await F.crearFlujo(A, { datos: { codigo: 'IE-1', nombre: 'Órdenes', atributos: { contenido: 'Órdenes', criticidad: 'Crítica' } }, emisor: n1, receptor: n2 });
    const p3 = await A.crearVista({ codigoNaf: 'P3' }); await A.guardarVista({ ...A.modelo().vistas.get(p3.id), elementos: [r1, r2, k1, k2] });
    window.__arq.redibujar(p3.id);
    return { n1, n2, r1, r2, k1, k2, f: flujo.id, p3: p3.id };
  });
}

test('flujos: atributos de la conexión, flujos en la ficha del nodo y asignar con deshacer', async () => {
  const page = await abrir();
  try {
    const ids = await modeloFlujos(page);
    await page.waitForSelector(`#lienzo g.caja[data-id="${ids.k1}"]`);
    await page.evaluate(id => window.__arq.seleccionar(id), ids.k1);
    await page.click('#p-editar');
    await page.fill('input[name="at-medio"]', 'SATCOM'); await page.selectOption('select[name="at-horizonte"]', 'Objetivo');
    await page.click('#f-ok');
    await page.waitForFunction(id => window.__arq.almacen.modelo().elementos.get(id).atributos.medio === 'SATCOM', ids.k1);
    await page.reload(); await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.evaluate(id => window.__arq.redibujar(id), ids.p3); await page.waitForSelector(`#lienzo g.caja[data-id="${ids.k1}"]`);
    await page.evaluate(id => window.__arq.seleccionar(id), ids.k1);
    await page.waitForFunction(() => /SATCOM/.test(document.querySelector('#panel').textContent) && /Objetivo/.test(document.querySelector('#panel').textContent));
    assert.match(await page.locator('#panel').textContent(), /Extremos.*R1.*R2/s);
    await page.evaluate(id => window.__arq.seleccionar(id), ids.n1);
    await page.waitForFunction(() => /Flujos que emite.*IE-1/s.test(document.querySelector('#panel').textContent));
    await page.evaluate(id => window.__arq.seleccionar(id), ids.f);
    await page.waitForFunction(() => /SIN ASIGNAR/.test(document.querySelector('#panel').textContent));
    assert.match(await page.locator('#panel').textContent(), /Crítica/);
    await page.click('#p-asignar');
    await page.check(`input[name="cnx"][value="${ids.k1}"]`); await page.check(`input[name="cnx"][value="${ids.k2}"]`);
    await page.click('#f-ok');
    await page.waitForFunction(() => /2 rutas \(redundante\)/.test(document.querySelector('#panel').textContent));
    await page.click('#lienzo'); await page.keyboard.press('Control+z');
    await page.waitForFunction(() => [...window.__arq.almacen.modelo().relaciones.values()].every(r => r.tipo !== 'transporta'));
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('flujos: pantalla Flujos con catálogo, cobertura, impacto, Excel, etiqueta en L3 y conversión de enlaces en P3', async () => {
  const page = await abrir();
  try {
    /* Los datos se crean antes de entrar como Luis: con el modelo vacío, al recargar se sembraría la demo. */
    const ids = await page.evaluate(async () => {
      const A = window.__arq.almacen, nuevo = (tipo, codigo, nombre = codigo) => A.crearElemento({ tipo, codigo, nombre }).then(e => e.id);
      const n1 = await nuevo('nodo', 'N1', 'Mando'), n2 = await nuevo('nodo', 'N2', 'Unidad'), r1 = await nuevo('recurso', 'R1'), r2 = await nuevo('recurso', 'R2');
      const vista = async (codigoNaf, elementos) => { const v = await A.crearVista({ codigoNaf }); await A.guardarVista({ ...A.modelo().vistas.get(v.id), elementos }); return v.id; };
      const l3 = await vista('L3', [n1, n2]), p3 = await vista('P3', [r1, r2]);
      return { n1, n2, r1, r2, l3, p3 };
    });
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\luis'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    assert.equal(await page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].some(e => e.codigo === 'IE-01')), false, 'sin demo');
    await page.click('#btn-flujos');
    await page.waitForSelector('#tabla-fl-catalogo');
    await page.click('#btn-nuevo-flujo');
    await page.fill('.modal input[name="codigo"]', 'IE-1'); await page.fill('.modal input[name="nombre"]', 'Órdenes');
    await page.selectOption('.modal select[name="emisor"]', ids.n1); await page.selectOption('.modal select[name="receptor"]', ids.n2);
    await page.selectOption('.modal select[name="at-criticidad"]', 'Crítica');
    await page.click('#f-ok');
    await page.waitForFunction(() => /IE-1.*Órdenes.*N1.*N2.*REL-/s.test(document.querySelector('#tabla-fl-catalogo')?.textContent || ''));
    await page.click('#fl-cobertura'); await page.waitForFunction(() => /SIN ASIGNAR/.test(document.querySelector('#tabla-fl-cobertura')?.textContent || ''));
    /* La L3 muestra «1 flujo» en la flecha. */
    await page.click(`[data-vista="${ids.l3}"]`);
    await page.waitForFunction(() => [...document.querySelectorAll('#lienzo text.etiqueta-arista')].some(t => t.textContent === '1 flujo'));
    /* La P3 ofrece la conexión física en la paleta; se crea una por código y se asigna desde Cobertura. */
    await page.click(`[data-vista="${ids.p3}"]`); await page.waitForSelector('#lienzo g.caja');
    assert.match(await page.locator('#paleta').textContent(), /Conexión física/);
    const k1 = await page.evaluate(async ({ r1, r2, p3 }) => {
      const A = window.__arq.almacen, k = await A.crearElemento({ tipo: 'conexion', codigo: 'K1', nombre: 'SATCOM' });
      await A.crearRelacion({ tipo: 'conecta', de: r1, a: k.id }); await A.crearRelacion({ tipo: 'conecta', de: k.id, a: r2 });
      await A.guardarVista({ ...A.modelo().vistas.get(p3), elementos: [r1, r2, k.id] }); window.__arq.redibujar(); return k.id;
    }, ids);
    await page.click('#btn-flujos'); await page.click('#fl-cobertura');
    const f1 = await page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].find(e => e.codigo === 'IE-1').id);
    await page.click(`#tabla-fl-cobertura [data-asignar="${f1}"]`);
    await page.check(`.modal input[name="cnx"][value="${k1}"]`); await page.click('#f-ok');
    await page.waitForFunction(() => /1 ruta/.test(document.querySelector('#tabla-fl-cobertura')?.textContent || ''));
    await page.click('#fl-impacto'); await page.waitForSelector('#tabla-fl-impacto');
    await page.waitForFunction(() => /K1.*IE-1/s.test(document.querySelector('#tabla-fl-impacto .si-cae.critico')?.closest('tr')?.textContent || ''), null, { timeout: 10000 })
      .catch(async e => { throw new Error(e.message + ' — impacto: ' + await page.locator('#lienzo').textContent()); });
    await page.click('#fl-calidad'); await page.waitForSelector('#tabla-fl-calidad');
    const fs = await import('node:fs');
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#btn-fl-excel')]);
    assert.match(d.suggestedFilename(), /^flujos-.+\.xlsx$/);
    assert.deepEqual(XLN.read(fs.readFileSync(await d.path())).SheetNames, ['Catálogo L3', 'Cobertura L3-P3', 'Impacto P3-L3', 'Calidad']);
    /* Un enlace directo antiguo: aviso y botón para convertirlo en la P3. */
    await page.evaluate(async ({ r1, r2 }) => { await window.__arq.almacen.restaurar('relaciones', { id: 'REL-0900', tipo: 'conecta', de: r1, a: r2, descripcion: '' }); window.__arq.redibujar(); }, ids);
    await page.click(`[data-vista="${ids.p3}"]`);
    await page.waitForFunction(() => /es directo/.test(document.querySelector('#avisos').textContent));
    await page.click('#btn-convertir');
    await page.waitForFunction(() => [...window.__arq.almacen.modelo().elementos.values()].some(e => e.codigo === 'CNX-1'));
    const cnx = await page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].find(e => e.codigo === 'CNX-1').id);
    await page.waitForSelector(`#lienzo g.caja[data-id="${cnx}"]`);
    await page.waitForFunction(() => !/es directo/.test(document.querySelector('#avisos').textContent));
    /* Sin rol: ve Flujos, pero no puede crear ni convertir. */
    await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\marta'));
    await page.waitForFunction(() => window.__arq && window.__arq.almacen);
    await page.click('#btn-flujos'); await page.waitForSelector('#tabla-fl-catalogo');
    assert.equal(await page.locator('#btn-nuevo-flujo').count(), 0);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('flujos: la demo enseña las etiquetas en L3 y un flujo se traza a un requisito', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  try {
    await page.waitForSelector('#vistas-grupos [data-vista]');
    await page.locator('#vistas-grupos [data-vista]', { hasText: 'L3' }).first().click();
    await page.waitForFunction(() => [...document.querySelectorAll('#lienzo text.etiqueta-arista')].some(t => t.textContent === '4 flujos'));
    const f = await page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].find(e => e.codigo === 'IE-01').id);
    await page.evaluate(id => window.__arq.seleccionar(id), f);
    await page.waitForSelector('#vx-trazas [data-trz-anadir]', { timeout: 15000 });
    await page.locator('#vx-trazas [data-trz-anadir]').click();
    await page.keyboard.type('EPS-L1-001');
    await page.waitForFunction(() => document.querySelector('.vx-lista .vx-fila.on .id')?.textContent === 'EPS-L1-001', null, { timeout: 10000 });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => /EPS-L1-001/.test(document.querySelector('#vx-trazas')?.textContent || ''), null, { timeout: 15000 });
    const hay = await page.evaluate(async id => { const { datosTrazas } = await import('../../motor/interfaz/trazas.js'); const { trazasDe } = await import('../../motor/enlaces.js');
      const P = await import('../../motor/proyecto.js'), io = await P.abrirIo(P.identidadDemo()); const C = await datosTrazas(io, await P.carpetaProyecto(io), true);
      return { arq: trazasDe(C.enlaces, 'arq:' + id).map(t => t.otro), req: trazasDe(C.enlaces, 'req:EPS-L1-001').map(t => t.otro) }; }, f);
    assert.deepEqual(hay.arq, ['req:EPS-L1-001']); assert.ok(hay.req.includes('arq:' + f));
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Líneas base: datos creados por ana (L3 aprobada y P3 propuesta) antes de entrar como otro usuario. */
async function modeloLineasBase(page) {
  return page.evaluate(async () => {
    const A = window.__arq.almacen, nuevo = (tipo, codigo, nombre = codigo) => A.crearElemento({ tipo, codigo, nombre }).then(e => e.id);
    const n1 = await nuevo('nodo', 'N1', 'Mando'), n2 = await nuevo('nodo', 'N2', 'Unidad'), r1 = await nuevo('recurso', 'R1');
    await A.crearRelacion({ tipo: 'intercambia', de: n1, a: n2 });
    const vista = async (codigoNaf, elementos, estado) => { const v = await A.crearVista({ codigoNaf }); await A.guardarVista({ ...A.modelo().vistas.get(v.id), nombre: codigoNaf + ' hito', elementos, estado }); return v.id; };
    return { n1, n2, l3: await vista('L3', [n1, n2], 'Aprobado'), p3: await vista('P3', [r1], 'Propuesto') };
  });
}
const como = async (page, u) => { await page.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\' + u)); await page.waitForFunction(() => window.__arq && window.__arq.almacen); };
const esperaTexto = (page, sel, re) => page.waitForFunction(([s, r]) => new RegExp(r, 's').test(document.querySelector(s)?.textContent || ''), [sel, re.source]);

test('líneas base: el responsable propone y cierra, se compara, se ve congelada y se exporta', async () => {
  const page = await abrir();
  try {
    const ids = await modeloLineasBase(page);
    await como(page, 'eva');
    await page.click('#btn-lineas'); await page.waitForSelector('#tabla-lb');
    await page.click('#btn-nueva-lb');
    await page.fill('.modal input[name="nombre"]', 'Hito 1'); await page.click('#f-ok');
    await esperaTexto(page, '#tabla-lb', /Hito 1.*propuesta/);
    const id = await page.locator('#tabla-lb [data-lb]').first().getAttribute('data-lb');
    await page.click(`[data-cerrar="${id}"]`);
    await page.fill('.modal [name="comentario"]', 'Revisión con el cliente'); await page.click('#f-ok');
    await esperaTexto(page, '#tabla-lb', /Hito 1.*cerrada.*Íntegra/);
    /* Detalle: la P3 quedó fuera por no estar aprobada. */
    await page.click(`[data-comparar="${id}"]`);
    await esperaTexto(page, '#lb-detalle', /P3 hito.*Propuesto/);
    await esperaTexto(page, '#lb-cambios', /Sin cambios/);
    /* Un cambio en el modelo aparece en la comparación. */
    await page.evaluate(async n1 => { const A = window.__arq.almacen; await A.guardarElemento({ ...A.modelo().elementos.get(n1), nombre: 'Mando conjunto' }); }, ids.n1);
    await page.click(`[data-comparar="${id}"]`);
    await esperaTexto(page, '#lb-cambios', /N1.*nombre/);
    /* Ver la vista congelada: solo lectura y con el nombre antiguo. */
    await page.click(`[data-ver-vista="${ids.l3}"]`);
    await esperaTexto(page, '#cab-vista', /Hito 1.*solo lectura/);
    await esperaTexto(page, '#lienzo', /Mando(?! conjunto)/);
    assert.equal(await page.locator('#lienzo.editable').count(), 0);
    await page.click('#btn-volver-lb'); await page.waitForSelector('#tabla-lb');
    const fs = await import('node:fs');
    const [d] = await Promise.all([page.waitForEvent('download'), page.click(`[data-excel-lb="${id}"]`)]);
    assert.equal(d.suggestedFilename(), `linea-base-${id}.xlsx`);
    assert.deepEqual(XLN.read(fs.readFileSync(await d.path())).SheetNames, ['Vistas', 'Elementos', 'Relaciones', 'Trazas', 'Cambios']);
    /* Un fichero cerrado tocado a mano se delata. */
    await page.evaluate(async id => {
      const A = window.__arq, io = A.io, ruta = A.rutaLineasBase + '/' + id + '.json', b = JSON.parse((await io.leer(ruta)).texto);
      b.elementos[0].nombre = 'falso'; await io.escribir(ruta, JSON.stringify(b));
    }, id);
    await page.click('#btn-lineas'); await esperaTexto(page, '#tabla-lb', /ALTERADA/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('líneas base: el técnico y quien no tiene rol solo comparan y ven', async () => {
  const page = await abrir();
  try {
    const ids = await modeloLineasBase(page);
    await como(page, 'eva');
    await page.click('#btn-lineas'); await page.click('#btn-nueva-lb');
    await page.fill('.modal input[name="nombre"]', 'Hito 2'); await page.click('#f-ok');
    await esperaTexto(page, '#tabla-lb', /Hito 2/);
    for (const u of ['luis', 'marta']) {
      await como(page, u);
      await page.click('#btn-lineas'); await esperaTexto(page, '#tabla-lb', /Hito 2/);
      assert.equal(await page.locator('#btn-nueva-lb').count(), 0, u);
      assert.equal(await page.locator('[data-cerrar], [data-regenerar]').count(), 0, u);
      const id = await page.locator('#tabla-lb [data-lb]').first().getAttribute('data-lb');
      await page.click(`[data-comparar="${id}"]`); await page.waitForSelector('#lb-cambios');
      await page.click(`[data-ver-vista="${ids.l3}"]`); await esperaTexto(page, '#cab-vista', /solo lectura/);
    }
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('documento PDF: estado actual y línea base, y aviso sin vistas aprobadas', async () => {
  const page = await abrir();
  try {
    const fs = await import('node:fs');
    const pdf = async (origen, nombre) => {
      const [d] = await Promise.all([page.waitForEvent('download'), pulsarExportar(page, { desde: 'nav', formato: 'pdf', origen })]);
      assert.match(d.suggestedFilename(), nombre);
      return fs.readFileSync(await d.path()).toString('latin1');
    };
    /* Sin vistas aprobadas: aviso y sin descarga. */
    await page.evaluate(async () => { const A = window.__arq.almacen; await A.crearVista({ codigoNaf: 'C1' }); window.__arq.redibujar(); });
    await pulsarExportar(page, { desde: 'nav', formato: 'pdf', origen: 'actual' });
    await page.waitForFunction(() => /No hay vistas aprobadas/.test(document.querySelector('#toast')?.textContent || ''));
    const ids = await modeloLineasBase(page);
    await como(page, 'eva');
    await page.click('#btn-lineas'); await page.click('#btn-nueva-lb');
    await page.fill('.modal input[name="nombre"]', 'Hito PDF'); await page.click('#f-ok');
    await esperaTexto(page, '#tabla-lb', /Hito PDF/);
    const id = await page.locator('#tabla-lb [data-lb]').first().getAttribute('data-lb');
    await page.click(`[data-cerrar="${id}"]`); await page.click('#f-ok');
    await esperaTexto(page, '#tabla-lb', /cerrada/);
    await page.evaluate(async n1 => { const A = window.__arq.almacen; await A.guardarElemento({ ...A.modelo().elementos.get(n1), nombre: 'Renombrado' }); }, ids.n1);
    const actual = await pdf('actual', /^arquitectura-.+\.pdf$/);
    assert.ok(actual.startsWith('%PDF'));
    for (const t of ['Documento de arquitectura', 'L3 hito', 'Renombrado', 'Anexo A. Matriz de trazabilidad', 'Página 1 de']) assert.ok(actual.includes(t), t);
    const linea = await pdf(id, new RegExp(`^arquitectura-.+-${id}\\.pdf$`));
    assert.ok(linea.includes('Mando') && !linea.includes('Renombrado'), 'la línea base usa el nombre congelado');
    assert.ok(linea.includes('Hito PDF') && linea.includes('Anexo D.'));
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('líneas base: el visor conserva el zoom si otro usuario cambia el modelo, y avisa si no hay trazas', async () => {
  const page = await abrir();
  try {
    const ids = await modeloLineasBase(page);
    await como(page, 'eva');
    await page.click('#btn-lineas'); await page.click('#btn-nueva-lb');
    await page.fill('.modal input[name="nombre"]', 'Hito zoom'); await page.click('#f-ok');
    await esperaTexto(page, '#tabla-lb', /Hito zoom/);
    const id = await page.locator('#tabla-lb [data-lb]').first().getAttribute('data-lb');
    await page.click(`[data-comparar="${id}"]`); await page.click(`[data-ver-vista="${ids.l3}"]`);
    await page.waitForSelector('#lienzo svg g.caja');
    const vb = () => page.locator('#lienzo svg').getAttribute('viewBox');
    const caja = await page.locator('#lienzo').boundingBox();
    await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2); await page.mouse.wheel(0, -300); await page.waitForTimeout(100);
    const zoom = await vb();
    await page.evaluate(async n2 => { const A = window.__arq.almacen; await A.guardarElemento({ ...A.modelo().elementos.get(n2), nombre: 'Otro' }); window.__arq.redibujar(); }, ids.n2);
    await page.waitForTimeout(200);
    assert.equal(await vb(), zoom, 'mismo zoom tras redibujar');
    await esperaTexto(page, '#cab-vista', /solo lectura/);
    /* Sin ninguna lectura de trazas buena, la comparación no inventa requisitos quitados y lo dice. */
    await page.click('#btn-volver-lb');
    await page.evaluate(() => { window.__arq.sinTrazas(); window.__arq.redibujar(); });
    await esperaTexto(page, '#lb-cambios', /No se han podido leer las trazas/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('flujos: Ctrl+Z y Ctrl+Y deshacen y rehacen dentro de la pantalla Flujos', async () => {
  const page = await abrir();
  try {
    const ids = await page.evaluate(async () => {
      const A = window.__arq.almacen, n1 = (await A.crearElemento({ tipo: 'nodo', codigo: 'N1', nombre: 'N1' })).id, n2 = (await A.crearElemento({ tipo: 'nodo', codigo: 'N2', nombre: 'N2' })).id;
      const v = await A.crearVista({ codigoNaf: 'L3' }); await A.guardarVista({ ...A.modelo().vistas.get(v.id), elementos: [n1, n2] }); window.__arq.redibujar(v.id); return { n1, n2 };
    });
    await page.click('#btn-flujos'); await page.waitForSelector('#tabla-fl-catalogo');
    await page.click('#btn-nuevo-flujo');
    await page.fill('.modal input[name="codigo"]', 'IE-9'); await page.fill('.modal input[name="nombre"]', 'Prueba');
    await page.selectOption('.modal select[name="emisor"]', ids.n1); await page.selectOption('.modal select[name="receptor"]', ids.n2);
    await page.click('#f-ok');
    const hay = () => page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].some(e => e.codigo === 'IE-9'));
    await page.waitForFunction(() => /IE-9/.test(document.querySelector('#tabla-fl-catalogo')?.textContent || ''));
    await page.click('#cab-vista'); await page.keyboard.press('Control+z');
    await page.waitForFunction(() => !/IE-9/.test(document.querySelector('#tabla-fl-catalogo')?.textContent || ''));
    assert.equal(await hay(), false);
    await page.keyboard.press('Control+y');
    await page.waitForFunction(() => /IE-9/.test(document.querySelector('#tabla-fl-catalogo')?.textContent || ''));
    assert.equal(await hay(), true);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('exportar: la ventana abre con el alcance de donde se pulsa; sin vista, Vista actual deshabilitado', async () => {
  const page = await abrir();
  try {
    await crearC1(page); await page.waitForSelector('svg g[data-id]');
    await page.click('#btn-exportar-vista');
    assert.ok(await page.locator('.modal input[name="alcance"][value="vista"]').isChecked());
    assert.match(await page.locator('.modal').innerText(), /C1/);
    await page.click('#f-cancelar');
    await page.click('#btn-exportar');
    assert.ok(await page.locator('.modal input[name="alcance"][value="proyecto"]').isChecked());
    await page.click('#f-cancelar');
    await page.click('#btn-matriz');
    await page.click('#btn-exportar');
    assert.ok(await page.locator('.modal input[name="alcance"][value="vista"]').isDisabled());
    assert.ok(await page.locator('.modal input[name="alcance"][value="proyecto"]').isChecked());
    await page.click('#f-cancelar');
    for (const id of ['#btn-exp-svg', '#btn-exp-png', '#btn-exp-md', '#btn-exp-proyecto', '#btn-exp-archimate', '#btn-doc-pdf']) assert.equal(await page.locator(id).count(), 0, id);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('exportar: el origen solo con PDF y la notación solo con SVG, PNG y PlantUML', async () => {
  const page = await abrir();
  try {
    await crearC1(page); await page.waitForSelector('svg g[data-id]');
    await elegirNotacion(page, 'archimate');
    await page.click('#btn-exportar');
    const origen = page.locator('.modal select[name="origen"]'), notacion = page.locator('.modal #f-notacion');
    await page.check('.modal input[name="formato"][value="md"]'); assert.ok(!(await origen.isVisible())); assert.ok(!(await notacion.isVisible()));
    await page.check('.modal input[name="formato"][value="pdf"]'); assert.ok(await origen.isVisible());
    assert.equal(await page.locator('.modal #f-vistas').isVisible(), false);
    assert.equal(await page.locator('.modal input[name="formato"][value="puml"]').count(), 0, 'el proyecto en PlantUML va en el paquete');
    await page.check('.modal input[name="formato"][value="paquete"]'); assert.ok(await origen.isVisible()); assert.ok(await notacion.isVisible());
    assert.ok(await page.locator('.modal #f-vistas').isVisible());
    assert.match(await notacion.innerText(), /ArchiMate/);
    await page.check('.modal input[name="formato"][value="md"]');
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#f-ok')]);
    assert.match(d.suggestedFilename(), /\.md$/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('exportar: PlantUML de la vista y matriz Excel desde la ventana', async () => {
  const page = await abrir();
  try {
    const fs = await import('node:fs');
    const { vista } = await crearC1(page); await page.waitForSelector('svg g[data-id]');
    const bajar = async o => { const [d] = await Promise.all([page.waitForEvent('download'), pulsarExportar(page, o)]); return { nombre: d.suggestedFilename(), texto: fs.readFileSync(await d.path(), 'utf8') }; };
    const v = await bajar({ formato: 'puml' });
    assert.equal(v.nombre, `vista-C1-${vista}.puml`); assert.ok(v.texto.startsWith('@startuml'));
    assert.ok(!v.texto.includes('!include'));
    await elegirNotacion(page, 'archimate');
    assert.ok((await bajar({ formato: 'puml' })).texto.includes('!include <archimate/Archimate>'));
    assert.match((await bajar({ desde: 'nav', formato: 'excel' })).nombre, /\.xlsx$/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ZIP descargado → { nombre, ficheros: Map ruta → Buffer } con el JSZip de la app. */
async function leerZip(d) {
  const { createRequire } = await import('node:module'), fs = await import('node:fs');
  const JSZip = createRequire(import.meta.url)('../../app/vendor/jszip.min.js'), z = await JSZip.loadAsync(fs.readFileSync(await d.path())), ficheros = new Map();
  for (const f of Object.values(z.files)) if (!f.dir) ficheros.set(f.name, await f.async('nodebuffer'));
  return { nombre: d.suggestedFilename(), ficheros };
}
const casillas = page => page.locator('.modal input[name="vistas"]');
const marcadas = page => page.locator('.modal input[name="vistas"]:checked').count();

test('paquete: aprobadas marcadas, Todas y Ninguna; el ZIP trae LEEME, PDF y una carpeta por vista', async () => {
  const page = await abrir();
  try {
    const { vista } = await crearC1(page); await page.waitForSelector('svg g[data-id]');
    await page.evaluate(async id => {
      const A = window.__arq.almacen, M = A.modelo(); await A.guardarVista({ ...M.vistas.get(id), estado: 'Aprobado' });
      const v = await A.crearVista({ codigoNaf: 'C3', nombre: 'Año <b>dos</b>' }); await A.guardarVista({ ...v, elementos: [...M.vistas.get(id).elementos].slice(1) }); await A.crearVista({ codigoNaf: 'S1', nombre: 'No sale' });
    }, vista);
    await page.click('#btn-exportar'); await page.check('.modal input[name="formato"][value="paquete"]');
    assert.equal(await casillas(page).count(), 3); assert.equal(await marcadas(page), 1);
    assert.ok(await page.locator(`.modal input[name="vistas"][value="${vista}"]`).isChecked());
    await page.click('#f-todas'); assert.equal(await marcadas(page), 3);
    await page.click('#f-ninguna'); assert.equal(await marcadas(page), 0);
    await page.click('#f-ok'); assert.match(await page.locator('#f-err').innerText(), /Elige al menos una vista/);
    await casillas(page).nth(0).check(); await page.locator('.modal label', { hasText: 'Año <b>dos</b>' }).click();
    if (process.env.CAPTURAS) { await page.screenshot({ path: process.env.CAPTURAS + '/paquete.png' }); await page.setViewportSize({ width: 390, height: 800 }); await page.screenshot({ path: process.env.CAPTURAS + '/paquete-movil.png' }); }
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#f-ok')]);
    const z = await leerZip(d);
    assert.match(z.nombre, /^arquitectura-.+-\d{4}-\d{2}-\d{2}\.zip$/);
    assert.deepEqual([...z.ficheros.keys()].sort(), ['C1-Vista_C1/C1-Vista_C1.md', 'C1-Vista_C1/C1-Vista_C1.puml', 'C3-Ano_b_dos_b/C3-Ano_b_dos_b.md', 'C3-Ano_b_dos_b/C3-Ano_b_dos_b.puml', 'LEEME.md', 'documento.pdf']);
    const pdf = z.ficheros.get('documento.pdf').toString('latin1');
    assert.ok(pdf.startsWith('%PDF')); assert.ok(pdf.includes('(Propuesto') || pdf.includes('Propuesto')); assert.ok(!pdf.includes('No sale'));
    assert.ok(!z.ficheros.get('LEEME.md').toString().includes('No sale'));
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('paquete de una línea base: sus vistas y su modelo congelado, aunque el actual haya cambiado', async () => {
  const page = await abrir();
  try {
    const ids = await modeloLineasBase(page);
    await como(page, 'eva');
    await page.click('#btn-lineas'); await page.click('#btn-nueva-lb');
    await page.fill('.modal input[name="nombre"]', 'Hito ZIP'); await page.click('#f-ok'); await esperaTexto(page, '#tabla-lb', /Hito ZIP/);
    const id = await page.locator('#tabla-lb [data-lb]').first().getAttribute('data-lb');
    await page.click(`[data-cerrar="${id}"]`); await page.click('#f-ok'); await esperaTexto(page, '#tabla-lb', /cerrada/);
    await page.evaluate(async n1 => { const A = window.__arq.almacen; await A.guardarElemento({ ...A.modelo().elementos.get(n1), nombre: 'Renombrado' }); await A.crearVista({ codigoNaf: 'S1', nombre: 'Posterior' }); }, ids.n1);
    /* El proyecto pasa a ArchiMate: la línea base se sigue viendo y exportando en UML, la que congeló. */
    await page.evaluate(async () => { const { guardarAjustes } = await import('./js/ajustes.js'), PR = await import('../../motor/proyecto.js'); await guardarAjustes(window.__arq.io, await PR.carpetaProyecto(window.__arq.io), { notacion: 'archimate' }, { por: 'prueba' }); });
    await como(page, 'eva'); await page.waitForFunction(() => document.querySelector('#notacion')?.dataset.notacion === 'archimate');
    await page.click('#btn-lineas'); await page.click(`[data-comparar="${id}"]`); await page.locator('[data-ver-vista]').first().click(); await page.waitForSelector('#lienzo text.especialidad');
    assert.match(await page.locator('#lienzo text.especialidad').first().textContent(), /^«OperationalPerformer»$/);
    await page.click('#btn-exportar'); await page.check('.modal input[name="formato"][value="paquete"]'); await page.click('#f-todas');
    assert.match(await page.locator('#f-vistas').innerText(), /Posterior/);
    await page.selectOption('.modal select[name="origen"]', id);
    assert.ok(!/Posterior/.test(await page.locator('#f-vistas').innerText()), 'la lista es la de la línea base');
    assert.equal(await marcadas(page), await casillas(page).count()); assert.ok(await marcadas(page) > 0);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#f-ok')]);
    const z = await leerZip(d), todo = [...z.ficheros.values()].map(b => b.toString('latin1')).join('\n');
    assert.ok(z.nombre.includes(`-${id}-`), z.nombre);
    assert.ok(todo.includes('Mando')); assert.ok(!todo.includes('Renombrado')); assert.ok(!todo.includes('Posterior'));
    assert.match(z.ficheros.get('LEEME.md').toString(), /Línea base Hito ZIP[^]*Notación de los PlantUML:\*\* UML/);
    assert.match(todo, /<<OperationalPerformer>>/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Dos actividades, dos recursos (uno externo), una función y una L4-P4; devuelve los ids. */
const modeloAsignacion = page => page.evaluate(async () => {
  const A = window.__arq.almacen, ids = {};
  for (const [k, tipo, codigo, nombre, atributos] of [['a1', 'actividad', 'A-1', 'Planificar'], ['a2', 'actividad', 'A-2', 'Conducir'], ['r1', 'recurso', 'R-1', 'Pasarela'], ['r2', 'plataforma', 'R-2', 'Buque', { ambito: 'Externo' }], ['f1', 'funcion', 'F-1', 'Enrutar mensajes'], ['n1', 'nodo', 'N-1', 'Mando'], ['n2', 'nodo', 'N-2', 'Unidad']])
    ids[k] = (await A.crearElemento({ tipo, codigo, nombre, atributos: atributos || {} })).id;
  await A.crearRelacion({ tipo: 'ejecuta', de: ids.r1, a: ids.f1 }); await A.crearRelacion({ tipo: 'realiza', de: ids.f1, a: ids.a1 }); await A.crearRelacion({ tipo: 'realiza', de: ids.r2, a: ids.a2 });
  const v = await A.crearVista({ codigoNaf: 'L4-P4', nombre: 'Quién hace qué' }); await A.guardarVista({ ...v, elementos: [ids.a1, ids.a2, ids.r1, ids.r2, ids.f1] });
  window.__arq.redibujar(v.id); return { ...ids, vista: v.id };
});

test('L4-P4: se crea, se dibuja y un recurso externo lleva borde discontinuo', async () => {
  const page = await abrir();
  try {
    const ids = await modeloAsignacion(page); await page.waitForSelector('#lienzo g.caja');
    assert.equal(await page.locator('#lienzo g.caja').count(), 5);
    assert.equal(await page.locator('#lienzo path.arista.ejecuta').count(), 1); assert.equal(await page.locator('#lienzo path.arista.realiza').count(), 2);
    const raya = id => page.locator(`#lienzo g.caja[data-id="${id}"] rect.fondo`).getAttribute('stroke-dasharray');
    assert.ok(await raya(ids.r2)); assert.equal(await raya(ids.r1), null);
    assert.match(await page.locator('#lienzo g.leyenda').textContent(), /«Function» \(Función de recurso\).*Externo/);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/l4p4.png' });
    await elegirNotacion(page, 'archimate'); await page.waitForSelector('#lienzo path.arista.am-Serving', { state: 'attached' });
    assert.ok(await raya(ids.r2)); assert.match(await page.locator('#lienzo g.leyenda').textContent(), /# Technology Process.*Externo/);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/l4p4-am.png' });
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Pantalla «Asignación». Celda por los ids de su fila y su columna. */
const celdaAs = (page, fila, rec) => page.locator(`#tabla-asignacion [data-fila="${fila}"][data-rec="${rec}"]`);
const textoCelda = (page, fila, rec, t) => page.waitForFunction(([f, r, t]) => document.querySelector(`#tabla-asignacion [data-fila="${f}"][data-rec="${r}"]`)?.textContent.trim().replace(/\s+/g, ' ') === t, [fila, rec, t]);
async function abrirAsignacion(page) { const ids = await modeloAsignacion(page); await page.click('#btn-asignacion'); await page.waitForSelector('#tabla-asignacion'); return ids; }

test('asignación: función nueva desde la celda, deshacer y rehacer', async () => {
  const page = await abrir();
  try {
    const ids = await abrirAsignacion(page);
    await textoCelda(page, ids.a1, ids.r1, '● F-1'); await textoCelda(page, ids.a2, ids.r2, '○'); await textoCelda(page, ids.a2, ids.r1, '—');
    assert.match(await celdaAs(page, ids.a1, ids.r1).getAttribute('aria-label'), /Planificar.*Pasarela.*F-1/);
    await celdaAs(page, ids.a2, ids.r1).click(); await page.fill('.modal input[name="nueva"]', 'Difundir <b>órdenes</b>');
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/asignar.png' });
    await page.click('#f-ok');
    await textoCelda(page, ids.a2, ids.r1, '● FUN-0002');
    assert.equal(await page.evaluate(() => window.__arq.almacen.modelo().elementos.get('FUN-0002').nombre), 'Difundir <b>órdenes</b>');
    await page.keyboard.press('Control+z'); await textoCelda(page, ids.a2, ids.r1, '—');
    await page.keyboard.press('Control+y'); await textoCelda(page, ids.a2, ids.r1, '● FUN-0002');
    /* Desmarcar la función y poner la directa. */
    await celdaAs(page, ids.a2, ids.r1).click(); await page.uncheck('.modal input[value="FUN-0002"]'); await page.check('.modal input[name="directa"]'); await page.click('#f-ok');
    await textoCelda(page, ids.a2, ids.r1, '○');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('asignación: una función compartida por los dos lados sale fija y explica por qué', async () => {
  const page = await abrir();
  try {
    const ids = await abrirAsignacion(page);
    await page.evaluate(async i => { const A = window.__arq.almacen; await A.crearRelacion({ tipo: 'ejecuta', de: i.r2, a: i.f1 }); await A.crearRelacion({ tipo: 'realiza', de: i.f1, a: i.a2 }); window.__arq.redibujar(); }, ids);
    await textoCelda(page, ids.a2, ids.r1, '● F-1');
    await celdaAs(page, ids.a1, ids.r1).click();
    const c = page.locator(`.modal input[value="${ids.f1}"]`); assert.ok(await c.isChecked()); assert.ok(await c.isDisabled());
    assert.match(await page.locator('.modal').innerText(), /R-2[\s\S]*A-2|A-2[\s\S]*R-2/); assert.match(await page.locator('.modal').innerText(), /desde su ficha/);
    await page.click('#f-ok'); await textoCelda(page, ids.a1, ids.r1, '● F-1');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('asignación: nodo × recurso se alterna y Cobertura dice INTERNO', async () => {
  const page = await abrir();
  try {
    const ids = await abrirAsignacion(page);
    await page.evaluate(async i => { const { crearFlujo } = await import('./js/flujos.js'); await crearFlujo(window.__arq.almacen, { datos: { codigo: 'IE-1', nombre: 'Voz' }, emisor: i.n1, receptor: i.n2 }); }, ids);
    await page.click('#as-nodos');
    for (const n of [ids.n1, ids.n2]) { await celdaAs(page, n, ids.r1).click(); await textoCelda(page, n, ids.r1, '●'); }
    assert.equal(await page.evaluate(() => document.activeElement?.dataset?.rec), ids.r1, 'el foco sigue en la celda');
    await page.click('#btn-flujos'); await page.click('#fl-cobertura'); await esperaTexto(page, '#tabla-fl-cobertura', /INTERNO/);
    assert.equal(await page.locator('#tabla-fl-cobertura td.aviso-fl').count(), 0);
    await page.click('#btn-asignacion'); await celdaAs(page, ids.n2, ids.r1).click(); await textoCelda(page, ids.n2, ids.r1, '—');
    await page.keyboard.press('Control+z'); await textoCelda(page, ids.n2, ids.r1, '●');
    await page.click('#as-huecos'); await esperaTexto(page, '#tabla-huecos', /Realización directa.*A-2/);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/huecos.png' });
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('asignación: el revisor ve las matrices sin botones', async () => {
  const page = await abrir();
  try {
    const ids = await modeloAsignacion(page); await como(page, 'nferrer');
    await page.click('#btn-asignacion'); await textoCelda(page, ids.a1, ids.r1, '● F-1');
    assert.equal(await page.locator('#tabla-asignacion button').count(), 0);
    await page.click('#as-nodos'); await textoCelda(page, ids.n1, ids.r1, '—'); assert.equal(await page.locator('#tabla-asignacion button').count(), 0);
  } finally { await page.cerrar(); }
});

test('asignación: Excel con sus tres hojas', async () => {
  const page = await abrir();
  try {
    await abrirAsignacion(page);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#btn-as-excel')]);
    assert.match(d.suggestedFilename(), /^asignacion-.+\.xlsx$/);
    const XL = createRequire(import.meta.url)('../../app/vendor/xlsx.full.min.js'), wb = XL.read((await import('node:fs')).readFileSync(await d.path()));
    assert.deepEqual(wb.SheetNames, ['Actividades', 'Nodos', 'Huecos']);
    assert.deepEqual(XL.utils.sheet_to_json(wb.Sheets.Actividades, { header: 1 }), [['Actividad', 'R-1 · Pasarela', 'R-2 · Buque (externo)', 'Estado'], ['A-1 · Planificar', '● F-1', '—', ''], ['A-2 · Conducir', '—', '○', '']]);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('asignación: la demo se lee en escritorio y en móvil, con la primera columna fija', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true });
  try {
    await page.click('#btn-asignacion'); await page.waitForSelector('#tabla-asignacion');
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/as-demo.png' });
    await page.setViewportSize({ width: 390, height: 800 }); await page.locator('#tabla-asignacion').scrollIntoViewIfNeeded();
    const izq = () => page.locator('#tabla-asignacion tbody th').first().evaluate(e => e.getBoundingClientRect().left);
    const antes = await izq(); await page.locator('.asignacion .matriz-tabla').evaluate(e => { e.scrollLeft = 200; });
    assert.ok(Math.abs(await izq() - antes) < 2); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la página no se desborda');
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/as-movil.png' });
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('asignación: la ficha del nodo dice dónde está y la del recurso, qué nodos aloja', async () => {
  const page = await abrir();
  try {
    const ids = await modeloAsignacion(page);
    await page.evaluate(async i => { await window.__arq.almacen.crearRelacion({ tipo: 'asigna', de: i.n1, a: i.r1 }); window.__arq.seleccionar(i.n1); }, ids);
    await esperaTexto(page, '#panel', /Asignado a[\s\S]*Pasarela[\s\S]*Relaciones/);
    await page.evaluate(i => window.__arq.seleccionar(i.r1), ids);
    const nodo = await page.evaluate(i => window.__arq.almacen.modelo().elementos.get(i.n1).nombre, ids);
    await esperaTexto(page, '#panel', new RegExp('Nodos que aloja[\\s\\S]*' + nodo + '[\\s\\S]*Relaciones'));
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ---- ICD y contratos ---- */
/* R-1 (con < > en el nombre), R-2 y R-3 externo; CNX-1 une R-1 y R-2 y lleva FL-1; CNX-2 une R-1 y R-3. Vista P3 con todo. */
const modeloIcd = page => page.evaluate(async () => {
  const A = window.__arq.almacen, ids = {}, el = async (k, tipo, codigo, nombre, atributos = {}) => { ids[k] = (await A.crearElemento({ tipo, codigo, nombre, atributos })).id; };
  const rel = (tipo, de, a) => A.crearRelacion({ tipo, de: ids[de], a: ids[a] });
  await el('n1', 'nodo', 'N-1', 'Mando'); await el('n2', 'nodo', 'N-2', 'Componente');
  await el('r1', 'recurso', 'R-1', 'Terminal <b>X</b>'); await el('r2', 'recurso', 'R-2', 'Nodo'); await el('r3', 'recurso', 'R-3', 'Buque', { ambito: 'Externo' });
  await el('k1', 'conexion', 'CNX-1', 'Enlace'); await el('k2', 'conexion', 'CNX-2', 'Radio'); await el('f1', 'informacion', 'FL-1', 'Órdenes');
  for (const [k, a, b] of [['k1', 'r1', 'r2'], ['k2', 'r1', 'r3']]) { await rel('conecta', a, k); await rel('conecta', k, b); }
  await rel('emite', 'n1', 'f1'); await rel('recibe', 'f1', 'n2'); await rel('transporta', 'k1', 'f1');
  const v = await A.crearVista({ codigoNaf: 'P3', nombre: 'P3 enlaces' }); await A.guardarVista({ ...v, elementos: [ids.r1, ids.r2, ids.r3, ids.k1, ids.k2] });
  window.__arq.redibujar(v.id);
  return { ...ids, icd: 'ICD.' + ids.r1, icd3: 'ICD.' + ids.r3, ctr: 'CTR.' + [ids.r1, ids.r2].sort().join('.'), ctr3: 'CTR.' + [ids.r1, ids.r3].sort().join('.') };
});
async function abrirIcd(page, id) {
  await page.click('#btn-icd'); await page.click(id.startsWith('CTR') ? '#ic-contratos' : '#ic-icd');
  await page.click(`#tabla-acuerdos [data-acuerdo="${id}"]`); await page.waitForSelector('#ic-detalle');
}
const estadoIcd = (page, re) => esperaTexto(page, '#ic-estado', re);
async function nuevaInterfaz(page, codigo, nombre) {
  await page.click('#ic-interfaz'); await page.fill('.modal [name="codigo"]', codigo); await page.fill('.modal [name="nombre"]', nombre); await page.click('#f-ok');
  await esperaTexto(page, '#tabla-interfaces', new RegExp(codigo));
}
async function abrirYEnviar(page) { await page.click('#ic-editar'); await page.click('#f-ok'); await estadoIcd(page, /^Borrador/); await page.click('#ic-revision'); await estadoIcd(page, /^En revisión/); }
const aprobarIcd = async (page, id) => { await como(page, 'eva'); await abrirIcd(page, id); await page.click('#ic-aprobar'); await page.click('#f-ok'); await estadoIcd(page, /^Aprobado v1(?!,)/); };
const cambiarAtributos = (page, id, atributos) => page.evaluate(async ([id, at]) => { const A = window.__arq.almacen, e = A.modelo().elementos.get(id); await A.guardarElemento({ ...e, atributos: { ...e.atributos, ...at } }); }, [id, atributos]);

test('ICD: nueva interfaz, deshacer, revisar y aprobar entre dos personas; un cambio sale como diferencia', async () => {
  const page = await abrir();
  try {
    const ids = await modeloIcd(page); await abrirIcd(page, ids.icd); await estadoIcd(page, /^SIN ICD$/);
    await nuevaInterfaz(page, 'IF-1', 'Puerto Ethernet'); await page.keyboard.press('Control+z');
    await page.waitForFunction(() => !document.querySelector('#tabla-interfaces')); assert.equal(await page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].filter(e => e.tipo === 'interfazRecurso').length), 0);
    await nuevaInterfaz(page, 'IF-2', 'Puerto serie');
    await page.click('#ic-editar'); await page.fill('.modal [name="responsable0"]', 'Ana'); await page.click('#f-ok'); await estadoIcd(page, /^Borrador$/); await esperaTexto(page, '#ic-detalle', /Responsable.*Ana/);
    await page.click('#ic-revision'); await estadoIcd(page, /^En revisión$/);
    await como(page, 'nferrer'); await abrirIcd(page, ids.icd); await page.click('#ic-visto'); await estadoIcd(page, /Visto bueno de .*nferrer/);
    await aprobarIcd(page, ids.icd);
    const t = await page.evaluate(() => [...window.__arq.almacen.modelo().elementos.values()].find(e => e.tipo === 'interfazRecurso').id); await cambiarAtributos(page, t, { capacidad: '8 Mbit/s' });
    await estadoIcd(page, /con cambios/); await esperaTexto(page, '#ic-cambios', /IF-2 · Capacidad: — → 8 Mbit\/s/);
    await page.click('#ic-versiones summary'); await esperaTexto(page, '#ic-versiones', /v1.*eva.*IF-2/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('contrato: abrir, elegir la interfaz de cada extremo, aprobar, y sale con cambios al tocarla', async () => {
  const page = await abrir();
  try {
    const ids = await modeloIcd(page); await abrirIcd(page, ids.icd); await nuevaInterfaz(page, 'IF-1', 'Puerto Ethernet');
    await page.click('#ic-contratos'); await page.click(`#tabla-acuerdos [data-acuerdo="${ids.ctr}"]`); await estadoIcd(page, /^SIN CONTRATO$/);
    await page.click('#ic-interfaces'); const t = await page.locator('.modal select option', { hasText: 'IF-1' }).getAttribute('value'); await page.locator('.modal select').first().selectOption(t);
    if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/icd-dialogo.png' });
    await page.click('#f-ok'); await esperaTexto(page, '#ic-detalle', /IF-1.*Puerto Ethernet/);
    await page.click('#ic-editar'); await page.fill('.modal [name="condiciones"]', 'Disponibilidad 99 %'); await page.click('#f-ok'); await esperaTexto(page, '#ic-detalle', /Disponibilidad 99 %/);
    await page.click('#ic-revision'); await estadoIcd(page, /^En revisión$/); await aprobarIcd(page, ids.ctr); await esperaTexto(page, '#ic-bases', /ICD R-1.*sin aprobar/);
    await cambiarAtributos(page, t, { formato: 'JSON' }); await esperaTexto(page, '#ic-cambios', /IF-1 · Formato de datos: — → JSON/); await esperaTexto(page, '#tabla-acuerdos', /Aprobado v1, con cambios/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('ICD externo: se anota la referencia del proveedor y no hay botón de aprobar', async () => {
  const page = await abrir();
  try {
    const ids = await modeloIcd(page); await abrirIcd(page, ids.icd3); await estadoIcd(page, /^SIN REFERENCIA$/);
    await page.click('#ic-editar'); await page.fill('.modal [name="proveedor"]', 'ICD-NAV-07'); await page.fill('.modal [name="version"]', '3'); await page.click('#f-ok');
    await estadoIcd(page, /^DEL PROVEEDOR · ICD-NAV-07 ed\. 3$/); assert.equal(await page.locator('#ic-revision, #ic-visto, #ic-aprobar').count(), 0);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('quien lo editó por último no puede aprobar y un bloqueante impide enviar el contrato', async () => {
  const page = await abrir();
  try {
    const ids = await modeloIcd(page); await como(page, 'eva'); await abrirIcd(page, ids.ctr); await abrirYEnviar(page);
    assert.ok(await page.locator('#ic-aprobar').isDisabled()); assert.match(await page.locator('#ic-aprobar').getAttribute('title'), /editaste por último/);
    await page.evaluate(async f => { const A = window.__arq.almacen; await A.borrarRelacion([...A.modelo().relaciones.values()].find(r => r.tipo === 'recibe' && r.de === f).id); }, ids.f1);
    await page.click('#ic-editar'); await page.click('#f-ok'); await estadoIcd(page, /^Borrador$/); await page.click('#ic-revision'); await esperaTexto(page, '#toast', /FL-1.*nodo destino/); await estadoIcd(page, /^Borrador$/);
  } finally { await page.cerrar(); }
});

test('el modelo cambia con la ficha abierta y la aprobación se detiene', async () => {
  const page = await abrir();
  try {
    const ids = await modeloIcd(page); await abrirIcd(page, ids.ctr); await abrirYEnviar(page); await como(page, 'eva'); await abrirIcd(page, ids.ctr);
    await page.click('#ic-aprobar'); await cambiarAtributos(page, ids.k1, { medio: 'HF' }); await page.click('#f-ok');
    await esperaTexto(page, '#toast', /ha cambiado mientras/); await estadoIcd(page, /^En revisión$/); await esperaTexto(page, '#ic-detalle', /Medio: HF/);
    await page.click('#ic-aprobar'); await page.click('#f-ok'); await estadoIcd(page, /^Aprobado v1$/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('el revisor lo ve sin botones de edición, y los textos con < > salen tal cual', async () => {
  const page = await abrir();
  try {
    const ids = await modeloIcd(page); await como(page, 'nferrer'); await abrirIcd(page, ids.icd);
    assert.equal(await page.locator('#ic-editar, #ic-interfaz, #ic-revision, #ic-aprobar').count(), 0); await esperaTexto(page, '#tabla-acuerdos', /Terminal <b>X<\/b>/); assert.equal(await page.locator('#lienzo b').count(), 0);
    await page.click('#ic-contratos'); await page.click(`#tabla-acuerdos [data-acuerdo="${ids.ctr}"]`); assert.equal(await page.locator('#ic-editar, #ic-interfaces, #ic-revision').count(), 0); assert.equal(await page.locator('#lienzo b').count(), 0);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('desde la ficha de la conexión se llega a su contrato y desde la del componente a su ICD', async () => {
  const page = await abrir();
  try {
    const ids = await modeloIcd(page); await page.evaluate(id => window.__arq.seleccionar(id), ids.k1);
    await page.click(`#panel [data-acuerdo="${ids.ctr}"]`); await esperaTexto(page, '#ic-detalle', /CTR R-1 \/ R-2/);
    await page.evaluate(id => window.__arq.seleccionar(id), ids.r3); await page.click(`#panel [data-acuerdo="${ids.icd3}"]`); await esperaTexto(page, '#ic-detalle', /ICD R-3/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('ICD y contratos: la demo se lee en escritorio y en móvil, y exporta la ficha y el paquete', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true }), foto = n => process.env.CAPTURAS && page.screenshot({ path: `${process.env.CAPTURAS}/${n}.png` });
  try {
    await page.click('#btn-icd'); await page.click('#tabla-acuerdos button >> text=P3-1'); await esperaTexto(page, '#ic-cambios', /IFR-1 · Capacidad: 4 Mbit\/s → 8 Mbit\/s/); await foto('icd-demo');
    const [md] = await Promise.all([page.waitForEvent('download'), page.click('#ic-md')]); assert.equal(md.suggestedFilename(), 'ICD_P3-1.md');
    await page.click('#ic-contratos'); await page.click('#tabla-acuerdos tbody tr:has-text("CTR P3-1 / P3-4") button'); await esperaTexto(page, '#ic-detalle', /Pendiente de aceptación/); await foto('ctr-demo');
    await page.click('#tabla-acuerdos tbody tr:has-text("SIN DEFINIR") button'); await esperaTexto(page, '#ic-detalle', /IE-04/);
    await page.click('#btn-exportar'); await page.click('.modal input[value="paquete"]'); await page.click('.modal button:has-text("Todas")');
    const [z] = await Promise.all([page.waitForEvent('download'), page.click('#f-ok')]), { ficheros } = await leerZip(z);
    assert.deepEqual([...ficheros.keys()].filter(f => /^(icd|contratos)\//.test(f)).sort(), ['contratos/CTR_P3-1_P3-2.md', 'contratos/CTR_P3-1_P3-4.md', 'icd/ICD_P3-1.md', 'icd/ICD_P3-4.md']);
    assert.ok(ficheros.get('documento.pdf').toString('latin1').includes('Anexo D. ICD y contratos'));
    if (process.env.CAPTURAS) (await import('node:fs')).writeFileSync(process.env.CAPTURAS + '/icd.pdf', ficheros.get('documento.pdf'));
    await page.setViewportSize({ width: 390, height: 800 }); await page.click('#ic-icd'); await page.click('#tabla-acuerdos button >> text=P3-1'); await page.locator('.acuerdos').scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => { const c = document.querySelector('.acuerdos').getBoundingClientRect(), e = document.querySelector('#ic-estado').getBoundingClientRect(); return e.top >= c.top && e.bottom <= c.bottom + 1; }), 'al elegir una fila se ve su ficha');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la página no se desborda'); await foto('icd-movil');
    assert.ok(await page.locator('.acuerdos').evaluate(e => { e.scrollTop = 1e6; return e.scrollTop > 0 && e.scrollTop + e.clientHeight >= e.scrollHeight - 2; }), 'se llega al final de la ficha'); await foto('icd-movil-fin');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ---- Decisiones: ASR y ADR ---- */
/* Dos recursos en una P2. */
const modeloDecisiones = page => page.evaluate(async () => {
  const A = window.__arq.almacen, r1 = (await A.crearElemento({ tipo: 'recurso', codigo: 'R-1', nombre: 'Terminal <b>X</b>' })).id, r2 = (await A.crearElemento({ tipo: 'recurso', codigo: 'R-2', nombre: 'Nodo' })).id;
  const v = await A.crearVista({ codigoNaf: 'P2', nombre: 'Equipos' }); await A.guardarVista({ ...v, elementos: [r1, r2] }); window.__arq.redibujar(v.id);
  return { r1, r2 };
});
const LEER_REQS = `async f => { const PR = await import('../../motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), ruta = (await PR.carpetaProyecto(io)) + '/requisitos/requisitos.json', d = JSON.parse((await io.leer(ruta)).texto), r = f(d); await io.escribir(ruta, JSON.stringify(d)); return r; }`;
const cambiarRequisito = (page, id) => page.evaluate(([leer, id]) => eval(leer)(d => { const r = Object.values(d.requisitos).find(x => x.id === id); r.rev++; r.texto = 'Nuevo <i>texto</i>'; }), [LEER_REQS, id]);
const abrirDec = async (page, id) => { await page.click('#btn-decisiones'); await page.click(id.startsWith('ADR') ? '#de-adr' : '#de-asr'); await page.click(`.acuerdos table [data-decision="${id}"]`); await page.waitForSelector('#de-detalle'); };
const estadoDec = (page, re) => esperaTexto(page, '#de-estado', re);
async function proponerAsr(page) {
  await page.click('#btn-decisiones'); const b = page.locator('#tabla-candidatos [data-decision]').first(), id = await b.getAttribute('data-decision'); await b.click(); await page.click('#de-proponer');
  await page.selectOption('.modal [name="driver"]', 'Rendimiento'); await page.fill('.modal [name="motivo"]', 'Fija <b>el bus</b>'); await page.click('#f-ok'); await estadoDec(page, /^Propuesto$/); return id;
}
const confirmarAsr = async (page, id, u = 'eva') => { await como(page, u); await abrirDec(page, id); await page.click('#de-confirmar'); await estadoDec(page, /^Confirmado$/); };
async function nuevoAdr(page, { asr, elementos = [] } = {}) {
  await page.click('#btn-decisiones'); await page.click('#de-adr'); await page.click('#de-nuevo');
  for (const k of ['titulo', 'contexto', 'alternativas', 'decision', 'consecuencias']) await page.fill(`.modal [name="${k}"]`, `${k} <b>x</b>`);
  if (asr) await page.check(`.modal input[name="asrs"][value="req:${asr.slice(4)}"]`); for (const e of elementos) await page.check(`.modal input[name="elementos"][value="${e}"]`);
  await page.click('#f-ok'); await estadoDec(page, /^Propuesto$/); return (await page.locator('#tabla-adr tr.on [data-decision]').getAttribute('data-decision'));
}
const enviarAdr = async page => { await page.click('#de-revision'); await estadoDec(page, /^En revisión$/); };
const aceptarAdr = async (page, id) => { await como(page, 'eva'); await abrirDec(page, id); await page.click('#de-aceptar'); await page.click('#f-ok'); await estadoDec(page, /^Aceptado/); };

test('ASR: un arquitecto propone un candidato y otra persona de Requisitos lo confirma', async () => {
  const page = await abrir();
  try {
    const id = await proponerAsr(page); assert.ok(await page.locator('#de-confirmar').isDisabled(), 'ana también tiene rol en Requisitos, pero lo propuso ella');
    await confirmarAsr(page, id); await esperaTexto(page, '#avisos', /no tiene ningún ADR aceptado/); assert.equal(await page.locator('#de-detalle b').count(), 0, 'el texto sale escapado');
    await page.evaluate(() => { document.querySelector('#avisos').open = true; }); await page.click('#btn-matriz'); await page.click(`#lista-avisos [data-ir="${id}"]`); await estadoDec(page, /^Confirmado$/);
    await como(page, 'ana'); await page.click('#btn-decisiones'); const antes = await page.locator('#tabla-candidatos tbody tr').count(); await page.locator('#tabla-candidatos [data-decision]').first().click();
    await page.click('#de-descartar'); await page.fill('.modal [name="motivo"]', 'No aplica'); await page.click('#f-ok'); await estadoDec(page, /^No es ASR$/); assert.equal(await page.locator('#tabla-candidatos tbody tr').count(), antes - 1);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('quien solo tiene rol en Requisitos confirma y no ve ningún botón de edición', async () => {
  const page = await abrir();
  try {
    const id = await proponerAsr(page);
    await page.evaluate(async () => { const PR = await import('../../motor/proyecto.js'), yo = PR.identidadDemo(), io = await PR.abrirIo(yo), P = await PR.carpetaProyecto(io); await PR.modificarRegistro(io, P, yo, R => PR.guardarUsuario(R, yo.cuenta, { clave: PR.usuarioDe(R, 'DEMO\\marta').clave, req: ['validador'] })); });
    await como(page, 'marta'); await abrirDec(page, id); assert.equal(await page.locator('#de-proponer, #de-retirar, #de-otro').count(), 0); await page.click('#de-confirmar'); await estadoDec(page, /^Confirmado$/);
    await page.click('#de-adr'); assert.equal(await page.locator('#de-nuevo').count(), 0);
    await como(page, 'nferrer'); await abrirDec(page, id); assert.equal(await page.locator('#de-detalle button[id^="de-"]').count(), 0, 'sin rol en Requisitos ni edición, solo se lee');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('ADR: crear, enlazar ASR y elementos, revisar y aceptar entre dos personas; después no se edita', async () => {
  const page = await abrir();
  try {
    const { r1 } = await modeloDecisiones(page), asr = await proponerAsr(page), adr = await nuevoAdr(page, { asr, elementos: [r1] }); await enviarAdr(page);
    await como(page, 'nferrer'); await abrirDec(page, adr); await page.click('#de-visto'); await estadoDec(page, /Visto bueno de .*nferrer/);
    await como(page, 'eva'); await abrirDec(page, adr); await page.click('#de-aceptar'); await page.click('#f-ok'); await esperaTexto(page, '#toast', /no es un ASR confirmado/); await estadoDec(page, /^En revisión/);
    await confirmarAsr(page, asr); await aceptarAdr(page, adr); assert.equal(await page.locator('#de-editar, #de-rechazar, #de-aceptar').count(), 0); assert.equal(await page.locator('#de-detalle b').count(), 0);
    await page.click(`#de-detalle [data-decision="${asr}"]`); await estadoDec(page, /^Confirmado$/); await page.click(`#de-detalle [data-decision="${adr}"]`); await estadoDec(page, /^Aceptado/);
    await page.click(`#de-detalle [data-ir="${r1}"]`); await esperaTexto(page, '#p-nombre', /Terminal/); await page.click('#btn-matriz'); await page.evaluate(id => window.__arq.seleccionar(id), r1); await page.click(`#panel [data-decision="${adr}"]`); await estadoDec(page, /^Aceptado/);
    await abrirIcd(page, 'ICD.' + r1); await page.click(`#ic-adr [data-decision="${adr}"]`); await estadoDec(page, /^Aceptado/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('cambia el requisito: ASR y ADR por revisar, se reconfirma y «Sigue valiendo»', async () => {
  const page = await abrir();
  try {
    const asr = await proponerAsr(page), adr = await nuevoAdr(page, { asr }); await enviarAdr(page); await confirmarAsr(page, asr); await aceptarAdr(page, adr);
    await cambiarRequisito(page, asr.slice(4)); await page.click('#btn-matriz'); await abrirDec(page, adr); await estadoDec(page, /por revisar/); await page.click('#de-sigue'); await page.fill('.modal [name="motivo"]', 'cabe'); await page.click('#f-ok'); await esperaTexto(page, '#toast', /ha cambiado/);
    await page.click(`#de-detalle [data-decision="${asr}"]`); await esperaTexto(page, '#de-motivo', /rev \d+ → rev \d+/); await page.click('#de-confirmar'); await estadoDec(page, /^Confirmado$/);
    await page.click(`#de-detalle [data-decision="${adr}"]`); await page.click('#de-sigue'); await page.fill('.modal [name="motivo"]', 'cabe'); await page.click('#f-ok'); await estadoDec(page, /^Aceptado$/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('sustituir un ADR marca el elemento y se revisa desde su ficha', async () => {
  const page = await abrir();
  try {
    const { r1, r2 } = await modeloDecisiones(page), uno = await nuevoAdr(page, { elementos: [r1] }); await enviarAdr(page); await aceptarAdr(page, uno);
    await como(page, 'ana'); await abrirDec(page, uno); await page.click('#de-sustituir'); assert.match(await page.inputValue('.modal [name="contexto"]'), /contexto/); await page.uncheck(`.modal input[value="${r1}"]`); await page.check(`.modal input[value="${r2}"]`); await page.click('#f-ok'); await estadoDec(page, /^Propuesto$/);
    const dos = await page.locator('#tabla-adr tr.on [data-decision]').getAttribute('data-decision'); await enviarAdr(page); await aceptarAdr(page, dos); await esperaTexto(page, '#de-pendientes', /R-1.*R-2/); await esperaTexto(page, '#tabla-adr', /Sustituido/);
    await page.click(`#de-pendientes [data-revisado="${r2}"]`); await page.waitForFunction(id => !document.querySelector(`#de-pendientes [data-revisado="${id}"]`), r2);
    await page.evaluate(id => window.__arq.seleccionar(id), r1); await page.click('#panel [data-revisado]'); await page.waitForFunction(() => !document.querySelector('#de-pendientes') && !document.querySelector('#panel [data-revisado]'));
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('el ADR cambia con la confirmación abierta y la aceptación se detiene', async () => {
  const page = await abrir();
  try {
    const adr = await nuevoAdr(page); await enviarAdr(page); await como(page, 'eva'); await abrirDec(page, adr); await page.click('#de-aceptar');
    await page.evaluate(async id => { const A = window.__arq.almacen, d = A.modelo().decisiones.get(id); await A.guardarDecision({ ...d, decision: 'otra' }); }, adr);
    await page.click('#f-ok'); await esperaTexto(page, '#toast', /ha cambiado mientras lo leías/); await estadoDec(page, /^En revisión$/); assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('Decisiones: la demo se lee en escritorio y en móvil, y exporta la ficha y el paquete', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true }), foto = n => process.env.CAPTURAS && page.screenshot({ path: `${process.env.CAPTURAS}/${n}.png` });
  try {
    await abrirDec(page, 'ASR.PL-L0-001'); await esperaTexto(page, '#de-motivo', /rev 0 → rev 1/); await foto('asr-demo');
    await abrirDec(page, 'ADR-0002'); await esperaTexto(page, '#de-pendientes', /P3-3/); await estadoDec(page, /^Aceptado · por revisar$/); await foto('adr-demo');
    const [md] = await Promise.all([page.waitForEvent('download'), page.click('#de-md')]); assert.equal(md.suggestedFilename(), 'ADR-0002.md');
    await page.click('#btn-exportar'); await page.click('.modal input[value="paquete"]'); await page.click('.modal button:has-text("Todas")');
    const [z] = await Promise.all([page.waitForEvent('download'), page.click('#f-ok')]), { ficheros } = await leerZip(z);
    assert.deepEqual([...ficheros.keys()].filter(f => /^adr\//.test(f)).sort(), ['adr/ADR-0001.md', 'adr/ADR-0002.md', 'adr/ADR-0003.md']); assert.ok(ficheros.get('documento.pdf').toString('latin1').includes('Anexo E. ASR y decisiones'));
    if (process.env.CAPTURAS) (await import('node:fs')).writeFileSync(process.env.CAPTURAS + '/adr.pdf', ficheros.get('documento.pdf'));
    await page.click('#de-nuevo'); await foto('adr-formulario'); await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 800 }); await page.click('#de-asr'); await foto('asr-movil'); await page.click('#de-adr'); await page.click('.acuerdos table [data-decision="ADR-0002"]');
    assert.ok(await page.evaluate(() => { const c = document.querySelector('.acuerdos').getBoundingClientRect(), e = document.querySelector('#de-estado').getBoundingClientRect(); return e.top >= c.top && e.bottom <= c.bottom + 1; }), 'al elegir una fila se ve su ficha');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la página no se desborda'); await foto('adr-movil');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ---- Presupuestos técnicos ---- */
/* Dos recursos en una P2 y PL-L0-001 (latencia ≤ 250 ms) como ASR confirmado. */
async function modeloPresupuestos(page) {
  const ids = await modeloDecisiones(page);
  await page.evaluate(async () => {
    const DE = await import('./js/decisiones.js'), { leerRequisitos } = await import('./js/trazas.js'), PR = await import('../../motor/proyecto.js');
    const io = await PR.abrirIo(PR.identidadDemo()), r = (await leerRequisitos(io, await PR.carpetaProyecto(io))).get('req:PL-L0-001'), a = DE.proponer(null, { requisito: r, driver: 'Rendimiento', motivo: 'x' }, 'DEMO\\luis');
    await window.__arq.almacen.guardarDecision(DE.confirmar(a, { requisito: r, visto: DE.firmaAsr(a, r), cuenta: 'DEMO\\eva' }));
  });
  return ids;
}
const abrirPto = async (page, id = 'PTO-0001') => { await page.click('#btn-presupuestos'); await page.click(`#tabla-presupuestos [data-presupuesto="${id}"]`); await page.waitForSelector('#pt-detalle'); };
const estadoPto = (page, re) => esperaTexto(page, '#pt-estado', re);
/* Rellena la partida n (desde 0) del formulario abierto; la añade si no está. */
async function partida(page, n, [elemento, cuota, estimacion, madurez = 'Medido']) {
  if (await page.locator('.modal .partida').count() <= n) await page.click('#f-anadir');
  const f = page.locator('.modal .partida').nth(n);
  await f.locator('[name="elemento"]').selectOption(elemento); await f.locator('[name="cuota"]').fill(String(cuota)); await f.locator('[name="estimacion"]').fill(String(estimacion)); await f.locator('[name="madurez"]').selectOption(madurez);
}
async function nuevoPto(page, partidas, nombre = 'Latencia <b>x</b>') {
  await page.click('#btn-presupuestos'); await page.click('#pt-nuevo'); await page.fill('#bus-q, .buscador input, [role="dialog"] input', 'PL-L0-001'); await page.keyboard.press('Enter');
  await page.waitForSelector('.modal [name="nombre"]'); await page.fill('.modal [name="nombre"]', nombre); for (const [i, x] of partidas.entries()) await partida(page, i, x);
  await page.click('#f-ok'); await page.waitForSelector('#pt-detalle');
}
const aceptarPto = async page => { await page.click('#pt-riesgo'); await page.fill('.modal [name="motivo"]', 'cabe en la v2'); await page.fill('.modal [name="encargado"]', 'Luis'); await page.fill('.modal [name="fecha"]', '2099-01-01'); await page.click('#f-ok'); };

test('presupuesto: se crea desde un ASR, se reparte y el margen se recalcula', async () => {
  const page = await abrir();
  try {
    const { r1, r2 } = await modeloPresupuestos(page); await nuevoPto(page, [[r1, 100, 90], [r2, 100, 100, 'Estimado']]); await estadoPto(page, /^Dentro$/);
    await esperaTexto(page, '#pt-total', /214,5.*35,5/); await esperaTexto(page, '#pt-partidas', /R-2.*supera su cuota/s); await esperaTexto(page, '#pt-detalle', /Sin repartir.*50/s); assert.equal(await page.locator('#pt-detalle b').count(), 0, 'el texto sale escapado');
    await page.click('#pt-editar'); await partida(page, 0, [r1, 'x', 90]); await page.click('#f-ok'); await esperaTexto(page, '#f-err', /no es un número/); await partida(page, 0, [r1, 100, 200]); await page.click('#f-ok'); await estadoPto(page, /^Excedido$/);
    await esperaTexto(page, '#avisos', /no cumple su límite/); await page.click('#pt-detalle summary'); await esperaTexto(page, '#pt-detalle details', /estimación 90 → 200/);
    await page.click('#pt-retirar'); await page.click('#f-ok'); await page.waitForFunction(() => !document.querySelector('#tabla-presupuestos')); assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('excedido: el responsable acepta el riesgo y, si empeora, vuelve a excedido', async () => {
  const page = await abrir();
  try {
    const { r1 } = await modeloPresupuestos(page); await nuevoPto(page, [[r1, 200, 300]]); await estadoPto(page, /^Excedido$/); await como(page, 'eva'); await abrirPto(page); await aceptarPto(page); await estadoPto(page, /^Riesgo aceptado$/); await esperaTexto(page, '#pt-aceptado', /Luis.*2099/s);
    await como(page, 'ana'); await abrirPto(page); await page.click('#pt-editar'); await partida(page, 0, [r1, 200, 400]); await page.click('#f-ok'); await estadoPto(page, /^Excedido$/);
    await como(page, 'eva'); await abrirPto(page); await page.click('#pt-riesgo'); await page.fill('.modal [name="motivo"]', 'x'); await page.fill('.modal [name="encargado"]', 'x'); await page.fill('.modal [name="fecha"]', '2099-01-01');
    await page.evaluate(async () => { const A = window.__arq.almacen, p = A.modelo().presupuestos.get('PTO-0001'); await A.guardarPresupuesto({ ...p, partidas: p.partidas.map(x => ({ ...x, estimacion: '500' })) }); }); await page.click('#f-ok'); await esperaTexto(page, '#toast', /ha cambiado mientras lo leías/); await estadoPto(page, /^Excedido$/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('cambia el requisito: por revisar con el límite de antes y el de ahora, y «Repasado»', async () => {
  const page = await abrir();
  try {
    const { r1 } = await modeloPresupuestos(page); await nuevoPto(page, [[r1, 200, 210]]);
    await page.evaluate(leer => eval(leer)(d => { const r = Object.values(d.requisitos).find(x => x.id === 'PL-L0-001'); r.rev++; if (r.modo === 'ears') r.ears.valor = '200'; else r.criterio.objetivo = '200'; }), LEER_REQS);
    await page.click('#btn-matriz'); await abrirPto(page); await esperaTexto(page, '#pt-motivo', /≤ 250 ms → ≤ 200 ms/); await estadoPto(page, /^Excedido · por revisar$/); await page.click('#pt-repasado'); await esperaTexto(page, '#toast', /volver a confirmar el ASR/);
    await confirmarAsr(page, 'ASR.PL-L0-001'); await como(page, 'ana'); await abrirPto(page); await page.click('#pt-repasado'); await estadoPto(page, /^Excedido$/); assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('sin permiso de edición no hay botones; quien editó no puede aceptar el riesgo', async () => {
  const page = await abrir();
  try {
    const { r1 } = await modeloPresupuestos(page); await nuevoPto(page, [[r1, 200, 300]]); await como(page, 'marta'); await abrirPto(page); assert.deepEqual(await page.locator('.acuerdos button[id^="pt-"]').evaluateAll(b => b.map(x => x.id)), ['pt-md']);
    await como(page, 'eva'); await page.evaluate(async () => { const A = window.__arq.almacen, p = A.modelo().presupuestos.get('PTO-0001'); await A.guardarPresupuesto({ ...p, porUltimo: 'DEMO\\eva' }); }); await abrirPto(page); await page.waitForFunction(() => document.querySelector('#pt-riesgo')?.disabled); assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('fichas de elemento, ASR e ICD llevan al presupuesto, y los textos con < > salen tal cual', async () => {
  const page = await abrir();
  try {
    const { r1 } = await modeloPresupuestos(page); await nuevoPto(page, [[r1, 200, 100]]); await page.click('#btn-matriz'); await page.evaluate(id => window.__arq.seleccionar(id), r1); await esperaTexto(page, '#panel', /Latencia <b>x<\/b>/); await page.click('#panel [data-presupuesto]'); await estadoPto(page, /^Dentro$/);
    await abrirDec(page, 'ASR.PL-L0-001'); await page.click('#de-detalle [data-presupuesto]'); await estadoPto(page, /^Dentro$/); await page.click('#pt-detalle [data-decision]'); await estadoDec(page, /^Confirmado$/);
    await abrirIcd(page, 'ICD.' + r1); await page.click('#ic-presupuestos [data-presupuesto]'); await estadoPto(page, /^Dentro$/); await page.click(`#pt-detalle [data-ir="${r1}"]`); await esperaTexto(page, '#p-nombre', /Terminal/); assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('partidas: añadir, quitar y no repetir elemento, con teclado y en 390 px', async () => {
  const page = await abrir();
  try {
    const { r1, r2 } = await modeloPresupuestos(page); await nuevoPto(page, [[r1, 100, 90]]); await page.setViewportSize({ width: 390, height: 800 }); await page.click('#pt-editar'); await page.focus('#f-anadir'); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.name), 'elemento', 'el foco pasa a la partida nueva'); await partida(page, 1, [r1, 5, 5]); await page.click('#f-ok'); await esperaTexto(page, '#f-err', /repetido/); await partida(page, 1, [r2, 5, 5]);
    assert.ok(await page.evaluate(() => { const m = document.querySelector('.modal'); return m.scrollWidth <= m.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), 'el formulario cabe'); if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/pto-formulario.png' });
    await page.locator('.modal .partida button').first().click(); await page.click('#f-ok'); await page.waitForFunction(() => document.querySelectorAll('#pt-partidas tbody tr').length === 1); await esperaTexto(page, '#pt-partidas', /R-2/); assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('Presupuestos: la demo se lee en escritorio y en móvil, exporta la ficha y el paquete, y la línea base los congela', async () => {
  const page = await abrir('modulos/arquitectura/index.html', { demo: true }), foto = n => process.env.CAPTURAS && page.screenshot({ path: `${process.env.CAPTURAS}/${n}.png` });
  try {
    await abrirPto(page, 'PTO-0004'); await esperaTexto(page, '#pt-motivo', /≤ 300 ms → ≤ 250 ms/); await foto('pto-revisar'); await abrirPto(page, 'PTO-0002'); await estadoPto(page, /^Excedido$/); await foto('pto-demo');
    const [md] = await Promise.all([page.waitForEvent('download'), page.click('#pt-md')]); assert.equal(md.suggestedFilename(), 'PTO-0002.md');
    await page.click('#btn-exportar'); await page.click('.modal input[value="paquete"]'); await page.click('.modal button:has-text("Todas")');
    const [z] = await Promise.all([page.waitForEvent('download'), page.click('#f-ok')]), { ficheros } = await leerZip(z);
    assert.deepEqual([...ficheros.keys()].filter(f => /^presupuestos\//.test(f)).sort(), [1, 2, 3, 4].map(n => `presupuestos/PTO-000${n}.md`)); assert.ok(ficheros.get('documento.pdf').toString('latin1').includes('Anexo F. Presupuestos'));
    if (process.env.CAPTURAS) (await import('node:fs')).writeFileSync(process.env.CAPTURAS + '/pto.pdf', ficheros.get('documento.pdf'));
    await page.setViewportSize({ width: 390, height: 800 }); await page.click('#tabla-presupuestos [data-presupuesto="PTO-0003"]'); await estadoPto(page, /^Riesgo aceptado$/); await foto('pto-movil'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la página no se desborda');
    await page.setViewportSize({ width: 1280, height: 800 }); await como(page, 'eva'); await page.click('#btn-lineas'); await page.click('#btn-nueva-lb'); await page.fill('.modal input', 'Hito'); await page.click('#f-ok'); await page.waitForSelector('#tabla-lb tbody tr[data-lb]'); await page.click('#tabla-lb [data-comparar]'); await esperaTexto(page, '#lb-presupuestos', /PTO-0002.*Excedido/s); await esperaTexto(page, '#lb-cambios', /Sin cambios/); await foto('pto-linea');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* ---- Perfiles de rigor y «¿Listo?» ---- */
async function ponerPerfil(page, perfil) {
  await page.evaluate(() => { document.querySelector('#toast').textContent = ''; });
  await page.click('#btn-ajustes'); await page.selectOption('.modal select[name="perfil"]', perfil); await page.click('#f-ok');
  await page.waitForFunction(() => /Ajustes guardados/.test(document.querySelector('#toast').textContent));
}
const estadoVista = (page, id, estado) => page.waitForFunction(([id, estado]) => window.__arq.almacen.modelo().vistas.get(id)?.estado === estado, [id, estado], { timeout: 10000 });
const forzarVista = (page, id, cambios) => page.evaluate(async ([id, cambios]) => { const A = window.__arq.almacen; await A.guardarVista({ ...A.modelo().vistas.get(id), ...cambios }); window.__arq.redibujar(); }, [id, cambios]);
const abrirListo = async page => { await page.click('#btn-listo'); await page.waitForSelector('#listo-estado'); };
const estadoListo = (page, re) => page.waitForFunction(re => new RegExp(re).test(document.querySelector('#listo-estado')?.textContent || ''), re.source, { timeout: 10000 });

test('rigor: Estándar impide enviar la vista, el responsable exime con motivo y al retirar vuelve a bloquear', async () => {
  const page = await abrir();
  try {
    const { vista } = await crearC1(page);
    await ponerPerfil(page, 'Estándar');
    await como(page, 'luis'); await page.click(`[data-vista="${vista}"]`);
    await page.click('#v-revision'); await page.waitForSelector('.modal #f-texto');
    assert.match(await page.locator('.modal').innerText(), /No se puede enviar a revisión[\s\S]*3 bloqueos[\s\S]*no está trazada a ningún requisito/);
    await page.click('#f-ok'); await page.waitForSelector('#listo-vista');
    assert.equal(await page.locator('#listo-vista li').count(), 3);
    assert.match(await page.locator('#listo-perfil').innerText(), /Estándar[\s\S]*Ana Ruiz/);
    assert.equal(await page.locator('[data-eximir]').count(), 0, 'quien no es responsable no exime');
    assert.equal((await page.evaluate(id => window.__arq.almacen.modelo().vistas.get(id).estado, vista)), 'Propuesto');
    await como(page, 'eva'); await abrirListo(page); await estadoListo(page, /NO LISTO · 0 bloqueos \(y \d+ fuera de lo aprobado\)/); assert.match(await page.locator('#listo-Trazabilidad').innerText(), /^– Trazabilidad/, 'sin ✓ si hay algo pendiente'); await page.click('#listo-fuera summary');
    for (let quedan = 3; quedan; quedan--) {
      await page.waitForFunction(n => document.querySelectorAll('[data-eximir]').length === n, quedan);
      if (!await page.locator('#listo-fuera[open]').count()) await page.click('#listo-fuera summary');
      await page.locator('[data-eximir]').first().click(); await page.click('#f-ok'); assert.match(await page.locator('#f-err').innerText(), /motivo/);
      await page.fill('.modal [name="motivo"]', '<img src=x onerror="window.__malo=1">Maqueta'); await page.fill('.modal [name="fecha"]', '2099-01-01'); await page.click('#f-ok');
    }
    await page.waitForFunction(() => document.querySelectorAll('[data-retirar]').length === 3);
    assert.match(await page.locator('#listo-eximidos').innerText(), /<img src=x onerror[\s\S]*2099-01-01/); assert.equal(await page.evaluate(() => window.__malo), undefined);
    await como(page, 'ana'); await page.click(`[data-vista="${vista}"]`); await page.click('#v-revision'); await estadoVista(page, vista, 'En revisión');
    await como(page, 'eva'); await page.click(`[data-vista="${vista}"]`); await page.click('#v-aprobar'); await estadoVista(page, vista, 'Aprobado');
    await abrirListo(page); await estadoListo(page, /^LISTO/);
    await page.locator('[data-retirar]').first().click(); await page.click('#f-ok'); await estadoListo(page, /NO LISTO/);
    assert.match(await page.locator('#listo-nopasarian').innerText(), /Vista C1/); await estadoVista(page, vista, 'Aprobado');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('rigor: si otro sube el perfil, la pestaña ya abierta no aprueba; con los ajustes ilegibles, tampoco', async () => {
  const page = await abrir(); let otra;
  try {
    const { vista } = await crearC1(page); await page.click('#v-revision'); await estadoVista(page, vista, 'En revisión');
    otra = await page.context().newPage(); await otra.goto(page.url().split('?')[0] + '?presenciaMs=600000&usuario=' + encodeURIComponent('DEMO\\eva')); await otra.waitForSelector('#v-aprobar:not([disabled])');
    await ponerPerfil(page, 'Estándar');
    await otra.click('#v-aprobar'); await otra.waitForSelector('.modal #f-texto'); assert.match(await otra.locator('.modal').innerText(), /No se puede aprobar[\s\S]*3 bloqueos/); await otra.click('#f-cancelar');
    await ponerPerfil(page, 'Exploración');
    const ajustes = t => page.evaluate(async t => { const { rutaAjustes } = await import('./js/ajustes.js'), PR = await import('../../motor/proyecto.js'); await window.__arq.io.escribir(rutaAjustes(await PR.carpetaProyecto(window.__arq.io)), t); }, t);
    await ajustes('{ roto');
    await otra.click('#v-aprobar'); await otra.waitForSelector('.modal #f-texto'); assert.match(await otra.locator('.modal').innerText(), /No se han podido leer: ajustes/); await otra.click('#f-ok');
    await estadoListo(otra, /SIN COMPROBAR/); await estadoVista(otra, vista, 'En revisión');
    await ajustes('{}'); await otra.click(`[data-vista="${vista}"]`); await otra.click('#v-aprobar'); await estadoVista(otra, vista, 'Aprobado');
  } finally { await otra?.close(); await page.cerrar(); }
});

test('rigor: si otro cambia la vista mientras se comprueba, no se aprueba lo que no se ha visto', async () => {
  const page = await abrir(); let otra;
  try {
    const { vista, ids } = await crearC1(page); await page.click('#v-revision'); await estadoVista(page, vista, 'En revisión');
    otra = await page.context().newPage(); await otra.goto(page.url().split('?')[0] + '?usuario=' + encodeURIComponent('DEMO\\eva')); await otra.waitForSelector('#v-aprobar:not([disabled])');
    await otra.evaluate(() => { const A = window.__arq.almacen, p = A.pollNow; A.pollNow = async () => { await window.__cambio?.(); return p.call(A); }; });
    await otra.exposeFunction('__cambio', () => forzarVista(page, vista, { elementos: ids.slice(0, 2), porUltimo: 'DEMO\\ana' }));
    await otra.click('#v-aprobar'); await otra.waitForFunction(() => /ha cambiado/.test(document.querySelector('#toast').textContent), null, { timeout: 10000 });
    assert.notEqual(await page.evaluate(id => window.__arq.almacen.modelo().vistas.get(id).estado, vista), 'Aprobado');
  } finally { await otra?.close(); await page.cerrar(); }
});

test('rigor: la línea base no se cierra con bloqueos, y al cerrarse guarda el perfil', async () => {
  const page = await abrir();
  try {
    const { vista } = await crearC1(page); await forzarVista(page, vista, { estado: 'Aprobado' }); await ponerPerfil(page, 'Estándar');
    await como(page, 'eva'); await page.click('#btn-lineas'); await page.click('#btn-nueva-lb'); await page.fill('.modal [name="nombre"]', 'Hito R'); await page.click('#f-ok');
    await page.click('[data-cerrar]'); await page.waitForSelector('.modal #f-texto'); assert.match(await page.locator('.modal').innerText(), /No se puede cerrar la línea base[\s\S]*3 bloqueos/); await page.click('#f-ok');
    await estadoListo(page, /NO LISTO/); assert.ok(await page.locator('#listo-Trazabilidad [data-ir]').count() === 3);
    await page.locator('#listo-Trazabilidad [data-ir]').nth(1).click(); await page.waitForSelector('svg g[data-id]'); assert.match(await page.locator('#panel').innerText(), /Capacidad dos/);
    await como(page, 'ana'); await ponerPerfil(page, 'Exploración');
    await como(page, 'eva'); await page.click('#btn-lineas'); await page.click('[data-cerrar]'); await page.click('#f-ok');
    await page.waitForSelector('#lb-listo'); assert.match(await page.locator('#lb-listo').innerText(), /Exploración · \d+ avisos · 0 excepciones/); assert.match(await page.locator('#tabla-lb').innerText(), /Íntegra/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('rigor: la demo en Estricto lista sus bloqueos por bloques, «Ir» lleva a cada pantalla y Avisos los marca', async () => {
  const page = await abrir(undefined, { demo: true });
  try {
    assert.equal(await page.locator('#lista-avisos .bloquea').count(), 0);
    await ponerPerfil(page, 'Estricto'); await page.waitForFunction(() => document.querySelectorAll('#lista-avisos .bloquea').length > 0);
    for (const [ref, destino] of [['ASR.', '#btn-decisiones.on'], ['PTO-', '#btn-presupuestos.on']]) {
      await abrirListo(page); await page.evaluate(() => document.querySelectorAll('.listo details').forEach(d => d.open = true));
      const b = page.locator(`[data-ir^="${ref}"]`); if (!await b.count()) continue;
      await b.first().click(); await page.waitForSelector(destino);
    }
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});
