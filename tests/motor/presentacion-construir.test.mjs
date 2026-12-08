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

test('planificación: línea base LB-CDR con todas las actividades y los dos subcontratos con pedido', async () => {
  const { io } = await construir([CM, CP]);
  const pbs = await leerPBS(io, P), lb = pbs.dash.lineasBase.find(l => l.nombre === 'LB-CDR');
  assert.equal(lb.fecha, H.costes.lineaBase.fecha);
  for (const t of H.edt) assert.deepEqual(lb.items[t.id], { s: t.inicio, e: t.fin }, t.id);
  for (const s of H.costes.subcontratos) {
    const nodo = H.edt.find(t => t.id === s.actividad).nodo, d = pbs.dash.subc[nodo];
    assert.ok(d && d.po, nodo); assert.equal(d.award, s.proveedor); assert.equal(d.st, 'En curso');
    assert.ok(pbs.dash.nodePlans[nodo].find(i => i.id === s.actividad).res.includes('Subcontratación'), s.actividad);
  }
});

import { leerProveedores } from '../../app/motor/proveedores.js';
test('proveedores: las empresas de los subcontratos están en la lista del motor y cada paquete tiene ofertas y adjudicación', async () => {
  const { io } = await construir([CM, CP]);
  const lista = (await leerProveedores(io, P)).lista, nombres = lista.map(p => p.nombre);
  const pbs = await leerPBS(io, P);
  for (const s of H.costes.subcontratos) {
    assert.ok(nombres.includes(s.proveedor), s.proveedor);
    const d = pbs.dash.subc[H.edt.find(t => t.id === s.actividad).nodo];
    assert.ok(d.offers.length >= 2, 'ofertas de ' + s.actividad);
    for (const o of d.offers) assert.ok(nombres.includes(o.prov), o.prov);
    assert.deepEqual(d.offers.filter(o => o.st === 'Adjudicada').map(o => o.prov), [s.proveedor]);
    assert.ok(d.offers.some(o => o.st === 'No adjudicada'));
  }
});

import * as CRM from '../../herramientas/presentacion/construir/roadmap.mjs';
import { leer as leerRoad } from '../../app/modulos/roadmap/js/publico.js';
import { objetosTrazables as trazablesRoad } from '../../app/modulos/roadmap/js/motor.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
/* El validador de SinerMap (el que hace que la página rechace un escenario y cargue su demo). */
function validarEscenario(ds) {
  const s = readFileSync(new URL('../../app/modulos/roadmap/js/sinermap.js', import.meta.url), 'utf8');
  const cod = s.slice(s.indexOf('const esc='), s.indexOf('/* ---------- motor unificado'));
  return JSON.parse(vm.runInNewContext(cod + '\nJSON.stringify(validate(ds))', { ds: JSON.parse(JSON.stringify(ds)) }));
}
test('roadmap: escenario válido con la familia, las capacidades de la historia, la decisión y los hitos', async () => {
  const { io, ctx } = await construir([CM, CRM]);
  const e = (await leerRoad(io, P)).escenario;
  assert.deepEqual(validarEscenario(e), []);
  assert.equal(e.meta.fechaSituacion, F);
  assert.ok(e.familias.some(f => f.id === H.roadmap.familia.id && f.nombre === H.roadmap.familia.nombre));
  for (const c of H.roadmap.capacidades) { assert.ok(e.capacidades.some(x => x.id === c.id && x.nombre === c.nombre), c.id); assert.equal(ctx.road.capacidades[c.id], 'road:' + c.id); }
  assert.ok(e.decisiones.some(d => d.id === H.roadmap.decision.id));
  assert.ok(e.incrementos.some(h => h.tipo === 'demostrador') && e.incrementos.some(h => h.tipo === 'IOC'));
  const refs = new Set((await trazablesRoad(io, P)).map(o => o.ref));
  for (const c of H.roadmap.capacidades) assert.ok(refs.has('road:' + c.id), c.id);
});
test('trazas de roadmap: cada capacidad con sus requisitos; CAP-NOC queda suelta', async () => {
  const { io } = await construir([CM, CR, CRM, CT]);
  const es = (await leerEnlaces(io, P)).filter(e => e.activo);
  for (const c of H.roadmap.capacidades) for (const r of c.requisitos) assert.ok(es.some(e => e.de === 'road:' + c.id && e.a === 'req:' + r), `${c.id}–${r}`);
  assert.ok(!es.some(e => e.de === 'road:CAP-NOC' || e.a === 'road:CAP-NOC'));
});

import * as CCO from '../../herramientas/presentacion/construir/costes.mjs';
import { leer as leerCostes } from '../../app/modulos/costes/js/publico.js';
test('costes: tasas, partidas de toda la EDT, reales, compromisos con el pedido de Planificación y línea base del CDR', async () => {
  const { io } = await construir([CM, CP, CCO]);
  const d = await leerCostes(io, P), pbs = await leerPBS(io, P);
  assert.deepEqual(Object.keys(d.partidas).sort(), H.edt.map(t => t.id).sort());
  const ids = [...Object.values(d.partidas).flat(), ...d.reales].map(x => x.id);
  assert.ok(ids.every(Boolean)); assert.equal(new Set(ids).size, ids.length, 'ids únicos');
  assert.equal(d.reales.length, H.costes.reales.length);
  for (const s of H.costes.subcontratos) {
    const nodo = H.edt.find(t => t.id === s.actividad).nodo, c = d.compromisos[nodo];
    assert.equal(c.po, pbs.dash.subc[nodo].po); assert.equal(c.importe, s.importe); assert.equal(c.fecha, s.fecha);
    assert.ok(d.reales.filter(r => r.actividad === s.actividad && r.categoria === 'subcontratación').every(r => r.po === c.po), 'facturas con su pedido');
  }
  const lb = d.lineasBase.find(l => l.id === d.lineaBase);
  assert.equal(lb.nombre, 'LB-CDR'); assert.equal(lb.fechaPlan, H.costes.lineaBase.fecha);
  assert.deepEqual(Object.keys(lb.actividades).sort(), H.edt.map(t => t.id).sort());
  assert.equal(Math.round(lb.bac), Math.round(H.edt.reduce((s, t) => s + CP.presupuesto(H, t), 0)));
});

import { generarBruto } from '../../herramientas/proyecto-presentacion.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
test('fase 1: el paquete en bruto es válido y lleva la fecha de referencia', async () => {
  const a = await generarBruto({ fechaRef: F });
  const c = await PR.comprobarPaquete(a); assert.ok(c.ok, c.problemas.join('; '));
  const ficha = JSON.parse(a.ficheros.find(f => f.ruta === 'proyecto.json').texto);
  assert.equal(ficha.codigo, 'ATALAYA-200'); assert.deepEqual(ficha.presentacion, { fechaRef: F });
  for (const m of ['requisitos.json', 'baselines/', 'pbs/', 'vv/', 'calificacion/', 'roadmap/', 'costes/', 'enlaces/']) assert.ok(a.ficheros.some(f => f.ruta.startsWith(m)), m);
});
/* Los contadores de módulo del motor (ids de enlaces, sellos) empiezan en cada proceso: el determinismo es el del CLI. */
test('fase 1: dos ejecuciones del generador con la misma fecha dan los mismos ficheros', () => {
  const dir = mkdtempSync(join(tmpdir(), 'atalaya-')), cli = new URL('../../herramientas/proyecto-presentacion.mjs', import.meta.url).pathname;
  try {
    const firma = n => { const f = join(dir, n + '.vertice'); execFileSync(process.execPath, [cli, '--fecha', F, '--salida', f]); return JSON.parse(readFileSync(f, 'utf8')).ficheros.map(x => [x.ruta, x.sha256]); };
    assert.deepEqual(firma('a'), firma('b'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('motor: los superusuarios de la historia (cuenta de escritorio) se dan de alta además de Ana', async () => {
  const H2 = { ...H, superusuarios: [{ cuenta: 'prueba01@equipo', nombre: 'Persona de prueba' }] };
  const io = new IoSimulado(new KvMemoria()), r = fijarReloj(F);
  try { await CM.construir(io, P, H2); } finally { r(); }
  const R = await PR.leerRegistro(io, P);
  assert.equal(PR.usuarioDe(R, 'prueba01@equipo')?.nombre, 'Persona de prueba');
  assert.ok(PR.esSuper(R, 'PRUEBA01@EQUIPO'), 'superusuario; la cuenta no distingue mayúsculas');
  assert.ok(PR.esSuper(R, PR.DEMO_USUARIOS[0].cuenta), 'Ana sigue siendo superusuaria');
});
