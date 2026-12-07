// Vistas de Costes que dependen de la fecha de corte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { htmlSubcontratos } from '../../app/modulos/costes/js/vistas.js';

test('vistas: un compromiso posterior al corte dice por qué no suma en el total', () => {
  const f = { id: 'N1', po: 'PO-1', nombre: 'Ensayo', nodo: 'N1', proveedor: 'Acme', estado: 'En curso', huerfano: false, comprometido: 0, facturado: 0, pendiente: 0, exceso: 0,
    fecha: '2027-03-01', finalizado: false, cerrado: null, comprometidoEl: 1000, facturas: [] };
  const h = htmlSubcontratos({ comp: { filas: [f], total: { comprometido: 0, facturado: 0, pendiente: 0, exceso: 0 }, avisos: { sinComprometer: [], poDesconocido: [], fueraDePaquete: [], huerfanos: [], facturadoSinFinalizar: [], finalizadoSinFacturado: [] } }, puede: true, esAdmin: true, hoy: '2027-01-15', corte: '2027-01-31' });
  assert.match(h, /posterior al corte/);
});

test('vistas: el Resumen usa la nomenclatura del PMBOK', async () => {
  const { htmlResumen } = await import('../../app/modulos/costes/js/vistas.js');
  const { construirEdt } = await import('../../app/modulos/costes/js/edt.js');
  const { bac } = await import('../../app/modulos/costes/js/presupuesto.js');
  const { indicadores } = await import('../../app/modulos/costes/js/indicadores.js');
  const { costesReales } = await import('../../app/modulos/costes/js/reales.js');
  const RES = { formato: 'vertice-pbs-resumen', nodos: [{ id: 'P1', padre: null, tipo: 'Producto', nombre: 'Producto', edt: '1' }],
    actividades: [{ id: 'A1', nodo: 'P1', nombre: 'Uno', edt: '1.1', inicio: '2027-01-04', fin: '2027-01-15', dias: 10, avance: 50 }] };
  const e = construirEdt(RES), part = { A1: [{ id: 'l', tipo: 'importe', categoria: 'material', concepto: '', importe: 1000 }] };
  const ind = indicadores(e, bac(e, part, []), RES, '2027-01-13', costesReales(e, [{ id: 'r', fecha: '2027-01-05', actividad: 'A1', tipo: 'importe', categoria: 'material', concepto: '', importe: 400 }], [], '2027-01-13'));
  const h = htmlResumen({ ind, edt: e, cierres: [], puede: true, corte: '2027-01-13' });
  for (const t of ['Presupuesto hasta la conclusión (BAC)', 'Valor planificado (PV)', 'Valor ganado (EV)', 'Coste real (AC)', 'Variación del cronograma (SV)',
    'Índice de desempeño del cronograma (SPI)', 'Índice de desempeño del coste (CPI)', 'Estimación a la conclusión (EAC)', 'ETC', 'Porcentaje completado', 'Avance económico (AC / BAC)', 'Avance planificado (PV / BAC)', 'Avance técnico (Planificación)', 'Cronograma ganado'])
    assert.ok(h.includes(t), t);
  for (const t of [/\bVP\b/, /\bVG\b/, /\bCR\b/, /[Pp]orcentaje gastado/]) assert.doesNotMatch(h, t);
});
