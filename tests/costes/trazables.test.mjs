// Conexiones: Costes publica sus paquetes (actividades de Planificación) como objetos trazables, sin importes y sin abrir
// el fichero de Costes (puede ir cifrado). Cuelgan del nodo de la PBS de su actividad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as COS from '../../app/modulos/costes/js/motor.js';
import * as PLAN from '../../app/modulos/planificacion/js/publico.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const P = 'red/UAV-X1';
async function conResumen() {
  const io = new IoSimulado(new KvMemoria());
  await io.escribir(PLAN.rutaResumen(P), JSON.stringify({ formato: PLAN.FORMATO_RESUMEN, v: 1, nodos: [{ id: 'TAC', nombre: 'Dron' }],
    actividades: [{ id: 'A1', nodo: 'TAC', nombre: 'Diseño', edt: '1.1' }, { id: 'A2', nodo: null, nombre: 'Gestión', edt: '2' }] }));
  return io;
}
test('Costes: paquetes desde el resumen de Planificación, sin abrir Costes', async () => {
  const io = await conResumen(), o = await COS.objetosTrazables(io, P);
  assert.deepEqual(o.map(x => [x.ref, x.tipo, x.cuelgaDe]), [['cos:A1', 'paquete', ['plan:TAC']], ['cos:A2', 'paquete', []]]);
  assert.deepEqual(o[0], { ref: 'cos:A1', tipo: 'paquete', titulo: 'Diseño', etiqueta: 'A1', sub: 'Paquete de trabajo · EDT 1.1', cuelgaDe: ['plan:TAC'] });
  assert.equal(await io.leer(P + '/costes/costes.json'), null, 'no se crea ni se lee nada de Costes');
});
test('Costes: sin resumen de Planificación no hay paquetes', async () => {
  assert.deepEqual(await COS.objetosTrazables(new IoSimulado(new KvMemoria()), P), []);
});
