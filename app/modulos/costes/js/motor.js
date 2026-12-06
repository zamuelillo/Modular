/* Ganchos de Costes para el motor (motor/modulos.js los llama por el manifiesto). Sin dependencias del DOM. */
import { leer, guardar, FORMATO } from './publico.js';

/* Proyecto nuevo: el documento vacío (revisión 1). */
export async function crear(io, P, ident) { if (!await leer(io, P)) await guardar(io, P, ident, () => { }); return null; }
export async function info(io, P) { const d = await leer(io, P); return d ? { hay: true, revision: d.revision } : { hay: false }; }
/* Demostración en el navegador: el documento vacío si falta. */
export async function sembrarDemo(io, P, usuarios) { if (await leer(io, P)) return false; await guardar(io, P, usuarios[0], () => { }); return true; }
export function comprobarPaquete(por) {
  const f = por('costes/costes.json'); let d = null; try { d = f && JSON.parse(f.texto); } catch { }
  if (f && (!d || d.formato !== FORMATO)) return { problemas: ['costes/costes.json no es un documento de Costes'] };
  return { problemas: [], texto: d ? `${(d.elementos || []).length} elementos de Costes` : '' };
}
