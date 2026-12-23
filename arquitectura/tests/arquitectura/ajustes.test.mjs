import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { AJUSTES_DEFECTO, PERFILES, leerAjustes, guardarAjustes, rutaAjustes } from '../../app/modulos/arquitectura/js/ajustes.js';

const P = 'Z:/proyecto', DEFECTO = { exigirRequisitoEnServicios: false, perfil: 'Exploración', cambiosPerfil: [] }, por = 'DEMO\\ana';

test('sin fichero: valores por defecto, y no es ilegible', async () => {
  assert.deepEqual(await leerAjustes(new IoSimulado(new KvMemoria()), P), DEFECTO);
  assert.deepEqual(AJUSTES_DEFECTO, DEFECTO);
  assert.deepEqual(PERFILES, ['Exploración', 'Estándar', 'Estricto']);
});

test('guardar y leer desde otro cliente', async () => {
  const kv = new KvMemoria();
  const g = await guardarAjustes(new IoSimulado(kv, { reloj: () => 1234 }), P, { exigirRequisitoEnServicios: true }, { por });
  assert.deepEqual(g, { ...DEFECTO, exigirRequisitoEnServicios: true });
  assert.deepEqual(await leerAjustes(new IoSimulado(kv), P), g);
  const crudo = JSON.parse((await new IoSimulado(kv).leer(rutaAjustes(P))).texto);
  assert.equal(crudo.por, por);
  assert.equal(crudo.ts, 1234);
  assert.ok(rutaAjustes(P).endsWith('/arquitectura/ajustes.json'));
});

test('fichero dañado, carpeta caída o perfil desconocido: valores por defecto y se dice que es ilegible', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  for (const texto of ['{ no es json', 'null', '{"perfil":"Máximo"}']) {
    await io.escribir(rutaAjustes(P), texto);
    assert.deepEqual(await leerAjustes(io, P), { ...DEFECTO, ilegible: true }, texto);
  }
  io.caida = true;
  assert.deepEqual(await leerAjustes(io, P), { ...DEFECTO, ilegible: true });
});

test('claves desconocidas se descartan y los valores se fuerzan a booleano', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  const g = await guardarAjustes(io, P, { exigirRequisitoEnServicios: 1, otra: 'x' }, { por });
  assert.deepEqual(g, { ...DEFECTO, exigirRequisitoEnServicios: true });
  await io.escribir(rutaAjustes(P), JSON.stringify({ exigirRequisitoEnServicios: 'sí', raro: 1 }));
  assert.deepEqual(await leerAjustes(io, P), DEFECTO);
});

test('cambiar el perfil deja rastro; guardar otra cosa, no', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv, { reloj: () => 1234 });
  const g = await guardarAjustes(io, P, { ...DEFECTO, perfil: 'Estándar' }, { por });
  assert.deepEqual(g.cambiosPerfil, [{ de: 'Exploración', a: 'Estándar', por, ts: 1234 }]);
  assert.deepEqual((await guardarAjustes(io, P, { ...g, exigirRequisitoEnServicios: true }, { por })).cambiosPerfil, g.cambiosPerfil);
  /* Quien guarda con la pantalla atrasada no borra el rastro de otro: manda lo que hay en el fichero. */
  const h = await guardarAjustes(io, P, { ...DEFECTO, perfil: 'Estricto' }, { por });
  assert.deepEqual(h.cambiosPerfil.map(c => [c.de, c.a]), [['Exploración', 'Estándar'], ['Estándar', 'Estricto']]);
  assert.deepEqual(await leerAjustes(io, P), h);
});

test('un perfil desconocido no se guarda', async () => {
  const io = new IoSimulado(new KvMemoria());
  await assert.rejects(guardarAjustes(io, P, { ...DEFECTO, perfil: 'Máximo' }, { por }), /Perfil desconocido/);
  assert.equal(await io.leer(rutaAjustes(P)), null);
});
