import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';

const P = 'Z:/proyecto';
const abrir = (kv, cliente, extra = {}) => abrirModelo(new IoSimulado(kv), P, { quien: () => cliente, cliente, sondeoMs: 50, ...extra });
const ficheros = (kv, col) => kv.keys('').then(ks => ks.filter(k => k.includes('/vertice/' + col + '/')));

test('crear dos capacidades y releer con otro cliente', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A');
  const c1 = await a.crearElemento({ tipo: 'capacidad', codigo: 'C1', nombre: 'Uno' });
  const c2 = await a.crearElemento({ tipo: 'capacidad', nombre: 'Dos' });
  assert.deepEqual([c1.id, c2.id], ['CAP-0001', 'CAP-0002']);
  assert.equal(c1.rev, 1);
  const g = await a.guardarElemento({ ...c1, nombre: 'Uno bis' });
  assert.equal(g.rev, 2);
  const b = await abrir(kv, 'B');
  assert.equal(b.modelo().elementos.size, 2);
  assert.equal(b.modelo().elementos.get('CAP-0001').rev, 2);
  a.parar(); b.parar();
});

test('dos clientes crean a la vez: ids distintos', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A'), b = await abrir(kv, 'B');
  const [x, y] = await Promise.all([a.crearElemento({ tipo: 'capacidad', nombre: 'X' }), b.crearElemento({ tipo: 'capacidad', nombre: 'Y' })]);
  assert.notEqual(x.id, y.id);
  assert.equal((await ficheros(kv, 'elementos')).length, 2);
  assert.equal((await ficheros(kv, 'conflictos')).length, 0);
  a.parar(); b.parar();
});

test('relación no permitida se rechaza', async () => {
  const a = await abrir(new KvMemoria(), 'A');
  const cap = await a.crearElemento({ tipo: 'capacidad', nombre: 'C' });
  const srv = await a.crearElemento({ tipo: 'servicio', nombre: 'S' });
  await assert.rejects(a.crearRelacion({ tipo: 'soporta', de: cap.id, a: srv.id }));
  a.parar();
});

test('borrar elemento usado en relación y vista', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A');
  const cap = await a.crearElemento({ tipo: 'capacidad', nombre: 'C' });
  const srv = await a.crearElemento({ tipo: 'capacidad', nombre: 'S' });
  const rel = await a.crearRelacion({ tipo: 'descompone', de: srv.id, a: cap.id });
  const v = await a.crearVista({ codigoNaf: 'C1', nombre: 'V' });
  assert.equal(v.id, 'VIS-0001');
  await a.guardarVista({ ...v, elementos: [cap.id, srv.id], vistoBueno: 'x' });
  assert.equal(a.modelo().vistas.get(v.id).vistoBueno, 'x');
  assert.deepEqual(await a.borrarElemento(cap.id), { relaciones: 1, vistas: 1 });
  assert.deepEqual(a.modelo().vistas.get(v.id).elementos, [srv.id]);
  assert.equal(a.modelo().relaciones.has(rel.id), false);
  assert.equal(a.modelo().elementos.has(cap.id), false);
  assert.equal((await ficheros(kv, 'relaciones')).length, 0);
  a.parar();
});

test('conflicto: la segunda versión no pisa la primera', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A');
  const el = await a.crearElemento({ tipo: 'capacidad', nombre: 'Orig' });
  let avisos = 0;
  const b = await abrir(kv, 'B', { alConflicto: () => avisos++ });
  await a.guardarElemento({ ...el, nombre: 'De A' });
  await assert.rejects(b.guardarElemento({ ...b.modelo().elementos.get(el.id), nombre: 'De B' }), /Otro usuario/);
  assert.equal(avisos, 1);
  const f = (await ficheros(kv, 'elementos'))[0];
  assert.equal(JSON.parse((await kv.get(f)).texto).d.nombre, 'De A');
  a.parar(); b.parar();
});

test('alCambio se dispara con cambios ajenos', async () => {
  const kv = new KvMemoria(); let n = 0;
  const a = await abrir(kv, 'A', { alCambio: () => n++ }), b = await abrir(kv, 'B');
  await b.crearElemento({ tipo: 'capacidad', nombre: 'Z' });
  await a.pollNow();
  assert.equal(a.modelo().elementos.size, 1);
  assert.ok(n >= 1);
  a.parar(); b.parar();
});

test('guardar elemento o vista con conflicto lanza error', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A');
  const el = await a.crearElemento({ tipo: 'capacidad', nombre: 'O' });
  const v = await a.crearVista({ codigoNaf: 'C1', nombre: 'V' });
  const b = await abrir(kv, 'B');
  await a.guardarElemento({ ...el, nombre: 'A' });
  await a.guardarVista({ ...v, nombre: 'A' });
  await assert.rejects(b.guardarElemento({ ...el, nombre: 'B' }), /Otro usuario/);
  await assert.rejects(b.guardarVista({ ...v, nombre: 'B' }), /Otro usuario/);
  assert.equal(b.modelo().elementos.get(el.id).nombre, 'O');
  a.parar(); b.parar();
});

test('borrar elemento con vista cambiada por otro: se detiene y no deja huérfanos', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A');
  const c1 = await a.crearElemento({ tipo: 'capacidad', nombre: 'C1' });
  const c2 = await a.crearElemento({ tipo: 'capacidad', nombre: 'C2' });
  const rel = await a.crearRelacion({ tipo: 'descompone', de: c1.id, a: c2.id });
  const v = await a.crearVista({ codigoNaf: 'C1', nombre: 'V' });
  await a.guardarVista({ ...v, elementos: [c1.id, c2.id] });
  const b = await abrir(kv, 'B');
  const va = a.modelo().vistas.get(v.id);
  await a.guardarVista({ ...va, nombre: 'Cambiada por A' });   // b queda desfasado
  await assert.rejects(b.borrarElemento(c1.id), /Borrado detenido/);
  assert.equal((await ficheros(kv, 'elementos')).length, 2);
  assert.equal(b.modelo().elementos.has(c1.id), true);
  assert.equal(b.modelo().relaciones.has(rel.id), false);   // la relación sí se borró de verdad
  assert.equal((await ficheros(kv, 'relaciones')).length, 0);
  a.parar(); b.parar();
});

test('restaurar repone con su id una relación y un elemento borrados', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A');
  const c1 = await a.crearElemento({ tipo: 'capacidad', nombre: 'Uno' }), c2 = await a.crearElemento({ tipo: 'capacidad', nombre: 'Dos' });
  const r = await a.crearRelacion({ tipo: 'descompone', de: c1.id, a: c2.id });
  await a.borrarRelacion(r.id);
  assert.equal(a.modelo().relaciones.has(r.id), false);
  await a.restaurar('relaciones', r);
  assert.deepEqual(a.modelo().relaciones.get(r.id), r);
  await assert.rejects(a.restaurar('relaciones', r), e => e.name === 'ErrorCambiado');
  await a.borrarRelacion(r.id);
  await a.borrarElemento(c2.id);
  await assert.rejects(a.restaurar('relaciones', r), e => e.name === 'ErrorCambiado' && /extremo/.test(e.message));
  await a.restaurar('elementos', c2);
  assert.deepEqual(a.modelo().elementos.get(c2.id), c2);
  const b = await abrir(kv, 'B');
  assert.deepEqual(b.modelo().elementos.get(c2.id), c2);
  a.parar(); b.parar();
});

test('los elementos guardan sus atributos (vacío si no se dan)', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A');
  const f = await a.crearElemento({ tipo: 'informacion', codigo: 'IE-1', nombre: 'Órdenes', atributos: { criticidad: 'Alta' } });
  const c = await a.crearElemento({ tipo: 'capacidad', nombre: 'Sin' });
  assert.equal(f.atributos.criticidad, 'Alta'); assert.deepEqual(c.atributos, {});
  const b = await abrir(kv, 'B');
  assert.equal(b.modelo().elementos.get(f.id).atributos.criticidad, 'Alta');
  a.parar(); b.parar();
});

test('abrirModelo: sin proyecto avisa de elegirlo, y un error de lectura dice el motivo real', async () => {
  await assert.rejects(abrirModelo(new IoSimulado(new KvMemoria()), '', { quien: () => 'x', cliente: 'x' }), /No hay ningún proyecto abierto.*pantalla inicial/);
  const io = new IoSimulado(new KvMemoria());
  io.listar = async () => { throw new Error('SIN_ACCESO: /Users/ana/P no está entre las carpetas permitidas'); };
  await assert.rejects(abrirModelo(io, P, { quien: () => 'x', cliente: 'x', sondeoMs: 50 }), /No se pudo leer la colección elementos: SIN_ACCESO: \/Users\/ana\/P no está/);
});

test('especializa: cerrar un círculo se rechaza al crearla y al reponerla', async () => {
  const A = await abrir(new KvMemoria(), 'A');
  try {
    const x = await A.crearElemento({ tipo: 'recurso', codigo: 'R1', nombre: 'Radio' }), y = await A.crearElemento({ tipo: 'recurso', codigo: 'R2', nombre: 'Radio HF' });
    await assert.rejects(A.crearRelacion({ tipo: 'especializa', de: x.id, a: x.id }), /círculo/);
    const r = await A.crearRelacion({ tipo: 'especializa', de: y.id, a: x.id });
    await assert.rejects(A.crearRelacion({ tipo: 'especializa', de: x.id, a: y.id }), /círculo/);
    await A.borrarRelacion(r.id); await A.crearRelacion({ tipo: 'especializa', de: x.id, a: y.id });
    await assert.rejects(A.restaurar('relaciones', { ...r, id: 'REL-0099' }), /círculo/);
  } finally { A.parar(); }
});
