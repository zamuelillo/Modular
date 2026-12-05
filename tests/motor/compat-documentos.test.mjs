// Compatibilidad entre versiones (2.0.15): ficha, registro de usuarios y proveedores escritos alternando la escritura de
// la 2.0.14 (conservada en fixtures/v2014) y la nueva, en la misma carpeta: no se pierde nada y el formato no cambia.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../../app/motor/proyecto.js';
import * as NPV from '../../app/motor/proveedores.js';
import * as V from './fixtures/v2014/proyecto.js';
import * as VPV from './fixtures/v2014/proveedores.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const P = 'red/X', ana = { cuenta: 'DOM\\ana', usuario: 'ana', nombre: 'Ana', equipo: 'PC-ana', fuente: 'prueba' };
const nuevoIo = () => new IoSimulado(new KvMemoria(), { ident: ana });
const json = async (io, f) => JSON.parse((await io.leer(f)).texto);
const ficheros = async (io, d) => (await io.listar(d)).map(f => f.n).filter(n => !n.startsWith('historial')).sort();
const claves = o => Object.keys(o).sort();

test('ficha: alternando 2.0.14 y 2.0.15 no se pierde nada y el formato es el mismo', async () => {
  const io = nuevoIo(), io2 = nuevoIo();
  await V.crearRegistro(io, P, ana, { proyecto: { codigo: 'X', nombre: 'X' }, nombre: 'Ana' }); await V.crearRegistro(io2, P, ana, { proyecto: { codigo: 'X', nombre: 'X' }, nombre: 'Ana' });
  await V.cambiarFicha(io, P, ana, { codigo: 'C1', nombre: 'uno' });
  await N.cambiarFicha(io, P, ana, { nombre: 'uno', descripcion: 'dos' });
  await V.cambiarFicha(io, P, ana, { nombre: 'tres' });
  await N.cambiarFicha(io, P, ana, { codigo: 'C4' });
  const f = await json(io, P + '/proyecto.json');
  assert.deepEqual([f.codigo, f.nombre, f.descripcion, f.revision], ['C4', 'tres', 'dos', 4]);
  for (let i = 0; i < 4; i++) await V.cambiarFicha(io2, P, ana, { codigo: 'C4', nombre: 'tres', descripcion: 'dos' });
  assert.deepEqual(claves(f), claves(await json(io2, P + '/proyecto.json')));
  assert.deepEqual(await ficheros(io, P), await ficheros(io2, P));
});

test('registro de usuarios: alternando 2.0.14 y 2.0.15 no se pierde nada, el sello vale y el formato es el mismo', async () => {
  const io = nuevoIo(), io2 = nuevoIo(), proy = { proyecto: { codigo: 'X', nombre: 'X' }, nombre: 'Ana' };
  await N.crearRegistro(io, P, ana, proy); await V.crearRegistro(io2, P, ana, proy);
  const cambio = n => R => { R.proyecto.nombre += n; return [{ tipo: 'proyecto', detalle: 'paso ' + n }]; };
  await V.modificarRegistro(io, P, ana, cambio('a')); await N.modificarRegistro(io, P, ana, cambio('b'));
  await V.modificarRegistro(io, P, ana, cambio('c')); await N.modificarRegistro(io, P, ana, cambio('d'));
  const sin = await N.modificarRegistro(io, P, ana, () => []);   // sin eventos: no escribe
  const R = await json(io, P + '/usuarios/usuarios.json');
  assert.equal(R.proyecto.nombre, 'Xabcd'); assert.equal(R.revision, 5); assert.equal(sin.revision, 5);
  assert.deepEqual(R.registro.slice(-4).map(e => e.detalle), ['paso a', 'paso b', 'paso c', 'paso d']);
  assert.ok(await N.leerRegistro(io, P), 'la versión nueva lo lee (sello válido)'); assert.ok(await V.leerRegistro(io, P), 'la 2.0.14 también');
  for (const n of 'abcd') await V.modificarRegistro(io2, P, ana, cambio(n));
  assert.deepEqual(claves(R), claves(await json(io2, P + '/usuarios/usuarios.json')));
  assert.deepEqual(claves(R.publicadoPor), claves((await json(io2, P + '/usuarios/usuarios.json')).publicadoPor));
  assert.deepEqual(await ficheros(io, P + '/usuarios'), await ficheros(io2, P + '/usuarios'));
});

test('proveedores: alternando 2.0.14 y 2.0.15 no se pierde nada, mismo formato y la base antigua no escribe', async () => {
  const io = nuevoIo(), io2 = nuevoIo(), proy = { proyecto: { codigo: 'X', nombre: 'X' }, nombre: 'Ana' };
  await N.crearRegistro(io, P, ana, proy); await N.crearRegistro(io2, P, ana, proy);
  let d = await VPV.guardarProveedores(io, P, ana, [{ nombre: 'A' }], { revisionBase: 0 });
  d = await NPV.guardarProveedores(io, P, ana, [...d.lista, { nombre: 'B' }], { revisionBase: d.revision });
  d = await VPV.guardarProveedores(io, P, ana, [...d.lista, { nombre: 'C' }], { revisionBase: d.revision });
  d = await NPV.guardarProveedores(io, P, ana, [...d.lista, { nombre: 'D' }], { revisionBase: d.revision });
  const f = await json(io, P + '/proveedores.json');
  assert.deepEqual(f.lista.map(p => p.nombre), ['A', 'B', 'C', 'D']); assert.equal(f.revision, 4);
  await assert.rejects(NPV.guardarProveedores(io, P, ana, [{ nombre: 'Z' }], { revisionBase: 2 }), /Otro usuario cambió la lista de proveedores; vuelve a abrirla/);
  assert.equal((await json(io, P + '/proveedores.json')).revision, 4);
  await VPV.guardarProveedores(io2, P, ana, [{ nombre: 'A' }]);
  assert.deepEqual(claves(f), claves(await json(io2, P + '/proveedores.json')));
  assert.deepEqual(await ficheros(io, P), await ficheros(io2, P));
});
