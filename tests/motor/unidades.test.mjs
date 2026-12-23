import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aBase, deBase } from '../../app/motor/unidades.js';

test('aBase: a g, m³, W, Wh y min', () => {
  assert.deepEqual(aBase(12, 'kg'), { magnitud: 'masa', valor: 12000, unidad: 'g' });
  assert.deepEqual(aBase(4.5, 'L'), { magnitud: 'volumen', valor: 0.0045, unidad: 'm³' });
  assert.equal(aBase(1, 'cm³').valor, 1e-6);
  assert.equal(aBase(1, 'cm3').valor, 1e-6);
  assert.deepEqual(aBase(1.5, 'h'), { magnitud: 'tiempo', valor: 90, unidad: 'min' });
  assert.deepEqual(aBase(2, 'kWh'), { magnitud: 'energia', valor: 2000, unidad: 'Wh' });
  assert.equal(aBase(4.35, ' KG ').valor, 4350, 'sin restos de coma flotante, con espacios y mayúsculas');
});
test('aBase: solo en W y Wh las mayúsculas cambian el prefijo', () => {
  assert.equal(aBase(5, 'mW').valor, 0.005);
  assert.equal(aBase(5, 'MW').valor, 5e6);
  assert.equal(aBase(5, 'KW').valor, 5000);
});
test('aBase: lo que no conoce es null, nunca una unidad supuesta', () => {
  for (const [v, u] of [[3, 'lb'], [3, ''], [3, null], [3, undefined], [NaN, 'g'], [3, 'constructor']]) assert.equal(aBase(v, u), null, String(u));
});
test('deBase: vuelve a la unidad pedida', () => {
  assert.equal(deBase(860, 'kg'), 0.86);
  assert.equal(deBase(0.0027, 'L'), 2.7);
  assert.ok(Number.isNaN(deBase(1, 'lb')));
});
