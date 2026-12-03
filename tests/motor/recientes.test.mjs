// Proyectos recientes: hasta 10, el actual primero, con nombre y código; se leen los antiguos (solo carpeta) y se pueden quitar.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear() };
globalThis.location = globalThis.location || { search: '' };
const PR = await import('../../app/motor/proyecto.js');
const io = null;

test('hasta 10, el último primero, con nombre y código', async () => {
  mem.clear();
  for (let i = 1; i <= 12; i++) await PR.fijarProyecto(io, `red/P${i}`, { nombre: `Proyecto ${i}`, codigo: `P-${i}` });
  const r = await PR.recientes(io);
  assert.equal(r.length, 10);
  assert.deepEqual(r[0], { carpeta: 'red/P12', nombre: 'Proyecto 12', codigo: 'P-12' });
  assert.equal(r.at(-1).carpeta, 'red/P3');
  await PR.fijarProyecto(io, 'red/P5');
  const r2 = await PR.recientes(io);
  assert.deepEqual(r2[0], { carpeta: 'red/P5', nombre: 'Proyecto 5', codigo: 'P-5' }, 'conserva nombre y código si no se indican');
  assert.equal(r2.filter(x => x.carpeta === 'red/P5').length, 1);
});

test('entradas antiguas (texto) y quitar', async () => {
  mem.clear(); mem.set('vertice-recientes', JSON.stringify(['red/A', 'red/B']));
  assert.deepEqual(await PR.recientes(io), [{ carpeta: 'red/A', nombre: '', codigo: '' }, { carpeta: 'red/B', nombre: '', codigo: '' }]);
  await PR.quitarReciente(io, 'red/A');
  assert.deepEqual((await PR.recientes(io)).map(x => x.carpeta), ['red/B']);
});
