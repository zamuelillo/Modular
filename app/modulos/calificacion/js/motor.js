/* =====================================================================
   Ganchos de Calificación para el motor (motor/modulos.js los llama por el manifiesto).
   El catálogo, las reglas y la configuración iniciales los escribe el propio módulo la primera vez que lo abre
   alguien con rol para editar; los programas los crea el usuario. Sin dependencias del DOM.
   ===================================================================== */
import { programas } from './publico.js';

export async function info(io, P) { const ps = await programas(io, P).catch(() => []); return { hay: ps.length > 0, programas: ps.length }; }
export function comprobarPaquete(por, ficheros) {
  const ps = ficheros.filter(f => /^calificacion\/programas\/[^/]+\.json$/.test(f.ruta)), malos = [];
  for (const f of ps) { try { const p = JSON.parse(f.texto); if (!p.id || !Array.isArray(p.nodos)) malos.push(f.ruta); } catch { malos.push(f.ruta); } }
  return { problemas: malos.map(r => `${r} no es un programa de Calificación`), texto: ps.length ? `${ps.length} programa${ps.length > 1 ? 's' : ''} de calificación` : '' };
}
