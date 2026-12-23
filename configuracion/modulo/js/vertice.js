/* Configuración (Árbitro SWaP) dentro de Modular: proyecto activo, identidad, roles y funciones del registro común (CCB),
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
import { crearTraza, leerEnlaces } from '../../../motor/enlaces.js';
import { ids as modulos } from '../../../motor/modulos.js';
import { montarTrazas, olvidarCache } from '../../../motor/interfaz/trazas.js';
import { leerLimites, leerOficial } from '../../requisitos/js/publico.js';
import { dir, escribirResumen, leerResumen, rutaVinculos } from './publico.js';
import { candidatos, vigentes } from './limites.js';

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
  k(k) { return String(k).replace(/^p\.[^.]+\./, ''); }   // un único programa por proyecto de Modular: sin el prefijo de proyecto del Árbitro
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
  const mo = S.motor, k = M.metricas(mo.state), A = M.agregados(mo.state), e = k.elec || {}, esc = mo.esc || {};
  const a = S.arbol, els = a?.elementos ? Object.values(a.elementos) : [];
  const ruta = el => { const o = []; let x = el, n = 0; while (x && n++ < 20) { o.unshift(x.codigo); x = a.elementos[x.padre]; } return o.join(' › '); };
  return { nivel: esc.nivelActual || esc.nivel || 'L2', bloqueado: !!esc.bloqueado,
    disparadores: (esc.activos || []).map(t => { const m = /T\d/.exec(t); return { id: m ? m[0] : '', texto: t.replace(/^\[L\d\]\s*/, '') }; }),
    margenes: { masa_g: k.mtow != null ? k.mtow - k.masa : null, volumen_m3: k.volMax ? k.volMax - k.vol : null, electrico_pct: e.margenP ?? null, energia_pct: e.margenE ?? null },
    mtow_g: k.mtow ?? null, masa_g: k.masa, cdg_pct: k.cdg, cdgDesv_pct: k.desv, cdgTol_pct: k.tol, margenElecMin_pct: e.min ?? null,
    sistemas: (k.sistemas || []).map(s => ({ id: s.id, nombre: s.nombre, masa_g: s.masa, asignacion_g: s.asig, volumen_m3: s.vol, asignacion_vol_m3: s.asigVol })),
    ecoPendientes: (S.cola || []).filter(i => i.estado !== 'APLICADO').length, programa: mo.state?.aeronave?.programa || '', cambios: cambiosAplicados(mo),
    elementos: els.map(x => ({ uid: x.uid, codigo: x.codigo, nombre: x.nombre, tipo: x.tipo, ruta: ruta(x), masa_g: A[x.codigo]?.masa ?? x.swap?.masa_g ?? null, ...(x.bom?.pn ? { pn: x.bom.pn, rev: x.bom.rev || 'A', mb: Bom.de(x).mb } : {}) })),
    bom: (() => { try { const b = Bom.plana(a); return { pn: b.filas.filter(f => !f.sinPN).length, comprados: b.filas.filter(f => f.mb !== 'MAKE').length, sinPN: b.sinPN.length }; } catch { return null; } })() };
}
/* Asignaciones que decide el Árbitro (L0: aeronave, si no la fija un requisito; L1: por sistema). */
const num = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
function asignaciones() {
  const S = window.Store || (typeof Store !== 'undefined' ? Store : null), mo = S?.motor; if (!mo) return {};
  const a = mo.state.aeronave || {}, k = M.metricas(mo.state), out = {}, prog = a.programa || 'la aeronave';
  const pon = (clave, o) => { out[clave] = o; };
  if (a.mtow_g > 0) pon('L0.mtow', { nivel: 'L0', titulo: 'Masa máxima al despegue', texto: `La masa total de ${prog} no superará ${num(a.mtow_g, 1)} g (MTOW).`, valor: num(a.mtow_g, 1), unidad: 'g', dir: '<=' });
  if (a.volumenMax_m3 > 0) pon('L0.volumen', { nivel: 'L0', titulo: 'Volumen máximo', texto: `El volumen total de ${prog} no superará ${num(a.volumenMax_m3, 5)} m³.`, valor: num(a.volumenMax_m3, 5), unidad: 'm³', dir: '<=' });
  if (a.cdgIdeal_pct != null && a.cdgTolerancia_pct != null) pon('L0.cdg', { nivel: 'L0', titulo: 'Centro de gravedad longitudinal', texto: `El centro de gravedad longitudinal de ${prog} estará en ${num(a.cdgIdeal_pct, 2)} ± ${num(a.cdgTolerancia_pct, 2)} % de la longitud de referencia.`, valor: `${num(a.cdgIdeal_pct, 2)}±${num(a.cdgTolerancia_pct, 2)}`, unidad: '%', dir: '=' });
  if (a.margenElecMin_pct > 0) pon('L0.elec', { nivel: 'L0', titulo: 'Margen eléctrico mínimo', texto: `El margen de potencia y de energía de ${prog} no será inferior al ${num(a.margenElecMin_pct, 1)} %.`, valor: num(a.margenElecMin_pct, 1), unidad: '%', dir: '>=' });
  if (a.autonomia_min > 0) pon('L0.autonomia', { nivel: 'L0', titulo: 'Autonomía eléctrica', texto: `La batería de ${prog} cubrirá la demanda no cubierta por los generadores durante ${num(a.autonomia_min, 0)} min.`, valor: num(a.autonomia_min, 0), unidad: 'min', dir: '>=' });
  for (const s of k.sistemas || []) {
    if (s.asig != null) pon('L1.masa.' + s.id, { nivel: 'L1', padreClave: 'L0.mtow', titulo: `Asignación de masa · ${s.nombre}`, texto: `La masa del sistema ${s.nombre} no superará ${num(s.asig, 1)} g.`, valor: num(s.asig, 1), unidad: 'g', dir: '<=' });
    if (s.asigVol != null) pon('L1.volumen.' + s.id, { nivel: 'L1', padreClave: 'L0.volumen', titulo: `Asignación de volumen · ${s.nombre}`, texto: `El volumen del sistema ${s.nombre} no superará ${num(s.asigVol, 5)} m³.`, valor: num(s.asigVol, 5), unidad: 'm³', dir: '<=' });
  }
  const T = topes()?.aeronave || {}; for (const [k, c] of [['mtow_g', 'L0.mtow'], ['volumenMax_m3', 'L0.volumen'], ['autonomia_min', 'L0.autonomia']]) if (T[k]) delete out[c];   // las fija un requisito
  return out;
}
/* Una decisión por cada cambio de asignaciones: autoridad CCB si cambia algo de nivel L0, foro L1 si solo cambian sistemas. */
function decisionNueva(previo, ahora, decisiones) {
  const claves = Object.keys(ahora).filter(c => !previo[c] || String(previo[c].valor) !== String(ahora[c].valor)); if (!claves.length) return null;
  const S = window.Store || (typeof Store !== 'undefined' ? Store : null), mo = S.motor, eco = mo.historial?.at(-1)?.eco || null;
  const n = (decisiones.reduce((m, d) => Math.max(m, +String(d.id).slice(2) || 0), 0)) + 1;
  return { id: 'D-' + String(n).padStart(3, '0'), fecha: new Date().toISOString(), por: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), cuenta: X.ident.cuenta,
    nivel: claves.some(c => c.startsWith('L0.')) ? 'CCB' : 'L1', eco, claves,
    texto: claves.map(c => `${ahora[c].titulo}: ${previo[c] ? previo[c].valor + ' → ' : ''}${ahora[c].valor} ${ahora[c].unidad}`).join(' · ') };
}
/* Variaciones aplicadas (registro de decisiones del Árbitro): elementos afectados (con sus antecesores) y categoría del
   cambio, para que V&V marque «re-verificar» las actividades que dependen de ellos y son sensibles a esa categoría. */
const CAT = a => /^masa/.test(a) ? ['MASA'] : /^[xyz]_mm$/.test(a) ? ['POSICION'] : /^(elec|potencia|capacidad)/.test(a) ? ['ELECTRICO'] : ['GEOMETRIA'];
function cambiosAplicados(mo) {
  const st = mo.state, nodo = id => st.nodos?.[id] ? id : st.parametros?.[id]?.nodo || null;
  const antecesores = id => { const o = []; let x = id, n = 0; while (x && st.nodos?.[x] && n++ < 20) { o.push(x); x = st.nodos[x].padre; } return o; };
  const L = (typeof Registro !== 'undefined' ? Registro.lista : []) || [];
  return L.filter(e => e.tipo === 'ECO_APLICADO' && e.datos?.eco).slice(-100).map(e => {
    const cs = e.datos.cambios || [], els = new Set(), cats = new Set();
    for (const c of cs) { const n = nodo(c.objetivo); if (n) antecesores(n).forEach(x => els.add(x)); if (st.parametros?.[c.objetivo]) { els.add(c.objetivo); cats.add('GEOMETRIA'); }
      (c.accion === 'MOD' ? CAT(String(c.atributo || '')) : ['MASA', 'POSICION', 'ELECTRICO']).forEach(k => cats.add(k)); }
    return { eco: e.datos.eco, fecha: e.fecha, nivel: e.datos.nivel || '', detalle: e.detalle, elementos: [...els], categorias: [...cats] };
  });
}
async function publicar() {
  if (!puedeEditar() || practica()) return;
  try {
    const r = resumen(); if (!r) return;
    const ant = await leerResumen(X.io, X.P).catch(() => null), asig = asignaciones(), decisiones = ant?.decisiones || [];
    const dec = ant?.asignaciones ? decisionNueva(ant.asignaciones, asig, decisiones) : (Object.keys(asig).length ? { id: 'D-001', fecha: new Date().toISOString(), por: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), cuenta: X.ident.cuenta, nivel: 'CCB', eco: null, claves: Object.keys(asig), texto: 'Línea base inicial de Configuración' } : null);
    if (dec) decisiones.push(dec);
    Object.assign(r, { asignaciones: asig, decisiones: decisiones.slice(-200), revision: (ant?.revision || 0) + (dec ? 1 : 0) });
    r.disposiciones = Registro.lista.filter(e => e.tipo === 'DISPOSICION').slice(-100).map(e => ({ fecha: e.fecha, nivel: e.datos?.nivel || '', nota: e.nota || '', adr: e.datos?.adr || null, por: e.quien }));
    r.reparto = Object.values(Store.arbol?.elementos || {}).flatMap(x => { const s = r.sistemas.find(y => y.id === x.codigo); return s ? [{ uid: x.uid, codigo: x.codigo, nombre: s.nombre, masa_g: s.asignacion_g, volumen_m3: s.asignacion_vol_m3,
      decision: decisiones.findLast(d => d.claves.some(c => c === 'L1.masa.' + s.id || c === 'L1.volumen.' + s.id))?.id || null }] : []; });
    const j = JSON.stringify({ ...r, generado: 0 }); if (j === ultimo) return; ultimo = j;
    await escribirResumen(X.io, X.P, r);
    if (dec) await MEN.enviarMensaje(X.io, X.P, { tipo: 'asignacion', de: 'configuracion', texto: `${dec.id} (${dec.nivel === 'CCB' ? 'CCB' : 'foro L1'}${dec.eco ? ' · ' + dec.eco : ''}): ${dec.texto}.`, por: dec.por, cuenta: X.ident.cuenta, rol: true }).catch(() => { });
  }
  catch (e) { console.warn('resumen de Configuración:', e); }
}

let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Dónde está cada cosa en Configuración.', pasos: [
  { t: 'Configuración', x: 'El Árbitro SWaP: árbol de configuración, línea base, variaciones (ECO) con su cascada, mercado de márgenes y escalamiento L2 → L1 → L0.' },
  { t: 'Barra de estado', x: 'Nivel de decisión, masa, centro de gravedad y balance eléctrico de la configuración actual.', sel: 'barra-estado' },
  { t: 'Pestañas', x: 'Resumen, Árbol de configuración (con la EBOM y la BOM), Trader SWaP, Balance eléctrico, V&V (actividades del módulo V&V ligadas a elementos del árbol), Variaciones, Informes y Datos. «Asistente» guía la línea base y «📘 Manual» abre el manual de Configuración de Modular.', sel: '#pestanas' },
  { t: 'CCB', x: 'La disposición de una decisión escalada y la reversión con la autonomía L2 bloqueada solo las registra un miembro del CCB (función asignada en Usuarios y roles).' }] }];

/* Resumen del módulo V&V (actividades con «Depende de (Configuración)») para la pestaña V&V del Árbitro. */
let vvUlt = '';
async function cargarVV() {
  try {
    const VV = await import('../../vv/js/publico.js'), r = await VV.leerResumen(X.io, X.P), j = JSON.stringify(r?.ensayos || null);
    if (j === vvUlt) return; vvUlt = j; window.__VV_RES = r || null;
    document.querySelectorAll('vista-vv, dashboard-arbitro, barra-estado, vista-arbol').forEach(v => v.programar?.());
  } catch { /* sin V&V en este proyecto */ }
}
/* Límites de Requisitos: el Trader los asume (Topes, en el Árbitro). Solo se guarda de qué requisito sale cada uno de los de la
   aeronave (kv/limites.json). Los enlaces, que pueden ser miles, se leen al entrar y al volver a la ventana. */
const L = { limites: null, vinculos: {}, enlaces: [], firma: '' };
const repintar = () => document.querySelectorAll('dashboard-arbitro, vista-arbol, vista-asistente, panel-simulador').forEach(v => v.programar?.());
async function cargarLimites(conEnlaces = false) {
  try {
    const [limites, v, enlaces, mensajes] = await Promise.all([leerLimites(X.io, X.P), X.io.leer(rutaVinculos(X.P)), conEnlaces ? leerEnlaces(X.io, X.P) : L.enlaces, MEN.leerMensajes(X.io, X.P)]);
    const vinculos = v ? JSON.parse(v.texto) : {}, sinRequisitos = !limites && !Object.keys(vinculos).length && !await leerOficial(X.io, X.P);   // el proyecto no usa Requisitos: no hay topes
    X.mensajes = mensajes; Object.assign(L, { limites: sinRequisitos ? new Map() : limites, vinculos, enlaces });
  } catch { L.limites = null; }   // sin poder leerlos no se decide nada
  const firma = JSON.stringify([L.limites && [...L.limites], L.vinculos, L.enlaces.length, L.enlaces.filter(e => e.activo).length, X.mensajes.filter(m => m.tipo === 'limite').map(m => [m.uid, m.respuesta?.estado])]); if (firma === L.firma) return; L.firma = firma;
  if (typeof Store !== 'undefined' && Store.motor) { const n = Store.asumirLimites(); if (n) toast('Configuración ha asumido los límites nuevos de los requisitos.'); Store.revisarEsperas(); repintar(); }
}
const topes = () => vigentes({ ...L, elementos: Object.values((typeof Store !== 'undefined' && Store.arbol?.elementos) || {}) });
async function vincular(clave, ref) {
  if (!puedeEditar()) throw new Error('no tienes rol de edición en Configuración');
  const v = { ...L.vinculos }; if (ref) v[clave] = ref; else delete v[clave];
  await X.io.escribir(rutaVinculos(X.P), JSON.stringify(v)); await cargarLimites();
}
/* Solicitudes de cambio a un requisito. Las decide Requisitos; aquí se mandan, se leen sus respuestas y se cierran las que sobran. */
const TX = { masa: ['masa', 'g'], volumen: ['volumen', 'm³'], potencia: ['potencia', 'W'], tiempo: ['autonomía', 'min'] };
const firmaDe = () => ({ por: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), cuenta: X.ident.cuenta, rol: true });
async function solicitar(lista) {
  if (!puedeEditar()) throw new Error('no tienes rol de edición en Configuración');
  const uids = [];
  try {
    for (const s of lista) {
      const [nombre, unidad] = TX[s.magnitud], quien = s.eco ? `La variación ${s.eco} «${s.titulo}»` : 'La configuración actual';
      const m = await MEN.enviarMensaje(X.io, X.P, { tipo: 'limite', de: ID, requisitoId: s.id, ref: s.ref, eco: s.eco || '', codigo: s.codigo, magnitud: s.magnitud, actual: s.actual, necesario: s.necesario, unidad, motivo: s.motivo, origen: s.origen || '',
        asunto: `Cambiar el límite de ${nombre} de ${s.id}`, texto: `${quien} necesita ${num(s.necesario, 6)} ${unidad} de ${nombre} en ${s.codigo}; ${s.id} admite ${num(s.actual, 6)} ${unidad}. Motivo: ${s.motivo}${s.origen ? ` Origen externo: ${s.origen}.` : ''}`, ...firmaDe() });
      uids.push(m.uid); X.mensajes.unshift({ ...m, respuesta: null, comentarios: [], leidos: [] });
    }
  } catch (e) { await cerrar(uids, { estado: 'no procede', texto: 'No se pudo enviar completa.' }).catch(() => { }); throw e; }
  return uids;
}
const respuesta = uid => X.mensajes.find(m => m.uid === uid)?.respuesta || null;
async function cerrar(uids, r) {
  for (const uid of uids) { const x = await MEN.responder(X.io, X.P, uid, { perfil: ID, ...r, ...firmaDe() }), m = X.mensajes.find(y => y.uid === uid); if (m) m.respuesta = x; }
}
/* Si el exceso actual ya se ha pedido y espera respuesta. */
const pedido = e => X.mensajes.some(m => m.tipo === 'limite' && !m.eco && !m.respuesta && m.ref === e.ref && m.magnitud === e.magnitud && (e.min ? m.necesario <= e.necesario : m.necesario >= e.necesario));
/* Arquitectura, si está en el proyecto: sus equipos, para el árbol, y sus ADR aceptados, para el CCB. */
const Q = { recursos: null, adrs: null };
/* El modo práctica del manual usa datos de mentira: ni se publican ni se enlazan con los del proyecto. */
const practica = () => typeof Manual !== 'undefined' && !!Manual.s?.practica;
async function cargarArquitectura() {
  if (!modulos().includes('arquitectura')) return;
  try { const A = await import('../../arquitectura/js/publico.js'), Mo = await A.leerModelo(X.io, X.P); Q.recursos = A.recursosDe(Mo); Q.adrs = A.adrAceptadosDe(Mo); }
  catch { Q.adrs ||= []; }   // sin poder leerla se sigue preguntando, pero no hay ADR que citar
  repintar();
}
const deEquipo = () => L.enlaces.filter(e => e.activo && [e.de, e.a].some(x => String(x).startsWith('cfg:') && Store.arbol?.elementos[x.slice(4)]) && Q.recursos.some(r => r.ref === e.de || r.ref === e.a));
const recursosSinElemento = () => { if (!Q.recursos || !puedeEditar() || practica()) return null; const ya = new Set(deEquipo().flatMap(e => [e.de, e.a])); return Q.recursos.filter(r => !ya.has(r.ref)); };
const elementosConRecurso = () => Q.recursos && new Set(deEquipo().map(e => String(e.de).startsWith('cfg:') ? e.de.slice(4) : e.a.slice(4)));
async function enlazarRecurso(uid, ref) {
  if (!puedeEditar()) throw new Error('no tienes rol de edición en Configuración');
  if ((await leerEnlaces(X.io, X.P)).some(e => e.activo && [e.de, e.a].includes('cfg:' + uid))) throw new Error('ese número de elemento ya tiene trazas: vuelve a intentarlo');
  const f = firmaDe(); await crearTraza(X.io, X.P, { de: 'cfg:' + uid, a: ref, por: f.por, cuenta: f.cuenta, perfil: ID, motivo: 'Traído de Arquitectura', versiones: { [ref]: Q.recursos.find(r => r.ref === ref).version } });
  olvidarCache(); await cargarLimites(true);
}
const trazasDeElemento = (el, uid) => practica() ? null : montarTrazas(el, { io: X.io, P: X.P, ref: 'cfg:' + uid, con: [...modulos().filter(m => m === 'arquitectura').map(m => m + ':recurso'), 'requisitos:sistema'], puedeEditar: puedeEditar(), perfil: ID, base: '../../', titulo: 'Equipo de Arquitectura y sistema de Requisitos',
  autor: { nombre: firmaDe().por, cuenta: X.ident.cuenta }, alCambiar: () => cargarLimites(true).then(repintar) });
async function iniciar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  if (!PR.exigirAcceso(X.R, X.ident.cuenta, ID)) return;
  // Equipo del Árbitro = personas con rol o función en Configuración; persona activa = quien entra (firma el registro de decisiones)
  const us = Object.values(X.R?.usuarios || {}).filter(u => u.activo && (u.super || PR.rolesEn(X.R, u.cuenta, ID).length || PR.funcionesDe(X.R, u, ID).length));
  const yo = PR.usuarioDe(X.R, X.ident.cuenta);
  window.__VCFG = { equipo: us.map(u => ({ id: u.clave, nombre: u.nombre, rol: [...PR.rolesEn(X.R, u.cuenta, ID).map(r => PR.nombreRol(X.R, ID, r)), ...PR.funcionesDe(X.R, u, ID).map(f => PR.nombreFuncion(X.R, ID, f))].join(', ') })),
    activa: yo?.clave || null, ccb: esCCB(), editar: puedeEditar(), topes, vinculos: () => L.vinculos, candidatos: c => candidatos(L.limites, c), vincular, solicitar, respuesta, cerrar, pedido,
    recursosSinElemento, elementosConRecurso, enlazarRecurso, montarTrazas: trazasDeElemento, adrs: () => practica() ? null : Q.adrs };
  if (modulos().includes('arquitectura')) Q.adrs = [];
  await cargarLimites(true); cargarArquitectura();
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
  const asumir = setInterval(() => { if (typeof Store === 'undefined' || !Store.motor || !Store.arbol) return; clearInterval(asumir); L.firma = ''; cargarLimites(); }, 200);   // en cuanto el Árbitro tiene su sesión
  setInterval(() => { if (!document.hidden) cargarLimites(); }, 30000);
  addEventListener('focus', () => { cargarLimites(true); cargarArquitectura(); });
  setTimeout(cargarVV, 1500); setInterval(() => { if (!document.hidden) cargarVV(); }, 15000);
}
iniciar().catch(e => { console.error(e); window.__resolverAlmacen?.(undefined); toast('No se pudo iniciar Configuración: ' + e.message); });
