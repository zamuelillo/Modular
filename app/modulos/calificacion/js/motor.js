/* =====================================================================
   Ganchos de Calificación para el motor (motor/modulos.js los llama por el manifiesto).
   El catálogo, las reglas y la configuración iniciales los escribe el propio módulo la primera vez que lo abre
   alguien con rol para editar; los programas los crea el usuario. Sin dependencias del DOM.
   ===================================================================== */
import { programas, leerResumen, leerProgramas, catalogo, resumir } from './publico.js';

export async function info(io, P) { const ps = await programas(io, P).catch(() => []); return { hay: ps.length > 0, programas: ps.length }; }
export function comprobarPaquete(por, ficheros) {
  const ps = ficheros.filter(f => /^calificacion\/programas\/[^/]+\.json$/.test(f.ruta)), malos = [];
  for (const f of ps) { try { const p = JSON.parse(f.texto); if (!p.id || !Array.isArray(p.nodos)) malos.push(f.ruta); } catch { malos.push(f.ruta); } }
  return { problemas: malos.map(r => `${r} no es un programa de Calificación`), texto: ps.length ? `${ps.length} programa${ps.length > 1 ? 's' : ''} de calificación` : '' };
}

/* Objetos que se pueden enlazar desde otros módulos: los requisitos normativos de la base de cada programa. */
export async function objetosTrazables(io, P) {
  let r = await leerResumen(io, P).catch(() => null);
  if (!r) r = resumir(await leerProgramas(io, P), await catalogo(io, P).catch(() => null));
  const TIPO = { sistema: 'Sistema', subsistema: 'Subsistema', equipo: 'Equipo' };
  return [...(r.programas || []).map(g => ({ ref: g.ref || 'cal:' + g.id, tipo: 'programa', etiqueta: g.nombre || g.id, titulo: 'Programa', sub: `${g.requisitos || 0} requisitos · ${g.cerrados || 0} cerrados` })),
    ...(r.elementos || []).map(e => ({ ref: e.ref, tipo: 'elemento', etiqueta: e.nombre, titulo: TIPO[e.tipo] || 'Elemento', sub: [e.programa, e.ruta].filter(Boolean).join(' · '),
      cuelgaDe: [e.padreRef || String(e.ref).split('/el/')[0]] })),
    ...r.items.map(i => ({ ref: i.ref, tipo: 'requisito', estado: i.estado, etiqueta: [i.norma, i.requisito].filter(Boolean).join(' ') || 'Requisito normativo', titulo: i.titulo || '', sub: [i.programa, i.elemento, i.estado].filter(Boolean).join(' · '),
      cuelgaDe: [i.elementoRef || String(i.ref).split('/')[0]] }))];
}
