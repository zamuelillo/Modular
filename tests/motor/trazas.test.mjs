// Etapa 1 de las trazas entre módulos: trazas genéricas con el motor, objetos trazables de cada módulo (ganchos),
// enlaces directos (?ir=) y resúmenes públicos de Planificación y Calificación.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as MOD from '../../app/motor/modulos.js';
import * as ENL from '../../app/motor/enlaces.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import * as CAL from '../../app/modulos/calificacion/js/publico.js';

globalThis.location = globalThis.location || { search: '' };
const P = PR.CARPETA_DEMO, [ana] = PR.DEMO_USUARIOS, autor = { por: ana.nombre, cuenta: ana.cuenta, perfil: 'requisitos' };
const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors';
async function proyecto() {
  const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true });
  await io.escribir(P + '/pbs/pbs.json', JSON.stringify({ formato: 'vertice-pbs', revision: 1, dash: { title: 'PBS', csv: [H, 'TAC;;Product;Dron táctico;;;On Track;;;;;Eva;;;;;;;;', 'TAC-AIR;TAC;System;Célula;;;At Risk;;;;;Luis;;;;;;;;'].join('\n') } }));
  const cat = { normas: [{ id: 'n1', codigo: 'MIL-STD-461G', titulo: 'EMC', requisitos: [{ id: 'r1', ref: 'RE102', titulo: 'Emisiones radiadas' }] }] };
  await io.escribir(P + '/calificacion/catalogo.json', JSON.stringify(cat));
  await io.escribir(P + '/calificacion/programas/q1.json', JSON.stringify({ id: 'q1', nombre: 'UAS', nodos: [{ id: 's', nombre: 'UAS', tipo: 'sistema' }, { id: 'e', nombre: 'Datalink', tipo: 'equipo', padre: 's' }],
    base: [{ id: 'b1', nodoId: 'e', normaId: 'n1', reqId: 'r1', aplicabilidad: 'aplica', justificacion: '', mocs: [], estado: 'Propuesto', evidencia: '' }], baselines: [] }));
  return io;
}

test('enlaces directos: urlRef y refPedida', () => {
  assert.equal(MOD.urlRef('req:EPS-L1-001'), '../../modulos/requisitos/index.html?ir=req%3AEPS-L1-001');
  assert.equal(MOD.urlRef('plan:TAC', ''), 'modulos/planificacion/index.html?ir=plan%3ATAC');
  assert.equal(MOD.urlRef('nada:1'), null);
  assert.deepEqual(MOD.refPedida('calificacion', '?ir=cal%3Aq1%2Fb1'), { modulo: 'calificacion', prefijo: 'cal', objeto: 'q1/b1' });
  assert.equal(MOD.refPedida('requisitos', '?ir=cal%3Aq1%2Fb1'), null);
});

test('objetos trazables: cada módulo dice qué se puede enlazar', async () => {
  const io = await proyecto(), o = await MOD.llamar('objetosTrazables', io, P);
  assert.ok(o.requisitos.some(x => x.ref === 'req:EPS-L1-001' && x.titulo));
  assert.deepEqual(o.planificacion.map(x => x.ref), ['plan:TAC', 'plan:TAC-AIR']);
  assert.match(o.planificacion[1].sub, /Sistema · Luis · At Risk/);
  assert.deepEqual(o.calificacion, [{ ref: 'cal:q1/b1', etiqueta: 'MIL-STD-461G RE102', titulo: 'Emisiones radiadas', sub: 'UAS · UAS › Datalink · Propuesto' }]);
  assert.ok(!('objetosTrazables' in (await MOD.ganchos('vv'))), 'V&V aún no ofrece objetos (etapa 2)');
});

test('trazas: se crean en un sentido y se ven en los dos; la retirada queda y no se repiten las de ejemplo', async () => {
  const io = await proyecto();
  await ENL.crearTraza(io, P, { de: 'plan:TAC-AIR', a: 'req:EPS-L1-001', ...autor });
  await ENL.crearTraza(io, P, { de: 'req:EPS-L1-001', a: 'cal:q1/b1', ...autor });
  await assert.rejects(ENL.crearTraza(io, P, { de: 'req:EPS-L1-001', a: 'xx:1', ...autor }), /no válida/);
  let E = await ENL.leerEnlaces(io, P);
  assert.deepEqual(ENL.trazasDe(E, 'req:EPS-L1-001', ['planificacion', 'calificacion']).map(t => t.otro), ['plan:TAC-AIR', 'cal:q1/b1']);
  assert.deepEqual(ENL.trazasDe(E, 'req:EPS-L1-001', ['planificacion']).map(t => t.otro), ['plan:TAC-AIR']);
  assert.deepEqual(ENL.trazasDe(E, 'plan:TAC-AIR', ['requisitos']).map(t => t.otro), ['req:EPS-L1-001']);
  const t = ENL.trazasDe(E, 'cal:q1/b1', ['requisitos'])[0];
  await ENL.retirarEnlace(io, P, t.uid, { ...autor, motivo: 'No aplica' });
  E = await ENL.leerEnlaces(io, P);
  assert.deepEqual(ENL.trazasDe(E, 'cal:q1/b1', ['requisitos']), []);
  assert.equal(E.find(e => e.uid === t.uid).baja.motivo, 'No aplica');
  // Ejemplo de la demo: crea lo que falta; lo retirado no vuelve
  assert.equal(await ENL.sembrarTrazas(io, P, [['req:EPS-L1-001', 'cal:q1/b1'], ['plan:TAC', 'req:UAV-L0-001'], ['req:EPS-L1-001', 'plan:TAC-AIR']], autor), 1);
  assert.equal(await ENL.sembrarTrazas(io, P, [['plan:TAC', 'req:UAV-L0-001']], autor), 0);
});

test('resumen público de Calificación y paquete con las trazas', async () => {
  const io = await proyecto(), progs = await CAL.leerProgramas(io, P), r = CAL.resumir(progs, await CAL.catalogo(io, P), ['Propuesto', 'Cerrado']);
  assert.deepEqual(r.programas, [{ id: 'q1', nombre: 'UAS', elementos: 2, requisitos: 1, cerrados: 0, pendientes: 1, ultimaBaseline: null }]);
  assert.equal(r.items[0].ref, CAL.refItem('q1', 'b1'));
  await io.escribir(CAL.rutaResumen(P), JSON.stringify({ ...r, generado: 'x' }));
  assert.equal((await CAL.leerResumen(io, P)).items.length, 1);
  assert.equal(MOD.resumenPublico('calificacion'), 'calificacion/resumen.json'); assert.equal(MOD.resumenPublico('planificacion'), 'pbs/resumen.json');
  await ENL.crearTraza(io, P, { de: 'plan:TAC-AIR', a: 'req:EPS-L1-001', ...autor });
  const paq = await PR.exportarPaquete(io, P, ana), rs = paq.ficheros.map(f => f.ruta);
  assert.ok(rs.includes('calificacion/resumen.json') && rs.some(x => x.startsWith('enlaces/')));
  assert.ok((await PR.comprobarPaquete(paq)).ok);
});
