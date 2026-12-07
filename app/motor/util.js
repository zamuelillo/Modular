/* =====================================================================
   Utilidades comunes del motor (sin DOM): fechas, identificadores,
   JSON canónico y SHA-256. Las usan el motor y todos los módulos.
   ===================================================================== */

export const ahora = () => new Date().toISOString();
export function uid(pre = 'u') {
  const r = (globalThis.crypto && crypto.getRandomValues) ? [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('') : Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2);
  return pre + Date.now().toString(36) + r.slice(0, 10);
}
export const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
/* JSON canónico: claves ordenadas (para comparar y para el hash del registro). */
export function canon(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
}
export const igual = (a, b) => canon(a ?? null) === canon(b ?? null);
export const natural = (a, b) => String(a).localeCompare(String(b), 'es', { numeric: true });
export async function sha256(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

/* Destino del botón «Volver» (?volver=): solo una página .html de la propia app, con ruta relativa y sin subir de
   carpeta (nada de //otro-sitio, protocolos ni ..); si no, null. */
export const volverSeguro = v => typeof v === 'string' && /^(?![\/])(?!.*\.\.)(?!.*\/\/)[\w\-/.]+\.html(\?[\w=&]*)?$/.test(v) ? v : null;
