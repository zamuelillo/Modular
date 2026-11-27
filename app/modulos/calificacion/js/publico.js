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
