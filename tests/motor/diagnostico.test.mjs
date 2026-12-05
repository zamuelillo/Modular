// Diagnóstico de sincronización (2.0.10): resúmenes publicados, peticiones sin atender con antigüedad y copias en conflicto de OneDrive.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnosticoProyecto, copiasConflicto, texto } from '../../app/motor/diagnostico.js';
import * as MEN from '../../app/motor/mensajes.js';
import * as ENL from '../../app/motor/enlaces.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

test('diagnóstico: pendientes con antigüedad, atendidas por traza fuera y copias de OneDrive', async () => {
  const io = new IoSimulado(new KvMemoria()), P = 'red/X';
  const a = await MEN.enviarMensaje(io, P, { tipo: 'peticion', de: 'requisitos', requisito: 'r1', requisitoId: 'R-1', texto: 'A', por: 'Ana' });
  const b = await MEN.enviarMensaje(io, P, { tipo: 'peticion', de: 'requisitos', requisito: 'r2', requisitoId: 'R-2', texto: 'B', por: 'Ana' });
  await ENL.crearEnlace(io, P, { ensayo: 'I-1', requisito: 'r2', peticion: b.uid, por: 'Luis', perfil: 'vv' });
  await io.escribir(P + '/requisitos/requisitos.json', '{}'); await io.escribir(P + '/requisitos/requisitos-PORTATIL.json', '{}');
  await io.escribir(P + '/vv/vertice/proyectos/x/ensayos/U-01.json', '{}');
  const d = await diagnosticoProyecto(io, P, { hoy: new Date(Date.parse(a.ts) + 3 * 86400000).toISOString() });
  assert.deepEqual(d.pendientes.map(p => [p.requisito, p.dias, p.para]), [['R-1', 3, 'vv']]);
  assert.deepEqual(d.conflictos, [P + '/requisitos/requisitos-PORTATIL.json']);
  assert.match(texto(d), /hace 3 día/);
  assert.deepEqual(await copiasConflicto(io, P + '/vv'), []);
});

test('copias en conflicto: las partes de las copias de V&V (X-p0.json) y la carpeta copias/ no son conflictos de OneDrive', async () => {
  const io = new IoSimulado(new KvMemoria()), P = 'red/X', c = P + '/vv/vertice/proyectos/p1/copias';
  await io.escribir(c + '/2026-11-26T09-18-51-228Z-ygj.json', '{}');
  await io.escribir(c + '/2026-11-26T09-18-51-228Z-ygj-p0.json', '{}');
  await io.escribir(c + '/2026-11-26T09-18-51-228Z-ygj-p1.json', '{}');
  await io.escribir(P + '/vv/datos.json', '{}'); await io.escribir(P + '/vv/datos-p0.json', '{}');
  await io.escribir(P + '/requisitos/requisitos.json', '{}'); await io.escribir(P + '/requisitos/requisitos-MacBook-de-Ana.json', '{}');
  assert.deepEqual(await copiasConflicto(io, P), [P + '/requisitos/requisitos-MacBook-de-Ana.json']);
});

// Conflictos de datos con la misma forma (2.0.14)
import { normalizarConflicto, leerConflictos } from '../../app/motor/almacen/conflictos.js';

test('normalizarConflicto: V&V y Requisitos con la misma forma', () => {
  const vv = normalizarConflicto('vv', { id: 'c1', k: 'ensayos/U-01', accion: 'escribir', por: 'Ana', ts: '2026-12-01T10:00:00Z', mia: { a: 1 }, suya: { a: 2 }, suyaPor: 'Luis' });
  assert.deepEqual(vv, { id: 'c1', modulo: 'vv', que: 'ensayos/U-01', mia: { a: 1 }, suya: { a: 2 }, por: 'Ana', fecha: '2026-12-01T10:00:00Z' });
  const rq = normalizarConflicto('requisitos', { op: { id: 'o1', tipo: 'editar', campos: { uid: 'u7' }, por: 'Ana', ts: '2026-12-02T10:00:00Z' }, mia: { t: 'x' }, red: { t: 'y' } });
  assert.deepEqual(rq, { id: 'o1', modulo: 'requisitos', que: 'editar u7', mia: { t: 'x' }, suya: { t: 'y' }, por: 'Ana', fecha: '2026-12-02T10:00:00Z' });
});

test('leerConflictos: salta los ilegibles, ordena por fecha y filtra con desde', async () => {
  const io = new IoSimulado(new KvMemoria()), P = 'red/X', c = P + '/vv/vertice/conflictos/';
  const hoy = Date.parse('2026-12-05T12:00:00Z'), hace = d => new Date(hoy - d * 86400000).toISOString();
  await io.escribir(c + 'a.json', JSON.stringify({ k: 'ensayos/A', por: 'Ana', ts: hace(40), mia: 1, suya: 2 }));
  await io.escribir(c + 'b.json', JSON.stringify({ k: 'ensayos/B', por: 'Luis', ts: hace(2), mia: 1, suya: 2 }));
  await io.escribir(c + 'c.json', '{ roto');
  const todos = await leerConflictos(io, P);
  assert.deepEqual(todos.map(x => x.que), ['ensayos/B', 'ensayos/A']);
  assert.equal(todos[0].id, 'b'); assert.equal(todos[0].modulo, 'vv');
  assert.deepEqual((await leerConflictos(io, P, { desde: hace(30) })).map(x => x.que), ['ensayos/B']);
  assert.deepEqual(await leerConflictos(io, 'red/VACIO'), []);
  const d = await diagnosticoProyecto(io, P, { hoy: new Date(hoy).toISOString() });
  assert.deepEqual(d.conflictosDatos, [{ modulo: 'vv', n: 1, ultimo: hace(2) }]);
  assert.match(texto(d), /Conflictos de datos \(últimos 30 días\): 1/);
});
