/* =====================================================================
   Vínculo entre los perfiles Requisitos y V&V de un mismo proyecto.

   Carpeta del proyecto (ver motor/proyecto.js):
     requisitos/requisitos.json   dueño: Requisitos (JSON oficial con bloqueo)
     usuarios/usuarios.json       registro de usuarios y roles de los dos módulos
     vv/resumen.json              dueño: V&V (ensayos, ejecuciones, NC, roles y estado, publicado por V&V)
     enlaces/<uid>.json           asignación ensayo ↔ requisito (y plan VV); la crea cualquiera de los dos
     enlaces/<uid>.baja.json      retirada de esa asignación (fichero aparte: nadie sobrescribe a nadie)
     mensajes/<uid>.json          petición (Requisitos → V&V), solicitud de cambio (V&V → Requisitos) o nota
     mensajes/<uid>.resp.json     respuesta del destinatario
     mensajes/<uid>.c-<id>.json   comentario en el hilo (cualquier usuario, también en solo lectura)
     mensajes/<uid>.l-<módulo>-<id>.json  «leído» de un módulo: alguien de ese módulo lo ha visto

   Cada perfil solo escribe lo suyo; lo del otro lo lee. Sin dependencias del DOM.
   ===================================================================== */
import * as M from '../modulos/requisitos/js/modelo.js';
import * as E from '../modulos/requisitos/js/ears.js';
import * as PR from './proyecto.js';
import * as BL from '../modulos/requisitos/js/baselines.js';

export const VERSION = 1;
export const { CARPETA_DEMO, ESCRITORIO, abrirIo, carpetaAlmacen } = PR;
export const rutas = P => { const R = PR.rutas(P); return { ...R, oficial: R.requisitos + '/requisitos.json' }; };
let seq = 0;
export const nuevoUid = p => p + Date.now().toString(36) + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
const ahora = () => new Date().toISOString();

async function leerJSON(io, path) { const f = await io.leer(path); if (!f) return null; try { return JSON.parse(f.texto); } catch { return null; } }
async function listar(io, dir) { try { return await io.listar(dir); } catch { return []; } }

// ---------------------------------------------------------------- requisitos oficiales
export async function leerOficial(io, P) { const d = await leerJSON(io, (await PR.carpetaAlmacen(io, P)) + '/requisitos.json'); return d && d.formato === M.FORMATO ? M.migrarEsquema(d) : null; }

// ---------------------------------------------------------------- enlaces
export async function leerEnlaces(io, P) {
  const dir = rutas(P).enlaces, fs = await listar(io, dir), bajas = new Map(), out = [];
  for (const f of fs) if (f.n.endsWith('.baja.json')) { const b = await leerJSON(io, `${dir}/${f.n}`); if (b) bajas.set(b.uid, b); }
  for (const f of fs) if (f.n.endsWith('.json') && !f.n.endsWith('.baja.json')) { const e = await leerJSON(io, `${dir}/${f.n}`); if (e?.uid) out.push({ ...e, baja: bajas.get(e.uid) || null, activo: !bajas.has(e.uid) }); }
  return out.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
}
/* ensayo: id del ensayo en V&V; requisito: uid del requisito; plan: uid del plan VV o null. */
export async function crearEnlace(io, P, { ensayo, requisito, requisitoId = '', plan = null, por, cuenta = '', perfil, motivo = '' }) {
  const e = { v: VERSION, uid: nuevoUid('l'), ensayo, requisito, requisitoId, plan, por, cuenta, perfil, motivo, ts: ahora() };
  await io.escribir(`${rutas(P).enlaces}/${e.uid}.json`, JSON.stringify(e, null, 1)); return e;
}
export async function retirarEnlace(io, P, uid, { por, cuenta = '', perfil, motivo = '' }) {
  const b = { v: VERSION, uid, por, cuenta, perfil, motivo, ts: ahora() };
  await io.escribir(`${rutas(P).enlaces}/${uid}.baja.json`, JSON.stringify(b, null, 1)); return b;
}
export const activos = enlaces => enlaces.filter(e => e.activo);

/* Mezcla a tres bandas de las asignaciones vistas desde V&V (pares ensayo|requisito).
   local: lo que V&V tiene ahora; conocidos: lo que había tras la última sincronización; remotos: los enlaces activos de la carpeta.
   Lo añadido o quitado en la carpeta se aplica en V&V; lo añadido o quitado en V&V se crea o retira en la carpeta. */
export function mezclarPares(local, conocidos, remotos) {
  const L = new Set(local), K = new Set(conocidos), R = new Set(remotos), res = new Set(), crear = [], retirar = [];
  for (const k of new Set([...L, ...K, ...R])) {
    const l = L.has(k), c = K.has(k), r = R.has(k);
    if (r && (l || !c)) res.add(k);              // remoto vivo: se queda (nuevo remoto, o los dos lo tienen)
    else if (l && !c && !r) { res.add(k); crear.push(k); } // nuevo en V&V
    else if (r && c && !l) retirar.push(k);      // quitado en V&V
    // c && !r: retirado en la carpeta → fuera
  }
  return { resultado: [...res], crear, retirar };
}
export const par = (ensayo, reqId) => `${ensayo}|${reqId}`;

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
export const MODULOS = ['requisitos', 'vv'];
const otro = p => p === 'vv' ? 'requisitos' : 'vv';
/* Módulo desde el que se escribió cada parte del hilo. */
export function moduloDe(m) { return m.de || (m.tipo === 'peticion' ? 'requisitos' : m.tipo === 'cambio' ? 'vv' : m.perfil || 'requisitos'); }
export function elementos(m) {
  return [{ ts: m.ts, cuenta: m.cuenta, por: m.por, texto: m.texto, modulo: moduloDe(m), rol: m.rol !== false, tipo: 'mensaje' },
    ...(m.respuesta ? [{ ...m.respuesta, modulo: m.respuesta.perfil || otro(moduloDe(m)), rol: m.respuesta.rol !== false, tipo: 'respuesta' }] : []),
    ...(m.comentarios || []).map(c => ({ ...c, modulo: c.perfil || 'requisitos', rol: c.rol !== false, tipo: 'comentario' }))];
}
/* Última actividad de un hilo (mensaje, respuesta o comentario). */
export function actividad(m) { return elementos(m).reduce((a, b) => String(b.ts) >= String(a.ts) ? b : a); }
/* Novedad para un módulo: lo último que escribió el otro módulo es posterior a lo último que atendió este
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
/* Hilos que esperan respuesta de un perfil: peticiones para V&V, solicitudes de cambio para Requisitos. */
export const pendienteDe = (m, perfil) => !m.respuesta && ((perfil === 'vv' && m.tipo === 'peticion') || (perfil === 'requisitos' && m.tipo === 'cambio'));
/* tipo «peticion» (Requisitos pide un ensayo o análisis para un plan VV), «cambio» (V&V pide cambiar un requisito) o «nota» (conversación libre). */
export async function enviarMensaje(io, P, m) {
  const x = { v: VERSION, uid: nuevoUid('m'), ts: ahora(), ...m };
  await io.escribir(`${rutas(P).mensajes}/${x.uid}.json`, JSON.stringify(x, null, 1)); return x;
}
export async function responder(io, P, uid, r) {
  const x = { v: VERSION, uid, ts: ahora(), ...r };
  await io.escribir(`${rutas(P).mensajes}/${uid}.resp.json`, JSON.stringify(x, null, 1)); return x;
}

// ---------------------------------------------------------------- baselines de Requisitos
export async function leerBaselines(io, P) { return BL.listar(io, await PR.carpetaAlmacen(io, P)); }
export const baselineVigente = BL.vigente;

// ---------------------------------------------------------------- resumen de V&V
export async function leerResumen(io, P) { return await leerJSON(io, rutas(P).resumen); }
export async function escribirResumen(io, P, r) { await io.escribir(rutas(P).resumen, JSON.stringify({ v: VERSION, ...r }, null, 1)); }

// ---------------------------------------------------------------- de Requisitos a V&V
/* Niveles L0/L1/L2 → niveles de requisito de la V del proyecto en V&V (sistema, subsistema, componente). */
export function mapaNiveles(nivelesVV) {
  const expl = (nivelesVV || []).filter(n => n.nivelReq);
  if (expl.length) { const c0 = (nivelesVV || []).map(n => n.req), off = c0.length >= 4 ? 1 : 0; return Object.fromEntries(M.NIVELES.map((l, i) => [l, (expl.find(n => n.nivelReq === l) || {}).req || c0[Math.min(i + off, c0.length - 1)] || l])); }
  const c = (nivelesVV || []).map(n => n.req), off = c.length >= 4 ? 1 : 0;
  return Object.fromEntries(M.NIVELES.map((l, i) => [l, c[Math.min(i + off, c.length - 1)] || l]));
}
const METODO_VV = { T: 'T', A: 'A', I: 'I', D: 'D', S: 'A' };
/* Requisitos del JSON oficial en la forma que usa V&V. Los eliminados y rechazados no se pasan. */
export function requisitosParaVV(doc, nivelesVV) {
  const NV = mapaNiveles(nivelesVV), cfg = M.redaccionDe(doc), out = [];
  for (const r of Object.values(doc.requisitos)) {
    if (r.estado === 'Eliminado' || r.estado === 'Rechazado') continue;
    const s = doc.sistemas[r.sistema], padre = doc.requisitos[r.padre];
    const planes = M.planesDe(doc, r.uid).filter(p => p.estadoVV !== 'Eliminado').map(p => ({ uid: p.uid, metodo: p.metodo, moc: p.moc, fase: p.fase, estrategia: p.estrategia, estadoVV: p.estadoVV }));
    out.push({
      uid: r.uid, id: r.id, alias: r.alias || '', titulo: r.titulo, texto: r.texto, nivel: NV[r.nivel] || r.nivel, nivelReq: r.nivel,
      ss: s ? s.codigo : '', ssNombre: s ? s.nombre : '', ssPadre: s && doc.sistemas[s.padre] ? doc.sistemas[s.padre].codigo : null,
      metodo: METODO_VV[planes[0]?.metodo] || 'T', padre: padre && padre.estado !== 'Eliminado' && padre.estado !== 'Rechazado' ? padre.id : null,
      origen: r.fuenteExterna ? 'Externo: ' + r.fuenteExterna : '', rev: r.rev, estadoReq: r.estado, planes,
      criterios: E.criteriosDe(r, cfg).filter(c => isFinite(c.obj)).map((c, i) => ({ id: 'c' + (i + 1), nombre: c.nombre, unidad: c.unidad, dir: c.dir, obj: c.obj, acc: c.acc, lim: c.lim, fuente: c.fuente }))
    });
  }
  return out.sort((a, b) => M.natural(a.id, b.id));
}
/* Sistemas de Requisitos como subsistemas de V&V (mismo código). */
export function sistemasParaVV(doc) {
  return M.arbolSistemas(doc).map(({ s }) => ({ id: s.codigo, nombre: s.nombre, padre: doc.sistemas[s.padre] ? doc.sistemas[s.padre].codigo : null }));
}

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
