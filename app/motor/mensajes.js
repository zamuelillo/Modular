/* =====================================================================
   Mensajes del proyecto entre módulos, en la carpeta del proyecto:
     mensajes/<uid>.json           mensaje de un tipo declarado por un módulo, o nota libre
     mensajes/<uid>.resp.json      respuesta del módulo destinatario
     mensajes/<uid>.c-<id>.json    comentario en el hilo (cualquier usuario, también en solo lectura)
     mensajes/<uid>.l-<módulo>-<id>.json  «leído» de un módulo: alguien de ese módulo lo ha visto
   Los tipos de mensaje (origen, destino, quién los atiende) salen de los manifiestos (motor/modulos.js).
   Sin dependencias del DOM.
   ===================================================================== */
import { rutas } from './proyecto.js';
import * as MOD from './modulos.js';

export const VERSION = 1;
let seq = 0;
export const nuevoUid = p => p + Date.now().toString(36) + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
const ahora = () => new Date().toISOString();
/* Un fichero que no se puede leer (p. ej. a medio sincronizar por OneDrive) se salta: no tapa los demás. */
async function leerJSON(io, path) { try { const f = await io.leer(path); return f ? JSON.parse(f.texto) : null; } catch { return null; } }
async function listar(io, dir) { try { return await io.listar(dir); } catch { return []; } }

// ---------------------------------------------------------------- mensajes
const esMensaje = n => /^[^.]+\.json$/.test(n), esResp = n => /^[^.]+\.resp\.json$/.test(n), esComent = n => /^[^.]+\.c-[^.]+\.json$/.test(n), esLeido = n => /^[^.]+\.l-[^.]+\.json$/.test(n);
export async function leerMensajes(io, P) {
  const dir = rutas(P).mensajes, fs = await listar(io, dir), resp = new Map(), com = new Map(), lei = new Map(), out = [];
  const meter = (map, x) => { if (!map.has(x.uid)) map.set(x.uid, []); map.get(x.uid).push(x); };
  for (const f of fs) if (esResp(f.n)) { const r = await leerJSON(io, `${dir}/${f.n}`); if (r) resp.set(r.uid, r); }
  for (const f of fs) if (esComent(f.n)) { const c = await leerJSON(io, `${dir}/${f.n}`); if (c?.uid) meter(com, c); }
  for (const f of fs) if (esLeido(f.n)) { const l = await leerJSON(io, `${dir}/${f.n}`); if (l?.uid) meter(lei, l); }
  const orden = a => a.sort((x, y) => String(x.ts).localeCompare(String(y.ts)));
  for (const f of fs) if (esMensaje(f.n)) { const m = await leerJSON(io, `${dir}/${f.n}`); if (m?.uid) out.push({ ...m, respuesta: resp.get(m.uid) || null, comentarios: orden(com.get(m.uid) || []), leidos: orden(lei.get(m.uid) || []) }); }
  return out.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
}
/* Comentario en un hilo: cualquier usuario del proyecto, también quien está en solo lectura.
   c = {texto, por, cuenta, perfil (módulo desde el que se escribe), rol (si tiene rol en ese módulo)} */
export async function comentar(io, P, uid, c) {
  const x = { v: VERSION, uid, cid: nuevoUid('c'), ts: ahora(), ...c };
  await io.escribir(`${rutas(P).mensajes}/${uid}.c-${x.cid}.json`, JSON.stringify(x, null, 1)); return x;
}
/* Alguien del módulo lo marca como leído: deja de ser novedad para todo ese módulo. */
export async function marcarLeido(io, P, uid, l) {
  const x = { v: VERSION, uid, ts: ahora(), ...l };
  await io.escribir(`${rutas(P).mensajes}/${uid}.l-${l.perfil}-${nuevoUid('k')}.json`, JSON.stringify(x, null, 1)); return x;
}
/* Módulo desde el que se escribió cada parte del hilo (los mensajes antiguos sin «de» se deducen del tipo). */
export function moduloDe(m) { return m.de || MOD.tipoMensaje(m.tipo)?.de || m.perfil || MOD.ids()[0]; }
/* Módulo al que va (null: a todos). */
export function destinoDe(m) { return MOD.tipoMensaje(m.tipo)?.para || m.para || null; }
const quienResponde = m => m.respuesta.perfil || destinoDe(m) || MOD.ids().find(x => x !== moduloDe(m));
export function elementos(m) {
  return [{ ts: m.ts, cuenta: m.cuenta, por: m.por, texto: m.texto, modulo: moduloDe(m), rol: m.rol !== false, tipo: 'mensaje' },
    ...(m.respuesta ? [{ ...m.respuesta, modulo: quienResponde(m), rol: m.respuesta.rol !== false, tipo: 'respuesta' }] : []),
    ...(m.comentarios || []).map(c => ({ ...c, modulo: c.perfil || MOD.ids()[0], rol: c.rol !== false, tipo: 'comentario' }))];
}
/* Última actividad de un hilo (mensaje, respuesta o comentario). */
export function actividad(m) { return elementos(m).reduce((a, b) => String(b.ts) >= String(a.ts) ? b : a); }
/* Novedad para un módulo: lo último que escribieron los demás módulos es posterior a lo último que atendió este
   (una respuesta o comentario de alguien con rol en este módulo, o un «leído» de este módulo).
   Así, un comentario del otro lado vuelve a avisar a todo el módulo. */
export function novedadPara(m, modulo) {
  const E = elementos(m), max = xs => xs.reduce((a, x) => String(x.ts) > a ? String(x.ts) : a, '');
  const deFuera = max(E.filter(x => x.modulo !== modulo));
  if (!deFuera) return false;
  const atendido = max([...E.filter(x => x.modulo === modulo && x.rol), ...(m.leidos || []).filter(l => l.perfil === modulo)]);
  return deFuera > atendido;
}
/* Último «leído» de un módulo (para mostrar quién lo marcó). */
export const leidoPor = (m, modulo) => (m.leidos || []).filter(l => l.perfil === modulo).at(-1) || null;
/* Hilos que esperan respuesta de un módulo: los de un tipo declarado cuyo destino es ese módulo y sin respuesta. */
/* Atendido: con respuesta, o (peticiones) con una traza activa creada al atenderla (lleva «peticion: <uid>»): así una
   petición atendida no se queda pendiente aunque fallara escribir el fichero de respuesta. */
export const atendida = (m, enlaces = []) => !!m.respuesta || enlaces.some(e => e && e.activo !== false && e.peticion === m.uid);
export const pendienteDe = (m, perfil, enlaces = []) => !atendida(m, enlaces) && m.tipo !== MOD.TIPO_NOTA && MOD.tipoMensaje(m.tipo)?.para === perfil;
/* tipo: uno declarado en el manifiesto de un módulo (p. ej. «peticion» de Requisitos, «cambio» de V&V) o «nota» (libre). */
export async function enviarMensaje(io, P, m) {
  const x = { v: VERSION, uid: nuevoUid('m'), ts: ahora(), ...m };
  await io.escribir(`${rutas(P).mensajes}/${x.uid}.json`, JSON.stringify(x, null, 1)); return x;
}
export async function responder(io, P, uid, r) {
  const x = { v: VERSION, uid, ts: ahora(), ...r };
  await io.escribir(`${rutas(P).mensajes}/${uid}.resp.json`, JSON.stringify(x, null, 1)); return x;
}

