import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crear } from '../../app/modulos/arquitectura/js/motor.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { AJUSTES_DEFECTO, NOTACIONES, PERFILES, leerAjustes, guardarAjustes, rutaAjustes } from '../../app/modulos/arquitectura/js/ajustes.js';

const P = 'Z:/proyecto', DEFECTO = { exigirRequisitoEnServicios: false, perfil: 'Exploración', cambiosPerfil: [], notacion: null, cambiosNotacion: [] }, por = 'DEMO\\ana';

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
  for (const texto of ['{ no es json', 'null', '{"perfil":"Máximo"}', '{"notacion":"naf"}']) {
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
  const g = await guardarAjustes(io, P, { perfil: 'Estándar' }, { por });
  assert.deepEqual(g.cambiosPerfil, [{ de: 'Exploración', a: 'Estándar', por, ts: 1234 }]);
  assert.deepEqual((await guardarAjustes(io, P, { exigirRequisitoEnServicios: true }, { por })).cambiosPerfil, g.cambiosPerfil);
  /* Quien guarda con la pantalla atrasada no borra el rastro de otro: manda lo que hay en el fichero. */
  const h = await guardarAjustes(io, P, { perfil: 'Estricto' }, { por });
  assert.deepEqual(h.cambiosPerfil.map(c => [c.de, c.a]), [['Exploración', 'Estándar'], ['Estándar', 'Estricto']]);
  assert.deepEqual(await leerAjustes(io, P), h);
});

test('un perfil desconocido no se guarda', async () => {
  const io = new IoSimulado(new KvMemoria());
  await assert.rejects(guardarAjustes(io, P, { perfil: 'Máximo' }, { por }), /Perfil desconocido/);
  assert.equal(await io.leer(rutaAjustes(P)), null);
});

test('notación: un fichero antiguo queda sin elegir; se elige, se cambia y queda anotado', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv, { reloj: () => 1234 });
  assert.deepEqual(Object.keys(NOTACIONES), ['uml', 'archimate']);
  await io.escribir(rutaAjustes(P), '{"perfil":"Estándar"}');
  assert.deepEqual(await leerAjustes(io, P), { ...DEFECTO, perfil: 'Estándar' });
  await guardarAjustes(io, P, { notacion: 'uml' }, { por });
  const g = await guardarAjustes(io, P, { notacion: 'archimate' }, { por });
  assert.equal(g.perfil, 'Estándar', 'solo cambia lo que se le da');
  assert.deepEqual(g.cambiosNotacion, [{ de: null, a: 'uml', por, ts: 1234 }, { de: 'uml', a: 'archimate', por, ts: 1234 }]);
  assert.deepEqual(await leerAjustes(io, P), g);
  /* Otro equipo, que aún no ha releído, cambia el perfil: no borra la notación. */
  assert.deepEqual(await guardarAjustes(new IoSimulado(kv, { reloj: () => 1234 }), P, { perfil: 'Exploración' }, { por }).then(h => [h.notacion, h.cambiosNotacion.length]), ['archimate', 2]);
  await assert.rejects(guardarAjustes(io, P, { notacion: 'naf' }, { por }), /Notación desconocida/);
  await assert.rejects(guardarAjustes(io, P, { notacion: null }, { por }), /Elige la notación/);
});

test('proyecto nuevo: el gancho crear guarda la notación elegida; sin elegir no escribe nada', async () => {
  const io = new IoSimulado(new KvMemoria()), ident = { cuenta: por };
  await crear(io, P, ident, { nombre: 'X' });
  assert.equal(await io.leer(rutaAjustes(P)), null);
  await crear(io, P, ident, { opciones: { arquitectura: { notacion: 'uml' } } });
  assert.equal((await leerAjustes(io, P)).notacion, 'uml');
  const m = JSON.parse(readFileSync(new URL('../../app/modulos/arquitectura/modulo.json', import.meta.url), 'utf8'));
  assert.deepEqual(m.opcionesCrear[0].valores, Object.entries(NOTACIONES), 'el proyecto nuevo ofrece las mismas notaciones');
});
