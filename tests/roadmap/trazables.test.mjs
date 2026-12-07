// Roadmap: objetos enlazables nuevos (infraestructuras, ventanas, hitos y ensayos) y documento vacío con «iteracion».
import test from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as PUB from '../../app/modulos/roadmap/js/publico.js';
import * as MOT from '../../app/modulos/roadmap/js/motor.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1', [ana] = PR.DEMO_USUARIOS;

test('documento vacío con iteracion', () => {
  assert.deepEqual(PUB.documentoVacio().iteracion, { decisiones: [], revisado: {}, movimientos: [] });
});

test('objetosTrazables añade infraestructuras, ventanas (migradas), hitos y ensayos', async () => {
  const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true });
  await PUB.guardar(io, P, ana, d => { d.escenario = {
    familias: [{ id: 'F-A', alias: 'A', nombre: 'Fam A', iocBase: '2030-01-01' }], nodos: [], decisiones: [], capacidades: [{ id: 'CAP-1', nombre: 'Alcance', familia: 'F-A' }],
    infraestructuras: [{ id: 'INF-1', nombre: 'Banco', ubicacion: 'Getafe', fechaDisponible: '2027-01-01', duracionMeses: 2 }],
    incrementos: [{ id: 'Q-1', familia: 'F-A', nombre: 'Calificado', tipo: 'calificacion-componente', fecha: '2028-01-01' }],
    ensayos: [{ id: 'E-1', nombre: 'Ensayo', infra: 'INF-1', duracionSemanas: 4, tipo: 'calificacion' }] }; });
  const o = await MOT.objetosTrazables(io, P), tipo = t => o.filter(x => x.tipo === t);
  assert.equal(tipo('infraestructura')[0].ref, 'road:INF-1');
  assert.equal(tipo('ventana')[0].ref, 'road:INF-1/V1'); assert.match(tipo('ventana')[0].sub, /2027-01-01 → 2027-03-01/);
  assert.equal(tipo('hito')[0].ref, 'road:Q-1'); assert.equal(tipo('ensayo')[0].ref, 'road:E-1');
  // Conexiones: de qué cuelga cada uno (la ventana de un ensayo se calcula, no se guarda: cuelga de su infraestructura)
  assert.deepEqual(tipo('capacidad')[0].cuelgaDe, ['road:F-A']); assert.deepEqual(tipo('hito')[0].cuelgaDe, ['road:F-A']);
  assert.deepEqual(tipo('ventana')[0].cuelgaDe, ['road:INF-1']); assert.deepEqual(tipo('ensayo')[0].cuelgaDe, ['road:INF-1']);
  assert.deepEqual(tipo('familia')[0].cuelgaDe ?? [], []);
});

test('vistaDeRef: cada objeto del Roadmap abre la vista donde se ve', () => {
  const e = { familias: [{ id: 'F-A' }], nodos: [{ id: 'N-1' }], capacidades: [{ id: 'CAP-1' }], decisiones: [{ id: 'D-1' }], infraestructuras: [{ id: 'INF-1' }],
    ventanas: [{ id: 'V1', infra: 'INF-1' }], incrementos: [{ id: 'Q-1' }], ensayos: [{ id: 'E-1' }] };
  assert.deepEqual(['F-A', 'N-1', 'CAP-1', 'D-1', 'INF-1', 'INF-1/V1', 'Q-1', 'E-1', 'NADA'].map(x => PUB.vistaDeRef(e, x)),
    ['cartera', 'sinergias', 'capacidades', 'decisiones', 'iteraciones', 'iteraciones', 'iteraciones', 'iteraciones', null]);
  assert.equal(PUB.vistaDeRef(null, 'F-A'), null);
});
