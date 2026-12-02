/* Configuración (Árbitro SWaP) dentro de Vértice: proyecto activo, identidad, roles y funciones del registro común (CCB),
   cabecera, buscador, tutorial y buzón comunes, y el almacén del motor. El Árbitro (script clásico de la página) espera
   window.ARBITRO_ALMACEN; aquí se le da un almacén con la misma superficie que el suyo de carpeta, sobre la carpeta del
   proyecto: <proyecto>/configuracion/kv/<clave>.json y versiones/<id>.json. Quien no tiene rol de edición lo ve en solo
   lectura (el almacén rechaza las escrituras). Cada cambio publica configuracion/resumen.json. */
import * as PR from '../../../motor/proyecto.js';
import { montarCabecera, centroComun } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { crearBuzon } from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import { dir, escribirResumen } from './publico.js';

const ID = 'configuracion', NOMBRE = 'Configuración', INICIO = '../../inicio.html?elegir';
const $ = s => document.querySelector(s);
const X = { io: null, ident: null, P: '', R: null, mensajes: [] };
const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);
const funciones = () => PR.funcionesDe(X.R, PR.usuarioDe(X.R, X.ident.cuenta), ID);
const esSuper = () => !!(X.R && PR.esSuper(X.R, X.ident.cuenta));
const puedeEditar = () => esSuper() || roles().some(r => ['admin', 'resp', 'tec'].includes(r));
const esCCB = () => esSuper() || funciones().some(f => ['ccb', 'presccb'].includes(f));
const toast = m => { const t = $('#toast'); if (!t) return; t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); };

class AlmacenVertice {
  constructor(io, raiz) { this.io = io; this.raiz = raiz; this.modo = 'carpeta'; this.aviso = ''; }
  async abrir() { }
  r(...p) { return [this.raiz, ...p].join('/'); }
  k(k) { return String(k).replace(/^p\.[^.]+\./, ''); }   // un único programa por proyecto de Vértice: sin el prefijo de proyecto del Árbitro
  async _leer(ruta) { const l = await this.io.leer(ruta); if (!l) return undefined; try { return JSON.parse(l.texto); } catch { return undefined; } }
  _puede() { if (!puedeEditar()) throw new Error('solo lectura: no tienes rol de edición en Configuración'); }
  get(k) { return this._leer(this.r('kv', this.k(k) + '.json')); }
  async put(k, v) { this._puede(); await this.io.escribir(this.r('kv', this.k(k) + '.json'), JSON.stringify(v)); publicarPronto(); }
  async del(k) { this._puede(); await this.io.borrar(this.r('kv', this.k(k) + '.json')).catch(() => { }); }
  async listarVersiones() {
    const es = await this.io.listar(this.r('versiones')).catch(() => []), out = [];
    for (const e of es) if (!e.d && e.n.endsWith('.json')) { const v = await this._leer(this.r('versiones', e.n)); if (v) out.push(v); }
    return out;
  }
  async agregarVersion(v, max) {
    this._puede(); const l = await this.listarVersiones(), id = l.reduce((a, x) => Math.max(a, x.id), 0) + 1;
    await this.io.escribir(this.r('versiones', id + '.json'), JSON.stringify({ ...JSON.parse(JSON.stringify(v)), id }));
    const ids = l.map(x => x.id).concat(id).sort((a, b) => a - b);
    for (const x of ids.slice(0, Math.max(0, ids.length - max))) await this.io.borrar(this.r('versiones', x + '.json')).catch(() => { });
  }
  async actualizarVersion(v) { this._puede(); await this.io.escribir(this.r('versiones', v.id + '.json'), JSON.stringify(v)); }
  async borrarVersion(id) { this._puede(); await this.io.borrar(this.r('versiones', id + '.json')).catch(() => { }); }
  async reemplazarVersiones(lista) { this._puede(); for (const x of await this.listarVersiones()) await this.borrarVersion(x.id); for (const v of lista) await this.actualizarVersion(v); }
  async borrarTodo() { this._puede(); for (const d of ['kv', 'versiones']) for (const e of await this.io.listar(this.r(d)).catch(() => [])) if (!e.d) await this.io.borrar(this.r(d, e.n)).catch(() => { }); }
}

/* ---- Resumen público: lo leen el Cuadro de mando y las trazas de los demás módulos ---- */
let tPub = null, ultimo = '';
function publicarPronto() { clearTimeout(tPub); tPub = setTimeout(publicar, 1500); }
function resumen() {
  const S = window.Store || (typeof Store !== 'undefined' ? Store : null); if (!S?.motor) return null;   // global del Árbitro
  const mo = S.motor, k = M.metricas(mo.state), e = k.elec || {}, esc = mo.esc || {};
  const a = S.arbol, els = a?.elementos ? Object.values(a.elementos) : [];
  const ruta = el => { const o = []; let x = el, n = 0; while (x && n++ < 20) { o.unshift(x.codigo); x = a.elementos[x.padre]; } return o.join(' › '); };
  return { nivel: esc.nivelActual || esc.nivel || 'L2', bloqueado: !!esc.bloqueado,
    disparadores: (esc.activos || []).map(t => { const m = /T\d/.exec(t); return { id: m ? m[0] : '', texto: t.replace(/^\[L\d\]\s*/, '') }; }),
    margenes: { masa_g: k.mtow != null ? k.mtow - k.masa : null, volumen_m3: k.volMax ? k.volMax - k.vol : null, electrico_pct: e.margenP ?? null, energia_pct: e.margenE ?? null },
    mtow_g: k.mtow ?? null, masa_g: k.masa, cdg_pct: k.cdg, cdgDesv_pct: k.desv, cdgTol_pct: k.tol, margenElecMin_pct: e.min ?? null,
    sistemas: (k.sistemas || []).map(s => ({ id: s.id, nombre: s.nombre, masa_g: s.masa, asignacion_g: s.asig, volumen_m3: s.vol, asignacion_vol_m3: s.asigVol })),
    ecoPendientes: (S.cola || []).filter(i => i.estado !== 'APLICADO').length, programa: mo.state?.aeronave?.programa || '',
    elementos: els.map(x => ({ uid: x.uid, codigo: x.codigo, nombre: x.nombre, tipo: x.tipo, ruta: ruta(x) })) };
}
async function publicar() {
  if (!puedeEditar()) return;
  try { const r = resumen(); if (!r) return; const j = JSON.stringify(r); if (j === ultimo) return; ultimo = j; await escribirResumen(X.io, X.P, r); }
  catch (e) { console.warn('resumen de Configuración:', e); }
}

let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Dónde está cada cosa en Configuración.', pasos: [
  { t: 'Configuración', x: 'El Árbitro SWaP: árbol de configuración, línea base, variaciones (ECO) con su cascada, mercado de márgenes y escalamiento L2 → L1 → L0.' },
  { t: 'Barra de estado', x: 'Nivel de decisión, masa, centro de gravedad y balance eléctrico de la configuración actual.', sel: 'barra-estado' },
  { t: 'Pestañas', x: 'Resumen, Árbol de configuración, Trader SWaP, Balance eléctrico, Pruebas V&V, Variaciones, Informes y Datos. El manual propio del Árbitro está en «Manual».', sel: '#pestanas' },
  { t: 'CCB', x: 'La disposición de una decisión escalada y la reversión con la autonomía L2 bloqueada solo las registra un miembro del CCB (función asignada en Usuarios y roles).' }] }];

async function iniciar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  if (!PR.exigirAcceso(X.R, X.ident.cuenta, ID)) return;
  // Equipo del Árbitro = personas con rol o función en Configuración; persona activa = quien entra (firma el registro de decisiones)
  const us = Object.values(X.R?.usuarios || {}).filter(u => u.activo && (u.super || PR.rolesEn(X.R, u.cuenta, ID).length || PR.funcionesDe(X.R, u, ID).length));
  const yo = PR.usuarioDe(X.R, X.ident.cuenta);
  window.__VCFG = { equipo: us.map(u => ({ id: u.clave, nombre: u.nombre, rol: [...PR.rolesEn(X.R, u.cuenta, ID).map(r => PR.nombreRol(X.R, ID, r)), ...PR.funcionesDe(X.R, u, ID).map(f => PR.nombreFuncion(X.R, ID, f))].join(', ') })),
    activa: yo?.clave || null, ccb: esCCB(), editar: puedeEditar() };
  window.__resolverAlmacen(new AlmacenVertice(X.io, dir(X.P)));
  const cab = montarCabecera($('#cab'), { modulo: NOMBRE, perfil: INICIO,
    buscar: () => abrirBuscador({ placeholder: 'Buscar elementos del árbol de configuración…', irA: [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }],
      buscar: q => { const a = window.Store?.arbol || (typeof Store !== 'undefined' ? Store.arbol : null), t = String(q || '').toLowerCase(); return Object.values(a?.elementos || {}).filter(e => !t || (e.codigo + ' ' + e.nombre).toLowerCase().includes(t)).slice(0, 40).map(e => ({ id: e.uid, titulo: `${e.codigo} · ${e.nombre}`, sub: 'Elemento de configuración', abrir: () => document.querySelector('[data-tab=arbol]')?.click() })); } }),
    tutorial: () => (tutorial ||= crearTutorial({ modulo: NOMBRE, intro: 'Visitas guiadas por Configuración.', itinerarios: ITINERARIOS, clave: 'tutorial-' + ID })).abrirLista() });
  const ficha = await PR.leerFicha(X.io, X.P).catch(() => null), rs = roles();
  cab.ponerCentro(centroComun({ ficha, P: X.P, dir: dir(X.P), estado: puedeEditar() ? 'ok' : 'solo-lectura', texto: puedeEditar() ? 'Carpeta del proyecto · conectado' : 'Carpeta del proyecto · solo lectura',
    usuario: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), roles: esSuper() ? ['Superusuario'] : [...rs.map(r => PR.nombreRol(X.R, ID, r)), ...funciones().map(f => PR.nombreFuncion(X.R, ID, f))], modulo: NOMBRE }));
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  const buzon = crearBuzon({ perfil: ID, io: () => X.io, P: () => X.P, ident: () => X.ident, nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), mensajes: () => X.mensajes, enlaces: () => [],
    conRol: () => rs.length > 0, recargar: async () => { X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []); buzon.actualizar(); }, toast, claseBoton: 'btn sm' });
  cab.ponerBuzon(buzon.boton); buzon.actualizar();
  if (!puedeEditar()) { const ro = $('#ro'); ro.hidden = false; ro.textContent = 'Solo lectura: puedes consultar y valorar variaciones, pero no se guarda nada. Editan el Técnico, el Responsable y el Administrador de Configuración.'; }
  setTimeout(publicar, 2500); setInterval(publicar, 15000);
}
iniciar().catch(e => { console.error(e); window.__resolverAlmacen?.(undefined); toast('No se pudo iniciar Configuración: ' + e.message); });
