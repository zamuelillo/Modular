import test from 'node:test';
import assert from 'node:assert/strict';
import { objetosDeModelo, requisitosPorElemento } from '../../app/modulos/arquitectura/js/trazas.js';

const M = { elementos: new Map([
  ['CAP-0001', { id: 'CAP-0001', tipo: 'capacidad', codigo: 'C1', nombre: 'Mando', estado: 'Propuesto', rev: 3 }],
  ['OBJ-0001', { id: 'OBJ-0001', tipo: 'objetivo', codigo: 'O1', nombre: 'Objetivo', estado: 'Propuesto', rev: 1 }],
  ['SRV-0001', { id: 'SRV-0001', tipo: 'servicio', codigo: 'S1', nombre: 'Mensajería', estado: 'Aprobado', rev: 1 }],
]) };

test('objetosDeModelo: solo tipos trazables, ref por id y versión r+rev', () => {
  const l = objetosDeModelo(M);
  assert.deepEqual(l.map(o => o.ref), ['arq:CAP-0001', 'arq:SRV-0001']);
  assert.equal(l[0].tipo, 'capacidad'); assert.equal(l[0].etiqueta, 'C1'); assert.equal(l[0].titulo, 'Mando');
  assert.equal(l[0].version, 'r3'); assert.equal(l[0].estado, 'Propuesto');
  assert.match(l[0].sub, /Capability · Propuesto/);
});

test('requisitosPorElemento: cuenta activas, ignora Rechazado y detecta cambios', () => {
  const enlaces = [
    { uid: 'a', de: 'arq:CAP-0001', a: 'req:R1', activo: true, versiones: { 'req:R1': 'rev 1' } },
    { uid: 'b', de: 'req:R2', a: 'arq:CAP-0001', activo: true },
    { uid: 'c', de: 'arq:CAP-0001', a: 'req:R3', activo: true },
    { uid: 'd', de: 'arq:CAP-0001', a: 'req:R4', activo: false },
    { uid: 'e', de: 'arq:SRV-0001', a: 'planificacion:X', activo: true },
  ];
  const objetos = new Map([['req:R1', { estado: 'Aprobado', version: 'rev 2' }], ['req:R2', { estado: 'Aprobado', version: 'rev 1' }], ['req:R3', { estado: 'Rechazado', version: 'rev 1' }]]);
  const m = requisitosPorElemento(enlaces, objetos);
  assert.deepEqual(m.get('CAP-0001'), { refs: ['req:R1', 'req:R2'], cambiado: true });
  assert.equal(m.has('SRV-0001'), false);
});

test('I6: una traza a un sistema de Requisitos (req:sis/…) no cuenta como requisito', () => {
  const enlaces = [
    { uid: 'a', de: 'arq:CAP-0001', a: 'req:sis/SIS-1', activo: true },
    { uid: 'b', de: 'arq:SRV-0001', a: 'req:sis/SIS-2', activo: true },
    { uid: 'c', de: 'arq:SRV-0001', a: 'req:R1', activo: true },
  ];
  const objetos = new Map([['req:sis/SIS-1', { tipo: 'sistema' }], ['req:R1', { tipo: 'requisito', estado: 'Aprobado', version: 'rev 1' }]]);
  const m = requisitosPorElemento(enlaces, objetos);
  assert.equal(m.has('CAP-0001'), false);
  assert.deepEqual(m.get('SRV-0001').refs, ['req:R1']);
});
