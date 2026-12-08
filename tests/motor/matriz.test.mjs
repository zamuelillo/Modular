// Matriz de trazabilidad de Requisitos (2.0.11): directa, inversa, huecos, base de baseline y resumen publicado.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as RQP from '../../app/modulos/requisitos/js/publico.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const P = 'red/UAV-X1';
function doc() {
  const d = M.documentoNuevo({ nombre: 'UAV', codigo: 'UAV', cuenta: 'DEMO\\ana' });
  const s = M.sistemaNuevo({ codigo: 'EPS', nombre: 'Energía' }); d.sistemas[s.uid] = s;
  const nuevo = (x) => { const r = M.requisitoNuevo(d, { sistema: s.uid, cuenta: 'DEMO\\ana', ...x }); d.requisitos[r.uid] = r; return r; };
  const r0 = nuevo({ nivel: 'L0', titulo: 'Autonomía', estado: 'Aprobado' });
  const r1 = nuevo({ nivel: 'L1', titulo: 'Batería', padre: r0.uid, estado: 'Aprobado' });
  const r2 = nuevo({ nivel: 'L1', titulo: 'Huérfano', estado: 'En revisión' });
  const r3 = nuevo({ nivel: 'L1', titulo: 'Retirado', padre: r0.uid, estado: 'Eliminado' });
  const plan = (r, x = {}) => { const p = M.planNuevo({ requisito: r.uid, cuenta: 'DEMO\\ana', ...x }); d.planesVV[p.uid] = p; return p; };
  const p0 = plan(r0, { metodo: 'A', estadoVV: 'Aprobado' });
  const p1 = plan(r1, { metodo: 'T' });
  const l = M.relacionNueva({ de: r1.uid, a: r2.uid, tipo: 'depende' }); d.relaciones[l.uid] = l;
  d.revision = 7;
  return { d, r0, r1, r2, r3, p0, p1 };
}
const enl = ({ r1, r3, p1 }, st = 'OK') => ({
  enlaces: [
    { uid: 'e1', activo: true, de: 'vv:ACT-1', a: 'req:' + r1.id, ensayo: 'ACT-1', requisito: r1.uid, requisitoId: r1.id, plan: p1.uid },
    { uid: 'e2', activo: true, de: 'vv:ACT-9', a: 'req:' + r3.id, ensayo: 'ACT-9', requisito: r3.uid, requisitoId: r3.id },
    { uid: 'e3', activo: true, de: 'road:CAP-1', a: 'req:' + r1.id },
    { uid: 'e4', activo: false, de: 'plan:P-1', a: 'req:' + r1.id }],
  resumenVV: { ensayos: [{ id: 'ACT-1', nombre: 'Ensayo de batería', st }, { id: 'ACT-9', nombre: 'Viejo', st: 'OK' }] }
});

test('matriz directa: una fila por requisito activo con planes, actividades, trazas y huecos', () => {
  const x = doc(), m = RQP.matrizTrazabilidad(x.d, enl(x));
  assert.deepEqual(m.directa.map(f => f.id), [x.r0.id, x.r1.id, x.r2.id]);
  const f1 = m.directa.find(f => f.uid === x.r1.uid);
  assert.equal(f1.padre, x.r0.id); assert.equal(f1.sistema, 'EPS'); assert.equal(f1.rev, 1);
  assert.deepEqual(f1.relaciones, [{ tipo: 'depende', id: x.r2.id, sentido: 'sale' }]);
  assert.equal(f1.planes.length, 1);
  assert.deepEqual(f1.planes[0].actividades, [{ id: 'ACT-1', nombre: 'Ensayo de batería', st: 'OK' }]);
  assert.equal(f1.planes[0].estado, 'Aprobado'); assert.equal(f1.planes[0].origen, 'vv');
  assert.deepEqual(f1.trazas.map(t => t.ref), ['road:CAP-1', 'vv:ACT-1'], 'la traza retirada no cuenta');
  assert.equal(f1.verificado, true); assert.deepEqual(f1.huecos, []);
  const f0 = m.directa.find(f => f.uid === x.r0.uid);
  assert.deepEqual(f0.hijos, [x.r1.id], 'los eliminados no cuentan como hijos');
  assert.equal(f0.planes[0].origen, 'declarado'); assert.equal(f0.verificado, true); assert.deepEqual(f0.huecos, []);
  const f2 = m.directa.find(f => f.uid === x.r2.uid);
  assert.deepEqual(f2.huecos.sort(), ['sin-aprobar', 'sin-padre', 'sin-plan']);
  assert.deepEqual(f2.relaciones, [{ tipo: 'depende', id: x.r1.id, sentido: 'entra' }]);
});

test('matriz: fallo en V&V, plan vacío e hijos sin verificar', () => {
  const x = doc(), m = RQP.matrizTrazabilidad(x.d, enl(x, 'FALLO'));
  const f1 = m.directa.find(f => f.uid === x.r1.uid), f0 = m.directa.find(f => f.uid === x.r0.uid);
  assert.equal(f1.fallido, true); assert.equal(f1.verificado, false); assert.ok(f1.huecos.includes('fallido'));
  assert.ok(f0.huecos.includes('hijos-sin-verificar'));
  const m2 = RQP.matrizTrazabilidad(x.d, { enlaces: [], resumenVV: null });
  assert.ok(m2.directa.find(f => f.uid === x.r1.uid).huecos.includes('plan-vacio'), 'plan sin actividad y sin estado declarado');
  assert.ok(RQP.HUECOS['plan-vacio'] && RQP.HUECOS['sin-plan'], 'cada hueco tiene su texto');
});

test('matriz inversa: cada objeto enlazado con los requisitos que cubre; actividad sobre un retirado es un hueco', () => {
  const x = doc(), m = RQP.matrizTrazabilidad(x.d, enl(x));
  assert.deepEqual(m.inversa.map(o => o.ref), ['road:CAP-1', 'vv:ACT-1', 'vv:ACT-9']);
  const a1 = m.inversa.find(o => o.ref === 'vv:ACT-1');
  assert.equal(a1.modulo, 'V&V'); assert.equal(a1.nombre, 'Ensayo de batería'); assert.deepEqual(a1.requisitos, [x.r1.id]); assert.deepEqual(a1.huecos, []);
  assert.deepEqual(m.inversa.find(o => o.ref === 'vv:ACT-9').huecos, ['actividad-retirado']);
  assert.equal(m.inversa.find(o => o.ref === 'road:CAP-1').modulo, 'Roadmap');
  assert.equal(m.resumen.huecos, m.directa.reduce((n, f) => n + f.huecos.length, 0) + 1);
});

test('matriz sobre la baseline: texto de la baseline, estado de verificación actual y cambio marcado', () => {
  const x = doc(), b = { id: 'PDR', nombre: 'PDR', estado: 'cerrada', requisitos: [
    { uid: x.r0.uid, id: x.r0.id, rev: 1, estado: 'Aprobado', nivel: 'L0', sistema: 'EPS', padre: null, titulo: 'Autonomía (PDR)', planes: [{ metodo: 'A', moc: 4, fase: 'Desarrollo' }] },
    { uid: x.r1.uid, id: x.r1.id, rev: 1, estado: 'Aprobado', nivel: 'L1', sistema: 'EPS', padre: x.r0.id, titulo: 'Batería', planes: [{ metodo: 'T', moc: 4, fase: 'Desarrollo' }] }] };
  x.r1.rev = 3;
  const m = RQP.matrizTrazabilidad(x.d, { ...enl(x), baseline: b });
  assert.equal(m.base, 'PDR');
  assert.deepEqual(m.directa.map(f => f.id), [x.r0.id, x.r1.id]);
  assert.equal(m.directa[0].titulo, 'Autonomía (PDR)');
  const f1 = m.directa[1]; assert.equal(f1.rev, 1); assert.equal(f1.revActual, 3); assert.equal(f1.cambiado, true);
  assert.equal(f1.planes[0].estado, 'Aprobado', 'estado de verificación actual');
});

test('csv de la matriz: BOM, separador «;» y comillas', () => {
  const x = doc(); x.r1.titulo = 'Batería; "Li-ion"';
  const t = RQP.csvMatriz(RQP.matrizTrazabilidad(x.d, enl(x)), 'directa');
  assert.ok(t.startsWith('﻿')); assert.match(t.slice(1).split('\r\n')[0], /^ID;/);
  assert.match(t, /"Batería; ""Li-ion"""/);
  assert.match(RQP.csvMatriz(RQP.matrizTrazabilidad(x.d, enl(x)), 'inversa').slice(1).split('\r\n')[0], /^Objeto;/);
});

test('resumen de Requisitos: todos los requisitos con su verificación; se escribe solo si cambia', async () => {
  const x = doc(), io = new IoSimulado(new KvMemoria());
  const r = RQP.resumenRequisitos(x.d, { ...enl(x), baseline: { id: 'PDR', estado: 'cerrada', requisitos: [{ uid: x.r1.uid, rev: 1 }] } });
  assert.equal(r.formato, RQP.FORMATO_RESUMEN); assert.equal(r.revision, 7); assert.equal(r.baseline, 'PDR');
  const q = r.requisitos.find(y => y.uid === x.r1.uid);
  assert.deepEqual(Object.keys(q).sort(), ['estado', 'fallido', 'id', 'padre', 'planes', 'ref', 'rev', 'revBaseline', 'titulo', 'uid', 'verificado'].sort());
  assert.equal(q.ref, 'req:' + x.r1.id); assert.equal(q.padre, x.r0.id); assert.equal(q.revBaseline, 1); assert.equal(q.verificado, true);
  assert.deepEqual(q.planes, [{ uid: x.p1.uid, estado: 'Aprobado', origen: 'vv' }]);
  assert.ok(r.requisitos.some(y => y.uid === x.r3.uid && y.estado === 'Eliminado'), 'los retirados también, para que Roadmap los descarte');
  assert.equal(await RQP.escribirResumen(io, P, r), true);
  const g = (await RQP.leerResumen(io, P)).generado; assert.ok(g);
  assert.equal(await RQP.escribirResumen(io, P, r), false, 'igual: no se reescribe');
  assert.equal((await RQP.leerResumen(io, P)).generado, g);
});

test('resumen de Requisitos: apunta la versión del resumen de V&V que usó (fuentes)', () => {
  const x = doc();
  assert.deepEqual(RQP.resumenRequisitos(x.d, { ...enl(x), resumenVV: { ...enl(x).resumenVV, generado: '2026-12-01T10:00:00.000Z' } }).fuentes, { vv: '2026-12-01T10:00:00.000Z' });
  assert.deepEqual(RQP.resumenRequisitos(x.d, {}).fuentes, { vv: null });
});
