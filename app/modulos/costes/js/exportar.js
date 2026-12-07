/* CSV de las tablas del cuadro de Costes para Dirección. Sin dependencias del DOM.
   Uno por tabla (se abre bien en Excel): BOM UTF-8, separador «;», coma decimal sin separador de miles, fin de línea
   \r\n; un texto con «;», comillas o saltos de línea va entre comillas (las comillas, dobladas). */
const BOM = '﻿';
const celda = v => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v).replace('.', ',') : '';
  let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;   // Excel no lo toma por fórmula
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (cab, filas) => BOM + [cab, ...filas.map(f => f.map(celda).join(';'))].join('\r\n');

export function csvIndicadores(ind, edt) {
  const filas = [], recorrer = n => {
    const x = ind.porNodo.get(n.id) || {};
    filas.push([n.edt, n.nombre, n.tipo, x.bac, x.pv, x.ev, x.ac, x.comprometidoPendiente ?? 0, x.sv, x.spi, x.cv, x.cpi, x.eac, x.etc, x.vac]);
    n.hijos.forEach(recorrer);
  };
  edt.raices.forEach(recorrer);
  return csv('EDT;Nodo;Tipo;BAC;PV;EV;AC;Pendiente;SV;SPI;CV;CPI;EAC;ETC;VAC', filas);
}
export const csvMeses = ind => csv('Mes;PV del mes;PV acumulado;AC del mes;AC acumulado', ind.meses.map(m => [m.mes, m.pv, m.pvAcum, m.ac, m.acAcum]));
export const csvCierres = cierres => csv('Mes;Corte;Línea base;BAC;PV;EV;AC;CPI;SPI;EAC;Comprometido;Facturado;Pendiente',
  (cierres || []).map(c => [c.mes, c.corte, c.lineaBaseNombre || '', c.bac, c.pv, c.ev, c.ac, c.cpi, c.spi, c.eac, c.comprometido, c.facturado, c.comprometidoPendiente]));
export const csvSubcontratos = comp => csv('PO;Paquete;Proveedor;Estado;Comprometido;Facturado;Pendiente;Exceso;Finalizado',
  comp.filas.map(f => [f.po, f.nombre, f.proveedor, f.estado, f.comprometido, f.facturado, f.pendiente, f.exceso, f.cerrado?.fecha || '']));
export const nombreCsv = (tabla, proyecto, corte) => `costes-${tabla}-${String(proyecto || 'proyecto').replace(/[^\w-]+/g, '_')}-${corte}.csv`;
