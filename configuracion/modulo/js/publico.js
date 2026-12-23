/* API pública de Configuración (Árbitro SWaP) para los demás módulos. Sin dependencias del DOM.
   Datos en <proyecto>/configuracion/: kv/<clave>.json (sesión del Árbitro, árbol, registro…) y versiones/<id>.json
   (líneas base). Configuración publica además configuracion/resumen.json: nivel de decisión, márgenes, disparadores
   y elementos del árbol (para trazas y para el Cuadro de mando). Los demás módulos solo leen. */
import { carpetaDatos } from '../../../motor/modulos.js';
import { deBase } from '../../../motor/unidades.js';

export const FORMATO_RESUMEN = 'vertice-configuracion-resumen';
export const dir = P => carpetaDatos(P, 'configuracion');
export const rutaResumen = P => dir(P) + '/resumen.json';
const leerJSON = async (io, r) => { const l = await io.leer(r); if (!l) return null; try { return JSON.parse(l.texto); } catch { return null; } };
export async function leerResumen(io, P) { const d = await leerJSON(io, rutaResumen(P)); return d && d.formato === FORMATO_RESUMEN ? d : null; }
export async function escribirResumen(io, P, r) { await io.escribir(rutaResumen(P), JSON.stringify({ formato: FORMATO_RESUMEN, generado: new Date().toISOString(), ...r }, null, 1)); }
/* Sesión guardada del Árbitro (motor: línea base, estado, trading, escalamiento; cola de variaciones). */
export async function leerSesion(io, P) { return leerJSON(io, dir(P) + '/kv/sesion.json'); }
/* De qué requisito sale cada límite de la aeronave: { mtow_g: 'req:…', autonomia_min: 'req:…', … }. */
export const rutaVinculos = P => dir(P) + '/kv/limites.json';
export async function leerVinculos(io, P) { return (await leerJSON(io, rutaVinculos(P)).catch(() => null)) || {}; }
/* Lo asignado frente a los límites de un requisito, en textos con su unidad. C: { resumen, enlaces, vinculos }; r: { ref, sistema, limites }. */
export function asignadoA(C, r) {
  if (!C?.resumen) return [];
  const suyo = Object.values(C.vinculos || {}).includes(r.ref), S = C.resumen.sistemas || [], n = x => new Intl.NumberFormat('es-ES', { maximumSignificantDigits: 6 }).format(x);
  const de = suyo ? null : repartoDeSistema(C.resumen, C.enlaces, r.sistema);
  return (r.limites || []).flatMap(l => {
    const k = { masa: ['masa_g', 'asignacion_g'], volumen: ['volumen_m3', 'asignacion_vol_m3'] }[l.magnitud]; if (!k || l.dir !== '<=' || !(suyo || l.swap)) return [];
    const v = suyo ? (S.some(s => s[k[1]] != null) ? S.reduce((a, s) => a + (s[k[1]] || 0), 0) : null) : de?.[k[0]]; if (v == null) return [];
    return [`${l.magnitud === 'masa' ? 'Masa' : 'Volumen'}: ${n(deBase(v, l.original.unidad))} de ${n(l.original.obj)} ${l.original.unidad} asignados a ${suyo ? 'los sistemas' : de.elementos.join(' + ')}${de?.decision ? ` (${de.decision})` : ''}`];
  });
}
export const refElemento = uid => `cfg:${uid}`;
/* Lo que Configuración da a un sistema de Requisitos: { masa_g, volumen_m3, elementos, decision } o null. Vale la traza
   req:sis/<código> ↔ cfg:<uid>; si no hay, el elemento con el mismo código. Varios elementos suman. */
export function repartoDeSistema(resumen, enlaces, codigo) {
  const R = resumen?.reparto || [], ref = 'req:sis/' + codigo;
  const uids = new Set((enlaces || []).filter(e => e.activo && [e.de, e.a].includes(ref)).map(e => String(e.de === ref ? e.a : e.de)).filter(x => x.startsWith('cfg:')).map(x => x.slice(4)));
  let l = R.filter(x => uids.has(x.uid)); if (!l.length) l = R.filter(x => x.codigo === codigo); if (!l.length) return null;
  const suma = k => l.some(x => x[k] != null) ? l.reduce((a, x) => a + (x[k] || 0), 0) : null;
  return { masa_g: suma('masa_g'), volumen_m3: suma('volumen_m3'), elementos: l.map(x => x.codigo), decision: l.map(x => x.decision).filter(Boolean).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).at(-1) || null };
}
