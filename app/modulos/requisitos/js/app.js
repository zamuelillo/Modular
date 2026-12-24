/* =====================================================================
   Vértice · Requisitos — arranque, estado de la interfaz, cabecera y pestañas.
   En la app de escritorio usa la carpeta de red real (IoTauri). En un navegador funciona en modo
   demostración con una carpeta simulada (IndexedDB) y usuarios de ejemplo, para probar el flujo.
   ===================================================================== */
import * as M from './modelo.js';
import { crearSondeo } from '../../../motor/sondeo.js';
import { textoEstado } from '../../../motor/interfaz/estado.js';
import { Sincronizador } from './sync.js';
import { IoTauri, IoSimulado, KvIdb, KvMemoria } from '../../../motor/almacen/io.js';
import { esc, $, toast, modal, confirmar, opciones } from './ui.js';
import { vistaRequisitos, hayBorradores } from './v-requisitos.js';
import { cargarVV, VV, responderCambio } from './v-verificacion.js';
import * as PR from '../../../motor/proyecto.js';
import * as MOD from '../../../motor/modulos.js';
import { carpetaAlmacen, resumenRequisitos, rutaResumen, leerBaselines, baselineVigente } from './publico.js';
import { abrirAlmacen } from '../../../motor/almacen/almacen.js';
import { crearBuzon } from '../../../motor/buzon.js';
import { leerProveedores } from '../../../motor/proveedores.js';
import { resultados, ITINERARIOS } from './guia.js';
import { montarCabecera } from '../../../motor/interfaz/cabecera.js';
import { crearDeshacer, iguales, destino, ErrorCambiado } from '../../../motor/deshacer.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { vistaDiagrama } from './v-diagrama.js';
import { vistaBaselines } from './v-baselines.js';
import { vistaMatriz } from './v-matriz.js';
import { vistaConflictos } from './v-conflictos.js';
import { vistaRegistro, vistaCopias, vistaUsuarios, vistaConfig } from './v-admin.js';
import { vistaMigracion } from './v-migracion.js';
import { vistaImportar } from './v-csv.js';
import { vistaPrueba } from './v-prueba.js';

const ESCRITORIO = !!(window.__TAURI__ && window.__TAURI__.core);
export const DEMO_USUARIOS = PR.DEMO_USUARIOS;

/* Contexto compartido por las vistas. */
export const C = {
  ficha: null,
  nombreProyecto() { return this.ficha?.nombre || this.d?.proyecto?.nombre || ''; },
  codigoProyecto() { return this.ficha?.codigo || this.d?.proyecto?.codigo || ''; },
  escritorio: ESCRITORIO, io: null, ident: null, sync: null, cfgApp: {}, proyecto: '', registro: null, buzon: null, tab: 'requisitos', sel: null, filtros: { q: '', estado: '', tipo: '', origen: '', propietario: '', eliminados: false }, proveedores: [], provRev: -1,
  get d() { return this.sync?.vista; },
  roles() { return this.d ? M.rolesDe(this.d, this.ident.cuenta) : []; },
  nombre() { return PR.nombreDe(this.registro, this.ident?.cuenta, this.ident?.nombre || this.ident?.usuario); },
  esSuper() { return PR.esSuper(this.registro, this.ident?.cuenta); },
  puede(rol) { return this.roles().includes(rol); },
  render: () => render(),
  irA(tab, sel) { if (sel !== undefined) this.sel = sel; this.tab = tab === 'ajustes' ? ultimoAjuste : tab; render(); }
};
window.__C = C;     // para pruebas y diagnóstico

/* ?ir=req:<ID>: abre ese requisito (enlace directo desde otro módulo). */
function irPedido() {
  const x = MOD.refPedida('requisitos'); if (!x || !C.d) return;
  const r = Object.values(C.d.requisitos || {}).find(q => q.id === x.objeto);
  if (r) { C.tab = 'requisitos'; C.sel = r.uid; } else toast(`El requisito ${x.objeto} no existe en este proyecto`, 'err');
}
// ------------------------------------------------ persistencia local (copia por usuario y configuración)
class LocalFichero { constructor(io, ruta) { this.io = io; this.ruta = ruta; } async leer() { const l = await this.io.leer(this.ruta); return l ? JSON.parse(l.texto) : null; } async escribir(o) { await this.io.escribir(this.ruta, JSON.stringify(o)); } }
class LocalIdb { constructor(k) { this.k = k; this.kv = new KvIdb('vertice-requisitos-local'); } async leer() { return (await this.kv.get(this.k)) ?? null; } async escribir(o) { await this.kv.put(this.k, JSON.parse(JSON.stringify(o))); } }
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
async function leerCfgApp() {
  if (ESCRITORIO) { const l = await C.io.leer((await C.io.dirLocal()) + '/config.json'); return l ? JSON.parse(l.texto) : {}; }
  try { return JSON.parse(localStorage.getItem('vr-config') || '{}'); } catch { return {}; }
}
async function guardarCfgApp() {
  if (ESCRITORIO) return C.io.escribir((await C.io.dirLocal()) + '/config.json', JSON.stringify(C.cfgApp));
  try { localStorage.setItem('vr-config', JSON.stringify(C.cfgApp)); } catch { }
}

// ------------------------------------------------ arranque
async function arrancar() {
  if (ESCRITORIO) { C.io = new IoTauri(); C.ident = await C.io.identidad(); }
  else {
    let kv; try { kv = new KvIdb(); await kv.keys(''); } catch { kv = new KvMemoria(); }
    C.cfgApp = await leerCfgAppDemo();
    C.ident = PR.identidadDemo();   // la misma en los dos módulos; ?usuario=DEMO\luis abre otra pestaña con otro usuario
    C.io = new IoSimulado(kv, { ident: C.ident });
  }
  if (ESCRITORIO) C.cfgApp = await leerCfgApp();
  C.buzon = crearBuzon({ perfil: 'requisitos', io: () => C.io, P: () => C.proyecto, ident: () => C.ident, nombre: () => C.nombre(), mensajes: () => VV.mensajes, enlaces: () => VV.enlaces,
    requisitos: () => C.d ? Object.values(C.d.requisitos).filter(r => r.estado !== 'Eliminado').sort((a, b) => M.natural(a.id, b.id)) : [],
    etiquetaReq: m => C.d?.requisitos[m.requisito]?.id || m.requisitoId || '', acciones: accionesBuzon, conRol: () => C.roles().length > 0, recargar: async () => { await cargarVV(C); render(); }, toast });
  /* El proyecto activo se elige en la pantalla inicial y vale para Requisitos y V&V. */
  C.cfgApp.carpeta = (await PR.carpetaProyecto(C.io)) || C.cfgApp.carpeta || '';
  if (C.cfgApp.carpeta) await abrirCarpeta(C.cfgApp.carpeta, { silencioso: true });
  else render();
  window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); C.tab === 'requisitos' && C._guardar && C._guardar(); }
  });
}
async function leerCfgAppDemo() { try { return JSON.parse(localStorage.getItem('vr-config') || '{}'); } catch { return {}; } }

/* carpeta: la del proyecto. El almacén está en su subcarpeta requisitos/ (o en la raíz si es antiguo). */
export async function abrirCarpeta(carpeta, { silencioso } = {}) {
  C.sync?.pararSondeo(); C.alm?.parar();
  M.fijarRoles(null); C.registro = null; C.proyecto = carpeta;
  if (!ESCRITORIO) { try { await PR.asegurarDemo(C.io, carpeta); } catch (e) { console.error(e); toast('No se pudo preparar el proyecto de ejemplo: ' + e.message, 'err'); } }
  const almacen = await carpetaAlmacen(C.io, carpeta);
  await cargarRegistro();
  const local = ESCRITORIO ? new LocalFichero(C.io, (await C.io.dirLocal()) + `/copia-${hash(almacen + '|' + C.ident.cuenta)}.json`) : new LocalIdb(`copia|${almacen}|${C.ident.cuenta}`);
  const s = new Sincronizador({ io: C.io, local, ident: C.ident, carpeta: almacen });
  if (!ESCRITORIO) await PR.fijarProyecto(C.io, carpeta);
  /* El sincronizador de Requisitos a través del contrato común de almacén (modo operaciones); su lectura va en el sondeo de la página. */
  C.alm = abrirAlmacen({ io: C.io, P: carpeta, modulo: 'requisitos', ident: C.ident, motor: 'documento', modo: 'operaciones', sincronizador: s, sondeoExterno: true, rutaResumen: rutaResumen(carpeta) });
  conDeshacer(s); PILA.vaciar();
  C.sync = s; C.cfgApp.carpeta = carpeta; C.cfgApp.recientes = [carpeta, ...(C.cfgApp.recientes || []).filter(x => x !== carpeta)].slice(0, 6); await guardarCfgApp();
  let t; const sched = () => { clearTimeout(t); t = setTimeout(renderSiNoEscribe, 60); };
  s.addEventListener('cambio', sched);
  s.addEventListener('oficial', e => { if (e.detail.por && e.detail.por.cuenta !== C.ident.cuenta) toast(`Nueva revisión ${e.detail.revision} publicada por ${PR.nombreDe(C.registro, e.detail.por.cuenta)}`); });
  s.addEventListener('publicado', e => { const x = e.detail; if (x.aplicadas) toast(`Publicado: revisión ${x.revision} (${x.aplicadas} cambio${x.aplicadas > 1 ? 's' : ''})`); if (x.conflictos) toast(`${x.conflictos} cambio(s) en conflicto: revísalos en Conflictos`, 'err'); (x.avisos || []).forEach(a => toast(a)); });
  await C.alm.iniciar();
  await cargarVV(C); C.buzon.actualizar();
  irPedido();
  render();
  sondearVV();
}
/* Registro de usuarios del proyecto (usuarios/usuarios.json): los roles de Requisitos salen de ahí. */
export async function cargarRegistro() {
  let R; try { R = await PR.leerRegistro(C.io, C.proyecto); C.regError = ''; } catch (e) { C.regError = e.message; return false; }
  const cambio = (R?.revision || 0) !== (C.registro?.revision || 0) || !!R !== !!C.registro;
  if (C.ident && !PR.exigirAcceso(R, C.ident.cuenta, 'requisitos')) return false;
  C.registro = R; M.fijarRoles(R ? c => PR.rolesReq(R, c) : null);
  /* Código y nombre del proyecto: los gobierna el motor (ficha del proyecto); Requisitos solo los lee. */
  let fichaCambia = false; try { const f = await PR.leerFicha(C.io, C.proyecto); if (f && (f.revision !== C.ficha?.revision || f.nombre !== C.ficha?.nombre || f.codigo !== C.ficha?.codigo)) { C.ficha = f; fichaCambia = true; } } catch { }
  if (cambio && C.sync?.oficial) { C.sync.recalcular(); C.sync.actualizarFase(); }
  /* Proveedores y socios del proyecto (motor), para el propietario externo. */
  try { const pv = await leerProveedores(C.io, C.proyecto); if (pv.revision !== C.provRev) { C.proveedores = pv.lista; C.provRev = pv.revision; fichaCambia = true; } } catch { }
  return cambio || fichaCambia;
}
function accionesBuzon(m) {
  const r = C.d && (C.d.requisitos[m.requisito] || (m.tipo === 'limite' && Object.values(C.d.requisitos).find(x => 'req:' + x.id === m.ref))), out = [];
  if (m.tipo === 'cambio' && !m.respuesta) out.push({ etiqueta: 'Responder', primaria: true, deshabilitada: C.puede('autor') ? null : 'Responde un técnico de Requisitos', fn: () => responderCambio(C, m) });
  if (r) out.push({ etiqueta: `Abrir ${r.id}`, fn: () => C.irA('requisitos', r.uid) });
  return out;
}
/* Mientras escribes (un campo del módulo con el foco, o una ventana abierta) no se repinta: lo que llegue de la
   carpeta se pinta al salir del campo. Así no se pierde lo que estás escribiendo. */
const escribiendo = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'radio' && (a.closest('#main') || a.closest('#cab'))) || !!document.querySelector('.modal, .vbz-panel textarea:focus'); };
let renderPend = false;
function renderSiNoEscribe() { if (escribiendo()) { renderPend = true; return; } renderPend = false; render(); }
document.addEventListener('focusout', () => setTimeout(() => { if (renderPend && !escribiendo()) { renderPend = false; render(); } }, 80));
/* Lo que publica el perfil V&V (resultados, asignaciones, mensajes). No se repinta mientras escribes. */
let vvPend = false, vvTimer = null;
function sondearVV() {
  vvTimer?.parar();
  // Sondeo común: lo de V&V y el registro de usuarios fallan por separado y esperan más tras un error
  vvTimer = crearSondeo({ intervalo: 5000, tareas: [
    { id: 'vv', leer: async () => { if (await cargarVV(C)) { vvPend = true; C.buzon.actualizar(); } if (VV.error) throw new Error(VV.error); pintarPend(); await publicarResumen(); } },
    { id: 'registro', leer: async () => { if (await cargarRegistro()) vvPend = true; pintarPend(); } },
    // El documento de Requisitos (cambios de otros), cada 15 s como antes
    ...(C.alm ? [{ ...C.alm.tareaSondeo(), intervalo: 15000 }] : [])] });
  vvTimer.iniciar();
}
/* Resumen para los demás módulos (requisitos/resumen.json), sobre lo publicado y lo que publica V&V. Lo escribe quien tiene
   rol en Requisitos, solo si cambia. La baseline vigente se relee al cambiar la revisión del documento. */
let resumenHecho = '', blCache = { rev: -1, b: null };
async function publicarResumen() {
  const d = C.sync?.oficial; if (!d || !C.roles().length) return;
  if (blCache.rev !== d.revision) { try { blCache = { rev: d.revision, b: baselineVigente(await leerBaselines(C.io, C.proyecto)) }; } catch { blCache = { rev: d.revision, b: null }; } }
  const r = resumenRequisitos(d, { enlaces: VV.enlaces, resumenVV: VV.resumen, baseline: blCache.b }), t = JSON.stringify(r);
  if (t === resumenHecho) return;
  await C.alm.publicarResumen(r); resumenHecho = t;
}
const pintarPend = () => { if (vvPend && !escribiendo()) { vvPend = false; render(); } };
export function cambiarUsuarioDemo(cuenta) { PR.fijarIdentidadDemo(cuenta); location.href = location.pathname; }

// ------------------------------------------------ cabecera, pestañas, avisos
/* Estado de sincronización: el del almacén común (motor/interfaz/estado.js), con el detalle de Requisitos cuando falta el almacén */
const DETALLE = { 'sin-almacen': 'Sin almacén', 'sin-oficial': 'Falta el JSON oficial' };
function cabecera() {
  const s = C.sync, d = C.d, est = s?.estado;
  const fase = est?.publicando ? 'publicando' : est?.fase;
  const txt = !s || !C.alm ? '' : textoEstado({ ...C.alm.estado, texto: DETALLE[est.fase], conflictos: C.alm.conflictos.length });
  const roles = C.esSuper() ? 'Superusuario' : C.roles().map(r => M.ROLES[r]).join(', ') || 'solo lectura';
  return `${d ? `<span class="proj">${esc(C.codigoProyecto())} · ${esc(C.nombreProyecto())}</span>` : ''}
    ${s ? `<span class="chip sync" data-clic data-f="${fase}" id="chipSync" title="Estado de sincronización (independiente del estado de los requisitos)"><i></i>${esc(txt)}</span>` : ''}
    ${!ESCRITORIO ? `<label class="who" title="Mismo usuario en los dos módulos. Roles en Requisitos: ${esc(roles)}">Usuario <select class="inp" id="demoUser" style="width:auto;display:inline-block;padding:3px 6px">${opciones(PR.DEMO_USUARIOS.map(u => [u.cuenta, u.nombre]), C.ident.cuenta)}</select> <span class="muted small">${esc(roles)}</span></label>`
      : `<span class="who" title="Identidad de la sesión de ${esc(C.ident.fuente)}: ${esc(C.ident.cuenta)}"><b>${esc(C.nombre())}</b> · ${esc(roles)}</span>`}
    ${s && d ? `<button class="btn sm" id="btnPub" ${s.pendientes.length && !est.publicando ? '' : 'disabled'}>Publicar ahora</button>` : ''}
    <button class="btn sm ghost" id="btnCarpeta" title="Proyecto activo: ${esc(C.cfgApp.carpeta || '')}. Se cambia en la pantalla inicial.">Proyecto…</button>`;
}
/* Cabecera común del motor: Vértice Requisitos · zona del módulo · ✉ · Tutorial · Buscar · Cambiar perfil. */
const INICIO = '../../inicio.html?elegir';
const IR_A = [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }, { titulo: 'V&V', sub: 'Módulo de verificación y validación', href: '../vv/index.html' },
  { titulo: 'Usuarios y roles', sub: 'Registro de usuarios del proyecto', href: '../../usuarios.html?volver=modulos/requisitos/index.html' }];
const buscarRequisitos = () => abrirBuscador({ placeholder: 'Buscar requisitos por id, título o texto, y sistemas…', buscar: q => resultados(C, q), irA: IR_A });
let tutorial = null;
const abrirTutorialComun = () => (tutorial ||= crearTutorial({ modulo: 'Requisitos', intro: 'Visitas guiadas por el módulo Requisitos: te señalan cada parte y no cambian nada.', itinerarios: ITINERARIOS, clave: 'rq-tutorial', contexto: () => C })).abrirLista();
async function antesDeSalir() {
  return !hayBorradores(C.d) || await confirmar('Cambios sin guardar', 'Hay cambios sin guardar en la ficha de un requisito. ¿Salir igualmente?', { boton: 'Salir', peligro: true });
}
async function cambiarPerfil() { if (await antesDeSalir()) location.href = INICIO; }
let CAB = null;
/* Deshacer (motor/deshacer.js): un paso por cada guardado de un elemento existente (requisito, plan de V&V, sistema…).
   Se compara sin los campos que pone el flujo (versión, revisión, fecha, autor, estado), y deshacer es otro guardado con el
   contenido de antes, que sigue el flujo normal (si estaba aceptado, vuelve a En progreso). Crear no es un paso (lo creado se
   elimina con su flujo). Las decisiones y las publicaciones completas (importar, migrar, restaurar) vacían la pila. */
const SIST = ['ver', 'rev', 'modificado', 'modificadoPor', 'estado', 'pendienteRevision'];
const limpio = x => x == null ? undefined : Object.fromEntries(Object.entries(x).filter(([k]) => !SIST.includes(k)));
const NOMBRE_COL = { requisitos: '', planesVV: 'plan de V&V de ', sistemas: 'sistema ', relaciones: 'relación ' };
const PILA = crearDeshacer({ avisar: m => toast(m, 'err'), aplicar: async (cambios, sentido) => {
  const s = C.sync, partes = c => { const i = c.clave.indexOf('/'); return [c.clave.slice(0, i), c.clave.slice(i + 1)]; };
  for (const c of cambios) {
    const [col, uid] = partes(c), cur = s.vista?.[col]?.[uid];
    if (!iguales(limpio(cur), sentido === 'rehacer' ? c.antes : c.despues)) throw new ErrorCambiado(cur?.modificadoPor && cur.modificadoPor !== C.ident.cuenta ? PR.nombreDe(C.registro, cur.modificadoPor) : '');
  }
  for (const c of cambios) { const [col, uid] = partes(c), cur = s.vista[col][uid]; await s.guardar(col, { ...Object.fromEntries(SIST.filter(k => k in cur).map(k => [k, cur[k]])), ...M.clone(destino(c, sentido)) }); }
  render();
} });
function conDeshacer(s) {
  const guardar = s.guardar.bind(s), decidir = s.decidir.bind(s), publicarDocumento = s.publicarDocumento.bind(s);
  s.guardar = async (col, datos) => {
    const antes = limpio(s.vista?.[col]?.[datos.uid]), r = await guardar(col, datos);
    if (!PILA.aplicando && antes && NOMBRE_COL[col] != null) {
      const despues = limpio(s.vista?.[col]?.[datos.uid]), x = s.vista?.[col]?.[datos.uid] || datos;
      if (!iguales(antes, despues)) PILA.registrar({ etiqueta: `cambio en ${NOMBRE_COL[col]}${col === 'planesVV' ? (s.vista?.requisitos?.[x.requisito]?.id || '') : x.id || x.codigo || ''}`, cambios: [{ clave: col + '/' + datos.uid, antes, despues }] });
    }
    return r;
  };
  s.decidir = (...a) => { PILA.vaciar(); return decidir(...a); };
  s.publicarDocumento = (...a) => { PILA.vaciar(); return publicarDocumento(...a); };
}

const TABS = [['requisitos', 'Requisitos'], ['diagrama', 'Diagrama'], ['matriz', 'Matriz'], ['baselines', 'Baselines'], ['conflictos', 'Conflictos'], ['registro', 'Registro'], ['copias', 'Copias'], ['usuarios', 'Usuarios y roles'], ['config', 'Configuración'], ['migracion', 'Migración'], ['doors', 'Importar CSV'], ['prueba', 'Prueba técnica']];
/* Las cinco vistas de trabajo van en pestañas; el resto, dentro de «Ajustes» (con su propio menú). */
const PRINCIPALES = ['requisitos', 'diagrama', 'matriz', 'baselines', 'conflictos'], AJUSTES = TABS.filter(([k]) => !PRINCIPALES.includes(k));
const enAjustes = t => AJUSTES.some(([k]) => k === t);
let ultimoAjuste = 'config';
function pestañas() {
  const n = C.sync?.conflictos.length || 0;
  return TABS.filter(([k]) => PRINCIPALES.includes(k)).map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${C.tab === k}">${l}${k === 'conflictos' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('')
    + `<button role="tab" data-tab="ajustes" aria-selected="${enAjustes(C.tab)}" title="Registro, copias, usuarios y roles, configuración, migración, importar CSV y prueba técnica">⚙ Ajustes</button>`;
}
const menuAjustes = () => `<nav class="subtabs" role="tablist" aria-label="Ajustes">${AJUSTES.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${C.tab === k}">${l}</button>`).join('')}</nav>`;
function avisos() {
  const s = C.sync, out = []; if (!s) return '';
  if (!ESCRITORIO) out.push(`<div class="banner info">Modo demostración en el navegador: la «carpeta de red» está simulada en este navegador. Cambia de usuario arriba para probar roles, decisiones y conflictos. La app de escritorio usa la carpeta de red real.</div>`);
  if (s.estado.fase === 'sin-conexion') out.push(`<div class="banner">Sin conexión con la carpeta: sigues trabajando en tu copia local; ${s.pendientes.length} cambio(s) se publicarán al recuperar la conexión. <span class="muted small">${esc(s.estado.error || '')}</span> <button class="btn sm" data-acc="reintentar">Reintentar</button></div>`);
  else if (s.estado.error && s.pendientes.length) out.push(`<div class="banner err">${esc(s.estado.error)} <button class="btn sm" data-acc="reintentar">Reintentar</button></div>`);
  if (s.conflictos.length && C.tab !== 'conflictos') out.push(`<div class="banner err">${s.conflictos.length} cambio(s) no se han publicado porque chocan con la versión de red. <button class="btn sm" data-tab="conflictos">Resolver</button></div>`);
  if (s.oficial && !C.roles().length) out.push(`<div class="banner">${esc(C.nombre())} (<span class="mono">${esc(C.ident.cuenta)}</span>) no tiene rol en Requisitos: lo ves todo en <b>solo lectura</b> y puedes comentar en el buzón. Los roles los asigna el administrador de Requisitos o un superusuario, en la pantalla inicial.</div>`);
  if (s.oficial && !C.registro && !C.regError && C.puede('admin')) out.push(`<div class="banner info">Este proyecto todavía no tiene el registro de usuarios común a Requisitos y V&amp;V. <button class="btn sm" data-tab="usuarios">Crearlo</button></div>`);
  if (s.vista && s._integridad && !s._integridad.ok) out.push(`<div class="banner err">El registro no cuadra: el JSON se ha modificado fuera de la aplicación. <button class="btn sm" data-tab="registro">Ver detalles</button></div>`);
  return out.join('');
}
let ultimaRev = -1;
async function comprobarIntegridad() { const s = C.sync; if (!s?.oficial || s.oficial.revision === ultimaRev) return; ultimaRev = s.oficial.revision; s._integridad = await M.verificarRegistro(s.oficial); if (!s._integridad.ok) render(); }

// ------------------------------------------------ pantallas sin almacén
function pantallaInicio() {
  const s = C.sync;
  if (!C.cfgApp.carpeta || !s) return `<div class="view"><div class="welcome card"><h2>Elige el proyecto</h2>
    <p>El almacén es un único fichero <span class="mono">requisitos.json</span> en una carpeta de red compartida. Cada usuario trabaja con su copia local y publica sus cambios; si dos personas cambian lo mismo, se muestra el conflicto en lugar de sobrescribir.</p>
    <p>El proyecto (su carpeta, con Requisitos, usuarios, V&amp;V y mensajes) se abre, crea o importa en la <b>pantalla inicial</b> y vale para todos los módulos.</p>
    <div class="row"><button class="btn primary" id="btnElegir">Ir a la pantalla inicial</button></div>
    ${(C.cfgApp.recientes || []).length ? `<h4>Recientes</h4>${C.cfgApp.recientes.map(r => `<button class="btn sm" data-reciente="${esc(r)}">${esc(r)}</button>`).join(' ')}` : ''}</div></div>`;
  if (s.estado.fase === 'sin-almacen' || s.estado.fase === 'sin-oficial') return `<div class="view"><div class="welcome card"><h2>No hay almacén en esta carpeta</h2>
    <p class="mono small">${esc(C.cfgApp.carpeta)}</p>
    ${s.estado.error ? `<div class="note err">${esc(s.estado.error)}</div>` : ''}
    <p>Puedes crear uno nuevo: tu cuenta (<b class="mono">${esc(C.ident.cuenta)}</b>) será la administradora inicial. Antes de usarlo en producción, ejecuta la <b>prueba técnica</b> desde dos equipos sobre esta misma carpeta.</p>
    <div class="grid2"><label class="f"><span>Nombre del proyecto</span><input class="inp" id="nNombre" placeholder="UAV-X1"></label><label class="f"><span>Código</span><input class="inp mono" id="nCodigo" placeholder="UAV"></label></div>
    <div class="row"><button class="btn primary" id="btnCrear">Crear almacén</button><button class="btn" id="btnElegir">Elegir otro proyecto</button><button class="btn" data-tab="prueba">Prueba técnica</button></div></div></div>`;
  return null;
}

// ------------------------------------------------ render
const VISTAS = { requisitos: vistaRequisitos, diagrama: vistaDiagrama, matriz: vistaMatriz, baselines: vistaBaselines, conflictos: vistaConflictos, registro: vistaRegistro, copias: vistaCopias, usuarios: vistaUsuarios, config: vistaConfig, migracion: vistaMigracion, doors: vistaImportar, prueba: vistaPrueba };
/* Repintar sin perder el sitio: si sigues en la misma pestaña y el mismo requisito, se conserva el desplazamiento
   de la página y de los paneles con desplazamiento propio (árbol, ficha…). */
let ultimaVista = '';
export function render() {
  const vista = C.tab + '|' + (C.sel || ''), misma = vista === ultimaVista; ultimaVista = vista;
  const y = scrollY, paneles = misma ? [...document.querySelectorAll('#main [id], #main .scroll')].filter(e => e.scrollTop > 0).map(e => [e.id ? '#' + e.id : null, e.scrollTop]).filter(x => x[0]) : [];
  pintar();
  if (misma) { for (const [sel, top] of paneles) { const e = document.querySelector(sel); if (e) e.scrollTop = top; } if (Math.abs(scrollY - y) > 1) scrollTo(0, y); }
}
function pintar() {
  CAB ||= montarCabecera($('#cab'), { modulo: 'Requisitos', tutorial: abrirTutorialComun, buscar: buscarRequisitos, perfil: INICIO, antesDeSalir, deshacer: PILA });
  CAB.ponerCentro(C.io ? cabecera() : '');
  CAB.ponerBuzon(C.buzon && C.proyecto ? C.buzon.boton : null);
  const main = $('#main'), sinAlmacen = C.tab !== 'prueba' ? pantallaInicio() : null;
  $('#tabs').hidden = !C.sync?.vista; $('#tabs').innerHTML = pestañas();
  $('#banners').innerHTML = C.sync ? avisos() : '';
  if (sinAlmacen && !(C.tab === 'prueba' && C.sync)) { main.innerHTML = sinAlmacen; }
  else if (!C.sync?.vista && C.tab !== 'prueba') { main.innerHTML = pantallaInicio() || '<div class="empty">Cargando…</div>'; }
  else if (enAjustes(C.tab)) { ultimoAjuste = C.tab; main.innerHTML = `<div class="ajustes">${menuAjustes()}<div id="ajustes-v"></div></div>`; VISTAS[C.tab](main.querySelector('#ajustes-v'), C); }
  else { const v = VISTAS[C.tab] || vistaRequisitos; v(main, C); }
  enlazar(); comprobarIntegridad();
}
function enlazar() {
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => C.irA(b.dataset.tab));
  const pub = $('#btnPub'); if (pub) pub.onclick = () => C.sync.publicar();
  const ch = $('#chipSync'); if (ch) ch.onclick = () => estadoSincronizacion();
  document.querySelectorAll('[data-acc=reintentar]').forEach(b => b.onclick = () => C.sync.publicar());
  const du = $('#demoUser'); if (du) du.onchange = e => cambiarUsuarioDemo(e.target.value);
  const bc = $('#btnCarpeta'); if (bc) bc.onclick = cambiarPerfil;
  const be = $('#btnElegir'); if (be) be.onclick = cambiarPerfil;
  document.querySelectorAll('[data-reciente]').forEach(b => b.onclick = () => abrirCarpeta(b.dataset.reciente));
  const cr = $('#btnCrear'); if (cr) cr.onclick = async () => {
    const nombre = $('#nNombre').value.trim(), codigo = $('#nCodigo').value.trim().toUpperCase();
    if (!nombre || !codigo) return toast('Indica nombre y código', 'err');
    try { await C.sync.crearAlmacen({ nombre, codigo, nombreUsuario: C.ident.usuario }); toast('Almacén creado'); C.irA('config'); } catch (e) { toast(e.message, 'err'); }
  };
}
async function elegirCarpeta() {
  if (!ESCRITORIO) {
    modal(`<h2>Carpeta (demostración)</h2><p>En el navegador la carpeta está simulada. Puedes usar otra carpeta simulada vacía para probar la creación y la migración.</p>
      <label class="f"><span>Carpeta</span><input class="inp mono" id="dc" value="${esc(C.cfgApp.carpeta || 'demo/UAV-X1')}"></label>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" id="ok">Abrir</button></div>`,
      (box, cerrar) => box.querySelector('#ok').onclick = () => { cerrar(); abrirCarpeta(box.querySelector('#dc').value.trim()); });
    return;
  }
  const r = await C.io.elegirCarpeta(); if (r) abrirCarpeta(r);
}
function estadoSincronizacion() {
  const s = C.sync, e = s.estado;
  modal(`<h2>Sincronización</h2>
    <table class="t"><tr><td>Carpeta</td><td class="mono small">${esc(s.carpeta)}</td></tr>
    <tr><td>Revisión oficial conocida</td><td>${s.oficial ? 'r' + s.oficial.revision + (s.oficial.publicadoPor ? ` · ${esc(s.oficial.publicadoPor.cuenta)} · ${new Date(s.oficial.publicadoPor.fecha).toLocaleString('es-ES')}` : '') : '—'}</td></tr>
    <tr><td>Cambios pendientes</td><td>${s.pendientes.length} (${s.conflictos.length} en conflicto)</td></tr>
    <tr><td>Conexión</td><td>${e.red === false ? 'sin conexión' : e.red ? 'correcta' : '—'}${e.error ? ` · <span class="muted">${esc(e.error)}</span>` : ''}</td></tr>
    <tr><td>Última publicación propia</td><td>${e.ultimo ? new Date(e.ultimo).toLocaleString('es-ES') : '—'}</td></tr>
    <tr><td>Identidad</td><td class="mono">${esc(C.ident.cuenta)} · ${esc(C.ident.equipo)} <span class="muted">(${esc(C.ident.fuente)})</span></td></tr></table>
    ${s.pendientes.length ? `<h4 style="margin-top:12px">Pendientes</h4><table class="t">${s.pendientes.map(o => `<tr><td class="mono small">${esc(o.tipo)}</td><td>${esc(descOp(o))}</td><td>${o.conflicto ? '<span style="color:var(--fail)">conflicto</span>' : ''}</td></tr>`).join('')}</table>` : ''}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="ref">Comprobar ahora</button><button class="btn primary" id="pub" ${s.pendientes.length ? '' : 'disabled'}>Publicar</button><button class="btn" data-cerrar>Cerrar</button></div>`,
    (box, cerrar) => { box.querySelector('#ref').onclick = async () => { await s.refrescar(); cerrar(); }; box.querySelector('#pub').onclick = async () => { cerrar(); await s.publicar(); }; });
}
export function descOp(o) {
  const d = C.d;
  if (o.tipo === 'guardar') { const x = o.datos; return `${o.base ? 'Editar' : 'Crear'} ${({ requisitos: 'requisito', planesVV: 'plan VV', relaciones: 'relación', sistemas: 'sistema' })[o.col] || o.col} ${x.id || x.codigo || (o.col === 'planesVV' ? (d?.requisitos[x.requisito]?.id || '') : '')}`; }
  if (o.tipo === 'decision') return `${d?.requisitos[o.requisito]?.id || ''}: ${o.de} → ${o.a}`;
  if (o.tipo === 'usuario') return `Roles de ${o.objetivo}: ${o.roles.join(', ')}`;
  if (o.tipo === 'config') return 'Configuración del proyecto';
  return o.tipo;
}

arrancar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="view"><div class="note err">No se pudo iniciar: ${esc(e.message)}</div></div>`; });
