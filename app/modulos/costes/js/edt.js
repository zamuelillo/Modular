/* EDT (WBS) de Costes a partir del resumen de Planificación: los nodos de la PBS son las cuentas de control y sus
   actividades los paquetes de trabajo, con el mismo número EDT que la exportación a Project. Costes no guarda nada de
   esto: lo lee cada vez. Sin dependencias del DOM. */
import { tieneActividades, actividades } from '../../planificacion/js/publico.js';

/* Orden por número EDT: 1.2 < 1.10; sin número, al final. */
export function compararEdt(a, b) {
  if (!a || !b) return !a && !b ? 0 : a ? -1 : 1;
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? -1) - (y[i] ?? -1); if (d) return d; }
  return 0;
}
const porEdt = (a, b) => compararEdt(a.edt, b.edt) || String(a.id).localeCompare(String(b.id), 'es', { numeric: true });

/* { estado: 'ok' | 'sin-resumen' | 'sin-actividades', raices, porNodo, porActividad, sueltas }
   NodoEdt = { id, edt, nombre, tipo, padre, hijos, actividades }; ActividadEdt = { id, edt, nombre, nodo, inicio, fin, dias }.
   sueltas: actividades cuyo nodo ya no está en la PBS (no cuelgan del árbol, pero existen). */
export function construirEdt(resumen) {
  const vacio = estado => ({ estado, raices: [], porNodo: new Map(), porActividad: new Map(), sueltas: [] });
  if (!resumen || !Array.isArray(resumen.nodos)) return vacio('sin-resumen');
  const e = vacio(tieneActividades(resumen) ? 'ok' : 'sin-actividades');
  for (const n of resumen.nodos) e.porNodo.set(n.id, { id: n.id, edt: n.edt || '', nombre: n.nombre || n.id, tipo: n.tipo || '', padre: n.padre || null, hijos: [], actividades: [] });
  for (const n of e.porNodo.values()) { const p = n.padre && e.porNodo.get(n.padre); if (p) p.hijos.push(n); else e.raices.push(n); }
  for (const a of actividades(resumen)) {
    const x = { id: a.id, edt: a.edt || '', nombre: a.nombre || a.id, nodo: a.nodo, inicio: a.inicio || '', fin: a.fin || '', dias: a.dias || 0, ...(Array.isArray(a.tramos) && a.tramos.length ? { tramos: a.tramos } : {}) };
    e.porActividad.set(x.id, x);
    const n = e.porNodo.get(x.nodo); if (n) n.actividades.push(x); else e.sueltas.push(x);
  }
  const ordenar = ns => { ns.sort(porEdt); for (const n of ns) { n.actividades.sort(porEdt); ordenar(n.hijos); } };
  ordenar(e.raices); e.sueltas.sort(porEdt);
  return e;
}
/* Ids de actividad con partidas que ya no existen en Planificación (se avisan; nunca se borran solas). */
export const huerfanas = (partidas, porActividad) => Object.entries(partidas || {}).filter(([id, ls]) => (ls || []).length && !porActividad.has(id)).map(([id]) => id).sort();
