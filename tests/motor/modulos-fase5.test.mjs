// Planificación y Calificación: API pública, ganchos y paquete, sobre una carpeta de proyecto simulada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as MOD from '../../app/motor/modulos.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import * as PLAN from '../../app/modulos/planificacion/js/publico.js';
import * as CAL from '../../app/modulos/calificacion/js/publico.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/F5', [ana, luis, eva, castillo, , ferrer, marta] = PR.DEMO_USUARIOS;
const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors';
async function proyecto() {
  const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true });
  await io.escribir(P + '/pbs/pbs.json', JSON.stringify({ formato: 'vertice-pbs', version: 1, revision: 3, dash: { title: 'PBS', csv: [H, 'P1;;Product;"Producto; A";;;On Track;;;;;M. Castillo;;2027-01-01;2027-06-30;;;;;', 'S1;P1;System;Sistema 1;;;;;;;;Luis Gómez;;;;;;;;'].join('\n') } }));
  await io.escribir(P + '/calificacion/catalogo.json', JSON.stringify({ normas: [] }));
  await io.escribir(P + '/calificacion/programas/q1.json', JSON.stringify({ id: 'q1', nombre: 'UAS', nodos: [{ id: 'n1' }, { id: 'n2' }], base: [{}, {}, {}], baselines: [] }));
  return io;
}

test('cuatro módulos con roles estándar: el registro de la demo asigna los de Planificación y Calificación', async () => {
  assert.deepEqual(MOD.ids(), ['requisitos', 'vv', 'planificacion', 'calificacion', 'roadmap', 'costes', 'cuadro']);
  const io = await proyecto(), R = await PR.leerRegistro(io, P);
  assert.deepEqual(PR.rolesEn(R, eva.cuenta, 'planificacion'), ['admin', 'resp']); assert.deepEqual(PR.rolesEn(R, luis.cuenta, 'planificacion'), ['tec']);
  assert.deepEqual(PR.rolesEn(R, castillo.cuenta, 'planificacion'), ['rev']); assert.deepEqual(PR.rolesEn(R, ferrer.cuenta, 'calificacion'), ['rev']);
  assert.deepEqual(PR.rolesEn(R, marta.cuenta, 'calificacion'), []);
  assert.ok(PR.puedeGestionar(R, eva.cuenta, 'calificacion') && !PR.puedeGestionar(R, luis.cuenta, 'calificacion'));
  assert.ok((await PR.verificarRegistro(R)).ok);
});

test('Planificación: API pública (nodos de la PBS) e información para el motor', async () => {
  const io = await proyecto(), pbs = await PLAN.leerPBS(io, P);
  assert.equal(pbs.revision, 3);
  assert.deepEqual(PLAN.nodos(pbs).map(n => [n.id, n.padre, n.tipo, n.nombre, n.responsable]), [['P1', null, 'Producto', 'Producto; A', 'M. Castillo'], ['S1', 'P1', 'Sistema', 'Sistema 1', 'Luis Gómez']]);
  const inf = await PR.infoProyecto(io, P); assert.equal(inf.modulos.planificacion.hay, true);
  assert.equal(MOD.leerRef('plan:P1').modulo, 'planificacion');
});

test('Calificación: API pública (programas) e información para el motor', async () => {
  const io = await proyecto();
  assert.deepEqual(await CAL.programas(io, P), [{ id: 'q1', nombre: 'UAS', elementos: 2, requisitos: 3, baselines: 0 }]);
  assert.equal((await PR.infoProyecto(io, P)).modulos.calificacion.programas, 1);
});

test('paquete .vertice con los cuatro módulos: se comprueba cada parte y se importa en otra carpeta', async () => {
  const io = await proyecto();
  await io.escribir(P + '/calificacion/programas/q1.lock', JSON.stringify({ usuario: 'Ana' }));
  const paq = await PR.exportarPaquete(io, P, ana), rs = paq.ficheros.map(f => f.ruta);
  assert.ok(rs.includes('pbs/pbs.json') && rs.includes('calificacion/programas/q1.json') && !rs.some(r => r.endsWith('.lock')));
  const c = await PR.comprobarPaquete(paq);
  assert.ok(c.ok, c.problemas.join('; ')); assert.ok(c.resumen.textos.includes('PBS con 2 nodos') && c.resumen.textos.includes('1 programa de calificación'));
  const malo = JSON.parse(JSON.stringify(paq)), f = malo.ficheros.find(x => x.ruta === 'pbs/pbs.json');
  f.texto = JSON.stringify({ formato: 'otro' }); f.sha256 = await (await import('../../app/motor/util.js')).sha256(f.texto);
  malo.hash = await (await import('../../app/motor/util.js')).sha256((await import('../../app/motor/util.js')).canon(malo.ficheros.map(x => [x.ruta, x.sha256])));
  assert.match((await PR.comprobarPaquete(malo)).problemas.join(' '), /no es una PBS/);
  await PR.importarPaquete(io, 'red/COPIA', ana, paq);
  assert.equal((await PLAN.leerPBS(io, 'red/COPIA')).revision, 3); assert.equal((await CAL.programas(io, 'red/COPIA')).length, 1);
});

test('nodos() devuelve el TRL de la PBS', () => {
  const pbs = { dash: { csv: 'ID;Parent_ID;Type;Name;TRL;Status;Start;Due\nA;;Product;Energía;5;OK;2026-01-01;2027-03-31\nB;A;System;Sin TRL;;OK;;\nC;A;Component;Cero;0;OK;;' } };
  const ns = PLAN.nodos(pbs);
  assert.equal(ns[0].trl, 5); assert.equal(ns[1].trl, null); assert.equal(ns[2].trl, null);
  assert.equal(ns[0].fin, '2027-03-31');
});

test('Cuadro de mando: el rol estándar Revisor se llama Dirección, con su ayuda', () => {
  const c = MOD.catalogo(null, 'cuadro');
  assert.deepEqual(c.map(r => [r.id, r.nombre]), [['admin', 'Administrador'], ['rev', 'Dirección']]);
  assert.match(c[1].desc, /indicadores/);
  assert.deepEqual(MOD.rolesFijos('cuadro'), { admin: 'Administrador', rev: 'Dirección' });
  assert.equal(MOD.catalogo(null, 'vv').find(r => r.estandar === 'rev').nombre, 'Revisor', 'los demás no cambian');
});
