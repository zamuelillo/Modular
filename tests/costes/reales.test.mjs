// Costes incurridos (reales): CSV, valoración de horas con la tarifa vigente en su fecha, fusión y agregados por la EDT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CABECERA_REALES, leerRealesCsv, importeReal, fusionarReales, costesReales } from '../../app/modulos/costes/js/reales.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';

const TARIFAS = [
  { codigo: 'ING', unidad: 'hora', importe: 50, desde: '2026-01-01', hasta: '2026-12-31' },
  { codigo: 'ING', unidad: 'hora', importe: 60, desde: '2027-01-01', hasta: '' },
  { codigo: 'TALLER', unidad: 'día', importe: 320, desde: '', hasta: '' },
  { codigo: 'PIEZA', unidad: 'unidad', importe: 10, desde: '', hasta: '' }];
const RES = { formato: 'vertice-pbs-resumen',
  nodos: [{ id: 'P1', padre: null, tipo: 'Producto', nombre: 'Producto', edt: '1' }, { id: 'S1', padre: 'P1', tipo: 'Sistema', nombre: 'Sistema', edt: '1.1' }],
  actividades: [{ id: 'A1', nodo: 'P1', nombre: 'Uno', edt: '1.1', inicio: '2026-12-01', fin: '2027-01-29', dias: 44, avance: 50 },
    { id: 'A2', nodo: 'S1', nombre: 'Dos', edt: '1.1.1', inicio: '2026-12-01', fin: '2027-01-29', dias: 44, avance: 0 }] };

test('reales: CSV con horas e importes, decimales con coma y fechas dd/mm/aaaa', () => {
  const csv = `${CABECERA_REALES}\n2026-12-15;A1;horas;mano de obra;Parte semana 50;ING;12,5;;PH-50\n20/01/2027;A2;importe;Material;Factura 7;;;1.234,56;F-7\n2027-01-21;A2;;;Sin tipo;;;300;`;
  const { reales, incidencias } = leerRealesCsv(csv);
  assert.deepEqual(incidencias, []);
  assert.equal(reales.length, 3);
  assert.deepEqual(reales[0], { fecha: '2026-12-15', actividad: 'A1', tipo: 'horas', categoria: 'mano de obra', concepto: 'Parte semana 50', tarifa: 'ING', horas: 12.5, ref: 'PH-50' });
  assert.deepEqual(reales[1], { fecha: '2027-01-20', actividad: 'A2', tipo: 'importe', categoria: 'material', concepto: 'Factura 7', importe: 1234.56, ref: 'F-7' });
  assert.equal(reales[2].tipo, 'importe', 'sin tipo y con importe: importe'); assert.equal(reales[2].categoria, 'otros', 'sin categoría: otros');
});
test('reales: el CSV avisa por fila de lo que no vale y no lo carga', () => {
  const csv = `${CABECERA_REALES}\n;A1;importe;otros;x;;;10;\n2027-01-05;;importe;otros;x;;;10;\n2027-01-05;A1;horas;mano de obra;x;;8;;\n2027-01-05;A1;importe;comida;x;;;10;\n2027-01-05;A1;importe;otros;x;;;diez;`;
  const { reales, incidencias } = leerRealesCsv(csv);
  assert.equal(reales.length, 0);
  assert.deepEqual(incidencias.map(i => i.fila), [2, 3, 4, 5, 6]);
  assert.match(leerRealesCsv('Fecha;Importe\n2027-01-01;3').incidencias[0].texto, /cabecera/i);
});
test('reales: horas con la tarifa vigente el día del coste; por día, horas/8; por unidad no vale', () => {
  assert.deepEqual(importeReal({ tipo: 'horas', tarifa: 'ING', horas: 10, fecha: '2026-12-31' }, TARIFAS), { importe: 500, incidencia: null });
  assert.deepEqual(importeReal({ tipo: 'horas', tarifa: 'ING', horas: 10, fecha: '2027-01-04' }, TARIFAS), { importe: 600, incidencia: null });
  assert.equal(importeReal({ tipo: 'horas', tarifa: 'TALLER', horas: 12, fecha: '2027-01-04' }, TARIFAS).importe, 480);
  assert.equal(importeReal({ tipo: 'horas', tarifa: 'PIEZA', horas: 1, fecha: '2027-01-04' }, TARIFAS).importe, null);
  assert.equal(importeReal({ tipo: 'horas', tarifa: 'ING', horas: 1, fecha: '2025-06-01' }, TARIFAS).importe, null, 'sin tarifa vigente ese día');
  assert.equal(importeReal({ tipo: 'horas', tarifa: 'NO', horas: 1, fecha: '2027-01-04' }, TARIFAS).importe, null);
  assert.deepEqual(importeReal({ tipo: 'importe', importe: 99.999 }, TARIFAS), { importe: 100, incidencia: null });
});
test('reales: volver a cargar un CSV sustituye por referencia y no duplica lo que no la tiene', () => {
  const act = [{ id: 'r1', fecha: '2027-01-05', actividad: 'A1', tipo: 'importe', categoria: 'otros', concepto: 'a', importe: 10, ref: 'F-1', origen: 'csv' },
    { id: 'r2', fecha: '2027-01-06', actividad: 'A1', tipo: 'importe', categoria: 'otros', concepto: 'b', importe: 20, origen: 'manual' }];
  const nuevos = [{ fecha: '2027-01-05', actividad: 'A1', tipo: 'importe', categoria: 'otros', concepto: 'a corregida', importe: 15, ref: 'F-1' },
    { fecha: '2027-01-06', actividad: 'A1', tipo: 'importe', categoria: 'otros', concepto: 'b', importe: 20 },
    { fecha: '2027-01-07', actividad: 'A2', tipo: 'importe', categoria: 'material', concepto: 'c', importe: 30 }];
  let n = 0; const f = fusionarReales(act, nuevos, () => 'n' + n++);
  assert.deepEqual({ nuevos: f.nuevos, sustituidos: f.sustituidos, repetidos: f.repetidos }, { nuevos: 1, sustituidos: 1, repetidos: 1 });
  assert.equal(f.reales.length, 3);
  const r1 = f.reales.find(r => r.ref === 'F-1'); assert.equal(r1.importe, 15); assert.equal(r1.id, 'r1', 'conserva el id'); assert.equal(r1.origen, 'csv');
  assert.equal(f.reales.find(r => r.actividad === 'A2').origen, 'csv');
});
test('reales: coste real a la fecha de corte por actividad, nodo y categoría; huérfanos e incompletos aparte', () => {
  const edt = construirEdt(RES);
  const reales = [{ id: 'a', fecha: '2026-12-15', actividad: 'A1', tipo: 'horas', categoria: 'mano de obra', concepto: '', tarifa: 'ING', horas: 10 },
    { id: 'b', fecha: '2027-01-04', actividad: 'A2', tipo: 'importe', categoria: 'material', concepto: '', importe: 300 },
    { id: 'c', fecha: '2027-01-20', actividad: 'A2', tipo: 'importe', categoria: 'material', concepto: '', importe: 1000 },
    { id: 'd', fecha: '2027-01-04', actividad: 'VIEJA', tipo: 'importe', categoria: 'otros', concepto: '', importe: 70 },
    { id: 'e', fecha: '2027-01-04', actividad: 'A1', tipo: 'horas', categoria: 'mano de obra', concepto: '', tarifa: 'NO', horas: 3 }];
  const c = costesReales(edt, reales, TARIFAS, '2027-01-10');
  assert.equal(c.hay, true);
  assert.equal(c.ac, 800, '500 de horas + 300 de material; lo posterior al corte no cuenta');
  assert.equal(c.total, 1800, 'todo lo anotado en la EDT, aunque sea posterior');
  assert.equal(c.porActividad.get('A1').ac, 500); assert.equal(c.porActividad.get('A2').ac, 300);
  assert.equal(c.porNodo.get('S1').ac, 300); assert.equal(c.porNodo.get('P1').ac, 800);
  assert.deepEqual(c.porCategoria, [{ categoria: 'mano de obra', importe: 500 }, { categoria: 'material', importe: 300 }]);
  assert.equal(c.huerfano, 70); assert.equal(c.incompletos, 1); assert.equal(c.posteriores, 1);
  assert.equal(c.acEn('2026-12-31'), 500);
  assert.equal(costesReales(edt, [], TARIFAS, '2027-01-10').hay, false);
});
test('reales: la cabecera muestra «Tasa» y un CSV con la cabecera antigua «Tarifa» se sigue cargando', () => {
  assert.match(CABECERA_REALES, /;Tasa;/);
  const viejo = 'Fecha;Actividad;Tipo;Categoría;Concepto;Tarifa;Horas;Importe;Referencia\n2026-12-15;A1;horas;mano de obra;x;ING;8;;';
  const { reales, incidencias } = leerRealesCsv(viejo);
  assert.deepEqual(incidencias, []); assert.equal(reales[0].tarifa, 'ING');
});
test('reales: columna opcional Pedido (PO) al final', () => {
  assert.equal(CABECERA_REALES, 'Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia;Pedido');
  const { reales, incidencias } = leerRealesCsv(`${CABECERA_REALES}\n2027-01-05;A1;importe;subcontratación;Factura 1;;;1000;F-1;PO-7\n2027-01-06;A1;importe;otros;x;;;5;;`);
  assert.deepEqual(incidencias, []); assert.equal(reales[0].po, 'PO-7'); assert.equal('po' in reales[1], false);
  assert.equal(leerRealesCsv('Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia\n2027-01-05;A1;importe;otros;x;;;5;').reales.length, 1, 'sin la columna sigue valiendo');
});
