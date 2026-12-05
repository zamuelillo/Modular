// Escritura directa común (2.0.15): bloqueo → leer → comprobar la base → escribir. Por revisión o por fecha de modificación.
import test from 'node:test';
import assert from 'node:assert/strict';
import { escribirDirecto, ConflictoDatos } from '../../app/motor/almacen/directo.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const ID = { cuenta: 'DOM\\ana', usuario: 'ana', equipo: 'PC-ana' }, C = 'red/X/doc';
let marca = 1e12; const nuevoIo = () => new IoSimulado(new KvMemoria(), { ident: ID, reloj: () => ++marca });
const poner = v => (d, { revision }) => ({ ...(d || {}), v, revision });
const leer = async (io, f = 'a.json') => { const l = await io.leer(C + '/' + f); return l && { ...JSON.parse(l.texto), _texto: l.texto, _m: l.m }; };

test('revisión: escribe y sube la revisión', async () => {
  const io = nuevoIo();
  const r1 = await escribirDirecto(io, { carpeta: C, fichero: 'a.json', ident: ID }, poner(1));
  assert.equal(r1.escrito, true); assert.equal(r1.doc.revision, 1);
  await escribirDirecto(io, { carpeta: C, fichero: 'a.json', ident: ID, base: 1 }, poner(2));
  const d = await leer(io); assert.equal(d.v, 2); assert.equal(d.revision, 2); assert.match(d._texto, /\n "v"/);
});
test('revisión: base antigua → ConflictoDatos y no escribe', async () => {
  const io = nuevoIo();
  await escribirDirecto(io, { carpeta: C, fichero: 'a.json', ident: ID }, poner(1));
  await escribirDirecto(io, { carpeta: C, fichero: 'a.json', ident: ID }, poner(2));
  await assert.rejects(escribirDirecto(io, { carpeta: C, fichero: 'a.json', ident: ID, base: 1, mensajeConflicto: 'Otro cambió' }, poner(3)),
    e => e instanceof ConflictoDatos && e.conflicto === true && e.actual.v === 2 && e.message === 'Otro cambió');
  assert.equal((await leer(io)).v, 2);
});
test('revisión: fn devuelve undefined → no escribe', async () => {
  const io = nuevoIo();
  const r = await escribirDirecto(io, { carpeta: C, fichero: 'a.json', ident: ID }, () => undefined);
  assert.deepEqual(r, { escrito: false, doc: null, m: null }); assert.equal(await leer(io), null);
});
test('revisión: fn sin la revisión nueva → error', async () => {
  await assert.rejects(escribirDirecto(nuevoIo(), { carpeta: C, fichero: 'a.json', ident: ID }, () => ({ v: 1 })), /revisión/);
});
test('mtime: base distinta → ConflictoDatos', async () => {
  const io = nuevoIo(); await io.escribir(C + '/b.json', '{"v":1}'); const m0 = (await io.leer(C + '/b.json')).m;
  await io.escribir(C + '/b.json', '{"v":2}');
  await assert.rejects(escribirDirecto(io, { carpeta: C, fichero: 'b.json', ident: ID, base: m0, version: 'mtime' }, () => ({ v: 3 })), ConflictoDatos);
});
test('mtime: escribe con sangría 2 y devuelve la m nueva', async () => {
  const io = nuevoIo(); await io.escribir(C + '/b.json', '{"v":1}'); const m0 = (await io.leer(C + '/b.json')).m;
  const r = await escribirDirecto(io, { carpeta: C, fichero: 'b.json', ident: ID, base: m0, version: 'mtime', sangria: 2 }, d => ({ ...d, v: 2 }));
  const d = await leer(io, 'b.json'); assert.equal(d.v, 2); assert.equal(d.revision, undefined); assert.match(d._texto, /\n {2}"v"/); assert.equal(r.m, d._m);
});
test('ilegible: lanza con ilegible', async () => {
  const io = nuevoIo(); await io.escribir(C + '/a.json', '{ roto');
  await assert.rejects(escribirDirecto(io, { carpeta: C, fichero: 'a.json', ident: ID }, poner(1)), e => e.ilegible === true);
});
