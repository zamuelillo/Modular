// Cuadro resumen de Costes: VP, VG, SV, SPI y earned schedule (SPI(t), SV(t), fin previsto) contra la planificación actual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diasHabiles, indicadores, cierreDe, CR_PENDIENTE } from '../../app/modulos/costes/js/indicadores.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';
import { bac } from '../../app/modulos/costes/js/presupuesto.js';

// A1: 4-15 ene 2027 (10 días hábiles), 1000 €, 50 %; A2: 11-22 ene (10 días), 2000 €, 0 %; A3 sin presupuesto
const RES = { formato: 'vertice-pbs-resumen', avance: 30,
  nodos: [{ id: 'P1', padre: null, tipo: 'Producto', nombre: 'Producto', edt: '1', avance: 30 }, { id: 'S1', padre: 'P1', tipo: 'Sistema', nombre: 'Sistema', edt: '1.1', avance: 10 }],
  actividades: [{ id: 'A1', nodo: 'P1', nombre: 'Uno', edt: '1.1', inicio: '2027-01-04', fin: '2027-01-15', dias: 10, avance: 50 },
    { id: 'A2', nodo: 'S1', nombre: 'Dos', edt: '1.1.1', inicio: '2027-01-11', fin: '2027-01-22', dias: 10, avance: 0 },
    { id: 'A3', nodo: 'S1', nombre: 'Tres', edt: '1.1.2', inicio: '2027-01-11', fin: '2027-01-22', dias: 10, avance: 100 }] };
const I = (importe, categoria = 'material') => ({ id: 'l' + importe, tipo: 'importe', categoria, concepto: '', importe });
const PART = { A1: [I(1000, 'mano de obra')], A2: [I(2000, 'material')] };
const ind = (corte, part = PART, res = RES) => { const e = construirEdt(res); return indicadores(e, bac(e, part, []), res, corte); };

test('indicadores: días hábiles (lunes a viernes, ambos incluidos)', () => {
  assert.equal(diasHabiles('2027-01-04', '2027-01-15'), 10);
  assert.equal(diasHabiles('2027-01-09', '2027-01-10'), 0);
  assert.equal(diasHabiles('2027-01-15', '2027-01-04'), 0);
});
test('indicadores: VP y VG a una fecha de corte', () => {
  const a = ind('2027-01-08');
  assert.equal(a.bac, 3000); assert.equal(a.pv, 500); assert.equal(a.ev, 500); assert.equal(a.sv, 0); assert.equal(a.spi, 1);
  const b = ind('2027-01-13');
  assert.equal(b.pv, 1400); assert.equal(b.ev, 500); assert.equal(b.sv, -900); assert.equal(b.spi, 0.357);
  assert.equal(b.avanceEconomico, 17, 'VG/BAC en %'); assert.equal(b.avanceTecnico, 30, 'el de Planificación');
  assert.equal(b.planificado, 47, 'VP/BAC en %');
});
test('indicadores: earned schedule en días hábiles', () => {
  const b = ind('2027-01-13');
  assert.deepEqual({ es: b.es.es, at: b.es.at, pd: b.es.pd, spit: b.es.spit, svt: b.es.svt }, { es: 5, at: 8, pd: 15, spit: 0.625, svt: -3 });
  assert.equal(b.es.inicio, '2027-01-04'); assert.equal(b.es.finPlan, '2027-01-22'); assert.equal(b.es.finPrevisto, '2027-02-04');
});
test('indicadores: lo que depende del coste real queda pendiente', () => {
  const b = ind('2027-01-13');
  for (const k of ['ac', 'cv', 'cpi', 'eac', 'vac', 'tcpi']) assert.equal(b[k], null, k);
  assert.equal(b.pendiente, CR_PENDIENTE);
  assert.equal(b.sinLineaBase, true);
});
test('indicadores: antes del inicio y después del fin', () => {
  const a = ind('2026-12-01');
  assert.equal(a.pv, 0); assert.equal(a.spi, null); assert.equal(a.es.spit, null); assert.equal(a.es.finPrevisto, null);
  const z = ind('2027-03-01', PART, { ...RES, actividades: RES.actividades.map(x => ({ ...x, avance: 100 })) });
  assert.equal(z.pv, 3000); assert.equal(z.ev, 3000); assert.equal(z.spi, 1); assert.equal(z.es.es, 15);
});
test('indicadores: por producto, por categoría, curva y alertas', () => {
  const b = ind('2027-01-13');
  const p = b.porNodo.get('P1'); assert.deepEqual([p.bac, p.pv, p.ev], [3000, 1400, 500]);
  const s = b.porNodo.get('S1'); assert.deepEqual([s.bac, s.pv, s.ev, s.spi], [2000, 600, 0, 0]);
  assert.deepEqual(b.productos.map(n => n.id), ['P1']);
  assert.deepEqual(b.porCategoria, [{ categoria: 'material', importe: 2000 }, { categoria: 'mano de obra', importe: 1000 }]);
  assert.equal(b.curva.length, 15); assert.deepEqual(b.curva[4], { fecha: '2027-01-08', pv: 500 }); assert.equal(b.curva.at(-1).pv, 3000);
  assert.deepEqual(b.actividades, { total: 3, conPresupuesto: 2, sinPresupuesto: 1, incompletas: 0 });
});
test('indicadores: sin presupuesto, todo a cero sin divisiones por cero', () => {
  const v = ind('2027-01-13', {});
  assert.equal(v.bac, 0); assert.equal(v.spi, null); assert.equal(v.avanceEconomico, null); assert.equal(v.es.pd, 0); assert.deepEqual(v.curva, []);
});
test('cierre mensual: foto de los indicadores con el mes de la fecha de corte', () => {
  const c = cierreDe(ind('2027-01-13'), { cuenta: 'DEMO\\ana' }, '2027-01-31T10:00:00Z');
  assert.equal(c.mes, '2027-01'); assert.equal(c.corte, '2027-01-13'); assert.equal(c.por, 'DEMO\\ana');
  assert.deepEqual({ bac: c.bac, pv: c.pv, ev: c.ev, spi: c.spi, spit: c.spit }, { bac: 3000, pv: 1400, ev: 500, spi: 0.357, spit: 0.625 });
  assert.deepEqual(c.productos, [{ id: 'P1', nombre: 'Producto', bac: 3000, pv: 1400, ev: 500 }]);
});
