// Reloj fijo del proyecto de presentación: con la misma fecha, la misma secuencia de horas e ids.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fijarReloj, dia } from '../../herramientas/presentacion/reloj.mjs';

const muestra = () => [Date.now(), Date.now(), new Date().toISOString(), Math.random(), Math.random(), Math.random()];
test('dos ejecuciones con la misma fecha dan la misma secuencia', () => {
  let r = fijarReloj('2026-12-07'); const a = muestra(); r();
  r = fijarReloj('2026-12-07'); const b = muestra(); r();
  assert.deepEqual(a, b);
  assert.ok(a[2].startsWith('2026-12-07T09:00'), a[2]);
});
test('restaura el reloj real', () => {
  const r = fijarReloj('2001-01-01'); r();
  assert.ok(Math.abs(Date.now() - new Date().getTime()) < 5000 && new Date().getFullYear() > 2020);
});
test('new Date con argumentos no se altera', () => {
  const r = fijarReloj('2026-12-07'); const d = new Date('2020-01-02T00:00:00Z').toISOString(); r();
  assert.equal(d, '2020-01-02T00:00:00.000Z');
});
test('dia desplaza días naturales', () => {
  assert.equal(dia('2026-12-07', -30), '2026-11-07');
  assert.equal(dia('2026-12-07', 45), '2027-01-21');
});
test('irA lleva el reloj fijo a otro día', async () => {
  const { irA } = await import('../../herramientas/presentacion/reloj.mjs');
  const r = fijarReloj('2026-12-07'); irA('2026-11-01'); const f = new Date().toISOString(); r();
  assert.ok(f.startsWith('2026-11-01T09:00'), f);
  assert.throws(() => irA('2026-11-01'));
});
test('crypto.getRandomValues también es determinista con el reloj fijo, y se restaura', () => {
  const real = crypto.getRandomValues;
  const tira = () => { const r = fijarReloj('2026-12-07'); const v = [...crypto.getRandomValues(new Uint8Array(8))]; r(); return v; };
  assert.deepEqual(tira(), tira());
  assert.equal(crypto.getRandomValues, real);
});
