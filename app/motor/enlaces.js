/* =====================================================================
   Enlaces entre objetos de módulos distintos (trazas), en la carpeta del proyecto:
     enlaces/<uid>.json           el enlace; lo crea cualquier módulo
     enlaces/<uid>.baja.json      su retirada (fichero aparte: nadie sobrescribe a nadie)
   Los objetos se nombran con el prefijo de traza de su módulo (manifiesto): «req:EPS-L1-001», «vv:ACT-12».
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

// ---------------------------------------------------------------- enlaces
/* Lee los ficheros en paralelo, por lotes (en una carpeta sincronizada, uno a uno es lento con miles de enlaces). */
const LOTE = 32;
async function leerTodos(io, dir, nombres) {
  const out = [];
  for (let i = 0; i < nombres.length; i += LOTE) out.push(...await Promise.all(nombres.slice(i, i + LOTE).map(n => leerJSON(io, `${dir}/${n}`))));
  return out;
}
export async function leerEnlaces(io, P) {
  const dir = rutas(P).enlaces, fs = (await listar(io, dir)).map(f => f.n), bajas = new Map(), out = [];
  for (const b of await leerTodos(io, dir, fs.filter(n => n.endsWith('.baja.json')))) if (b) bajas.set(b.uid, b);
  for (const e of await leerTodos(io, dir, fs.filter(n => n.endsWith('.json') && !n.endsWith('.baja.json')))) if (e?.uid) out.push({ ...e, baja: bajas.get(e.uid) || null, activo: !bajas.has(e.uid) });
  return out.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
}
/* Enlace entre dos objetos: de y a con el prefijo de su módulo («vv:ACT-12» → «req:EPS-L1-001»). Los módulos
   pueden añadir sus propios campos (V&V y Requisitos: ensayo, requisito, requisitoId y plan) y el motor los guarda tal cual. */
export async function crearEnlace(io, P, { de = null, a = null, por, cuenta = '', perfil, motivo = '', ...campos }) {
  const e = { v: VERSION, uid: nuevoUid('l'), ...campos, de, a, por, cuenta, perfil, motivo, ts: ahora() };
  await io.escribir(`${rutas(P).enlaces}/${e.uid}.json`, JSON.stringify(e, null, 1)); return e;
}
export async function retirarEnlace(io, P, uid, { por, cuenta = '', perfil, motivo = '' }) {
  const b = { v: VERSION, uid, por, cuenta, perfil, motivo, ts: ahora() };
  await io.escribir(`${rutas(P).enlaces}/${uid}.baja.json`, JSON.stringify(b, null, 1)); return b;
}
export const activos = enlaces => enlaces.filter(e => e.activo);
/* Traza genérica entre dos objetos de módulos declarados (de y a con prefijo: «plan:T-12», «cal:Q-3»…).
   versiones: { ref: versión } de los objetos al enlazarlos (p. ej. la revisión del requisito), para avisar si cambian. */
export async function crearTraza(io, P, { de, a, por, cuenta = '', perfil, motivo = '', versiones = null }) {
  for (const r of [de, a]) if (!MOD.leerRef(r)) throw new Error(`Referencia no válida: ${r} (debe empezar por el prefijo de un módulo)`);
  return crearEnlace(io, P, { de, a, por, cuenta, perfil, motivo, ...(versiones ? { versiones } : {}) });
}
/* La traza se ha revisado tras un cambio del otro objeto: se retira y se vuelve a crear con las versiones actuales. */
export async function revisarTraza(io, P, uid, { de, a, versiones, por, cuenta = '', perfil, motivo }) {
  await retirarEnlace(io, P, uid, { por, cuenta, perfil, motivo: motivo || 'Revisada tras un cambio del objeto enlazado' });
  return crearTraza(io, P, { de, a, por, cuenta, perfil, motivo: 'Revisada', versiones });
}
/* Un objeto cambia de nombre (p. ej. el código de un nodo de la PBS: «plan:C1» → «plan:CMP-01»): cada enlace activo que lo
   nombra se retira y se vuelve a crear igual (sus campos y versiones) con la referencia nueva. Idempotente. Devuelve cuántos cambió. */
export async function renombrarRef(io, P, viejo, nuevo, { por, cuenta = '', perfil }) {
  if (!viejo || !nuevo || viejo === nuevo) return 0;
  const motivo = `Código de nodo cambiado ${viejo} → ${nuevo}`, cambia = r => r === viejo ? nuevo : r;
  let n = 0;
  const vivos = activos(await leerEnlaces(io, P)), ya = new Set(vivos.map(e => e.de + '\u0001' + e.a));   // si se cortó a medias, la nueva ya está: solo se retira la vieja
  for (const e of vivos.filter(e => e.de === viejo || e.a === viejo)) {
    const { v, uid, ts, motivo: _m, baja, activo, de, a, versiones, ...campos } = e;   // conserva quién la creó (por, cuenta, perfil); la baja es de quien cambia el código
    const vs = versiones ? Object.fromEntries(Object.entries(versiones).map(([k, x]) => [cambia(k), x])) : null, clave = cambia(de) + '\u0001' + cambia(a);
    if (!ya.has(clave)) { await crearEnlace(io, P, { ...campos, de: cambia(de), a: cambia(a), motivo, ...(vs ? { versiones: vs } : {}) }); ya.add(clave); }
    await retirarEnlace(io, P, uid, { por, cuenta, perfil, motivo });
    n++;
  }
  return n;
}
/* Cuántos enlaces activos nombran ref, por prefijo del módulo del otro extremo: { total, porModulo: { req: 2, cal: 1 } }. */
export function contarRef(enlaces, ref) {
  const porModulo = {}; let total = 0;
  for (const e of activos(enlaces || [])) {
    const otro = e.de === ref ? e.a : e.a === ref ? e.de : null; if (otro == null) continue;
    const p = String(otro).split(':')[0]; porModulo[p] = (porModulo[p] || 0) + 1; total++;
  }
  return { total, porModulo };
}
/* ¿Ha cambiado el otro objeto desde que se enlazó? versionActual: la que da ahora su módulo. */
export const trazaCambiada = (t, versionActual) => versionActual != null && t.versiones?.[t.otro] != null && String(t.versiones[t.otro]) !== String(versionActual);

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


/* Trazas de un objeto con los módulos indicados: [{ uid, otro, de, a, por, ts, motivo }] (solo activas, sin repetir). */
export function trazasDe(enlaces, ref, modulos = null) {
  const out = [], vistos = new Set();
  for (const e of enlaces) {
    if (!e.activo || (e.de !== ref && e.a !== ref)) continue;
    const otro = e.de === ref ? e.a : e.de, x = MOD.leerRef(otro);
    if (!x || (modulos && !modulos.includes(x.modulo)) || vistos.has(otro)) continue;
    vistos.add(otro); out.push({ uid: e.uid, otro, modulo: x.modulo, de: e.de, a: e.a, por: e.por, ts: e.ts, motivo: e.motivo, versiones: e.versiones || null });
  }
  return out;
}
/* Trazas de ejemplo (proyecto de demostración): crea las que falten; si alguien retiró una, no se vuelve a crear. */
export async function sembrarTrazas(io, P, pares, { por, cuenta = '', perfil }) {
  const ya = await leerEnlaces(io, P), hay = (de, a) => ya.some(e => (e.de === de && e.a === a) || (e.de === a && e.a === de));
  let n = 0; for (const [de, a] of pares) if (!hay(de, a)) { await crearEnlace(io, P, { de, a, por, cuenta, perfil, motivo: 'Ejemplo de la demostración' }); n++; }
  return n;
}
