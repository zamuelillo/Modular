// Resumen publicado común (2.0.14): se escribe solo si cambia el contenido; un fichero ilegible se sobrescribe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { publicarResumen } from '../../app/motor/almacen/resumen.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const R = 'red/X/mod/resumen.json', leer = async io => JSON.parse((await io.leer(R)).texto);

test('resumen: escribe la primera vez, con generado', async () => {
  const io = new IoSimulado(new KvMemoria());
  assert.equal(await publicarResumen(io, R, { formato: 'f', n: 1 }), true);
  const d = await leer(io); assert.equal(d.n, 1); assert.ok(d.generado);
});
test('resumen: igual no se reescribe y conserva generado', async () => {
  const io = new IoSimulado(new KvMemoria());
  await publicarResumen(io, R, { formato: 'f', n: 1 }); const g = (await leer(io)).generado;
  await new Promise(r => setTimeout(r, 5));
  assert.equal(await publicarResumen(io, R, { formato: 'f', n: 1 }), false);
  assert.equal((await leer(io)).generado, g);
});
test('resumen: si cambia se reescribe', async () => {
  const io = new IoSimulado(new KvMemoria());
  await publicarResumen(io, R, { formato: 'f', n: 1 });
  assert.equal(await publicarResumen(io, R, { formato: 'f', n: 2 }), true);
  assert.equal((await leer(io)).n, 2);
});
test('resumen: fichero corrupto o lectura que falla → se escribe', async () => {
  const io = new IoSimulado(new KvMemoria()); await io.escribir(R, '{a medio');
  assert.equal(await publicarResumen(io, R, { formato: 'f', n: 1 }), true);
  assert.equal((await leer(io)).n, 1);
  const leerOrig = io.leer.bind(io); io.leer = async () => { throw new Error('OneDrive'); };
  assert.equal(await publicarResumen(io, R, { formato: 'f', n: 3 }), true);
  io.leer = leerOrig; assert.equal((await leer(io)).n, 3);
});

// 2.0.21: actividades de Planificación en su resumen (las lee Costes)
import { actividades, tieneActividades } from '../../app/modulos/planificacion/js/publico.js';
test('resumen de Planificación: actividades y tieneActividades', () => {
  assert.deepEqual(actividades(null), []);
  assert.equal(tieneActividades(null), false);
  assert.equal(tieneActividades({ formato: 'vertice-pbs-resumen', nodos: [] }), false);
  assert.equal(tieneActividades({ formato: 'vertice-pbs-resumen', nodos: [], actividades: [] }), true);
  assert.deepEqual(actividades({ actividades: [{ id: 'A' }] }), [{ id: 'A' }]);
});
