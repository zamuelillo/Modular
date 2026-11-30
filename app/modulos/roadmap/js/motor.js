/* Ganchos de Roadmap para el motor (motor/modulos.js los llama por el manifiesto). Sin dependencias del DOM. */
import { leer, guardar, FORMATO } from './publico.js';

/* Proyecto nuevo: el documento vacío (revisión 1). */
export async function crear(io, P, ident) { if (!await leer(io, P)) await guardar(io, P, ident, () => { }); return null; }
export async function info(io, P) { const d = await leer(io, P); return d ? { hay: true, revision: d.revision } : { hay: false }; }
/* Demostración en el navegador: el documento vacío si falta. */
export async function sembrarDemo(io, P, usuarios) { if (await leer(io, P)) return false; await guardar(io, P, usuarios[0], () => { }); return true; }
export function comprobarPaquete(por) {
  const f = por('roadmap/roadmap.json'); let d = null; try { d = f && JSON.parse(f.texto); } catch { }
  if (f && (!d || d.formato !== FORMATO)) return { problemas: ['roadmap/roadmap.json no es un documento de Roadmap'] };
  return { problemas: [], texto: d?.escenario ? `${(d.escenario.familias || []).length} familias y ${(d.escenario.nodos || []).length} nodos de Roadmap` : '' };
}
/* Objetos que los demás módulos pueden enlazar: familias, nodos tecnológicos y decisiones del escenario. */
export async function objetosTrazables(io, P) {
  const e = (await leer(io, P).catch(() => null))?.escenario; if (!e) return [];
  return [...(e.familias || []).map(f => ({ ref: 'road:' + f.id, tipo: 'familia', titulo: f.nombre, etiqueta: f.alias, sub: 'Familia · IOC ' + (f.iocBase || '') })),
    ...(e.nodos || []).map(n => ({ ref: 'road:' + n.id, tipo: 'nodo', titulo: n.nombre, etiqueta: n.codigo || n.id, sub: 'Nodo tecnológico · TRL ' + (n.trl ?? '') })),
    ...(e.decisiones || []).map(x => ({ ref: 'road:' + x.id, tipo: 'decision', titulo: x.nombre, etiqueta: x.id, sub: 'Decisión · PNR ' + (x.pnr || '') }))];
}
