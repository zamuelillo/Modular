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
