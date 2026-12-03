// Importación de requisitos de DOORS por CSV: lectura, correspondencias, análisis, aplicación y bloqueo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../../app/modulos/requisitos/js/doors.js';

const cp1252 = s => Uint8Array.from([...s].map(c => ({ 'ñ': 0xf1, 'ó': 0xf3, 'á': 0xe1, 'é': 0xe9, 'í': 0xed, 'ú': 0xfa }[c] ?? c.charCodeAt(0))));

test('decodificar: Windows-1252 y UTF-8 con BOM', () => {
  assert.match(D.decodificar(cp1252('ID;Texto\r\n1;Señal de presión\r\n')), /Señal de presión/);
  const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('ID;Texto')]);
  assert.equal(D.decodificar(bom), 'ID;Texto');
  assert.equal(D.decodificar('﻿abc'), 'abc');
});

test('leerCsv: comillas, saltos de línea, filas vacías y separadores', () => {
  const r = D.leerCsv('ID;Text\n"A-1";"Línea 1\nLínea 2 ""x"""\n\n');
  assert.deepEqual(r.cabeceras, ['ID', 'Text']);
  assert.equal(r.filas.length, 1);
  assert.equal(r.filas[0].celdas.Text, 'Línea 1\nLínea 2 "x"');
  assert.equal(r.filas[0].linea, 2);
  assert.equal(D.leerCsv('a,b\r\n1,2\r\n').filas[0].celdas.b, '2');
  assert.equal(D.leerCsv('a\tb\n1\t2').filas[0].celdas.b, '2');
  const extra = D.leerCsv('a;b\n1;2;3\n4\n5;6\n');
  assert.equal(extra.filas.length, 3); assert.equal(extra.filas[1].celdas.b, ''); assert.equal(extra.filas[2].linea, 4);
});

test('proponerColumnas, partirMetodos y proponerMetodo', () => {
  const c = D.proponerColumnas(['Object Identifier', 'Object Text', 'Verification Method', 'Parent']);
  assert.equal(c.id, 'Object Identifier'); assert.equal(c.texto, 'Object Text'); assert.equal(c.metodo, 'Verification Method');
  assert.equal(c.padre, 'Parent'); assert.equal(c.titulo, ''); assert.deepEqual(Object.keys(c).sort(), [...D.CAMPOS].sort());
  assert.deepEqual(D.partirMetodos('Test / Analysis'), ['Test', 'Analysis']);
  assert.deepEqual(D.partirMetodos('T, T; A'), ['T', 'A']);
  assert.equal(D.proponerMetodo('Inspection'), 'I'); assert.equal(D.proponerMetodo('Análisis'), 'A');
  assert.equal(D.proponerMetodo('T'), 'T'); assert.equal(D.proponerMetodo('xyz'), '');
});

// ---------------------------------------------------------------- análisis y aplicación
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as PR from '../../app/motor/proyecto.js';
import * as RQP from '../../app/modulos/requisitos/js/publico.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1', ana = PR.DEMO_USUARIOS[0];
async function demo() { const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true }); return RQP.leerOficial(io, P); }
const CAB = 'Object Identifier;Object Text;Verification Method;Parent\n';
const conf = (modulo, d) => ({ modulo, columnas: { ...D.proponerColumnas(['Object Identifier', 'Object Text', 'Verification Method', 'Parent']) },
  fijos: { sistema: Object.values(d.sistemas).find(s => s.codigo === 'GNC').uid, nivel: 'L1' },
  metodos: { Test: { metodo: 'T', fase: 'Cualificación', moc: 4 }, Analysis: { metodo: 'A', fase: 'Desarrollo', moc: 2 }, Inspection: { metodo: 'I', fase: 'Aceptación', moc: 7 } } });
const importar = (d, csv, c, op = {}) => { const a = D.analizar(d, D.leerCsv(csv).filas, c, { cuenta: ana.cuenta }); return { a, d: D.aplicarDoors(M.clone(d), a, c, { cuenta: ana.cuenta, fichero: 'srs.csv', ...op }) }; };
const deDoors = (d, modulo, id) => Object.values(d.requisitos).find(r => r.doors?.modulo === modulo && r.doors?.id === id);

test('importar nuevos: Aprobado, rev 1, planes por método y configuración guardada', async () => {
  const d0 = await demo(), c = conf('SRS', d0);
  const { a, d } = importar(d0, CAB + '1;The system shall hover.;Test / Analysis;\n2;The system shall land.;Test;1\n', c);
  assert.deepEqual([a.resumen.nuevos, a.resumen.errores, a.resumen.planes], [2, 0, 3]);
  const r1 = deDoors(d, 'SRS', '1'), r2 = deDoors(d, 'SRS', '2');
  assert.equal(r1.estado, 'Aprobado'); assert.equal(r1.rev, 1); assert.equal(r1.nivel, 'L1'); assert.equal(r1.doors.fichero, 'srs.csv');
  assert.equal(r2.padre, r1.uid);
  assert.deepEqual(M.planesDe(d, r1.uid).map(p => p.metodo).sort(), ['A', 'T']);
  assert.equal(M.planesDe(d, r1.uid).find(p => p.metodo === 'T').fase, 'Cualificación');
  assert.deepEqual(d.config.doors.modulos.SRS.columnas, c.columnas);
});

test('reimportar lo mismo no cambia nada; un texto cambiado crea revisión y sigue Aprobado', async () => {
  const d0 = await demo(), c = conf('SRS', d0), csv = CAB + '1;The system shall hover.;Test;\n';
  const { d: d1 } = importar(d0, csv, c);
  const { a: a2, d: d2 } = importar(d1, csv, c);
  assert.equal(a2.resumen.iguales, 1); assert.equal(a2.resumen.planes, 0);
  assert.equal(deDoors(d2, 'SRS', '1').rev, 1); assert.equal(M.planesDe(d2, deDoors(d2, 'SRS', '1').uid).length, 1);
  const { a: a3, d: d3 } = importar(d2, CAB + '1;The system shall hover for 10 min.;Test;\n', c);
  assert.equal(a3.filas[0].accion, 'cambia'); assert.ok(a3.filas[0].campos.includes('texto'));
  const r = deDoors(d3, 'SRS', '1');
  assert.equal(r.rev, 2); assert.equal(r.estado, 'Aprobado'); assert.ok(d3.revisiones[`${r.uid}@1`]);
  assert.equal(d3.revisiones[`${r.uid}@1`].datos.texto, 'The system shall hover.');
});

test('mismo ID en dos módulos son dos requisitos; los desaparecidos son del módulo importado', async () => {
  const d0 = await demo();
  const { d: d1 } = importar(d0, CAB + '1;The system shall hover.;Test;\n7;The system shall beep.;Test;\n', conf('SRS', d0));
  const { a, d: d2 } = importar(d1, CAB + '1;The interface shall send data.;Test;\n', conf('IRS', d1));
  assert.equal(a.resumen.nuevos, 1); assert.deepEqual(a.desaparecidos, []);
  assert.notEqual(deDoors(d2, 'SRS', '1').uid, deDoors(d2, 'IRS', '1').uid);
  const { a: a3, d: d3 } = importar(d2, CAB + '1;The system shall hover.;Test;\n', conf('SRS', d2));
  assert.deepEqual(a3.desaparecidos.map(x => x.doorsId), ['7']);
  assert.equal(deDoors(d3, 'SRS', '7').estado, 'Aprobado');
  const { d: d4 } = importar(d2, CAB + '1;The system shall hover.;Test;\n', conf('SRS', d2), { eliminarDesaparecidos: true });
  assert.equal(deDoors(d4, 'SRS', '7').estado, 'Eliminado');
});

test('errores: no se aplica nada', async () => {
  const d0 = await demo(), c = conf('SRS', d0);
  c.columnas.sistema = 'Sys'; c.fijos = { nivel: 'L1' };
  const csv = 'Object Identifier;Object Text;Sys;Verification Method;Parent\n1;;GNC;Test;\n2;The system shall x.;NOEXISTE;Test;\n3;The system shall y.;GNC;Test;99\n3;Dup.;GNC;Test;\n';
  const a = D.analizar(d0, D.leerCsv(csv).filas, c, { cuenta: ana.cuenta });
  assert.deepEqual(a.filas.map(f => f.accion), ['error', 'error', 'error', 'error']);
  assert.match(a.filas[0].errores.join(), /texto/i); assert.match(a.filas[1].errores.join(), /sistema/i);
  assert.match(a.filas[2].errores.join(), /padre/i); assert.match(a.filas[3].errores.join(), /repetido/i);
  const copia = M.clone(d0);
  assert.throws(() => D.aplicarDoors(copia, a, c, { cuenta: ana.cuenta }), /error/i);
  assert.deepEqual(copia, d0);
  assert.match(D.informeCSV(a), /^﻿linea;modulo;id_doors;accion;campos;errores;avisos/);
});

test('reimportar añade planes de métodos nuevos y no toca los existentes', async () => {
  const d0 = await demo(), c = conf('SRS', d0);
  const { d: d1 } = importar(d0, CAB + '1;The system shall hover.;Test;\n', c);
  const p = M.planesDe(d1, deDoors(d1, 'SRS', '1').uid)[0]; d1.planesVV[p.uid].fase = 'Integración'; d1.planesVV[p.uid].estadoVV = 'Aprobado';
  const { a, d: d2 } = importar(d1, CAB + '1;The system shall hover.;Inspection;\n', c);
  assert.equal(a.filas[0].accion, 'igual'); assert.equal(a.resumen.planes, 1);
  assert.ok(a.filas[0].avisos.some(x => /Ensayo/.test(x)), JSON.stringify(a.filas[0].avisos));
  const planes = M.planesDe(d2, deDoors(d2, 'SRS', '1').uid);
  assert.deepEqual(planes.map(x => x.metodo).sort(), ['I', 'T']);
  assert.equal(planes.find(x => x.metodo === 'T').fase, 'Integración'); assert.equal(planes.find(x => x.metodo === 'T').estadoVV, 'Aprobado');
});

// ---------------------------------------------------------------- bloqueo en el modelo
test('un requisito de DOORS no se edita ni se decide en Vértice; sus planes y notas sí', async () => {
  const d0 = await demo();
  const { d } = importar(d0, CAB + '1;The system shall hover.;Test;\n', conf('SRS', d0));
  const r = deDoors(d, 'SRS', '1'), plan = M.planesDe(d, r.uid)[0], id = { cuenta: ana.cuenta };
  const guardar = cambios => M.aplicar(d, [M.op('guardar', { col: 'requisitos', uid: r.uid, base: r, datos: { ...r, ...cambios } }, id)]);
  const t = guardar({ texto: 'The system shall fly.' });
  assert.equal(t.aplicadas.length, 0); assert.match(t.conflictos[0].motivo, /gestionado por DOORS/);
  const n = guardar({ notas: 'Ver informe 12' });
  assert.equal(n.aplicadas.length, 1); assert.equal(n.doc.requisitos[r.uid].notas, 'Ver informe 12');
  const dec = M.aplicar(d, [M.op('decision', { requisito: r.uid, rev: r.rev, de: 'Aprobado', a: 'En progreso', rol: 'admin', comentario: 'x' }, id)]);
  assert.equal(dec.aplicadas.length, 0); assert.match(dec.conflictos[0].motivo, /gestionado por DOORS/);
  const p = M.aplicar(d, [M.op('guardar', { col: 'planesVV', uid: plan.uid, base: plan, datos: { ...plan, fase: 'Integración' } }, id)]);
  assert.equal(p.aplicadas.length, 1);
});

test('un requisito eliminado que vuelve a venir de DOORS se recupera como Aprobado', async () => {
  const d0 = await demo(), c = conf('SRS', d0);
  const { d: d1 } = importar(d0, CAB + '1;The system shall hover.;Test;\n7;The system shall beep.;Test;\n', c);
  const { d: d2 } = importar(d1, CAB + '1;The system shall hover.;Test;\n', c, { eliminarDesaparecidos: true });
  assert.equal(deDoors(d2, 'SRS', '7').estado, 'Eliminado');
  const { a, d: d3 } = importar(d2, CAB + '1;The system shall hover.;Test;\n7;The system shall beep.;Test;\n', c);
  assert.equal(a.filas[1].accion, 'cambia'); assert.ok(a.filas[1].campos.includes('estado'));
  assert.equal(deDoors(d3, 'SRS', '7').estado, 'Aprobado');
});
