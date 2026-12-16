// Cambiar el código de un nodo: las trazas que lo nombran pasan al código nuevo (retirar y volver a crear).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as ENL from '../../app/motor/enlaces.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const P = 'red/UAV-X1', autor = { por: 'Prueba', cuenta: 'prueba', perfil: 'planificacion' };
const io0 = async () => { const io = new IoSimulado(new KvMemoria()); await io.escribir(PR.rutas(P).enlaces + '/.keep', ''); return io; };
const activas = async io => ENL.activos(await ENL.leerEnlaces(io, P)).map(e => [e.de, e.a]).sort();

test('renombrarRef: las trazas activas que nombran el código viejo pasan al nuevo y las otras no se tocan', async () => {
  const io = await io0();
  await ENL.crearTraza(io, P, { de: 'cal:q1/el/1', a: 'plan:C1', ...autor, versiones: { 'plan:C1': 3 } });
  await ENL.crearTraza(io, P, { de: 'plan:C1', a: 'req:R1', ...autor });
  await ENL.crearTraza(io, P, { de: 'plan:C10', a: 'req:R2', ...autor });
  assert.equal(await ENL.renombrarRef(io, P, 'plan:C1', 'plan:CMP-01', autor), 2);
  assert.deepEqual(await activas(io), [['cal:q1/el/1', 'plan:CMP-01'], ['plan:C10', 'req:R2'], ['plan:CMP-01', 'req:R1']]);
  const nueva = ENL.activos(await ENL.leerEnlaces(io, P)).find(e => e.de === 'cal:q1/el/1');
  assert.equal(nueva.motivo, 'Código de nodo cambiado plan:C1 → plan:CMP-01');
  assert.deepEqual(nueva.versiones, { 'plan:CMP-01': 3 }, 'las versiones siguen a la referencia');
  assert.equal((await ENL.leerEnlaces(io, P)).filter(e => !e.activo).length, 2, 'las viejas quedan retiradas');
  assert.equal(await ENL.renombrarRef(io, P, 'plan:C1', 'plan:CMP-01', autor), 0, 'una segunda vez no hace nada');
});

test('renombrarRef encadenado: C1 → B → C acaba en C', async () => {
  const io = await io0();
  await ENL.crearTraza(io, P, { de: 'plan:C1', a: 'req:R1', ...autor });
  await ENL.renombrarRef(io, P, 'plan:C1', 'plan:B', autor); await ENL.renombrarRef(io, P, 'plan:B', 'plan:C', autor);
  assert.deepEqual(await activas(io), [['plan:C', 'req:R1']]);
});

test('contarRef: cuántas trazas activas nombran una referencia, por módulo del otro extremo', async () => {
  const io = await io0();
  await ENL.crearTraza(io, P, { de: 'cal:q1/el/1', a: 'plan:C1', ...autor });
  await ENL.crearTraza(io, P, { de: 'plan:C1', a: 'req:R1', ...autor });
  await ENL.crearTraza(io, P, { de: 'plan:C1', a: 'req:R2', ...autor });
  assert.deepEqual(ENL.contarRef(await ENL.leerEnlaces(io, P), 'plan:C1'), { total: 3, porModulo: { cal: 1, req: 2 } });
  assert.deepEqual(ENL.contarRef([], 'plan:C1'), { total: 0, porModulo: {} });
});

test('renombrarRef cortado a medias (la nueva creada, la vieja sin retirar): al repetir no se duplica', async () => {
  const io = await io0();
  await ENL.crearTraza(io, P, { de: 'plan:C1', a: 'req:R1', ...autor });
  await ENL.crearTraza(io, P, { de: 'plan:CMP-01', a: 'req:R1', ...autor });
  assert.equal(await ENL.renombrarRef(io, P, 'plan:C1', 'plan:CMP-01', autor), 1);
  assert.deepEqual(await activas(io), [['plan:CMP-01', 'req:R1']]);
});

test('renombrarRef conserva quién creó la traza y no duplica dos iguales', async () => {
  const io = await io0(), orig = { por: 'Ana', cuenta: 'ana', perfil: 'requisitos' };
  await ENL.crearTraza(io, P, { de: 'plan:C1', a: 'req:R1', ...orig });
  await ENL.crearTraza(io, P, { de: 'plan:C1', a: 'req:R1', ...orig });
  await ENL.renombrarRef(io, P, 'plan:C1', 'plan:X', autor);
  const act = ENL.activos(await ENL.leerEnlaces(io, P));
  assert.equal(act.length, 1);
  assert.deepEqual([act[0].por, act[0].cuenta, act[0].perfil], ['Ana', 'ana', 'requisitos']);
});
