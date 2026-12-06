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
