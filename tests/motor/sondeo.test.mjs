// Sondeo común (2.0.10): una tarea que falla no para las demás, espera creciente tras errores, tiempo máximo por lectura
// y firma de carpeta (solo se relee si cambian los ficheros).
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearSondeo, firmaCarpeta } from '../../app/motor/sondeo.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

test('sondeo: una tarea que falla no para las demás y espera más cada vez', async () => {
  let t = 0, a = 0, b = 0;
  const S = crearSondeo({ intervalo: 1000, ahora: () => t, oculto: () => false, tareas: [
    { id: 'a', leer: async () => { a++; throw new Error('carpeta caída'); } },
    { id: 'b', leer: async () => { b++; } }] });
  await S.tick(); assert.equal(a, 1); assert.equal(b, 1);
  assert.match(S.estado('a').error, /carpeta caída/); assert.equal(S.estado('b').error, '');
  t = 1000; await S.tick(); assert.equal(b, 2); assert.equal(a, 1, 'tras un error espera 2 intervalos');
  t = 2000; await S.tick(); assert.equal(a, 2);
  t = 3000; await S.tick(); assert.equal(a, 2, 'tras dos errores espera 4 intervalos');
  t = 6000; await S.tick(); assert.equal(a, 3);
  assert.equal(S.estado('b').ultimaLectura, 6000);
});

test('sondeo: tiempo máximo por lectura y nada con la pestaña oculta', async () => {
  let oculto = true, n = 0;
  const S = crearSondeo({ intervalo: 1000, ahora: () => 0, oculto: () => oculto, tareas: [{ id: 'x', tiempo: 20, leer: () => { n++; return new Promise(() => {}); } }] });
  await S.tick(); assert.equal(n, 0);
  oculto = false; await S.tick(); assert.equal(n, 1); assert.match(S.estado('x').error, /no responde/);
});

test('firma de carpeta: cambia al añadir o quitar ficheros', async () => {
  const io = new IoSimulado(new KvMemoria());
  const f0 = await firmaCarpeta(io, 'P/enlaces');
  await io.escribir('P/enlaces/a.json', '{}'); const f1 = await firmaCarpeta(io, 'P/enlaces');
  assert.notEqual(f0, f1); assert.equal(f1, await firmaCarpeta(io, 'P/enlaces'));
});

test('sondeo: una tarea puede tener su propio intervalo', async () => {
  const { crearSondeo } = await import('../../app/motor/sondeo.js');
  let t = 0; const n = { a: 0, b: 0 };
  const so = crearSondeo({ intervalo: 5000, ahora: () => t, oculto: () => false, tareas: [{ id: 'a', leer: () => n.a++ }, { id: 'b', intervalo: 15000, leer: () => n.b++ }] });
  for (t = 0; t <= 30000; t += 5000) await so.tick();
  assert.deepEqual(n, { a: 7, b: 3 });
});
