// Resumen público de Calificación: estado final y jerarquía de elementos (lo usa Roadmap para saber si un elemento está cerrado).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as CAL from '../../app/modulos/calificacion/js/publico.js';

test('resumen de calificación con estadoFinal, elementoRef y padreRef', () => {
  const prog = { id: 'PR', nombre: 'Programa', nodos: [{ id: 'S', nombre: 'Sistema', tipo: 'sistema' }, { id: 'E', nombre: 'Equipo', tipo: 'equipo', parentId: 'S' }],
    base: [{ id: 'B1', nodoId: 'E', normaId: 'N', reqId: 'R', aplicabilidad: 'aplica', mocs: ['MC4'], estado: 'Cerrado' }] };
  const r = CAL.resumir([prog], { normas: [{ id: 'N', codigo: 'MIL', requisitos: [{ id: 'R', ref: '1.1', titulo: 'T' }] }] }, ['Propuesto', 'Cerrado']);
  assert.equal(r.estadoFinal, 'Cerrado');
  assert.equal(r.items[0].elementoRef, 'cal:PR/el/E');
  assert.deepEqual(r.elementos.map(e => [e.ref, e.padreRef]), [['cal:PR/el/S', null], ['cal:PR/el/E', 'cal:PR/el/S']]);
  assert.equal(CAL.resumir([prog], null).estadoFinal, null);
});

test('padreRef salta las ramas: apunta al antecesor que no es rama (revisión final)', () => {
  const prog = { id: 'PR', nombre: 'P', nodos: [{ id: 'S', nombre: 'S', tipo: 'sistema' }, { id: 'R', nombre: 'Segmento aire', tipo: 'rama', parentId: 'S' }, { id: 'SS', nombre: 'SS', tipo: 'subsistema', parentId: 'R' }], base: [] };
  const r = CAL.resumir([prog], null, ['Cerrado']);
  assert.deepEqual(r.elementos.map(e => [e.ref, e.padreRef]), [['cal:PR/el/S', null], ['cal:PR/el/SS', 'cal:PR/el/S']]);
});

test('los programas del resumen llevan su referencia de traza', () => {
  const r = CAL.resumir([{ id: 'PR', nombre: 'P', nodos: [], base: [] }], null, ['Cerrado']);
  assert.equal(r.programas[0].ref, 'cal:PR');
});
