/* Excepciones: el Responsable exime una regla en un elemento, con motivo y hasta una fecha. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { idExcepcion, firma, eximir, retirar, estadoExcepcion } from '../../app/modulos/arquitectura/js/excepciones.js';

const HOY = '2027-01-10', cuenta = 'DEMO\\luis', av = (texto, regla = 'capacidad-sin-requisito', elemento = 'CAP-0001') => ({ regla, elemento, texto, nivel: 'aviso' });
const A = [av('uno'), av('dos')], dar = (previo = null, avisos = A, cambios = {}) => eximir(previo, avisos, { motivo: ' Maqueta ', fecha: '2027-01-31', cuenta, visto: firma(avisos), hoy: HOY, ...cambios });

test('eximir guarda quién, por qué, hasta cuándo y lo que decía el aviso', () => {
  const x = dar();
  assert.equal(x.id, 'EXC.capacidad-sin-requisito.CAP-0001'); assert.equal(x.id, idExcepcion('capacidad-sin-requisito', 'CAP-0001'));
  assert.deepEqual([x.regla, x.elemento, x.motivo, x.fecha, x.por, x.estado, x.textos], ['capacidad-sin-requisito', 'CAP-0001', 'Maqueta', '2027-01-31', cuenta, 'Vigente', ['dos', 'uno']]);
  assert.ok(x.ts); assert.equal(x.historial.length, 1);
});

test('eximir exige motivo, fecha de hoy en adelante, algo que eximir y lo que había en pantalla', () => {
  assert.throws(() => dar(null, A, { motivo: '  ' }), /motivo/i);
  for (const fecha of ['', 'mañana', '2027-01-09']) assert.throws(() => dar(null, A, { fecha }), /fecha/i, fecha);
  assert.equal(dar(null, A, { fecha: HOY }).fecha, HOY);
  assert.throws(() => dar(null, A, { visto: firma([av('uno')]) }), /ha cambiado/);
  assert.throws(() => dar(null, []), /Ya no hay nada que eximir/);
});

test('vale hasta su fecha incluida y mientras el aviso no diga otra cosa', () => {
  const x = dar();
  assert.equal(estadoExcepcion(x, A, '2027-01-31'), 'Vigente');
  assert.equal(estadoExcepcion(x, A, '2027-02-01'), 'Vencida');
  assert.equal(estadoExcepcion(x, [av('uno')], HOY), 'Vigente', 'queda menos que lo eximido');
  assert.equal(estadoExcepcion(x, [av('uno'), av('tres')], HOY), 'Cambiada');
});

test('retirar y volver a dar conserva el historial', () => {
  const r = retirar(dar(), 'DEMO\\eva');
  assert.equal(r.estado, 'Retirada'); assert.equal(estadoExcepcion(r, A, HOY), 'Retirada');
  assert.throws(() => retirar(r, cuenta), /Ya está retirada/);
  const v = dar(r); assert.equal(v.estado, 'Vigente'); assert.equal(v.historial.length, 3); assert.equal(v.id, r.id);
});

test('se guarda en su carpeta, otro equipo la ve y dos a la vez no se pisan', async t => {
  let ms = 0; const reloj = () => ++ms;   // dos escrituras en el mismo milisegundo no se distinguen al sondear
  const kv = new KvMemoria(), abrir = c => abrirModelo(new IoSimulado(kv, { reloj }), 'Z:/p', { quien: () => c, cliente: c.slice(-3), sondeoMs: 1e6 });
  const a = await abrir('DEMO\\luis'), b = await abrir('DEMO\\eva'); t.after(() => { a.parar(); b.parar(); });
  const x = await a.guardarExcepcion(dar());
  assert.equal(x.rev, 1); assert.equal(a.modelo().excepciones.get(x.id).motivo, 'Maqueta');
  await assert.rejects(b.guardarExcepcion(dar(null, A, { motivo: 'Otro' })), e => e.conflicto === true);
  await b.pollNow(); assert.equal(b.modelo().excepciones.get(x.id).motivo, 'Maqueta');
  await a.guardarExcepcion(retirar(x, cuenta));
  await b.pollNow(); assert.equal(b.modelo().excepciones.get(x.id).estado, 'Retirada');
});
