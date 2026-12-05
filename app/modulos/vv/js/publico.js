/* =====================================================================
   API pública de V&V para los demás módulos: el resumen que V&V publica en vv/resumen.json
   (ensayos, ejecuciones, NC, roles y estado) y cómo interpretarlo. V&V es el único que lo escribe.
   Sin dependencias del DOM.
   ===================================================================== */
import { carpetaDatos } from '../../../motor/modulos.js';
import { publicarResumen } from '../../../motor/almacen/resumen.js';

export const VERSION = 1;
const ruta = P => carpetaDatos(P, 'vv') + '/resumen.json';
async function leerJSON(io, path) { const f = await io.leer(path); if (!f) return null; try { return JSON.parse(f.texto); } catch { return null; } }

// ---------------------------------------------------------------- resumen de V&V
export async function leerResumen(io, P) { return await leerJSON(io, ruta(P)); }
/* Solo V&V. Se escribe solo si cambia el contenido (motor/almacen/resumen.js). */
export const escribirResumen = (io, P, r) => publicarResumen(io, ruta(P), { v: VERSION, ...r });

// ---------------------------------------------------------------- de V&V a Requisitos
const TIPO_METODO = { ensayo: ['T', 'D'], analisis: ['A', 'S'], inspeccion: ['I'], demostracion: ['D'] };
/* Ensayos que verifican un plan VV: los asignados a ese plan y los asignados al requisito sin plan cuyo tipo encaja con el método. */
export function ensayosDePlan(plan, enlacesAct, resumen) {
  const E2 = new Map((resumen?.ensayos || []).map(t => [t.id, t]));
  return enlacesAct.filter(e => e.requisito === plan.requisito && (e.plan === plan.uid || (!e.plan && (TIPO_METODO[E2.get(e.ensayo)?.tipo || 'ensayo'] || ['T']).includes(plan.metodo))))
    .map(e => ({ enlace: e, ensayo: E2.get(e.ensayo) || null }));
}
/* Estado VV que sugieren los resultados de V&V. El validador lo confirma en Requisitos. */
export function sugerenciaVV(items) {
  if (!items.length) return null;
  const st = items.map(x => x.ensayo?.st || 'NOEJEC');
  if (st.some(s => s === 'FALLO' || s === 'DEG')) return { estado: 'Fallido', motivo: 'Hay ensayos con resultado degradado o fallo' };
  if (st.every(s => ['OK', 'DESV', 'CONC'].includes(s))) return { estado: 'Aprobado', motivo: st.some(s => s !== 'OK') ? 'Cumple, con desviación o concesión' : 'Todos los ensayos cumplen' };
  if (st.some(s => s === 'SOSP')) return { estado: 'Preparado', motivo: 'Hay resultados pendientes de re-verificación' };
  return { estado: 'Preparado', motivo: 'Ensayos asignados sin resultado válido todavía' };
}
export const ETQ_ST = { OK: 'OK', DESV: 'Con desviación', DEG: 'Degradado', FALLO: 'Fallo', PEND: 'Pendiente de validación', INVAL: 'Inválido', BLOQ: 'Bloqueado', CONC: 'Con concesión', SOSP: 'Re-verificar', NOEJEC: 'Sin ejecutar' };
export const ETQ_LVL = { OK: 'OK', DESV: 'Con desviación', DEG: 'Degradado', FALLO: 'Fallo' };
/* Ejecuciones del resumen que afectan a un requisito (por sus ensayos asignados). */
export function ejecucionesDe(resumen, ensayos) {
  const ids = new Set(ensayos); return (resumen?.ejecuciones || []).filter(x => ids.has(x.ensayo));
}
