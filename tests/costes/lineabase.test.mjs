// Línea base de coste: se fija sobre una línea base de Planificación (mismas fechas) y se vigila la coherencia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fijarLineaBase, coherencia } from '../../app/modulos/costes/js/lineabase.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';
import { bac } from '../../app/modulos/costes/js/presupuesto.js';

const RES = { formato: 'vertice-pbs-resumen',
  nodos: [{ id: 'P1', padre: null, tipo: 'Producto', nombre: 'Producto', edt: '1' }],
  actividades: [{ id: 'A1', nodo: 'P1', nombre: 'Uno', edt: '1.1', inicio: '2027-01-11', fin: '2027-01-22', dias: 10, avance: 0 },
    { id: 'A2', nodo: 'P1', nombre: 'Dos', edt: '1.2', inicio: '2027-01-11', fin: '2027-01-29', dias: 15, avance: 0 },
    { id: 'A3', nodo: 'P1', nombre: 'Tres', edt: '1.3', inicio: '2027-01-11', fin: '2027-01-22', dias: 10, avance: 0 }],
  lineasBase: [{ id: 'lb-1', nombre: 'Aprobada CDR', fecha: '2026-12-01', por: 'Marta',
    actividades: { A1: { inicio: '2027-01-04', fin: '2027-01-15' }, A2: { inicio: '2027-01-04', fin: '2027-01-22', tramos: [['2027-01-04', '2027-01-08'], ['2027-01-18', '2027-01-22']] }, A3: { inicio: '2027-01-04', fin: '2027-01-15' } } }] };
const I = importe => [{ id: 'l', tipo: 'importe', categoria: 'material', concepto: '', importe }];
const tot = (part, res = RES) => { const e = construirEdt(res); return { e, t: bac(e, part, []) }; };

test('línea base: congela el BAC de cada actividad con presupuesto y las fechas de la línea base de Planificación', () => {
  const { e, t } = tot({ A1: I(1000), A2: I(2000) });
  const lb = fijarLineaBase(RES.lineasBase[0], e, t, { cuenta: 'DEMO\\ana' }, '2026-12-02T10:00:00Z');
  assert.deepEqual(lb, { id: 'lb-1', nombre: 'Aprobada CDR', fechaPlan: '2026-12-01', porPlan: 'Marta', fijada: '2026-12-02T10:00:00Z', por: 'DEMO\\ana', bac: 3000,
    actividades: { A1: { inicio: '2027-01-04', fin: '2027-01-15', bac: 1000 }, A2: { inicio: '2027-01-04', fin: '2027-01-22', tramos: [['2027-01-04', '2027-01-08'], ['2027-01-18', '2027-01-22']], bac: 2000 } } });
});
test('línea base: no se fija si una actividad con presupuesto no está en la de Planificación o tiene líneas sin importe', () => {
  const lbp = { ...RES.lineasBase[0], actividades: { A1: RES.lineasBase[0].actividades.A1 } };
  const { e, t } = tot({ A1: I(1000), A2: I(2000) });
  assert.throws(() => fijarLineaBase(lbp, e, t, { cuenta: 'x' }), err => err.code === 'sin-fechas' && err.ids.join() === 'A2');
  const m = tot({ A1: [{ id: 'h', tipo: 'horas', categoria: 'mano de obra', concepto: '', tarifa: 'NO', horas: 8 }] });
  assert.throws(() => fijarLineaBase(RES.lineasBase[0], m.e, m.t, { cuenta: 'x' }), err => err.code === 'incompleto' && err.ids.join() === 'A1');
  const v = tot({});
  assert.throws(() => fijarLineaBase(RES.lineasBase[0], v.e, v.t, { cuenta: 'x' }), err => err.code === 'sin-presupuesto');
});
test('coherencia: presupuesto cambiado, alcance nuevo, actividades quitadas y línea base borrada en Planificación', () => {
  const a = tot({ A1: I(1000), A2: I(2000) });
  const lb = fijarLineaBase(RES.lineasBase[0], a.e, a.t, { cuenta: 'x' }, 'ahora');
  assert.deepEqual(coherencia(lb, a.e, a.t, RES), { planBorrada: false, nuevas: [], eliminadas: [], cambiadas: [], difBac: 0, coherente: true });
  const res2 = { ...RES, actividades: RES.actividades.filter(x => x.id !== 'A1'), lineasBase: [] };
  const b = tot({ A2: I(2500), A3: I(300) }, res2);
  const c = coherencia(lb, b.e, b.t, res2);
  assert.equal(c.planBorrada, true);
  assert.deepEqual(c.nuevas, [{ id: 'A3', bac: 300 }]);
  assert.deepEqual(c.eliminadas, [{ id: 'A1', bac: 1000 }]);
  assert.deepEqual(c.cambiadas, [{ id: 'A2', bacLb: 2000, bac: 2500 }]);
  assert.equal(c.difBac, -200, 'presupuesto actual (2.800) − línea base (3.000)');
  assert.equal(c.coherente, false);
});
