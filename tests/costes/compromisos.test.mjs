// Subcontratos comprometidos: lo adjudicado se provisiona como facturación pendiente hasta que se finaliza.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compromisosA, pendientePorNodo, comprometer, finalizar, reabrir, quitarHuerfano, remapearCompromisos } from '../../app/modulos/costes/js/compromisos.js';
import { renombres } from '../../app/modulos/planificacion/js/publico.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';

const SUBS = [{ id: 'N1', po: 'PO-1', nombre: 'Ensayo', nodo: 'N1', actividades: ['A1'], proveedor: 'Acme', estado: 'En curso' },
  { id: 'N2', po: 'PO-2', nombre: 'Taller', nodo: 'N2', actividades: ['A2'], proveedor: 'Beta', estado: 'Facturado' },
  { id: 'N3', po: '', nombre: 'Sin pedido', nodo: 'N3', actividades: [], proveedor: 'Gamma', estado: 'Adjudicado' }];
const ID = { cuenta: 'DEMO\\ana' };
const F = (importe, po, fecha = '2027-01-10', actividad = 'A1') => ({ id: 'r' + importe + po, fecha, actividad, tipo: 'importe', categoria: 'subcontratación', concepto: 'Factura', importe, po });
const C1 = { N1: { po: 'PO-1', importe: 10000, fecha: '2027-01-01', por: 'DEMO\\ana' } };
const a = (comp, reales, corte = '2027-01-31', subs = SUBS) => compromisosA(subs, comp, reales, [], corte);
const fila = (r, id) => r.filas.find(f => f.id === id);

test('compromisos: pendiente = comprometido − facturado, en céntimos', () => {
  const r = a(C1, [F(3000, 'PO-1'), F(2500.5, 'PO-1')]);
  assert.deepEqual([fila(r, 'N1').comprometido, fila(r, 'N1').facturado, fila(r, 'N1').pendiente, fila(r, 'N1').exceso], [10000, 5500.5, 4499.5, 0]);
  assert.equal(fila(r, 'N1').facturas.length, 2);
  assert.deepEqual(r.total, { comprometido: 10000, facturado: 5500.5, pendiente: 4499.5, exceso: 0 });
});
test('compromisos: facturar más de lo comprometido deja el pendiente en 0 y se ve el exceso', () => {
  const f = fila(a(C1, [F(12000, 'PO-1')]), 'N1');
  assert.equal(f.pendiente, 0); assert.equal(f.exceso, 2000);
});
test('compromisos: finalizado antes del corte, pendiente 0; después del corte, como abierto', () => {
  const fin = { N1: { ...C1.N1, finalizado: { fecha: '2027-01-20', por: 'x' } } };
  assert.equal(fila(a(fin, [F(3000, 'PO-1')]), 'N1').pendiente, 0);
  assert.equal(fila(a(fin, [F(3000, 'PO-1')], '2027-01-15'), 'N1').pendiente, 7000);
  assert.equal(fila(a(fin, [F(3000, 'PO-1')]), 'N1').finalizado, true);
});
test('compromisos: un compromiso posterior al corte no cuenta; las facturas posteriores tampoco', () => {
  const r = a(C1, [F(3000, 'PO-1', '2027-02-05')], '2026-12-31');
  assert.deepEqual(r.total, { comprometido: 0, facturado: 0, pendiente: 0, exceso: 0 });
  assert.equal(fila(a(C1, [F(3000, 'PO-1', '2027-02-05')]), 'N1').facturado, 0);
});
test('compromisos: facturas de un subcontrato sin comprometer cuentan como facturado, pendiente 0 y aviso', () => {
  const r = a(C1, [F(800, 'PO-2', '2027-01-10', 'A2')]);
  assert.deepEqual([fila(r, 'N2').facturado, fila(r, 'N2').pendiente], [800, 0]);
  assert.equal(r.total.facturado, 800);
  assert.ok(r.avisos.sinComprometer.some(f => f.id === 'N2'));
  assert.ok(!r.avisos.sinComprometer.some(f => f.id === 'N3'), 'sin PO no se puede comprometer: no avisa de eso');
});
test('compromisos: avisos de PO desconocido, factura fuera del paquete, huérfanos y finalización', () => {
  const comp = { ...C1, NX: { po: 'PO-VIEJO', importe: 500, fecha: '2027-01-01', por: 'x' }, N2: { po: 'PO-2', importe: 100, fecha: '2027-01-01', por: 'x' } };
  const r = a(comp, [F(10, 'PO-9'), F(20, 'PO-1', '2027-01-10', 'A7')]);
  assert.deepEqual(r.avisos.poDesconocido.map(x => x.po), ['PO-9']);
  assert.deepEqual(r.avisos.fueraDePaquete.map(x => x.actividad), ['A7']);
  assert.deepEqual(r.avisos.huerfanos.map(f => f.id), ['NX']); assert.ok(fila(r, 'NX'), 'el huérfano sigue en la tabla');
  assert.deepEqual(r.avisos.facturadoSinFinalizar.map(f => f.id), ['N2']);
  const fin = { N1: { ...C1.N1, finalizado: { fecha: '2027-01-02', por: 'x' } } };
  assert.deepEqual(a(fin, []).avisos.finalizadoSinFacturado.map(f => f.id), ['N1'], 'Planificación ya no lo tiene como Facturado');
});
test('compromisos: si Planificación corrige el PO, el compromiso sigue al paquete', () => {
  const subs = SUBS.map(s => s.id === 'N1' ? { ...s, po: 'PO-1B' } : s);
  const f = fila(a(C1, [F(1000, 'PO-1B')], '2027-01-31', subs), 'N1');
  assert.deepEqual([f.po, f.comprometido, f.facturado], ['PO-1B', 10000, 1000]);
});
test('compromisos: comprometer, finalizar y reabrir', () => {
  assert.throws(() => comprometer({}, SUBS[2], 100, '2027-01-01', ID), e => e.code === 'sin-po');
  const c = comprometer({}, SUBS[0], 1234.567, '2027-01-03', ID);
  assert.deepEqual(c.N1, { po: 'PO-1', importe: 1234.57, fecha: '2027-01-03', por: 'DEMO\\ana' });
  assert.throws(() => finalizar(c, SUBS[0], ID, '2027-01-04'), e => e.code === 'no-facturado');
  assert.throws(() => finalizar({}, SUBS[1], ID, '2027-01-04'), e => e.code === 'sin-compromiso');
  const c2 = finalizar(comprometer({}, SUBS[1], 50, '2027-01-03', ID), SUBS[1], ID, '2027-01-04');
  assert.deepEqual(c2.N2.finalizado, { fecha: '2027-01-04', por: 'DEMO\\ana' });
  assert.equal(reabrir(c2, 'N2').N2.finalizado, undefined);
  assert.throws(() => comprometer(c2, SUBS[1], 70, '2027-01-03', ID), e => e.code === 'finalizado', 'no se corrige un finalizado');
});
test('compromisos: pendiente por nodo, en el nodo y sus ancestros', () => {
  const edt = construirEdt({ formato: 'vertice-pbs-resumen', nodos: [{ id: 'P', padre: null, nombre: 'P', edt: '1', tipo: 'Producto' }, { id: 'N1', padre: 'P', nombre: 'N1', edt: '1.1' }], actividades: [] });
  const m = pendientePorNodo(a(C1, [F(3000, 'PO-1')]).filas, edt);
  assert.equal(m.get('N1'), 7000); assert.equal(m.get('P'), 7000);
});

test('compromisos: un PO que pasa a otro paquete no cuenta sus facturas dos veces', () => {
  // N1 (PO-1, 10.000 comprometidos) vuelve a medios propios y PO-1 se da al paquete N4
  const subs = [{ id: 'N4', po: 'PO-1', nombre: 'Nuevo', nodo: 'N4', actividades: [], proveedor: 'Delta', estado: 'Adjudicado' }];
  const r = a(C1, [F(400, 'PO-1')], '2027-01-31', subs);
  assert.equal(fila(r, 'N1').huerfano, true);
  assert.equal(fila(r, 'N1').facturado, 0, 'las facturas del PO van al paquete que lo tiene ahora');
  assert.equal(fila(r, 'N4').facturado, 400);
  assert.equal(r.total.facturado, 400);
});

test('compromisos: el Administrador quita un compromiso huérfano, no uno vigente', () => {
  assert.deepEqual(quitarHuerfano(C1, [], 'N1'), {});
  assert.throws(() => quitarHuerfano(C1, SUBS, 'N1'), e => e.code === 'no-huerfano');
});

test('compromisos: un compromiso de 0 € cuenta como compromiso (lo facturado es exceso)', () => {
  const r = a({ N1: { po: 'PO-1', importe: 0, fecha: '2027-01-01', por: 'x' } }, [F(400, 'PO-1')]);
  assert.equal(fila(r, 'N1').exceso, 400);
  assert.equal(fila(r, 'N1').pendiente, 0);
});

test('compromisos: los avisos de facturas solo miran las de hasta el corte', () => {
  const r = a(C1, [F(100, 'PO-X', '2027-02-10'), F(100, 'PO-1', '2027-02-10', 'OTRA')], '2027-01-31');
  assert.equal(r.avisos.poDesconocido.length, 0);
  assert.equal(r.avisos.fueraDePaquete.length, 0);
});

test('compromisos: comprometer rechaza una fecha imposible', () => {
  assert.throws(() => comprometer({}, SUBS[0], 100, '2026-13-45', ID), e => e.code === 'fecha');
});

test('remapearCompromisos: un compromiso con el código viejo de un nodo pasa al nuevo, también encadenado', () => {
  assert.deepEqual(remapearCompromisos({ C1: { po: 'P' } }, [{ de: 'C1', a: 'B' }, { de: 'B', a: 'C' }]), { C: { po: 'P' } });
  assert.deepEqual(remapearCompromisos({ C1: { po: 'X' }, B: { po: 'Y' } }, [{ de: 'C1', a: 'B' }]), { C1: { po: 'X' }, B: { po: 'Y' } }, 'no pisa uno que ya existe');
  assert.deepEqual(remapearCompromisos({ C2: { po: 'Z' } }, []), { C2: { po: 'Z' } });
  assert.deepEqual(remapearCompromisos(undefined, [{ de: 'C1', a: 'B' }]), {});
});
test('renombres del resumen de Planificación', () => {
  assert.deepEqual(renombres({}), []);
  assert.deepEqual(renombres({ renombres: [{ de: 'C1', a: 'B' }] }), [{ de: 'C1', a: 'B' }]);
});
