/* API pública de Configuración (Árbitro SWaP) para los demás módulos. Sin dependencias del DOM.
   Datos en <proyecto>/configuracion/: kv/<clave>.json (sesión del Árbitro, árbol, registro…) y versiones/<id>.json
   (líneas base). Configuración publica además configuracion/resumen.json: nivel de decisión, márgenes, disparadores
   y elementos del árbol (para trazas y para el Cuadro de mando). Los demás módulos solo leen. */
import { carpetaDatos } from '../../../motor/modulos.js';

export const FORMATO_RESUMEN = 'vertice-configuracion-resumen';
export const dir = P => carpetaDatos(P, 'configuracion');
export const rutaResumen = P => dir(P) + '/resumen.json';
const leerJSON = async (io, r) => { const l = await io.leer(r); if (!l) return null; try { return JSON.parse(l.texto); } catch { return null; } };
export async function leerResumen(io, P) { const d = await leerJSON(io, rutaResumen(P)); return d && d.formato === FORMATO_RESUMEN ? d : null; }
export async function escribirResumen(io, P, r) { await io.escribir(rutaResumen(P), JSON.stringify({ formato: FORMATO_RESUMEN, generado: new Date().toISOString(), ...r }, null, 1)); }
/* Sesión guardada del Árbitro (motor: línea base, estado, trading, escalamiento; cola de variaciones). */
export async function leerSesion(io, P) { return leerJSON(io, dir(P) + '/kv/sesion.json'); }
export const refElemento = uid => `cfg:${uid}`;
