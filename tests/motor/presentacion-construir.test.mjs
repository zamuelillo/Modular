// Constructores del proyecto de presentación: cada uno deja su módulo como lo leen sus funciones públicas.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { leerEnlaces } from '../../app/motor/enlaces.js';
import { leerOficial, leerBaselines } from '../../app/modulos/requisitos/js/publico.js';
import { historia, ESTRELLA } from '../../herramientas/presentacion/historia.mjs';
import { fijarReloj } from '../../herramientas/presentacion/reloj.mjs';
import * as CM from '../../herramientas/presentacion/construir/motor.mjs';
import * as CR from '../../herramientas/presentacion/construir/requisitos.mjs';
import * as CT from '../../herramientas/presentacion/construir/trazas.mjs';

globalThis.location = globalThis.location || { search: '' };
const F = '2026-12-07', P = 'demo/ATALAYA-200', H = historia(F), ana = PR.DEMO_USUARIOS[0];
async function construir(pasos) {
  const io = new IoSimulado(new KvMemoria()), ctx = {}, r = fijarReloj(F);
  try { for (const p of pasos) Object.assign(ctx, await p.construir(io, P, H, ctx) || {}); } finally { r(); }
  return { io, ctx };
}

test('motor: ficha y registro de ATALAYA-200', async () => {
  const { io } = await construir([CM]);
  const inf = await PR.infoProyecto(io, P);
  assert.equal(inf.codigo, 'ATALAYA-200'); assert.equal(inf.nombre, H.proyecto.nombre);
  const R = await PR.leerRegistro(io, P);
  assert.equal(R.proyecto.codigo, 'ATALAYA-200'); assert.ok(PR.esSuper(R, ana.cuenta));
});
test('requisitos: todos los de la historia, con su padre, aprobados, línea base y el cambio del estrella', async () => {
  const { io } = await construir([CM, CR]);
  const d = await leerOficial(io, P), rs = Object.values(d.requisitos), por = Object.fromEntries(rs.map(r => [r.id, r]));
  for (const h of H.requisitos) {
    const r = por[h.id]; assert.ok(r, h.id);
    assert.equal(r.padre ? d.requisitos[r.padre].id : null, h.padre, h.id);
    assert.equal(d.sistemas[r.sistema].codigo, h.sistema, h.id);
    assert.equal(r.estado, 'Aprobado', h.id);
  }
  assert.equal(por[ESTRELLA].rev, 2); assert.match(por[ESTRELLA].texto, /1\.6 kWh/);
  const bl = await leerBaselines(io, P), lb = bl.find(b => b.nombre === 'LB-CDR');
  assert.ok(lb && lb.estado === 'cerrada' && lb.cerrada.startsWith(H.lineaBaseRequisitos.fecha), JSON.stringify(lb && { e: lb.estado, c: lb.cerrada }));
  assert.equal(lb.requisitos.find(r => r.id === ESTRELLA).rev, 1, 'la línea base guarda la revisión anterior');
});
test('trazas: requisito↔V&V y nodo↔requisito de la historia, con versiones', async () => {
  const { io } = await construir([CM, CR, CT]);
  const es = (await leerEnlaces(io, P)).filter(e => e.activo), hay = (a, b) => es.some(e => (e.de === a && e.a === b) || (e.de === b && e.a === a));
  for (const a of H.vv) for (const r of a.requisitos) assert.ok(hay('vv:' + a.id, 'req:' + r), `${a.id}–${r}`);
  for (const n of H.pbs) for (const r of n.requisitos) assert.ok(hay('plan:' + n.id, 'req:' + r), `${n.id}–${r}`);
  const est = es.find(e => e.de === 'plan:ATA-ENE' && e.a === 'req:' + ESTRELLA);
  assert.equal(est.versiones['req:' + ESTRELLA], 'rev 1');
});

import * as CP from '../../herramientas/presentacion/construir/planificacion.mjs';
import { leerPBS, nodos as nodosPBS } from '../../app/modulos/planificacion/js/publico.js';
import { comprobarPaquete as comprobarPlan } from '../../app/modulos/planificacion/js/motor.js';
test('planificación: la PBS con todos los nodos y sus actividades con fechas', async () => {
  const { io } = await construir([CM, CP]);
  const pbs = await leerPBS(io, P), ns = nodosPBS(pbs), por = Object.fromEntries(ns.map(n => [n.id, n]));
  for (const h of H.pbs) { assert.ok(por[h.id], h.id); assert.equal(por[h.id].padre || null, h.padre, h.id); }
  const filas = pbs.dash.csv.split('\n'), tareas = filas.filter(f => f.split(';')[2] === 'Task');
  assert.equal(tareas.length, H.edt.length);
  for (const t of H.edt) { const c = filas.find(f => f.startsWith(t.id + ';')).split(';'); assert.equal(c[1], t.nodo); assert.equal(c[13], t.inicio); assert.equal(c[14], t.fin); }
  assert.match(filas.find(f => f.startsWith('ATA;')), /CDR:\d{4}-\d{2}-\d{2}/);
  assert.equal(pbs.proyecto.codigo, 'ATALAYA-200');
  const f = { texto: JSON.stringify(pbs) }; assert.deepEqual(comprobarPlan(r => r === 'pbs/pbs.json' ? f : null).problemas, []);
});

import * as CV from '../../herramientas/presentacion/construir/vv.mjs';
import { abrirColeccion } from '../../app/motor/almacen/coleccion.js';
test('V&V: proyecto vinculado, actividades y ejecuciones de la historia, con el vuelo fallido y su repetición', async () => {
  const { io, ctx } = await construir([CM, CR, CV]);
  const col = abrirColeccion(io, P + '/vv', { quien: () => ana.cuenta, sondeoMs: 1e9 }), base = 'proyectos/' + ctx.vv.proyecto;
  const g = async r => (await col.doc(r).get()).data(), pr = await g(base); assert.equal(pr.vinculo.carpeta, P); assert.equal(pr.proyecto.codigo, 'ATALAYA-200');
  for (const a of H.vv) { const e = await g(`${base}/ensayos/${a.id}`); assert.ok(e, a.id); assert.deepEqual(e.verifica, a.requisitos, a.id); }
  const ejs = [];
  for (let n = 1; n <= ctx.vv.ejecuciones; n++) ejs.push(await g(`${base}/ejecuciones/E${n}`));
  const sys1 = ejs.filter(e => e.ensayo === 'SYS-01');
  assert.deepEqual(sys1.map(e => e.valores.c1), [82, 93]);
  assert.equal(ejs.length, H.vv.reduce((s, a) => s + a.ejecuciones.length, 0));
  for (const r of H.requisitos) assert.ok(await g(`${base}/requisitos/${r.id}`), 'espejo ' + r.id);
});
test('V&V: el vuelo fallido abre la no conformidad NC con su acción', async () => {
  const { io, ctx } = await construir([CM, CR, CV]);
  const col = abrirColeccion(io, P + '/vv', { quien: () => ana.cuenta, sondeoMs: 1e9 });
  const docs = await io.listar(P + '/vv/vertice/proyectos/' + ctx.vv.proyecto + '/ncs').catch(() => []);
  assert.equal(docs.length, 1);
  const nc = (await col.doc(`proyectos/${ctx.vv.proyecto}/ncs/${docs[0].n.replace(/\.json$/, '')}`).get()).data();
  assert.equal(nc.origen.ensayo, 'SYS-01'); assert.match(nc.accion, /1,6 kWh/); assert.deepEqual(nc.requisitos, ['ATA-L0-001']);
});

import * as CC from '../../herramientas/presentacion/construir/calificacion.mjs';
import { leerProgramas, catalogo as catCal, resumir } from '../../app/modulos/calificacion/js/publico.js';
test('calificación: un programa con los elementos y la normativa de la historia, evidencias según V&V', async () => {
  const { io, ctx } = await construir([CM, CC]);
  const ps = await leerProgramas(io, P), cat = await catCal(io, P);
  assert.equal(ps.length, 1); const p = ps[0];
  assert.equal(p.nodos.length, H.calificacion.elementos.length);
  assert.equal(p.base.length, H.calificacion.requisitos.length);
  assert.ok(p.base.every(b => b.aplicabilidad === 'aplica' && b.mocs.length));
  const r = resumir(ps, cat, ['Propuesto', 'Acordado', 'En curso', 'Evidencia emitida', 'Cerrado']);
  assert.ok(r.items.every(i => i.norma), 'cada ítem resuelve su norma en el catálogo');
  assert.equal(r.items.filter(i => i.requisito).length, H.calificacion.requisitos.filter(q => q.ref).length, 'cada ref existe en el catálogo');
  assert.ok(r.items.some(i => i.estado === 'Cerrado') && r.items.some(i => i.estado !== 'Cerrado'));
  assert.equal(Object.keys(ctx.cal.items).length, H.calificacion.requisitos.length);
  assert.equal(ctx.cal.programa, p.id);
});
test('trazas de calificación: normativa↔V&V y elemento↔PBS', async () => {
  const { io, ctx } = await construir([CM, CR, CC, CT]);
  const es = (await leerEnlaces(io, P)).filter(e => e.activo), pg = ctx.cal.programa;
  for (const [k, q] of H.calificacion.requisitos.entries()) assert.ok(es.some(e => e.de === `cal:${pg}/${ctx.cal.items[k]}` && e.a === 'vv:' + q.actividad), q.titulo);
  for (const e of H.calificacion.elementos.filter(x => x.tipo !== 'rama')) assert.ok(es.some(x => x.de === `cal:${pg}/el/${e.id}` && x.a === 'plan:' + e.nodoPbs), e.id);
  assert.ok(!es.some(x => x.de === `cal:${pg}/el/el-aire`), 'las ramas no se enlazan');
});
