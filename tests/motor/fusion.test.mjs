// Fusión a tres bandas común (2.0.15): la de la PBS (vxMerge) sin nada propio de la PBS; las reglas por clave las pone el módulo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fusionar3 } from '../../app/motor/almacen/fusion.js';

test('fusión: solo cambia la remota → remota', () => assert.deepEqual(fusionar3({ a: 1 }, { a: 1 }, { a: 2 }), { out: { a: 2 }, conflicts: [] }));
test('fusión: solo cambia la local → local', () => assert.deepEqual(fusionar3({ a: 1 }, { a: 3 }, { a: 1 }), { out: { a: 3 }, conflicts: [] }));
test('fusión: las dos igual → sin conflicto', () => assert.deepEqual(fusionar3({ a: 1 }, { a: 4 }, { a: 4 }), { out: { a: 4 }, conflicts: [] }));
test('fusión: las dos distinto → conflicto {what, local} y gana la remota', () => {
  assert.deepEqual(fusionar3({ a: 1 }, { a: 3 }, { a: 2 }), { out: { a: 2 }, conflicts: [{ what: 'a', local: 3 }] });
});
test('fusión: objetos, las claves distintas se combinan y el conflicto dice clave · subclave', () => {
  const r = fusionar3({ o: { x: 1, y: 1, z: 1 } }, { o: { x: 2, y: 1, z: 5 } }, { o: { x: 1, y: 3, z: 6 } });
  assert.deepEqual(r.out, { o: { x: 2, y: 3, z: 6 } }); assert.deepEqual(r.conflicts, [{ what: 'o · z', local: 5 }]);
});
test('fusión: regla por clave — filas por id, orden de la remota y luego la local', () => {
  const filas = { aMapa: t => new Map((t || []).map(f => [f.id, f])), deMapa: (m, rm, lm) => [...rm.keys(), ...lm.keys()].filter((k, i, a) => a.indexOf(k) === i && m.has(k)).map(k => m.get(k)), nombre: id => 'fila ' + id };
  const b = { t: [{ id: 'a', v: 1 }, { id: 'b', v: 1 }] }, l = { t: [{ id: 'a', v: 2 }, { id: 'b', v: 1 }, { id: 'n', v: 1 }] }, r = { t: [{ id: 'b', v: 9 }, { id: 'a', v: 1 }, { id: 'm', v: 1 }] };
  assert.deepEqual(fusionar3(b, l, r, { t: filas }).out.t.map(f => f.id + f.v), ['b9', 'a2', 'm1', 'n1']);
  assert.deepEqual(fusionar3({ t: [{ id: 'a', v: 1 }] }, { t: [{ id: 'a', v: 2 }] }, { t: [{ id: 'a', v: 3 }] }, { t: filas }).conflicts, [{ what: 'fila a', local: { id: 'a', v: 2 } }]);
});
test('fusión: una clave borrada en la local y sin cambio en la remota desaparece', () => {
  assert.deepEqual(fusionar3({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2 }).out, { a: 1 });
  assert.deepEqual(fusionar3({ o: { x: 1, y: 1 } }, { o: { x: 1 } }, { o: { x: 1, y: 1 } }).out, { o: { x: 1 } });
});
