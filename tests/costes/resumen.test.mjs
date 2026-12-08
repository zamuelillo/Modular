// Resumen agregado de Costes para un módulo de Dirección (cuadro de mando): sin tarifas ni líneas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { resumenCostes, FORMATO_RESUMEN } from '../../app/modulos/costes/js/resumen.js';
import { leerResumen, rutaResumen } from '../../app/modulos/costes/js/publico.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';
import { bac } from '../../app/modulos/costes/js/presupuesto.js';

const RES = { formato: 'vertice-pbs-resumen', nodos: [{ id: 'P1', padre: null, tipo: 'Producto', nombre: 'P', edt: '1' }, { id: 'S1', padre: 'P1', tipo: 'Sistema', nombre: 'S', edt: '1.1' }, { id: 'C1', padre: 'S1', tipo: 'Componente', nombre: 'C', edt: '1.1.1' }],
  actividades: [{ id: 'A1', nodo: 'C1', edt: '1.1.1.1', nombre: 'Act', inicio: '2027-01-04', fin: '2027-01-08' }] };
const TAR = [{ codigo: 'ING-SECRETA', nombre: 'Tarifa secreta', unidad: 'hora', importe: 77, desde: '', hasta: '' }];
const PART = { A1: [{ id: 'l1', tipo: 'horas', categoria: 'mano de obra', concepto: 'Concepto reservado', tarifa: 'ING-SECRETA', horas: 10 }] };
const hacer = ajustes => { const e = construirEdt(RES); return resumenCostes(e, bac(e, PART, TAR), { moneda: 'EUR', cierre: 'mensual', cifrado: false, resumenDireccion: false, ...ajustes }); };

test('resumen: agregados por nodo raíz y primer nivel, sin tarifas ni líneas', () => {
  const r = hacer({});
  assert.equal(r.formato, FORMATO_RESUMEN); assert.equal(r.formato, 'vertice-costes-resumen');
  assert.equal(r.estado, 'ok'); assert.equal(r.bac, 770); assert.equal(r.moneda, 'EUR'); assert.equal(r.cierre, 'mensual');
  assert.deepEqual(r.nodos.map(n => [n.id, n.bac]), [['P1', 770], ['S1', 770]]);
  assert.equal(r.indicadores, null);
  const t = JSON.stringify(r);
  for (const s of ['ING-SECRETA', 'Tarifa secreta', 'Concepto reservado', '"importe"', '"horas"', 'A1']) assert.ok(!t.includes(s), s);
});
test('resumen: con el fichero cifrado, reservado salvo que el Administrador lo permita', () => {
  const r = hacer({ cifrado: true });
  assert.equal(r.estado, 'reservado'); assert.equal(r.bac, undefined); assert.equal(r.nodos, undefined);
  const p = hacer({ cifrado: true, resumenDireccion: true });
  assert.equal(p.estado, 'ok'); assert.equal(p.bac, 770);
});
test('resumen: sin actividades publicadas por Planificación', () => {
  const { actividades, ...antiguo } = RES; const e = construirEdt(antiguo);
  assert.equal(resumenCostes(e, bac(e, {}, TAR), { cifrado: false }).estado, 'sin-actividades');
});
test('resumen: leerResumen', async () => {
  const io = new IoSimulado(new KvMemoria());
  assert.equal(await leerResumen(io, 'red/X'), null);
  await io.escribir(rutaResumen('red/X'), JSON.stringify(hacer({})));
  assert.equal((await leerResumen(io, 'red/X')).bac, 770);
});

test('resumen: apunta la versión del resumen de Planificación que usó (fuentes), también reservado', () => {
  const e = construirEdt(RES), t = bac(e, PART, TAR);
  assert.deepEqual(resumenCostes(e, t, {}, { fuentePlan: '2026-12-01T10:00:00.000Z' }).fuentes, { planificacion: '2026-12-01T10:00:00.000Z' });
  assert.deepEqual(resumenCostes(e, t, { cifrado: true }, { fuentePlan: 'X' }).fuentes, { planificacion: 'X' });
  assert.deepEqual(resumenCostes(e, t, {}).fuentes, { planificacion: null });
});
