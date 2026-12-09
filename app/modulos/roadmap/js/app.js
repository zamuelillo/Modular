/* Roadmap (SinerMap simplificado, sin costes) dentro de Vértice: proyecto activo, identidad, roles del registro común,
   cabecera, buscador, tutorial y buzón comunes. El escenario de SinerMap (js/sinermap.js) se guarda en
   <proyecto>/roadmap/roadmap.json (documento con bloqueo y revisión del motor) a través de window.ROADMAP. */
import * as PR from '../../../motor/proyecto.js';
import { montarCabecera, centroComun } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { crearBuzon } from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import { leer, documentoVacio, vistaDeRef } from './publico.js';
import { refPedida } from '../../../motor/modulos.js';
import { abrirAlmacen } from '../../../motor/almacen/almacen.js';
import { textoEstado } from '../../../motor/interfaz/estado.js';
import * as ITER from './iteraciones.js';
import * as PL from '../../planificacion/js/publico.js';
import * as VV from '../../vv/js/publico.js';
import * as CAL from '../../calificacion/js/publico.js';
import * as RQ from '../../requisitos/js/publico.js';
import { leerEnlaces } from '../../../motor/enlaces.js';
import { crearSondeo } from '../../../motor/sondeo.js';
import { montarTrazas } from '../../../motor/interfaz/trazas.js';
import { crearTraza } from '../../../motor/enlaces.js';
import * as ORI from './origenes.js';
import { crearDeshacer, elementos, diferencias, comprobar, reponer, ErrorCambiado, etiquetaDe } from '../../../motor/deshacer.js';

const ID = 'roadmap', NOMBRE = 'Roadmap', INICIO = '../../inicio.html?elegir';
let sondeo = null;
const $ = s => document.querySelector(s);
const X = { io: null, ident: null, P: '', R: null, rev: 0, mensajes: [] };
const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);
const puedeEditar = () => roles().some(r => ['admin', 'resp', 'tec'].includes(r));
const puedeDecidir = () => roles().some(r => ['admin', 'resp'].includes(r));
const IR_A = [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }, { titulo: 'Usuarios y roles', sub: 'Registro de usuarios del proyecto', href: '../../usuarios.html?volver=modulos/' + ID + '/index.html' }];
const VISTAS = [['cartera', 'Cartera'], ['sinergias', 'Sinergias'], ['calendario', 'Infraestructura'], ['decisiones', 'Decisiones'], ['capacidades', 'Capacidades'], ['roadmap', 'Roadmap'], ['iteraciones', 'Iteraciones'], ['grafos', 'Grafos'], ['datos', 'Datos']];
/* Buscador: familias, nodos y decisiones del escenario, y las vistas. */
function buscar(q) {
  const d = window.SINERMAP?.S?.data || {}, t = String(q || '').toLowerCase(), ok = s => !t || String(s).toLowerCase().includes(t), ir = v => () => { location.hash = '#' + v; };
  return [...(d.familias || []).filter(f => ok(f.id + ' ' + f.alias + ' ' + f.nombre)).map(f => ({ id: 'f' + f.id, titulo: f.alias + ' · ' + f.nombre, sub: 'Familia', abrir: ir('cartera') })),
    ...(d.nodos || []).filter(n => ok(n.id + ' ' + (n.codigo || '') + ' ' + n.nombre)).map(n => ({ id: 'n' + n.id, titulo: (n.codigo || n.id) + ' · ' + n.nombre, sub: 'Nodo tecnológico', abrir: ir('sinergias') })),
    ...(d.decisiones || []).filter(x => ok(x.id + ' ' + x.nombre)).map(x => ({ id: 'd' + x.id, titulo: x.id + ' · ' + x.nombre, sub: 'Decisión (PNR ' + x.pnr + ')', abrir: ir('decisiones') })),
    ...(d.incrementos || []).filter(h => ok(h.id + ' ' + h.nombre)).map(h => { const e = window.SINERMAP?.S?.m?.it?.hitos?.[h.id]; return { id: 'h' + h.id, titulo: h.id + ' · ' + h.nombre, sub: 'Hito' + (e ? ' · ' + ({ cumplido: 'cumplido', entra: 'entra', riesgo: 'en riesgo', 'no-entra': 'no entra' })[e.estado] : ''), abrir: ir('iteraciones') }; }),
    ...VISTAS.filter(([, n]) => ok(n)).map(([v, n]) => ({ id: 'v' + v, titulo: n, sub: 'Vista', abrir: ir(v) }))];
}
/* ?ir=road:<id> (enlace directo desde otro módulo o desde Conexiones): abre la vista donde se ve ese objeto, una vez. */
let irHecho = false;
function irPedido(e) {
  if (irHecho) return; irHecho = true;
  const x = refPedida('roadmap'), v = x && vistaDeRef(e, x.objeto); if (v && location.hash.slice(1) !== v) location.hash = '#' + v;
}
let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Las vistas de Roadmap y dónde se guardan los datos.', pasos: [
  { t: 'Roadmap', x: 'Estrategia convergente de la cartera: familias de producto que comparten nodos tecnológicos, decisiones con punto de no retorno (PNR), capacidades e IOC.' },
  { t: 'Indicadores', x: 'Estado de las familias, decisiones, retraso de IOC acumulado, dependencias en COTS y nodos en fallo. Pulsa uno para ver el detalle.', sel: '#kpis' },
  { t: 'Vistas', x: 'Cartera, Sinergias, Infraestructura, Decisiones, Capacidades, Roadmap, Iteraciones, Grafos y Datos.', sel: '#tabs' },
  { t: 'Fecha de situación', x: 'El «hoy» de la simulación: las decisiones con PNR anterior quedan comprometidas.', sel: '#fecha' },
  { t: 'Registro de impacto', x: 'Cada acción y todo lo que provoca en cadena, del más reciente al más antiguo.', sel: '#log' }] }];

async function iniciar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  if (!PR.exigirAcceso(X.R, X.ident.cuenta, ID)) return;
  /* Deshacer / rehacer (motor/deshacer.js): un paso por guardado del escenario, con los elementos que cambió
     (filas de cada tabla por id y cada campo de meta). Si otra persona guarda, la página se recarga con su versión. */
  X.pila = crearDeshacer({ avisar: m => window.toast?.(m), aplicar: async (cambios, sentido) => {
    const S = window.SINERMAP?.S; if (!S || !puedeEditar()) throw new Error('Roadmap está en solo lectura');
    if (comprobar(elementos(S.data), cambios, sentido).length) throw new ErrorCambiado();
    reponer(S.data, cambios, sentido); X.ultimo = JSON.parse(JSON.stringify(S.data)); S.commit();
  } });
  const cab = montarCabecera($('#cab'), { modulo: NOMBRE, perfil: INICIO, deshacer: X.pila,
    buscar: () => abrirBuscador({ placeholder: 'Buscar familias, nodos, decisiones…', buscar, irA: IR_A }),
    tutorial: () => (tutorial ||= crearTutorial({ modulo: NOMBRE, intro: 'Visitas guiadas por Roadmap.', itinerarios: ITINERARIOS, clave: 'tutorial-' + ID })).abrirLista() });
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  const buzon = crearBuzon({ perfil: ID, io: () => X.io, P: () => X.P, ident: () => X.ident, nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), mensajes: () => X.mensajes, enlaces: () => [],
    conRol: () => roles().length > 0, recargar: async () => { X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []); buzon.actualizar(); }, toast: m => window.toast?.(m), claseBoton: 'btn sm' });
  cab.ponerBuzon(buzon.boton); buzon.actualizar();
  const rs = roles();
  X.ficha = await PR.leerFicha(X.io, X.P).catch(() => null);
  /* roadmap/roadmap.json con el almacén común (modo directo); su lectura va en el sondeo de la página. */
  X.alm = abrirAlmacen({ io: X.io, P: X.P, modulo: ID, ident: X.ident, motor: 'documento', modo: 'directo', carpeta: X.P + '/roadmap', fichero: 'roadmap.json', vacio: documentoVacio, copias: 50, sondeoExterno: true });
  await X.alm.iniciar();
  const ST = { ok: 'ok', 'sin-conexion': 'error', error: 'error', conflicto: 'error' };
  X.centro = () => { const su = X.R && PR.esSuper(X.R, X.ident.cuenta), ed = puedeEditar(), e = X.alm.estado;
    cab.ponerCentro(centroComun({ ficha: X.ficha, P: X.P, dir: X.P + '/roadmap', estado: !X.P ? 'error' : ed ? ST[e.fase] || 'solo-lectura' : 'solo-lectura',
      texto: !X.P ? 'Sin proyecto abierto' : ed ? textoEstado(e) : textoEstado({ ...e, fase: 'solo-lectura' }),
      usuario: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), roles: su ? ['Superusuario'] : roles().map(r => PR.nombreRol(X.R, ID, r)), modulo: NOMBRE })); };
  X.centro(); X.alm.on('estado', () => X.centro());
  if (!puedeEditar()) { const ro = $('#ro'); ro.hidden = false; ro.textContent = rs.length ? 'Solo lectura: como Revisor revisas el escenario; lo editan el Técnico, el Responsable y el Administrador de Roadmap. Puedes simular, pero no se guarda.' : 'Solo lectura: no tienes rol en Roadmap. Puedes simular, pero no se guarda.'; }
  window.ITERACIONES = ITER; window.ORIGENES = ORI;
  /* Guardado sin pisar a otro: si alguien ha guardado desde que se cargó la página (otra revisión), no se escribe
     (ganaría el último y se perdería lo del otro); se avisa y se recarga con su versión. */
  const guardarSinPisar = async cambio => {
    const r = await X.alm.cambiar(cambio, { base: X.rev });
    if (!r.escrito) { setTimeout(() => location.reload(), 2500); throw new Error('otra persona ha guardado cambios en Roadmap mientras tanto; se recarga la página con su versión y tendrás que repetir tu último cambio'); }
    return r.doc;
  };
  window.ROADMAP = {
    puedeEditar, puedeDecidir,
    /* Panel «Datos reales» de un hito: trazas de sus objetos con los demás módulos (de ahí salen los datos reales).
       grupos: [{ titulo, refs: [{ ref, nombre }], con: ['modulo' | 'modulo:tipo'], ayuda }] */
    abrirTrazas(titulo, grupos) {
      document.querySelector('.rm-trz')?.remove();
      const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const ov = document.createElement('div'); ov.className = 'rm-trz';
      const items = grupos.flatMap(g => g.refs.map(r => ({ ...r, con: g.con })));
      ov.innerHTML = `<div class="rm-trz-caja" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="row between"><h2 style="margin:0">${esc(titulo)}</h2><button class="btn sm" data-rm-cerrar>Cerrar</button></div>
        <p class="small mute">Enlaza cada elemento con su objeto en el otro módulo: Roadmap toma de ahí los datos reales (fechas, resultados, requisitos cerrados o verificados) en vez de lo previsto.${puedeEditar() ? '' : ' Solo pueden añadir o retirar trazas el técnico, el responsable o el administrador de Roadmap.'}</p>
        ${grupos.map((g, gi) => `<section class="rm-trz-g"><h3>${esc(g.titulo)}</h3><p class="small mute" style="margin:0 0 6px">${esc(g.ayuda)}</p>${g.refs.length ? g.refs.map((r, ri) => `<div class="card rm-trz-p" data-g="${gi}" data-i="${ri}"></div>`).join('') : '<p class="small mute">Este hito no tiene ninguno.</p>'}</section>`).join('')}</div>`;
      document.body.append(ov);
      const cerrar = () => { ov.remove(); document.removeEventListener('keydown', tecla, true); sondeo?.pronto('reales'); };
      const tecla = e => { if (e.key === 'Escape' && !document.querySelector('.vx-buscador')) { e.stopPropagation(); cerrar(); } };
      document.addEventListener('keydown', tecla, true);
      ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-rm-cerrar]')) cerrar(); });
      ov.querySelectorAll('.rm-trz-p').forEach(el => { const g = grupos[+el.dataset.g], r = g.refs[+el.dataset.i];
        montarTrazas(el, { io: X.io, P: X.P, ref: r.ref, con: g.con, puedeEditar: puedeEditar(), perfil: ID, autor: { nombre: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), cuenta: X.ident.cuenta },
          base: '../../', titulo: r.nombre, alCambiar: () => sondeo?.pronto('reales') }); });
      ov.querySelector('[data-rm-cerrar]').focus();
    },
    nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario),
    /* El escenario guardado en la carpeta del proyecto, en el formato de registro de SinerMap (null: aún no hay). */
    async leer() { const d = await leer(X.io, X.P); X.rev = d?.revision || 0; X.ultimo = d?.escenario ? JSON.parse(JSON.stringify(d.escenario)) : null; window.ROADMAP.fotos = d?.origenes || {}; irPedido(d?.escenario); return d?.escenario ? { v: 1, data: d.escenario, log: d.registro || [], guardado: d.guardado || null, it: ITER.normalizarIteracion(d.iteracion) } : null; },
    /* Decisiones de iteración, lo revisado y los movimientos de ventana: fuera del escenario (no los borra «Reiniciar simulación»). */
    /* Crear desde otros módulos (Datos › «Añadir desde…»): fotos de lo copiado (roadmap.json → origenes, fuera del escenario). */
    fotos: {},
    /* Candidatos de la tabla con «ya en Roadmap» (ids: los de esa tabla en el borrador) y lo que falta por publicar. */
    async origenes(tabla, ids = []) {
      const [{ fuentes, falta }, enlaces] = await Promise.all([ORI.cargarOrigen(tabla, { io: X.io, P: X.P, PL, VV, RQ, CAL }), enlacesDe()]);
      const ctx = { fotos: window.ROADMAP.fotos, enlaces, ids: new Set(ids) };
      return { lista: ORI.candidatos(tabla, fuentes).map(c => ({ ...c, enRoadmap: ORI.enRoadmap(c, tabla, ctx) })), falta };
    },
    /* Lo actual en los orígenes de todas las tablas (Map ref → campos), para avisar de cambios; caché de 8 s. */
    async actuales() {
      if (X.actuales && Date.now() - X.actuales.t < 8000) return X.actuales.m;
      const m = new Map();
      for (const t of Object.keys(ORI.TABLAS)) { const { fuentes } = await ORI.cargarOrigen(t, { io: X.io, P: X.P, PL, VV, RQ, CAL }); for (const c of ORI.candidatos(t, fuentes)) m.set(c.ref, c.campos); }
      X.actuales = { t: Date.now(), m }; return m;
    },
    async guardarFotos(fotos) { const d = await guardarSinPisar(d => { d.origenes = fotos; }); X.rev = d.revision; window.ROADMAP.fotos = fotos; },
    /* Tras Aplicar: fotos de lo creado ([{ tabla, id, ref, campos }]), fuera las de filas que ya no existen (vivos: Set «tabla/id»)
       y trazas road:<id> ↔ origen. */
    async aplicarOrigenes(nuevos, vivos, pendientes = {}) {
      const fotos = Object.fromEntries(Object.entries(window.ROADMAP.fotos || {}).filter(([k]) => vivos.has(k))), fecha = new Date().toISOString();
      for (const [k, f] of Object.entries(pendientes)) if (vivos.has(k)) fotos[k] = f;  // «Actualizar» aplicado
      for (const n of nuevos) fotos[n.tabla + '/' + n.id] = { ref: n.ref, campos: n.campos, fecha };
      await window.ROADMAP.guardarFotos(fotos);
      const enlaces = await leerEnlaces(X.io, X.P).catch(() => []), autor = { por: window.ROADMAP.nombre(), cuenta: X.ident.cuenta, perfil: ID };
      const hay = (a, b) => enlaces.some(e => e.activo !== false && ((e.de === a && e.a === b) || (e.de === b && e.a === a)));
      for (const n of nuevos) {
        if (hay('road:' + n.id, n.ref)) continue;
        await crearTraza(X.io, X.P, { de: 'road:' + n.id, a: n.ref, ...autor, versiones: ORI.versionesTraza('road:' + n.id, n), motivo: 'Creado en Roadmap desde ' + ORI.moduloDeRef(n.ref) });
      }
      X.enlaces = null; X.firmaEnlaces = null; sondeo?.pronto('reales');
    },
    async guardarIteracion(it) { const d = await guardarSinPisar(d => { d.iteracion = it; }); X.rev = d.revision; },
    async guardar(rec) {
      const d = await guardarSinPisar(d => { d.escenario = rec.data; d.registro = (rec.log || []).slice(0, 60); d.guardado = rec.guardado; d.por = PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario); });
      X.rev = d.revision;
      const ahora = JSON.parse(JSON.stringify(rec.data));
      if (X.ultimo) { const cambios = diferencias(elementos(X.ultimo), elementos(ahora));
        X.pila.registrar({ etiqueta: 'cambio en ' + etiquetaDe(cambios, c => c.replace(/[#/]/, ' ')), cambios }); }
      X.ultimo = ahora;
    },
  };
  /* Datos reales de los otros módulos, enlazados por traza: fechas de la PBS, resultados de V&V, requisitos de Calificación y
     verificación de los requisitos de cada capacidad (resumen de Requisitos).
     Devuelve si han cambiado desde la última lectura. */
  const enlacesDe = async () => {
    // Las trazas no cambian una vez escritas (retirar añade un fichero .baja): si el listado es el mismo, no se releen
    const ls = await X.io.listar(PR.rutas(X.P).enlaces).catch(() => []), firma = ls.map(f => f.n).sort().join('|');
    if (firma !== X.firmaEnlaces || !X.enlaces) { X.enlaces = await leerEnlaces(X.io, X.P).catch(() => []); X.firmaEnlaces = firma; }
    return X.enlaces;
  };
  const cargarReales = async () => {
    const [enlaces, pbs, vv, cal, req] = await Promise.all([enlacesDe(), PL.leerResumen(X.io, X.P).catch(() => null),
      VV.leerResumen(X.io, X.P).catch(() => null), CAL.leerResumen(X.io, X.P).catch(() => null), RQ.leerResumen(X.io, X.P).catch(() => null)]);
    const r = ITER.construirReales({ enlaces, pbs, vv, cal, req });
    // De cuándo son los datos de cada módulo con trazas (los resúmenes se reescriben cuando cambian)
    const con = p => enlaces.some(e => e.activo !== false && [e.de, e.a].some(x => String(x || '').startsWith('road:')) && [e.de, e.a].some(x => String(x || '').startsWith(p)));
    r.fuentes = [['PBS', 'plan:', pbs], ['V&V', 'vv:', vv], ['Calificación', 'cal:', cal], ['Requisitos', 'req:', req]].filter(([, p]) => con(p)).map(([n, , d]) => ({ nombre: n, generado: d?.generado || null, falta: !d }));
    const h = JSON.stringify(r), cambio = h !== X.huellaReales;
    X.huellaReales = h; window.ROADMAP.reales = r; return cambio;
  };
  await cargarReales();
  await window.arrancarSinerMap();
  // Cambios de otros: se recarga el escenario si cambia la revisión (sin cambios propios pendientes); los datos reales se releen sin recargar
  sondeo = crearSondeo({ intervalo: 8000, tareas: [
    { id: 'escenario', leer: async () => { if (window.SINERMAP?.Persist?.writing) return; await X.alm.tareaSondeo().leer(); const r = X.alm.estado.revision; if (r && r !== X.rev) location.reload(); } },
    { id: 'reales', leer: async () => { if (await cargarReales()) window.SINERMAP?.actualizarReales(); } }] });
  sondeo.iniciar();
}
iniciar().catch(e => { console.error(e); const ro = $('#ro'); ro.hidden = false; ro.textContent = 'No se pudo iniciar Roadmap: ' + e.message; });
