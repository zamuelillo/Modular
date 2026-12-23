import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adrAceptados, recursos } from '../../app/modulos/arquitectura/js/publico.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

test('para Configuración: recursos no retirados y ADR aceptados sin sustituir', async () => {
  const io = new IoSimulado(new KvMemoria()), A = await abrirModelo(io, 'P', { quien: () => 'ana', cliente: 'X', sondeoMs: 3600000 });
  const r = await A.crearElemento({ tipo: 'recurso', codigo: 'R-1', nombre: 'Terminal' }); await A.crearElemento({ tipo: 'software', codigo: 'S-1', nombre: 'Piloto' });
  await A.crearElemento({ tipo: 'recurso', codigo: 'R-2', nombre: 'Viejo', estado: 'Retirado' }); await A.crearElemento({ tipo: 'nodo', codigo: 'N-1', nombre: 'Nodo' });
  const adr = (id, estado, extra = {}) => A.guardarDecision({ id, clase: 'adr', titulo: 't' + id, estado, asrs: [], elementos: [], base: {}, revisados: [], historial: [], ...extra });
  await adr('ADR-0001', 'Aceptado'); await adr('ADR-0002', 'Aceptado', { sustituye: 'ADR-0001' }); await adr('ADR-0003', 'Propuesto'); A.parar();
  assert.deepEqual(await recursos(io, 'P'), [{ ref: 'arq:' + r.id, codigo: 'R-1', nombre: 'Terminal', software: false, version: 'r1' }, { ...(await recursos(io, 'P'))[1], codigo: 'S-1', nombre: 'Piloto', software: true }]);
  assert.deepEqual(await adrAceptados(io, 'P'), [{ id: 'ADR-0002', titulo: 'tADR-0002' }]);
});
