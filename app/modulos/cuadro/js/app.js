/* Cuadro de mando: indicadores y alertas de todos los módulos del proyecto, para dirección. Solo lee: usa la API pública
   de cada módulo (resúmenes publicados y documentos oficiales) y lleva cada alerta a su objeto con un enlace directo (?ir=).
   No guarda datos propios salvo el documento vacío del módulo (cuadro/cuadro.json). */
import * as PR from '../../../motor/proyecto.js';
import { montarCabecera, centroComun } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { crearBuzon } from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import * as MOD from '../../../motor/modulos.js';

const ID = 'cuadro', NOMBRE = 'Cuadro de mando', INICIO = '../../inicio.html?elegir';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); };
const X = { io: null, ident: null, P: '', R: null, mensajes: [], d: {} };
const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);
const ir = (mod, ref) => `../${mod}/index.html?ir=${encodeURIComponent(ref)}`;
const DIAS = 864e5, hoy = () => new Date(new Date().toISOString().slice(0, 10));
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

/* Lectura tolerante: un módulo sin datos (o que aún no existe en este proyecto) no rompe el cuadro. */
async function intentar(f) { try { return await f(); } catch (e) { console.warn(e); return null; } }
async function leerTodo() {
  const { io, P } = X, imp = m => import(`../../${m}/js/publico.js`);
  const [req, vv, pbs, cal, road, cfg] = await Promise.all([
    intentar(async () => (await imp('requisitos')).leerOficial(io, P)),
    intentar(async () => (await imp('vv')).leerResumen(io, P)),
    intentar(async () => (await imp('planificacion')).leerResumen(io, P)),
    intentar(async () => (await imp('calificacion')).leerResumen(io, P)),
    intentar(async () => (await imp('roadmap')).leer(io, P)),
    MOD.modulo('configuracion') ? intentar(async () => (await imp('configuracion')).leerResumen(io, P)) : null]);
  return { req, vv, pbs, cal, road, cfg };
}

/* ---- Indicadores y alertas por módulo: { titulo, mod, kpis: [[etiqueta, valor, detalle, nivel]], alertas: [{nivel, texto, href}] } ---- */
const NIV = { rojo: 3, ambar: 2, azul: 1, verde: 0 };
function bloqueReq(d) {
  if (!d) return null;
  const rs = Object.values(d.requisitos || {}).filter(r => r.estado !== 'Eliminado'), por = e => rs.filter(r => r.estado === e).length;
  const aprob = por('Aprobado') + por('Aceptado'), rev = por('En revisión'), pend = rs.filter(r => r.pendienteRevision).length;
  const swapExc = rs.filter(r => r.swap?.on && ['size', 'weight', 'power'].some(k => { const x = r.swap[k]; return x?.on && +x.actual > +x.asignado && +x.asignado > 0; }));
  return { titulo: 'Requisitos', mod: 'requisitos', kpis: [['Requisitos', rs.length, `${por('Propuesto')} propuestos`, 'azul'], ['Aprobados o aceptados', `${pct(aprob, rs.length)} %`, `${aprob} de ${rs.length}`, aprob === rs.length ? 'verde' : 'azul'],
      ['En revisión', rev, `${pend} pendientes de revisar tras un cambio`, rev || pend ? 'ambar' : 'verde'], ['SWaP por encima de lo asignado', swapExc.length, 'tamaño, peso o potencia', swapExc.length ? 'rojo' : 'verde']],
    alertas: [...swapExc.map(r => ({ nivel: 'rojo', texto: `${r.id}: SWaP actual por encima de lo asignado`, href: ir('requisitos', 'req:' + r.id) })),
      ...rs.filter(r => r.pendienteRevision).slice(0, 8).map(r => ({ nivel: 'ambar', texto: `${r.id}: pendiente de revisar tras un cambio`, href: ir('requisitos', 'req:' + r.id) }))] };
}
function bloqueVV(r) {
  if (!r) return null;
  const es = r.ensayos || [], st = k => es.filter(e => e.st === k).length, reqs = Object.values(r.reqs || {}), ver = reqs.filter(x => x.ef === 'verde').length;
  const fallos = es.filter(e => e.st === 'FALLO'), sosp = es.filter(e => (e.sospechas || []).length || e.st === 'SOSP'), ncs = (r.ncs || []).filter(n => !/cerrad/i.test(n.estado || ''));
  return { titulo: 'V&V', mod: 'vv', kpis: [['Requisitos verificados', `${pct(ver, reqs.length)} %`, `${ver} de ${reqs.length}`, ver === reqs.length ? 'verde' : 'azul'], ['Actividades', es.length, `${st('OK')} OK · ${st('PEND')} pendientes`, 'azul'],
      ['Re-verificar', sosp.length, 'por cambios en requisitos o configuración', sosp.length ? 'ambar' : 'verde'], ['Fallos y NC abiertas', fallos.length + ncs.length, `${fallos.length} fallos · ${ncs.length} NC`, fallos.length + ncs.length ? 'rojo' : 'verde']],
    alertas: [...fallos.map(e => ({ nivel: 'rojo', texto: `${e.id} · ${e.nombre}: fallo`, href: ir('vv', 'vv:' + e.id) })), ...ncs.map(n => ({ nivel: 'rojo', texto: `${n.id}: no conformidad abierta`, href: ir('vv', 'vv:' + n.id) })),
      ...sosp.slice(0, 10).map(e => ({ nivel: 'ambar', texto: `${e.id} · ${e.nombre}: re-verificar`, href: ir('vv', 'vv:' + e.id) }))] };
}
function bloquePBS(r) {
  if (!r) return null;
  const ns = r.nodos || [], h = hoy(), prox = ns.filter(n => n.fin && (new Date(n.fin) - h) / DIAS >= 0 && (new Date(n.fin) - h) / DIAS <= 30 && (n.avance ?? 0) < 100);
  const venc = ns.filter(n => n.fin && new Date(n.fin) < h && (n.avance ?? 0) < 100), riesgo = ns.filter(n => /risk|delay|riesgo|retras/i.test(n.estado || ''));
  return { titulo: 'Planificación', mod: 'planificacion', kpis: [['Avance', `${r.avance ?? 0} %`, `${r.productos ?? 0} productos`, 'azul'], ['En riesgo o retrasados', riesgo.length, 'nodos de la PBS', riesgo.length ? 'ambar' : 'verde'],
      ['Fin en 30 días', prox.length, 'sin terminar', prox.length ? 'azul' : 'verde'], ['Vencidos', venc.length, 'fecha de fin pasada sin terminar', venc.length ? 'rojo' : 'verde']],
    alertas: [...venc.slice(0, 10).map(n => ({ nivel: 'rojo', texto: `${n.nombre}: vencido (${n.fin}, ${n.avance ?? 0} %)`, href: ir('planificacion', 'plan:' + n.id) })),
      ...riesgo.slice(0, 10).map(n => ({ nivel: 'ambar', texto: `${n.nombre}: ${n.estado}`, href: ir('planificacion', 'plan:' + n.id) }))] };
}
function bloqueCal(r) {
  if (!r) return null;
  const ps = r.programas || [], tot = ps.reduce((a, p) => a + (p.requisitos || 0), 0), cer = ps.reduce((a, p) => a + (p.cerrados || 0), 0), pen = ps.reduce((a, p) => a + (p.pendientes || 0), 0);
  const sin = (r.items || []).filter(i => i.aplicabilidad !== 'no_aplica' && !(i.mocs || []).length);
  return { titulo: 'Calificación', mod: 'calificacion', kpis: [['Base cerrada', `${pct(cer, tot)} %`, `${cer} de ${tot} requisitos normativos`, cer === tot ? 'verde' : 'azul'], ['Pendientes', pen, 'por decidir', pen ? 'ambar' : 'verde'],
      ['Sin método de cumplimiento', sin.length, 'aplican y no tienen MC', sin.length ? 'ambar' : 'verde'], ['Programas', ps.length, ps.map(p => p.ultimaBaseline ? `${p.nombre}: ${p.ultimaBaseline.nombre}` : p.nombre).join(' · '), 'azul']],
    alertas: sin.slice(0, 10).map(i => ({ nivel: 'ambar', texto: `${i.norma} ${i.requisito || ''} (${i.elemento}): sin método de cumplimiento`, href: ir('calificacion', i.ref) })) };
}
function bloqueRoad(d) {
  const e = d?.escenario; if (!e) return null;
  const h = hoy(), decs = e.decisiones || [], prox = decs.filter(x => x.pnr && (new Date(x.pnr) - h) / DIAS >= 0 && (new Date(x.pnr) - h) / DIAS <= 90), pasadas = decs.filter(x => x.pnr && new Date(x.pnr) < h && !x.seleccion);
  return { titulo: 'Roadmap', mod: 'roadmap', kpis: [['Familias', (e.familias || []).length, 'de producto', 'azul'], ['Nodos tecnológicos', (e.nodos || []).length, 'compartidos', 'azul'],
      ['Decisiones con PNR en 90 días', prox.length, prox.map(x => x.id).join(', ') || '—', prox.length ? 'ambar' : 'verde'], ['PNR vencido sin ruta', pasadas.length, 'decisiones comprometidas', pasadas.length ? 'rojo' : 'verde']],
    alertas: [...pasadas.map(x => ({ nivel: 'rojo', texto: `${x.id} · ${x.nombre}: punto de no retorno vencido sin ruta elegida`, href: ir('roadmap', 'road:' + x.id) })),
      ...prox.map(x => ({ nivel: 'ambar', texto: `${x.id} · ${x.nombre}: punto de no retorno el ${x.pnr}`, href: ir('roadmap', 'road:' + x.id) }))] };
}
function bloqueCfg(r) {
  if (!r) return null;
  const n = r.nivel || 'L2', m = r.margenes || {}, niv = n === 'L0' ? 'rojo' : n === 'L1' ? 'ambar' : 'verde';
  const fmt = (v, u) => v == null ? '—' : `${Math.round(v * 10) / 10} ${u}`;
  return { titulo: 'Configuración', mod: 'configuracion', kpis: [['Nivel de decisión', n, r.bloqueado ? 'autonomía L2 bloqueada (pendiente del CCB)' : 'autonomía L2', niv], ['Margen de masa', fmt(m.masa_g != null ? m.masa_g / 1000 : null, 'kg'), r.mtow_g ? `MTOW ${fmt(r.mtow_g / 1000, 'kg')}` : '', (m.masa_g ?? 1) < 0 ? 'rojo' : 'verde'],
      ['Margen eléctrico', fmt(m.electrico_pct, '%'), 'sobre la potencia disponible', (m.electrico_pct ?? 100) < (r.margenElecMin_pct ?? 0) ? 'ambar' : 'verde'], ['Variaciones pendientes', r.ecoPendientes ?? 0, `${r.disparadores?.length || 0} disparadores activos`, r.ecoPendientes ? 'azul' : 'verde']],
    alertas: (r.disparadores || []).map(t => ({ nivel: /^T[0,4,6]$/.test(t.id) ? 'ambar' : 'rojo', texto: `${t.id}: ${t.texto}`, href: '../configuracion/index.html' })) };
}

function pintar() {
  const D = X.d, bloques = [bloqueReq(D.req), bloqueVV(D.vv), bloquePBS(D.pbs), bloqueCal(D.cal), bloqueRoad(D.road), bloqueCfg(D.cfg)].filter(Boolean);
  const alertas = bloques.flatMap(b => b.alertas.map(a => ({ ...a, mod: b.titulo }))).sort((a, b) => NIV[b.nivel] - NIV[a.nivel]);
  const fil = X.filtro || '', vis = alertas.filter(a => !fil || a.mod === fil);
  $('#main').innerHTML = `<div class="card cm-cab"><div class="row"><h2 style="flex:1">Cuadro de mando</h2><span class="muted small">Actualizado ${new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</span>
      <button class="btn" id="cm-act" type="button">Actualizar</button><button class="btn" id="cm-pdf" type="button" title="Imprimir o guardar como PDF">Imprimir / PDF</button></div>
      <p class="muted small" style="margin:0">Solo lectura: lo que cada módulo publica en la carpeta del proyecto. Un módulo sin datos en este proyecto no aparece.</p></div>
    <div class="cm-rejilla">${bloques.map(b => `<section class="card cm-bloque" aria-label="${esc(b.titulo)}"><div class="row"><h3 style="flex:1;margin:0">${esc(b.titulo)}</h3><a class="small" href="../${b.mod}/index.html">Abrir ${esc(b.titulo)} →</a></div>
      <div class="cm-kpis">${b.kpis.map(([l, v, det, n]) => `<div class="cm-kpi" data-n="${n}"><span class="lbl">${esc(l)}</span><span class="v">${esc(v)}</span><span class="det">${esc(det)}</span></div>`).join('')}</div></section>`).join('')}</div>
    <section class="card" aria-label="Alertas"><div class="row"><h3 style="flex:1;margin:0">Alertas · ${alertas.length}</h3>
      <select class="inp" id="cm-fil" aria-label="Filtrar alertas por módulo" style="width:auto"><option value="">Todos los módulos</option>${bloques.map(b => `<option ${fil === b.titulo ? 'selected' : ''}>${esc(b.titulo)}</option>`).join('')}</select></div>
      ${vis.length ? `<ul class="cm-alertas">${vis.slice(0, 80).map(a => `<li data-n="${a.nivel}"><i aria-hidden="true"></i><span class="muted small">${esc(a.mod)}</span> <a href="${esc(a.href)}">${esc(a.texto)}</a></li>`).join('')}</ul>${vis.length > 80 ? `<p class="muted small">… y ${vis.length - 80} más</p>` : ''}` : '<p class="muted">Sin alertas.</p>'}</section>`;
  $('#cm-act').onclick = () => cargar(true); $('#cm-pdf').onclick = () => window.print();
  $('#cm-fil').onchange = e => { X.filtro = e.target.value; pintar(); };
}
async function cargar(aviso) {
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  X.d = await leerTodo(); pintar(); if (aviso) toast('Cuadro actualizado');
}
let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Indicadores, alertas y enlaces a cada módulo.', pasos: [
  { t: 'Cuadro de mando', x: 'Reúne lo principal de cada módulo del proyecto. Solo lee: no cambia nada en los módulos.' },
  { t: 'Indicadores', x: 'Un bloque por módulo con sus cifras clave. El color indica si requiere atención.', sel: '.cm-rejilla' },
  { t: 'Alertas', x: 'Lo que necesita atención, de lo más grave a lo menos. Cada alerta abre el objeto en su módulo.', sel: '.cm-alertas, [aria-label=Alertas]' },
  { t: 'Imprimir', x: '«Imprimir / PDF» saca el cuadro para una reunión.', sel: '#cm-pdf' }] }];
async function iniciar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  if (!PR.exigirAcceso(X.R, X.ident.cuenta, ID)) return;
  const IR_A = [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }];
  const cab = montarCabecera($('#cab'), { modulo: NOMBRE, perfil: INICIO,
    buscar: () => abrirBuscador({ placeholder: 'Buscar en las alertas…', buscar: q => [...document.querySelectorAll('.cm-alertas a')].filter(a => a.textContent.toLowerCase().includes(String(q).toLowerCase())).map((a, i) => ({ id: 'a' + i, titulo: a.textContent, sub: 'Alerta', abrir: () => { location.href = a.href; } })), irA: IR_A }),
    tutorial: () => (tutorial ||= crearTutorial({ modulo: NOMBRE, intro: 'Visitas guiadas por el cuadro de mando.', itinerarios: ITINERARIOS, clave: 'tutorial-' + ID })).abrirLista() });
  const ficha = await PR.leerFicha(X.io, X.P).catch(() => null), su = X.R && PR.esSuper(X.R, X.ident.cuenta);
  cab.ponerCentro(centroComun({ ficha, P: X.P, estado: X.P ? 'ok' : 'error', texto: X.P ? 'Carpeta del proyecto · solo lectura' : 'Sin proyecto abierto', usuario: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), roles: su ? ['Superusuario'] : roles().map(r => PR.nombreRol(X.R, ID, r)), modulo: NOMBRE }));
  const buzon = crearBuzon({ perfil: ID, io: () => X.io, P: () => X.P, ident: () => X.ident, nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), mensajes: () => X.mensajes, enlaces: () => [],
    conRol: () => roles().length > 0, recargar: () => cargar(), toast, claseBoton: 'btn sm' });
  cab.ponerBuzon(buzon.boton);
  await cargar(); buzon.actualizar();
}
iniciar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudo iniciar: ${esc(e.message)}</div>`; });
setInterval(() => { if (!document.hidden && X.io) cargar().catch(() => { }); }, 30000);
