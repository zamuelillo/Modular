// P2 · La PBS como módulo de Vértice: datos en la carpeta del proyecto, fusión de cambios, roles y equipo del registro.
// Usa la demostración del navegador (carpeta simulada en IndexedDB, proyecto demo/UAV-X1 y sus usuarios).
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getBrowser, closeBrowser } from './helpers.mjs';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'app');
const skip = fs.existsSync(path.join(APP, 'modulos', 'planificacion', 'index.html')) && fs.existsSync(path.join(APP, 'motor', 'proyecto.js')) ? false : 'falta app/ de Vértice o app/modulos/planificacion/index.html';
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
let srv, base;
before(async () => {
  if (skip) return;
  srv = http.createServer((q, r) => {
    const f = path.join(APP, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(APP) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  base = 'http://127.0.0.1:' + srv.address().port + '/';
});
after(async () => { await closeBrowser(); if (srv) srv.close(); });
// Contexto nuevo = equipo nuevo con la carpeta simulada vacía; abrir otra página en el mismo contexto = otro usuario sobre la misma carpeta
async function equipo() {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  return ctx;
}
async function abrir(ctx, usuario = 'DEMO\\ana') {
  const page = await ctx.newPage(); page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(base + 'modulos/planificacion/index.html?usuario=' + encodeURIComponent(usuario));
  await page.waitForFunction(() => typeof VX !== 'undefined' && VX.estado !== 'iniciando' && cur(), null, { timeout: 20000 });
  return page;
}
const oficial = page => page.evaluate(async () => { const f = await VX.io.leer(VX.P + '/pbs/pbs.json'); return f ? JSON.parse(f.texto) : null; });
// cambiar: [buscar, reemplazo] sobre el CSV publicado (sin evaluar código en la página: la política de seguridad no lo permite)
const publicarComoOtro = (page, cambiar) => page.evaluate(async ([de, a, re]) => {
  const off = JSON.parse((await VX.io.leer(VX.P + '/pbs/pbs.json')).texto), b = await VX.io.bloquear(VX.P + '/pbs', 'pbs.json.lock', 'DEMO\\luis', 'OTRO', 30000, 5, 50);
  off.dash.csv = off.dash.csv.replace(re ? new RegExp(de) : de, a); off.revision++; off.publicadoPor = { cuenta: 'DEMO\\luis', nombre: 'Luis Gómez' };
  await VX.io.publicar(VX.P + '/pbs', 'pbs.json', 'pbs.json.lock', b.token, off.revision - 1, JSON.stringify(off), 5); await VX.io.liberar(VX.P + '/pbs', 'pbs.json.lock', b.token);
}, cambiar);
const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors';
const CSV = [H, 'P1;;Product;Producto A;;;;;;;;M. Castillo;;;;;;;;', 'P2;;Product;Producto B;;;;;;;;Ana Ruiz;;;;;;;;',
  'T1;P1;Task;Diseño;;0;;0;;;;Luis Gómez;;2027-01-04;2027-01-15;;;;;', 'T2;P2;Task;Pruebas;;0;;0;;;;Ana Ruiz;;2027-02-01;2027-02-12;;;;;'].join('\n');
/* La PBS del proyecto se crea sola al abrir (quien puede editar); aquí se carga el CSV de prueba y se publica. */
async function conPbs(ctx) {
  const page = await abrir(ctx);
  await page.waitForFunction(() => vxLinked() && VX.estado === 'ok', null, { timeout: 20000 });
  await page.evaluate(c => { document.getElementById('csv-input').value = c; processData(false); }, CSV);
  await page.waitForFunction(() => VX.estado === 'ok' && !vxPending(cur()) && !VX.timer && !VX.busy && !!globalNodes.P1 && !!globalNodes.P2, null, { timeout: 20000 });
  return page;
}

test('proyecto: sin PBS, quien no puede editar ve el aviso; al abrirlo quien puede, la PBS se crea sola en la carpeta del proyecto con el equipo del registro', { skip }, async () => {
  const ctx0 = await equipo(), marta = await abrir(ctx0, 'DEMO\\marta');
  assert.equal(await marta.evaluate(() => VX.estado), 'sin-pbs');
  assert.match(await marta.textContent('#vx-banner'), /Todavía no tiene PBS/);
  assert.match(await marta.textContent('#vx-top'), /Vértice\s*Planificación/);
  await ctx0.close();
  const ctx = await equipo(), page = await conPbs(ctx);
  const off = await oficial(page);
  assert.equal(off.formato, 'vertice-pbs'); assert.ok(off.revision >= 1);
  assert.equal(off.dash.csv.split('\n').filter(l => /;Task;/.test(l)).length, 2);
  assert.equal(off.publicadoPor.cuenta, 'DEMO\\ana');
  assert.equal(await page.locator('#vx-banner').count(), 0);
  const t = await page.evaluate(() => team.map(m => m.name));
  assert.ok(t.includes('Ana Ruiz') && t.includes('Luis Gómez') && t.includes('M. Castillo'), 'equipo = registro de usuarios');
  assert.match(await page.textContent('#vx-chip'), /Sincronizado/);
  // otro equipo que abre el proyecto recibe la PBS
  const ctx2 = await equipo(), page2 = await abrir(ctx2);
  await page2.evaluate(async off => { await VX.io.escribir(VX.P + '/pbs/pbs.json', JSON.stringify(off)); await vxSync(); }, off);
  await page2.waitForFunction(() => vxLinked() && globalNodes.T1 === undefined && globalNodes.P1);
  assert.deepEqual(page.errors, []); await ctx.close(); await ctx2.close();
});

test('proyecto: los cambios propios se publican solos; los de otros se fusionan por elemento y lo que choca gana lo publicado', { skip }, async () => {
  const ctx = await equipo(), page = await conPbs(ctx);
  const r0 = (await oficial(page)).revision;
  await page.evaluate(() => setTask('P1', 0, 'text', 'Diseño preliminar'));
  await page.waitForFunction(r => VX.rev > r && !vxPending(cur()), r0, { timeout: 10000 });
  assert.match((await oficial(page)).dash.csv, /T1;P1;Task;Diseño preliminar;/);
  // otro usuario cambia P2 mientras aquí se cambia P1 (sin publicar todavía)
  await page.evaluate(() => { clearTimeout(VX.timer); VX.applying = true; });
  await page.evaluate(() => { update('P1', n => { n.tasks[0].pr = 50; }); VX.applying = false; });
  await publicarComoOtro(page, ['T2;P2;Task;Pruebas;', 'T2;P2;Task;Pruebas de banco;', false]);
  await page.evaluate(() => vxSync());
  await page.waitForFunction(() => !vxPending(cur()) && globalNodes.P2.tasks[0].text === 'Pruebas de banco');
  assert.equal(await page.evaluate(() => globalNodes.P1.tasks[0].pr), 50, 'se conserva el cambio local');
  assert.match((await oficial(page)).dash.csv, /T1;P1;Task;Diseño preliminar;;0;;50;/);
  // los dos cambian la misma tarea: se mantiene la publicada y queda en Conflictos
  await page.evaluate(() => { VX.applying = true; update('P1', n => { n.tasks[0].text = 'Mío'; }); VX.applying = false; clearTimeout(VX.timer); });
  await publicarComoOtro(page, ['T1;P1;Task;[^;]*;', 'T1;P1;Task;Suyo;', true]);
  await page.evaluate(() => vxSync());
  await page.waitForFunction(() => !vxPending(cur()) && VX.conflictos.length > 0);
  assert.equal(await page.evaluate(() => globalNodes.P1.tasks[0].text), 'Suyo');
  assert.match(await page.evaluate(() => VX.conflictos[0].what), /fila T1 del CSV/);
  assert.match(await page.textContent('#vx-chip'), /1 conflicto/);
  // «Vaciar la lista» los quita
  await page.evaluate(() => vxVaciarConflictos());
  assert.equal(await page.evaluate(() => VX.conflictos.length), 0);
  assert.doesNotMatch(await page.textContent('#vx-chip'), /conflicto/);
  assert.deepEqual(page.errors, []); await ctx.close();
});

test('proyecto: sin rol en la PBS se ve en solo lectura y nada se publica', { skip }, async () => {
  const ctx = await equipo(), ana = await conPbs(ctx);
  await ana.waitForFunction(() => !vxPending(cur()) && !VX.timer && !VX.busy); await ana.close();
  const marta = await abrir(ctx, 'DEMO\\marta');
  await marta.waitForFunction(() => vxLinked());
  const r0 = (await oficial(marta)).revision;
  assert.equal(await marta.evaluate(() => [VX.estado, vxCanWrite(), document.getElementById('mode-btn').disabled].join()), 'solo-lectura,false,true');
  await marta.evaluate(() => toggleMode());
  assert.equal(await marta.evaluate(() => editMode), false);
  await marta.evaluate(() => setTask('P1', 0, 'text', 'No debería'));
  await marta.waitForTimeout(2500);
  assert.equal((await oficial(marta)).revision, r0, 'no publica');
  await marta.evaluate(() => vxSync());
  assert.notEqual(await marta.evaluate(() => globalNodes.P1.tasks[0].text), 'No debería', 'se vuelve a lo publicado');
  await ctx.close();
});

test('proyecto: el responsable de un producto (dato del nodo) edita ese producto aunque su rol no le deje editar', { skip }, async () => {
  const ctx = await equipo(); await conPbs(ctx);
  const mc = await abrir(ctx, 'DEMO\\mcastillo');
  await mc.waitForFunction(() => vxLinked());
  assert.deepEqual(await mc.evaluate(() => VX.roles), ['rev'], 'Revisor de Planificación: no edita por su rol');
  await mc.evaluate(() => openProduct('P1'));
  assert.equal(await mc.evaluate(() => vxCanEditHere()), true, 'P1 es suyo');
  await mc.evaluate(() => openProduct('P2'));
  assert.equal(await mc.evaluate(() => [vxCanEditHere(), document.getElementById('mode-btn').disabled].join()), 'false,true');
  await ctx.close();
});

test('proyecto: el equipo es el registro de usuarios; un cambio de nombre en el registro llega a las tareas', { skip }, async () => {
  const ctx = await equipo(), page = await conPbs(ctx);
  await page.evaluate(() => { openConfig(); showTab('team'); });
  assert.match(await page.textContent('#vx-team-note'), /Usuarios y roles/);
  assert.equal(await page.evaluate(() => document.querySelector('#team-body input[aria-label="Nombre"]').readOnly), true);
  await page.evaluate(() => renameMember(0, 'Otro nombre'));
  assert.ok(!(await page.evaluate(() => team.map(m => m.name))).includes('Otro nombre'), 'los nombres no se cambian aquí');
  await page.evaluate(async () => {
    const R = await VX.PR.leerRegistro(VX.io, VX.P), u = VX.PR.usuarioDe(R, 'DEMO\\luis');
    await VX.PR.modificarRegistro(VX.io, VX.P, VX.ident, R2 => VX.PR.guardarUsuario(R2, VX.ident.cuenta, { clave: u.clave, nombre: 'Luis Gómez Pérez' }));
    await vxSync();
  });
  await page.waitForFunction(() => globalNodes.P1.tasks[0].o === 'Luis Gómez Pérez');
  assert.ok((await page.evaluate(() => team.map(m => m.name))).includes('Luis Gómez Pérez'));
  await page.waitForFunction(() => !vxPending(cur()));
  assert.match((await oficial(page)).dash.csv, /T1;P1;Task;Diseño;;0;;0;;;;Luis Gómez Pérez;/);
  await ctx.close();
});

test('proyecto: la página de usuarios y roles muestra y asigna los roles estándar de Planificación', { skip }, async () => {
  const ctx = await equipo(); await abrir(ctx); // crea el proyecto de demostración
  const page = await ctx.newPage();
  await page.goto(base + 'usuarios.html?usuario=' + encodeURIComponent('DEMO\\eva'));
  await page.waitForSelector('table.t');
  // Un indicador por módulo; el de Planificación lleva sus roles (y se ven al desplegar la persona)
  const fila = page.locator('table.t tr.fila-u', { hasText: 'Eva Martín' }).first();
  assert.match(await fila.locator('.mi[title^="Planificación"]').getAttribute('title'), /Administrador[\s\S]*Responsable/);
  await fila.click(); await page.waitForSelector('tr.fila-det');
  assert.match(await page.locator('tr.fila-det .det-m', { hasText: 'Planificación' }).innerText(), /Administrador[\s\S]*Responsable/);
  await ctx.close();
});

test('proyecto: mientras el almacén publica lo pendiente al leer, el chip dice «Guardando…» (no «Sincronizado»)', { skip }, async () => {
  const ctx = await equipo(), page = await conPbs(ctx);
  await page.waitForFunction(() => !vxPending(cur()) && !VX.timer && !VX.busy);
  await page.evaluate(() => { VX.applying = true; update('P1', n => { n.tasks[0].pr = 30; }); VX.applying = false; clearTimeout(VX.timer); VX.timer = null; VX.estado = 'ok'; });
  await publicarComoOtro(page, ['T2;P2;Task;Pruebas;', 'T2;P2;Task;Pruebas en vuelo;', false]);
  const fases = await page.evaluate(async () => {
    const vistas = []; const quitar = VX.alm.on('estado', e => { if (e.fase === 'guardando') vistas.push(document.getElementById('vx-chip').dataset.fase); });
    await VX.alm.tareaSondeo().leer(); quitar(); return vistas;
  });
  assert.ok(fases.length > 0, 'el almacén publicó al leer');
  assert.deepEqual([...new Set(fases)], ['guardando']);
  await page.waitForFunction(() => !vxPending(cur()));
  assert.deepEqual(page.errors, []); await ctx.close();
});

test('proyecto: las líneas base viajan con la PBS; la elegida no', { skip }, async () => {
  const ctx = await equipo(), page = await conPbs(ctx);
  const r0 = (await oficial(page)).revision;
  await page.evaluate(() => elegirLineaBase(guardarLineaBase('Aprobada')));
  await page.waitForFunction(r => VX.rev > r && !vxPending(cur()), r0, { timeout: 10000 });
  const d = (await oficial(page)).dash;
  assert.deepEqual(d.lineasBase.map(l => l.nombre), ['Aprobada']);
  assert.equal('lineaBaseActiva' in d, false);
  assert.ok(await page.evaluate(() => !!cur().lineaBaseActiva));
  assert.deepEqual(page.errors, []); await ctx.close();
});

test('proyecto: dos equipos guardan cada uno una línea base a la vez: quedan las dos', { skip }, async () => {
  const ctx = await equipo(), page = await conPbs(ctx);
  await page.evaluate(() => { clearTimeout(VX.timer); VX.applying = true; guardarLineaBase('Mía'); VX.applying = false; clearTimeout(VX.timer); });
  await page.evaluate(async () => {
    const off = JSON.parse((await VX.io.leer(VX.P + '/pbs/pbs.json')).texto), b = await VX.io.bloquear(VX.P + '/pbs', 'pbs.json.lock', 'DEMO\\luis', 'OTRO', 30000, 5, 50);
    off.dash.lineasBase = [{ id: 'lb-otro', nombre: 'Suya', fecha: '2026-12-05', por: 'Luis Gómez', items: {} }]; off.revision++; off.publicadoPor = { cuenta: 'DEMO\\luis', nombre: 'Luis Gómez' };
    await VX.io.publicar(VX.P + '/pbs', 'pbs.json', 'pbs.json.lock', b.token, off.revision - 1, JSON.stringify(off), 5); await VX.io.liberar(VX.P + '/pbs', 'pbs.json.lock', b.token);
  });
  await page.evaluate(() => vxSync());
  await page.waitForFunction(() => !vxPending(cur()) && (cur().lineasBase || []).length === 2, null, { timeout: 10000 });
  assert.deepEqual((await oficial(page)).dash.lineasBase.map(l => l.nombre).sort(), ['Mía', 'Suya']);
  assert.deepEqual(await page.evaluate(() => VX.conflictos.length), 0);
  assert.deepEqual(page.errors, []); await ctx.close();
});
