/* Presupuesto de Costes por actividad y BAC por nodo de la EDT. Sin dependencias del DOM.
   Linea = { id, tipo: 'horas' | 'importe', categoria, concepto, tarifa?, horas?, importe? }
   Fase 1: las horas (de la actividad completa) se valoran con la tarifa vigente el día en que empieza la actividad; si
   la tarifa cambia de tramo antes del fin se avisa (la valoración día a día llega con el reparto en el tiempo, fase 2).
   Las sumas van en céntimos enteros. */
import { tarifaVigente } from './tarifas.js';

export const CATEGORIAS = ['mano de obra', 'material', 'subcontratación', 'viajes', 'otros'];
export const HORAS_DIA = 8;
const cent = e => Math.round(e * 100), euros = c => c / 100;

/* { importe: euros | null, incidencia: texto | null } */
export function importeLinea(l, tarifas, inicio, fin) {
  if (l.tipo === 'importe') { const v = Number(l.importe); return Number.isFinite(v) ? { importe: euros(cent(v)), incidencia: null } : { importe: null, incidencia: 'Importe no válido' }; }
  const horas = Number(l.horas);
  if (!Number.isFinite(horas) || horas < 0) return { importe: null, incidencia: 'Horas no válidas' };
  if (!(tarifas || []).some(t => t.codigo === l.tarifa)) return { importe: null, incidencia: `La tarifa ${l.tarifa || '(sin elegir)'} no está en el catálogo` };
  if (!inicio) return { importe: null, incidencia: 'La actividad no tiene fecha de inicio en Planificación' };
  const t = tarifaVigente(tarifas, l.tarifa, inicio);
  if (!t) return { importe: null, incidencia: `La tarifa ${l.tarifa} no está vigente el ${inicio} (inicio de la actividad)` };
  if (t.unidad === 'unidad') return { importe: null, incidencia: `La tarifa ${l.tarifa} es por unidad: no se puede usar con horas` };
  const importe = euros(Math.round(cent(t.importe) * (t.unidad === 'día' ? horas / HORAS_DIA : horas)));
  const tf = fin ? tarifaVigente(tarifas, l.tarifa, fin) : t;
  return { importe, incidencia: tf !== t ? `La tarifa ${l.tarifa} cambia durante la actividad: se valora con la del inicio (por días, en la fase 2)` : null };
}

/* { total, incompleto, huerfano, porNodo: Map<id, { bac, incompleto }>, porActividad: Map<id, { bac, incompleto, lineas }> }
   total = BAC del árbol EDT. huerfano = partidas de actividades que ya no están en el árbol (no suman a ningún nodo). */
export function bac(edt, partidas, tarifas) {
  const porActividad = new Map(), porNodo = new Map();
  const deActividad = a => {
    const lineas = (partidas?.[a.id] || []).map(l => ({ ...l, ...importeLinea(l, tarifas, a.inicio, a.fin) }));
    const r = { bac: 0, c: lineas.reduce((s, l) => s + (l.importe === null ? 0 : cent(l.importe)), 0), incompleto: lineas.some(l => l.importe === null), lineas };
    r.bac = euros(r.c); porActividad.set(a.id, r); return r;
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
  for (const [id, ls] of Object.entries(partidas || {})) {
    if (porActividad.has(id)) continue;
    const a = edt.porActividad.get(id) || { id, inicio: '', fin: '' }, r = deActividad(a); ch += r.c;
  }
  const limpiar = m => { for (const r of m.values()) delete r.c; return m; };
  return { total: euros(c), incompleto, huerfano: euros(ch), porNodo: limpiar(porNodo), porActividad: limpiar(porActividad) };
}
