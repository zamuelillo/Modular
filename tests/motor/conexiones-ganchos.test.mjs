// Conexiones (2.0.x): cada módulo publica en objetosTrazables de qué cuelga cada elemento (cuelgaDe).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as MOD from '../../app/motor/modulos.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import { carpetaAlmacen } from '../../app/modulos/requisitos/js/publico.js';
import * as PLAN from '../../app/modulos/planificacion/js/publico.js';

globalThis.location = globalThis.location || { search: '' };
const P = PR.CARPETA_DEMO;
const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors';
const req = (uid, id, o = {}) => ({ uid, id, rev: 1, estado: 'Aprobado', titulo: id, texto: 'El sistema debe ' + id, nivel: 'L1', ...o });
async function proyecto() {
  const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true });
  await io.escribir(P + '/pbs/pbs.json', JSON.stringify({ formato: 'vertice-pbs', revision: 1, dash: { title: 'PBS', csv: [H, 'TAC;;Product;Dron táctico;;;On Track;;;;;Eva;;;;;;;;', 'TAC-AIR;TAC;System;Célula;;;At Risk;;;;;Luis;;;;;;;;'].join('\n') } }));
  await io.escribir(P + '/calificacion/catalogo.json', JSON.stringify({ normas: [{ id: 'n1', codigo: 'MIL-STD-461G', titulo: 'EMC', requisitos: [{ id: 'r1', ref: 'RE102', titulo: 'Emisiones radiadas' }] }] }));
  await io.escribir(P + '/calificacion/programas/q1.json', JSON.stringify({ id: 'q1', nombre: 'UAS', nodos: [{ id: 's', nombre: 'UAS', tipo: 'sistema' }, { id: 'e', nombre: 'Datalink', tipo: 'equipo', parentId: 's' },
      { id: 'r', nombre: 'Rama', tipo: 'rama', parentId: 's' }, { id: 'r0', nombre: 'Rama raíz', tipo: 'rama' }],
    base: [{ id: 'b1', nodoId: 'e', normaId: 'n1', reqId: 'r1', aplicabilidad: 'aplica', justificacion: '', mocs: [], estado: 'Propuesto', evidencia: '' },
      { id: 'b2', nodoId: 'r', normaId: 'n1', reqId: 'r1', aplicabilidad: 'aplica', justificacion: '', mocs: [], estado: 'Propuesto', evidencia: '' },
      { id: 'b3', nodoId: 'r0', normaId: 'n1', reqId: 'r1', aplicabilidad: 'aplica', justificacion: '', mocs: [], estado: 'Propuesto', evidencia: '' }], baselines: [] }));
  const d = { formato: M.FORMATO, revision: 1, proyecto: { codigo: 'X', nombre: 'X' },
    sistemas: { S: { uid: 'S', codigo: 'SYS', nombre: 'Sistema' }, S1: { uid: 'S1', codigo: 'SUB', nombre: 'Subsistema', padre: 'S' } },
    requisitos: { u1: req('u1', 'R-1', { sistema: 'S1' }), u11: req('u11', 'R-1.1', { padre: 'u1' }), u2: req('u2', 'R-2', { estado: 'Rechazado' }), u3: req('u3', 'R-3', { padre: 'u2' }) } };
  await io.escribir((await carpetaAlmacen(io, P)) + '/requisitos.json', JSON.stringify(d));
  return io;
}

test('Requisitos: requisitos y sistemas con cuelgaDe', async () => {
  const io = await proyecto(), o = (await MOD.llamar('objetosTrazables', io, P)).requisitos, de = r => o.find(x => x.ref === r)?.cuelgaDe || [];
  assert.deepEqual(de('req:R-1.1'), ['req:R-1']);
  assert.deepEqual(de('req:R-1'), ['req:sis/SUB']);
  assert.deepEqual(de('req:sis/SUB'), ['req:sis/SYS']);
  const sys = o.find(x => x.ref === 'req:sis/SYS');
  assert.equal(sys.tipo, 'sistema'); assert.equal(sys.etiqueta, 'SYS'); assert.equal(sys.titulo, 'Sistema');
  assert.deepEqual(de('req:R-3'), [], 'su padre está Rechazado');
  assert.ok(o.some(x => x.ref === 'req:R-2'), 'el gancho no cambia su filtro: los Rechazado siguen');
});
test('Planificación: el nodo cuelga de su padre', async () => {
  const io = await proyecto(), o = (await MOD.llamar('objetosTrazables', io, P)).planificacion;
  assert.deepEqual(o.find(x => x.ref === 'plan:TAC-AIR').cuelgaDe, ['plan:TAC']);
  assert.deepEqual(o.find(x => x.ref === 'plan:TAC').cuelgaDe || [], []);
});
test('Planificación: con resumen sin padre, lo toma de la PBS', async () => {
  const io = await proyecto();
  await io.escribir(PLAN.rutaResumen(P), JSON.stringify({ formato: 'vertice-pbs-resumen', v: 1, nodos: [{ id: 'TAC', nombre: 'Dron táctico' }, { id: 'TAC-AIR', nombre: 'Célula del resumen' }] }));
  const o = (await MOD.llamar('objetosTrazables', io, P)).planificacion;
  assert.equal(o.find(x => x.ref === 'plan:TAC-AIR').titulo, 'Célula del resumen', 'lee el resumen');
  assert.deepEqual(o.find(x => x.ref === 'plan:TAC-AIR').cuelgaDe, ['plan:TAC']);
});
test('Planificación: sus hitos se pueden enlazar (plan:hito/<id>) y cuelgan de su nodo', async () => {
  const io = await proyecto();
  await io.escribir(PLAN.rutaResumen(P), JSON.stringify({ formato: 'vertice-pbs-resumen', v: 1, nodos: [{ id: 'TAC', nombre: 'Dron táctico' }], hitos: [{ id: 'H9', nodo: 'TAC', nombre: 'CDR', fecha: '2027-01-15' }] }));
  const h = (await MOD.llamar('objetosTrazables', io, P)).planificacion.find(x => x.ref === 'plan:hito/H9');
  assert.ok(h, 'el hito es enlazable');
  assert.equal(h.tipo, 'hito'); assert.equal(h.titulo, 'CDR'); assert.match(h.sub, /2027-01-15/);
  assert.deepEqual(h.cuelgaDe, ['plan:TAC']);
});
test('Calificación: elemento → padre o programa; requisito normativo → elemento', async () => {
  const io = await proyecto(), o = (await MOD.llamar('objetosTrazables', io, P)).calificacion, de = r => o.find(x => x.ref === r)?.cuelgaDe;
  assert.deepEqual(de('cal:q1/el/s'), ['cal:q1']);
  assert.deepEqual(de('cal:q1/el/e'), ['cal:q1/el/s']);
  assert.deepEqual(de('cal:q1/b1'), ['cal:q1/el/e']);
  assert.deepEqual(de('cal:q1/b2'), ['cal:q1/el/s'], 'colgado de una rama: cuelga del elemento publicado más cercano');
  assert.deepEqual(de('cal:q1/b3'), ['cal:q1'], 'sin elemento publicado encima: del programa');
});
