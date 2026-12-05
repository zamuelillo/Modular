// Compatibilidad del motor colección (2.0.16, con la cola de escritura dentro) con 2.0.15: un equipo con cada versión
// sobre la misma carpeta, alternándose. 2.0.15 escribe como V&V 2.0.15 (abrirColeccion y doc(p).set tras leer);
// su código se conserva en fixtures/v2015/coleccion.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirAlmacen } from '../../app/motor/almacen/almacen.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirColeccion as coleccion2015 } from './fixtures/v2015/coleccion.js';

const P = 'red/X', ID = n => ({ cuenta: `DOM\\${n}`, usuario: n, dominio: 'DOM', equipo: `PC-${n}`, fuente: 'prueba' });
let marca = 1e12; const vivos = []; test.afterEach(() => { vivos.splice(0).forEach(a => a.parar()); });

function equipos() {
  const kv = new KvMemoria(), io = n => new IoSimulado(kv, { ident: ID(n), reloj: () => ++marca });
  const viejo = coleccion2015(io('ana'), P + '/vv', { quien: () => 'DOM\\ana', cliente: 'PC-ana', sondeoMs: 2 ** 30 });
  const nuevo = abrirAlmacen({ io: io('bea'), P, modulo: 'vv', ident: ID('bea'), motor: 'coleccion', carpeta: P + '/vv', sondeoExterno: true });
  vivos.push(nuevo, viejo);
  const leerFichero = async rel => { const l = await io('x').leer(P + '/vv/vertice/' + rel); return l && JSON.parse(l.texto); };
  return { kv, viejo, nuevo, leerFichero, io };
}

test('2.0.15 y 2.0.16 alternándose: sin cambios perdidos', async () => {
  const { viejo, nuevo, leerFichero } = equipos();
  await nuevo.iniciar();
  await nuevo.cambiar({ ruta: 'cosas/a', datos: { n: 1 } });
  assert.equal((await viejo.doc('cosas/a').get()).data().n, 1);
  await viejo.doc('cosas/a').set({ n: 2 });
  await nuevo.leer().doc('cosas/a').get();
  await nuevo.cambiar({ ruta: 'cosas/a', datos: { n: 3 } });
  assert.equal(nuevo.conflictos.length, 0);
  assert.equal((await viejo.doc('cosas/a').get()).data().n, 3);
  const s = await leerFichero('cosas/a.json');
  assert.equal(s.v, 3); assert.deepEqual(s.d, { n: 3 });
});

test('el sobre escrito por 2.0.16 es el mismo que el de 2.0.15', async () => {
  const { viejo, nuevo, leerFichero } = equipos();
  await nuevo.cambiar({ ruta: 'cosas/pc:1', datos: { n: 1 } });
  await viejo.doc('cosas/pc:2').set({ n: 1 });
  const a = await leerFichero('cosas/pc~3a1.json'), b = await leerFichero('cosas/pc~3a2.json');
  assert.ok(a && b, 'mismo nombre de fichero (~3a por :)');
  assert.deepEqual(Object.keys(a).sort(), ['d', 'k', 'por', 'ts', 'v']);
  assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort());
  assert.equal(a.k, 'cosas/pc:1'); assert.equal(a.v, 1); assert.equal(a.por, 'DOM\\bea');
});

test('un conflicto de 2.0.16 queda en conflictos/ con el registro de 2.0.15', async () => {
  const { viejo, nuevo, leerFichero, io } = equipos();
  await viejo.doc('cosas/a').set({ n: 1 });
  await nuevo.leer().doc('cosas/a').get(); await viejo.doc('cosas/a').get();   // los dos parten de v1
  await viejo.doc('cosas/a').set({ n: 'viejo' });
  await nuevo.cambiar({ ruta: 'cosas/a', datos: { n: 'nuevo' } });
  assert.equal(nuevo.estado.fase, 'conflicto');
  const fs = (await io('x').listar(P + '/vv/vertice/conflictos')).filter(f => f.n.endsWith('.json'));
  assert.equal(fs.length, 1);
  const r = await leerFichero('conflictos/' + fs[0].n);
  assert.deepEqual(Object.keys(r).sort(), ['accion', 'k', 'mia', 'por', 'suya', 'suyaPor', 'suyaTs', 'ts']);
  assert.deepEqual(r.mia, { n: 'nuevo' }); assert.deepEqual(r.suya, { n: 'viejo' });
  assert.equal(fs[0].n.endsWith('-PC-bea.json'), true);
  assert.deepEqual((await leerFichero('cosas/a.json')).d, { n: 'viejo' }, 'la carpeta conserva lo de 2.0.15');
});
