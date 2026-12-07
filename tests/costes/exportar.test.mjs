// CSV por tabla del cuadro para Dirección: BOM, «;», coma decimal y textos entrecomillados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { csvIndicadores, csvMeses, csvCierres, csvSubcontratos, nombreCsv } from '../../app/modulos/costes/js/exportar.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';

const lineas = t => { assert.ok(t.startsWith('﻿'), 'BOM para Excel'); return t.slice(1).split('\r\n'); };
const RES = { formato: 'vertice-pbs-resumen', nodos: [{ id: 'P', padre: null, nombre: 'Producto; "uno"', edt: '1', tipo: 'Producto' }, { id: 'S', padre: 'P', nombre: 'Sis\nterma', edt: '1.1', tipo: 'Sistema' }, { id: 'Q', padre: null, nombre: 'Otro', edt: '2', tipo: 'Producto' }], actividades: [] };
const n = (id, x = {}) => ({ id, bac: 1234.5, pv: 1000, ev: 900, ac: null, sv: -100, spi: 0.9, cv: null, cpi: null, eac: null, vac: null, comprometidoPendiente: 0, ...x });

test('exportar: indicadores, una fila por nodo de la EDT en orden y textos entrecomillados', () => {
  const edt = construirEdt(RES), porNodo = new Map([['P', n('P', { ac: 800.25, cpi: 1.125 })], ['S', n('S')], ['Q', n('Q')]]);
  const l = lineas(csvIndicadores({ porNodo }, edt));
  assert.equal(l[0], 'EDT;Nodo;Tipo;BAC;PV;EV;AC;Pendiente;SV;SPI;CV;CPI;EAC;ETC;VAC');
  assert.equal(l[1], '1;"Producto; ""uno""";Producto;1234,5;1000;900;800,25;0;-100;0,9;;1,125;;;');
  assert.ok(l[2].startsWith('1.1;"Sis\nterma";Sistema;'), 'salto de línea entre comillas');
  assert.ok(l[3].startsWith('2;Otro;'));
});
test('exportar: meses, cierres y subcontratos con sus cabeceras', () => {
  assert.equal(lineas(csvMeses({ meses: [{ mes: '2026-09', pv: 10.5, pvAcum: 20, ac: null, acAcum: null }] }))[1], '2026-09;10,5;20;;');
  assert.equal(lineas(csvMeses({ meses: [] }))[0], 'Mes;PV del mes;PV acumulado;AC del mes;AC acumulado');
  const c = lineas(csvCierres([{ mes: '2026-10', corte: '2026-10-31', lineaBaseNombre: 'CDR', bac: 1, pv: 2, ev: 3, ac: 4, cpi: 0.75, spi: 1.5, eac: 5, comprometido: 6, facturado: 7, comprometidoPendiente: 8 }]));
  assert.equal(c[0], 'Mes;Corte;Línea base;BAC;PV;EV;AC;CPI;SPI;EAC;Comprometido;Facturado;Pendiente');
  assert.equal(c[1], '2026-10;2026-10-31;CDR;1;2;3;4;0,75;1,5;5;6;7;8');
  const s = lineas(csvSubcontratos({ filas: [{ po: 'PO-1', nombre: 'Ensayo', proveedor: 'Acme', estado: 'En curso', comprometido: 10000, facturado: 5500.5, pendiente: 4499.5, exceso: 0, cerrado: null }, { po: 'PO-2', nombre: 'T', proveedor: 'B', estado: 'Facturado', comprometido: 1, facturado: 1, pendiente: 0, exceso: 0, cerrado: { fecha: '2026-11-02' } }] }));
  assert.equal(s[0], 'PO;Paquete;Proveedor;Estado;Comprometido;Facturado;Pendiente;Exceso;Finalizado');
  assert.equal(s[1], 'PO-1;Ensayo;Acme;En curso;10000;5500,5;4499,5;0;');
  assert.equal(s[2], 'PO-2;T;B;Facturado;1;1;0;0;2026-11-02');
});
test('exportar: nombre del fichero', () => assert.equal(nombreCsv('meses', 'DEMO', '2026-12-06'), 'costes-meses-DEMO-2026-12-06.csv'));

test('exportar: un texto que empieza por = + - @ no se abre como fórmula en Excel', () => {
  const t = csvSubcontratos({ filas: [{ po: '=HYPERLINK("x")', nombre: '+Paquete', proveedor: '@Acme', estado: '-raro', comprometido: -5, facturado: 0, pendiente: 0, exceso: 0, cerrado: null }] });
  assert.equal(lineas(t)[1], `"'=HYPERLINK(""x"")";'+Paquete;'@Acme;'-raro;-5;0;0;0;`);
});
