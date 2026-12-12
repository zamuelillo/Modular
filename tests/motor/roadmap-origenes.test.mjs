// Roadmap: crear nodos, ensayos, capacidades e hitos desde los otros módulos (mapeo, ids, «ya en Roadmap» y cambios en el origen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../../app/modulos/roadmap/js/origenes.js';
import * as I from '../../app/modulos/roadmap/js/iteraciones.js';

const fuentes = {
  pbs: [{ id: 'ATA-ENE', nombre: 'Energía', tipo: 'Sistema', trl: 5, fin: '2027-03-31' }, { id: 'ATA-NAV', nombre: 'Navegación', tipo: 'Sistema', trl: null, fin: '' }],
  vv: { ensayos: [{ id: 'SYS-01', nombre: 'Vuelo de resistencia', tipo: 'ensayo', st: 'OK' }] },
  req: { requisitos: { a: { id: 'ATA-L0-001', titulo: 'Autonomía 4 h', estado: 'Aprobado', nivel: 'L0' }, b: { id: 'ATA-L0-002', titulo: 'Fuera', estado: 'Eliminado' }, c: { id: 'ATA-L0-003', titulo: 'No', estado: 'Rechazado' } } },
  planHitos: [{ id: 'H-CDR', nodo: 'ATA', nombre: 'CDR', fecha: '2027-01-15', raiz: true }],
  cal: { elementos: [{ ref: 'cal:p1/el/n1', nombre: 'Dron completo', tipo: 'sistema', programa: 'P1' }, { ref: 'cal:p1/el/n2', nombre: 'Batería', tipo: 'equipo', programa: 'P1' }] },
};

test('candidatos nodos copia nombre, código, TRL y fecha de fin', () => {
  const cs = O.candidatos('nodos', fuentes);
  assert.equal(cs[0].ref, 'plan:ATA-ENE'); assert.equal(cs[0].idBase, 'ATA-ENE');
  assert.deepEqual(cs[0].campos, { nombre: 'Energía', codigo: 'ATA-ENE', trl: 5, fechaLista: '2027-03-31' });
  assert.equal(cs[1].campos.trl, 1, 'sin TRL en la PBS: 1');
});

test('candidatos de ensayos y capacidades', () => {
  assert.deepEqual(O.candidatos('ensayos', fuentes)[0], { ref: 'vv:SYS-01', idBase: 'SYS-01', titulo: 'Vuelo de resistencia', sub: O.candidatos('ensayos', fuentes)[0].sub, campos: { nombre: 'Vuelo de resistencia', tipo: 'desarrollo' } });
  const caps = O.candidatos('capacidades', fuentes);
  assert.deepEqual(caps.map(c => c.ref), ['req:ATA-L0-001'], 'capacidades excluye requisitos eliminados y rechazados');
  assert.deepEqual(caps[0].campos, { nombre: 'Autonomía 4 h', corto: 'ATA-L0-001' });
});

test('candidatos de hitos: Planificación → revisión (nodo raíz) o hito de planificación; Calificación: sistema → calificacion-sistema, equipo → calificacion-componente', () => {
  const hs = O.candidatos('incrementos', { ...fuentes, planHitos: [...fuentes.planHitos, { id: 'H-ENT', nodo: 'ATA-ENE', nombre: 'Entrega batería', fecha: '2027-05-01' }] });
  assert.deepEqual(hs.map(h => [h.ref, h.campos.tipo]), [['plan:hito/H-CDR', 'revision'], ['plan:hito/H-ENT', 'hito-plan'], ['cal:p1/el/n1', 'calificacion-sistema'], ['cal:p1/el/n2', 'calificacion-componente']]);
  assert.deepEqual(hs[0].campos, { nombre: 'CDR', fecha: '2027-01-15', tipo: 'revision' });
  assert.match(hs[0].sub, /Revisión del proyecto/); assert.match(hs[1].sub, /Hito de planificación/);
  hs.splice(1, 1);
  assert.equal(hs[1].idBase, 'Dron completo'); assert.equal('fecha' in hs[1].campos, false);
});

test('fuentes que faltan: listas vacías sin romperse', () => {
  for (const t of Object.keys(O.TABLAS)) assert.deepEqual(O.candidatos(t, {}), []);
});

test('idLibre: «ata ene» con ATA-ENE usado → ATA-ENE-2; dos seguidos → -2 y -3', () => {
  const u = new Set(['ATA-ENE']);
  assert.equal(O.idLibre('ata ene', u), 'ATA-ENE-2');
  const v = new Set(['X']);
  const base = () => ({ id: '', nombre: '', riesgo: null });
  const c = { idBase: 'x', campos: { nombre: 'Uno' } };
  assert.deepEqual([O.filaNueva('nodos', c, v, base()).id, O.filaNueva('nodos', c, v, base()).id], ['X-2', 'X-3']);
  assert.equal(O.idLibre('Dron <completo>/1', new Set()), 'DRON-COMPLETO1');
});

test('filaNueva parte de la fila por defecto y aplica los campos copiados', () => {
  const f = O.filaNueva('nodos', O.candidatos('nodos', fuentes)[0], new Set(), { id: '', codigo: '', nombre: '', trl: 1, riesgo: null, dominio: '' });
  assert.deepEqual(f, { id: 'ATA-ENE', codigo: 'ATA-ENE', nombre: 'Energía', trl: 5, riesgo: null, dominio: '', fechaLista: '2027-03-31' });
});

test('enRoadmap por foto y por traza activa; una traza retirada no cuenta', () => {
  const c = { ref: 'plan:ATA-ENE' };
  assert.equal(O.enRoadmap(c, 'nodos', { fotos: { 'nodos/N1': { ref: 'plan:ATA-ENE' } }, enlaces: [], ids: new Set(['N1']) }), 'N1');
  assert.equal(O.enRoadmap(c, 'nodos', { fotos: {}, enlaces: [{ de: 'road:N2', a: 'plan:ATA-ENE', activo: true }], ids: new Set(['N2']) }), 'N2');
  assert.equal(O.enRoadmap(c, 'nodos', { fotos: {}, enlaces: [{ de: 'plan:ATA-ENE', a: 'road:N2', activo: true }], ids: new Set(['N2']) }), 'N2', 'en los dos sentidos');
  assert.equal(O.enRoadmap(c, 'nodos', { fotos: {}, enlaces: [{ de: 'road:N2', a: 'plan:ATA-ENE', activo: false }], ids: new Set(['N2']) }), null);
  assert.equal(O.enRoadmap(c, 'nodos', { fotos: {}, enlaces: [{ de: 'road:H1', a: 'plan:ATA-ENE', activo: true }], ids: new Set(['N2']) }), null, 'la traza es de otra tabla');
});

test('cambios: avisa del nombre cambiado; no avisa de un campo no vigilado; falta:true si el origen desaparece', () => {
  const fotos = { 'nodos/N1': { ref: 'plan:A', campos: { nombre: 'Viejo', codigo: 'A', trl: 3, fechaLista: '' } },
    'ensayos/E1': { ref: 'vv:E1', campos: { nombre: 'Igual', tipo: 'desarrollo' } },
    'capacidades/C1': { ref: 'req:R1', campos: { nombre: 'X', corto: 'R1' } } };
  const actuales = new Map([['plan:A', { nombre: 'Nuevo', codigo: 'A', trl: 3, fechaLista: '' }], ['vv:E1', { nombre: 'Igual', tipo: 'sistema' }]]);
  const cs = O.cambios(fotos, actuales);
  assert.deepEqual(cs.map(c => [c.clave, c.tabla, c.id, !!c.falta]), [['nodos/N1', 'nodos', 'N1', false], ['capacidades/C1', 'capacidades', 'C1', true]]);
  assert.deepEqual(cs[0].ahora, { nombre: 'Nuevo', codigo: 'A', trl: 3, fechaLista: '' });
  assert.deepEqual(cs[0].campos, ['nombre']);
});

const falta = m => m + ': sin resumen publicado (se publica al abrir ese módulo con permiso de edición)';
const mods = (o = {}) => ({ io: {}, P: 'x',
  PL: { leerResumen: async () => o.planRes ?? null, leerPBS: async () => o.pbs ?? null, nodos: pbs => pbs ? pbs.ns : [], hitos: r => r?.hitos || [] },
  VV: { leerResumen: async () => o.vv ?? null }, RQ: { leerOficial: async () => o.req ?? null }, CAL: { leerResumen: async () => o.cal ?? null } });

test('cargarOrigen: nodos une TRL de la PBS y fin del resumen', async () => {
  const r = await O.cargarOrigen('nodos', mods({ planRes: { nodos: [{ id: 'A', nombre: 'Energía', tipo: 'Sistema', fin: '2027-03-31' }] }, pbs: { ns: [{ id: 'A', nombre: 'Energía', trl: 6, fin: '2026-01-01' }] } }));
  assert.deepEqual(r.falta, []);
  assert.deepEqual(r.fuentes.pbs.map(n => [n.id, n.trl, n.fin]), [['A', 6, '2027-03-31']]);
  const s = await O.cargarOrigen('nodos', mods({ pbs: { ns: [{ id: 'B', nombre: 'Solo PBS', trl: 4, fin: '2026-05-01' }] } }));
  assert.deepEqual(s.fuentes.pbs.map(n => [n.id, n.trl, n.fin]), [['B', 4, '2026-05-01']], 'sin resumen, de la PBS');
});

test('cargarOrigen: sin resumen de V&V → lista vacía y aviso; Requisitos y Calificación igual', async () => {
  const r = await O.cargarOrigen('ensayos', mods());
  assert.deepEqual(r.falta, [falta('V&V')]); assert.deepEqual(O.candidatos('ensayos', r.fuentes), []);
  assert.deepEqual((await O.cargarOrigen('capacidades', mods())).falta, [falta('Requisitos')]);
  assert.deepEqual((await O.cargarOrigen('incrementos', mods())).falta, [falta('Planificación'), falta('Calificación')]);
  assert.deepEqual((await O.cargarOrigen('nodos', mods())).falta, [falta('Planificación')]);
  const e = await O.cargarOrigen('ensayos', { ...mods(), VV: { leerResumen: async () => { throw new Error('roto'); } } });
  assert.deepEqual(e.falta, [falta('V&V')], 'un error de lectura cuenta como que falta');
});

test('capacidades llevan la revisión del requisito (para que la traza quede «por revisar» si cambia)', () => {
  const c = O.candidatos('capacidades', { req: { requisitos: { a: { id: 'R1', titulo: 'T', estado: 'Aprobado', rev: 3 } } } })[0];
  assert.equal(c.version, 'rev 3');
  assert.deepEqual(O.versionesTraza('road:CAP-1', c), { 'req:R1': 'rev 3' });
  assert.equal(O.versionesTraza('road:N1', O.candidatos('nodos', fuentes)[0]), null);
});

test('lo que ya no existe en Roadmap (p. ej. tras restaurar la demostración) no cuenta ni avisa', () => {
  const fotos = { 'nodos/N1': { ref: 'plan:A', campos: { nombre: 'Viejo' } } };
  assert.equal(O.enRoadmap({ ref: 'plan:A' }, 'nodos', { fotos, enlaces: [], ids: new Set(['OTRO']) }), null);
  const actuales = new Map([['plan:A', { nombre: 'Nuevo' }]]);
  assert.equal(O.cambios(fotos, actuales).length, 1, 'sin ids, como antes');
  assert.deepEqual(O.cambios(fotos, actuales, { nodos: new Set(['OTRO']) }), []);
  assert.equal(O.cambios(fotos, actuales, { nodos: new Set(['N1']) }).length, 1);
});

test('cargarOrigen de hitos marca los de los nodos raíz de la PBS (revisiones del proyecto)', async () => {
  const planRes = { nodos: [{ id: 'ATA', padre: null }, { id: 'ATA-ENE', padre: 'ATA' }], hitos: [{ id: 'H1', nodo: 'ATA', nombre: 'PDR', fecha: '2027-01-01' }, { id: 'H2', nodo: 'ATA-ENE', nombre: 'Entrega', fecha: '2027-02-01' }] };
  const r = await O.cargarOrigen('incrementos', mods({ planRes }));
  assert.deepEqual(r.fuentes.planHitos.map(h => [h.id, !!h.raiz]), [['H1', true], ['H2', false]]);
});

test('catálogo de tipos de hito: nombre legible y categoría (entrega, calificación, proyecto)', () => {
  assert.deepEqual(I.CATEGORIAS_HITO.map(c => c.id), ['entrega', 'calificacion', 'proyecto']);
  assert.deepEqual(I.TIPOS_HITO, ['demostrador', 'IOC', 'bloque', 'mejora', 'FOC', 'calificacion-componente', 'calificacion-sistema', 'revision', 'hito-plan']);
  assert.equal(I.categoriaHito('IOC'), 'entrega'); assert.equal(I.categoriaHito('calificacion-sistema'), 'calificacion');
  assert.equal(I.categoriaHito('revision'), 'proyecto'); assert.equal(I.categoriaHito('hito-plan'), 'proyecto');
  assert.equal(I.categoriaHito('raro'), 'entrega', 'un tipo desconocido cuenta como entrega');
  assert.equal(I.nombreHito('hito-plan'), 'Hito de planificación'); assert.equal(I.nombreHito('calificacion-componente'), 'Componente calificado');
});
