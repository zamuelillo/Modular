/* =====================================================================
   Módulos de Vértice: lo que el motor sabe de ellos sale de sus manifiestos (app/modulos/<id>/modulo.json,
   reunidos en app/modulos/indice.js). Añadir un módulo no toca el motor.

   Del manifiesto se toman: nombre, icono, entrada y orden (pantalla inicial; la tecla sale del nombre); carpeta de datos; roles,
   quién los gestiona y su clave en el registro de usuarios; tipos de mensaje (origen, destino y quién los
   atiende); prefijo de las trazas; resumen público; ficheros del paquete; ganchos (js/motor.js) y API
   pública para otros módulos (js/publico.js). Sin dependencias del DOM.
   ===================================================================== */
import { MODULOS as INDICE } from '../modulos/indice.js';

/* La tecla de cada módulo: la primera letra de su nombre que no use otro anterior, sin tildes. Cuentan todos, también los
   que un usuario no ve: así la tecla es la misma para todos. Vacía si no queda ninguna letra libre. */
function conTeclas(l) {
  const usadas = new Set();
  return l.map(m => { const tecla = m.nombre.normalize('NFD').toUpperCase().match(/[A-Z]/g)?.find(c => !usadas.has(c)) || ''; usadas.add(tecla); return { ...m, tecla }; });
}
let LISTA = conTeclas(INDICE);
export const TIPO_NOTA = 'nota';

/* Todos los módulos (siempre activos), en el orden de su manifiesto. */
export const modulos = () => LISTA;
export const ids = () => LISTA.map(m => m.id);
export const modulo = id => LISTA.find(m => m.id === id) || null;
export const nombre = id => modulo(id)?.nombre || id;
/* Módulo solo para quien tiene rol (manifiesto «acceso»: "rol", p. ej. Costes): sin rol no hay solo lectura. */
export const soloRol = id => modulo(id)?.acceso === 'rol';
/* Solo para pruebas: añadir o retirar un manifiesto en memoria. */
export function registrar(m) { LISTA = conTeclas(LISTA.filter(x => x.id !== m.id).concat(m).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99) || a.id.localeCompare(b.id))); }
export function olvidar(id) { LISTA = conTeclas(LISTA.filter(m => m.id !== id)); }

// ---------------------------------------------------------------- roles estándar y funciones
/* Roles iguales en todos los módulos (además del superusuario, que lo administra todo). Dan permisos sobre los datos
   del módulo; quien no tiene ninguno lo ve en solo lectura y comenta en el buzón. Separación de funciones: quien edita
   un elemento no lo revisa ni lo aprueba. */
export const ROLES_ESTANDAR = {
  admin: { nombre: 'Administrador', desc: 'Configura el módulo y asigna sus roles y funciones. No aprueba contenido por serlo.' },
  resp: { nombre: 'Responsable', desc: 'Aprueba y decide: cierra, acepta y da la conformidad del módulo. Puede editar, pero no aprueba lo que ha editado.' },
  tec: { nombre: 'Técnico', desc: 'Crea y edita el contenido del módulo y responde a los mensajes que le llegan.' },
  rev: { nombre: 'Revisor', desc: 'Revisa y da el visto bueno intermedio (revisión independiente). No edita lo que revisa.' },
};
export const ORDEN_ROLES = ['admin', 'resp', 'tec', 'rev'];

/* Clave de cada módulo en el registro (u[clave] = roles; u[claveFunciones] = funciones). Se admite el id o la clave. */
export const claveRegistro = id => (modulo(id) || LISTA.find(m => m.registro?.clave === id))?.registro?.clave || id;
export const porClave = c => LISTA.find(m => (m.registro?.clave || m.id) === c || m.registro?.claveFunciones === c) || modulo(c);
export const claveFunciones = id => porClave(id)?.registro?.claveFunciones || null;
/* Campo de texto propio del módulo en cada persona (Planificación: perfil profesional): { clave, etiqueta, ayuda } o null. */
export const campoTexto = id => porClave(id)?.registro?.texto || null;
/* Id con que el módulo guarda cada rol estándar (manifiesto: roles { estándar: guardado }). */
export const idRol = (id, estandar) => porClave(id)?.roles?.[estandar] || null;
export const estandarDe = (id, guardado) => Object.entries(porClave(id)?.roles || {}).find(([, g]) => g === guardado)?.[0] || null;
/* { guardado: nombre estándar } (compatibilidad: ROLES_REQ). */
/* Un módulo puede dar a un rol estándar un nombre propio (manifiesto «nombresRoles», p. ej. { "rev": "Dirección" }). */
const nombreEst = (m, e) => m?.nombresRoles?.[e] || ROLES_ESTANDAR[e].nombre;
export const rolesFijos = id => Object.fromEntries(ORDEN_ROLES.filter(e => porClave(id)?.roles?.[e]).map(e => [porClave(id).roles[e], nombreEst(porClave(id), e)]));
/* Los cuatro roles del módulo: [{ id (guardado), estandar, nombre, desc, ayuda }]. */
export function catalogo(R, id) {
  const m = porClave(id); if (!m) return [];
  return ORDEN_ROLES.filter(e => m.roles?.[e]).map(e => ({ id: m.roles[e], estandar: e, nombre: nombreEst(m, e), desc: m.nombresRoles?.[e] ? (m.ayudaRoles?.[e] || ROLES_ESTANDAR[e].desc) : ROLES_ESTANDAR[e].desc, ayuda: m.ayudaRoles?.[e] || '' }));
}
/* Funciones propias del módulo (V&V: funciones de ensayo). El catálogo puede ampliarse en el registro. */
export function funciones(R, id) {
  const m = porClave(id); if (!m?.funciones) return [];
  const k = m.registro?.catalogo, c = k && R?.[k];
  return c && c.length ? c : Object.entries(m.funciones).map(([fid, n]) => ({ id: fid, nombre: n }));
}
export const nombreRol = (R, id, rol) => catalogo(R, id).find(r => r.id === rol)?.nombre || rol;
/* Los ids de función pueden coincidir con los de rol (V&V: «resp» es Responsable del ensayo): se buscan aparte. */
export const nombreFuncion = (R, id, f) => funciones(R, id).find(x => x.id === f)?.nombre || f;
export const gestor = id => idRol(id, 'admin');
export const textoGestor = id => `el administrador de ${porClave(id)?.nombre || id}`;
export const admiteSinAcceso = id => !!porClave(id)?.registro?.sinAcceso;
/* Registros anteriores a los roles estándar: los roles se deducen de las funciones (manifiesto: derivarDeFunciones). */
export function rolesDeducidos(id, funcionesDeLaPersona) {
  const d = porClave(id)?.registro?.derivarDeFunciones; if (!d) return [];
  return [...new Set((funcionesDeLaPersona || []).flatMap(f => d[f] || []).map(e => idRol(id, e)).filter(Boolean))];
}

// ---------------------------------------------------------------- mensajes
/* Tipo de mensaje declarado por un módulo: { tipo, nombre, de, para, estilo }. «nota» es común. */
export function tipoMensaje(t) {
  if (t === TIPO_NOTA) return { tipo: TIPO_NOTA, nombre: 'Nota', de: null, para: null, estilo: 'not' };
  for (const m of LISTA) { const d = m.mensajes?.[t]; if (d) return { tipo: t, nombre: d.nombre, de: m.id, para: d.para, estilo: d.estilo || '' }; }
  return null;
}
export const tiposMensaje = () => LISTA.flatMap(m => Object.keys(m.mensajes || {}).map(tipoMensaje));
/* Roles del módulo destino que atienden un tipo de mensaje (ids guardados; vacío: cualquier rol del módulo). */
export function atienden(t) { const d = tipoMensaje(t); return d?.para ? (modulo(d.para)?.atienden?.[t] || []).map(e => idRol(d.para, e)).filter(Boolean) : []; }

// ---------------------------------------------------------------- trazas
/* Referencias entre objetos de módulos distintos: «req:EPS-L1-001», «vv:ACT-12»… */
export const prefijo = id => modulo(id)?.trazas?.prefijo || id;
export function ref(id, objeto) { return `${prefijo(id)}:${objeto}`; }
export function leerRef(r) {
  const i = String(r || '').indexOf(':'); if (i < 1) return null;
  const p = r.slice(0, i), m = LISTA.find(x => (x.trazas?.prefijo || x.id) === p);
  return m ? { modulo: m.id, prefijo: p, objeto: r.slice(i + 1) } : null;
}

/* Enlace directo a un objeto de otro módulo: abre su página en ese objeto («?ir=req:EPS-L1-001»).
   base: ruta de app/ vista desde la página actual (desde un módulo, «../../»). */
export function urlRef(r, base = '../../') { const x = leerRef(r); return x ? `${base}${entrada(x.modulo)}?ir=${encodeURIComponent(r)}` : null; }
/* Objeto pedido en la URL para este módulo (o null): { modulo, prefijo, objeto }. */
export function refPedida(id, search = (typeof location !== 'undefined' ? location.search : '')) {
  const r = new URLSearchParams(search || '').get('ir'), x = r && leerRef(r); return x && x.modulo === id ? x : null;
}

// ---------------------------------------------------------------- carpeta y paquete
export const carpetaDatos = (P, id) => String(P).replace(/[\\/]+$/, '') + '/' + (modulo(id)?.datos || id);
export const resumenPublico = id => modulo(id)?.resumen || null;
/* Comodines de rutas del paquete: «**» cualquier número de carpetas, «*» dentro de un nombre. */
export function comodin(patron) {
  const re = String(patron).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '(?:.*/)?');
  return new RegExp('^' + re.replace(/\(\?:\.\*\/\)\?$/, '.*') + '$');
}
const REGLAS = new Map();
const coincide = (patron, r) => { if (!REGLAS.has(patron)) REGLAS.set(patron, comodin(patron)); return REGLAS.get(patron).test(r); };
/* ¿Excluye algún módulo esta ruta del paquete? */
export const excluidoDelPaquete = r => LISTA.some(m => (m.paquete?.excluir || []).some(p => coincide(p, r) || coincide(p, r + '/')));
export const documentosConRevision = () => LISTA.flatMap(m => m.paquete?.documentos || []);
export const marcadores = () => LISTA.flatMap(m => (m.marcadores || []).map(f => ({ modulo: m.id, f })));
export const almacenesNavegador = () => LISTA.flatMap(m => m.navegador || []);

// ---------------------------------------------------------------- ganchos y API pública
/* Ruta de un fichero del módulo relativa a app/ («modulos/<id>/<f>»). */
export const rutaModulo = (id, f) => `modulos/${id}/${f}`;
export const entrada = id => rutaModulo(id, modulo(id)?.entrada || 'index.html');
const cache = new Map();
/* Ganchos del módulo para el motor (crear su parte del proyecto, demo, información, paquete). */
export async function ganchos(id) {
  const m = modulo(id); if (!m?.ganchos) return {};
  if (!cache.has(id)) cache.set(id, import(new URL(`../modulos/${id}/${m.ganchos}`, import.meta.url).href).catch(e => { console.error(`Ganchos de ${id}:`, e); return {}; }));
  return cache.get(id);
}
/* Llama a un gancho en todos los módulos que lo tienen, en orden; devuelve { id: resultado }. Si el de un módulo
   falla, se anota en la consola y ese módulo no responde: los demás siguen (antes un fallo dejaba a todos sin datos). */
export async function llamar(nombreGancho, ...args) {
  const out = {};
  for (const m of LISTA) { const g = await ganchos(m.id); if (typeof g[nombreGancho] !== 'function') continue;
    try { out[m.id] = await g[nombreGancho](...args); } catch (e) { console.error(`${nombreGancho} de ${m.id}:`, e); } }
  return out;
}
