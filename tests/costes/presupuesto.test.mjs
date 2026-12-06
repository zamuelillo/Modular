// Presupuesto por actividad (horas × tarifa o importe directo) y BAC por nodo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importeLinea, bac, CATEGORIAS } from '../../app/modulos/costes/js/presupuesto.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';

const TAR = [{ codigo: 'ING', unidad: 'hora', importe: 50, desde: '', hasta: '' }, { codigo: 'DIA', unidad: 'día', importe: 400, desde: '', hasta: '' },
  { codigo: 'PIE', unidad: 'unidad', importe: 3, desde: '', hasta: '' },
  { codigo: 'CAMBIA', unidad: 'hora', importe: 40, desde: '', hasta: '2027-01-31' }, { codigo: 'CAMBIA', unidad: 'hora', importe: 45, desde: '2027-02-01', hasta: '' },
  { codigo: 'FUTURA', unidad: 'hora', importe: 60, desde: '2028-01-01', hasta: '' }];
const H = (tarifa, horas, id = 'l') => ({ id, tipo: 'horas', categoria: 'mano de obra', concepto: '', tarifa, horas });
const I = (importe, id = 'i') => ({ id, tipo: 'importe', categoria: 'material', concepto: 'Material', importe });
const RES = { formato: 'vertice-pbs-resumen',
  nodos: [{ id: 'P1', padre: null, nombre: 'P', edt: '1' }, { id: 'S1', padre: 'P1', nombre: 'S', edt: '1.2' }, { id: 'S2', padre: 'P1', nombre: 'S2', edt: '1.3' }],
  actividades: [{ id: 'A1', nodo: 'P1', edt: '1.1', inicio: '2027-01-04', fin: '2027-01-20' }, { id: 'A2', nodo: 'S1', edt: '1.2.1', inicio: '2027-01-04', fin: '2027-01-29' }, { id: 'A3', nodo: 'S1', edt: '1.2.2', inicio: '2027-01-10', fin: '2027-03-01' }, { id: 'A4', nodo: 'S2', edt: '1.3.1', inicio: '2027-01-04', fin: '2027-01-08' }] };

test('presupuesto: categorías', () => assert.deepEqual(CATEGORIAS, ['mano de obra', 'material', 'subcontratación', 'viajes', 'otros']));
const A = { inicio: '2027-01-04', fin: '2027-01-20' };
test('presupuesto: importe de cada tipo de línea', () => {
  assert.deepEqual(importeLinea(H('ING', 10), TAR, A), { importe: 500, incidencia: null, nota: null });
  assert.equal(importeLinea(H('DIA', 16), TAR, A).importe, 800);
  assert.deepEqual(importeLinea(I(1200), TAR, A), { importe: 1200, incidencia: null, nota: null });
  const u = importeLinea(H('PIE', 4), TAR, A); assert.equal(u.importe, null); assert.match(u.incidencia, /unidad/);
});
test('presupuesto: tarifa sin vigencia o borrada → sin importe e incidencia', () => {
  const f = importeLinea(H('FUTURA', 10), TAR, A); assert.equal(f.importe, null); assert.match(f.incidencia, /vigente/);
  const b = importeLinea(H('BORRADA', 10), TAR, A); assert.equal(b.importe, null); assert.match(b.incidencia, /BORRADA/);
});
test('presupuesto: la tarifa cambia durante la actividad → cada día con la suya', () => {
  // 10 h en 36 días hábiles: 15 en enero a 40 € y 21 desde febrero a 45 €
  const r = importeLinea(H('CAMBIA', 10), TAR, { inicio: '2027-01-10', fin: '2027-03-01' });
  assert.equal(r.importe, 429.17); assert.equal(r.incidencia, null);
});
test('presupuesto: BAC con el calendario de Planificación', () => {
  const cal = { noLaborables: ['2027-01-06', '2027-02-15'] };
  const b = bac(construirEdt(RES), { A1: [I(1000)], A3: [H('CAMBIA', 10)] }, TAR, cal);
  assert.equal(b.porActividad.get('A1').bac, 1000, 'un importe uniforme no cambia con un festivo');
  assert.equal(b.porActividad.get('A3').bac, 428.57, 'las horas sí: un día menos a 45 €');
  assert.equal(b.porActividad.get('A1').diario.size, 12, '13 días hábiles menos el festivo');
});
test('presupuesto: BAC por actividad y por nodo; huérfanas aparte', () => {
  const b = bac(construirEdt(RES), { A1: [H('ING', 10)], A2: [H('ING', 20), I(250.1)], A3: [I(0.2)], AX: [I(999)] }, TAR);
  assert.equal(b.porActividad.get('A2').bac, 1250.1);
  assert.equal(b.porNodo.get('S1').bac, 1250.3, 'sin errores de coma flotante');
  assert.equal(b.porNodo.get('P1').bac, 1750.3);
  assert.equal(b.porNodo.get('S2').bac, 0);
  assert.equal(b.total, 1750.3); assert.equal(b.huerfano, 999); assert.equal(b.incompleto, false);
});
test('presupuesto: una línea sin importe marca incompletos la actividad y sus ancestros, no el resto', () => {
  const b = bac(construirEdt(RES), { A2: [H('ING', 10), H('FUTURA', 5)], A4: [I(100)] }, TAR);
  assert.equal(b.porActividad.get('A2').bac, 500);
  assert.equal(b.porActividad.get('A2').incompleto, true);
  assert.equal(b.porNodo.get('S1').incompleto, true); assert.equal(b.porNodo.get('P1').incompleto, true);
  assert.equal(b.porNodo.get('S2').incompleto, false);
  assert.equal(b.incompleto, true); assert.equal(b.total, 600);
  assert.equal(b.porActividad.get('A2').lineas[1].incidencia !== null, true);
});
test('presupuesto: un importe en una actividad sin fechas suma al BAC aunque no se reparta en el tiempo', () => {
  const res = { ...RES, actividades: [...RES.actividades, { id: 'A5', nodo: 'S2', edt: '1.3.2', inicio: '', fin: '' }] };
  const b = bac(construirEdt(res), { A5: [I(1000)], AX: [I(999)] }, TAR);
  assert.equal(b.porActividad.get('A5').bac, 1000); assert.equal(b.porActividad.get('A5').diario.size, 0, 'no entra en el VP');
  assert.equal(b.porNodo.get('S2').bac, 1000); assert.equal(b.total, 1000);
  assert.equal(b.porActividad.get('AX').bac, 999, 'la huérfana muestra su importe'); assert.equal(b.huerfano, 999);
});
