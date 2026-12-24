/* =====================================================================
   Proyecto de Vértice: una carpeta compartida con una subcarpeta por módulo, más lo común.

     <proyecto>/
       proyecto.json ficha del proyecto: código y nombre (los gobierna el motor; los módulos solo los leen)
       usuarios/     registro de usuarios y roles de todos los módulos (usuarios.json, bloqueo, historial)
       mensajes/     buzón entre módulos: mensajes de los tipos que declaran, notas, respuestas y comentarios
       enlaces/      trazas entre objetos de módulos distintos
       <datos>/      la carpeta de cada módulo, según su manifiesto (requisitos/, vv/…)

   Lo que el motor sabe de cada módulo sale de su manifiesto (motor/modulos.js); lo que solo sabe hacer el
   módulo (crear su parte, la demo, comprobar su parte del paquete) lo hacen sus ganchos.

   Registro de usuarios: cada persona tiene roles en cada módulo (u[clave del módulo]). Un superusuario lo
   controla todo (todos los roles y la gestión de usuarios). Cada módulo declara qué rol gestiona sus roles.
   Las personas «sin acceso» no entran en la aplicación: solo figuran en los roles de los módulos que lo
   admiten (V&V: firmas, briefings, informes). Quien no tiene rol en un módulo lo ve en solo lectura y puede
   comentar en el buzón. Sin dependencias del DOM.
   ===================================================================== */
import { rutaSegura, celdaCsv, celdaLeida } from './seguridad.js';
import * as M from './util.js';
import * as MOD from './modulos.js';
import { VERSION_VERTICE } from './version.js';
import { IoTauri, IoSimulado, KvIdb, KvMemoria } from './almacen/io.js';
import { escribirDirecto } from './almacen/directo.js';

export const ESTRUCTURA = 2;
export const CARPETA_DEMO = 'demo/UAV-X1';
export const ESCRITORIO = typeof window !== 'undefined' && !!(window.__TAURI__ && window.__TAURI__.core);
export const FORMATO_REG = 'vertice-usuarios';
const REG_F = 'usuarios.json', REG_L = 'usuarios.json.lock';
export const FORMATO_FICHA = 'vertice-proyecto';
const FICHA_F = 'proyecto.json', FICHA_L = 'proyecto.json.lock';

const limpia = p => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
export const rutas = P => {
  P = limpia(P);
  const r = { proyecto: P, ficha: P + '/' + FICHA_F, usuarios: P + '/usuarios', registro: P + '/usuarios/' + REG_F, mensajes: P + '/mensajes', enlaces: P + '/enlaces' };
  for (const m of MOD.modulos()) r[m.id] = MOD.carpetaDatos(P, m.id);
  return r;
};
async function existe(io, p) { try { return !!(await io.leer(p)); } catch { return false; } }
// ---------------------------------------------------------------- acceso a la carpeta e identidad
export async function abrirIo(ident) {
  if (ESCRITORIO) return new IoTauri();
  let kv; try { kv = new KvIdb(); await kv.keys(''); } catch { kv = new KvMemoria(); }
  return new IoSimulado(kv, { ident: ident || identidadDemo() });
}
/* Usuarios de demostración (navegador). En el escritorio la identidad es la sesión de Windows. */
const du = (u, nombre, nota) => ({ cuenta: 'DEMO\\' + u, usuario: u, dominio: 'DEMO', equipo: 'NAVEGADOR', fuente: 'demostración', nombre, nota });
export const DEMO_USUARIOS = [
  du('ana', 'Ana Ruiz', 'superusuario'), du('luis', 'Luis Gómez', 'técnico y revisor de Requisitos · técnico de V&V'), du('eva', 'Eva Martín', 'responsable de Requisitos'),
  du('mcastillo', 'M. Castillo', 'administrador y responsable de V&V (Chief Engineer)'), du('lprieto', 'L. Prieto', 'técnico de V&V (Responsable del ensayo)'), du('nferrer', 'N. Ferrer', 'revisor de V&V (Calidad, Gestor de claves)'),
  du('marta', 'Marta Sanz', 'sin roles: solo lectura en todos los módulos')];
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
  const P = (await cfgLocal(io)).carpeta || '';
  if (P && !pedidas.has(P)) { pedidas.add(P); await io.autorizar?.(P).catch(() => false); }   // proyecto de una versión anterior: se confirma una vez
  return P;
}
const pedidas = new Set();
/* Recientes: [{ carpeta, nombre, codigo }] (las versiones anteriores guardaban solo la carpeta). */
const N_RECIENTES = 10;
const normRec = x => typeof x === 'string' ? { carpeta: x, nombre: '', codigo: '' } : { carpeta: x?.carpeta || '', nombre: x?.nombre || '', codigo: x?.codigo || '' };
export async function recientes(io) {
  let l;
  if (!ESCRITORIO) { try { l = JSON.parse(localStorage.getItem(K_R) || '[]'); } catch { l = []; } }
  else l = (await cfgLocal(io)).recientes || [];
  return (Array.isArray(l) ? l : []).map(normRec).filter(x => x.carpeta);
}
async function guardarRecientes(io, rec, P) {
  if (!ESCRITORIO) { try { if (P) localStorage.setItem(K_P, P); localStorage.setItem(K_R, JSON.stringify(rec)); } catch { } return; }
  const c = await cfgLocal(io); if (P) c.carpeta = P; c.recientes = rec; await io.escribir((await io.dirLocal()) + '/config.json', JSON.stringify(c, null, 1));
}
/* Fija el proyecto activo y lo pone el primero de los recientes (con su nombre y código, si se conocen). */
export async function fijarProyecto(io, P, { nombre, codigo } = {}) {
  P = limpia(P);
  if (ESCRITORIO && io.autorizar && !(await io.autorizar(P))) throw new Error('Sin acceso a la carpeta del proyecto: ' + P);
  const ant = await recientes(io), prev = ant.find(x => mismaCarpeta(x.carpeta, P));
  const rec = [{ carpeta: P, nombre: nombre ?? prev?.nombre ?? '', codigo: codigo ?? prev?.codigo ?? '' }, ...ant.filter(x => !mismaCarpeta(x.carpeta, P))].slice(0, N_RECIENTES);
  await guardarRecientes(io, rec, P);
}
export async function quitarReciente(io, carpeta) { await guardarRecientes(io, (await recientes(io)).filter(x => !mismaCarpeta(x.carpeta, carpeta))); }
export const mismaCarpeta = (a, b) => limpia(a).toLowerCase() === limpia(b).toLowerCase();
/* Qué hay en una carpeta de proyecto: el registro y lo que informa cada módulo (ganchos info).
   almacen: hay datos de algún módulo (la carpeta tiene proyecto aunque falte el registro). */
export async function infoProyecto(io, P) {
  let R = null; try { R = await leerRegistro(io, P); } catch { }
  const mods = await MOD.llamar('info', io, P).catch(() => ({})), vs = Object.values(mods);
  const pri = k => vs.map(x => x?.[k]).find(v => v != null && v !== '');
  const f = await leerFichaGuardada(io, P);
  return { carpeta: limpia(P), almacen: vs.some(x => x?.hay) || !!f, registro: R, modulos: mods, ficha: f,
    codigo: f?.codigo || R?.proyecto?.codigo || pri('codigo') || '', nombre: f?.nombre || R?.proyecto?.nombre || pri('nombre') || '', revision: pri('revision') ?? null };
}

// ---------------------------------------------------------------- ficha del proyecto
/* El proyecto gobierna su identidad: código y nombre están en <proyecto>/proyecto.json (con revisión, bloqueo e
   historial) y los módulos solo los leen. Un proyecto anterior sin ficha la toma del registro de usuarios o de lo que
   informen los módulos (el almacén de Requisitos). */
async function leerFichaGuardada(io, P) { try { const l = await io.leer(rutas(P).ficha); const f = l ? JSON.parse(l.texto) : null; return f && f.formato === FORMATO_FICHA ? f : null; } catch { return null; } }
export async function leerFicha(io, P) {
  const f = await leerFichaGuardada(io, P); if (f) return f;
  let R = null; try { R = await leerRegistro(io, P); } catch { }
  if (R?.proyecto?.nombre || R?.proyecto?.codigo) return { formato: FORMATO_FICHA, revision: 0, codigo: R.proyecto.codigo || '', nombre: R.proyecto.nombre || '', heredada: 'registro' };
  const mods = Object.values(await MOD.llamar('info', io, P).catch(() => ({}))), m = mods.find(x => x?.nombre || x?.codigo);
  return m ? { formato: FORMATO_FICHA, revision: 0, codigo: m.codigo || '', nombre: m.nombre || '', heredada: 'modulo' } : null;
}
/* Cambia la ficha. Solo un superusuario (sin registro todavía: quien crea el proyecto). */
export async function cambiarFicha(io, P, ident, { codigo, nombre, descripcion } = {}, { creando = false } = {}) {
  const R = await leerRegistro(io, P).catch(() => null);
  if (!creando && R && !esSuper(R, ident.cuenta)) throw new Error('El nombre y el código del proyecto los cambia un superusuario');
  if (!String(nombre ?? '').trim() && !String(codigo ?? '').trim()) throw new Error('Indica el nombre y el código del proyecto');
  const r = await escribirDirecto(io, { carpeta: limpia(P), fichero: FICHA_F, bloqueo: FICHA_L, ident, copias: 20, mensaje: t => `La ficha del proyecto está ocupada por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` }, async (guardada, { revision }) => {
    const antes = guardada?.formato === FORMATO_FICHA ? guardada : null, base = antes || await leerFicha(io, P) || {};
    const f = { formato: FORMATO_FICHA, version: 1, creado: antes?.creado || M.ahora(), ...base, heredada: undefined,
      codigo: String(codigo ?? base.codigo ?? '').trim(), nombre: String(nombre ?? base.nombre ?? '').trim(), descripcion: String(descripcion ?? base.descripcion ?? '').trim(),
      revision, actualizado: M.ahora(), por: { cuenta: ident.cuenta, nombre: nombreDe(R, ident.cuenta, ident.nombre) } };
    delete f.heredada;
    return f;
  });
  return r.doc;
}
/* Proyectos en la carpeta simulada del navegador: los que tienen registro o datos de algún módulo (marcadores). */
export async function listarDemo(io) {
  const out = new Set(), mk = MOD.marcadores();
  for (const k of await io.kv.keys('demo/')) {
    const p = k.split('/'), rel = p.slice(2).join('/');
    if (rel === 'usuarios/' + REG_F || rel === FICHA_F || mk.some(({ f }) => rel === f || rel.startsWith(f + '/'))) out.add(p[0] + '/' + p[1]);
  }
  return [...out].sort();
}
/* Respuestas a las preguntas que los módulos hacen al crear un proyecto (manifiesto: opcionesCrear
   [{ clave, nombre, ayuda, valores: [[id, texto]] }]) → { módulo: { clave: id } }. Falla si falta alguna. */
export function opcionesDeCrear(opciones = {}) {
  const out = {};
  for (const m of MOD.modulos()) for (const o of m.opcionesCrear || []) {
    const v = opciones[m.id]?.[o.clave]; if (!o.valores.some(([id]) => id === v)) throw new Error(`Elige ${o.nombre} de ${m.nombre}`);
    (out[m.id] ||= {})[o.clave] = v;
  }
  return out;
}
/* Proyecto nuevo: cada módulo crea su parte (ganchos crear) y el registro de usuarios, con el creador como superusuario.
   Los módulos sin gancho crear (V&V) hacen su parte la primera vez que se abren con este proyecto activo. */
export async function crearProyecto(io, P, ident, { nombre, codigo, nombreUsuario, opciones }) {
  if (!String(nombre || '').trim() || !String(codigo || '').trim()) throw new Error('Indica nombre y código del proyecto');
  const elegidas = opcionesDeCrear(opciones);
  const ya = await infoProyecto(io, P); if (ya.almacen || ya.registro) throw new Error('En esa carpeta ya hay un proyecto: ábrelo en lugar de crearlo');
  const datos = { nombre: nombre.trim(), codigo: codigo.trim(), nombreUsuario: nombreUsuario || ident.nombre || ident.usuario || ident.cuenta, opciones: elegidas };
  await cambiarFicha(io, P, ident, { nombre: datos.nombre, codigo: datos.codigo }, { creando: true });
  const res = await MOD.llamar('crear', io, P, ident, datos);
  const [id, sem] = Object.entries(res).find(([, x]) => x?.usuarios) || [];
  await crearRegistro(io, P, ident, { proyecto: { codigo: datos.codigo, nombre: datos.nombre }, semilla: sem ? { modulo: id, usuarios: sem.usuarios } : null, nombre: nombreUsuario });
  return infoProyecto(io, P);
}

// ---------------------------------------------------------------- paquete de proyecto completo (.vertice)
/* Un JSON con todos los ficheros de texto del proyecto (registro, mensajes, enlaces y la carpeta de cada módulo),
   cada uno con su SHA-256, y un hash del conjunto. Fuera: los ficheros del sistema (DEL_SISTEMA), los que no son de
   texto (van en «omitidos»), bloqueos, el historial (salvo que se pida) y lo que
   excluya cada manifiesto (paquete.excluir). Cada módulo puede ajustar su parte con sus ganchos
   (filtrarExportacion, comprobarPaquete, ajustarImportado). */
export const FORMATO_PAQ = 'vertice-paquete';
export { rutaSegura };
/* Ficheros que pone el sistema o una aplicación abierta y no son del proyecto: macOS (.DS_Store, ._*), Windows
   (Thumbs.db, desktop.ini) y los temporales de Office abiertos (~$*). */
const DEL_SISTEMA = /^(\.DS_Store|\._.*|Thumbs\.db|desktop\.ini|~\$.*)$/i;
const excluir = historial => (r, f) => /\.lock$/.test(f.n) || DEL_SISTEMA.test(f.n) || MOD.excluidoDelPaquete(r) || (!historial && /(^|\/)historial(\/|$)/.test(r));
async function recorrer(io, raiz, rel, out, fuera) {
  for (const f of await io.listar(rel ? raiz + '/' + rel : raiz)) { const r = rel ? rel + '/' + f.n : f.n; if (fuera(r, f)) continue; if (f.d) await recorrer(io, raiz, r, out, fuera); else out.push(r); }
}
/* Quién exporta: el superusuario y los gestores de los módulos que lo declaran (exportaPaquete). */
const exportadores = () => MOD.modulos().filter(m => m.exportaPaquete);
export const puedeExportar = (R, cuenta) => !R || esSuper(R, cuenta) || exportadores().some(m => puedeGestionar(R, cuenta, m.id));
export const textoExportadores = () => ['el superusuario', ...exportadores().map(m => MOD.textoGestor(m.id))].join(' y ');
export async function exportarPaquete(io, P, ident, { historial = false } = {}) {
  P = limpia(P); const R = await leerRegistro(io, P);
  if (!puedeExportar(R, ident.cuenta)) throw new Error(`Exportan el proyecto completo ${textoExportadores()}`);
  let rs = []; await recorrer(io, P, '', rs, excluir(historial));
  for (const m of MOD.modulos()) { const g = await MOD.ganchos(m.id); if (g.filtrarExportacion) rs = g.filtrarExportacion(rs); }
  const ficheros = [], omitidos = [];   // omitidos: los que no se pueden leer como texto (p. ej. un PDF dejado en la carpeta)
  for (const r of rs.sort()) {
    let l; try { l = await io.leer(P + '/' + r); } catch { omitidos.push(r); continue; }
    if (l) ficheros.push({ ruta: r, sha256: await M.sha256(l.texto), texto: l.texto });
  }
  const inf = await infoProyecto(io, P);
  const paq = { formato: FORMATO_PAQ, version: 1, app: VERSION_VERTICE, creado: M.ahora(), por: { cuenta: ident.cuenta, nombre: nombreDe(R, ident.cuenta, ident.nombre) }, proyecto: { codigo: inf.codigo, nombre: inf.nombre }, opciones: { historial }, ficheros, ...(omitidos.length ? { omitidos } : {}) };
  paq.hash = await M.sha256(M.canon(ficheros.map(f => [f.ruta, f.sha256])));
  return paq;
}
/* Comprueba un paquete antes de importarlo: formato, hashes, registro de usuarios íntegro y la parte de cada módulo. */
export async function comprobarPaquete(paq) {
  const problemas = []; if (!paq || paq.formato !== FORMATO_PAQ) return { ok: false, problemas: ['No es un paquete de proyecto de Vértice (.vertice)'] };
  const fs = paq.ficheros || [];
  if (!Array.isArray(fs)) return { ok: false, problemas: ['El paquete no tiene lista de ficheros'] };
  for (const f of fs) if (!rutaSegura(f?.ruta)) problemas.push(`${String(f?.ruta)}: ruta no válida (sale de la carpeta del proyecto)`);
  if (problemas.length) return { ok: false, problemas };
  for (const f of fs) if (typeof f.texto !== 'string' || await M.sha256(f.texto) !== f.sha256) problemas.push(`${String(f.ruta)}: su contenido no coincide con su hash`);
  if (paq.hash !== await M.sha256(M.canon(fs.map(f => [f.ruta, f.sha256])))) problemas.push('La lista de ficheros no coincide con el hash del paquete');
  const por = r => fs.find(f => f.ruta === r), jr = f => { try { return JSON.parse(f.texto); } catch { return null; } };
  const fu = por('usuarios/' + REG_F);
  let R = null; if (fu) { R = jr(fu); if (!R || R.formato !== FORMATO_REG) problemas.push('El registro de usuarios no es válido'); else { const v = await verificarRegistro(normalizar(R)); if (!v.ok) problemas.push('Registro de usuarios: ' + v.problemas.join('; ')); } }
  const cuenta = p => fs.filter(f => f.ruta.startsWith(p)).length;
  const mods = await MOD.llamar('comprobarPaquete', por, fs), resumen = { ficheros: fs.length, usuarios: R ? Object.keys(R.usuarios).length : 0, mensajes: cuenta('mensajes/'), enlaces: cuenta('enlaces/'), textos: [] };
  for (const [id, x] of Object.entries(mods)) { problemas.push(...(x?.problemas || [])); Object.assign(resumen, x?.resumen || {}); if (x?.texto) resumen.textos.push(x.texto); }
  const doc = Object.values(mods).map(x => x?.doc).find(Boolean) || null, ficha = jr(por(FICHA_F) || { texto: 'null' });
  return { ok: !problemas.length, problemas, doc, R, ficha, modulos: mods, resumen };
}
const leerRevision = async (io, ruta) => { try { const l = await io.leer(ruta); return l ? (JSON.parse(l.texto).revision || 0) : 0; } catch { return 0; } };
/* Importa en una carpeta vacía o, si es un superusuario del proyecto que ya hay, la reemplaza
   (antes copia lo que había en <carpeta>-copia-<fecha>). Los documentos con revisión (manifiestos: paquete.documentos,
   y el registro) siguen numerando desde la revisión que había, para que ningún equipo confunda la versión. */
export async function importarPaquete(io, P, ident, paq, { reemplazar = false } = {}) {
  P = limpia(P); const c = await comprobarPaquete(paq); if (!c.ok) throw new Error(c.problemas.join('; '));
  const ya = await infoProyecto(io, P); let copia = null; const rev = new Map();
  const docs = [FICHA_F, 'usuarios/' + REG_F, ...MOD.documentosConRevision()], base = r => r.split('/').pop();
  const esDoc = r => docs.includes(r) || (!r.includes('/') && docs.some(d => d.includes('/') && base(d) === r));
  if (ya.almacen || ya.registro) {
    if (!reemplazar) throw new Error('En esa carpeta ya hay un proyecto');
    if (!ya.registro || !esSuper(ya.registro, ident.cuenta)) throw new Error('Solo un superusuario del proyecto que hay en la carpeta puede reemplazarlo');
    const todos = []; await recorrer(io, P, '', todos, (r, f) => /\.lock$/.test(f.n));
    copia = P + '-copia-' + M.ahora().slice(0, 19).replace(/[-:T]/g, '');
    for (const r of todos) await io.copiar(P + '/' + r, copia + '/' + r);   // copia byte a byte: también lo que no es texto
    for (const r of todos) if (esDoc(r)) rev.set(docs.includes(r) ? r : docs.find(d => base(d) === r), await leerRevision(io, P + '/' + r));
    const nuevos = new Set(paq.ficheros.map(f => f.ruta));
    for (const r of todos) if (!nuevos.has(r) && io.borrar) await io.borrar(P + '/' + r);
  }
  const t = M.ahora(), ganchos = []; for (const m of MOD.modulos()) { const g = await MOD.ganchos(m.id); if (g.ajustarImportado) ganchos.push(g.ajustarImportado); }
  for (const f of paq.ficheros) {
    let texto = f.texto;
    const clave = esDoc(f.ruta) ? (docs.includes(f.ruta) ? f.ruta : docs.find(d => base(d) === f.ruta)) : null, antes = clave ? rev.get(clave) || 0 : 0;
    if (antes) { const o = JSON.parse(texto); o.revision = Math.max(o.revision || 0, antes) + 1; texto = JSON.stringify(o, null, 1); }
    for (const g of ganchos) texto = g(f.ruta, texto, t);
    await io.escribir(P + '/' + f.ruta, texto);
  }
  return { copia, resumen: c.resumen };
}

// ---------------------------------------------------------------- roles
/* Roles estándar por módulo (Administrador, Responsable, Técnico, Revisor: motor/modulos.js) y funciones propias de
   algunos módulos (V&V: funciones de ensayo). En el registro: u[clave] = roles (ids que guarda el módulo) y
   u[claveFunciones] = funciones. Se admite el id del módulo o su clave. */
const clave = id => MOD.claveRegistro(id);
const claveF = id => MOD.claveFunciones(id);
const claveT = id => MOD.campoTexto(id)?.clave || null;
const clavesTexto = () => MOD.modulos().map(m => claveT(m.id)).filter(Boolean);
const validos = (R, id) => new Set(MOD.catalogo(R, id).map(r => r.id));
const bajo = s => String(s || '').trim().toLowerCase();
export const usuarioDe = (R, cuenta) => (R && cuenta ? Object.values(R.usuarios).find(u => u.cuenta && bajo(u.cuenta) === bajo(cuenta)) : null) || null;
export const vigente = u => !!(u && u.activo && u.acceso);
export const esSuper = (R, cuenta) => { const u = usuarioDe(R, cuenta); return vigente(u) && !!u.super; };
/* Roles de una persona en un módulo: los registrados y, si el registro es anterior a los roles estándar, los que se
   deducen de sus funciones (V&V: Chief Engineer → Administrador y Responsable…). */
function rolesDe(R, u, id) {
  const ok = validos(R, id), xs = (u[clave(id)] || []).filter(x => ok.has(x));
  return R?.rolesEstandar ? xs : [...new Set([...xs, ...MOD.rolesDeducidos(id, u[claveF(id)] || [])])];
}
export function rolesEn(R, cuenta, id) {
  const u = usuarioDe(R, cuenta); if (!vigente(u)) return [];
  return u.super ? MOD.catalogo(R, id).map(r => r.id) : rolesDe(R, u, id);
}
/* Acceso de una persona a un módulo: 'rol' (tiene rol o es superusuario), 'lectura' (sin rol, con solo lectura concedida)
   o 'no' (no lo ve: ni en la pantalla inicial ni por un enlace). Sin registro de usuarios (proyectos antiguos), 'lectura'. */
export function accesoModulo(R, cuenta, id) {
  const solo = MOD.soloRol(id);
  if (!R) return solo ? 'no' : 'lectura';
  const u = usuarioDe(R, cuenta); if (!vigente(u)) return 'no';
  if (u.super || rolesDe(R, u, id).length) return 'rol';
  return !solo && (u.lectura || []).includes(id) ? 'lectura' : 'no';
}
/* Al arrancar un módulo (y al releer el registro): sin acceso, vuelve a la pantalla inicial, que explica por qué.
   Devuelve true si puede seguir. */
export function exigirAcceso(R, cuenta, id) {
  if (accesoModulo(R, cuenta, id) !== 'no') return true;
  if (typeof location === 'undefined' || typeof location.replace !== 'function') return false;
  const ruta = location.pathname || '', raiz = ruta.includes('/modulos/') ? ruta.slice(0, ruta.indexOf('/modulos/') + 1) : './';
  const u = new URLSearchParams(location.search || '').get('usuario');   // demostración: el mismo usuario
  location.replace(raiz + 'inicio.html?elegir&sinacceso=' + encodeURIComponent(id) + (u ? '&usuario=' + encodeURIComponent(u) : ''));
  return false;
}
export const modulosVisibles = (R, cuenta) => MOD.modulos().filter(m => accesoModulo(R, cuenta, m.id) !== 'no');
export const funcionesDe = (R, u, id) => claveF(id) ? (u?.[claveF(id)] || []).slice() : [];
export const nombreRol = (R, id, rol) => MOD.nombreRol(R, id, rol);
/* ambito: el id (o la clave) de un módulo: gestiona sus roles y funciones (su Administrador); 'alta': dar de alta personas. */
export function puedeGestionar(R, cuenta, ambito) {
  const u = usuarioDe(R, cuenta); if (!vigente(u)) return false;
  if (u.super) return true;
  const gestiona = m => !!MOD.gestor(m.id) && rolesDe(R, u, m.id).includes(MOD.gestor(m.id));
  if (ambito === 'alta') return MOD.modulos().some(gestiona);
  const m = MOD.porClave(ambito); return !!m && gestiona(m);
}
export const resumenRoles = (R, u) => [u.super ? 'Superusuario' : '', ...MOD.modulos().flatMap(m => [...rolesDe(R, u, m.id).map(r => `${MOD.nombreRol(R, m.id, r)} de ${m.nombre}`), ...funcionesDe(R, u, m.id).map(f => MOD.nombreFuncion(R, m.id, f))])].filter(Boolean);
const quienGestiona = id => MOD.textoGestor(id);

/* Compatibilidad con Requisitos y V&V. */
export const ROLES_REQ = MOD.rolesFijos('requisitos');
export const ROLES_VV_DEF = MOD.funciones(null, 'vv');
export const ROLES_VV_ATIENDEN = MOD.atienden('peticion');
export const catalogoVV = R => MOD.funciones(R, 'vv');
export const nombreRolVV = (R, id) => MOD.nombreFuncion(R, 'vv', id);
export const nombreFuncion = (R, id, f) => MOD.nombreFuncion(R, id, f);
export const rolesReq = (R, cuenta) => rolesEn(R, cuenta, 'requisitos');
export const rolesVV = (R, cuenta) => rolesEn(R, cuenta, 'vv');

// ---------------------------------------------------------------- registro
/* Campos del registro que declaran los módulos: el catálogo de funciones de los que las amplían y si ya se adoptaron. */
const extrasRegistro = () => MOD.modulos().map(m => m.registro || {});
const claves = () => MOD.modulos().flatMap(m => [clave(m.id), claveF(m.id)].filter(Boolean));
export function registroVacio(proyecto = {}) {
  const R = { formato: FORMATO_REG, version: 1, revision: 0, creado: M.ahora(), actualizado: M.ahora(), publicadoPor: null, proyecto: { codigo: proyecto.codigo || '', nombre: proyecto.nombre || '' }, usuarios: {}, registro: [] };
  for (const x of extrasRegistro()) { if (x.adoptado) R[x.adoptado] = false; if (x.catalogo) R[x.catalogo] = []; }
  return R;
}
const usuarioVacio = o => { const u = { clave: '', cuenta: null, nombre: '', acceso: true, activo: true, super: false, lectura: [], ...o }; u.lectura = u.lectura || []; for (const k of claves()) u[k] = u[k] || []; for (const k of clavesTexto()) u[k] = u[k] || ''; return u; };
export function normalizar(d) {
  d.usuarios = d.usuarios || {}; d.registro = d.registro || [];
  for (const x of extrasRegistro()) if (x.catalogo) d[x.catalogo] = d[x.catalogo] || [];
  for (const u of Object.values(d.usuarios)) { for (const k of claves()) u[k] = u[k] || []; for (const k of clavesTexto()) u[k] = u[k] || ''; u.lectura = u.lectura || []; u.acceso = u.acceso !== false; u.activo = u.activo !== false; u.super = !!u.super; }
  return d;
}
/* El registro con su integridad comprobada (R.integridad = { ok, problemas, roto }) y los permisos que valen: los
   registrados en la cadena, no lo editado a mano (ver integrar). La comprobación se recuerda por texto leído. */
let ultimaLectura = { texto: null, json: null };
export async function leerRegistro(io, P) {
  const l = await io.leer(rutas(P).registro); if (!l) return null;
  if (l.texto === ultimaLectura.texto) return JSON.parse(ultimaLectura.json);
  const d = JSON.parse(l.texto); if (!d || d.formato !== FORMATO_REG) return null;
  const R = await integrar(normalizar(d));
  ultimaLectura = { texto: l.texto, json: JSON.stringify(R) };
  return R;
}
const slug = s => bajo(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'persona';
/* Lo que se registra de cada usuario (y se verifica). Los campos marcados «siempre» en el manifiesto van siempre
   (Requisitos y las funciones de V&V: así se verifican igual los registros anteriores); los demás, solo si la persona tiene alguno. */
const foto = u => {
  const o = { cuenta: u.cuenta || null, nombre: u.nombre, acceso: u.acceso, activo: u.activo, super: u.super };
  for (const m of MOD.modulos()) {
    const x = m.registro || {}, k = clave(m.id), kf = claveF(m.id);
    if (x.siempre || (u[k] || []).length) o[k] = [...(u[k] || [])].sort();
    if (kf && (x.funcionesSiempre || (u[kf] || []).length)) o[kf] = [...(u[kf] || [])].sort();
  }
  for (const k of Object.keys(u)) if (Array.isArray(u[k]) && !(k in o) && u[k].length && !['registro'].includes(k)) o[k] = [...u[k]].sort();   // campos de módulos que ya no están
  return o;
};

/* Cambia el registro con bloqueo y publicación condicionada (como el almacén de Requisitos).
   cambio(R) modifica R y devuelve los eventos [{tipo, objetivo, detalle}]; si lanza un error no se publica nada. */
export async function modificarRegistro(io, P, ident, cambio, { crear = false, reparar = false } = {}) {
  const R0 = rutas(P), dir = R0.usuarios;
  if (crear) { try { await io.escribir(dir + '/LEEME.txt', 'Registro de usuarios y roles del proyecto Vértice. No edites usuarios.json a mano: usa la aplicación.\r\n'); } catch { } }
  let R = null;
  await escribirDirecto(io, { carpeta: dir, fichero: REG_F, bloqueo: REG_L, ident, copias: 50, mensaje: tit => `El registro de usuarios está ocupado por ${tit?.cuenta || 'otro equipo'}; inténtalo de nuevo` }, async (actual, { token, revision }) => {
    R = actual ? await integrar(normalizar(actual)) : null;
    if (R && R.integridad.roto != null && !reparar) throw new Error('El registro de usuarios está dañado (se modificó fuera de Vértice): un superusuario debe repararlo en Usuarios y roles antes de hacer cambios');
    const integridad = R?.integridad; if (R) delete R.integridad;
    if (!R && !crear) throw new Error('El proyecto todavía no tiene registro de usuarios');
    if (R && crear) throw new Error('El proyecto ya tiene registro de usuarios');
    if (!R) R = registroVacio();
    if (integridad) Object.defineProperty(R, 'integridad', { value: integridad, configurable: true, enumerable: false });   // para cambio(R); no se guarda
    const eventos = [].concat(await cambio(R) || []).filter(Boolean);
    delete R.integridad;
    if (!eventos.length) return undefined;
    comprobar(R);
    const t = M.ahora();
    const ultimoN = () => Math.max(0, ...R.registro.map(e => e.n || 0), ...(R.descartado || []).map(e => e.n || 0));
    for (const e of eventos) R.registro.push({ n: ultimoN() + 1, uid: M.uid('g'), fecha: t, cuenta: ident.cuenta, ...e, datos: e.objetivo && R.usuarios[e.objetivo] ? foto(R.usuarios[e.objetivo]) : e.datos ?? null });
    await sellar(R);
    R.revision = revision; R.actualizado = t; R.publicadoPor = { cuenta: ident.cuenta, equipo: ident.equipo || '', fecha: t, sello: token + ':' + M.uid('p') };
    return R;
  });
  if (R) R.integridad = { ok: true, problemas: [], roto: null };
  return R;
}
/* Repara un registro con la cadena rota: aparta (en R.descartado, para auditoría) las entradas desde la rotura y anota
   la reparación. Solo un superusuario según lo registrado. Los usuarios quedan como dice lo registrado. */
export async function repararRegistro(io, P, ident) {
  return modificarRegistro(io, P, ident, async R => {
    if (!esSuper(R, ident.cuenta)) throw new Error('Solo un superusuario (según lo registrado) repara el registro de usuarios');
    const { roto, problemas } = R.integridad || {}; if (roto == null) return [];
    R.descartado = [...(R.descartado || []), ...R.registro.filter(e => e.n >= roto)];
    R.registro = R.registro.filter(e => e.n < roto);
    // Quien no cuadra con lo que queda (su alta estaba en lo apartado) se registra como está: sin acceso
    const v = await verificarRegistro(R), sueltos = Object.keys(R.usuarios).filter(k => !M.igual(v.ultimo[k] ?? null, foto(R.usuarios[k])));
    return [{ tipo: 'integridad', detalle: 'Reparación del registro: se apartan las entradas desde la ' + roto + '. ' + problemas.join('; ') },
      ...sueltos.map(k => ({ tipo: 'integridad', objetivo: k, detalle: 'Sin alta registrada tras la reparación: queda sin acceso' }))];
  }, { reparar: true });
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
    for (const m of MOD.modulos()) {
      const k = clave(m.id), kf = claveF(m.id), ok = validos(R, m.id);
      u[k] = [...new Set(u[k] || [])].filter(r => ok.has(r));
      if (!u.acceso) u[k] = [];                                    // los roles dan permisos: hace falta acceso
      if (kf) { u[kf] = [...new Set(u[kf] || [])]; if (!u.acceso && !MOD.admiteSinAcceso(m.id)) u[kf] = []; }
    }
  }
  if (!us.some(u => u.super && u.activo && u.acceso)) throw new Error('Debe quedar al menos un superusuario activo');
}
export async function sellar(R) {
  let prev = '';
  for (const e of R.registro) { if (!e.hash) { e.prev = prev; const { hash: _h, ...sin } = e; e.hash = await M.sha256(prev + M.canon(sin)); } prev = e.hash; }
  return R;
}
/* Cadena íntegra y usuarios iguales a lo último registrado de cada uno.
   roto: número de la primera entrada que no cuadra (null si la cadena está bien). ultimo: lo registrado de cada
   usuario hasta la rotura. */
export async function verificarRegistro(R) {
  const problemas = [], ultimo = {}; let prev = '', roto = null;
  for (const e of R.registro) {
    const { hash, ...sin } = e;
    if (e.prev !== prev) problemas.push(`Entrada ${e.n}: el enlace con la anterior no coincide`);
    if (hash !== await M.sha256((e.prev ?? '') + M.canon(sin))) problemas.push(`Entrada ${e.n} (${e.tipo}): su contenido se ha modificado`);
    if (problemas.length && roto == null) roto = e.n ?? 0;
    prev = hash; if (roto == null && e.objetivo) ultimo[e.objetivo] = e.datos;
  }
  for (const [k, u] of Object.entries(R.usuarios)) if (!M.igual(ultimo[k] ?? null, foto(u))) problemas.push(`${u.nombre}: no coincide con lo registrado`);
  for (const k of Object.keys(ultimo)) if (ultimo[k] && !R.usuarios[k]) problemas.push(`Falta ${ultimo[k].nombre}, que tiene alta registrada`);
  return { ok: !problemas.length, problemas, roto, ultimo };
}
/* Aplica lo registrado: cada usuario que no coincide con su última foto íntegra pasa a ser esa foto (lo que no está en
   ella, sin roles); quien no tiene alta registrada queda sin acceso; quien falta y tiene alta se recupera. Marca
   R.integridad. Así, editar usuarios.json a mano (o la cadena) no da permisos. */
export async function integrar(R) {
  const v = await verificarRegistro(R);
  R.integridad = { ok: v.ok, problemas: v.problemas, roto: v.roto };
  if (v.ok) return R;
  const vaciar = u => { const o = { ...u }; for (const k of Object.keys(o)) if (Array.isArray(o[k])) o[k] = []; return o; };
  for (const k of new Set([...Object.keys(R.usuarios), ...Object.keys(v.ultimo)])) {
    const u = R.usuarios[k], s = v.ultimo[k] ?? null;
    if (u && M.igual(s, foto(u))) continue;
    if (!s) { if (u) R.usuarios[k] = { ...vaciar(u), acceso: false, super: false }; continue; }
    R.usuarios[k] = usuarioVacio({ ...vaciar(u || { clave: k }), ...M.clone(s) });
  }
  normalizar(R);
  return R;
}

/* Alta o cambio de un usuario. El superusuario, todo; el Administrador de un módulo, los roles y funciones de ese
   módulo, y puede dar de alta personas. */
export function guardarUsuario(R, actor, datos) {
  const sup = esSuper(R, actor), mods = MOD.modulos(), g = Object.fromEntries(mods.map(m => [clave(m.id), puedeGestionar(R, actor, m.id)]));
  if (!sup && !Object.values(g).some(Boolean)) throw new Error(`Solo un superusuario o quien gestiona los roles de un módulo (${mods.map(m => quienGestiona(m.id)).join(', ')}) gestiona usuarios`);
  const cur = datos.clave ? R.usuarios[datos.clave] : null;
  if (datos.clave && !cur) throw new Error('El usuario ya no existe');
  const n = cur ? usuarioVacio(M.clone(cur)) : usuarioVacio({ alta: M.ahora() });
  const cambia = k => datos[k] !== undefined && !M.igual(datos[k], n[k]);
  const general = ['cuenta', 'nombre', 'acceso', 'activo', 'super'].filter(cambia);
  if (cur && general.length && !sup) throw new Error(`Solo un superusuario cambia ${general.join(', ')} de un usuario existente`);
  if (!cur && cambia('super') && !sup) throw new Error('Solo un superusuario nombra superusuarios');
  const lecCambia = m => datos.lectura !== undefined && (datos.lectura || []).includes(m.id) !== (n.lectura || []).includes(m.id);
  for (const m of mods) if (lecCambia(m) && !g[clave(m.id)]) throw new Error(`La solo lectura de ${m.nombre} la concede ${quienGestiona(m.id)} o un superusuario`);
  for (const k of clavesTexto()) if (datos[k] !== undefined) datos[k] = String(datos[k] ?? '').trim();
  for (const m of mods) { const k = clave(m.id), kf = claveF(m.id), kt = claveT(m.id); if (kt && cambia(kt) && !g[k]) throw new Error(`El ${MOD.campoTexto(m.id).etiqueta.toLowerCase()} de ${m.nombre} lo cambia ${quienGestiona(m.id)} o un superusuario`); if ((cambia(k) || (kf && cambia(kf))) && !g[k]) throw new Error(`Los roles${kf ? ' y funciones' : ''} de ${m.nombre} los asigna ${quienGestiona(m.id)} o un superusuario`); }
  const lecAntes = (n.lectura || []).slice();
  const campos = ['cuenta', 'nombre', 'acceso', 'activo', 'super', ...claves(), ...clavesTexto()];
  for (const k of campos) if (datos[k] !== undefined) n[k] = M.clone(datos[k]);
  if (datos.lectura !== undefined) n.lectura = mods.map(m => m.id).filter(id => !MOD.soloRol(id) && (datos.lectura || []).includes(id));
  n.nombre = String(n.nombre || '').trim(); n.cuenta = n.acceso ? String(n.cuenta || '').trim() : (n.cuenta ? String(n.cuenta).trim() : null);
  if (!cur) { n.clave = n.acceso && n.cuenta ? 'c:' + bajo(n.cuenta) : 'p:' + slug(n.nombre); let k = n.clave, i = 2; while (R.usuarios[k]) k = n.clave + '-' + i++; n.clave = k; }
  n.ver = (cur?.ver || 0) + 1; R.usuarios[n.clave] = n;
  const det = cur ? [general.length ? 'cambia ' + general.join(', ') : '', ...mods.filter(m => !M.igual(cur[clave(m.id)] || [], n[clave(m.id)])).map(m => 'roles de ' + m.nombre), ...mods.filter(m => claveF(m.id) && !M.igual(cur[claveF(m.id)] || [], n[claveF(m.id)])).map(m => 'funciones de ' + m.nombre), ...mods.filter(m => claveT(m.id) && (cur[claveT(m.id)] || '') !== n[claveT(m.id)]).map(m => 'perfil de ' + m.nombre), ...mods.filter(m => lecAntes.includes(m.id) !== n.lectura.includes(m.id)).map(m => (n.lectura.includes(m.id) ? 'solo lectura en ' : 'sin acceso a ') + m.nombre)].filter(Boolean).join('; ') : 'Alta' + (n.acceso ? '' : ' (sin acceso)');
  return [{ tipo: cur ? 'cambio' : 'alta', objetivo: n.clave, detalle: det || 'Sin cambios' }];
}
// ---------------------------------------------------------------- usuarios por CSV
/* Columnas: cuenta;nombre;superusuario;<id de cada módulo>;funciones_<id> (módulos con funciones). En la columna de un
   módulo: sus roles (admin, resp, tec, rev, su nombre o el id propio del módulo) y/o «lectura», separados por «|»; vacío =
   sin acceso. Sin cuenta: persona sin acceso a la aplicación (solo para las funciones). Separador ; , o tabulador. */
const sinTilde = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const SI = new Set(['si', 'x', '1', 'true', 'yes']);
export function columnasCsvUsuarios() {
  return ['cuenta', 'nombre', 'superusuario', ...MOD.modulos().map(m => m.id), ...MOD.modulos().filter(m => claveF(m.id)).map(m => 'funciones_' + m.id)];
}
export function usuariosACsv(R) {
  const cols = columnasCsvUsuarios(), q = v => celdaCsv(v);
  const fila = u => cols.map(c => {
    if (c === 'cuenta') return u.cuenta || ''; if (c === 'nombre') return u.nombre; if (c === 'superusuario') return u.super ? 'sí' : '';
    if (c.startsWith('funciones_')) return (u[claveF(c.slice(10))] || []).join('|');
    return [...(u[clave(c)] || []), ...(!MOD.soloRol(c) && (u.lectura || []).includes(c) ? ['lectura'] : [])].join('|');
  }).map(q).join(';');
  return [cols.join(';'), ...Object.values(R.usuarios).filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(fila)].join('\n') + '\n';
}
function leerCsv(texto) {
  const lineas = String(texto || '').replace(/^﻿/, '').split(/\r?\n/), cab = lineas[0] || '';
  const sep = [';', '\t', ','].sort((a, b) => cab.split(b).length - cab.split(a).length)[0];
  const celdas = l => { const out = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(c); c = ''; } else c += ch; } out.push(c); return out.map(x => celdaLeida(x.trim())); };
  return { cab: celdas(cab).map(sinTilde), filas: lineas.slice(1).map((l, i) => ({ linea: i + 2, v: celdas(l) })).filter(f => f.v.some(Boolean)) };
}
/* Analiza el CSV sobre una copia del registro y devuelve qué haría cada fila: { filas: [{linea, nombre, cuenta, accion, errores}], bajas, errores }.
   modo: 'añadir' (altas y cambios) o 'sustituir' (además, baja de quien no está en el CSV; solo superusuario). */
function procesarCsv(C, actor, texto, modo) {
  const R = C, ev = [], { cab, filas } = leerCsv(texto), errores = [], out = [];
  const col = n => cab.indexOf(n), mods = MOD.modulos();
  const colMod = m => { const i = col(m.id); return i >= 0 ? i : col(sinTilde(m.nombre)); };
  if (col('nombre') < 0) errores.push('Falta la columna «nombre». Columnas: ' + columnasCsvUsuarios().join(';'));
  if (modo === 'sustituir' && !esSuper(R, actor)) errores.push('Solo un superusuario sustituye la lista de usuarios');
  if (errores.length) return { filas: [], bajas: [], errores, ev };
  const vistos = new Set();
  for (const f of filas) {
    const v = i => (i >= 0 ? f.v[i] || '' : ''), errs = [];
    const cuenta = v(col('cuenta')), nombre = v(col('nombre'));
    if (!nombre) { out.push({ linea: f.linea, nombre, cuenta, accion: 'error', errores: ['Falta el nombre'] }); continue; }
    const cur = cuenta ? usuarioDe(C, cuenta) : Object.values(C.usuarios).find(u => !u.acceso && bajo(u.nombre) === bajo(nombre));
    const datos = { clave: cur?.clave, nombre, cuenta: cuenta || null, acceso: !!cuenta };
    if (col('superusuario') >= 0) datos.super = SI.has(sinTilde(v(col('superusuario'))));
    const lectura = [];
    for (const m of mods) {
      const i = colMod(m); if (i < 0) continue;
      const roles = [];
      for (const t of v(i).split('|').map(sinTilde).filter(Boolean)) {
        if (t === 'lectura' || t === 'solo lectura') { if (MOD.soloRol(m.id)) errs.push(`${m.nombre}: es solo para quien tiene rol (no admite solo lectura)`); else lectura.push(m.id); continue; }
        const est = Object.entries(MOD.ROLES_ESTANDAR).find(([k, r]) => k === t || sinTilde(r.nombre) === t);
        const r = est ? MOD.idRol(m.id, est[0]) : MOD.catalogo(C, m.id).find(x => sinTilde(x.id) === t || sinTilde(x.nombre) === t)?.id;
        if (r) roles.push(r); else errs.push(`${m.nombre}: rol desconocido «${t}»`);
      }
      datos[clave(m.id)] = cuenta ? [...new Set(roles)] : [];
      const kf = claveF(m.id), jf = col('funciones_' + m.id);
      if (kf && jf >= 0) datos[kf] = v(jf).split('|').map(sinTilde).filter(Boolean).map(t => MOD.funciones(C, m.id).find(x => sinTilde(x.id) === t || sinTilde(x.nombre) === t)?.id || (errs.push(`${m.nombre}: función desconocida «${t}»`), null)).filter(Boolean);
    }
    if (mods.some(m => colMod(m) >= 0)) datos.lectura = cuenta ? lectura : [];
    if (!errs.length) {
      const antes = cur ? JSON.stringify(cur) : '';
      try { ev.push(...guardarUsuario(C, actor, datos)); } catch (e) { errs.push(e.message); }
      const n = usuarioDe(C, cuenta) || (cur && C.usuarios[cur.clave]) || Object.values(C.usuarios).find(u => bajo(u.nombre) === bajo(nombre));
      if (n) vistos.add(n.clave);
      if (!errs.length) { out.push({ linea: f.linea, nombre, cuenta, accion: !cur ? 'alta' : M.igual({ ...C.usuarios[cur.clave], ver: cur.ver }, JSON.parse(antes)) ? 'igual' : 'cambio', errores: [] }); continue; }
    }
    out.push({ linea: f.linea, nombre, cuenta, accion: 'error', errores: errs });
  }
  const bajas = modo === 'sustituir' ? Object.values(C.usuarios).filter(u => u.activo && !vistos.has(u.clave) && !(u.cuenta && bajo(u.cuenta) === bajo(actor))).map(u => u.clave) : [];
  return { filas: out, bajas, errores, ev };
}
export function analizarCsvUsuarios(R, actor, texto, { modo = 'añadir' } = {}) { const { ev, ...r } = procesarCsv(M.clone(R), actor, texto, modo); return r; }
/* Aplica el CSV (dentro de modificarRegistro). Si alguna fila tiene errores, no aplica nada. */
export function aplicarCsvUsuarios(R, actor, texto, { modo = 'añadir' } = {}) {
  const a = analizarCsvUsuarios(R, actor, texto, { modo }), malas = a.filas.filter(f => f.accion === 'error');
  if (a.errores.length || malas.length) throw new Error([...a.errores, ...malas.map(f => `línea ${f.linea}: ${f.errores.join('; ')}`)].join(' · '));
  const r = procesarCsv(R, actor, texto, modo), ev = r.ev.filter(e => e.detalle !== 'Sin cambios');
  for (const k of r.bajas) ev.push(...guardarUsuario(R, actor, { clave: k, activo: false }));
  ev.forEach(e => { e.detalle = (e.detalle || '') + ' (CSV)'; });
  return ev;
}
/* Crea el registro: el creador es el primer superusuario. semilla: { modulo, usuarios: [{cuenta, nombre, activo, roles, alta}] },
   los usuarios que ya tenía un módulo (el almacén de Requisitos anterior al registro común), que conservan sus roles. */
export function crearRegistro(io, P, ident, { proyecto = {}, semilla = null, nombre } = {}) {
  return modificarRegistro(io, P, ident, R => {
    R.proyecto = { codigo: proyecto.codigo || '', nombre: proyecto.nombre || '' };
    /* El proyecto gobierna los roles de todos los módulos desde el principio: catálogo del manifiesto y nada que adoptar. */
    for (const m of MOD.modulos()) { const x = m.registro || {}; if (x.catalogo && !(R[x.catalogo] || []).length) R[x.catalogo] = MOD.funciones(null, m.id).map(r => ({ ...r })); if (x.adoptado) R[x.adoptado] = true; }
    R.rolesEstandar = true;
    const ev = [];
    if (semilla?.modulo) {
      const k = clave(semilla.modulo), ok = validos(R, semilla.modulo), nom = MOD.nombre(semilla.modulo);
      for (const u of semilla.usuarios || []) {
        const c = 'c:' + bajo(u.cuenta);
        R.usuarios[c] = usuarioVacio({ clave: c, cuenta: u.cuenta, nombre: u.nombre || u.cuenta, activo: u.activo !== false, [k]: (u.roles || []).filter(r => ok.has(r)), alta: u.alta || M.ahora(), ver: 1 });
        ev.push({ tipo: 'alta', objetivo: c, detalle: `Desde el almacén de ${nom}` });
      }
    }
    let yo = usuarioDe(R, ident.cuenta);
    if (!yo) { const c = 'c:' + bajo(ident.cuenta); yo = R.usuarios[c] = usuarioVacio({ clave: c, cuenta: ident.cuenta, nombre: nombre || ident.nombre || ident.usuario || ident.cuenta, alta: M.ahora(), ver: 1 }); ev.push({ tipo: 'alta', objetivo: c, detalle: 'Creador del registro' }); }
    yo.super = true; yo.activo = true;
    ev.push({ tipo: 'cambio', objetivo: yo.clave, detalle: 'Primer superusuario (creación del registro)' });
    return ev;
  }, { crear: true });
}
/* Adopta los roles que un módulo tenía en sus propios datos (por nombre de persona; V&V antes del registro común).
   Las personas que no están se dan de alta «sin acceso». Desde entonces esos roles se gestionan aquí. */
export function adoptarRoles(R, actor, id, roles) {
  const m = MOD.porClave(id), k = claveF(id) || clave(id), x = m?.registro || {};
  if (!puedeGestionar(R, actor, id)) throw new Error(`Solo un superusuario o ${quienGestiona(id)} adoptan los roles de ${m?.nombre || id}`);
  const ev = [], porNombre = new Map(Object.values(R.usuarios).map(u => [bajo(u.nombre), u]));
  if (x.catalogo) R[x.catalogo] = roles.map(r => ({ id: r.id, nombre: r.nombre }));
  for (const r of roles) for (const p of r.personas || []) {
    let u = porNombre.get(bajo(p));
    if (!u) { let c = 'p:' + slug(p), i = 2; while (R.usuarios[c]) c = 'p:' + slug(p) + '-' + i++; u = R.usuarios[c] = usuarioVacio({ clave: c, nombre: p.trim(), acceso: false, alta: M.ahora(), ver: 1 }); porNombre.set(bajo(p), u); ev.push({ tipo: 'alta', objetivo: c, detalle: `Persona de ${m.nombre} (sin acceso)` }); }
    u[k] = u[k] || [];
    if (!u[k].includes(r.id)) { u[k].push(r.id); u.ver = (u.ver || 0) + 1; if (!ev.some(e => e.objetivo === u.clave)) ev.push({ tipo: 'cambio', objetivo: u.clave, detalle: `Roles de ${m.nombre} adoptados` }); }
  }
  if (x.adoptado) R[x.adoptado] = true;
  ev.push({ tipo: 'adopcion', objetivo: null, detalle: `Roles de ${m.nombre} adoptados (${roles.length} roles)`, datos: x.catalogo ? R[x.catalogo] : roles.map(r => ({ id: r.id, nombre: r.nombre })) });
  return ev;
}
export const adoptarRolesVV = (R, actor, roles) => adoptarRoles(R, actor, 'vv', roles);
/* Pasa un registro anterior a los roles estándar: lo que se deducía de las funciones queda registrado como roles
   (cada cambio, en el historial). Solo un superusuario, una vez. */
export function normalizarRoles(R, actor) {
  if (!esSuper(R, actor)) throw new Error('Los roles los normaliza un superusuario');
  if (R.rolesEstandar) return [];
  const ev = [];
  for (const u of Object.values(R.usuarios)) {
    const cambios = [];
    for (const m of MOD.modulos()) { const k = clave(m.id), antes = u[k] || [], nuevos = u.acceso ? rolesDe(R, u, m.id) : antes; if (!M.igual([...antes].sort(), [...nuevos].sort())) { u[k] = nuevos; cambios.push(m.nombre); } }
    if (cambios.length) { u.ver = (u.ver || 0) + 1; ev.push({ tipo: 'cambio', objetivo: u.clave, detalle: `Roles estándar de ${cambios.join(', ')} (deducidos de sus funciones)` }); }
  }
  R.rolesEstandar = true;
  ev.push({ tipo: 'normalizacion', objetivo: null, detalle: 'Roles estándar: Administrador, Responsable, Técnico y Revisor en cada módulo' });
  return ev;
}
/* Personas de cada función de un módulo según el registro (incluidas las «sin acceso»), por nombre. */
export function personasDe(R, id) {
  const out = {}, k = claveF(id) || clave(id); for (const r of (claveF(id) ? MOD.funciones(R, id) : MOD.catalogo(R, id))) out[r.id] = [];
  for (const u of Object.values(R.usuarios)) if (u.activo) for (const rid of u[k] || []) (out[rid] = out[rid] || []).push(u.nombre);
  for (const c of Object.keys(out)) out[c].sort((a, b) => a.localeCompare(b, 'es'));
  return out;
}
export const personasVV = R => personasDe(R, 'vv');
export const nombreDe = (R, cuenta, defecto) => usuarioDe(R, cuenta)?.nombre || defecto || cuenta;

// ---------------------------------------------------------------- demostración
/* Registro del proyecto de ejemplo: los usuarios de demostración (Ana es superusuaria) con los roles que declara
   cada manifiesto (demo.porCuenta), y las personas de cada rol por nombre (demo.porNombre; las que no son usuarios
   de demostración se dan de alta «sin acceso»). */
export function crearRegistroDemo(io, P) {
  const [ana] = DEMO_USUARIOS;
  return modificarRegistro(io, P, ana, R => {
    R.proyecto = { codigo: 'UAV-X1', nombre: 'UAV-X1 · Prototipo de inspección' };
    for (const m of MOD.modulos()) { const x = m.registro || {}; if (x.catalogo) R[x.catalogo] = MOD.funciones(null, m.id).map(r => ({ ...r })); if (x.adoptado) R[x.adoptado] = true; }
    R.rolesEstandar = true;
    const ev = [], porNombre = new Map();
    for (const d of DEMO_USUARIOS) {
      const c = 'c:' + bajo(d.cuenta), u = usuarioVacio({ clave: c, cuenta: d.cuenta, nombre: d.nombre, super: d === ana, alta: M.ahora(), ver: 1 });
      for (const m of MOD.modulos()) u[clave(m.id)] = (m.demo?.porCuenta?.[d.cuenta] || []).map(e => MOD.idRol(m.id, e)).filter(Boolean);
      u.lectura = MOD.modulos().filter(m => !MOD.soloRol(m.id)).map(m => m.id); // en la demostración todos recorren los cuatro módulos (sin rol: solo lectura)
      porNombre.set(d.nombre, R.usuarios[c] = u);
    }
    for (const m of MOD.modulos()) for (const [rol, ps] of Object.entries(m.demo?.porNombre || {})) for (const p of ps) {
      let u = porNombre.get(p); if (!u) { const c = 'p:' + slug(p); porNombre.set(p, u = R.usuarios[c] = usuarioVacio({ clave: c, nombre: p, acceso: false, alta: M.ahora(), ver: 1 })); }
      u[claveF(m.id) || clave(m.id)].push(rol);
    }
    for (const u of Object.values(R.usuarios)) ev.push({ tipo: 'alta', objetivo: u.clave, detalle: 'Proyecto de ejemplo' + (u.super ? ' · superusuario' : '') });
    return ev;
  }, { crear: true });
}
/* En el navegador: crea el proyecto de ejemplo (la parte de cada módulo, con su gancho sembrarDemo, y el registro) si falta algo. */
export async function asegurarDemo(io, P = CARPETA_DEMO, { cualquiera = false } = {}) {
  if (ESCRITORIO || (!cualquiera && limpia(P) !== CARPETA_DEMO)) return false;
  const hechos = await MOD.llamar('sembrarDemo', io, P, DEMO_USUARIOS);
  let hecho = Object.values(hechos).some(Boolean);
  if (!await existe(io, rutas(P).registro)) { await crearRegistroDemo(io, P); hecho = true; }
  if (!await existe(io, rutas(P).ficha)) { await cambiarFicha(io, P, DEMO_USUARIOS[0], { codigo: 'UAV-X1', nombre: 'UAV-X1 · Prototipo de inspección' }, { creando: true }); hecho = true; }
  return hecho;
}
