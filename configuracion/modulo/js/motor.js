/* Ganchos de Configuración para el motor. El Árbitro crea sus datos la primera vez que se abre el módulo
   (con la demo UAV-X7 si no hay línea base), así que el proyecto nuevo no necesita nada más. */
import { crearTraza } from '../../../motor/enlaces.js';
import { ids } from '../../../motor/modulos.js';
import { leerSesion, rutaVinculos } from './publico.js';
export async function crear() { return null; }
export async function info(io, P) { return (await leerSesion(io, P)) ? { hay: true } : { hay: false }; }
/* El ejemplo enlazado con Requisitos: la masa máxima sale de UAV-L0-001 y ENE es su sistema EPS. */
const ENE = 'cfg:E0033';   // el uid que da el Árbitro a ENE al crear el árbol de su demo
export async function sembrarDemo(io, P, usuarios) {
  if (!ids().includes('requisitos') || await io.leer(rutaVinculos(P)) || await leerSesion(io, P)) return false;
  await crearTraza(io, P, { de: ENE, a: 'req:sis/EPS', por: usuarios[0].nombre, cuenta: usuarios[0].cuenta, perfil: 'configuracion', motivo: 'Demo' });
  await io.escribir(rutaVinculos(P), JSON.stringify({ mtow_g: 'req:UAV-L0-001' })); return true;
}
export function comprobarPaquete(por) {
  const f = por('configuracion/kv/sesion.json'); let d = null; try { d = f && JSON.parse(f.texto); } catch { }
  if (f && !d) return { problemas: ['configuracion/kv/sesion.json no se puede leer'] };
  return { problemas: [], texto: d ? 'Línea base y variaciones de Configuración' : '' };
}
/* Elementos del árbol de configuración que se pueden enlazar desde otros módulos (cfg:<uid>). */
export async function objetosTrazables(io, P) {
  const { leerResumen } = await import('./publico.js'); const r = await leerResumen(io, P);
  return (r?.elementos || []).map(e => ({ ref: 'cfg:' + e.uid, tipo: 'elemento', titulo: `${e.codigo} · ${e.nombre}`, sub: (e.ruta || 'Elemento de configuración') + (e.masa_g != null ? ` · ${Number(e.masa_g.toPrecision(6)).toLocaleString('es-ES')} g` : ''), version: r.revision || null }));
}
