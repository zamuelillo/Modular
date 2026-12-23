import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { AJUSTES_DEFECTO, leerAjustes, guardarAjustes, rutaAjustes } from '../../app/modulos/arquitectura/js/ajustes.js';

const P = 'Z:/proyecto';

test('sin fichero: valores por defecto', async () => {
  assert.deepEqual(await leerAjustes(new IoSimulado(new KvMemoria()), P), { exigirRequisitoEnServicios: false });
  assert.deepEqual(AJUSTES_DEFECTO, { exigirRequisitoEnServicios: false });
});

test('guardar y leer desde otro cliente', async () => {
  const kv = new KvMemoria();
  const g = await guardarAjustes(new IoSimulado(kv, { reloj: () => 1234 }), P, { exigirRequisitoEnServicios: true }, { por: 'DEMO\\ana' });
  assert.deepEqual(g, { exigirRequisitoEnServicios: true });
  assert.deepEqual(await leerAjustes(new IoSimulado(kv), P), { exigirRequisitoEnServicios: true });
  const crudo = JSON.parse((await new IoSimulado(kv).leer(rutaAjustes(P))).texto);
  assert.equal(crudo.por, 'DEMO\\ana');
  assert.equal(crudo.ts, 1234);
  assert.ok(rutaAjustes(P).endsWith('/arquitectura/ajustes.json'));
});

test('fichero dañado o carpeta caída: valores por defecto', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  await io.escribir(rutaAjustes(P), '{ no es json');
  assert.deepEqual(await leerAjustes(io, P), { exigirRequisitoEnServicios: false });
  io.caida = true;
  assert.deepEqual(await leerAjustes(io, P), { exigirRequisitoEnServicios: false });
});

test('claves desconocidas se descartan y los valores se fuerzan a booleano', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  const g = await guardarAjustes(io, P, { exigirRequisitoEnServicios: 1, otra: 'x' }, { por: 'DEMO\\ana' });
  assert.deepEqual(g, { exigirRequisitoEnServicios: true });
  await io.escribir(rutaAjustes(P), JSON.stringify({ exigirRequisitoEnServicios: 'sí', raro: 1 }));
  assert.deepEqual(await leerAjustes(io, P), { exigirRequisitoEnServicios: false });
});
