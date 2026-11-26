// Almacén del motor: colección de sobres (formato FolderDB de V&V) y bloqueo de documento, con dos equipos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirColeccion, estable, nombreFichero } from '../../app/motor/almacen/coleccion.js';
import { conBloqueo } from '../../app/motor/almacen/documento.js';

let t = 1e12; const reloj = () => ++t;          // hora del «servidor» siempre creciente
const ident = c => ({ cuenta: 'DEMO\\' + c, usuario: c, dominio: 'DEMO', equipo: 'PC-' + c });
function dosEquipos() {
  const kv = new KvMemoria(), conf = { ana: [], luis: [] };
  const mk = u => abrirColeccion(new IoSimulado(kv, { ident: ident(u), reloj }), 'proy/vv', { quien: () => 'DEMO\\' + u, cliente: 'pc-' + u, alConflicto: r => conf[u].push(r), sondeoMs: 1e9 });
  return { kv, conf, ana: mk('ana'), luis: mk('luis') };
}
const espera = ms => new Promise(r => setTimeout(r, ms));

test('colección: sobre {k,v,por,ts,d} en <raiz>/vertice/<ruta>.json, ids con «:»', async () => {
  const { kv, ana, luis } = dosEquipos();
  await ana.doc('proyectos/p1/ensayos/ACT:1').set({ id: 'ACT:1', titulo: 'Vuelo' });
  const f = await kv.get('proy/vv/vertice/proyectos/p1/ensayos/' + nombreFichero('ACT:1'));
  const s = JSON.parse(f.texto);
  assert.equal(s.k, 'proyectos/p1/ensayos/ACT:1'); assert.equal(s.v, 1); assert.equal(s.por, 'DEMO\\ana'); assert.deepEqual(s.d, { id: 'ACT:1', titulo: 'Vuelo' });
  assert.deepEqual((await luis.doc('proyectos/p1/ensayos/ACT:1').get()).data(), { id: 'ACT:1', titulo: 'Vuelo' });
  const docs = (await luis.collection('proyectos/p1/ensayos').get()).docs; assert.deepEqual(docs.map(d => d.id), ['ACT:1']);
});

test('colección: guardar lo mismo no sube la versión; guardar sobre lo leído sí', async () => {
  const { kv, ana } = dosEquipos(), p = 'proyectos/p1/ncs/NC-1', f = 'proy/vv/vertice/proyectos/p1/ncs/NC-1.json';
  await ana.doc(p).set({ a: 1, b: 2 }); await ana.doc(p).set({ b: 2, a: 1 });
  assert.equal(JSON.parse((await kv.get(f)).texto).v, 1);
  await ana.doc(p).set({ a: 2 }); assert.equal(JSON.parse((await kv.get(f)).texto).v, 2);
});

test('colección: si otro cambió el elemento, no se sobrescribe y la versión propia va a conflictos/', async () => {
  const { kv, conf, ana, luis } = dosEquipos(), p = 'proyectos/p1/requisitos/S-01';
  await ana.doc(p).set({ id: 'S-01', t: 'original' });
  await luis.doc(p).get();                                   // Luis parte de v1
  await ana.doc(p).set({ id: 'S-01', t: 'de Ana' });         // v2
  await luis.doc(p).set({ id: 'S-01', t: 'de Luis' });       // conflicto
  assert.equal(JSON.parse((await kv.get('proy/vv/vertice/proyectos/p1/requisitos/S-01.json')).texto).d.t, 'de Ana');
  assert.equal(conf.luis.length, 1); assert.equal(conf.luis[0].mia.t, 'de Luis'); assert.equal(conf.luis[0].suya.t, 'de Ana'); assert.equal(conf.luis[0].suyaPor, 'DEMO\\ana');
  assert.equal((await kv.keys('proy/vv/vertice/conflictos/')).length, 1);
  // Borrar algo que otro cambió también es conflicto
  await luis.doc(p).get(); await ana.doc(p).set({ id: 'S-01', t: 'otra' }); await luis.doc(p).delete();
  assert.equal(conf.luis.at(-1).accion, 'borrar'); assert.ok(await kv.get('proy/vv/vertice/proyectos/p1/requisitos/S-01.json'));
});

test('colección: onSnapshot ve altas, cambios y bajas de otro equipo', async () => {
  const { ana, luis } = dosEquipos(), c = 'proyectos/p1/ejecuciones', vistos = [];
  luis.collection(c).onSnapshot(s => vistos.push(s.docChanges().map(x => x.type + ':' + x.doc.id)));
  await espera(5);
  await ana.doc(c + '/E1').set({ id: 'E1', r: 'OK' }); await luis.pollNow();
  await ana.doc(c + '/E1').set({ id: 'E1', r: 'FALLO' }); await luis.pollNow();
  await ana.doc(c + '/E1').delete(); await luis.pollNow();
  assert.deepEqual(vistos.filter(v => v.length), [['added:E1'], ['modified:E1'], ['removed:E1']]);
  luis.parar(); ana.parar();
});

test('colección: cambios locales pendientes no se pisan con la lectura', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv, { reloj }), pend = new Set(['proyectos/p1/firmantes/F1']), vistos = [];
  const a = abrirColeccion(io, 'r', { sondeoMs: 1e9 }), b = abrirColeccion(io, 'r', { pendiente: p => pend.has(p), sondeoMs: 1e9 });
  await a.doc('proyectos/p1/firmantes/F1').set({ id: 'F1' }); await a.doc('proyectos/p1/firmantes/F2').set({ id: 'F2' });
  b.collection('proyectos/p1/firmantes').onSnapshot(s => vistos.push(...s.docChanges().map(x => x.doc.id))); await b.pollNow();
  assert.deepEqual(vistos, ['F2']); a.parar(); b.parar();
});

test('colección: copias en conflicto de OneDrive y ficheros dañados se listan y no se usan', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv, { reloj }), avisos = [];
  const a = abrirColeccion(io, 'r', { alCambioEstado: () => avisos.push(1), sondeoMs: 1e9 });
  await a.doc('proyectos/p1/ensayos/A1').set({ id: 'A1' });
  const orig = await kv.get('r/vertice/proyectos/p1/ensayos/A1.json');
  await kv.put('r/vertice/proyectos/p1/ensayos/A1-PC-LUIS.json', orig);           // misma k, otro nombre
  await kv.put('r/vertice/proyectos/p1/ensayos/A2.json', { texto: '{roto', m: reloj() });
  const docs = (await a.collection('proyectos/p1/ensayos').get()).docs.map(d => d.id);
  assert.deepEqual(docs, ['A1']); assert.equal(a.estado.copias.length, 2); assert.ok(avisos.length >= 2);
});

test('colección: lee datos escritos por la FolderDB de Vértice 1.6 sin migrar', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv, { reloj });
  const sobre = { k: 'proyectos/p~2d1', v: 7, por: 'DOM\\x', ts: '2026-11-01T10:00:00.000Z', d: { id: 'p-1', proyecto: { nombre: 'UAV' } } };
  await kv.put('C:/Proy/vv/vertice/proyectos/p~2d1.json', { texto: JSON.stringify(sobre), m: reloj() });
  const a = abrirColeccion(io, 'C:/Proy/vv\\', { quien: () => 'DOM\\y', sondeoMs: 1e9 });
  assert.equal(a.base, 'C:/Proy/vv/vertice');
  assert.deepEqual((await a.collection('proyectos').get()).docs[0].data(), sobre.d);
  await a.doc('proyectos/p~2d1').set({ ...sobre.d, archivado: true });
  assert.equal(JSON.parse((await kv.get('C:/Proy/vv/vertice/proyectos/p~2d1.json')).texto).v, 8);
  assert.equal(estable({ b: [1, undefined], a: { y: undefined, x: 1 } }), '{"a":{"x":1},"b":[1,null]}');
});

test('conBloqueo: serializa a dos equipos y libera aunque falle', async () => {
  const kv = new KvMemoria(), io1 = new IoSimulado(kv, { ident: ident('ana') }), io2 = new IoSimulado(kv, { ident: ident('luis') }), orden = [];
  const op = (io, u) => conBloqueo(io, 'd', 'x.lock', ident(u), async () => { orden.push(u + '>'); await espera(20); orden.push('<' + u); }, { espera: 5, intentos: 100 });
  await Promise.all([op(io1, 'ana'), op(io2, 'luis')]);
  assert.ok(orden.join(' ') === 'ana> <ana luis> <luis' || orden.join(' ') === 'luis> <luis ana> <ana', orden.join(' '));
  await assert.rejects(conBloqueo(io1, 'd', 'x.lock', ident('ana'), async () => { throw new Error('falla'); }), /falla/);
  assert.equal(await kv.get('d/x.lock'), null);
  await conBloqueo(io1, 'd', 'x.lock', ident('ana'), async () => {
    await assert.rejects(conBloqueo(io2, 'd', 'x.lock', ident('luis'), async () => {}, { intentos: 2, espera: 1, mensaje: t => 'ocupado por ' + t.cuenta }),
      e => e.ocupado && /ocupado por DEMO\\ana/.test(e.message));
  });
});
