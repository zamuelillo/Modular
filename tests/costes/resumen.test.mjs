// Resumen agregado de Costes para un módulo de Dirección (cuadro de mando): sin tarifas ni líneas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { resumenCostes, actividadesConCoste, FORMATO_RESUMEN } from '../../app/modulos/costes/js/resumen.js';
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

test('resumen: con los indicadores calculados publica solo sus totales (para el Cuadro de mando)', () => {
  const e = construirEdt(RES), t = bac(e, PART, TAR);
  const ind = { corte: '2027-01-06', bac: 770, pv: 462, ev: 385, ac: 500, cpi: 0.77, spi: 0.833, eac: 1000, vac: -230, es: { spit: 0.8, finPrevisto: '2027-01-11' },
    comprometido: 0, atadoSobreEac: false, lineaBase: { id: 'LB1', nombre: 'Línea base 1' }, porNodo: new Map([['P1', { cpi: 0.77 }]]), curva: [{ fecha: '2027-01-04', pv: 154 }] };
  const r = resumenCostes(e, t, {}, { indicadores: ind });
  assert.deepEqual(r.indicadores, { corte: '2027-01-06', pv: 462, ev: 385, ac: 500, cpi: 0.77, spi: 0.833, eac: 1000, vac: -230, spit: 0.8, finPrevisto: '2027-01-11',
    comprometido: 0, atadoSobreEac: false, lineaBase: 'Línea base 1' });
  assert.equal(resumenCostes(e, t, { cifrado: true }, { indicadores: ind }).indicadores, null, 'reservado: sin indicadores');
});
test('resumen: cuántas actividades de la planificación tienen presupuesto (lo que cubren los indicadores)', () => {
  const R2 = { ...RES, actividades: [...RES.actividades, { id: 'A2', nodo: 'C1', edt: '1.1.1.2', nombre: 'Otra', inicio: '2027-01-04', fin: '2027-01-08' }, { id: 'A3', nodo: 'C1', edt: '1.1.1.3', nombre: 'Otra más', inicio: '2027-01-11', fin: '2027-01-15' }] };
  const e = construirEdt(R2), r = resumenCostes(e, bac(e, PART, TAR), { moneda: 'EUR' });
  assert.deepEqual(r.cobertura, { conPresupuesto: 1, actividades: 3 });
  assert.equal(resumenCostes(e, bac(e, PART, TAR), { cifrado: true }).cobertura, undefined, 'reservado: sin cifras');
});

test('actividadesConCoste: partidas con líneas y reales, sin repetir ni importes', () => {
  const doc = { partidas: { A: [{ id: 'l' }], B: [], C: [{ id: 'm' }] }, reales: [{ actividad: 'C' }, { actividad: 'D' }] };
  assert.deepEqual(actividadesConCoste(doc), ['A', 'C', 'D']);
  assert.deepEqual(actividadesConCoste({}), []);
});
test('resumen: lleva las actividades con costes (solo sus ids), también reservado', () => {
  const e = construirEdt(RES), t = bac(e, PART, TAR);
  assert.deepEqual(resumenCostes(e, t, { cifrado: true }, { conCoste: ['A1'] }).conCoste, ['A1']);
  const r = resumenCostes(e, t, {}, { conCoste: ['A1'] });
  assert.equal(r.estado, 'ok'); assert.deepEqual(r.conCoste, ['A1']);
  assert.deepEqual(resumenCostes(e, t, {}).conCoste, []);
});
test('actividadesConCoste: las actividades de un subcontrato con compromiso también cuentan', () => {
  const subs = [{ id: 'C2', po: 'PO-1', actividades: ['C2-T1', 'C2-T2'] }, { id: 'C3', po: 'PO-2', actividades: ['C3-T1'] }];
  const doc = { partidas: { A: [{ id: 'l' }] }, compromisos: { C2: { po: 'PO-1', importe: 1000 } } };
  assert.deepEqual(actividadesConCoste(doc, subs), ['A', 'C2-T1', 'C2-T2']);
  assert.deepEqual(actividadesConCoste(doc), ['A']);
});
