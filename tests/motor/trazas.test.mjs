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
  await io.escribir(P + '/pbs/pbs.json', JSON.stringify({ formato: 'vertice-pbs', revision: 1, dash: { title: 'PBS', csv: [H, 'TAC;;Product;Dron táctico;;;On Track;;;;;Eva;;;;;;;;', 'TAC-AIR;TAC;System;Célula;;;At Risk;;;;;Luis;;;;;;;;', 'TAC-AIR-T1;TAC-AIR;Task;Diseño;;;;;;;;;;;;;;;;'].join('\n') } }));
  await io.escribir(P + '/vv/resumen.json', JSON.stringify({ v: 1, ensayos: [{ id: 'I-04', nombre: 'Pérdida de enlace', tipo: 'ensayo', entorno: 'HIL', st: 'OK', ultima: 'E10' }] }));
  const cat = { normas: [{ id: 'n1', codigo: 'MIL-STD-461G', titulo: 'EMC', requisitos: [{ id: 'r1', ref: 'RE102', titulo: 'Emisiones radiadas' }] }] };
  await io.escribir(P + '/calificacion/catalogo.json', JSON.stringify(cat));
  await io.escribir(P + '/calificacion/programas/q1.json', JSON.stringify({ id: 'q1', nombre: 'UAS', nodos: [{ id: 's', nombre: 'UAS', tipo: 'sistema' }, { id: 'e', nombre: 'Datalink', tipo: 'equipo', parentId: 's' }],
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

test('objetos trazables: cada módulo dice qué se puede enlazar (con su tipo, estado y versión)', async () => {
  const io = await proyecto(), o = await MOD.llamar('objetosTrazables', io, P);
  const eps = o.requisitos.find(x => x.ref === 'req:EPS-L1-001');
  assert.equal(eps.tipo, 'requisito'); assert.match(eps.version, /^rev \d+$/); assert.ok(eps.titulo && eps.estado);
  assert.deepEqual(o.planificacion.map(x => [x.ref, x.tipo]), [['plan:TAC', 'nodo'], ['plan:TAC-AIR', 'nodo']], 'las tareas de la PBS no son elementos');
  assert.match(o.planificacion[1].sub, /Sistema · Luis · En riesgo/);
  assert.deepEqual(o.calificacion, [
    { ref: 'cal:q1', tipo: 'programa', etiqueta: 'UAS', titulo: 'Programa', sub: '1 requisitos · 0 cerrados' },
    { ref: 'cal:q1/el/s', tipo: 'elemento', etiqueta: 'UAS', titulo: 'Sistema', sub: 'UAS · UAS', cuelgaDe: ['cal:q1'] },
    { ref: 'cal:q1/el/e', tipo: 'elemento', etiqueta: 'Datalink', titulo: 'Equipo', sub: 'UAS · UAS › Datalink', cuelgaDe: ['cal:q1/el/s'] },
    { ref: 'cal:q1/b1', tipo: 'requisito', estado: 'Propuesto', etiqueta: 'MIL-STD-461G RE102', titulo: 'Emisiones radiadas', sub: 'UAS · UAS › Datalink · Propuesto', cuelgaDe: ['cal:q1/el/e'] }]);
  assert.deepEqual(o.vv, [{ ref: 'vv:I-04', tipo: 'actividad', estado: 'OK', ultima: 'E10', titulo: 'Pérdida de enlace', sub: 'Ensayo · HIL · OK' }]);
});

test('impacto: la traza guarda la versión del requisito; si cambia, queda por revisar hasta que se revisa', async () => {
  const io = await proyecto();
  const t0 = await ENL.crearTraza(io, P, { de: 'req:EPS-L1-001', a: 'cal:q1/b1', ...autor, versiones: { 'req:EPS-L1-001': 'rev 1' } });
  let t = ENL.trazasDe(await ENL.leerEnlaces(io, P), 'cal:q1/b1', ['requisitos'])[0];
  assert.deepEqual(t.versiones, { 'req:EPS-L1-001': 'rev 1' });
  assert.equal(ENL.trazaCambiada(t, 'rev 1'), false); assert.equal(ENL.trazaCambiada(t, 'rev 3'), true); assert.equal(ENL.trazaCambiada(t, null), false);
  await ENL.revisarTraza(io, P, t0.uid, { de: t.de, a: t.a, versiones: { 'req:EPS-L1-001': 'rev 3' }, ...autor, motivo: 'Revisada tras el cambio a rev 3' });
  const E = await ENL.leerEnlaces(io, P); t = ENL.trazasDe(E, 'cal:q1/b1', ['requisitos'])[0];
  assert.equal(ENL.trazaCambiada(t, 'rev 3'), false); assert.notEqual(t.uid, t0.uid);
  assert.equal(E.find(e => e.uid === t0.uid).baja.motivo, 'Revisada tras el cambio a rev 3');
  // Sin versiones (trazas de la etapa 1 o de la demo) nunca se marcan
  await ENL.crearTraza(io, P, { de: 'plan:TAC', a: 'req:EPS-L1-001', ...autor });
  assert.equal(ENL.trazaCambiada(ENL.trazasDe(await ENL.leerEnlaces(io, P), 'plan:TAC')[0], 'rev 9'), false);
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
  assert.equal(await ENL.sembrarTrazas(io, P, [['req:EPS-L1-001', 'cal:q1/b1'], ['plan:TAC', 'req:UAV-L0-001'], ['req:EPS-L1-001', 'plan:TAC-AIR'], ['cal:q1/b1', 'vv:I-04']], autor), 2);
  assert.equal(await ENL.sembrarTrazas(io, P, [['plan:TAC', 'req:UAV-L0-001']], autor), 0);
});

test('resumen público de Calificación y paquete con las trazas', async () => {
  const io = await proyecto(), progs = await CAL.leerProgramas(io, P), r = CAL.resumir(progs, await CAL.catalogo(io, P), ['Propuesto', 'Cerrado']);
  assert.deepEqual(r.programas, [{ id: 'q1', ref: 'cal:q1', nombre: 'UAS', elementos: 2, requisitos: 1, cerrados: 0, pendientes: 1, ultimaBaseline: null }]);
  assert.equal(r.items[0].ref, CAL.refItem('q1', 'b1')); assert.equal(r.items[0].elemento, 'UAS › Datalink');
  assert.deepEqual(r.elementos.map(e => e.ref), [CAL.refElemento('q1', 's'), CAL.refElemento('q1', 'e')]);
  await io.escribir(CAL.rutaResumen(P), JSON.stringify({ ...r, generado: 'x' }));
  assert.equal((await CAL.leerResumen(io, P)).items.length, 1);
  assert.equal(MOD.resumenPublico('calificacion'), 'calificacion/resumen.json'); assert.equal(MOD.resumenPublico('planificacion'), 'pbs/resumen.json');
  await ENL.crearTraza(io, P, { de: 'plan:TAC-AIR', a: 'req:EPS-L1-001', ...autor });
  const paq = await PR.exportarPaquete(io, P, ana), rs = paq.ficheros.map(f => f.ruta);
  assert.ok(rs.includes('calificacion/resumen.json') && rs.some(x => x.startsWith('enlaces/')));
  assert.ok((await PR.comprobarPaquete(paq)).ok);
});

test('leerEnlaces lee en paralelo por lotes y conserva el resultado', async () => {
  const io = new IoSimulado(new KvMemoria()), dir = PR.rutas(P).enlaces;
  for (let i = 0; i < 70; i++) await io.escribir(`${dir}/l${String(i).padStart(3, '0')}.json`, JSON.stringify({ uid: 'l' + i, de: 'req:A', a: 'vv:T' + i, ts: `2026-01-01T00:00:${String(70 - i).padStart(2, '0')}Z` }));
  for (let i = 0; i < 5; i++) await io.escribir(`${dir}/l${String(i).padStart(3, '0')}.baja.json`, JSON.stringify({ uid: 'l' + i, motivo: 'x' }));
  await io.escribir(`${dir}/roto.json`, '{ no es json');
  let vivas = 0, max = 0; const leer = io.leer.bind(io);
  io.leer = async r => { vivas++; max = Math.max(max, vivas); await new Promise(z => setTimeout(z, 1)); try { return await leer(r); } finally { vivas--; } };
  const r = await ENL.leerEnlaces(io, P);
  assert.ok(max > 1 && max <= 32, `lecturas simultáneas: ${max}`);
  assert.equal(r.length, 70); assert.equal(r.filter(e => !e.activo).length, 5);
  assert.deepEqual(r.map(e => e.ts), [...r.map(e => e.ts)].sort());
});
