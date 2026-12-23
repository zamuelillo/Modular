import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfTexto, contenidoDocumento } from '../../app/modulos/arquitectura/js/documento.js';

/* C1 (cap), S1 (srv), P1 (rec), L4 (act) aprobadas en desorden, y una C1 propuesta. srv soporta act, act contribuye a cap. */
function modelo() {
  const elementos = new Map(), relaciones = new Map(), vistas = new Map();
  const el = (tipo, id, codigo, extra = {}) => elementos.set(id, { id, tipo, codigo, nombre: 'Nombre ' + codigo, descripcion: 'Desc ' + codigo, capaC3: '', estado: 'Propuesto', atributos: {}, rev: 1, ...extra });
  el('capacidad', 'CAP-1', 'C-1'); el('servicio', 'SRV-1', 'S-1', { capaC3: 'Communications Services' }); el('recurso', 'REC-1', 'R-1'); el('actividad', 'ACT-1', 'A-1');
  relaciones.set('REL-1', { id: 'REL-1', tipo: 'soporta', de: 'SRV-1', a: 'ACT-1' });
  relaciones.set('REL-2', { id: 'REL-2', tipo: 'contribuye', de: 'ACT-1', a: 'CAP-1' });
  const v = (id, codigoNaf, els, estado = 'Aprobado') => vistas.set(id, { id, codigoNaf, nombre: 'Vista ' + codigoNaf, proposito: 'Para ' + codigoNaf, supuestos: '', estado, rev: 1, elementos: els, posiciones: {} });
  v('VIS-4', 'P1', ['REC-1']); v('VIS-2', 'S1', ['SRV-1']); v('VIS-3', 'L4', ['ACT-1', 'CAP-1']); v('VIS-1', 'C1', ['CAP-1']); v('VIS-5', 'C1', ['CAP-1'], 'Propuesto');
  return { elementos, relaciones, vistas };
}
const reqs = new Map([['SRV-1', { refs: ['req:EPS-1'] }]]);
const opciones = extra => ({ reqs, proyecto: 'Proyecto X', autor: 'DEMO\\eva', fecha: '2026-12-20', origen: { tipo: 'actual' }, ...extra });

test('pdfTexto: flecha y caracteres fuera de WinAnsi', () => {
  assert.equal(pdfTexto('A → B 😀 «ñ» — é'), 'A -> B ? «ñ» — é');
  assert.equal(pdfTexto(null), '');
});

test('estado actual: solo aprobadas, en orden C, S, L, P, con tablas y trazabilidad', () => {
  const c = contenidoDocumento(modelo(), opciones());
  assert.deepEqual(c.vistas.map(v => v.id), ['VIS-1', 'VIS-2', 'VIS-3', 'VIS-4']);
  assert.equal(c.portada.proyecto, 'Proyecto X'); assert.match(c.portada.origen, /Estado actual/);
  const s1 = c.vistas[1];
  assert.match(s1.titulo, /^S1 · Service Taxonomy · Vista S1$/);
  assert.equal(s1.proposito, 'Para S1');
  assert.deepEqual(s1.elementos, [['S-1', 'Nombre S-1', 'Service', 'Communications Services', 'Desc S-1']]);
  assert.deepEqual(s1.trazabilidad, [['S-1 Nombre S-1', 'Communications Services', 'A-1', 'C-1', 'EPS-1']]);
  assert.deepEqual(c.vistas[0].trazabilidad, [], 'una C1 no lleva trazabilidad');
  assert.deepEqual(c.anexos.map(a => a.titulo), ['Anexo A. Matriz de trazabilidad', 'Anexo B. Flujos de información y cobertura', 'Anexo C. Bloqueantes']);
  assert.ok(c.anexos[0].filas.some(f => f[0] === 'S-1 · Nombre S-1'));
});

test('sin vistas aprobadas: ninguna vista', () => {
  const M = modelo(); for (const v of M.vistas.values()) v.estado = 'Propuesto';
  assert.deepEqual(contenidoDocumento(M, opciones()).vistas, []);
});

test('línea base: todo desde el modelo congelado y sus trazas, con anexo de excluidas', () => {
  const congelado = modelo();
  const lb = { id: 'Hito-1', nombre: 'Hito 1', estado: 'cerrada', cerrada: '2026-12-19T10:00:00.000Z', cerradaPor: 'DEMO\\eva', hash: 'abcdef0123456789',
    vistas: [congelado.vistas.get('VIS-2')], elementos: [congelado.elementos.get('SRV-1')], relaciones: [], trazas: { 'SRV-1': ['req:EPS-9'] },
    excluidas: [{ id: 'VIS-5', nombre: 'Vista C1', estado: 'Propuesto' }] };
  const actual = modelo(); actual.elementos.delete('SRV-1'); actual.elementos.get('CAP-1').nombre = 'Nueva';
  const c = contenidoDocumento(actual, opciones({ origen: { tipo: 'linea', lb } }));
  assert.match(c.portada.origen, /Línea base Hito 1.*2026-12-19.*DEMO\\eva.*abcdef012345/);
  assert.deepEqual(c.vistas.map(v => v.id), ['VIS-2']);
  assert.equal(c.vistas[0].elementos[0][1], 'Nombre S-1', 'un elemento borrado después sigue saliendo');
  assert.equal(c.vistas[0].trazabilidad[0][4], 'EPS-9', 'las trazas son las de la línea base');
  assert.ok(!JSON.stringify(c).includes('Nueva'), 'nada del modelo actual');
  assert.deepEqual(c.anexos.at(-1), { titulo: 'Anexo D. Vistas fuera de la línea base', cabecera: ['Vista', 'Estado al cerrar'], filas: [['Vista C1', 'Propuesto']] });
});

test('vistas elegidas: entran sin aprobar, con su estado y en orden; la portada lo dice', () => {
  const c = contenidoDocumento(modelo(), opciones({ vistas: ['VIS-4', 'VIS-5'] }));
  assert.deepEqual(c.vistas.map(v => v.titulo), ['C1 · Capability Taxonomy · Vista C1 (Propuesto)', 'P1 · Resource Taxonomy · Vista P1 (Aprobado)']);
  assert.equal(c.portada.origen, 'Estado actual: vistas elegidas');
});

test('vistas elegidas de una línea base: solo esas y del modelo congelado', () => {
  const M = modelo(), lb = { id: 'H', nombre: 'Hito', cerrada: '2026-12-19', hash: 'ab', vistas: [M.vistas.get('VIS-1'), M.vistas.get('VIS-2')], elementos: [...M.elementos.values()], relaciones: [], trazas: {}, excluidas: [] };
  const actual = modelo(); actual.elementos.get('CAP-1').nombre = 'Nueva';
  const c = contenidoDocumento(actual, opciones({ origen: { tipo: 'linea', lb }, vistas: ['VIS-1', 'VIS-4'] }));
  assert.deepEqual(c.vistas.map(v => v.id), ['VIS-1']); assert.match(c.portada.origen, /^Línea base Hito/); assert.ok(!JSON.stringify(c).includes('Nueva'));
});

const fila = (texto, extra = {}) => ({ regla: 'r', elemento: 'e', texto, bloque: 'Trazabilidad', vistas: [], ...extra });
const anexoListo = c => c.anexos.find(a => /Estado para la línea base/.test(a.titulo));
test('anexo «Estado para la línea base»: bloqueos, excepciones y avisos del estado actual', () => {
  const informe = { perfil: 'Estándar', estado: 'NO LISTO', sinLeer: [], bloqueos: [fila('Falta 9 ≤ 8')], fuera: [fila('Otra')], avisos: [fila('Leve')], eximidos: [fila('Pase', { excepcion: { motivo: 'Maqueta', por: 'eva', fecha: '2027-01-31' } })] };
  const a = anexoListo(contenidoDocumento(modelo(), opciones({ informe })));
  assert.equal(a.titulo, 'Anexo D. Estado para la línea base: NO LISTO, perfil Estándar'); assert.deepEqual(a.cabecera, ['Estado', 'Bloque', 'Qué pasa', 'Motivo y fecha de la excepción']);
  assert.deepEqual(a.filas, [['Bloquea', 'Trazabilidad', 'Falta 9 <= 8', '—'], ['Bloquea vistas sin aprobar', 'Trazabilidad', 'Otra', '—'], ['Eximido', 'Trazabilidad', 'Pase', 'Maqueta. eva, hasta el 2027-01-31'], ['Aviso', 'Trazabilidad', 'Leve', '—']]);
  assert.equal(anexoListo(contenidoDocumento(modelo(), opciones())), undefined);
});

test('de una línea base sale el estado que se congeló; si es anterior a los perfiles, no hay anexo', () => {
  const M = modelo(), lb = { id: 'H', nombre: 'H', estado: 'cerrada', cerrada: '2027-01-01', cerradaPor: 'eva', hash: 'x', vistas: [...M.vistas.values()].slice(0, 1), elementos: [...M.elementos.values()], relaciones: [], trazas: {}, excluidas: [] };
  const doc = l => contenidoDocumento(modelo(), opciones({ origen: { tipo: 'linea', lb: l }, informe: { perfil: 'Estricto', estado: 'NO LISTO', sinLeer: [], bloqueos: [fila('de hoy')], fuera: [], avisos: [], eximidos: [] } }));
  assert.equal(anexoListo(doc(lb)), undefined);
  const a = anexoListo(doc({ ...lb, listo: { perfil: 'Estándar', avisos: [], eximidos: [{ texto: 'Pase', bloque: 'Contratos', motivo: 'm', por: 'eva', fecha: '2027-01-31' }] } }));
  assert.equal(a.titulo, 'Anexo E. Estado para la línea base: LISTO, perfil Estándar'); assert.deepEqual(a.filas, [['Eximido', 'Contratos', 'Pase', 'm. eva, hasta el 2027-01-31']]);
});

test('el séptimo anexo lleva la letra G', () => {
  const M = { ...modelo(), acuerdos: new Map([['ICD.REC-1', { id: 'ICD.REC-1', extremos: ['REC-1'], referencia: 'ICD R-1', estado: 'Borrador', versiones: [] }]]),
    decisiones: new Map([['ADR-0001', { id: 'ADR-0001', clase: 'adr', titulo: 'T', estado: 'Propuesto', asrs: [], elementos: ['REC-1'], historial: [] }]]),
    presupuestos: new Map([['PTO-0001', { id: 'PTO-0001', nombre: 'P', requisito: 'req:A', regla: 'Suma', notas: '', estado: 'Abierto', base: { dir: '<=', obj: 9, unidad: 'ms', version: 'rev 1' }, partidas: [{ elemento: 'REC-1', cuota: '1', estimacion: '', madurez: '' }], historial: [] }]]) };
  const c = contenidoDocumento(M, opciones({ informe: { perfil: 'Estricto', estado: 'LISTO', sinLeer: [], bloqueos: [], fuera: [], avisos: [], eximidos: [] } }));
  assert.deepEqual(c.anexos.map(a => a.titulo.slice(0, 8)), ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(l => `Anexo ${l}.`).map(x => x.slice(0, 8))); assert.ok(anexoListo(c).titulo.startsWith('Anexo G.'));
});
