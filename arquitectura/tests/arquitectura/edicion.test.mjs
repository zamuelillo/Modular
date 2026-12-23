/* Herramientas de edición del lienzo: rejilla, alinear, distribuir y mover la selección. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ajustarARejilla, alinear, distribuir, moverSeleccion } from '../../app/modulos/arquitectura/js/edicion.js';

const cajas = () => new Map([
  ['A', { x: 0, y: 10, w: 100, h: 40 }],
  ['B', { x: 50, y: 100, w: 60, h: 40 }],
  ['C', { x: 400, y: 30, w: 100, h: 80 }],
]);

test('ajustarARejilla redondea al múltiplo de 8 más cercano', () => {
  assert.equal(ajustarARejilla(13), 16);
  assert.equal(ajustarARejilla(-3), 0);
  assert.equal(ajustarARejilla(11, 10), 10);
});

test('alinear a la izquierda y al centro', () => {
  const iz = alinear(cajas(), ['A', 'B', 'C'], 'izquierda');
  assert.deepEqual(Object.values(iz).map(p => p.x), [0, 0, 0]);
  assert.equal(iz.B.y, 100);
  const ce = alinear(cajas(), ['A', 'B', 'C'], 'centro');
  const c = cajas(), centros = Object.entries(ce).map(([id, p]) => p.x + c.get(id).w / 2);
  assert.ok(centros.every(v => v === centros[0]));
  const ab = alinear(cajas(), ['A', 'C'], 'abajo');
  assert.equal(ab.A.y + 40, ab.C.y + 80);
});

test('distribuir en horizontal deja huecos iguales', () => {
  const r = distribuir(cajas(), ['A', 'B', 'C'], 'horizontal');
  const c = cajas();
  assert.equal(r.A.x, 0); assert.equal(r.C.x, 400);
  const h1 = r.B.x - (r.A.x + c.get('A').w), h2 = r.C.x - (r.B.x + c.get('B').w);
  assert.equal(h1, h2);
});

test('moverSeleccion desplaza y, con rejilla, ajusta la esquina', () => {
  assert.deepEqual(moverSeleccion(cajas(), ['A', 'B'], 13, 5, false), { A: { x: 13, y: 15 }, B: { x: 63, y: 105 } });
  assert.deepEqual(moverSeleccion(cajas(), ['A', 'B'], 13, 5, true), { A: { x: 16, y: 16 }, B: { x: 64, y: 104 } });
});

test('ids desconocidos se ignoran', () => {
  assert.deepEqual(Object.keys(alinear(cajas(), ['A', 'X'], 'arriba')), ['A']);
  assert.deepEqual(Object.keys(distribuir(cajas(), ['A', 'X'], 'vertical')), ['A']);
  assert.deepEqual(Object.keys(moverSeleccion(cajas(), ['X', 'C'], 1, 1, false)), ['C']);
});
