/* Concurrencia en la carpeta compartida: ediciones desfasadas (rev), «Aplicar mi versión»,
   reapertura de vistas aprobadas y altas sobre ficheros dañados. */
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { carpetaDatos } from '../../app/motor/modulos.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';

const P = 'Z:/proyecto';
const abiertos = [];
const abrir = async (kv, c, extra = {}) => { const x = await abrirModelo(new IoSimulado(kv), P, { quien: () => c, cliente: c, sondeoMs: 50, ...extra }); abiertos.push(x); return x; };
const espera = ms => new Promise(r => setTimeout(r, ms));
/* pollNow no espera si ya hay un sondeo en curso: se deja pasar uno completo (sondeo de 50 ms). */
const sondear = async x => { await espera(120); await x.pollNow(); };
afterEach(() => { abiertos.splice(0).forEach(x => x.parar()); });

test('C1: guardar un formulario abierto antes del sondeo no pisa el cambio de otro', async () => {
  const kv = new KvMemoria(), avisos = [];
  const a = await abrir(kv, 'A', { alConflicto: r => avisos.push(r) }), b = await abrir(kv, 'B');
  const c = await a.crearElemento({ tipo: 'capacidad', nombre: 'Original', descripcion: 'd0' });
  await sondear(b);
  const formA = { ...a.modelo().elementos.get(c.id) };                 // A abre el formulario
  await b.guardarElemento({ ...b.modelo().elementos.get(c.id), descripcion: 'Texto de B' });
  await sondear(a);                                                  // el sondeo llega con el formulario abierto
  await assert.rejects(a.guardarElemento({ ...formA, nombre: 'Renombrado por A' }), /Otro usuario/);
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].k, 'elementos/' + c.id);
  assert.equal(avisos[0].mia.nombre, 'Renombrado por A');
  assert.equal(avisos[0].suya.descripcion, 'Texto de B');
  await sondear(b);
  assert.equal(b.modelo().elementos.get(c.id).descripcion, 'Texto de B');
  assert.equal(b.modelo().elementos.get(c.id).nombre, 'Original');
  /* «Aplicar mi versión» guarda la mía sobre la actual. */
  await a.aplicarMiVersion(avisos[0]);
  await sondear(b);
  assert.equal(b.modelo().elementos.get(c.id).nombre, 'Renombrado por A');
});

test('M3: guardar un elemento que otro borró es un conflicto, no lo resucita', async () => {
  const kv = new KvMemoria(); let avisos = 0;
  const a = await abrir(kv, 'A', { alConflicto: () => avisos++ }), b = await abrir(kv, 'B');
  const c = await a.crearElemento({ tipo: 'capacidad', nombre: 'X' });
  await sondear(b); const form = { ...a.modelo().elementos.get(c.id) };
  await b.borrarElemento(c.id); await sondear(a);
  await assert.rejects(a.guardarElemento({ ...form, nombre: 'Y' }), /Otro usuario/);
  assert.equal(avisos, 1);
  await sondear(b); assert.equal(b.modelo().elementos.has(c.id), false);
});

test('vistas con rev: una copia desfasada tras el sondeo es un conflicto', async () => {
  const kv = new KvMemoria(); const avisos = [];
  const a = await abrir(kv, 'A', { alConflicto: r => avisos.push(r) }), b = await abrir(kv, 'B');
  const v = await a.crearVista({ codigoNaf: 'C1' });
  assert.equal(v.rev, 1);
  await sondear(b); const copiaA = { ...a.modelo().vistas.get(v.id) };
  await b.guardarVista({ ...b.modelo().vistas.get(v.id), supuestos: 'De B' });
  await sondear(a);
  await assert.rejects(a.guardarVista({ ...copiaA, proposito: 'De A' }), /Otro usuario/);
  assert.equal(avisos.length, 1); assert.equal(avisos[0].k, 'vistas/' + v.id);
  assert.equal(avisos[0].suya.supuestos, 'De B');
});

test('I1: «Aplicar mi versión» de una vista une los elementos y no quita los del otro', async () => {
  const kv = new KvMemoria(), avisos = [];
  const a = await abrir(kv, 'A', { alConflicto: r => avisos.push(r) }), b = await abrir(kv, 'B');
  const v = await a.crearVista({ codigoNaf: 'C1' });
  const e1 = await a.crearElemento({ tipo: 'capacidad', nombre: 'x' });
  await sondear(b);
  const e2 = await b.crearElemento({ tipo: 'capacidad', nombre: 'y' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e1.id], posiciones: { [e1.id]: { x: 1, y: 1 } } });
  /* B aún no ha sondeado: el motor detecta el conflicto. */
  await assert.rejects(b.guardarVista({ ...b.modelo().vistas.get(v.id), elementos: [e2.id], proposito: 'De B' }), /Otro usuario/);
  assert.equal(avisos.length, 0);
  const conf = [];
  const b2 = await abrir(kv, 'B2', { alConflicto: r => conf.push(r) });
  await sondear(b2);
  /* Simula el registro que dejó el motor para B (mia = la vista de B). */
  await b.aplicarMiVersion({ k: 'vistas/' + v.id, mia: { ...b.modelo().vistas.get(v.id), elementos: [e2.id], proposito: 'De B' } });
  await sondear(a);
  const fin = a.modelo().vistas.get(v.id);
  assert.deepEqual(fin.elementos.slice().sort(), [e1.id, e2.id].sort());
  assert.deepEqual(fin.posiciones[e1.id], { x: 1, y: 1 });
  assert.equal(fin.proposito, 'De B');
});

test('I2: cambiar el contenido de una vista aprobada la devuelve a revisión sin visto bueno', async () => {
  const a = await abrir(new KvMemoria(), 'A');
  const v = await a.crearVista({ codigoNaf: 'C1' });
  const e = await a.crearElemento({ tipo: 'capacidad', nombre: 'x' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), estado: 'En revisión' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), vistoBueno: { por: 'r', ts: 't' } });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), estado: 'Aprobado' });
  assert.equal(a.modelo().vistas.get(v.id).estado, 'Aprobado');
  assert.ok(a.modelo().vistas.get(v.id).vistoBueno);
  const g = await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e.id] });
  assert.equal(g.estado, 'En revisión'); assert.equal(g.vistoBueno, null);
  assert.equal(a.modelo().vistas.get(v.id).estado, 'En revisión');
  /* Quitar un elemento del modelo también cambia el contenido de la vista. */
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), estado: 'Aprobado' });
  await a.borrarElemento(e.id);
  assert.equal(a.modelo().vistas.get(v.id).estado, 'En revisión');
});

test('alta: no sobrescribe un fichero dañado o a medio sincronizar con el mismo id', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  const f = carpetaDatos(P, 'arquitectura') + '/vertice/elementos/CAP-0001.json';
  await io.escribir(f, '{"k":"elementos/CAP-00');
  const a = await abrir(kv, 'A');
  const c = await a.crearElemento({ tipo: 'capacidad', nombre: 'Nueva' });
  assert.equal(c.id, 'CAP-0002');
  assert.equal((await io.leer(f)).texto, '{"k":"elementos/CAP-00');
});

test('«Aplicar mi versión» de una vista me deja como último autor (no puedo aprobarla yo)', async () => {
  const kv = new KvMemoria();
  const a = await abrir(kv, 'A'), b = await abrir(kv, 'B');
  const v = await a.crearVista({ codigoNaf: 'C1' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), estado: 'En revisión', porUltimo: 'A' });
  await sondear(b);
  await b.aplicarMiVersion({ k: 'vistas/' + v.id, mia: { ...b.modelo().vistas.get(v.id), proposito: 'De B', porUltimo: 'B' } });
  await sondear(a);
  assert.equal(a.modelo().vistas.get(v.id).porUltimo, 'B');
});

test('olvidarConflicto borra su registro de la carpeta compartida', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv), avisos = [];
  const a = await abrir(kv, 'A'), b = await abrir(kv, 'B', { alConflicto: r => avisos.push(r) });
  const c = await a.crearElemento({ tipo: 'capacidad', nombre: 'x' });
  await sondear(b); const form = { ...b.modelo().elementos.get(c.id) };
  await a.guardarElemento({ ...a.modelo().elementos.get(c.id), nombre: 'A' }); await sondear(b);
  await assert.rejects(b.guardarElemento({ ...form, nombre: 'B' }), /Otro usuario/);
  const f = carpetaDatos(P, 'arquitectura') + '/vertice/conflictos/' + avisos[0].id + '.json';
  assert.ok(await io.leer(f));
  await b.olvidarConflicto(avisos[0]);
  assert.equal(await io.leer(f), null);
});

test('alta con la carpeta bloqueada por otro: error claro tras esperar', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  const a = await abrir(kv, 'A', { bloqueo: { ttl: 60000, intentos: 3, espera: 10 } });
  const dir = carpetaDatos(P, 'arquitectura') + '/vertice/altas';
  assert.ok((await io.bloquear(dir, 'alta.lock', 'X', 'X', 60000, 1, 10)).obtenido);
  await assert.rejects(a.crearElemento({ tipo: 'capacidad', nombre: 'n' }), /Otro usuario está dando de alta/);
});

test('borrarVista y borrarRelacion devuelven true al borrar', async () => {
  const a = await abrir(new KvMemoria(), 'A');
  const v = await a.crearVista({ codigoNaf: 'C1' });
  const x = await a.crearElemento({ tipo: 'capacidad', nombre: 'x' }), y = await a.crearElemento({ tipo: 'capacidad', nombre: 'y' });
  const r = await a.crearRelacion({ tipo: 'descompone', de: x.id, a: y.id });
  assert.equal(await a.borrarRelacion(r.id), true);
  assert.equal(await a.borrarVista(v.id), true);
});

test('el error de conflicto lo marca como tal y trae los ids de sus registros', async () => {
  const kv = new KvMemoria(), avisos = [];
  const a = await abrir(kv, 'A'), b = await abrir(kv, 'B', { alConflicto: r => avisos.push(r) });
  const v = await a.crearVista({ codigoNaf: 'C1' });
  await sondear(b); const form = { ...b.modelo().vistas.get(v.id) };
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), proposito: 'A' }); await sondear(b);
  const e = await b.guardarVista({ ...form, proposito: 'B' }).catch(x => x);
  assert.equal(e.conflicto, true);
  assert.deepEqual(e.conflictos, avisos.map(r => r.id));
  const e2 = await b.crearRelacion({ tipo: 'descompone', de: 'NO', a: 'NO' }).catch(x => x);
  assert.ok(!e2.conflicto, 'otros errores no son conflictos');
});

test('olvidarConflicto no borra nada con un nombre que no sea de fichero simple', async () => {
  const a = await abrir(new KvMemoria(), 'A');
  for (const id of ['../x', 'a/b', 'a\\b', 'a:flujo', '.oculto', '']) assert.equal(await a.olvidarConflicto({ id }), false, id);
});

test('si el bloqueo de altas no se puede renovar, el alta se detiene', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  io.renovar = async () => false;                       // caducó y otro equipo lo tomó
  const a = await abrirModelo(io, P, { quien: () => 'A', cliente: 'A', sondeoMs: 3600000 }); abiertos.push(a);
  const b = await abrir(kv, 'B');
  await b.crearElemento({ tipo: 'capacidad', nombre: 'de B' });   // A no lo ha leído: su primer id está ocupado
  await assert.rejects(a.crearElemento({ tipo: 'capacidad', nombre: 'de A' }), /Otro usuario está dando de alta/);
});

/* ---- Fase 2: disposición ---- */
test('moverCajas no toca estado, visto bueno ni último autor, y sube el rev', async () => {
  const kv = new KvMemoria(), a = await abrir(kv, 'A'), b = await abrir(kv, 'B');
  const e = await a.crearElemento({ tipo: 'capacidad', nombre: 'x' });
  const v = await a.crearVista({ codigoNaf: 'C1' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e.id], estado: 'Aprobado', vistoBueno: { por: 'r' }, porUltimo: 'A' });
  await sondear(b);
  const rev = b.modelo().vistas.get(v.id).rev;
  const r = await b.moverCajas(v.id, { [e.id]: { x: 40, y: 80, ts: '2026-01-01T00:00:00Z' } });
  assert.equal(r.estado, 'Aprobado'); assert.deepEqual(r.vistoBueno, { por: 'r' }); assert.equal(r.porUltimo, 'A');
  assert.equal(r.rev, rev + 1); assert.deepEqual(r.posiciones[e.id], { x: 40, y: 80, ts: '2026-01-01T00:00:00Z' });
});

test('moverCajas: dos personas mueven cajas distintas a la vez y se conservan las dos, sin avisos de conflicto', async () => {
  const kv = new KvMemoria(), avisos = [];
  const a = await abrir(kv, 'A', { alConflicto: r => avisos.push(r) }), b = await abrir(kv, 'B', { alConflicto: r => avisos.push(r) });
  const e1 = await a.crearElemento({ tipo: 'capacidad', nombre: '1' }), e2 = await a.crearElemento({ tipo: 'capacidad', nombre: '2' });
  const v = await a.crearVista({ codigoNaf: 'C1' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e1.id, e2.id] });
  await sondear(b);
  await a.moverCajas(v.id, { [e1.id]: { x: 1, y: 1, ts: '2026-01-01T00:00:01Z' } });
  await b.moverCajas(v.id, { [e2.id]: { x: 2, y: 2, ts: '2026-01-01T00:00:02Z' } });   // b no ha sondeado
  await sondear(a);
  const p = a.modelo().vistas.get(v.id).posiciones;
  assert.equal(p[e1.id].x, 1); assert.equal(p[e2.id].x, 2);
  assert.equal(avisos.length, 0);
});

test('moverCajas ignora elementos que no están en la vista y null quita una posición', async () => {
  const a = await abrir(new KvMemoria(), 'A');
  const e = await a.crearElemento({ tipo: 'capacidad', nombre: 'x' });
  const v = await a.crearVista({ codigoNaf: 'C1' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e.id] });
  let r = await a.moverCajas(v.id, { [e.id]: { x: 8, y: 8, ts: 't' }, 'CAP-9999': { x: 1, y: 1, ts: 't' } });
  assert.deepEqual(Object.keys(r.posiciones), [e.id]);
  r = await a.moverCajas(v.id, { [e.id]: null });
  assert.deepEqual(r.posiciones, {});
});

test('moverCajas acota las coordenadas a ±20000', async () => {
  const a = await abrir(new KvMemoria(), 'A');
  const e = await a.crearElemento({ tipo: 'capacidad', nombre: 'x' });
  const v = await a.crearVista({ codigoNaf: 'C1' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e.id] });
  const r = await a.moverCajas(v.id, { [e.id]: { x: 1e9, y: -1e9, ts: 't' } });
  assert.deepEqual([r.posiciones[e.id].x, r.posiciones[e.id].y], [20000, -20000]);
});

test('quitar un elemento de la vista quita también su posición', async () => {
  const a = await abrir(new KvMemoria(), 'A');
  const e1 = await a.crearElemento({ tipo: 'capacidad', nombre: '1' }), e2 = await a.crearElemento({ tipo: 'capacidad', nombre: '2' });
  const v = await a.crearVista({ codigoNaf: 'C1' });
  await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e1.id, e2.id] });
  await a.moverCajas(v.id, { [e1.id]: { x: 8, y: 8, ts: 't' }, [e2.id]: { x: 16, y: 16, ts: 't' } });
  const r = await a.guardarVista({ ...a.modelo().vistas.get(v.id), elementos: [e1.id] });
  assert.deepEqual(Object.keys(r.posiciones), [e1.id]);
});
