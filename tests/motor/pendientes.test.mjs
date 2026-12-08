// Datos de otro módulo que un módulo aún no ha recogido: su resumen apunta la versión de la fuente que usó (fuentes) y
// la fuente ha publicado después otra.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { datosSinRecoger } from '../../app/motor/pendientes.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'p', T1 = '2026-12-01T10:00:00.000Z', T2 = '2026-12-02T10:00:00.000Z';
async function proyecto(res) { const io = new IoSimulado(new KvMemoria()); for (const [r, d] of Object.entries(res)) await io.escribir(P + '/' + r, JSON.stringify(d)); return io; }

test('fuente publicada después de la versión que usó el módulo: aviso con los dos módulos', async () => {
  const io = await proyecto({ 'vv/resumen.json': { generado: T2 }, 'requisitos/resumen.json': { generado: T1, fuentes: { vv: T1 } } });
  const r = await datosSinRecoger(io, P);
  assert.deepEqual(r.map(x => [x.modulo, x.fuente]), [['requisitos', 'vv']]);
  assert.match(r[0].texto, /Requisitos.*V&V/);
});

test('al día, sin fuente publicada o sin «fuentes»: nada que avisar', async () => {
  assert.deepEqual(await datosSinRecoger(await proyecto({ 'vv/resumen.json': { generado: T1 }, 'requisitos/resumen.json': { fuentes: { vv: T1 } } }), P), []);
  assert.deepEqual(await datosSinRecoger(await proyecto({ 'requisitos/resumen.json': { fuentes: { vv: T1 } } }), P), []);
  assert.deepEqual(await datosSinRecoger(await proyecto({ 'vv/resumen.json': { generado: T2 }, 'requisitos/resumen.json': { generado: T1 } }), P), []);
  assert.deepEqual(await datosSinRecoger(await proyecto({}), P), []);
});

test('el módulo se calculó sin la fuente y ahora existe; resumen ilegible no rompe', async () => {
  const io = await proyecto({ 'pbs/resumen.json': { generado: T1 }, 'costes/resumen.json': { fuentes: { planificacion: null } } });
  await io.escribir(P + '/calificacion/resumen.json', '{ roto');
  assert.deepEqual((await datosSinRecoger(io, P)).map(x => [x.modulo, x.fuente]), [['costes', 'planificacion']]);
});

test('los módulos ocultos (Costes sin acceso) no aparecen ni como módulo ni como fuente', async () => {
  const io = await proyecto({ 'pbs/resumen.json': { generado: T2 }, 'costes/resumen.json': { fuentes: { planificacion: T1 } } });
  assert.equal((await datosSinRecoger(io, P)).length, 1);
  assert.deepEqual(await datosSinRecoger(io, P, { ocultos: ['costes'] }), []);
});
