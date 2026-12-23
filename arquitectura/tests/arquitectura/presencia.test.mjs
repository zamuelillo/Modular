import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { presentesEn, crearPresencia, VIGENCIA_MS } from '../../app/modulos/arquitectura/js/presencia.js';

const DIR = 'Z:/proyecto/arquitectura/presencia';

test('presentesEn: misma vista, vigentes, sin mí, sin repetir y ordenadas', () => {
  const ahora = 1_000_000;
  const regs = [
    { cuenta: 'DEMO\\luis', vista: 'V1', ts: ahora - 5000 },
    { cuenta: 'DEMO\\ana', vista: 'V1', ts: ahora - 1000 },
    { cuenta: 'DEMO\\ana', vista: 'V1', ts: ahora - 2000 },
    { cuenta: 'DEMO\\eva', vista: 'V2', ts: ahora },
    { cuenta: 'DEMO\\marta', vista: 'V1', ts: ahora - VIGENCIA_MS - 1 },
    { cuenta: 'DEMO\\yo', vista: 'V1', ts: ahora }
  ];
  assert.deepEqual(presentesEn(regs, { vista: 'V1', yo: 'DEMO\\yo', ahora }), ['DEMO\\ana', 'DEMO\\luis']);
  assert.deepEqual(presentesEn(regs, { vista: 'V3', yo: 'DEMO\\yo', ahora }), []);
});

function par(kv, reloj) {
  const io = new IoSimulado(kv, { reloj: () => reloj.t });
  return io;
}
const nueva = (io, cuenta, sesion, extra = {}) => crearPresencia({ io, dir: DIR, cuenta, sesion, cadaMs: 0, ...extra });

test('dos cuentas en la misma vista se ven; al salir una, deja de verse', async () => {
  const kv = new KvMemoria(), reloj = { t: 5_000_000 };
  const a = nueva(par(kv, reloj), 'DEMO\\ana', 's1'), l = nueva(par(kv, reloj), 'DEMO\\luis', 's2');
  await a.estar('V1'); await l.estar('V1');
  assert.deepEqual(await a.leer(), ['DEMO\\luis']);
  assert.deepEqual(await l.leer(), ['DEMO\\ana']);
  await l.estar(null);
  assert.deepEqual(await a.leer(), []);
  await l.estar('V2');
  assert.deepEqual(await a.leer(), []);
  await a.parar(); await l.parar();
  assert.equal((await kv.keys('')).length, 0);
});

test('alCambiar solo cuando cambia la lista', async () => {
  const kv = new KvMemoria(), reloj = { t: 5_000_000 }, vistos = [];
  const a = nueva(par(kv, reloj), 'DEMO\\ana', 's1', { alCambiar: c => vistos.push(c) });
  const l = nueva(par(kv, reloj), 'DEMO\\luis', 's2');
  await a.estar('V1');
  await l.estar('V1');
  await a.leer(); await a.leer();
  assert.deepEqual(vistos, [['DEMO\\luis']]);
  await a.parar(); await l.parar();
});

test('la misma cuenta en dos pestañas no se ve a sí misma', async () => {
  const kv = new KvMemoria(), reloj = { t: 5_000_000 };
  const a = nueva(par(kv, reloj), 'DEMO\\ana', 's1'), b = nueva(par(kv, reloj), 'DEMO\\ana', 's2');
  await a.estar('V1'); await b.estar('V1');
  assert.deepEqual(await a.leer(), []);
  assert.equal((await kv.keys('')).length, 2);
  await a.parar(); await b.parar();
});

test('un fichero dañado se ignora y uno de hace más de 10 min se borra', async () => {
  const kv = new KvMemoria(), reloj = { t: 5_000_000 }, io = par(kv, reloj);
  await io.escribir(DIR + '/roto.json', 'no es json');
  await io.escribir(DIR + '/viejo.json', JSON.stringify({ cuenta: 'DEMO\\eva', vista: 'V1', ts: reloj.t - 11 * 60_000 }));
  await io.escribir(DIR + '/raro.json', JSON.stringify([1, 2]));
  const a = nueva(io, 'DEMO\\ana', 's1');
  await a.estar('V1');
  assert.deepEqual(await a.leer(), []);
  const quedan = (await kv.keys('')).map(k => k.split('/').pop()).sort();
  assert.ok(!quedan.includes('viejo.json'));
  assert.ok(quedan.includes('roto.json'));
  await a.parar();
});

test('con la carpeta caída no lanza: lista vacía', async () => {
  const kv = new KvMemoria(), reloj = { t: 5_000_000 }, io = par(kv, reloj);
  const a = nueva(io, 'DEMO\\ana', 's1');
  io.caida = true;
  await a.estar('V1');
  assert.deepEqual(await a.leer(), []);
  await a.parar();
});

test('el temporizador renueva la marca', async () => {
  const kv = new KvMemoria(), reloj = { t: 5_000_000 };
  const a = nueva(par(kv, reloj), 'DEMO\\ana', 's1', { cadaMs: 20 });
  const l = nueva(par(kv, reloj), 'DEMO\\luis', 's2');
  await a.estar('V1'); await l.estar('V1');
  reloj.t += VIGENCIA_MS - 10;              // la marca de ana sigue vigente justo
  await new Promise(r => setTimeout(r, 60));  // el temporizador de ana la renueva
  reloj.t += 50;                               // sin renovar ya habría caducado
  assert.deepEqual(await l.leer(), ['DEMO\\ana']);
  await a.parar(); await l.parar();
});

test('cambiar de vista deprisa no deja la lista ni la marca de la vista anterior', async () => {
  const kv = new KvMemoria(), reloj = { t: 5_000_000 }, vistos = [];
  const l = nueva(par(kv, reloj), 'DEMO\\luis', 's2');
  await l.estar('V1');
  /* La primera hora del servidor que pide ana se retrasa hasta que ya está en V2. */
  const base = par(kv, reloj); let soltarH;
  const puertaH = new Promise(r => soltarH = r);
  let nH = 0;
  const io = Object.create(base);
  io.horaServidor = async () => { if (nH++ === 0) await puertaH; return base.horaServidor(); };
  const a = nueva(io, 'DEMO\\ana', 's1', { alCambiar: c => vistos.push(c) });
  const p1 = a.estar('V1');            // queda esperando la hora para escribir
  const p2 = a.estar('V2');
  await p2; soltarH(); await p1;
  assert.deepEqual(vistos.at(-1) ?? [], []);
  assert.deepEqual(await l.leer(), []);   // la marca de ana está en V2, no en V1
  await a.parar(); await l.parar();
});
