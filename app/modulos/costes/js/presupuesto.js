/* Presupuesto de Costes por actividad y BAC por nodo de la EDT. Sin dependencias del DOM.
   Linea = { id, tipo: 'horas' | 'importe', categoria, concepto, tarifa?, horas?, importe?, perfil?, fechaReparto? }
   Cada línea se reparte día a día en los días hábiles de su actividad (js/reparto.js): las horas, con la tarifa vigente
   cada día; los importes, según su perfil. El BAC es la suma de lo repartido. Las sumas van en céntimos enteros. */
import { repartoLinea, repartoActividad, HORAS_DIA } from './reparto.js';
import { laborableEn } from './calendario.js';

export const CATEGORIAS = ['mano de obra', 'material', 'subcontratación', 'viajes', 'otros'];
export { HORAS_DIA };
const euros = c => c / 100;

/* { importe: euros | null, incidencia, nota }. act = { inicio, fin, tramos? }; lab: laborableEn(calendario). */
export function importeLinea(l, tarifas, act, lab = laborableEn()) {
  const { importe, incidencia, nota } = repartoLinea(l, act || {}, tarifas, lab); return { importe, incidencia, nota };
}

/* { total, incompleto, huerfano, porNodo: Map<id, { bac, incompleto }>, porActividad: Map<id, { bac, incompleto, lineas }> }
   total = BAC del árbol EDT. huerfano = partidas de actividades que ya no están en el árbol (no suman a ningún nodo). */
export function bac(edt, partidas, tarifas, cal = null) {
  const lab = laborableEn(cal);
  const porActividad = new Map(), porNodo = new Map();
  const deActividad = a => {
    const r = repartoActividad(partidas?.[a.id] || [], a, tarifas, lab);
    const x = { bac: euros(r.c), c: r.c, incompleto: r.incompleto, lineas: r.lineas, diario: r.diario }; porActividad.set(a.id, x); return x;
  };
  const deNodo = n => {
    let c = 0, inc = false;
    for (const a of n.actividades) { const r = deActividad(a); c += r.c; inc ||= r.incompleto; }
    for (const h of n.hijos) { const r = deNodo(h); c += r.c; inc ||= r.incompleto; }
    const r = { bac: euros(c), c, incompleto: inc }; porNodo.set(n.id, r); return r;
  };
  let c = 0, incompleto = false;
  for (const n of edt.raices) { const r = deNodo(n); c += r.c; incompleto ||= r.incompleto; }
  let ch = 0;
  for (const id of Object.keys(partidas || {})) {
    if (porActividad.has(id)) continue;
    const r = deActividad(edt.porActividad.get(id) || { id, inicio: '', fin: '' });
    ch += r.lineas.reduce((s, l) => s + (l.importe === null ? 0 : Math.round(l.importe * 100)), 0);   // sin fechas: no se reparte, pero suma
  }
  const limpiar = m => { for (const r of m.values()) delete r.c; return m; };
  return { total: euros(c), incompleto, huerfano: euros(ch), porActividad: limpiar(porActividad), porNodo: limpiar(porNodo) };
}
