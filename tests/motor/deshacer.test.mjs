// Deshacer y rehacer: pila común del motor (hasta 3 pasos), comparación por elementos y comprobación de cambios posteriores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diferencias, comprobar, crearDeshacer, ErrorCambiado } from '../../app/motor/deshacer.js';

const M = o => new Map(Object.entries(o));

test('diferencias: cambios, altas y bajas por elemento (JSON canónico)', () => {
  const d = diferencias(M({ a: { x: 1, y: 2 }, b: 1, c: 3 }), M({ a: { y: 2, x: 1 }, b: 2, d: 4 }));
  assert.deepEqual(d, [{ clave: 'b', antes: 1, despues: 2 }, { clave: 'c', antes: 3, despues: undefined }, { clave: 'd', antes: undefined, despues: 4 }]);
});

test('comprobar: para deshacer lo actual debe ser «después»; para rehacer, «antes»', () => {
  const cambios = [{ clave: 'a', antes: 1, despues: 2 }, { clave: 'n', antes: undefined, despues: 5 }];
  assert.deepEqual(comprobar(M({ a: 2, n: 5 }), cambios, 'deshacer'), []);
  assert.deepEqual(comprobar(M({ a: 3, n: 5 }), cambios, 'deshacer'), ['a']);
  assert.deepEqual(comprobar(M({ a: 2 }), cambios, 'deshacer'), ['n'], 'borrado por otro después');
  assert.deepEqual(comprobar(M({ a: 1 }), cambios, 'rehacer'), []);
  assert.deepEqual(comprobar(M({ a: 1, n: 0 }), cambios, 'rehacer'), ['n']);
});

const pila = (extra = {}) => {
  const aplicados = [];
  const d = crearDeshacer({ aplicar: async (c, s) => { aplicados.push([s, c.map(x => x.clave).join()]); if (extra.falla) throw new ErrorCambiado('Ana'); }, ...extra });
  return { d, aplicados };
};
const paso = n => ({ etiqueta: 'paso ' + n, cambios: [{ clave: 'k' + n, antes: 0, despues: n }] });

test('pila de 3 pasos: el más antiguo se pierde; deshacer y rehacer en orden', async () => {
  const { d, aplicados } = pila();
  [1, 2, 3, 4].forEach(n => d.registrar(paso(n)));
  assert.deepEqual(d.estado(), { deshacer: 'paso 4', rehacer: null });
  assert.equal(await d.deshacer(), true); assert.equal(await d.deshacer(), true); assert.equal(await d.deshacer(), true);
  assert.equal(await d.deshacer(), false, 'el cuarto ya no está');
  assert.deepEqual(aplicados, [['deshacer', 'k4'], ['deshacer', 'k3'], ['deshacer', 'k2']]);
  assert.deepEqual(d.estado(), { deshacer: null, rehacer: 'paso 2' });
  await d.rehacer();
  assert.deepEqual(aplicados.at(-1), ['rehacer', 'k2']);
  assert.deepEqual(d.estado(), { deshacer: 'paso 2', rehacer: 'paso 3' });
});

test('un paso nuevo vacía lo que hubiera para rehacer; pasos vacíos no cuentan', async () => {
  const { d } = pila();
  d.registrar(paso(1)); d.registrar(paso(2)); await d.deshacer();
  d.registrar({ etiqueta: 'nada', cambios: [] });
  assert.equal(d.estado().rehacer, 'paso 2');
  d.registrar(paso(3));
  assert.deepEqual(d.estado(), { deshacer: 'paso 3', rehacer: null });
});

test('si algo cambió después: no se deshace, se avisa y el paso se descarta', async () => {
  const avisos = [];
  const { d } = pila({ falla: true, avisar: m => avisos.push(m) });
  d.registrar(paso(1)); d.registrar(paso(2));
  assert.equal(await d.deshacer(), false);
  assert.match(avisos[0], /No se puede deshacer: esos datos han cambiado después \(Ana\)/);
  assert.deepEqual(d.estado(), { deshacer: 'paso 1', rehacer: null });
});

test('mientras se aplica no se registran pasos (el guardado del propio deshacer)', async () => {
  let d; d = crearDeshacer({ aplicar: async () => { d.registrar(paso(9)); } });
  d.registrar(paso(1)); await d.deshacer();
  assert.deepEqual(d.estado(), { deshacer: null, rehacer: 'paso 1' });
});

test('vaciar (actos de registro) y aviso de cambio para repintar los botones', async () => {
  let n = 0; const d = crearDeshacer({ aplicar: async () => { }, alCambiar: () => n++ });
  d.registrar(paso(1)); d.vaciar();
  assert.deepEqual(d.estado(), { deshacer: null, rehacer: null });
  assert.equal(n, 2);
});

test('un error que no es de cambio posterior se avisa y el paso se conserva', async () => {
  const avisos = []; const d = crearDeshacer({ aplicar: async () => { throw new Error('sin conexión'); }, avisar: m => avisos.push(m) });
  d.registrar(paso(1));
  assert.equal(await d.deshacer(), false);
  assert.match(avisos[0], /No se pudo deshacer: sin conexión/);
  assert.equal(d.estado().deshacer, 'paso 1');
});

import { elementos, reponer } from '../../app/motor/deshacer.js';

test('elementos: listas con id por elemento, mapas por clave, el resto entero; se omiten claves', () => {
  const doc = { revision: 4, reales: [{ id: 'r1', v: 1 }, { id: 'r2', v: 2 }], tarifas: [{ codigo: 'A' }], partidas: { 'E.1': [1], 'E.2': [] }, lineaBase: 'lb1', ajustes: { cifrado: false } };
  const e = elementos(doc, { omitir: ['revision'] });
  assert.deepEqual([...e.keys()].sort(), ['ajustes/cifrado', 'lineaBase', 'partidas/E.1', 'partidas/E.2', 'reales#r1', 'reales#r2', 'tarifas']);
  assert.deepEqual(e.get('reales#r2'), { id: 'r2', v: 2 });
  assert.deepEqual([...elementos({ a: [], b: {} }).entries()], [['a', []], ['b', {}]], 'vacíos, enteros');
});

test('reponer: cambia, crea y borra elementos en su sitio; lo demás no se toca', () => {
  const doc = { reales: [{ id: 'r1', v: 1 }, { id: 'r2', v: 2 }], partidas: { 'E.1': [1] }, lineaBase: 'lb1', otro: 7 };
  const cambios = diferencias(elementos(doc), elementos({ reales: [{ id: 'r1', v: 9 }, { id: 'r3', v: 3 }], partidas: { 'E.2': [2] }, lineaBase: null, otro: 7 }));
  reponer(doc, cambios, 'rehacer');
  assert.deepEqual(doc, { reales: [{ id: 'r1', v: 9 }, { id: 'r3', v: 3 }], partidas: { 'E.2': [2] }, lineaBase: null, otro: 7 });
  reponer(doc, cambios, 'deshacer');
  assert.deepEqual(doc.reales.map(x => x.id).sort(), ['r1', 'r2']); assert.equal(doc.reales.find(x => x.id === 'r1').v, 1);
  assert.deepEqual(doc.partidas, { 'E.1': [1] }); assert.equal(doc.lineaBase, 'lb1');
});

test('reponer: una lista o un mapa que pasa de vacío a tener elementos, y al revés', () => {
  for (const [x, y] of [[{ a: [] }, { a: [{ id: 1 }] }], [{ a: [{ id: 1 }] }, { a: [] }], [{ m: {} }, { m: { k: 1 } }], [{ m: { k: 1 } }, { m: {} }]]) {
    const doc = structuredClone(x), c = diferencias(elementos(x), elementos(y));
    reponer(doc, c, 'rehacer'); assert.deepEqual(doc, y);
    reponer(doc, c, 'deshacer'); assert.deepEqual(doc, x);
  }
});
