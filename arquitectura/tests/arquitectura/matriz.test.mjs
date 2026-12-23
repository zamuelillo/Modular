import test from 'node:test';
import assert from 'node:assert/strict';
import { filasMatriz, celdasDeFila, COLUMNAS } from '../../app/modulos/arquitectura/js/matriz.js';

const el = (id, tipo, codigo, extra = {}) => ({ id, tipo, codigo, nombre: id, estado: 'Propuesto', ...extra });
const rel = (id, tipo, de, a) => ({ id, tipo, de, a });
const M = {
  elementos: new Map([
    el('REC-0001', 'recurso', 'R10', { capaC3: 'Communications Services' }), el('REC-0002', 'recurso', 'R2'), el('REC-0003', 'recurso', 'R3', { estado: 'Retirado' }),
    el('SRV-0001', 'servicio', 'S1', { capaC3: 'Core Enterprise Services' }), el('ACT-0001', 'actividad', 'A1'), el('CAP-0001', 'capacidad', 'C1'),
  ].map(e => [e.id, e])),
  relaciones: new Map([
    rel('1', 'implementa', 'REC-0001', 'SRV-0001'), rel('2', 'implementa', 'REC-0002', 'SRV-0001'), rel('3', 'implementa', 'REC-0003', 'SRV-0001'),
    rel('4', 'soporta', 'SRV-0001', 'ACT-0001'), rel('5', 'contribuye', 'ACT-0001', 'CAP-0001'),
  ].map(r => [r.id, r])),
};

test('filasMatriz: servicios y recursos, ordenados por código con colación numérica, sin retirados', () => {
  const f = filasMatriz(M, new Map([['SRV-0001', { refs: ['req:EPS-L1-001'] }]]));
  assert.deepEqual(f.map(x => x.elemento.id), ['REC-0002', 'REC-0001', 'SRV-0001']);
  const s = f[2];
  assert.deepEqual(s.actividades.map(a => a.id), ['ACT-0001']);
  assert.deepEqual(s.capacidades.map(a => a.id), ['CAP-0001']);
  assert.deepEqual(s.requisitos, ['req:EPS-L1-001']);
  assert.equal(s.capaC3, 'Core Enterprise Services');
  const r = f[1];
  assert.deepEqual(r.capacidades.map(a => a.id), ['CAP-0001']);
  assert.deepEqual(r.requisitos, []);
});

test('celdasDeFila: una celda por columna, sin el prefijo req: y listas unidas con «; »', () => {
  const f = filasMatriz(M, new Map([['SRV-0001', { refs: ['req:EPS-L1-001', 'req:EPS-L1-002'] }]]));
  const c = celdasDeFila(f[2]);
  assert.equal(c.length, COLUMNAS.length);
  assert.deepEqual(c, ['S1 · SRV-0001', 'Servicio', 'Core Enterprise Services', 'A1 · ACT-0001', 'C1 · CAP-0001', 'EPS-L1-001; EPS-L1-002']);
  assert.equal(celdasDeFila(f[0])[2], '');
});
