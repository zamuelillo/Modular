/* =====================================================================
   Proyecto de Vértice: una carpeta compartida con una subcarpeta por parte.

     <proyecto>/
       requisitos/   almacén del perfil Requisitos (requisitos.json, bloqueo, historial)
       usuarios/     registro de usuarios y roles de los dos módulos (usuarios.json, bloqueo, historial)
       vv/           datos de V&V (vv/vertice/…, un sobre por elemento) y lo que publica (resumen.json)
       mensajes/     buzón: peticiones, solicitudes de cambio, notas, respuestas y comentarios
       enlaces/      asignaciones actividad ↔ requisito

   Un almacén antiguo con requisitos.json en la raíz del proyecto se sigue abriendo donde está.

   Registro de usuarios: cada persona tiene roles en Requisitos y en V&V. Un superusuario lo controla todo
   (todos los roles de los dos módulos y la gestión de usuarios). El administrador de Requisitos gestiona los
   roles de Requisitos; el Chief Engineer, los de V&V. Las personas «sin acceso» no entran en la aplicación:
   solo figuran en los roles de V&V (firmas, briefings, informes). Quien no tiene rol en un módulo lo ve en
   solo lectura y puede comentar en el buzón. Sin dependencias del DOM.
   ===================================================================== */
import * as M from '../modulos/requisitos/js/modelo.js';
import { IoTauri, IoSimulado, KvIdb, KvMemoria } from './almacen/io.js';
import { Sincronizador, LocalMemoria } from '../modulos/requisitos/js/sync.js';
import { conBloqueo } from './almacen/documento.js';

export const ESTRUCTURA = 2;
export const CARPETA_DEMO = 'demo/UAV-X1';
export const ESCRITORIO = typeof window !== 'undefined' && !!(window.__TAURI__ && window.__TAURI__.core);
export const FORMATO_REG = 'vertice-usuarios';
const REG_F = 'usuarios.json', REG_L = 'usuarios.json.lock';

const limpia = p => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
export const rutas = P => {
  P = limpia(P);
  return { proyecto: P, requisitos: P + '/requisitos', usuarios: P + '/usuarios', registro: P + '/usuarios/' + REG_F, vv: P + '/vv', resumen: P + '/vv/resumen.json', mensajes: P + '/mensajes', enlaces: P + '/enlaces' };
};
async function existe(io, p) { try { return !!(await io.leer(p)); } catch { return false; } }
/* Carpeta del almacén de Requisitos dentro del proyecto (requisitos/, o la raíz si es un almacén antiguo). */
export async function carpetaAlmacen(io, P) {
  const R = rutas(P);
  if (await existe(io, R.requisitos + '/requisitos.json')) return R.requisitos;
  if (await existe(io, R.proyecto + '/requisitos.json')) return R.proyecto;
  return R.requisitos;
}

// ---------------------------------------------------------------- acceso a la carpeta e identidad
export async function abrirIo(ident) {
  if (ESCRITORIO) return new IoTauri();
  let kv; try { kv = new KvIdb(); await kv.keys(''); } catch { kv = new KvMemoria(); }
  return new IoSimulado(kv, { ident: ident || identidadDemo() });
}
/* Usuarios de demostración (navegador). En el escritorio la identidad es la sesión de Windows. */
const du = (u, nombre, nota) => ({ cuenta: 'DEMO\\' + u, usuario: u, dominio: 'DEMO', equipo: 'NAVEGADOR', fuente: 'demostración', nombre, nota });
export const DEMO_USUARIOS = [
  du('ana', 'Ana Ruiz', 'superusuario'), du('luis', 'Luis Gómez', 'autor y validador · Ingeniería de ensayos'), du('eva', 'Eva Martín', 'autoridad competente'),
  du('mcastillo', 'M. Castillo', 'Chief Engineer'), du('lprieto', 'L. Prieto', 'Responsable del ensayo'), du('nferrer', 'N. Ferrer', 'Calidad · Gestor de claves'),
  du('marta', 'Marta Sanz', 'sin roles: solo lectura')];
const K_ID = 'vertice-identidad-demo';
export function identidadDemo() {
  let c = null;
  try { c = new URLSearchParams(location.search).get('usuario'); } catch { }
  try { c = c || localStorage.getItem(K_ID); } catch { }
  return DEMO_USUARIOS.find(u => u.cuenta.toLowerCase() === String(c || '').toLowerCase()) || DEMO_USUARIOS[0];
}
export function fijarIdentidadDemo(cuenta) { try { localStorage.setItem(K_ID, cuenta); } catch { } }
export async function identidad(io) { return ESCRITORIO ? io.identidad() : identidadDemo(); }
/* Proyecto activo: una carpeta de proyecto para los dos módulos. Se elige en la pantalla inicial.
   Escritorio: config.json del equipo (el mismo que usa Requisitos). Navegador: localStorage. */
const K_P = 'vertice-proyecto', K_R = 'vertice-recientes';
async function cfgLocal(io) { try { const l = await io.leer((await io.dirLocal()) + '/config.json'); return l ? JSON.parse(l.texto) : {}; } catch { return {}; } }
export async function carpetaProyecto(io) {
  if (!ESCRITORIO) { try { return localStorage.getItem(K_P) || CARPETA_DEMO; } catch { return CARPETA_DEMO; } }
  return (await cfgLocal(io)).carpeta || '';
}
export async function recientes(io) {
  if (!ESCRITORIO) { try { return JSON.parse(localStorage.getItem(K_R) || '[]'); } catch { return []; } }
  return (await cfgLocal(io)).recientes || [];
}
export async function fijarProyecto(io, P) {
  P = limpia(P); const rec = [P, ...(await recientes(io)).filter(x => x !== P)].slice(0, 8);
  if (!ESCRITORIO) { try { localStorage.setItem(K_P, P); localStorage.setItem(K_R, JSON.stringify(rec)); } catch { } return; }
  const c = await cfgLocal(io); c.carpeta = P; c.recientes = rec; await io.escribir((await io.dirLocal()) + '/config.json', JSON.stringify(c, null, 1));
}
export const mismaCarpeta = (a, b) => limpia(a).toLowerCase() === limpia(b).toLowerCase();
/* Qué hay en una carpeta de proyecto. */
export async function infoProyecto(io, P) {
  const A = await carpetaAlmacen(io, P); let doc = null, R = null;
  try { const l = await io.leer(A + '/requisitos.json'); doc = l ? JSON.parse(l.texto) : null; } catch { }
  try { R = await leerRegistro(io, P); } catch { }
  return { carpeta: limpia(P), almacen: !!doc, registro: R, codigo: R?.proyecto?.codigo || doc?.proyecto?.codigo || '', nombre: R?.proyecto?.nombre || doc?.proyecto?.nombre || '', revision: doc?.revision ?? null };
}
/* Proyectos en la carpeta simulada del navegador. */
export async function listarDemo(io) {
  const out = new Set();
  for (const k of await io.kv.keys('demo/')) { const p = k.split('/'); if (k.endsWith('/usuarios/usuarios.json') || k.endsWith('/requisitos/requisitos.json') || (p.length === 3 && p[2] === 'requisitos.json')) out.add(p[0] + '/' + p[1]); }
  return [...out].sort();
}
/* Proyecto nuevo completo: almacén de Requisitos y registro de usuarios (el creador es superusuario).
   V&V crea su parte (vinculada) la primera vez que se abre con este proyecto activo. */
export async function crearProyecto(io, P, ident, { nombre, codigo, nombreUsuario }) {
  if (!String(nombre || '').trim() || !String(codigo || '').trim()) throw new Error('Indica nombre y código del proyecto');
  const ya = await infoProyecto(io, P); if (ya.almacen || ya.registro) throw new Error('En esa carpeta ya hay un proyecto: ábrelo en lugar de crearlo');
  const A = rutas(P).requisitos, s = new Sincronizador({ io, local: new LocalMemoria(), ident, carpeta: A }); s.programar = () => { };
  await s.crearAlmacen({ nombre: nombre.trim(), codigo: codigo.trim(), nombreUsuario: nombreUsuario || ident.nombre || ident.usuario || ident.cuenta });
  const d = JSON.parse((await io.leer(A + '/requisitos.json')).texto);
  await crearRegistro(io, P, ident, { proyecto: { codigo: codigo.trim(), nombre: nombre.trim() }, almacen: d, nombre: nombreUsuario });
  return infoProyecto(io, P);
}

// ---------------------------------------------------------------- paquete de proyecto completo (.vertice)
/* Un JSON con todos los ficheros de texto del proyecto (Requisitos, usuarios, V&V, mensajes y enlaces),
   cada uno con su SHA-256, y un hash del conjunto. V&V va con sus datos reales (vv/vertice/…, un sobre por
   elemento), sin los conflictos pendientes de cada equipo. La instantánea antigua vv/proyecto.json solo va
   si V&V aún no tiene datos en vv/vertice (proyectos de 1.6 que no se han abierto todavía en Modular). */
export const FORMATO_PAQ = 'vertice-paquete';
const excluir = historial => (r, f) => /\.lock$/.test(f.n) || /^copia-/.test(f.n) || /(^|\/)prueba-concurrencia(\/|$)/.test(r) || r === 'vv/vertice/conflictos' || r.startsWith('vv/vertice/conflictos/') || (!historial && /(^|\/)historial(\/|$)/.test(r));
async function recorrer(io, raiz, rel, out, fuera) {
  for (const f of await io.listar(rel ? raiz + '/' + rel : raiz)) { const r = rel ? rel + '/' + f.n : f.n; if (fuera(r, f)) continue; if (f.d) await recorrer(io, raiz, r, out, fuera); else out.push(r); }
}
export async function exportarPaquete(io, P, ident, { historial = false } = {}) {
  P = limpia(P); const R = await leerRegistro(io, P);
  if (R && !puedeGestionar(R, ident.cuenta, 'req')) throw new Error('Exportan el proyecto completo el superusuario y el administrador de Requisitos');
  let rs = []; await recorrer(io, P, '', rs, excluir(historial));
  if (rs.some(r => r.startsWith('vv/vertice/proyectos/'))) rs = rs.filter(r => r !== 'vv/proyecto.json');
  const ficheros = [];
  for (const r of rs.sort()) { const l = await io.leer(P + '/' + r); if (l) ficheros.push({ ruta: r, sha256: await M.sha256(l.texto), texto: l.texto }); }
  const inf = await infoProyecto(io, P);
  const paq = { formato: FORMATO_PAQ, version: 1, creado: M.ahora(), por: { cuenta: ident.cuenta, nombre: nombreDe(R, ident.cuenta, ident.nombre) }, proyecto: { codigo: inf.codigo, nombre: inf.nombre }, opciones: { historial }, ficheros };
  paq.hash = await M.sha256(M.canon(ficheros.map(f => [f.ruta, f.sha256])));
  return paq;
}
/* Comprueba un paquete antes de importarlo: formato, hashes, registro de usuarios íntegro y almacén de Requisitos. */
export async function comprobarPaquete(paq) {
  const problemas = []; if (!paq || paq.formato !== FORMATO_PAQ) return { ok: false, problemas: ['No es un paquete de proyecto de Vértice (.vertice)'] };
  for (const f of paq.ficheros || []) if (await M.sha256(f.texto) !== f.sha256) problemas.push(`${f.ruta}: su contenido no coincide con su hash`);
  if (paq.hash !== await M.sha256(M.canon((paq.ficheros || []).map(f => [f.ruta, f.sha256])))) problemas.push('La lista de ficheros no coincide con el hash del paquete');
  const by = r => (paq.ficheros || []).find(f => f.ruta === r), jr = f => { try { return JSON.parse(f.texto); } catch { return null; } };
  const fr = by('requisitos/requisitos.json') || by('requisitos.json'), fu = by('usuarios/usuarios.json');
  const doc = fr && jr(fr); if (!doc || doc.formato !== M.FORMATO) problemas.push('Falta el almacén de Requisitos (requisitos.json)');
  let R = null; if (fu) { R = jr(fu); if (!R || R.formato !== FORMATO_REG) problemas.push('El registro de usuarios no es válido'); else { const v = await verificarRegistro(normalizar(R)); if (!v.ok) problemas.push('Registro de usuarios: ' + v.problemas.join('; ')); } }
  const cuenta = p => (paq.ficheros || []).filter(f => f.ruta.startsWith(p)).length;
  return { ok: !problemas.length, problemas, doc, R, resumen: { ficheros: (paq.ficheros || []).length, requisitos: doc ? Object.values(doc.requisitos || {}).filter(r => r.estado !== 'Eliminado').length : 0, usuarios: R ? Object.keys(R.usuarios).length : 0, vv: !!by('vv/proyecto.json') || cuenta('vv/vertice/proyectos/') > 0, mensajes: cuenta('mensajes/'), enlaces: cuenta('enlaces/'), baselines: cuenta('requisitos/baselines/') } };
}
/* Importa en una carpeta vacía o, si es un superusuario del proyecto que ya hay, la reemplaza
   (antes copia lo que había en <carpeta>-copia-<fecha>). */
export async function importarPaquete(io, P, ident, paq, { reemplazar = false } = {}) {
  P = limpia(P); const c = await comprobarPaquete(paq); if (!c.ok) throw new Error(c.problemas.join('; '));
  const ya = await infoProyecto(io, P); let copia = null; const rev = { req: 0, usu: 0 };
  if (ya.almacen || ya.registro) {
    if (!reemplazar) throw new Error('En esa carpeta ya hay un proyecto');
    if (!ya.registro || !esSuper(ya.registro, ident.cuenta)) throw new Error('Solo un superusuario del proyecto que hay en la carpeta puede reemplazarlo');
    const todos = []; await recorrer(io, P, '', todos, (r, f) => /\.lock$/.test(f.n));
    copia = P + '-copia-' + M.ahora().slice(0, 19).replace(/[-:T]/g, '');
    for (const r of todos) { const l = await io.leer(P + '/' + r); if (l) await io.escribir(copia + '/' + r, l.texto); }
    rev.req = ya.revision || 0; rev.usu = ya.registro.revision || 0;
    const nuevos = new Set(paq.ficheros.map(f => f.ruta));
    for (const r of todos) if (!nuevos.has(r) && io.borrar) await io.borrar(P + '/' + r);
  }
  const t = M.ahora();
  for (const f of paq.ficheros) {
    let texto = f.texto;
    const ajusta = (k, base) => { const o = JSON.parse(texto); o.revision = Math.max(o.revision || 0, base) + (base ? 1 : 0); texto = JSON.stringify(o, null, 1); };
    if (rev.req && /(^|\/)requisitos\.json$/.test(f.ruta) && !f.ruta.includes('historial')) ajusta('req', rev.req);
    if (rev.usu && f.ruta === 'usuarios/usuarios.json') ajusta('usu', rev.usu);
    if (f.ruta === 'vv/proyecto.json') { const o = JSON.parse(texto); o.importado = t; texto = JSON.stringify(o); }
    await io.escribir(P + '/' + f.ruta, texto);
  }
  return { copia, resumen: c.resumen };
}

// ---------------------------------------------------------------- roles
export const ROLES_REQ = M.ROLES;
export const ROLES_VV_DEF = [['chief', 'Chief Engineer'], ['resp', 'Responsable del ensayo'], ['ing', 'Ingeniería de ensayos'], ['vv', 'Jefatura de V&V (aprobación)'],
  ['dir', 'Director de ensayo en vuelo'], ['pil', 'Piloto'], ['insp', 'Inspección de mantenimiento'], ['seg', 'Seguridad de vuelo'], ['tlm', 'Telemetría'],
  ['rev', 'Revisión independiente'], ['cal', 'Calidad'], ['claves', 'Gestor de claves']].map(([id, nombre]) => ({ id, nombre }));
/* Quién atiende peticiones de verificación en V&V (crear o asignar actividades). */
export const ROLES_VV_ATIENDEN = ['chief', 'resp', 'ing', 'vv'];
export const catalogoVV = R => (R?.catalogoVV?.length ? R.catalogoVV : ROLES_VV_DEF);
export const nombreRolVV = (R, id) => (catalogoVV(R).find(r => r.id === id) || { nombre: id }).nombre;

const bajo = s => String(s || '').trim().toLowerCase();
export const usuarioDe = (R, cuenta) => (R && cuenta ? Object.values(R.usuarios).find(u => u.cuenta && bajo(u.cuenta) === bajo(cuenta)) : null) || null;
export const vigente = u => !!(u && u.activo && u.acceso);
export const esSuper = (R, cuenta) => { const u = usuarioDe(R, cuenta); return vigente(u) && !!u.super; };
export function rolesReq(R, cuenta) {
  const u = usuarioDe(R, cuenta); if (!vigente(u)) return [];
  return u.super ? Object.keys(ROLES_REQ) : (u.req || []).filter(x => ROLES_REQ[x]);
}
export function rolesVV(R, cuenta) {
  const u = usuarioDe(R, cuenta); if (!vigente(u)) return [];
  return u.super ? catalogoVV(R).map(r => r.id) : (u.vv || []).slice();
}
/* ambito: 'req' (roles de Requisitos), 'vv' (roles de V&V) o 'todo' (altas, acceso, superusuarios). */
export function puedeGestionar(R, cuenta, ambito) {
  const u = usuarioDe(R, cuenta); if (!vigente(u)) return false;
  if (u.super) return true;
  if (ambito === 'req') return (u.req || []).includes('admin');
  if (ambito === 'vv') return (u.vv || []).includes('chief');
  if (ambito === 'alta') return (u.req || []).includes('admin') || (u.vv || []).includes('chief');
  return false;
}
export const resumenRoles = (R, u) => [u.super ? 'Superusuario' : '', ...(u.req || []).map(r => ROLES_REQ[r] || r), ...(u.vv || []).map(r => nombreRolVV(R, r))].filter(Boolean);

// ---------------------------------------------------------------- registro
export function registroVacio(proyecto = {}) {
  return { formato: FORMATO_REG, version: 1, revision: 0, creado: M.ahora(), actualizado: M.ahora(), publicadoPor: null, proyecto: { codigo: proyecto.codigo || '', nombre: proyecto.nombre || '' },
    vvAdoptado: false, catalogoVV: [], usuarios: {}, registro: [] };
}
export function normalizar(d) {
  d.usuarios = d.usuarios || {}; d.registro = d.registro || []; d.catalogoVV = d.catalogoVV || [];
  for (const u of Object.values(d.usuarios)) { u.req = u.req || []; u.vv = u.vv || []; u.acceso = u.acceso !== false; u.activo = u.activo !== false; u.super = !!u.super; }
  return d;
}
export async function leerRegistro(io, P) {
  const l = await io.leer(rutas(P).registro); if (!l) return null;
  const d = JSON.parse(l.texto); return d && d.formato === FORMATO_REG ? normalizar(d) : null;
}
const slug = s => bajo(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'persona';
const foto = u => ({ cuenta: u.cuenta || null, nombre: u.nombre, acceso: u.acceso, activo: u.activo, super: u.super, req: [...u.req].sort(), vv: [...u.vv].sort() });

/* Cambia el registro con bloqueo y publicación condicionada (como el almacén de Requisitos).
   cambio(R) modifica R y devuelve los eventos [{tipo, objetivo, detalle}]; si lanza un error no se publica nada. */
export async function modificarRegistro(io, P, ident, cambio, { crear = false } = {}) {
  const R0 = rutas(P), dir = R0.usuarios;
  if (crear) { try { await io.escribir(dir + '/LEEME.txt', 'Registro de usuarios y roles del proyecto Vértice. No edites usuarios.json a mano: usa la aplicación.\r\n'); } catch { } }
  return conBloqueo(io, dir, REG_L, ident, async token => {
    const l = await io.leer(R0.registro); let R = l ? normalizar(JSON.parse(l.texto)) : null;
    if (!R && !crear) throw new Error('El proyecto todavía no tiene registro de usuarios');
    if (R && crear) throw new Error('El proyecto ya tiene registro de usuarios');
    const anterior = R ? R.revision : 0; if (!R) R = registroVacio();
    const eventos = [].concat(await cambio(R) || []).filter(Boolean);
    if (!eventos.length) return R;
    comprobar(R);
    const t = M.ahora();
    for (const e of eventos) R.registro.push({ n: (R.registro.at(-1)?.n || 0) + 1, uid: M.uid('g'), fecha: t, cuenta: ident.cuenta, ...e, datos: e.objetivo && R.usuarios[e.objetivo] ? foto(R.usuarios[e.objetivo]) : e.datos ?? null });
    await sellar(R);
    R.revision = anterior + 1; R.actualizado = t; R.publicadoPor = { cuenta: ident.cuenta, equipo: ident.equipo || '', fecha: t, sello: token + ':' + M.uid('p') };
    await io.publicar(dir, REG_F, REG_L, token, anterior, JSON.stringify(R, null, 1), 50);
    return R;
  }, { mensaje: tit => `El registro de usuarios está ocupado por ${tit?.cuenta || 'otro equipo'}; inténtalo de nuevo` });
}
/* Reglas que el registro cumple siempre. */
export function comprobar(R) {
  const us = Object.values(R.usuarios), nombres = new Map(), cuentas = new Map();
  for (const u of us) {
    if (!String(u.nombre || '').trim()) throw new Error('Cada usuario necesita un nombre');
    const n = bajo(u.nombre); if (nombres.has(n)) throw new Error(`Ya hay otra persona llamada «${u.nombre}»: los nombres identifican a las personas en las firmas y deben ser únicos`); nombres.set(n, u);
    if (u.acceso) {
      if (!/^[^\\\s]+\\[^\\\s]+$|^[^@\s]+@[^@\s]+$/.test(u.cuenta || '')) throw new Error(`${u.nombre}: escribe la cuenta como DOMINIO\\usuario (o márcalo «sin acceso»)`);
      const c = bajo(u.cuenta); if (cuentas.has(c)) throw new Error(`La cuenta ${u.cuenta} ya es de ${cuentas.get(c).nombre}`); cuentas.set(c, u);
    }
    if (u.super && !u.acceso) throw new Error(`${u.nombre}: un superusuario necesita acceso a la aplicación`);
    u.req = [...new Set(u.req)].filter(r => ROLES_REQ[r]); u.vv = [...new Set(u.vv)];
    if (!u.acceso) u.req = [];
  }
  if (!us.some(u => u.super && u.activo && u.acceso)) throw new Error('Debe quedar al menos un superusuario activo');
}
export async function sellar(R) {
  let prev = '';
  for (const e of R.registro) { if (!e.hash) { e.prev = prev; const { hash: _h, ...sin } = e; e.hash = await M.sha256(prev + M.canon(sin)); } prev = e.hash; }
  return R;
}
/* Cadena íntegra y usuarios iguales a lo último registrado de cada uno. */
export async function verificarRegistro(R) {
  const problemas = [], ultimo = {}; let prev = '';
  for (const e of R.registro) {
    const { hash, ...sin } = e;
    if (e.prev !== prev) problemas.push(`Entrada ${e.n}: el enlace con la anterior no coincide`);
    if (hash !== await M.sha256((e.prev ?? '') + M.canon(sin))) problemas.push(`Entrada ${e.n} (${e.tipo}): su contenido se ha modificado`);
    prev = hash; if (e.objetivo) ultimo[e.objetivo] = e.datos;
  }
  for (const [k, u] of Object.entries(R.usuarios)) if (!M.igual(ultimo[k] ?? null, foto(u))) problemas.push(`${u.nombre}: no coincide con lo registrado`);
  for (const k of Object.keys(ultimo)) if (ultimo[k] && !R.usuarios[k]) problemas.push(`Falta ${ultimo[k].nombre}, que tiene alta registrada`);
  return { ok: !problemas.length, problemas };
}

/* Alta o cambio de un usuario. Lo que cada gestor puede tocar:
   superusuario: todo · administrador de Requisitos: roles de Requisitos · Chief Engineer: roles de V&V.
   Los dos últimos pueden dar de alta personas (con roles de su módulo). */
export function guardarUsuario(R, actor, datos) {
  const sup = esSuper(R, actor), gReq = puedeGestionar(R, actor, 'req'), gVV = puedeGestionar(R, actor, 'vv');
  if (!sup && !gReq && !gVV) throw new Error('Solo un superusuario, el administrador de Requisitos o el Chief Engineer gestionan usuarios');
  const cur = datos.clave ? R.usuarios[datos.clave] : null;
  if (datos.clave && !cur) throw new Error('El usuario ya no existe');
  const n = cur ? M.clone(cur) : { clave: '', cuenta: null, nombre: '', acceso: true, activo: true, super: false, req: [], vv: [], alta: M.ahora() };
  const cambia = k => datos[k] !== undefined && !M.igual(datos[k], n[k]);
  const general = ['cuenta', 'nombre', 'acceso', 'activo', 'super'].filter(cambia);
  if (cur && general.length && !sup) throw new Error(`Solo un superusuario cambia ${general.join(', ')} de un usuario existente`);
  if (!cur && cambia('super') && !sup) throw new Error('Solo un superusuario nombra superusuarios');
  if (cambia('req') && !gReq) throw new Error('Los roles de Requisitos los asigna el administrador de Requisitos o un superusuario');
  if (cambia('vv') && !gVV) throw new Error('Los roles de V&V los asigna el Chief Engineer o un superusuario');
  for (const k of ['cuenta', 'nombre', 'acceso', 'activo', 'super', 'req', 'vv']) if (datos[k] !== undefined) n[k] = M.clone(datos[k]);
  n.nombre = String(n.nombre || '').trim(); n.cuenta = n.acceso ? String(n.cuenta || '').trim() : (n.cuenta ? String(n.cuenta).trim() : null);
  if (!cur) { n.clave = n.acceso && n.cuenta ? 'c:' + bajo(n.cuenta) : 'p:' + slug(n.nombre); let k = n.clave, i = 2; while (R.usuarios[k]) k = n.clave + '-' + i++; n.clave = k; }
  n.ver = (cur?.ver || 0) + 1; R.usuarios[n.clave] = n;
  const det = cur ? [general.length ? 'cambia ' + general.join(', ') : '', cambia('req') || !M.igual(cur.req, n.req) ? 'roles de Requisitos' : '', !M.igual(cur.vv, n.vv) ? 'roles de V&V' : ''].filter(Boolean).join('; ') : 'Alta' + (n.acceso ? '' : ' (sin acceso)');
  return [{ tipo: cur ? 'cambio' : 'alta', objetivo: n.clave, detalle: det || 'Sin cambios' }];
}
/* Crea el registro: el creador es el primer superusuario; los usuarios del almacén de Requisitos conservan sus roles. */
export function crearRegistro(io, P, ident, { proyecto = {}, almacen = null, nombre } = {}) {
  return modificarRegistro(io, P, ident, R => {
    R.proyecto = { codigo: proyecto.codigo || '', nombre: proyecto.nombre || '' };
    const ev = [];
    for (const u of Object.values(almacen?.usuarios || {})) {
      const clave = 'c:' + bajo(u.cuenta);
      R.usuarios[clave] = { clave, cuenta: u.cuenta, nombre: u.nombre || u.cuenta, acceso: true, activo: u.activo !== false, super: false, req: (u.roles || []).filter(r => ROLES_REQ[r]), vv: [], alta: u.alta || M.ahora(), ver: 1 };
      ev.push({ tipo: 'alta', objetivo: clave, detalle: 'Desde el almacén de Requisitos' });
    }
    let yo = usuarioDe(R, ident.cuenta);
    if (!yo) { const clave = 'c:' + bajo(ident.cuenta); yo = R.usuarios[clave] = { clave, cuenta: ident.cuenta, nombre: nombre || ident.nombre || ident.usuario || ident.cuenta, acceso: true, activo: true, super: false, req: [], vv: [], alta: M.ahora(), ver: 1 }; ev.push({ tipo: 'alta', objetivo: clave, detalle: 'Creador del registro' }); }
    yo.super = true; yo.activo = true;
    ev.push({ tipo: 'cambio', objetivo: yo.clave, detalle: 'Primer superusuario (creación del registro)' });
    return ev;
  }, { crear: true });
}
/* Adopta los roles que tenía V&V (por nombre de persona). Las personas que no están se dan de alta «sin acceso».
   Desde entonces los roles de V&V se gestionan aquí y V&V los toma del registro. */
export function adoptarRolesVV(R, actor, roles) {
  if (!puedeGestionar(R, actor, 'vv')) throw new Error('Solo un superusuario o el Chief Engineer adoptan los roles de V&V');
  const ev = [], porNombre = new Map(Object.values(R.usuarios).map(u => [bajo(u.nombre), u]));
  R.catalogoVV = roles.map(r => ({ id: r.id, nombre: r.nombre }));
  for (const r of roles) for (const p of r.personas || []) {
    let u = porNombre.get(bajo(p));
    if (!u) { let k = 'p:' + slug(p), i = 2; while (R.usuarios[k]) k = 'p:' + slug(p) + '-' + i++; u = R.usuarios[k] = { clave: k, cuenta: null, nombre: p.trim(), acceso: false, activo: true, super: false, req: [], vv: [], alta: M.ahora(), ver: 1 }; porNombre.set(bajo(p), u); ev.push({ tipo: 'alta', objetivo: k, detalle: 'Persona de V&V (sin acceso)' }); }
    if (!u.vv.includes(r.id)) { u.vv.push(r.id); u.ver = (u.ver || 0) + 1; if (!ev.some(e => e.objetivo === u.clave)) ev.push({ tipo: 'cambio', objetivo: u.clave, detalle: 'Roles de V&V adoptados' }); }
  }
  R.vvAdoptado = true;
  ev.push({ tipo: 'adopcion', objetivo: null, detalle: `Roles de V&V adoptados (${roles.length} roles)`, datos: R.catalogoVV });
  return ev;
}
/* Personas de cada rol de V&V según el registro (incluidas las «sin acceso»), por nombre. */
export function personasVV(R) {
  const out = {}; for (const r of catalogoVV(R)) out[r.id] = [];
  for (const u of Object.values(R.usuarios)) if (u.activo) for (const id of u.vv) (out[id] = out[id] || []).push(u.nombre);
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.localeCompare(b, 'es'));
  return out;
}
export const nombreDe = (R, cuenta, defecto) => usuarioDe(R, cuenta)?.nombre || defecto || cuenta;

// ---------------------------------------------------------------- demostración
/* Roles del proyecto de ejemplo de V&V, con sus personas. */
const VV_DEMO = { chief: ['M. Castillo'], resp: ['L. Prieto', 'M. Ortega', 'R. Gil', 'A. Vidal'], ing: ['M. Ortega', 'L. Prieto', 'A. Vidal', 'Luis Gómez'], vv: ['C. Navarro'], dir: ['J. Herrera'],
  pil: ['P. Soler', 'I. Ramos'], insp: ['D. Molina'], seg: ['E. Castro'], tlm: ['R. Gil', 'F. Lozano'], rev: ['T. Benítez', 'C. Navarro'], cal: ['N. Ferrer'], claves: ['N. Ferrer'] };
const REQ_DEMO = { 'DEMO\\ana': ['admin', 'autor', 'validador'], 'DEMO\\luis': ['autor', 'validador'], 'DEMO\\eva': ['autoridad'] };
export function crearRegistroDemo(io, P) {
  const [ana] = DEMO_USUARIOS;
  return modificarRegistro(io, P, ana, R => {
    R.proyecto = { codigo: 'UAV-X1', nombre: 'UAV-X1 · Prototipo de inspección' }; R.catalogoVV = M.clone(ROLES_VV_DEF); R.vvAdoptado = true;
    const ev = [], porNombre = new Map();
    for (const d of DEMO_USUARIOS) { const k = 'c:' + bajo(d.cuenta); porNombre.set(d.nombre, R.usuarios[k] = { clave: k, cuenta: d.cuenta, nombre: d.nombre, acceso: true, activo: true, super: d === ana, req: REQ_DEMO[d.cuenta] || [], vv: [], alta: M.ahora(), ver: 1 }); }
    for (const [rol, ps] of Object.entries(VV_DEMO)) for (const p of ps) {
      let u = porNombre.get(p); if (!u) { const k = 'p:' + slug(p); porNombre.set(p, u = R.usuarios[k] = { clave: k, cuenta: null, nombre: p, acceso: false, activo: true, super: false, req: [], vv: [], alta: M.ahora(), ver: 1 }); }
      u.vv.push(rol);
    }
    for (const u of Object.values(R.usuarios)) ev.push({ tipo: 'alta', objetivo: u.clave, detalle: 'Proyecto de ejemplo' + (u.super ? ' · superusuario' : '') });
    return ev;
  }, { crear: true });
}
/* En el navegador: crea el proyecto de ejemplo (requisitos y registro) si falta alguna parte. */
export async function asegurarDemo(io, P = CARPETA_DEMO, { cualquiera = false } = {}) {
  if (ESCRITORIO || (!cualquiera && limpia(P) !== CARPETA_DEMO)) return false; let hecho = false;
  const A = await carpetaAlmacen(io, P);
  if (!await existe(io, A + '/requisitos.json')) { const { sembrarDemo } = await import('../modulos/requisitos/js/demo.js'); await sembrarDemo(io, A, DEMO_USUARIOS.slice(0, 3)); hecho = true; }
  if (!await existe(io, rutas(P).registro)) { await crearRegistroDemo(io, P); hecho = true; }
  return hecho;
}
