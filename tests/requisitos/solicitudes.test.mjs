import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aplicarPedido, solicitudesDe, valorPedido } from '../../app/modulos/requisitos/js/solicitudes.js';
import { criterioVacio, earsVacio, swapVacio } from '../../app/modulos/requisitos/js/ears.js';

const m = (uid, extra = {}) => ({ uid, tipo: 'limite', ref: 'req:EPS-1', magnitud: 'masa', actual: 4200, necesario: 4350, unidad: 'g', ...extra });

test('solo las solicitudes de ese requisito sin responder', () => {
  const l = [m('a'), m('b', { ref: 'req:X' }), m('c', { respuesta: { estado: 'rechazada' } }), { uid: 'd', tipo: 'nota' }];
  assert.deepEqual(solicitudesDe(l, 'req:EPS-1').map(x => x.uid), ['a']);
});
test('valor pedido en la unidad del requisito; null si no es de esa magnitud', () => {
  assert.equal(valorPedido(m('a'), 'kg'), 4.35);
  assert.equal(valorPedido(m('a'), 'L'), null); assert.equal(valorPedido(m('a'), 'lb'), null);
});
test('preparar el cambio solo toca en el borrador lo que se queda corto', () => {
  const swap = swapVacio(); swap.on = true; swap.weight = { ...swap.weight, on: true, asignado: '4.2', lim: '4.3' }; swap.size = { ...swap.size, on: true, asignado: '4.5' };
  const b = { modo: 'libre', texto: 'T', ears: earsVacio(), criterio: { ...criterioVacio(), dir: '<=', obj: '9', unidad: 'kg' }, swap }, antes = structuredClone(b);
  assert.equal(aplicarPedido(b, m('a')), true);
  assert.equal(b.swap.weight.asignado, '4.35'); assert.equal(b.swap.weight.lim, '', 'un límite por debajo del nuevo valor vuelve al calculado');
  assert.deepEqual({ ...b, swap: { ...b.swap, weight: antes.swap.weight } }, antes);
  const e = { modo: 'ears', texto: '', ears: { ...earsVacio(), op: '≥', valor: '60', unidad: 'min' }, criterio: criterioVacio(), swap: swapVacio() };
  assert.equal(aplicarPedido(e, m('t', { magnitud: 'tiempo', actual: 60, necesario: 48, unidad: 'min' })), true); assert.equal(e.ears.valor, '48');
  assert.equal(aplicarPedido({ ...e, ears: { ...e.ears, unidad: 'kg' } }, m('t', { magnitud: 'tiempo', necesario: 40, unidad: 'min' })), false);
});
