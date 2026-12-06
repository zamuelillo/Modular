// EDT de Costes: nodos de la PBS (cuentas de control) y actividades de Planificación (paquetes de trabajo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { construirEdt, huerfanas, compararEdt } from '../../app/modulos/costes/js/edt.js';

const R = (extra = {}) => ({ formato: 'vertice-pbs-resumen',
  nodos: [{ id: 'P1', padre: null, tipo: 'Producto', nombre: 'Producto', edt: '1' }, { id: 'S1', padre: 'P1', tipo: 'Sistema', nombre: 'Sistema', edt: '1.2' }, { id: 'S2', padre: 'P1', tipo: 'Sistema', nombre: 'Otro', edt: '1.10' }],
  actividades: [{ id: 'A3', nodo: 'S1', nombre: 'Montaje', edt: '1.2.2', inicio: '2027-02-01', fin: '2027-02-10', dias: 8 }, { id: 'A1', nodo: 'P1', nombre: 'Gestión', edt: '1.1', inicio: '2027-01-04', fin: '2027-06-30', dias: 120 }, { id: 'A2', nodo: 'S1', nombre: 'Diseño', edt: '1.2.1', inicio: '2027-01-04', fin: '2027-01-29', dias: 20 }],
  ...extra });

test('edt: árbol con las actividades en su nodo y orden EDT numérico', () => {
  const e = construirEdt(R());
  assert.equal(e.estado, 'ok');
  assert.deepEqual(e.raices.map(n => n.id), ['P1']);
  const p1 = e.raices[0];
  assert.deepEqual(p1.actividades.map(a => a.id), ['A1']);
  assert.deepEqual(p1.hijos.map(n => n.id), ['S1', 'S2'], '1.2 antes que 1.10');
  assert.deepEqual(p1.hijos[0].actividades.map(a => [a.id, a.edt]), [['A2', '1.2.1'], ['A3', '1.2.2']]);
  assert.equal(e.porActividad.get('A3').nombre, 'Montaje'); assert.equal(e.porNodo.get('S1').nombre, 'Sistema');
  assert.ok(compararEdt('1.9', '1.10') < 0);
});
test('edt: sin resumen, resumen antiguo sin actividades y PBS sin actividades', () => {
  assert.equal(construirEdt(null).estado, 'sin-resumen');
  const { actividades, ...antiguo } = R();
  assert.equal(construirEdt(antiguo).estado, 'sin-actividades');
  const v = construirEdt(R({ actividades: [] }));
  assert.equal(v.estado, 'ok'); assert.equal(v.raices.length, 1); assert.equal(v.porActividad.size, 0);
});
test('edt: actividades de un nodo que no está (o nodo con padre ausente) no se pierden', () => {
  const r = R(); r.actividades.push({ id: 'AX', nodo: 'NADA', nombre: 'Suelta', edt: '9.1' }); r.nodos.push({ id: 'C9', padre: 'FALTA', tipo: 'Componente', nombre: 'Huérfano', edt: '' });
  const e = construirEdt(r);
  assert.ok(e.porActividad.has('AX'));
  assert.ok(e.raices.some(n => n.id === 'C9'), 'un nodo con padre ausente cuelga de la raíz');
  assert.ok(e.sueltas.some(a => a.id === 'AX'));
});
test('edt: partidas huérfanas', () => {
  const e = construirEdt(R());
  assert.deepEqual(huerfanas({ A1: [{}], AX: [{}], A2: [] }, e.porActividad), ['AX']);
});
