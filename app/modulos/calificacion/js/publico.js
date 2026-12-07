/* =====================================================================
   API pública de Calificación para los demás módulos (solo lectura).
     calificacion/catalogo.json        normas y requisitos normativos
     calificacion/programas/<id>.json  cada programa: árbol de producto (nodos) y base de calificación
   Sin dependencias del DOM.
   ===================================================================== */
import { carpetaDatos } from '../../../motor/modulos.js';

const dir = P => carpetaDatos(P, 'calificacion');
async function leerJSON(io, r) { const l = await io.leer(r); if (!l) return null; try { return JSON.parse(l.texto); } catch { return null; } }

/* Programas: [{ id, nombre, elementos, requisitos, baselines }]. */
export async function programas(io, P) {
  let fs = []; try { fs = await io.listar(dir(P) + '/programas'); } catch { }
  const out = [];
  for (const f of fs) if (!f.d && f.n.endsWith('.json')) { const p = await leerJSON(io, dir(P) + '/programas/' + f.n); if (p?.id) out.push({ id: p.id, nombre: p.nombre, elementos: (p.nodos || []).length, requisitos: (p.base || []).length, baselines: (p.baselines || []).length }); }
  return out.sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
}
export async function catalogo(io, P) { return leerJSON(io, dir(P) + '/catalogo.json'); }

// ---------------------------------------------------------------- resumen público y trazas
export const FORMATO_RESUMEN = 'vertice-calificacion-resumen';
export const rutaResumen = P => dir(P) + '/resumen.json';
/* Referencia de traza de un requisito normativo de la base: «cal:<programa>/<id>». */
export const refItem = (progId, itemId) => `cal:${progId}/${itemId}`;
/* Referencia de un elemento del árbol de producto de un programa: «cal:<programa>/el/<nodo>». */
export const refElemento = (progId, nodoId) => `cal:${progId}/el/${nodoId}`;
const rutaNodo = (p, id) => { const out = []; let n = (p.nodos || []).find(x => x.id === id), k = 0; while (n && k++ < 50) { out.unshift(n.nombre); const pa = n.parentId ?? n.padre; n = (p.nodos || []).find(x => x.id === pa); } return out.join(' › '); };
/* Resumen de los programas (lo que ven los demás módulos): cifras por programa y cada requisito normativo de la base. */
export function resumir(progs, cat, estados = []) {
  const normas = new Map((cat?.normas || []).map(n => [n.id, n])), cerrado = estados[estados.length - 1];
  const programas = [], items = [], elementos = [];
  for (const p of progs) {
    const base = p.base || [];
    const pendientes = base.filter(b => (b.aplicabilidad !== 'aplica' && !String(b.justificacion || '').trim()) || (b.aplicabilidad !== 'no_aplica' && !(b.mocs || []).length)).length;
    const cerrados = cerrado ? base.filter(b => b.estado === cerrado).length : 0, bl = (p.baselines || []).at(-1);
    programas.push({ id: p.id, ref: 'cal:' + p.id, nombre: p.nombre, elementos: (p.nodos || []).length, requisitos: base.length, cerrados, pendientes, ultimaBaseline: bl ? { nombre: bl.nombre, fecha: bl.fecha || bl.creada || null } : null });
    const nodo = id => (p.nodos || []).find(x => x.id === id), padreDe = n => { let pa = n.parentId ?? n.padre, k = 0;
      while (pa != null && pa !== '' && nodo(pa)?.tipo === 'rama' && k++ < 50) { const r = nodo(pa); pa = r.parentId ?? r.padre; } return pa; };  // las ramas no se publican: salta al antecesor
    for (const n of p.nodos || []) if (n.tipo !== 'rama') { const pa = padreDe(n); elementos.push({ ref: refElemento(p.id, n.id), programa: p.nombre, nombre: n.nombre, tipo: n.tipo, ruta: rutaNodo(p, n.id), padreRef: pa != null && pa !== '' ? refElemento(p.id, pa) : null }); }
    for (const b of base) {
      const n = normas.get(b.normaId), r = n && (n.requisitos || []).find(x => x.id === b.reqId);
      const el = nodo(b.nodoId)?.tipo === 'rama' ? padreDe({ parentId: b.nodoId }) : b.nodoId;  // colgado de una rama: el elemento publicado más cercano
      items.push({ ref: refItem(p.id, b.id), elementoRef: el != null && el !== '' ? refElemento(p.id, el) : null, programa: p.nombre, elemento: rutaNodo(p, b.nodoId), norma: n?.codigo || '', requisito: r?.ref || '', titulo: r?.titulo || n?.titulo || '',
        aplicabilidad: b.aplicabilidad, mocs: b.mocs || [], estado: b.estado || '', evidencia: b.evidencia || '' });
    }
  }
  return { formato: FORMATO_RESUMEN, programas, items, elementos, estadoFinal: cerrado ?? null };
}
/* El resumen publicado (null si aún no hay). */
export async function leerResumen(io, P) { const d = await leerJSON(io, rutaResumen(P)); return d && d.formato === FORMATO_RESUMEN ? d : null; }
/* Programas completos (solo para el propio módulo y su resumen). */
export async function leerProgramas(io, P) {
  let fs = []; try { fs = await io.listar(dir(P) + '/programas'); } catch { }
  const out = []; for (const f of fs) if (!f.d && f.n.endsWith('.json')) { const p = await leerJSON(io, dir(P) + '/programas/' + f.n); if (p?.id) out.push(p); }
  return out;
}
