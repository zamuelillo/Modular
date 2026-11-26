/* =====================================================================
   Módulos de Vértice: lo que el motor sabe de ellos sale de sus manifiestos (app/modulos/<id>/modulo.json,
   reunidos en app/modulos/indice.js). Añadir un módulo no toca el motor.

   Del manifiesto se toman: nombre, icono, entrada y tecla (pantalla inicial); carpeta de datos; roles,
   quién los gestiona y su clave en el registro de usuarios; tipos de mensaje (origen, destino y quién los
   atiende); prefijo de las trazas; resumen público; ficheros del paquete; ganchos (js/motor.js) y API
   pública para otros módulos (js/publico.js). Sin dependencias del DOM.
   ===================================================================== */
import { MODULOS as INDICE } from '../modulos/indice.js';

let LISTA = INDICE.slice();
export const TIPO_NOTA = 'nota';

/* Todos los módulos (siempre activos), en el orden de su tecla. */
export const modulos = () => LISTA;
export const ids = () => LISTA.map(m => m.id);
export const modulo = id => LISTA.find(m => m.id === id) || null;
export const nombre = id => modulo(id)?.nombre || id;
/* Solo para pruebas: añadir o retirar un manifiesto en memoria. */
export function registrar(m) { LISTA = LISTA.filter(x => x.id !== m.id).concat(m).sort((a, b) => String(a.tecla ?? '9').localeCompare(String(b.tecla ?? '9')) || a.id.localeCompare(b.id)); }
export function olvidar(id) { LISTA = LISTA.filter(m => m.id !== id); }

// ---------------------------------------------------------------- registro de usuarios
/* Clave de cada módulo en el registro (u[clave] = roles). Se admite el id o la clave. */
export const claveRegistro = id => (modulo(id) || LISTA.find(m => m.registro?.clave === id))?.registro?.clave || id;
export const porClave = c => LISTA.find(m => (m.registro?.clave || m.id) === c) || modulo(c);
export const rolesFijos = id => modulo(id)?.roles || {};
/* Roles de un módulo en este registro: los del manifiesto o, si el módulo los amplía, su catálogo en el registro. */
export function catalogo(R, id) {
  const m = porClave(id); if (!m) return [];
  const k = m.registro?.catalogo, c = k && R?.[k];
  return c && c.length ? c : Object.entries(m.roles || {}).map(([rid, n]) => ({ id: rid, nombre: n }));
}
export const nombreRol = (R, id, rol) => catalogo(R, id).find(r => r.id === rol)?.nombre || rolesFijos(id)[rol] || rol;
export const gestor = id => porClave(id)?.gestionaRoles || null;
export const admiteSinAcceso = id => !!porClave(id)?.registro?.sinAcceso;

// ---------------------------------------------------------------- mensajes
/* Tipo de mensaje declarado por un módulo: { tipo, nombre, de, para, estilo }. «nota» es común. */
export function tipoMensaje(t) {
  if (t === TIPO_NOTA) return { tipo: TIPO_NOTA, nombre: 'Nota', de: null, para: null, estilo: 'not' };
  for (const m of LISTA) { const d = m.mensajes?.[t]; if (d) return { tipo: t, nombre: d.nombre, de: m.id, para: d.para, estilo: d.estilo || '' }; }
  return null;
}
export const tiposMensaje = () => LISTA.flatMap(m => Object.keys(m.mensajes || {}).map(tipoMensaje));
/* Roles del módulo destino que atienden un tipo de mensaje (vacío: cualquier rol del módulo). */
export function atienden(t) { const d = tipoMensaje(t); return d?.para ? (modulo(d.para)?.atienden?.[t] || []) : []; }

// ---------------------------------------------------------------- trazas
/* Referencias entre objetos de módulos distintos: «req:EPS-L1-001», «vv:ACT-12»… */
export const prefijo = id => modulo(id)?.trazas?.prefijo || id;
export function ref(id, objeto) { return `${prefijo(id)}:${objeto}`; }
export function leerRef(r) {
  const i = String(r || '').indexOf(':'); if (i < 1) return null;
  const p = r.slice(0, i), m = LISTA.find(x => (x.trazas?.prefijo || x.id) === p);
  return m ? { modulo: m.id, prefijo: p, objeto: r.slice(i + 1) } : null;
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
/* Llama a un gancho en todos los módulos que lo tienen, en orden; devuelve { id: resultado }. */
export async function llamar(nombreGancho, ...args) {
  const out = {};
  for (const m of LISTA) { const g = await ganchos(m.id); if (typeof g[nombreGancho] === 'function') out[m.id] = await g[nombreGancho](...args); }
  return out;
}
