import test from 'node:test';
import assert from 'node:assert/strict';
import { TIPOS, RELACIONES, VISTAS, CAPAS_C3, ESTADOS } from '../../app/modulos/arquitectura/js/catalogo.js';
import { siguienteId, relacionPermitida, elementosDeVista, relacionesDeVista, usosDe, cadena, impacto }
  from '../../app/modulos/arquitectura/js/modelo.js';

const el = (id, tipo) => ({ id, tipo, codigo: id, nombre: id, descripcion: '', capaC3: '', estado: 'Propuesto' });
const rel = (id, tipo, de, a) => ({ id, tipo, de, a, descripcion: '' });
function modelo(els, rels, vistas = []) {
  return {
    elementos: new Map(els.map(e => [e.id, e])),
    relaciones: new Map(rels.map(r => [r.id, r])),
    vistas: new Map(vistas.map(v => [v.id, v])),
  };
}
const vista = (id, codigoNaf, elementos) => ({ id, codigoNaf, nombre: id, proposito: '', elementos, posiciones: {}, supuestos: '', estado: 'Propuesto' });

test('catálogo coherente', () => {
  assert.equal(CAPAS_C3.length, 8);
  assert.deepEqual(ESTADOS, ['Propuesto', 'En revisión', 'Aprobado', 'Retirado']);
  assert.equal(TIPOS.capacidad.prefijo, 'CAP');
  assert.equal(TIPOS.software.trazable, 'recurso');
  for (const v of Object.values(VISTAS)) {
    for (const t of v.tipos) assert.ok(TIPOS[t], t);
    for (const r of v.relaciones) assert.ok(RELACIONES[r], r);
  }
  for (const r of Object.values(RELACIONES)) assert.ok(r.nombre && Array.isArray(r.permitidas));
});

test('siguienteId', () => {
  assert.equal(siguienteId('capacidad', ['CAP-0001', 'CAP-0007', 'SRV-0009']), 'CAP-0008');
  assert.equal(siguienteId('capacidad', []), 'CAP-0001');
  assert.equal(siguienteId('REL', ['REL-0003', 'CAP-0100']), 'REL-0004');
  assert.equal(siguienteId('VIS', new Set()), 'VIS-0001');
  assert.equal(siguienteId('CAP', ['CAP-9999']), 'CAP-10000');
  assert.equal(siguienteId('SW', ['SW-0002', 'SWX-0050']), 'SW-0003');
});

test('relacionPermitida', () => {
  assert.equal(relacionPermitida('soporta', 'servicio', 'actividad'), true);
  assert.equal(relacionPermitida('soporta', 'actividad', 'servicio'), false);
  assert.equal(relacionPermitida('descompone', 'capacidad', 'capacidad'), true);
  assert.equal(relacionPermitida('descompone', 'capacidad', 'servicio'), false);
  assert.equal(relacionPermitida('descompone', 'objetivo', 'capacidad'), true);
  assert.equal(relacionPermitida('descompone', 'capacidad', 'objetivo'), false);
  assert.equal(relacionPermitida('cumple', 'nodo', 'estandar'), true);
  assert.equal(relacionPermitida('cumple', 'nodo', 'nodo'), false);
  assert.equal(relacionPermitida('inventada', 'a', 'b'), false);
});

test('vistas: elementos y relaciones', () => {
  const M = modelo(
    [el('CAP-0001', 'capacidad'), el('CAP-0002', 'capacidad'), el('SRV-0001', 'servicio')],
    [rel('REL-0001', 'descompone', 'CAP-0001', 'CAP-0002'), rel('REL-0002', 'soporta', 'SRV-0001', 'CAP-0001')],
    [vista('VIS-0001', 'C1', ['CAP-0001', 'CAP-0002', 'SRV-0001', 'CAP-9999'])]);
  assert.deepEqual(elementosDeVista(M, 'VIS-0001').map(e => e.id), ['CAP-0001', 'CAP-0002', 'SRV-0001']);
  assert.deepEqual(relacionesDeVista(M, 'VIS-0001').map(r => r.id), ['REL-0001']);
  assert.deepEqual(elementosDeVista(M, 'nada'), []);
});

test('usosDe', () => {
  const M = modelo(
    [el('CAP-0001', 'capacidad'), el('CAP-0002', 'capacidad'), el('CAP-0003', 'capacidad')],
    [rel('REL-0001', 'descompone', 'CAP-0001', 'CAP-0002'), rel('REL-0002', 'depende', 'CAP-0003', 'CAP-0001'),
     rel('REL-0003', 'depende', 'CAP-0003', 'CAP-0002')],
    [vista('VIS-0001', 'C1', ['CAP-0001']), vista('VIS-0002', 'C1', ['CAP-0002'])]);
  const u = usosDe(M, 'CAP-0001');
  assert.equal(u.relaciones.length, 2);
  assert.equal(u.vistas.length, 1);
});

test('cadena', () => {
  const M = modelo(
    [el('REC-0001', 'recurso'), el('SRV-0001', 'servicio'), el('ACT-0001', 'actividad'), el('CAP-0001', 'capacidad'), el('CAP-0002', 'capacidad')],
    [rel('REL-0001', 'implementa', 'REC-0001', 'SRV-0001'), rel('REL-0002', 'soporta', 'SRV-0001', 'ACT-0001'),
     rel('REL-0003', 'contribuye', 'ACT-0001', 'CAP-0001'), rel('REL-0004', 'descompone', 'CAP-0001', 'CAP-0002'),
     rel('REL-0005', 'descompone', 'CAP-0002', 'CAP-0001')]);
  const c = cadena(M, 'SRV-0001');
  assert.deepEqual(c.arriba.map(e => e.id), ['ACT-0001', 'CAP-0001']);
  assert.deepEqual(c.abajo.map(e => e.id), ['REC-0001']);
});

test('cadena tolera ciclos y no repite', () => {
  const M = modelo(
    [el('ACT-0001', 'actividad'), el('CAP-0001', 'capacidad')],
    [rel('REL-0001', 'contribuye', 'ACT-0001', 'CAP-0001'), rel('REL-0002', 'contribuye', 'CAP-0001', 'ACT-0001')]);
  const c = cadena(M, 'ACT-0001');
  assert.deepEqual(c.arriba.map(e => e.id), ['CAP-0001']);
  assert.deepEqual(c.abajo.map(e => e.id), ['CAP-0001']);
});

test('impacto', () => {
  const M = modelo(
    [el('A-1', 'nodo'), el('B-1', 'nodo'), el('C-1', 'nodo'), el('D-1', 'nodo')],
    [rel('REL-0001', 'intercambia', 'A-1', 'B-1'), rel('REL-0002', 'intercambia', 'C-1', 'B-1'),
     rel('REL-0003', 'intercambia', 'B-1', 'A-1')]);
  assert.deepEqual(impacto(M, 'A-1').map(e => e.id).sort(), ['B-1', 'C-1']);
});

test('fusionarVista: une elementos y posiciones, toma mis campos de contenido y conserva el estado actual', async () => {
  const { fusionarVista } = await import('../../app/modulos/arquitectura/js/modelo.js');
  const actual = { id: 'V', rev: 4, estado: 'Aprobado', vistoBueno: { por: 'r' }, proposito: 'suyo', elementos: ['A', 'B'], posiciones: { A: { x: 1 } } };
  const mia = { id: 'V', rev: 2, estado: 'Propuesto', proposito: 'mío', elementos: ['A', 'C', 'BORRADO'], posiciones: { C: { x: 3 }, BORRADO: { x: 9 } } };
  const f = fusionarVista(actual, mia, id => id !== 'BORRADO');
  assert.deepEqual(f.elementos, ['A', 'B', 'C']);
  assert.deepEqual(f.posiciones, { A: { x: 1 }, C: { x: 3 } });   // A solo en la actual; C solo en la mía
  assert.equal(f.proposito, 'mío'); assert.equal(f.estado, 'Aprobado'); assert.equal(f.rev, 4);
});

test('fusionarVista: el último autor es el de mi versión, no el de la actual', async () => {
  const { fusionarVista } = await import('../../app/modulos/arquitectura/js/modelo.js');
  const actual = { id: 'V', rev: 4, estado: 'En revisión', porUltimo: 'otro', elementos: [] };
  assert.equal(fusionarVista(actual, { id: 'V', porUltimo: 'yo', elementos: [] }).porUltimo, 'yo');
  assert.equal(fusionarVista(actual, { id: 'V', elementos: [] }).porUltimo, 'otro');
});

test('reabrirSiCambia: solo el contenido de una vista aprobada o en revisión la reabre', async () => {
  const { reabrirSiCambia } = await import('../../app/modulos/arquitectura/js/modelo.js');
  const ap = { estado: 'Aprobado', vistoBueno: { por: 'r' }, elementos: ['A'], supuestos: '' };
  assert.equal(reabrirSiCambia(ap, { ...ap, porUltimo: 'x' }).estado, 'Aprobado');
  assert.deepEqual(reabrirSiCambia(ap, { ...ap, supuestos: 'nuevo' }), { ...ap, supuestos: 'nuevo', estado: 'En revisión', vistoBueno: null });
  const rv = { ...ap, estado: 'En revisión' };
  assert.equal(reabrirSiCambia(rv, { ...rv, elementos: [] }).vistoBueno, null);
  const pr = { ...ap, estado: 'Propuesto' };
  assert.equal(reabrirSiCambia(pr, { ...pr, elementos: [] }).vistoBueno.por, 'r');
});

test('fusionarPosiciones: por caja gana el ts más reciente; null quita la posición', async () => {
  const { fusionarPosiciones } = await import('../../app/modulos/arquitectura/js/modelo.js');
  const f = fusionarPosiciones({ A: { x: 1, y: 1, ts: '2026-01-02' }, B: { x: 2, y: 2, ts: '2026-01-01' }, D: { x: 4, y: 4, ts: '2026-01-01' } },
    { A: { x: 9, y: 9, ts: '2026-01-01' }, B: { x: 8, y: 8, ts: '2026-01-03' }, C: { x: 3, y: 3, ts: 'x' }, D: null });
  assert.equal(f.A.x, 1); assert.equal(f.B.x, 8); assert.equal(f.C.x, 3); assert.equal('D' in f, false);
});

test('mover cajas no reabre una vista aprobada', async () => {
  const { reabrirSiCambia } = await import('../../app/modulos/arquitectura/js/modelo.js');
  const ap = { estado: 'Aprobado', vistoBueno: { por: 'r' }, elementos: ['A'], posiciones: {} };
  const r = reabrirSiCambia(ap, { ...ap, posiciones: { A: { x: 5, y: 5, ts: 't' } } });
  assert.equal(r.estado, 'Aprobado'); assert.deepEqual(r.vistoBueno, { por: 'r' });
});

import { relacionesPosibles, resumenUsos } from '../../app/modulos/arquitectura/js/modelo.js';

test('relacionesPosibles: sentido dibujado y contrario, solo las de la vista, sin repetidas', () => {
  const M = modelo([el('ACT-1', 'actividad'), el('CAP-1', 'capacidad'), el('CAP-2', 'capacidad')], []);
  const l4 = relacionesPosibles(M, 'L4', 'ACT-1', 'CAP-1');
  assert.deepEqual(l4.map(o => [o.tipo, o.de, o.a]), [['contribuye', 'ACT-1', 'CAP-1']]);
  assert.deepEqual(relacionesPosibles(M, 'L4', 'CAP-1', 'ACT-1').map(o => [o.tipo, o.de, o.a]), [['contribuye', 'ACT-1', 'CAP-1']]);
  assert.equal(l4[0].nombre, 'contribuye a');
  M.relaciones.set('REL-1', rel('REL-1', 'contribuye', 'ACT-1', 'CAP-1'));
  assert.deepEqual(relacionesPosibles(M, 'L4', 'ACT-1', 'CAP-1'), []);
  assert.deepEqual(relacionesPosibles(M, 'C1', 'CAP-1', 'CAP-1'), []);
  assert.deepEqual(relacionesPosibles(M, 'C1', 'CAP-1', 'CAP-2').map(o => [o.tipo, o.de, o.a]), [['descompone', 'CAP-1', 'CAP-2'], ['especializa', 'CAP-1', 'CAP-2'], ['descompone', 'CAP-2', 'CAP-1'], ['especializa', 'CAP-2', 'CAP-1']]);
  M.relaciones.set('REL-2', rel('REL-2', 'especializa', 'CAP-1', 'CAP-2'));
  assert.deepEqual(relacionesPosibles(M, 'C1', 'CAP-1', 'CAP-2').map(o => o.tipo), ['descompone', 'descompone'], 'no se ofrece la que cierra un círculo');
  assert.deepEqual(relacionesPosibles(M, 'C3', 'CAP-1', 'CAP-2').map(o => o.tipo), ['depende', 'depende']);
  assert.deepEqual(relacionesPosibles(M, 'C1', 'CAP-1', 'NO-1'), []);
  assert.deepEqual(relacionesPosibles(M, 'ZZ', 'CAP-1', 'CAP-2'), []);
});

test('resumenUsos: nombra las vistas y cuenta las relaciones por tipo', () => {
  const M = modelo([el('CAP-1', 'capacidad'), el('CAP-2', 'capacidad'), el('CAP-3', 'capacidad'), el('ACT-1', 'actividad')],
    [rel('R1', 'descompone', 'CAP-1', 'CAP-2'), rel('R2', 'descompone', 'CAP-1', 'CAP-3'), rel('R3', 'contribuye', 'ACT-1', 'CAP-1')],
    [{ ...vista('VIS-1', 'C1', ['CAP-1']), nombre: 'Taxonomía UAV' }, { ...vista('VIS-2', 'L4', ['CAP-1']), nombre: '' }]);
  const t = resumenUsos(M, 'CAP-1');
  assert.match(t, /C1 · Taxonomía UAV/); assert.match(t, /L4 · Actividades Lógicas/);
  assert.match(t, /descompone: 2/); assert.match(t, /contribuye a: 1/);
  assert.equal(resumenUsos(M, 'ACT-9'), 'No está en ninguna vista ni relación.');
});

/* Fase 5.2: flujos de información y conexiones físicas. */
import { ATRIBUTOS, HORIZONTES, CRITICIDADES, CLASIFICACIONES, SENTIDOS, esEnlaceDirecto } from '../../app/modulos/arquitectura/js/catalogo.js';
test('flujos y conexiones: relaciones admitidas y atributos', () => {
  assert.equal(TIPOS.informacion.nombre, 'Flujo de información');
  assert.equal(TIPOS.informacion.trazable, 'flujo'); assert.equal(TIPOS.conexion.trazable, 'recurso');
  for (const [r, d, a, ok] of [['emite', 'nodo', 'informacion', true], ['emite', 'informacion', 'nodo', false], ['recibe', 'informacion', 'nodo', true],
    ['transporta', 'conexion', 'informacion', true], ['conecta', 'recurso', 'conexion', true], ['conecta', 'conexion', 'plataforma', true],
    ['conecta', 'recurso', 'recurso', false], ['conecta', 'plataforma', 'recurso', false]]) assert.equal(relacionPermitida(r, d, a), ok, `${r} ${d}→${a}`);
  assert.deepEqual(VISTAS.P3.tipos, ['recurso', 'software', 'plataforma', 'conexion', 'interfazRecurso', 'estandar']);
  assert.deepEqual(HORIZONTES, ['Actual', 'Objetivo', 'Actual y objetivo']);
  assert.deepEqual(CRITICIDADES, ['Baja', 'Media', 'Alta', 'Crítica']);
  assert.deepEqual(CLASIFICACIONES, ['SIN CLASIFICAR', 'DIFUSIÓN LIMITADA', 'CONFIDENCIAL', 'RESERVADO', 'SECRETO']);
  assert.deepEqual(SENTIDOS, ['unidireccional', 'bidireccional']);
  assert.deepEqual(ATRIBUTOS.informacion.map(a => a.clave), ['contenido', 'sentido', 'criticidad', 'periodicidad', 'latencia', 'volumen', 'clasificacion', 'escenario', 'horizonte']);
  assert.deepEqual(ATRIBUTOS.conexion.map(a => a.clave), ['naturaleza', 'medio', 'capacidad', 'horizonte']);
  const M = modelo([el('R-1', 'recurso'), el('R-2', 'plataforma'), el('K-1', 'conexion')], [rel('X1', 'conecta', 'R-1', 'R-2'), rel('X2', 'conecta', 'R-1', 'K-1')]);
  assert.equal(esEnlaceDirecto(M.relaciones.get('X1'), M), true);
  assert.equal(esEnlaceDirecto(M.relaciones.get('X2'), M), false);
});

test('vistas: nombres de NAFv4.1; P3 admite protocolos y normas', () => {
  assert.deepEqual(['C3', 'L2', 'L3', 'P1', 'P3'].map(c => VISTAS[c].nombreNaf),
    ['C3 Capability Dependencies', 'L2 Logical Structure', 'L3 Logical Interactions', 'P1 Resource Taxonomy', 'P3 Resource Interactions']);
  assert.deepEqual(['L2', 'L3', 'P3'].map(c => VISTAS[c].nombre), ['Estructura Lógica', 'Interacciones Lógicas', 'Interacciones de Recursos']);
  assert.ok(VISTAS.P3.tipos.includes('estandar')); assert.ok(VISTAS.P3.relaciones.includes('cumple'));
  assert.deepEqual(ATRIBUTOS.estandar, [{ clave: 'clase', nombre: 'Clase', valores: ['Norma', 'Protocolo'] }]);
});

test('la cadena sube del recurso a la capacidad por la función', () => {
  const M = modelo([el('REC-1', 'recurso'), el('FUN-1', 'funcion'), el('ACT-1', 'actividad'), el('CAP-1', 'capacidad'), el('NOD-1', 'nodo')],
    [rel('1', 'ejecuta', 'REC-1', 'FUN-1'), rel('2', 'realiza', 'FUN-1', 'ACT-1'), rel('3', 'contribuye', 'ACT-1', 'CAP-1'), rel('4', 'asigna', 'NOD-1', 'REC-1')]);
  assert.deepEqual(cadena(M, 'REC-1').arriba.map(e => e.id), ['FUN-1', 'ACT-1', 'CAP-1']);
  assert.deepEqual(cadena(M, 'NOD-1').arriba, [], 'asignar un nodo no lo mete en la cadena');
  for (const r of M.relaciones.values()) assert.ok(relacionPermitida(r.tipo, M.elementos.get(r.de).tipo, M.elementos.get(r.a).tipo), r.tipo);
  assert.equal(relacionPermitida('ejecuta', 'conexion', 'funcion'), false); assert.equal(relacionPermitida('asigna', 'recurso', 'nodo'), false);
});

test('solo un componente ofrece una interfaz de recurso y solo una conexión la usa', () => {
  for (const c of ['recurso', 'software', 'plataforma']) assert.ok(relacionPermitida('ofrece', c, 'interfazRecurso'), c);
  for (const c of ['rol', 'nodo', 'conexion', 'interfaz']) assert.equal(relacionPermitida('ofrece', c, 'interfazRecurso'), false, c);
  assert.ok(relacionPermitida('usa', 'conexion', 'interfazRecurso')); assert.equal(relacionPermitida('usa', 'recurso', 'interfazRecurso'), false); assert.equal(relacionPermitida('usa', 'conexion', 'interfaz'), false);
  assert.ok(relacionPermitida('cumple', 'interfazRecurso', 'estandar')); assert.ok(relacionPermitida('conecta', 'software', 'conexion') && relacionPermitida('conecta', 'conexion', 'software'));
  assert.equal(relacionPermitida('conecta', 'software', 'software'), false);
});

import { cierraCiclo } from '../../app/modulos/arquitectura/js/modelo.js';
import { TIPOS_ESPECIALIZABLES } from '../../app/modulos/arquitectura/js/catalogo.js';
test('especializa: entre iguales de la lista, en C1, S1 y P1; reconoce el círculo', () => {
  assert.deepEqual(TIPOS_ESPECIALIZABLES, ['capacidad', 'servicio', 'recurso', 'software', 'plataforma', 'rol']);
  for (const t of Object.keys(TIPOS)) assert.equal(relacionPermitida('especializa', t, t), TIPOS_ESPECIALIZABLES.includes(t), t);
  assert.ok(!relacionPermitida('especializa', 'recurso', 'plataforma'));
  assert.deepEqual(Object.keys(VISTAS).filter(v => VISTAS[v].relaciones.includes('especializa')), ['C1', 'S1', 'P1']);
  const M = modelo([el('A', 'recurso'), el('B', 'recurso'), el('C', 'recurso')], [rel('R1', 'especializa', 'A', 'B'), rel('R2', 'especializa', 'B', 'C'), rel('R3', 'descompone', 'C', 'A')]);
  assert.ok(cierraCiclo(M, { tipo: 'especializa', de: 'C', a: 'A' })); assert.ok(cierraCiclo(M, { tipo: 'especializa', de: 'A', a: 'A' }));
  assert.ok(!cierraCiclo(M, { tipo: 'especializa', de: 'A', a: 'C' })); assert.ok(!cierraCiclo(M, { tipo: 'descompone', de: 'C', a: 'A' }));
});
