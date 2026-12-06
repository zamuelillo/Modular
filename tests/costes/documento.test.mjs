// Documento de costes (costes/costes.json): en claro o cifrado según sus ajustes; nunca se pierde por una frase mala.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { leer, guardar, estado, documentoVacio, rutaDocumento } from '../../app/modulos/costes/js/publico.js';

const P = 'red/X', ana = { cuenta: 'DEMO\\ana' }, F = 'frase de prueba';
const nuevo = () => new IoSimulado(new KvMemoria());
const texto = async io => (await io.leer(rutaDocumento(P)))?.texto;
const historial = async io => (await io.listar(P + '/costes/historial').catch(() => [])).filter(e => !e.d).length + (await io.listar(P + '/costes/historial/diario').catch(() => [])).length;
const conTarifa = d => { d.tarifas.push({ codigo: 'ING-SR', nombre: 'Ingeniero senior', perfil: 'Ingeniero', unidad: 'hora', importe: 50, desde: '', hasta: '' }); };

test('documento: vacío por defecto, con ajustes de euros y cierre mensual', async () => {
  assert.equal(await leer(nuevo(), P), null);
  const v = documentoVacio();
  assert.deepEqual(v.ajustes, { moneda: 'EUR', cierre: 'mensual', cifrado: false, resumenDireccion: false });
  assert.deepEqual(v.tarifas, []); assert.deepEqual(v.partidas, {}); assert.deepEqual(v.reales, []); assert.deepEqual(v.cierres, []); assert.deepEqual(v.lineasBase, []); assert.equal(v.lineaBase, null);
});
test('documento: guardar en claro y releer', async () => {
  const io = nuevo(); await guardar(io, P, ana, conTarifa);
  const d = await leer(io, P); assert.equal(d.tarifas[0].codigo, 'ING-SR'); assert.equal(d.revision, 1);
  assert.deepEqual(await estado(io, P), { hay: true, cifrado: false, revision: 1 });
});
test('documento: activar el cifrado deja un sobre, borra las copias en claro y pide la frase', async () => {
  const io = nuevo(); await guardar(io, P, ana, conTarifa); await guardar(io, P, ana, d => { d.tarifas[0].importe = 55; });
  assert.ok(await historial(io) > 0, 'hay copias anteriores en claro');
  await guardar(io, P, ana, d => { d.ajustes.cifrado = true; }, { fraseNueva: F });
  assert.ok(!(await texto(io)).includes('ING-SR'));
  assert.equal(await historial(io), 0, 'no quedan copias en claro');
  assert.deepEqual(await estado(io, P), { hay: true, cifrado: true, revision: 3 });
  await assert.rejects(leer(io, P), e => e.code === 'frase-necesaria');
  assert.equal((await leer(io, P, { frase: F })).tarifas[0].importe, 55);
});
test('documento: con frase incorrecta no se lee ni se toca el fichero', async () => {
  const io = nuevo(); await guardar(io, P, ana, d => { conTarifa(d); d.ajustes.cifrado = true; }, { fraseNueva: F });
  const antes = await texto(io);
  await assert.rejects(leer(io, P, { frase: 'otra' }), e => e.code === 'frase-incorrecta');
  await assert.rejects(guardar(io, P, ana, d => { d.tarifas = []; }, { frase: 'otra' }), e => e.code === 'frase-incorrecta');
  await assert.rejects(guardar(io, P, ana, d => { d.tarifas = []; }), e => e.code === 'falta-frase');
  assert.equal(await texto(io), antes);
});
test('documento: activar sin frase falla sin escribir', async () => {
  const io = nuevo(); await guardar(io, P, ana, conTarifa); const antes = await texto(io);
  await assert.rejects(guardar(io, P, ana, d => { d.ajustes.cifrado = true; }), e => e.code === 'falta-frase');
  assert.equal(await texto(io), antes);
});
test('documento: dos guardados seguidos con el fichero cifrado no pierden cambios', async () => {
  const io = nuevo(); await guardar(io, P, ana, d => { d.ajustes.cifrado = true; }, { fraseNueva: F });
  await Promise.all([guardar(io, P, ana, d => { d.partidas.A1 = [{ id: 'l1' }]; }, { frase: F }), guardar(io, P, { cuenta: 'DEMO\\eva' }, d => { d.partidas.A2 = [{ id: 'l2' }]; }, { frase: F })]);
  const d = await leer(io, P, { frase: F });
  assert.deepEqual(Object.keys(d.partidas).sort(), ['A1', 'A2']); assert.equal(d.revision, 3);
});
test('documento: cambiar la frase y desactivar el cifrado', async () => {
  const io = nuevo(); await guardar(io, P, ana, d => { conTarifa(d); d.ajustes.cifrado = true; }, { fraseNueva: F });
  await guardar(io, P, ana, () => { }, { frase: F, fraseNueva: 'nueva' });
  await assert.rejects(leer(io, P, { frase: F }), e => e.code === 'frase-incorrecta');
  assert.equal(await historial(io), 0, 'sin copias con la frase anterior');
  await guardar(io, P, ana, d => { d.ajustes.cifrado = false; }, { frase: 'nueva' });
  assert.ok((await texto(io)).includes('ING-SR')); assert.equal((await leer(io, P)).tarifas.length, 1);
});
