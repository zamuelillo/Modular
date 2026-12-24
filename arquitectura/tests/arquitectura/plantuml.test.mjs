import test from 'node:test';
import assert from 'node:assert/strict';
import { exportarPlantuml } from '../../app/modulos/arquitectura/js/plantuml.js';

function modelo() {
  const elementos = new Map(), relaciones = new Map(), vistas = new Map();
  const el = (tipo, id, codigo, extra = {}) => elementos.set(id, { id, tipo, codigo, nombre: 'Nombre ' + codigo, descripcion: '', capaC3: '', estado: 'Propuesto', atributos: {}, rev: 1, ...extra });
  el('objetivo', 'OBJ-1', 'O-1'); el('capacidad', 'CAP-1', 'C-1', { nombre: 'A & <U+003C>B> "c"' }); el('capacidad', 'CAP-2', 'C-2');
  el('recurso', 'REC-1', 'R-1'); el('recurso', 'REC-2', 'R-2'); el('conexion', 'CNX-1', 'K-1');
  el('nodo', 'NOD-1', 'N-1'); el('nodo', 'NOD-2', 'N-2'); el('informacion', 'INF-1', 'X-1'); el('informacion', 'INF-2', 'X-2');
  let n = 0; const rel = (tipo, de, a) => { const id = 'REL-' + (++n); relaciones.set(id, { id, tipo, de, a }); return id; };
  rel('descompone', 'CAP-1', 'CAP-2'); rel('descompone', 'OBJ-1', 'CAP-1');
  rel('intercambia', 'NOD-1', 'NOD-2'); rel('emite', 'NOD-1', 'INF-1'); rel('recibe', 'INF-1', 'NOD-2'); rel('emite', 'NOD-1', 'INF-2');
  rel('conecta', 'REC-1', 'CNX-1'); rel('conecta', 'CNX-1', 'REC-2');
  vistas.set('VIS-1', { id: 'VIS-1', codigoNaf: 'C1', nombre: 'Capacidades', estado: 'Aprobado', elementos: ['CAP-1', 'CAP-2'], posiciones: {} });
  vistas.set('VIS-2', { id: 'VIS-2', codigoNaf: 'L3', nombre: 'Nodos', estado: 'Propuesto', elementos: ['NOD-1', 'NOD-2'], posiciones: {} });
  return { elementos, relaciones, vistas };
}
const lineas = t => t.split('\n');

test('una vista: bloque, título y cajas NAF', () => {
  const { texto } = exportarPlantuml(modelo(), { vistas: ['VIS-1'] });
  assert.ok(texto.startsWith('@startuml VIS_1\n')); assert.ok(texto.endsWith('@enduml\n'));
  assert.match(texto, /title C1 · .*\(Aprobado\)/);
  assert.ok(texto.includes(`rectangle "C-1\\nA & <U+003C>B> 'c'" <<capacidad>> as e_CAP_1`), texto);
  assert.ok(texto.includes('e_CAP_1 *-- e_CAP_2 : descompone'));
  assert.match(texto, /skinparam rectangle<<capacidad>> \{\s*BackgroundColor #2f7fd8/);
});

test('saneado: una etiqueta no puede inyectar órdenes', () => {
  const M = modelo(); M.elementos.get('CAP-2').nombre = 'x"\r\n!include /etc/passwd\tz';
  for (const notacion of ['naf', 'uml', 'archimate']) {
    const { texto } = exportarPlantuml(M, { vistas: ['VIS-1'], notacion });
    assert.deepEqual(lineas(texto).filter(l => /^\s*!/.test(l)), notacion !== 'archimate' ? [] : ['!include <archimate/Archimate>']);
  }
  const M2 = modelo(); M2.vistas.get('VIS-1').nombre = 'v\n!include /etc/passwd';
  assert.deepEqual(lineas(exportarPlantuml(M2, { vistas: ['VIS-1'], proyecto: 'p\n!x' }).texto).filter(l => /^\s*!/.test(l)), []);
});

test('ids: saneados y sin colisión', () => {
  const M = modelo();
  M.elementos.set('A-1', { ...M.elementos.get('CAP-2'), id: 'A-1', codigo: 'Z-1' }); M.elementos.set('A_1', { ...M.elementos.get('CAP-2'), id: 'A_1', codigo: 'Z-2' });
  M.vistas.get('VIS-1').elementos.push('A-1', 'A_1');
  const ids = [...exportarPlantuml(M, { vistas: ['VIS-1'] }).texto.matchAll(/ as (\S+)$/gm)].map(m => m[1]);
  assert.equal(ids.length, 4); assert.equal(new Set(ids).size, 4);
  for (const id of ids) assert.match(id, /^e_[A-Za-z0-9_]+$/);
});

test('requisitos como comentario', () => {
  const { texto } = exportarPlantuml(modelo(), { vistas: ['VIS-1'], requisitosDe: id => id === 'CAP-1' ? ['REQ-1', 'REQ-2'] : [] });
  assert.ok(lineas(texto).includes("' C-1: REQ-1, REQ-2"));
});

test('flujos: cada flujo de una needline es una flecha; sin emisor o receptor, aviso', () => {
  const naf = exportarPlantuml(modelo(), { vistas: ['VIS-2'] });
  assert.ok(naf.texto.includes('e_NOD_1 --> e_NOD_2 : X-1 Nombre X-1'), naf.texto);
  assert.ok(!naf.texto.includes(': intercambia')); assert.ok(!naf.texto.includes('e_INF_'));
  assert.equal(naf.avisos.length, 1); assert.match(naf.avisos[0], /X-2/);
  const am = exportarPlantuml(modelo(), { vistas: ['VIS-2'], notacion: 'archimate' });
  assert.ok(am.texto.includes('Rel_Flow(e_NOD_1, e_NOD_2, "X-1 Nombre X-1")'), am.texto);
  const M = modelo(); M.relaciones.delete('REL-5');
  assert.ok(exportarPlantuml(M, { vistas: ['VIS-2'] }).texto.includes('e_NOD_1 --> e_NOD_2 : intercambia'), 'sin flujos queda la needline');
  const needline = exportarPlantuml(M, { vistas: ['VIS-2'], notacion: 'archimate' }).texto;
  assert.ok(needline.includes('Rel_Flow(e_NOD_1, e_NOD_2, "intercambia")'), needline); assert.ok(needline.includes('Grouping(e_NOD_1, "«# Node»'));
  assert.deepEqual(exportarPlantuml(modelo(), { vistas: ['VIS-1'] }).avisos, [], 'sin needlines no hay aviso');
});

test('notación ArchiMate: include, macros por capa y relaciones', () => {
  const M = modelo();
  const { texto } = exportarPlantuml(M, { vistas: ['VIS-1'], notacion: 'archimate' });
  assert.ok(texto.includes('!include <archimate/Archimate>'));
  assert.ok(texto.includes(`Strategy_Capability(e_CAP_1, "«# Capability»\\nC-1\\nA & <U+003C>B> 'c'")`), texto);
  assert.ok(texto.includes('Rel_Composition(e_CAP_1, e_CAP_2, "descompone")'));
  M.vistas.set('VIS-3', { id: 'VIS-3', codigoNaf: 'P3', nombre: 'Recursos', estado: 'Propuesto', elementos: ['REC-1', 'CNX-1', 'REC-2'], posiciones: {} });
  const p3 = exportarPlantuml(M, { vistas: ['VIS-3'], notacion: 'archimate' }).texto;
  assert.ok(p3.includes('Technology_Device(e_REC_1, "«# Device»')); assert.ok(p3.includes('Technology_CommunicationNetwork(e_CNX_1,'));
  assert.ok(p3.includes('Rel_Association(e_REC_1, e_CNX_1, "conecta")'));
  M.elementos.set('EST-1', { ...M.elementos.get('REC-1'), id: 'EST-1', tipo: 'estandar', codigo: 'E-1', atributos: { clase: 'Protocolo' } }); M.elementos.set('EST-2', { ...M.elementos.get('EST-1'), id: 'EST-2', codigo: 'E-2', atributos: {} });
  M.relaciones.set('REL-90', { id: 'REL-90', tipo: 'cumple', de: 'CNX-1', a: 'EST-1' }); M.vistas.get('VIS-3').elementos.push('EST-1', 'EST-2');
  const conNorma = exportarPlantuml(M, { vistas: ['VIS-3'], notacion: 'archimate' }).texto;
  assert.ok(conNorma.includes('Technology_Artifact(e_EST_1, "«# Protocol»')); assert.ok(conNorma.includes('Business_Contract(e_EST_2, "«# Standard»'));
  assert.ok(conNorma.includes('Rel_Association(e_CNX_1, e_EST_1, "cumple")'));
  assert.ok(!exportarPlantuml(M, { vistas: ['VIS-3'] }).texto.includes('«'), 'la notación propia no lleva «#»');
});

test('vista vacía y proyecto completo', () => {
  const M = modelo(); M.vistas.set('VIS-0', { id: 'VIS-0', codigoNaf: 'S1', nombre: 'Vacía', estado: 'Propuesto', elementos: [], posiciones: {} });
  assert.ok(exportarPlantuml(M, { vistas: ['VIS-0'] }).texto.includes('note "Vista sin elementos" as N1'));
  const { texto } = exportarPlantuml(M, { proyecto: 'EJ · Ejemplo', fecha: '2026-12-21' });
  const bloques = [...texto.matchAll(/^@startuml (\S+)\n(.*)$/gm)];
  assert.deepEqual(bloques.map(b => b[1]), ['VIS_1', 'VIS_0', 'VIS_2']);
  for (const b of bloques) assert.match(b[2], /^title /);
  assert.ok(texto.includes("' EJ · Ejemplo · 2026-12-21"));
});

test('L4-P4 en las dos notaciones y «(externo)» en la etiqueta', () => {
  const e = (id, tipo, atributos = {}) => [id, { id, tipo, codigo: id, nombre: 'n', estado: 'Propuesto', atributos }];
  const M = { elementos: new Map([e('R1', 'recurso', { ambito: 'Externo' }), e('F1', 'funcion'), e('F2', 'funcion', { capaFuncion: 'Aplicación' }), e('A1', 'actividad')]),
    relaciones: new Map([['1', { id: '1', tipo: 'ejecuta', de: 'R1', a: 'F1' }], ['2', { id: '2', tipo: 'realiza', de: 'F1', a: 'A1' }]]),
    vistas: new Map([['V', { id: 'V', codigoNaf: 'L4-P4', nombre: 'F', estado: 'Propuesto', elementos: ['R1', 'F1', 'F2', 'A1'] }]]) };
  const am = exportarPlantuml(M, { notacion: 'archimate' }).texto, naf = exportarPlantuml(M).texto;
  for (const x of ['Technology_Device(e_R1, "«# Device»\\nR1\\nn\\n(externo)")', 'Technology_Process(e_F1,', 'Application_Process(e_F2,', 'Rel_Assignment(e_R1, e_F1, "ejecuta")', 'Rel_Serving(e_F1, e_A1, "realiza")']) assert.ok(am.includes(x), x + '\n' + am);
  assert.ok(naf.includes('rectangle "R1\\nn\\n(externo)" <<recurso>> as e_R1')); assert.ok(naf.includes('rectangle "A1\\nn" <<actividad>>'));
});

test('interfaz de recurso y red de distribución en ArchiMate', () => {
  const e = (id, tipo, atributos = {}) => [id, { id, tipo, codigo: id, nombre: 'n', estado: 'Propuesto', atributos }];
  const M = { elementos: new Map([e('R1', 'recurso'), e('T1', 'interfazRecurso'), e('K1', 'conexion', { naturaleza: 'Energía' })]), relaciones: new Map([['1', { id: '1', tipo: 'ofrece', de: 'R1', a: 'T1' }]]),
    vistas: new Map([['V', { id: 'V', codigoNaf: 'P3', nombre: 'F', estado: 'Propuesto', elementos: ['R1', 'T1', 'K1'] }]]) };
  const am = exportarPlantuml(M, { notacion: 'archimate' }).texto;
  for (const x of ['Technology_Interface(e_T1,', 'Physical_DistributionNetwork(e_K1,', 'Rel_Composition(e_R1, e_T1, "ofrece")']) assert.ok(am.includes(x), x + '\n' + am);
});

test('UML: clases o componentes según la vista, con estereotipo y la línea de cada relación', () => {
  const M = modelo(), e = (id, tipo, atributos = {}) => M.elementos.set(id, { id, tipo, codigo: id, nombre: 'n ' + id, estado: 'Propuesto', atributos });
  M.relaciones.set('g', { id: 'g', tipo: 'especializa', de: 'CAP-1', a: 'CAP-2' });
  const c1 = exportarPlantuml(M, { vistas: ['VIS-1'], notacion: 'uml' }).texto;
  assert.ok(c1.includes('class "C-1\\nA & <U+003C>B> \'c\'" as e_CAP_1 <<Capability>>'), c1);
  assert.match(c1, /^hide circle$/m); assert.match(c1, /^hide members$/m); assert.ok(!c1.includes('!include'));
  assert.ok(lineas(c1).includes('e_CAP_1 *-- e_CAP_2')); assert.ok(lineas(c1).includes('e_CAP_1 --|> e_CAP_2'));
  e('R', 'recurso'); e('F', 'funcion'); e('A', 'actividad'); e('K', 'conexion'); e('E', 'estandar', { clase: 'Protocolo' });
  [['ejecuta', 'R', 'F'], ['realiza', 'F', 'A'], ['realiza', 'R', 'A'], ['conecta', 'R', 'K'], ['cumple', 'K', 'E']].forEach(([tipo, de, a], i) => M.relaciones.set('u' + i, { id: 'u' + i, tipo, de, a }));
  M.vistas.set('W', { id: 'W', codigoNaf: 'L4-P4', nombre: 'x', estado: 'Propuesto', elementos: ['R', 'F', 'A'] }); M.vistas.set('Q', { id: 'Q', codigoNaf: 'P3', nombre: 'y', estado: 'Propuesto', elementos: ['R', 'K', 'E'] });
  const w = lineas(exportarPlantuml(M, { vistas: ['W'], notacion: 'uml' }).texto);
  for (const l of ['e_R ..> e_F : <U+00AB>IsCapableToPerform<U+00BB>', 'e_F ..> e_A : <U+00AB>Implements<U+00BB>', 'e_R ..> e_A']) assert.ok(w.includes(l), l);
  const q = lineas(exportarPlantuml(M, { vistas: ['Q'], notacion: 'uml' }).texto);
  for (const l of ['component "K\\nn K" as e_K <<ResourceConnector>>', 'e_R -- e_K', 'e_K ..> e_E : conformsTo']) assert.ok(q.includes(l), l + '\n' + q.join('\n'));
  assert.ok(exportarPlantuml(M, { vistas: ['VIS-2'], notacion: 'uml' }).texto.includes('e_NOD_1 ..> e_NOD_2 : <U+00AB>OperationalExchange<U+00BB> X-1 Nombre X-1'));
});
