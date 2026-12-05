/* =====================================================================
   Interfaz común del motor · estado de sincronización del almacén de un módulo
   Mismas fases y textos en todos los módulos; cada módulo traduce su estado interno a estas fases.
   Sin dependencias del DOM (devuelve texto o HTML).
   ===================================================================== */
export const FASES = {
  inicio: 'Iniciando…', ok: 'Sincronizado', pendiente: 'Cambios sin publicar', guardando: 'Guardando…', 'sin-conexion': 'Sin conexión',
  'solo-lectura': 'Solo lectura', conflicto: 'Conflictos', 'sin-datos': 'Sin datos', error: 'Error',
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
/* estado: { fase, revision?, pendientes?, conflictos?, texto? (sustituye al de la fase), error? } */
export function textoEstado({ fase, revision, pendientes = 0, conflictos = 0, texto } = {}) {
  return [texto || FASES[fase] || fase, revision ? 'r' + revision : '', pendientes ? n(pendientes, 'pendiente', 'pendientes') : '',
    conflictos ? n(conflictos, 'conflicto', 'conflictos') : ''].filter(Boolean).join(' · ');
}
export const htmlEstado = e => `<span class="vx-estado" data-fase="${esc(e.fase)}"${e.error ? ` title="${esc(e.error)}"` : ''}>${esc(textoEstado(e))}</span>`;
