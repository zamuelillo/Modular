// Acciones delegadas del motor (app/motor/interfaz/acciones.js): el lenguaje mínimo de data-accion y compañía.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compilar, ejecutar, funcionesDe } from '../../app/motor/interfaz/acciones.js';

test('acciones: llamadas con literales, this, event, objetos y listas', () => {
  const llamadas = [], V = new Proxy({}, { get: (_, k) => (...a) => llamadas.push([k, ...a]) });
  const el = { value: 'v1', checked: true, open: false, id: 'x' }, ev = { stopPropagation() {}, preventDefault() {} };
  ejecutar(`go('matriz');setF(1,-2.5,true,false,null,this.value,this.checked,this.open,this,event)`, el, ev, V);
  assert.deepEqual(llamadas[0], ['go', 'matriz']);
  assert.deepEqual(llamadas[1], ['setF', 1, -2.5, true, false, null, 'v1', true, false, el, ev]);
  llamadas.length = 0;
  ejecutar(`uiPon(['execSel','E-1'],+this.value,'');openZip({camp:'C1',nombre:"Campaña \\"A\\"",n:3})`, { value: '7' }, ev, V);
  assert.deepEqual(llamadas, [['uiPon', ['execSel', 'E-1'], 7, ''], ['openZip', { camp: 'C1', nombre: 'Campaña "A"', n: 3 }]]);
  assert.deepEqual(funcionesDe(`a();event.stopPropagation();b('x')`), ['a', 'b']);
});

test('acciones: cadenas con comillas escapadas y textos con caracteres especiales', () => {
  const r = compilar(`toast('l\\'avión: 50 % ≤ 3 s; ok')`);
  assert.equal(r[0].fn, 'toast'); assert.deepEqual(r[0].args, [{ v: "l'avión: 50 % ≤ 3 s; ok" }]);
});

test('acciones: lo que no es una llamada con literales se rechaza (no hay eval)', () => {
  for (const mal of ['UI.fit=!UI.fit', 'go(S.id)', 'alert(1)+1', "window.location='x'", 'this.value=1', 'fn(x=>x)', 'a()b()', 'event.target.remove()', 'go(this.innerHTML)', 'f(`t`)']) {
    assert.throws(() => compilar(mal), SyntaxError, mal);
  }
});

test('acciones: stopPropagation corta la cadena y la función inexistente no rompe nada', () => {
  const hechos = [], V = { a: () => hechos.push('a') };
  let parado = false; const ev = { stopPropagation() { parado = true; }, preventDefault() {} };
  assert.equal(ejecutar('a();event.stopPropagation()', {}, ev, V), true); assert.ok(parado);
  const err = console.error; console.error = () => {};
  try { assert.equal(ejecutar('noExiste(1)', {}, ev, V), false); } finally { console.error = err; }
  assert.deepEqual(hechos, ['a']);
});
