// Cola de escritura del motor colección (2.0.16): lo que antes era SYNC.q/SYNC.sent/drain de V&V.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearCola } from '../../app/motor/almacen/cola.js';
import { estable } from '../../app/motor/almacen/coleccion.js';

function escritor() {
  const llamadas = [];
  const e = { llamadas, fallar: 0, enCurso: 0, max: 0, espera: null,
    async escribir(ruta, op) {
      e.enCurso++; e.max = Math.max(e.max, e.enCurso);
      try {
        await new Promise(r => setTimeout(r, 1));
        if (e.espera && ruta === e.espera.ruta) { const p = e.espera.p; e.espera = null; await p; }
        if (e.fallar) { e.fallar--; throw new Error('carpeta caída'); }
        llamadas.push([ruta, op]);
      } finally { e.enCurso--; }
    } };
  return e;
}

test('escribe en orden y vacía; enviados guarda el j', async () => {
  const e = escritor(), c = crearCola({ escribir: e.escribir });
  c.poner('a', { x: 1 }); c.poner('b', { x: 2 });
  assert.equal(c.tamano, 2);
  await c.vaciar();
  assert.deepEqual(e.llamadas.map(x => x[0]), ['a', 'b']);
  assert.deepEqual(e.llamadas[0][1], { datos: { x: 1 }, j: estable({ x: 1 }) });
  assert.equal(c.tamano, 0);
  assert.equal(c.enviados.a, estable({ x: 1 }));
  assert.ok(c.ultimoOk);
});

test('un valor nuevo de la misma ruta durante la escritura no se pierde', async () => {
  const e = escritor(), c = crearCola({ escribir: e.escribir });
  let soltar; e.espera = { ruta: 'a', p: new Promise(r => { soltar = r; }) };
  c.poner('a', { x: 1 });
  const v = c.vaciar();
  await new Promise(r => setTimeout(r, 10));
  c.poner('a', { x: 9 }); soltar();
  await v; await c.vaciar();
  assert.deepEqual(e.llamadas.map(x => x[1].datos), [{ x: 1 }, { x: 9 }]);
  assert.equal(c.tamano, 0);
  assert.equal(c.enviados.a, estable({ x: 9 }));
});

test('un fallo conserva la operación y se reintenta en la siguiente pasada', async () => {
  const e = escritor(), c = crearCola({ escribir: e.escribir });
  e.fallar = 1; c.poner('a', { x: 1 }); c.poner('b', { x: 2 });
  await c.vaciar();
  assert.equal(c.tamano, 2);
  assert.equal(c.error, 'carpeta caída');
  assert.deepEqual(e.llamadas, []);
  await c.vaciar();
  assert.equal(c.tamano, 0);
  assert.equal(c.error, '');
  assert.deepEqual(e.llamadas.map(x => x[0]), ['a', 'b']);
});

test('dos vaciar a la vez comparten la pasada', async () => {
  const e = escritor(), c = crearCola({ escribir: e.escribir });
  for (let i = 0; i < 5; i++) c.poner('r' + i, { i });
  await Promise.all([c.vaciar(), c.vaciar()]);
  assert.equal(e.max, 1);
  assert.equal(e.llamadas.length, 5);
  assert.equal(c.ocupada, false);
});

test('borrar quita la ruta de enviados; alEscribir recibe op, ruta y ok', async () => {
  const e = escritor(), avisos = [];
  const c = crearCola({ escribir: e.escribir, alEscribir: x => avisos.push(x) });
  c.poner('a', { x: 1 }); await c.vaciar();
  assert.equal(c.pendiente('a'), undefined);
  c.borrar('a'); assert.deepEqual(c.pendiente('a'), { borrar: true });
  await c.vaciar();
  assert.equal('a' in c.enviados, false);
  assert.deepEqual(e.llamadas[1], ['a', { borrar: true }]);
  assert.deepEqual(avisos, [{ op: 'guardar', ruta: 'a', ok: true }, { op: 'borrar', ruta: 'a', ok: true }]);
  e.fallar = 1; c.poner('b', { x: 1 }); await c.vaciar();
  assert.deepEqual(avisos.at(-1), { op: 'guardar', ruta: 'b', ok: false, error: 'carpeta caída' });
});

test('enviados conserva la identidad; quitar y rutas', async () => {
  const e = escritor(), c = crearCola({ escribir: e.escribir });
  const env = c.enviados;
  c.poner('a', { x: 1 }); c.poner('b', { x: 2 }, 'copia');
  assert.deepEqual(c.rutas(), ['a', 'b']);
  assert.equal(c.pendiente('b').j, 'copia');
  c.quitar('a'); assert.deepEqual(c.rutas(), ['b']);
  await c.vaciar();
  assert.equal(c.enviados, env);
  assert.equal(env.b, 'copia');
});

test('alCambiar se llama al empezar y al terminar', async () => {
  const e = escritor(); let n = 0;
  const c = crearCola({ escribir: e.escribir, alCambiar: () => n++ });
  c.poner('a', { x: 1 }); await c.vaciar();
  assert.ok(n >= 2);
});

test('vaciar con la cola vacía no la deja ocupada', async () => {
  const e = escritor(), c = crearCola({ escribir: e.escribir });
  await c.vaciar();
  assert.equal(c.ocupada, false);
  c.poner('a', { x: 1 }); await c.vaciar();
  assert.deepEqual(e.llamadas.map(x => x[0]), ['a']);
});

test('vaciar con la cola vacía no avisa', async () => {
  const e = escritor(); let n = 0;
  const c = crearCola({ escribir: e.escribir, alCambiar: () => n++ });
  await c.vaciar(); await c.vaciar();
  assert.equal(n, 0);
});
