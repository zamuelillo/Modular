/* =====================================================================
   Ganchos de Planificación para el motor (motor/modulos.js los llama por el manifiesto).
   La PBS del proyecto la prepara el propio módulo la primera vez que se abre (vacía, o el ejemplo en la demo).
   Sin dependencias del DOM.
   ===================================================================== */
import { leerPBS, nodos, FORMATO, leerResumen } from './publico.js';

export async function info(io, P) { const d = await leerPBS(io, P).catch(() => null); return d ? { hay: true, revision: d.revision } : { hay: false }; }
export function comprobarPaquete(por) {
  const f = por('pbs/pbs.json'); if (!f) return { problemas: [], texto: '' };
  let d = null; try { d = JSON.parse(f.texto); } catch { }
  if (!d || d.formato !== FORMATO) return { problemas: ['pbs/pbs.json no es una PBS de Vértice'] };
  return { problemas: [], resumen: { pbs: true }, texto: `PBS con ${nodos(d).length} nodos` };
}

/* Objetos que se pueden enlazar desde otros módulos: los nodos de la PBS (con su avance y estado si hay resumen). */
export async function objetosTrazables(io, P) {
  const r = await leerResumen(io, P).catch(() => null);
  const pbs = r && r.nodos.some(n => !('padre' in n)) ? nodos(await leerPBS(io, P).catch(() => null)) : null;
  const ns = r ? r.nodos : nodos(await leerPBS(io, P).catch(() => null)), padres = new Map((pbs || ns).map(n => [n.id, n.padre || null]));
  /* cuelgaDe (Conexiones): el nodo padre de la PBS (si el resumen no lo trae, de la PBS). */
  return ns.map(n => ({ ref: 'plan:' + n.id, tipo: 'nodo', estado: n.estado, titulo: n.nombre, sub: [n.tipo, n.responsable, n.estado, n.avance != null ? n.avance + '%' : ''].filter(Boolean).join(' · '),
    cuelgaDe: padres.get(n.id) ? ['plan:' + padres.get(n.id)] : [] }));
}
