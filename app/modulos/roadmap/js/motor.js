/* Ganchos de Roadmap para el motor (motor/modulos.js los llama por el manifiesto). Sin dependencias del DOM. */
import { leer, guardar, FORMATO } from './publico.js';
import { migrarEscenario } from './iteraciones.js';

/* Proyecto nuevo: el documento vacío (revisión 1). */
export async function crear(io, P, ident) { if (!await leer(io, P)) await guardar(io, P, ident, () => { }); return null; }
/* Fecha de los datos (Cuadro, trazas, Conexiones): la última publicación del documento. */
export async function fechaDatos(io, P) { return (await leer(io, P).catch(() => null))?.actualizado || null; }
export async function info(io, P) { const d = await leer(io, P); return d ? { hay: true, revision: d.revision } : { hay: false }; }
/* Demostración en el navegador: el documento vacío si falta. */
export async function sembrarDemo(io, P, usuarios) { if (await leer(io, P)) return false; await guardar(io, P, usuarios[0], () => { }); return true; }
export function comprobarPaquete(por) {
  const f = por('roadmap/roadmap.json'); let d = null; try { d = f && JSON.parse(f.texto); } catch { }
  if (f && (!d || d.formato !== FORMATO)) return { problemas: ['roadmap/roadmap.json no es un documento de Roadmap'] };
  return { problemas: [], texto: d?.escenario ? `${(d.escenario.familias || []).length} familias y ${(d.escenario.nodos || []).length} nodos de Roadmap` : '' };
}
/* Objetos que los demás módulos pueden enlazar: familias, nodos tecnológicos, capacidades, decisiones, infraestructuras, ventanas, hitos y ensayos del escenario. */
export async function objetosTrazables(io, P) {
  let e = (await leer(io, P).catch(() => null))?.escenario; if (!e) return [];
  if (!Array.isArray(e.ventanas)) { e = JSON.parse(JSON.stringify(e)); migrarEscenario(e); }
  return [...(e.familias || []).map(f => ({ ref: 'road:' + f.id, tipo: 'familia', titulo: f.nombre, etiqueta: f.alias, sub: 'Familia · IOC ' + (f.iocBase || '') })),
    ...(e.nodos || []).map(n => ({ ref: 'road:' + n.id, tipo: 'nodo', titulo: n.nombre, etiqueta: n.codigo || n.id, sub: 'Nodo tecnológico · TRL ' + (n.trl ?? '') })),
    ...(e.capacidades || []).map(c => ({ ref: 'road:' + c.id, tipo: 'capacidad', titulo: c.nombre, etiqueta: c.id, sub: 'Capacidad' + (c.familia ? ' · ' + c.familia : ''), cuelgaDe: c.familia ? ['road:' + c.familia] : [] })),
    ...(e.decisiones || []).map(x => ({ ref: 'road:' + x.id, tipo: 'decision', titulo: x.nombre, etiqueta: x.id, sub: 'Decisión · PNR ' + (x.pnr || '') })),
    ...(e.infraestructuras || []).map(i => ({ ref: 'road:' + i.id, tipo: 'infraestructura', titulo: i.nombre, etiqueta: i.id, sub: 'Infraestructura' + (i.ubicacion ? ' · ' + i.ubicacion : '') })),
    ...(e.ventanas || []).map(v => ({ ref: `road:${v.infra}/${v.id}`, tipo: 'ventana', titulo: `${v.id} de ${v.infra}`, etiqueta: `${v.infra}/${v.id}`, sub: `Ventana · ${v.inicio} → ${v.fin} · ${v.estado}`, cuelgaDe: v.infra ? ['road:' + v.infra] : [] })),
    ...(e.incrementos || []).map(h => ({ ref: 'road:' + h.id, tipo: 'hito', titulo: h.nombre, etiqueta: h.id, sub: `Hito · ${h.tipo} · ${h.fecha}`, cuelgaDe: h.familia ? ['road:' + h.familia] : [] })),
    ...(e.ensayos || []).map(x => ({ ref: 'road:' + x.id, tipo: 'ensayo', titulo: x.nombre, etiqueta: x.id, sub: 'Ensayo previsto · ' + x.infra, cuelgaDe: x.infra ? ['road:' + x.infra] : [] }))];
}
