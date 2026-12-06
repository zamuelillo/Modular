/* Ganchos de Costes para el motor (motor/modulos.js los llama por el manifiesto). Sin dependencias del DOM. */
import { estado, guardar, FORMATO } from './publico.js';
import { esSobre } from './cifrado.js';

/* Proyecto nuevo: el documento vacío (revisión 1). */
export async function crear(io, P, ident) { if (!(await estado(io, P)).hay) await guardar(io, P, ident, () => { }); return null; }
export async function info(io, P) { const e = await estado(io, P); return e.hay ? { hay: true, revision: e.revision, cifrado: e.cifrado } : { hay: false }; }
/* Demostración en el navegador: el documento vacío si falta. */
export async function sembrarDemo(io, P, usuarios) { if ((await estado(io, P)).hay) return false; await guardar(io, P, usuarios[0], () => { }); return true; }
export function comprobarPaquete(por) {
  const f = por('costes/costes.json'); let d = null; try { d = f && JSON.parse(f.texto); } catch { }
  if (f && (!d || (d.formato !== FORMATO && !esSobre(d)))) return { problemas: ['costes/costes.json no es un documento de Costes'] };
  if (esSobre(d)) return { problemas: [], texto: 'Costes (fichero cifrado)' };
  return { problemas: [], texto: d ? `${(d.tarifas || []).length} tarifas y ${Object.keys(d.partidas || {}).length} actividades con presupuesto` : '' };
}
