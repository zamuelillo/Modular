/* Costes: página del módulo. Solo la abren el Administrador y el Responsable de Costes (y el superusuario).
   Lee la EDT del resumen de Planificación, guarda tasas y presupuesto en costes/costes.json (en claro o cifrado
   según sus ajustes) y publica el resumen agregado para Dirección. La lógica está en tarifas.js, edt.js,
   presupuesto.js, resumen.js y publico.js; aquí solo se arranca, se pinta (vistas.js) y se atienden los eventos. */
import * as PR from '../../../motor/proyecto.js';
import { refPedida } from '../../../motor/modulos.js';
import { montarCabecera, centroComun } from '../../../motor/interfaz/cabecera.js';
import { crearDeshacer, diferencias, elementos, comprobar, reponer, ErrorCambiado } from '../../../motor/deshacer.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { crearBuzon } from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import { publicarResumen } from '../../../motor/almacen/resumen.js';
import { leerResumen as resumenPlan } from '../../planificacion/js/publico.js';
import { leer, guardar, estado, rutaResumen } from './publico.js';
import { leerTarifasCsv, incidenciasVigencia, fusionarTarifas } from './tarifas.js';
import { construirEdt, huerfanas } from './edt.js';
import { bac, importeLinea } from './presupuesto.js';
import { laborableEn } from './calendario.js';
import { resumenCostes, actividadesConCoste } from './resumen.js';
import { indicadores, cierreDe } from './indicadores.js';
import { leerRealesCsv, fusionarReales, costesReales } from './reales.js';
import { fijarLineaBase, coherencia } from './lineabase.js';
import { compromisosA, comprometer, finalizar, reabrir, quitarHuerfano, remapearCompromisos } from './compromisos.js';
import { subcontratos, renombres } from '../../planificacion/js/publico.js';
import { csvIndicadores, csvMeses, csvCierres, csvSubcontratos, nombreCsv } from './exportar.js';
import * as V from './vistas.js';
import { imprimir } from '../../../motor/escritorio.js';

const ID = 'costes', NOMBRE = 'Costes', INICIO = '../../inicio.html?elegir';
const $ = s => document.querySelector(s);
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); };
const X = { io: null, ident: null, P: '', R: null, doc: null, rev: 0, frase: null, edt: null, totales: null, mensajes: [],
  vista: 'resumen', corte: '', resPlan: null, filtroMes: '', revisionReales: null, plegados: new Set(), abierta: null, borrador: null, revision: null, comprometiendo: null };
const IR_A = [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }, { titulo: 'Planificación', sub: 'PBS, actividades y Gantt', href: '../planificacion/index.html' },
  { titulo: 'Usuarios y roles', sub: 'Registro de usuarios del proyecto', href: '../../usuarios.html?volver=modulos/' + ID + '/index.html' }];
const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);
const puede = () => roles().some(r => ['admin', 'resp'].includes(r));
const esAdmin = () => roles().includes('admin');
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };   // fecha local
const enUso = () => new Set([...Object.values(X.doc?.partidas || {}).flat(), ...(X.doc?.reales || [])].filter(l => l.tipo === 'horas' && l.tarifa).map(l => l.tarifa));
const cr = corte => costesReales(X.edt, X.doc.reales, X.doc.tarifas, corte);
const lbActiva = () => X.doc.lineasBase.find(l => l.id === X.doc.lineaBase) || null;
const coh = () => { const lb = lbActiva(); return lb ? coherencia(lb, X.edt, X.totales, X.resPlan, X.doc.partidas) : null; };
const comp = () => compromisosA(subcontratos(X.resPlan), X.doc.compromisos, X.doc.reales, X.doc.tarifas, X.corte);
const indSeguro = () => { try { return ind(); } catch (e) { console.warn('Indicadores de Costes:', e); return null; } };
const ind = () => indicadores(X.edt, X.totales, X.resPlan, X.corte, cr(X.corte), lbActiva(), comp());
const subDe = id => subcontratos(X.resPlan).find(s => s.id === id);

function buscar(q) {
  const t = String(q || '').toLowerCase(), ok = s => !t || String(s).toLowerCase().includes(t);
  const acts = [...(X.edt?.porActividad.values() || [])].filter(a => ok(a.id + ' ' + a.edt + ' ' + a.nombre)).slice(0, 40)
    .map(a => ({ id: 'a' + a.id, titulo: a.edt + ' · ' + a.nombre, sub: 'Paquete de trabajo', abrir: () => { X.vista = 'presupuesto'; abrirActividad(a.id); } }));
  const tars = [...new Map((X.doc?.tarifas || []).map(x => [x.codigo, x])).values()].filter(x => ok(x.codigo + ' ' + x.nombre + ' ' + x.perfil))
    .map(x => ({ id: 't' + x.codigo, titulo: x.codigo + ' · ' + x.nombre, sub: 'Tasa', abrir: () => { X.vista = 'tarifas'; pintar(); } }));
  return [...acts, ...tars];
}
let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Presupuesto por la EDT, tasas y ajustes.', pasos: [
  { t: 'Costes', x: 'Tasas y presupuesto por actividad, ligados a la EDT que sale de la PBS y las actividades de Planificación. Solo lo ven el Administrador y el Responsable de Costes.' },
  { t: 'Vistas', x: 'Resumen (cuadro de control de costes), Presupuesto (BAC por la EDT), Incurridos (costes reales a mano o desde CSV), Subcontratos (coste comprometido de los subcontratos de Planificación), Tasas (catálogo desde CSV) y, para el Administrador, Ajustes (cifrado y resumen para Dirección).', sel: '#tabs' },
  { t: 'Presupuesto', x: 'Cada actividad tiene líneas de horas × tasa (repartidas en sus días hábiles, cada día con su tasa) o de importe directo con su perfil de reparto (uniforme, al inicio, al final o en una fecha). Los nodos suman lo que cuelga de ellos. Arriba, la línea base de coste: se fija sobre una línea base de Planificación.', sel: '#edt' },
  { t: 'Buscar', x: 'Pulsa «Buscar» o Ctrl K para encontrar una actividad o una tasa.', sel: '#vx-buscar' }] }];

async function iniciar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  if (!PR.exigirAcceso(X.R, X.ident.cuenta, ID)) return;
  const cab = montarCabecera($('#cab'), { modulo: NOMBRE, perfil: INICIO, deshacer: PILA,
    buscar: () => abrirBuscador({ placeholder: 'Buscar actividades y tasas…', buscar, irA: IR_A }),
    tutorial: () => (tutorial ||= crearTutorial({ modulo: NOMBRE, intro: 'Visitas guiadas por Costes.', itinerarios: ITINERARIOS, clave: 'tutorial-' + ID })).abrirLista() });
  const buzon = crearBuzon({ perfil: ID, io: () => X.io, P: () => X.P, ident: () => X.ident, nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), mensajes: () => X.mensajes, enlaces: () => [],
    conRol: () => roles().length > 0, recargar: cargar, toast, claseBoton: 'btn sm' });
  cab.ponerBuzon(buzon.boton); X.cab = cab;
  X.ficha = await PR.leerFicha(X.io, X.P).catch(() => null);
  $('#main').addEventListener('click', alPulsar); $('#main').addEventListener('submit', alEnviar); $('#main').addEventListener('change', alCambiar);
  await cargar(); buzon.actualizar();
  setInterval(() => { if (!document.hidden && X.io && !X.abierta) estado(X.io, X.P).then(e => { if (e.revision !== X.rev) cargar(); }).catch(() => { }); }, 5000);
}
async function cargar(errorFrase) {
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  if (!PR.exigirAcceso(X.R, X.ident.cuenta, ID)) return;
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  const e = await estado(X.io, X.P);
  if (e.cifrado && !X.frase) { $('#main').innerHTML = V.htmlFrase(errorFrase); $('#frase')?.focus(); return; }
  try { X.doc = await leer(X.io, X.P, { frase: X.frase }); }
  catch (err) { if (err.code === 'frase-incorrecta' || err.code === 'frase-necesaria') { X.frase = null; return cargar(err.message); } throw err; }
  X.rev = e.revision;
  X.doc ||= await guardar(X.io, X.P, X.ident, () => { });
  X.resPlan = await resumenPlan(X.io, X.P); X.edt = construirEdt(X.resPlan); X.corte ||= hoy();
  X.doc.compromisos = remapearCompromisos(X.doc.compromisos, renombres(X.resPlan));   // nodos con código nuevo en Planificación: se guarda en el siguiente cambio
  X.totales = bac(X.edt, X.doc.partidas, X.doc.tarifas, X.resPlan?.calendario);
  pintar(); irPedido();
  if (puede()) publicarResumen(X.io, rutaResumen(X.P), resumenCostes(X.edt, X.totales, X.doc.ajustes, { fuentePlan: X.resPlan?.generado, indicadores: indSeguro(), conCoste: actividadesConCoste(X.doc, subcontratos(X.resPlan)) })).catch(err => console.warn('Resumen de Costes:', err));
}
function pintar() {
  if (!X.doc) return;
  X.cab?.ponerCentro(centroComun({ ficha: X.ficha, P: X.P, dir: X.P + '/costes', estado: 'ok', texto: X.doc.ajustes.cifrado ? 'Cifrado · revisión ' + X.rev : 'Revisión ' + X.rev,
    usuario: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), roles: roles().map(r => PR.nombreRol(X.R, ID, r)), modulo: NOMBRE }));
  document.body.classList.toggle('modo-informe', !!X.informe);
  if (X.informe && X.vista === 'resumen' && X.edt.estado === 'ok') {
    const i = ind(), c = comp();
    $('#main').innerHTML = V.htmlInforme({ ind: i, comp: c, cierres: X.doc.cierres, proyecto: { nombre: X.ficha?.nombre || '', codigo: X.ficha?.codigo || '' }, corte: X.corte,
      avisos: V.avisosCuadro({ ind: i, edt: X.edt, coh: coh(), comp: c }), emitido: hoy() });
    return;
  }
  X.informe = false; document.body.classList.remove('modo-informe');
  if (X.vista === 'ajustes' && !esAdmin()) X.vista = 'presupuesto';
  const cuerpo = X.vista === 'resumen' ? V.htmlResumen({ ind: ind(), edt: X.edt, cierres: X.doc.cierres, puede: puede(), corte: X.corte, coh: coh(), comp: comp(), ambito: X.ambito && X.edt.porNodo.has(X.ambito) ? X.ambito : '' })
    : X.vista === 'subcontratos' ? V.htmlSubcontratos({ comp: comp(), puede: puede(), esAdmin: esAdmin(), editando: X.comprometiendo, hoy: hoy(), corte: X.corte })
    : X.vista === 'reales' ? V.htmlReales({ cr: cr(hoy()), edt: X.edt, tarifas: X.doc.tarifas, puede: puede(), revision: X.revisionReales, filtro: X.filtroMes, hoy: hoy(), pos: subcontratos(X.resPlan).map(s => s.po).filter(Boolean) })
    : X.vista === 'tarifas' ? V.htmlTarifas({ tarifas: X.doc.tarifas, enUso: enUso(), puede: puede(), revision: X.revision, hoy: hoy() })
    : X.vista === 'ajustes' ? V.htmlAjustes({ ajustes: X.doc.ajustes })
    : V.htmlPresupuesto({ edt: X.edt, totales: X.totales, huer: huerfanas(X.doc.partidas, X.edt.porActividad), plegados: X.plegados, puede: puede(),
        lineaBase: X.edt.estado === 'ok' ? V.htmlLineasBase({ lbs: X.doc.lineasBase, activa: X.doc.lineaBase, planLbs: X.resPlan?.lineasBase || [], coh: coh(), edt: X.edt, puede: puede(), puedeBorrar: esAdmin() }) : '' });
  $('#main').innerHTML = `<div class="card cab-costes"><div class="row" style="justify-content:space-between"><div><h2 style="margin:0">${NOMBRE}</h2>
      <p class="muted small" style="margin:2px 0 0">Revisión ${X.rev}${X.doc.ajustes.cifrado ? ' · <b>fichero cifrado</b>' : ''} · ${roles().map(r => V.esc(PR.nombreRol(X.R, ID, r))).join(', ')}</p></div>
      ${V.htmlTabs(X.vista, esAdmin())}</div></div>${cuerpo}`;
  if (X.abierta) pintarActividad();
}

// ---------------------------------------------------------------- exportar
/* Descarga un texto: en el escritorio, con el diálogo de guardar; en el navegador, como enlace (como en Requisitos). */
async function descargar(nombre, texto, tipo = 'text/csv;charset=utf-8') {
  if (X.io?.tipo === 'escritorio') {
    const ruta = await (await import('../../../motor/escritorio.js')).elegirGuardar(nombre); if (!ruta) return;
    await X.io.escribir(ruta, texto); toast('Guardado en ' + ruta); return;
  }
  const url = URL.createObjectURL(new Blob([texto], { type: tipo })), a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function exportarCsv(tabla) {
  const i = ind(), texto = tabla === 'indicadores' ? csvIndicadores(i, X.edt) : tabla === 'meses' ? csvMeses(i) : tabla === 'cierres' ? csvCierres(X.doc.cierres) : csvSubcontratos(comp());
  return descargar(nombreCsv(tabla, X.ficha?.codigo || 'proyecto', X.corte), texto);
}

// ---------------------------------------------------------------- guardar
/* Deshacer: un paso por guardado, con los elementos del documento que cambió (motor/deshacer.js). El cifrado y los cierres
   de mes son actos de registro: no se deshacen y vacían la pila. */
const OMITIR = ['revision', 'actualizado', 'publicadoPor'], fotoDoc = d => elementos(d, { omitir: OMITIR });
const esRegistro = (cambios, opts) => !!opts.fraseNueva || cambios.some(c => c.clave === 'ajustes/cifrado' || /^cierres([#/]|$)/.test(c.clave));
const PILA = crearDeshacer({ avisar: m => toast(m), aplicar: async (cambios, sentido) => {
  await guardar(X.io, X.P, X.ident, d => { if (comprobar(fotoDoc(d), cambios, sentido).length) throw new ErrorCambiado(); reponer(d, cambios, sentido); }, { frase: X.frase });
  await cargar();
} });
async function cambiar(fn, opts = {}, ok) {
  let antes = null, despues = null;
  const conFoto = async d => { if (d.compromisos) d.compromisos = remapearCompromisos(d.compromisos, renombres(X.resPlan)); antes = fotoDoc(JSON.parse(JSON.stringify(d))); await fn(d); despues = fotoDoc(d); };
  try {
    await guardar(X.io, X.P, X.ident, conFoto, { frase: X.frase, ...opts }); if (opts.fraseNueva) X.frase = opts.fraseNueva;
    const cambios = antes && despues ? diferencias(antes, despues) : [];
    if (esRegistro(cambios, opts)) PILA.vaciar(); else PILA.registrar({ etiqueta: ok || 'último cambio', cambios });
    if (ok) toast(ok); await cargar(); return true;
  }
  catch (e) { toast(e.message); return false; }
}

// ---------------------------------------------------------------- actividad
let nId = 0;
const idLinea = () => 'l' + Date.now().toString(36) + (nId++).toString(36);
/* ?ir=cos:<id> (enlace directo desde otro módulo o desde Conexiones): abre ese paquete en Presupuesto, una vez. */
function irPedido() {
  if (X.irHecho) return; X.irHecho = true;
  const x = refPedida('costes'); if (!x) return;
  if (X.edt.porActividad.has(x.objeto)) { X.vista = 'presupuesto'; abrirActividad(x.objeto); } else toast(`El paquete ${x.objeto} no está en la PBS de Planificación`);
}
function abrirActividad(id) { X.abierta = id; X.borrador = JSON.parse(JSON.stringify(X.doc.partidas[id] || [])); pintar(); }
function pintarActividad() {
  $('#ventana')?.remove();
  const act = X.edt.porActividad.get(X.abierta); if (!act) { X.abierta = null; return; }
  const lab = laborableEn(X.resPlan?.calendario), lineas = X.borrador.map(l => ({ ...l, ...(l.tipo === 'importe' ? { entrada: l.importe } : {}), ...importeLinea(l, X.doc.tarifas, act, lab) }));   // entrada: lo tecleado (el importe calculado puede ser nulo, p. ej. sin fecha de reparto)
  const res = { lineas, bac: lineas.reduce((s, l) => s + Math.round((l.importe || 0) * 100), 0) / 100, incompleto: lineas.some(l => l.importe === null) };
  const real = cr(hoy()).porActividad.get(act.id) || null;
  $('#main').insertAdjacentHTML('beforeend', V.htmlActividad({ act, res, tarifas: X.doc.tarifas, puede: puede(), real }));
  $('#ventana').addEventListener('click', alPulsarVentana);
  $('#ventana').addEventListener('change', () => { leerBorrador(); setTimeout(() => { if (X.abierta) pintarActividad(); }); });   // repintar fuera del evento (el blur llega después)
}
function leerBorrador() {
  const leidas = [...document.querySelectorAll('#lineas tr[data-linea]')].map(tr => {
    const v = c => tr.querySelector(`[data-c="${c}"]`)?.value ?? '', tipo = tr.dataset.tipo;
    const l = { id: tr.dataset.linea, tipo, categoria: v('categoria'), concepto: v('concepto').trim() };
    if (tipo === 'horas') { l.tarifa = v('tarifa'); l.horas = v('horas') === '' ? null : Number(v('horas')); }
    else {
      l.importe = v('importe') === '' ? null : Number(v('importe'));
      const perfil = v('perfil') || 'uniforme'; if (perfil !== 'uniforme') l.perfil = perfil;
      if (perfil === 'fecha' && v('fechaReparto')) l.fechaReparto = v('fechaReparto');
    }
    return l;
  });
  if (document.querySelector('#lineas')) X.borrador = leidas;
}
async function alPulsarVentana(ev) {
  const b = ev.target.closest('button'); if (!b) { if (ev.target.id === 'ventana') cerrarVentana(); return; }
  if (b.dataset.nueva) { leerBorrador(); X.borrador.push(b.dataset.nueva === 'horas' ? { id: idLinea(), tipo: 'horas', categoria: 'mano de obra', concepto: '', tarifa: '', horas: null } : { id: idLinea(), tipo: 'importe', categoria: 'material', concepto: '', importe: null }); pintarActividad(); }
  else if (b.dataset.quitar) { leerBorrador(); X.borrador = X.borrador.filter(l => l.id !== b.dataset.quitar); pintarActividad(); }
  else if ('cerrar' in b.dataset) cerrarVentana();
  else if ('guardarLineas' in b.dataset) {
    leerBorrador(); const id = X.abierta, ls = X.borrador.map(({ importe, incidencia, nota, ...l }) => l.tipo === 'importe' ? { ...l, importe } : l);
    if (await cambiar(d => { if (ls.length) d.partidas[id] = ls; else delete d.partidas[id]; }, {}, 'Presupuesto guardado')) cerrarVentana();
  }
}
function cerrarVentana() { X.abierta = null; X.borrador = null; $('#ventana')?.remove(); }

// ---------------------------------------------------------------- eventos
async function alPulsar(ev) {
  const b = ev.target.closest('button'); if (!b || b.closest('#ventana')) return;
  const d = b.dataset;
  if (d.vista) { X.vista = d.vista; X.revision = null; X.revisionReales = null; pintar(); }
  else if (b.id === 'informe') { X.informe = true; pintar(); window.scrollTo(0, 0); }
  else if (b.id === 'imprimir') await imprimir().catch(e => toast(e.message || String(e)));
  else if (b.id === 'volver') { X.informe = false; pintar(); }
  else if (d.csv) { await exportarCsv(d.csv).catch(e => toast(e.message)); }
  else if (d.comprometer) { if (!puede()) return; X.comprometiendo = d.comprometer; pintar(); $('#c-importe')?.focus(); }
  else if (b.id === 'c-cancelar') { X.comprometiendo = null; pintar(); }
  else if (d.finalizar) {
    if (!puede()) return toast('Solo el Administrador o el Responsable finalizan un subcontrato');
    const s = subDe(d.finalizar); if (!s) return;
    try { finalizar(X.doc.compromisos, s, X.ident, hoy()); } catch (e) { return toast(e.message); }
    if (!confirm(`¿Finalizar el subcontrato ${s.po}? Lo pendiente de facturar pasará a cero.`)) return;
    // Sobre el documento recién leído: no pisa lo que otro haya cambiado mientras tanto
    await cambiar(doc => { doc.compromisos = finalizar(doc.compromisos, s, X.ident, hoy()); }, {}, `Subcontrato ${s.po} finalizado`);
  }
  else if (d.quitar) {
    if (!esAdmin()) return toast('Solo el Administrador quita un compromiso');
    const id = d.quitar, subs = subcontratos(X.resPlan);
    try { quitarHuerfano(X.doc.compromisos, subs, id); } catch (e) { return toast(e.message); }
    if (!confirm('¿Quitar el compromiso de un subcontrato que ya no está en Planificación? Su pendiente deja de contar.')) return;
    await cambiar(doc => { doc.compromisos = quitarHuerfano(doc.compromisos, subs, id); }, {}, 'Compromiso quitado');
  }
  else if (d.reabrir) {
    if (!esAdmin()) return toast('Solo el Administrador reabre un subcontrato');
    const id = d.reabrir; await cambiar(doc => { doc.compromisos = reabrir(doc.compromisos, id); }, {}, 'Subcontrato reabierto');
  }
  else if (b.id === 'guardar-cierre') {
    const c = cierreDe(ind(), X.ident);
    await cambiar(doc => { doc.cierres = [...doc.cierres.filter(x => x.mes !== c.mes), c].sort((a, b) => a.mes.localeCompare(b.mes)); }, {}, `Cierre de ${c.mes} guardado`);
  }
  else if (b.id === 'fijar-lb') {
    if (!puede()) return;
    const p = (X.resPlan?.lineasBase || []).find(x => x.id === $('#lb-plan').value); if (!p) return;
    let lb; try { lb = fijarLineaBase(p, X.edt, X.totales, X.ident, undefined, { partidas: X.doc.partidas, tarifas: X.doc.tarifas, calendario: X.resPlan?.calendario }); } catch (e) { return toast(e.message); }
    if (!confirm(`¿Fijar la línea base de coste «${lb.nombre}» con un BAC de ${V.eur(lb.bac)}? El cuadro resumen pasará a medir contra ella.`)) return;
    await cambiar(doc => { doc.lineasBase = [...doc.lineasBase.filter(x => x.id !== lb.id), lb]; doc.lineaBase = lb.id; }, {}, `Línea base «${lb.nombre}» fijada`);
  }
  else if ('usarLb' in d) { if (!puede()) return; const id = d.usarLb || null; await cambiar(doc => { doc.lineaBase = id; }, {}, id ? 'El cuadro mide contra esa línea base' : 'El cuadro mide sin línea base'); }
  else if (d.borrarLb) {
    if (!esAdmin()) return;
    const l = X.doc.lineasBase.find(x => x.id === d.borrarLb);
    if (l && confirm(`¿Borrar la línea base de coste «${l.nombre}»? Los cierres guardados con ella se conservan.`)) await cambiar(doc => { doc.lineasBase = doc.lineasBase.filter(x => x.id !== d.borrarLb); if (doc.lineaBase === d.borrarLb) doc.lineaBase = null; }, {}, 'Línea base borrada');
  }
  else if (d.plegar) { X.plegados.has(d.plegar) ? X.plegados.delete(d.plegar) : X.plegados.add(d.plegar); pintar(); }
  else if (d.abrir) abrirActividad(d.abrir);
  else if (d.reasignar) {
    const a = document.querySelector(`[data-destino="${CSS.escape(d.reasignar)}"]`)?.value; if (!a) return toast('Elige la actividad de destino');
    await cambiar(doc => { doc.partidas[a] = [...(doc.partidas[a] || []), ...(doc.partidas[d.reasignar] || [])]; delete doc.partidas[d.reasignar]; }, {}, 'Presupuesto reasignado');
  } else if (d.borrarHuerfana) { if (confirm(`¿Borrar el presupuesto de ${d.borrarHuerfana}?`)) await cambiar(doc => { delete doc.partidas[d.borrarHuerfana]; }, {}, 'Presupuesto borrado'); }
  else if (d.cerrarTarifa) {
    const [codigo, desde] = d.cerrarTarifa.split('|'), f = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    await cambiar(doc => { const t = doc.tarifas.find(x => x.codigo === codigo && (x.desde || '') === desde && !x.hasta); if (t) t.hasta = desde && desde > f ? desde : f; }, {}, `Vigencia de ${codigo} cerrada`);
  } else if (b.id === 'csv-revisar') {
    const r = leerTarifasCsv($('#csv-texto').value), f = fusionarTarifas(X.doc.tarifas, r.tarifas, enUso(), hoy());
    X.revision = { ...r, tarifas: f.tarifas, nuevas: r.tarifas.length, avisos: f.avisos, vigencias: incidenciasVigencia(f.tarifas) }; pintar();
  } else if (b.id === 'csv-aplicar') { const ts = X.revision.tarifas; X.revision = null; await cambiar(doc => { doc.tarifas = ts; }, {}, `${ts.length} tasas en el catálogo`); }
  else if (b.id === 'csv-descartar') { X.revision = null; pintar(); }
  else if (d.borrarReal) { const r = X.doc.reales.find(x => x.id === d.borrarReal); if (r && confirm(`¿Borrar el coste del ${r.fecha} (${r.concepto || r.actividad})?`)) await cambiar(doc => { doc.reales = doc.reales.filter(x => x.id !== d.borrarReal); }, {}, 'Coste borrado'); }
  else if (b.id === 'reales-revisar') {
    const r = leerRealesCsv($('#reales-texto').value), f = fusionarReales(X.doc.reales, r.reales, idLinea);
    X.revisionReales = { incidencias: r.incidencias, filas: r.reales, nuevos: f.nuevos, sustituidos: f.sustituidos, repetidos: f.repetidos, sinActividad: [...new Set(r.reales.map(x => x.actividad).filter(a => !X.edt.porActividad.has(a)))] }; pintar();
  } else if (b.id === 'reales-aplicar') {
    const r = X.revisionReales; X.revisionReales = null;   // se fusiona sobre el documento oficial al guardar
    await cambiar(doc => { doc.reales = fusionarReales(doc.reales, r.filas, idLinea).reales; }, {}, `${r.nuevos + r.sustituidos} costes incurridos cargados`);
  } else if (b.id === 'reales-descartar') { X.revisionReales = null; pintar(); }
  else if (b.id === 'activar-cifrado' || b.id === 'cambiar-frase') {
    const f1 = $('#frase1').value, f2 = $('#frase2').value;
    if (f1.length < 8) return toast('La frase debe tener al menos 8 caracteres');
    if (f1 !== f2) return toast('Las dos frases no coinciden');
    if (b.id === 'activar-cifrado' && !confirm('Si se olvida la frase, los datos de Costes no se pueden recuperar. ¿Activar el cifrado?')) return;
    await cambiar(doc => { doc.ajustes.cifrado = true; }, { fraseNueva: f1 }, b.id === 'activar-cifrado' ? 'Fichero de costes cifrado' : 'Frase cambiada');
  } else if (b.id === 'desactivar-cifrado') {
    if (!confirm('El fichero de costes quedará sin cifrar en la carpeta del proyecto. ¿Desactivar el cifrado?')) return;
    await cambiar(doc => { doc.ajustes.cifrado = false; doc.ajustes.resumenDireccion = false; }, {}, 'Cifrado desactivado');
  }
}
async function alCambiar(ev) {
  if (ev.target.id === 'ambito') { X.ambito = ev.target.value; pintar(); return; }
  if (ev.target.id === 'corte') { if (ev.target.value) { X.corte = ev.target.value; pintar(); } }
  else if (ev.target.id === 'filtro-mes') { X.filtroMes = ev.target.value; pintar(); }
  else if (ev.target.id === 'r-tipo') {
    const h = ev.target.value === 'horas';
    document.querySelectorAll('#nuevo-real .solo-horas').forEach(e => e.hidden = !h); document.querySelectorAll('#nuevo-real .solo-importe').forEach(e => e.hidden = h);
    $('#r-categoria').value = h ? 'mano de obra' : 'material';
  }
  else if (ev.target.id === 'reales-fichero') { const f = ev.target.files?.[0]; if (f) $('#reales-texto').value = await f.text(); }
  else if (ev.target.id === 'csv-fichero') { const f = ev.target.files?.[0]; if (f) $('#csv-texto').value = await f.text(); }
  else if (ev.target.id === 'resumen-direccion') { const v = ev.target.checked; await cambiar(doc => { doc.ajustes.resumenDireccion = v; }, {}, v ? 'El resumen para Dirección se publica' : 'El resumen para Dirección queda reservado'); }
}
async function anotarReal() {
  const v = id => $('#' + id).value, tipo = v('r-tipo');
  const r = { id: idLinea(), fecha: v('r-fecha'), actividad: v('r-actividad'), tipo, categoria: v('r-categoria'), concepto: v('r-concepto').trim(), origen: 'manual' };
  if (!r.fecha) return toast('Falta la fecha');
  if (!r.actividad) return toast('Elige la actividad');
  if (tipo === 'horas') { r.tarifa = v('r-tarifa'); r.horas = Number(v('r-horas')); if (!r.tarifa) return toast('Elige la tarifa'); if (v('r-horas') === '' || !(r.horas >= 0)) return toast('Escribe las horas'); }
  else { r.importe = Number(v('r-importe')); if (v('r-importe') === '' || !Number.isFinite(r.importe)) return toast('Escribe el importe'); r.importe = Math.round(r.importe * 100) / 100; }
  if (v('r-ref').trim()) r.ref = v('r-ref').trim();
  if ($('#r-po')?.value) r.po = $('#r-po').value;
  await cambiar(doc => { doc.reales = [...doc.reales, r]; }, {}, 'Coste anotado');
}
function alEnviar(ev) {
  if (ev.target.id === 'nuevo-real') { ev.preventDefault(); anotarReal().catch(e => toast(e.message)); return; }
  if (ev.target.id === 'f-comprometer') {
    ev.preventDefault(); if (!puede()) return toast('Solo el Administrador o el Responsable comprometen costes');
    const s = subDe(ev.target.dataset.sub); if (!s) return;
    const importe = $('#c-importe').value === '' ? NaN : Number($('#c-importe').value), fecha = $('#c-fecha').value;
    let c; try { c = comprometer(X.doc.compromisos, s, importe, fecha, X.ident); } catch (e) { return toast(e.message); }
    X.comprometiendo = null;
    cambiar(doc => { doc.compromisos = comprometer(doc.compromisos, s, importe, fecha, X.ident); }, {}, `${V.eur(c[s.id].importe)} comprometidos en ${s.po}`);
    return;
  }
  if (ev.target.id !== 'frase-form') return;
  ev.preventDefault(); X.frase = $('#frase').value || null; cargar().catch(e => toast(e.message));
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && X.abierta) cerrarVentana(); });

iniciar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudo iniciar: ${V.esc(e.message)}</div>`; });
