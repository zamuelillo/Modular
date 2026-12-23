/* Vista de requisitos: árbol L0 → L1 → L2 por sistema y ficha con datos, decisiones, planes VV,
   relaciones, derivación e historial. */
import * as M from './modelo.js';
import * as E from './ears.js';
import { VV, cargarVV, tarjetaVerificacion, enlazarVerificacion, puntoVV, confirmarImpacto, responderAceptadas } from './v-verificacion.js';
import { esc, toast, modal, confirmar, chipEstado, chipVV, fecha, opciones, COLOR_ESTADO } from './ui.js';
import * as MEN from '../../../motor/mensajes.js';
import { ids } from '../../../motor/modulos.js';
import { limitesDe } from './limites.js';
import { aplicarPedido, solicitudesDe } from './solicitudes.js';
import { montarTrazas } from '../../../motor/interfaz/trazas.js';

const borradores = new Map();       // uid → datos editados sin guardar (se conservan al cambiar de requisito)
const CAMPOS_EDIT = ['titulo', 'texto', 'modo', 'ears', 'criterio', 'swap', 'tipo', 'nivel', 'sistema', 'padre', 'fuenteExterna', 'justificacion', 'notas', 'propietario'];
const borradorDe = r => ({ ...M.clone(Object.fromEntries(CAMPOS_EDIT.map(k => [k, r[k]]))), _src: r.fuenteExterna ? 'ext' : 'req' });
const getP = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
const setP = (o, p, v) => { const k = p.split('.'), u = k.pop(); k.reduce((x, y) => x[y] ??= {}, o)[u] = v; };
/* ¿Hay alguna ficha con cambios sin guardar? */
export const hayBorradores = d => [...borradores.entries()].some(([uid, b]) => d?.requisitos[uid] && sucioDe(b, d.requisitos[uid]));
const sucioDe = (b, r) => !!b && (b._src !== (r.fuenteExterna ? 'ext' : 'req') || CAMPOS_EDIT.some(k => !M.igual(b[k] ?? null, r[k] ?? null)));
/* Lo que se guarda: el texto se genera desde EARS y el origen es un requisito o un nodo externo (N:1). */
function aGuardar(d, r, b) {
  const x = { ...r, ...Object.fromEntries(CAMPOS_EDIT.map(k => [k, b[k]])) };
  // Requisito de DOORS: su contenido se guarda tal cual vino de DOORS (sin regenerar el texto EARS); aquí solo cambian notas y propietario
  if (r.doors) { for (const k of M.CAMPOS_CONTENIDO) x[k] = r[k]; if (x.propietario && !x.propietario.id) x.propietario = null; return x; }
  if (x.modo === 'ears') x.texto = E.earsTexto(x.ears, M.sujetoDe(d, x));
  if (b._src === 'ext') x.padre = null; else x.fuenteExterna = '';
  x.fuenteExterna = String(x.fuenteExterna || '').trim();
  if (x.propietario && !x.propietario.id) x.propietario = null;
  return x;
}

/* Configuración pide cambiar un límite de este requisito. La respuesta es de quien lleva el requisito. */
const pedidas = r => ids().includes('configuracion') ? solicitudesDe(VV.mensajes, 'req:' + r.id) : [];
function bloqueSolicitudes(C, r) {
  return pedidas(r).map(s => `<div class="note" style="--c:var(--pend)" data-solicitud="${esc(s.uid)}"><b>Solicitud de cambio de Configuración</b>${s.eco ? ` · ${esc(s.eco)}` : ''}<br>${esc(s.texto)} <span class="muted small">· ${esc(s.por)} · ${fecha(s.ts)}</span>
    ${r.fuenteExterna ? `<br><b>Viene de ${esc(r.fuenteExterna)}: cambiarlo cambia el contrato con el cliente.</b>` : ''}
    <div class="row" style="margin-top:6px"><button class="btn sm primary" data-preparar="${esc(s.uid)}" ${C.puede('autor') && !r.doors ? '' : `disabled title="${r.doors ? 'Se cambia en DOORS' : 'Lo prepara un Técnico'}"`}>Preparar el cambio</button>
      <button class="btn sm danger" data-rechazar="${esc(s.uid)}" ${C.puede('autor') || C.puede('autoridad') ? '' : 'disabled title="Responde el Técnico o el Responsable"'}>Rechazar…</button></div></div>`).join('');
}

export function vistaRequisitos(main, C) {
  const d = C.d;
  if (C.sel && !d.requisitos[C.sel]) C.sel = null;
  if (!C.sel) { const pri = Object.values(d.requisitos).filter(visible(C)).sort((a, b) => M.natural(a.id, b.id))[0]; C.sel = pri?.uid || null; }
  const P = plegados();
  if (C.sel && C._ultSel !== C.sel) { abrirAncestros(d, C.sel, P); C._ultSel = C.sel; }
  main.innerHTML = `<div class="split ${arbolOculto ? 'sin-arbol' : ''}">${arbolOculto ? '<aside class="tree mini"><button class="btn sm ghost" id="verArbol" title="Mostrar el árbol">»</button></aside>' : `<aside class="tree">${herramientas(C)}<div class="list" id="arbol">${arbol(C)}</div></aside>`}<section class="det" id="det">${C.sel ? ficha(C, d.requisitos[C.sel]) : '<div class="empty">No hay requisitos. Crea el primero con «Nuevo requisito».</div>'}</section></div>`;
  enlazar(main, C);
  const sel = main.querySelector('.node[aria-selected=true]'); if (sel) sel.scrollIntoView({ block: 'nearest' });
}

/* Plegado del árbol: claves «s:<sistema>» y uid de requisito. Se recuerda en este navegador. */
let _pleg = null, arbolOculto = false;
try { arbolOculto = localStorage.getItem('rq-arbol-oculto') === '1'; } catch { }
function plegados() { if (!_pleg) { try { _pleg = new Set(JSON.parse(localStorage.getItem('rq-plegados') || '[]')); } catch { _pleg = new Set(); } } return _pleg; }
function guardarPleg() { try { localStorage.setItem('rq-plegados', JSON.stringify([..._pleg])); } catch { } }
function abrirAncestros(d, uid, P) { const r = d.requisitos[uid]; if (!r) return; P.delete('s:' + r.sistema); let s = d.sistemas[r.sistema], n = 0; while (s && n++ < 50) { P.delete('s:' + s.uid); s = d.sistemas[s.padre]; } let p = d.requisitos[r.padre]; n = 0; while (p && n++ < 100) { P.delete(p.uid); p = d.requisitos[p.padre]; } guardarPleg(); }

const visible = C => r => {
  const f = C.filtros, q = f.q.trim().toLowerCase();
  if (!f.eliminados && r.estado === 'Eliminado') return false;
  if (f.estado && r.estado !== f.estado) return false;
  if (f.tipo && r.tipo !== f.tipo) return false;
  if (f.nivel && r.nivel !== f.nivel) return false;
  if (f.origen && (f.origen === 'doors') !== !!r.doors) return false;
  if (f.propietario && (f.propietario === '-' ? !!r.propietario : r.propietario?.id !== f.propietario)) return false;
  if (q && !`${r.id} ${r.doors ? r.doors.modulo + ':' + r.doors.id : ''} ${r.propietario ? nombreProp(C, r.propietario) : ''} ${r.titulo} ${r.texto}`.toLowerCase().includes(q)) return false;
  return true;
};

function herramientas(C) {
  const d = C.d, f = C.filtros;
  return `<div class="tools"><div class="row"><input class="inp grow" id="fq" aria-label="Buscar requisitos" placeholder="Buscar id, título o texto…" value="${esc(f.q)}">${C.puede('autor') ? '<button class="btn primary sm" id="nuevo">+ Nuevo</button>' : ''}</div>
    <div class="row"><select class="inp" id="fe" aria-label="Filtrar por estado" style="flex:1">${opciones(M.ESTADOS, f.estado, 'Todos los estados')}</select><select class="inp" id="ft" aria-label="Filtrar por tipo" style="flex:1">${opciones(d.config.tipos.map(t => [t.codigo, t.nombre]), f.tipo, 'Todos los tipos')}</select><select class="inp" id="fn" style="flex:0 0 92px" aria-label="Nivel">${opciones(M.NIVELES, f.nivel || '', 'Nivel')}</select><select class="inp" id="fo" style="flex:0 0 110px" aria-label="Filtrar por origen">${opciones([['doors', 'DOORS'], ['vertice', 'Vértice']], f.origen || '', 'Origen')}</select><select class="inp" id="fp" style="flex:0 0 130px" aria-label="Filtrar por propietario">${opciones([['-', 'Sin propietario'], ...(C.proveedores || []).filter(p => p.activo !== false).map(p => [p.id, p.nombre])], f.propietario || '', 'Propietario')}</select></div>
    <div class="row"><label class="tog grow"><input type="checkbox" id="fel" ${f.eliminados ? 'checked' : ''}> Mostrar eliminados</label>
      <button class="btn sm ghost" id="expTodo" title="Expandir todo">⊞</button><button class="btn sm ghost" id="plgTodo" title="Plegar todo">⊟</button><button class="btn sm ghost" id="ocArbol" title="Ocultar el árbol">«</button></div></div>`;
}

function arbol(C) {
  const d = C.d, vis = visible(C), pend = new Set(C.sync.pendientes.filter(o => o.tipo === 'guardar' && o.col === 'requisitos').map(o => o.uid));
  const conf = new Set(C.sync.conflictos.map(c => c.op.uid || c.op.requisito));
  const problemas = new Set(M.validar(d).map(p => p.uid));
  const filtrando = !!(C.filtros.q || C.filtros.estado || C.filtros.tipo || C.filtros.nivel || C.filtros.origen || C.filtros.propietario), P = filtrando ? new Set() : plegados();
  const car = (k, tiene) => tiene ? `<button class="car" data-tog="${k}" aria-expanded="${!P.has(k)}" title="${P.has(k) ? 'Expandir' : 'Plegar'}">${P.has(k) ? '▸' : '▾'}</button>` : '<span class="car"></span>';
  const nodo = (r, n, nk) => { const sw = E.dimsActivas(r).map(k => E.DIMS[k].lbl[0]).join('');
    return `<div class="node" data-clic role="option" data-sel="${r.uid}" aria-selected="${r.uid === C.sel}" style="--d:${n}">
      ${car(r.uid, nk)}<span class="id">${esc(r.id)}${r.doors ? ` <span class="mono muted" title="Gestionado por DOORS">${esc(r.doors.modulo + ':' + r.doors.id)}</span>` : ''}</span><span class="t">${esc(r.titulo || '(sin título)')} ${puntoVV(r)}${r.propietario ? ` <span class="prop muted small" title="Propietario externo">🏢 ${esc(nombreProp(C, r.propietario))}</span>` : ''}</span>
      <span>${conf.has(r.uid) ? '<i class="warnd" style="background:var(--fail)" title="Conflicto"></i>' : pend.has(r.uid) || borradores.has(r.uid) ? '<i class="pend" title="Cambios sin publicar"></i>' : problemas.has(r.uid) ? '<i class="warnd" title="Datos incompletos"></i>' : ''}</span>
      <span class="meta"><span class="lv">${r.nivel}</span><span style="color:${COLOR_ESTADO[r.estado]}">${esc(r.estado)}</span>${r.tipo ? `<span>${esc(r.tipo)}</span>` : ''}${r.fuenteExterna ? `<span class="mono ext" title="Origen externo">↑ ${esc(r.fuenteExterna)}*</span>` : r.padre && d.requisitos[r.padre] && d.requisitos[r.padre].sistema !== r.sistema ? `<span class="mono">↑ ${esc(d.requisitos[r.padre].id)}</span>` : ''}${sw ? `<span class="swp" title="Márgenes SWaP">${sw}</span>` : ''}</span></div>`; };
  let html = '';
  const ocultoSis = new Set();
  for (const { s, nivel } of M.arbolSistemas(d)) {
    if (s.padre && (ocultoSis.has(s.padre) || P.has('s:' + s.padre))) { ocultoSis.add(s.uid); continue; }
    const deSis = Object.values(d.requisitos).filter(r => r.sistema === s.uid);
    const dentro = deSis.filter(vis);
    if (filtrando && !dentro.length) continue;
    const subs = Object.values(d.sistemas).some(x => x.padre === s.uid);
    html += `<div class="sys" style="padding-left:${6 + nivel * 12}px">${car('s:' + s.uid, dentro.length || subs)}<b>${esc(s.codigo)}</b>${esc(s.nombre)} <span class="muted">· ${dentro.length}</span></div>`;
    if (P.has('s:' + s.uid)) continue;
    const raiz = dentro.filter(r => !r.padre || !d.requisitos[r.padre] || d.requisitos[r.padre].sistema !== s.uid || !vis(d.requisitos[r.padre]))
      .sort((a, b) => M.NIVELES.indexOf(a.nivel) - M.NIVELES.indexOf(b.nivel) || M.natural(a.id, b.id));
    const walk = (r, n) => { const k = dentro.filter(x => x.padre === r.uid).sort((a, b) => M.natural(a.id, b.id)); html += nodo(r, n + nivel * 0.75, k.length); if (!P.has(r.uid)) k.forEach(x => walk(x, n + 1)); };
    raiz.forEach(r => walk(r, 0));
  }
  const huerf = Object.values(d.requisitos).filter(r => !d.sistemas[r.sistema]).filter(vis);
  if (huerf.length) { html += `<div class="sys">Sin sistema</div>`; huerf.forEach(r => html += nodo(r, 0, 0)); }
  return html || '<div class="empty">Sin resultados.</div>';
}

function ficha(C, r) {
  const d = C.d, b = borradores.get(r.uid), x = b ? { ...r, ...b } : r, editable = C.puede('autor') && r.estado !== 'Eliminado';
  const sucio = sucioDe(b, r);
  const sis = d.sistemas[x.sistema], conflicto = C.sync.conflictos.find(c => (c.op.uid || c.op.requisito) === r.uid);
  const pendiente = C.sync.pendientes.some(o => (o.uid === r.uid || o.requisito === r.uid) && !o.conflicto);
  const padres = Object.values(d.requisitos).filter(p => p.uid !== r.uid && M.NIVELES.indexOf(p.nivel) < M.NIVELES.indexOf(x.nivel) && p.estado !== 'Eliminado' && !esDescendiente(d, p.uid, r.uid)).sort((a, b) => M.natural(a.id, b.id));
  const trans = M.transicionesPosibles(d, r, C.ident.cuenta);
  const planes = M.planesDe(d, r.uid).sort((a, b) => (a.estadoVV === 'Eliminado') - (b.estadoVV === 'Eliminado') || String(a.creado).localeCompare(String(b.creado)));
  const rels = M.relacionesDe(d, r.uid).filter(l => l.activa !== false);
  const hijos = Object.values(d.requisitos).filter(h => h.padre === r.uid).sort((a, b) => M.natural(a.id, b.id));
  const derivados = Object.values(d.requisitos).filter(h => h.origen?.uid === r.uid);
  const ro = editable && !r.doors ? '' : 'disabled', roNotas = editable ? '' : 'disabled';
  return `<div class="dethead"><div class="grow"><div class="row"><span class="id">${esc(r.id)}</span>${chipEstado(r.estado)}<span class="chip">rev ${r.rev}</span>${chipVV(M.estadoVVDe(d, r.uid))}
      ${sucio ? '<span class="chip" style="--c:var(--pend)"><i></i>Sin guardar</span>' : pendiente ? '<span class="chip" style="--c:var(--pend)"><i></i>Sin publicar</span>' : ''}</div>
      <h2 style="margin-top:6px">${esc(x.titulo || '(sin título)')}</h2>
      <div class="muted small">${esc(sis ? sis.codigo + ' · ' + sis.nombre : 'Sin sistema')} · autor <span class="mono">${esc(r.autor)}</span> · creado ${fecha(r.creado)} · última revisión ${fecha(r.modificado)} por <span class="mono">${esc(r.modificadoPor)}</span></div></div>
      <div class="row"><button class="btn sm" id="verDiag">Ver en diagrama</button>${C.puede('autor') ? '<button class="btn sm" id="derivar">Derivar…</button>' : ''}</div></div>
    ${r.doors ? `<div class="note" id="doors-aviso" style="--c:var(--accent)">Gestionado por DOORS · módulo ${esc(r.doors.modulo)} · ID ${esc(r.doors.id)} · importado el ${fecha(r.doors.importado)} por <span class="mono">${esc(r.doors.por)}</span>${r.doors.fichero ? ` (${esc(r.doors.fichero)})` : ''}. Para cambiarlo, cámbialo en DOORS y vuelve a importar.</div>` : ''}
    ${r.pendienteRevision ? `<div class="note" style="--c:var(--vio)">Copia derivada de <a href="#" data-sel="${esc(r.origen?.uid)}" class="mono">${esc(r.origen?.id)}</a> (rev ${r.origen?.rev}), pendiente de revisión: un revisor debe validarla antes de trabajar sobre ella.</div>` : ''}
    ${conflicto ? `<div class="note err">Hay un cambio tuyo sobre este requisito en conflicto: ${esc(conflicto.motivo)}. <a href="#" data-tab="conflictos">Resolver</a></div>` : ''}
    ${bloqueSolicitudes(C, r)}
    <div class="card"><h3>Datos<span class="sp"></span>${editable ? `<button class="btn sm" id="descartar" ${sucio ? '' : 'disabled'}>Descartar</button><button class="btn sm primary" id="guardar" ${sucio ? '' : 'disabled'}>Guardar cambios</button>` : '<span class="muted small">Solo lectura</span>'}</h3>
      <label class="f"><span>Título (summary)</span><input class="inp" data-c="titulo" value="${esc(x.titulo)}" placeholder="Se propone a partir de la acción si lo dejas vacío" ${ro}></label>
      <div class="grid3" style="margin-top:8px">
        <label class="f"><span>Tipo</span><select class="inp" data-c="tipo" ${ro}>${opciones(d.config.tipos.map(t => [t.codigo, `${t.nombre}`]), x.tipo, '— elegir —')}</select></label>
        <label class="f"><span>Nivel</span><select class="inp" data-c="nivel" data-rerender ${ro}>${opciones(M.NIVELES, x.nivel)}</select></label>
        <label class="f"><span>Sistema</span><select class="inp" data-c="sistema" data-rerender ${ro}>${opciones(M.arbolSistemas(d).map(({ s, nivel }) => [s.uid, '  '.repeat(nivel) + s.codigo + ' · ' + s.nombre]), x.sistema)}</select></label></div>
      ${bloqueEars(C, x, ro)}
      ${bloqueCriterio(C, x, ro)}
      ${bloqueSwap(C, x, ro)}
      ${bloqueOrigen(C, r, x, b, padres, ro)}
      <div class="grid2" style="margin-top:10px"><label class="f"><span>Justificación</span><textarea class="inp" rows="2" data-c="justificacion" ${ro}>${esc(x.justificacion)}</textarea></label>
        <label class="f"><span>Notas</span><textarea class="inp" rows="2" data-c="notas" ${roNotas}>${esc(x.notas)}</textarea></label></div>
      ${bloquePropietario(C, x, roNotas)}
      ${editable && !r.doors && ['Propuesto', 'En revisión', 'Aceptado', 'Aprobado'].includes(r.estado) ? `<p class="muted small" style="margin:8px 0 0">Si cambias el contenido (texto EARS, criterio, SWaP, tipo, nivel, sistema, origen o justificación), el requisito pasa a la revisión ${r.rev + 1} y vuelve a «En progreso»: las decisiones anteriores quedan asociadas a la revisión ${r.rev}.</p>` : ''}</div>

    <div class="card"><h3>Decisiones</h3>
      ${trans.length ? `<div class="dec">${trans.map((t, i) => `<button class="btn ${t.a === 'Rechazado' || t.a === 'Eliminado' ? 'danger' : t.a === 'Aprobado' || t.a === 'Aceptado' ? 'primary' : ''}" data-dec="${i}" ${t.motivo || sucio ? 'disabled' : ''} title="${esc(t.motivo || (sucio ? 'Guarda antes los cambios' : `${t.de} → ${t.a} como ${M.ROLES[t.rol]}`))}">${esc(t.etiqueta)}</button>`).join('')}</div>
        ${trans.some(t => t.motivo) ? `<p class="muted small">${esc(trans.find(t => t.motivo).motivo)}</p>` : ''}`
      : `<p class="muted small" style="margin:0">Con tus roles (${esc(C.roles().map(x => M.ROLES[x]).join(', ') || 'ninguno')}) no hay decisiones posibles en el estado «${esc(r.estado)}».</p>`}
      <p class="muted small" style="margin:8px 0 0">Cada decisión queda registrada con usuario, rol, fecha y revisión (rev ${r.rev}). Aceptado es la validación técnica; Aprobado, la aprobación formal. Una aprobación autenticada con la sesión no equivale a una firma digital personal.</p></div>

    <div class="card"><h3>Planes de verificación y validación<span class="sp"></span>${C.puede('autor') || C.puede('validador') ? '<button class="btn sm" id="nuevoPlan">+ Plan VV</button>' : ''}</h3>
      ${planes.length ? `<table class="t"><thead><tr><th>Fase</th><th>Método</th><th>MOC</th><th style="width:38%">Estrategia</th><th>Estado VV</th><th></th></tr></thead><tbody>${planes.map(p => filaPlan(C, p)).join('')}</tbody></table>`
      : '<p class="muted small" style="margin:0">Sin planes VV. Un requisito puede tener varios (por fase o método).</p>'}
      <p class="muted small" style="margin:8px 0 0">El estado VV es independiente del estado del requisito. La ejecución, los resultados y las evidencias se gestionan en el perfil V&V; debajo ves lo que publica.</p></div>

    ${tarjetaVerificacion(C, r, planes)}

    <div class="card"><h3>Trazabilidad y dependencias<span class="sp"></span>${C.puede('autor') ? '<button class="btn sm" id="nuevaRel">+ Relación</button>' : ''}</h3>
      <table class="t"><tbody>
        <tr><td style="width:160px">${r.fuenteExterna ? 'Origen externo' : 'Padre'}</td><td>${r.fuenteExterna ? `<span class="mono ext">${esc(r.fuenteExterna)}</span> <span class="muted small">(nodo externo: PBS, ADR, norma…)</span>` : r.padre && d.requisitos[r.padre] ? enlace(d.requisitos[r.padre]) : '<span class="muted">—</span>'}</td></tr>
        <tr><td>Hijos</td><td>${hijos.length ? hijos.map(enlace).join(' ') : '<span class="muted">—</span>'}</td></tr>
        ${r.origen ? `<tr><td>Derivado de</td><td>${d.requisitos[r.origen.uid] ? enlace(d.requisitos[r.origen.uid]) : esc(r.origen.id)} <span class="muted small">(rev ${r.origen.rev})</span></td></tr>` : ''}
        ${derivados.length ? `<tr><td>Copias derivadas</td><td>${derivados.map(enlace).join(' ')}</td></tr>` : ''}
        ${rels.filter(l => l.tipo !== 'derivado').map(l => { const otro = d.requisitos[l.de === r.uid ? l.a : l.de]; const dir = l.de === r.uid ? M.TIPOS_RELACION[l.tipo] : `${M.TIPOS_RELACION[l.tipo]} (inversa)`;
          return `<tr><td>${esc(dir)}</td><td>${otro ? enlace(otro) : '<span class="muted">requisito inexistente</span>'} ${C.puede('autor') ? `<button class="btn sm ghost" data-quitar="${l.uid}">Quitar</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>

    <div class="card" id="vx-trazas"></div>

    <div class="card"><h3>Historial</h3>${historial(C, r)}</div>`;
}
const enlace = r => `<a href="#" data-sel="${r.uid}" class="mono" title="${esc(r.titulo)}">${esc(r.id)}</a>`;

// ---------------------------------------------------------------- bloques de la ficha
const inp = (x, p, ph, ro, extra = '') => `<input class="inp" data-c="${p}" value="${esc(getP(x, p) ?? '')}" placeholder="${esc(ph)}" ${ro} ${extra}>`;
const opt = (v, l, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`;

function bloqueEars(C, x, ro) {
  const e = x.ears;
  return `<div class="sub" id="c-ears"><div class="subh"><b>Requirement</b><span class="chip pat" id="pat"></span><span class="sp"></span>
      <div class="seg">${[['ears', 'EARS'], ['libre', 'Texto libre']].map(([k, l]) => `<button type="button" data-modo="${k}" class="${x.modo === k ? 'on' : ''}" ${ro}>${l}</button>`).join('')}</div></div>
    ${x.modo === 'ears' ? `
    <div class="grid2"><label class="f"><span>While · state (optional)</span>${inp(x, 'ears.while', 'in autonomous flight', ro)}</label><label class="f"><span>When · trigger (optional)</span>${inp(x, 'ears.when', 'the C2 link is lost', ro)}</label></div>
    <details ${e.where || e.if ? 'open' : ''} style="margin-top:6px"><summary class="muted small">Where / If … then</summary><div class="grid2" style="margin-top:6px"><label class="f"><span>Where · optional feature</span>${inp(x, 'ears.where', 'the payload bay is fitted', ro)}</label><label class="f"><span>If · unwanted behaviour (… then)</span>${inp(x, 'ears.if', 'GNSS is unavailable', ro)}</label></div></details>
    <div class="shallrow"><label class="f"><span>The · subject</span>${inp(x, 'ears.the', M.sujetoDe(C.d, x), ro)}</label><div class="shall">shall</div><label class="f"><span>Action</span>${inp(x, 'ears.accion', 'detect the loss', ro)}</label></div>
    <label class="f" style="margin-top:8px"><span>Constraint · conector · operador · valor · unidad</span><div class="cons">${inp(x, 'ears.conector', 'within', ro, 'aria-label="Conector"')}<select class="inp" data-c="ears.op" aria-label="Operador" ${ro}>${opt('', '—', e.op)}${opt('≤', '≤', e.op)}${opt('≥', '≥', e.op)}</select>${inp(x, 'ears.valor', '1', ro, 'aria-label="Valor"')}${inp(x, 'ears.unidad', 's', ro, 'aria-label="Unidad"')}</div></label>`
    : `<textarea class="inp" rows="3" data-c="texto" placeholder="The <subject> shall …" ${ro}>${esc(x.texto)}</textarea>${ro ? '' : '<div style="margin-top:6px"><button type="button" class="btn sm" id="aEars">Convertir a EARS</button></div>'}`}
    <div class="preview" id="preview"></div><div id="msgs"></div></div>`;
}

function bloqueCriterio(C, x, ro) {
  const c = x.criterio, ears = x.modo === 'ears', dis = ears ? 'disabled' : ro;
  return `<div class="sub" id="c-crit"><div class="subh"><b>Restricción → criterio de Vértice</b><span class="muted small">objetivo → OK · aceptable → con desviación · límite → degradado</span></div>
    <div class="grid4"><label class="f" style="grid-column:span 2"><span>Magnitud (nombre del criterio)</span>${inp(x, 'criterio.nombre', '', ro, 'id="cn"')}</label>
      <label class="f"><span>Sentido</span><select class="inp" data-c="criterio.dir" id="cdir" ${dis}>${opt('', '— sin criterio —', c.dir)}${opt('<=', '≤ (máximo)', c.dir)}${opt('>=', '≥ (mínimo)', c.dir)}</select></label>
      <label class="f"><span>Unidad</span>${inp(x, 'criterio.unidad', '', dis, 'id="cu"')}</label></div>
    <div class="grid3" style="margin-top:8px"><label class="f"><span>Objetivo → OK</span>${inp(x, 'criterio.obj', '', dis, 'id="co"')}</label>
      <label class="f"><span>Aceptable → con desviación</span>${inp(x, 'criterio.acc', '', ro, 'id="ca"')}</label>
      <label class="f"><span>Límite → degradado</span>${inp(x, 'criterio.lim', '', ro, 'id="cl"')}</label></div>
    <p class="muted small" id="chint" style="margin:8px 0 0"></p></div>`;
}

function bloqueSwap(C, x, ro) {
  const cfg = M.redaccionDe(C.d), U = cfg.unidades;
  const dim = k => { const s = x.swap[k]; return `<div class="dim ${s.on ? '' : 'off'}"><label class="tog"><input type="checkbox" data-c="swap.${k}.on" ${s.on ? 'checked' : ''} ${ro}><b>${E.DIMS[k].lbl}</b>&nbsp;· ${E.DIMS[k].es} (${esc(U[k])})</label>
    <div ${s.on ? '' : 'hidden'}><div class="grid2"><label class="f"><span>Asignado</span>${inp(x, `swap.${k}.asignado`, '0', ro)}</label><label class="f"><span>Actual</span>${inp(x, `swap.${k}.actual`, 'estimación', ro)}</label></div>
      <label class="f" style="margin-top:6px"><span>Madurez del valor actual</span><select class="inp" data-c="swap.${k}.madurez" ${ro}>${E.MADUREZ.map(m => opt(m, `${m} (+${cfg.crecimiento[m]} %)`, s.madurez)).join('')}</select></label>
      <div class="grid2" style="margin-top:6px"><label class="f"><span>Aceptable</span>${inp(x, `swap.${k}.acc`, '', ro, `id="sa-${k}"`)}</label><label class="f"><span>Límite</span>${inp(x, `swap.${k}.lim`, '', ro, `id="sl-${k}"`)}</label></div>
      <div class="calc" id="calc-${k}"></div></div></div>`; };
  return `<div class="sub" id="c-swap"><div class="subh"><label class="tog"><input type="checkbox" data-c="swap.on" ${x.swap.on ? 'checked' : ''} ${ro}><b>Márgenes SWaP</b></label><span class="muted small">cada dimensión marcada → criterio ≤ en Vértice</span></div>
    <div class="grid3" ${x.swap.on ? '' : 'hidden'}>${Object.keys(E.DIMS).map(dim).join('')}</div>
    ${VV.asignado({ ref: 'req:' + x.id, sistema: C.d.sistemas[x.sistema]?.codigo, limites: limitesDe(x, cfg) }).map(t => `<p class="small" data-asignado style="margin:8px 0 0">Configuración · ${esc(t)}</p>`).join('')}</div>`;
}

/* Propietario externo: proveedor o socio de la lista del proyecto (motor). Solo informativo; no es contenido. */
const nombreProp = (C, p) => (C.proveedores || []).find(x => x.id === p.id)?.nombre || p.nombre;
function bloquePropietario(C, x, ro) {
  const p = x.propietario, lista = (C.proveedores || []).filter(v => v.activo !== false), act = p ? (C.proveedores || []).find(v => v.id === p.id) : null;
  const grupo = (t, n) => { const vs = lista.filter(v => v.tipo === t); return vs.length ? `<optgroup label="${n}">${vs.map(v => `<option value="${esc(v.id)}" ${p?.id === v.id ? 'selected' : ''}>${esc(v.nombre)}</option>`).join('')}</optgroup>` : ''; };
  return `<div class="row" style="margin-top:10px;align-items:center;gap:10px"><label class="tog"><input type="checkbox" id="prop-on" ${p ? 'checked' : ''} ${ro}> Propietario externo</label>
    ${p ? `<select class="inp" id="prop-sel" aria-label="Proveedor o socio propietario" style="flex:1" ${ro}><option value="">— elegir proveedor o socio —</option>${grupo('proveedor', 'Proveedores')}${grupo('socio', 'Socios')}</select>
      ${p.id && (!act || act.activo === false) ? `<span class="muted small">${esc(p.nombre)} (ya no está en la lista)</span>` : ''}
      ${!lista.length ? '<span class="muted small">El proyecto aún no tiene proveedores: se añaden en la pantalla inicial (Ajustes › Proveedores y socios).</span>' : ''}` : ''}</div>`;
}
function bloqueOrigen(C, r, x, b, padres, ro) {
  const d = C.d, src = b ? b._src : (r.fuenteExterna ? 'ext' : 'req');
  return `<div class="sub" id="c-origen"><div class="subh"><b>Source node</b><span class="muted small">de dónde deriva (N:1): normalmente un requisito; también un nodo externo</span></div>
    <div class="grid3"><label class="f"><span>Tipo</span><div class="seg">${[['req', 'Requisito'], ['ext', 'Externo']].map(([k, l]) => `<button type="button" data-src="${k}" class="${src === k ? 'on' : ''}" ${ro}>${l}</button>`).join('')}</div></label>
      <label class="f" style="grid-column:span 2"><span>${src === 'req' ? 'Requisito padre (nivel superior)' : 'Id externo (PBS, ADR, norma…)'}</span>${src === 'req'
        ? `<select class="inp" data-c="padre" ${ro}>${opciones(padres.map(p => [p.uid, `${p.id} · ${p.titulo}`.slice(0, 80)]), x.padre, '— ninguno (raíz) —')}</select>`
        : `<input class="inp mono" data-c="fuenteExterna" value="${esc(x.fuenteExterna)}" placeholder="ADR-0004" ${ro}>`}</label></div></div>`;
}

/* Actualiza la vista previa, el criterio, los márgenes y los avisos sin volver a pintar la ficha. */
function refrescar(main, C, r) {
  const d = C.d, b = borradores.get(r.uid), x = b ? { ...r, ...b } : r, cfg = M.redaccionDe(d), U = cfg.unidades, q = s => main.querySelector(s);
  const pv = q('#preview'); if (!pv) return;
  if (x.modo === 'ears') {
    const e = x.ears; let t = esc(E.earsTexto(e, M.sujetoDe(d, x)));
    [e.where, e.while, e.when, e.if, e.accion, E.restriccionTexto(e)].map(s => String(s || '').trim()).filter(Boolean).forEach(s => { t = t.replace(esc(s), `<b>${esc(s)}</b>`); });
    pv.innerHTML = t; q('#pat').textContent = E.patron(e);
    q('#co').value = e.valor; q('#cu').value = e.unidad; q('#cdir').value = e.op === '≤' ? '<=' : e.op === '≥' ? '>=' : '';
  } else { pv.textContent = x.texto || '—'; q('#pat').textContent = 'Texto libre'; }
  const c = E.criterioDe(x, cfg);
  q('#cn').placeholder = c ? c.nombre : 'Magnitud';
  q('#ca').placeholder = c && isFinite(c.acc) ? E.fmt(c.acc) + ' (auto)' : ''; q('#cl').placeholder = c && isFinite(c.lim) ? E.fmt(c.lim) + ' (auto)' : '';
  q('#chint').innerHTML = c && isFinite(c.obj) ? `Vértice evaluará <b>${esc(c.nombre)}</b> (${esc(c.unidad || 'sin unidad')}): OK si ${c.dir === '<=' ? '≤' : '≥'} ${E.fmt(c.obj)} · con desviación si ${c.dir === '<=' ? '≤' : '≥'} ${E.fmt(c.acc)} · degradado si ${c.dir === '<=' ? '≤' : '≥'} ${E.fmt(c.lim)} · fallo más allá.`
    : x.modo === 'ears' ? 'Sin operador ≤/≥ y valor en la restricción: no hay criterio numérico (se evaluará por veredicto).' : 'Elige un sentido para definir un criterio numérico.';
  const hijos = M.hijosDe(d, r.uid).filter(h => h.estado !== 'Eliminado');
  for (const k of Object.keys(E.DIMS)) {
    const box = q('#calc-' + k); if (!box || !x.swap.on || !x.swap[k].on) continue;
    const sc = E.criterioSwap(x, k, cfg), z = E.calculoSwap(x, k, hijos, cfg), u = esc(U[k]);
    q('#sa-' + k).placeholder = sc && isFinite(sc.acc) ? E.fmt(sc.acc) + ' (auto)' : ''; q('#sl-' + k).placeholder = sc && isFinite(sc.lim) ? E.fmt(sc.lim) + ' (auto)' : '';
    let h = '';
    if (isFinite(z.A) && isFinite(z.prev)) h += `Previsto <b>${E.fmt(z.prev)} ${u}</b> (actual +${z.g} %) · margen <b class="${z.margen < 0 ? 'neg' : 'pos'}">${E.fmt(z.margen)} ${u} (${z.pct.toFixed(1)} %)</b>`;
    else if (isFinite(z.A)) h += 'Indica el valor actual para calcular el margen.';
    if (z.kids.length && isFinite(z.A)) { const p = Math.min(100, z.hijos / z.A * 100); h += `<br>Repartido a ${z.kids.length} hijo(s): <b>${E.fmt(z.hijos)} / ${E.fmt(z.A)} ${u}</b> · reserva ${E.fmt(z.A - z.hijos)} ${u}<div class="bar2"><i style="width:${p}%;${z.hijos > z.A ? 'background:var(--fail)' : ''}"></i></div>`; }
    box.innerHTML = h;
  }
  const v = E.comprobar(x, { hijos, padre: b?._src === 'ext' ? null : d.requisitos[x.padre] || null, cfg });
  q('#msgs').innerHTML = [...v.errs.map(m => `<div class="msg err">✕ ${esc(m)}</div>`), ...v.avisos.map(m => `<div class="msg av">⚠ ${esc(m)}</div>`)].join('');
  const sucio = sucioDe(b, r), g = q('#guardar'), ds = q('#descartar');
  if (g) g.disabled = !sucio; if (ds) ds.disabled = !sucio;
}
function esDescendiente(d, uid, de) { let x = d.requisitos[uid], n = 0; while (x && n++ < 1000) { if (x.padre === de) return true; x = d.requisitos[x.padre]; } return false; }

function filaPlan(C, p) {
  const d = C.d, ed = (C.puede('autor') || C.puede('validador')) && p.estadoVV !== 'Eliminado', ro = ed ? '' : 'disabled';
  return `<tr data-plan="${p.uid}" style="${p.estadoVV === 'Eliminado' ? 'opacity:.5' : ''}">
    <td><select class="inp" data-p="fase" aria-label="Fase" ${ro}>${opciones(d.config.fases, p.fase)}</select></td>
    <td><select class="inp" data-p="metodo" aria-label="Método de verificación" ${ro}>${opciones(Object.entries(M.METODOS).map(([k, v]) => [k, `${k} · ${v}`]), p.metodo, '—')}</select></td>
    <td><select class="inp" data-p="moc" aria-label="Medio de cumplimiento (MOC)" ${ro}>${opciones(M.MOC.map(m => [m.n, `${m.codigo} · ${m.nombre}`]), p.moc ?? '', '—')}</select></td>
    <td><textarea class="inp" rows="1" data-p="estrategia" aria-label="Estrategia" ${ro}>${esc(p.estrategia)}</textarea></td>
    <td><select class="inp" data-p="estadoVV" aria-label="Estado de V&amp;V" ${ro}>${opciones(M.ESTADOS_VV, p.estadoVV)}</select></td>
    <td>${ed ? `<button class="btn sm" data-gplan="${p.uid}" disabled>Guardar</button>` : ''}</td></tr>`;
}

function historial(C, r) {
  const d = C.d;
  const revs = Object.values(d.revisiones).filter(v => v.requisito === r.uid).map(v => ({ f: v.fecha, html: `<span class="mono">rev ${v.rev}</span><span>Versión anterior (${esc(v.estado)}) · <a href="#" data-rev="${r.uid}@${v.rev}">ver contenido</a></span><span class="muted">${fecha(v.fecha)} · ${esc(v.cuenta)}</span>` }));
  const regs = d.registro.filter(e => e.requisito === r.uid).map(e => ({ f: e.fecha, html: `<span class="mono">rev ${e.rev ?? ''}</span><span>${e.tipo === 'decision' ? `<b>${esc(e.estadoDe)} → ${esc(e.estadoA)}</b> como ${esc(M.ROLES[e.rol] || e.rol)}${e.comentario ? ` · «${esc(e.comentario)}»` : ''}` : esc(e.detalle || e.tipo)}</span><span class="muted">${fecha(e.fecha)} · ${esc(e.cuenta)}</span>` }));
  const todo = [...revs, ...regs, { f: r.creado, html: `<span class="mono">rev 1</span><span>Creación${r.origen ? ` (derivado de ${esc(r.origen.id)})` : ''}</span><span class="muted">${fecha(r.creado)} · ${esc(r.autor)}</span>` }]
    .sort((a, b) => String(b.f).localeCompare(String(a.f)));
  return `<div class="hist">${todo.map(x => `<div class="h">${x.html}</div>`).join('')}</div>`;
}

function enlazar(main, C) {
  // Trazas con Planificación y Calificación (panel común del motor): editan el Técnico y el Responsable
  const rt = C.sel && C.d.requisitos[C.sel];
  if (rt) montarTrazas(main.querySelector('#vx-trazas'), { io: C.io, P: C.proyecto, ref: 'req:' + rt.id, con: ['planificacion', 'calificacion:requisito', ...ids().filter(m => m === 'arquitectura')],
    puedeEditar: rt.estado !== 'Eliminado' && (C.puede('autor') || C.puede('autoridad')), perfil: 'requisitos', autor: { nombre: C.nombre(), cuenta: C.ident.cuenta },
    titulo: ids().includes('arquitectura') ? 'Elementos de la PBS, de la arquitectura y normas que cubre' : 'Elementos de la PBS y normas que cubre' });
  const d = C.d, r = C.sel && d.requisitos[C.sel];
  const va = main.querySelector('#verArbol'); if (va) va.onclick = () => { arbolOculto = false; try { localStorage.removeItem('rq-arbol-oculto'); } catch { } C.render(); };
  const q = main.querySelector('#fq');
  if (q) {
    q.oninput = e => { C.filtros.q = e.target.value; main.querySelector('#arbol').innerHTML = arbol(C); enlazarArbol(main, C); };
    main.querySelector('#fe').onchange = e => { C.filtros.estado = e.target.value; C.render(); };
    main.querySelector('#ft').onchange = e => { C.filtros.tipo = e.target.value; C.render(); };
    main.querySelector('#fn').onchange = e => { C.filtros.nivel = e.target.value; C.render(); };
    main.querySelector('#fo').onchange = e => { C.filtros.origen = e.target.value; C.render(); };
    main.querySelector('#fp').onchange = e => { C.filtros.propietario = e.target.value; C.render(); };
    main.querySelector('#fel').onchange = e => { C.filtros.eliminados = e.target.checked; C.render(); };
    main.querySelector('#expTodo').onclick = () => plegarTodo(C, false);
    main.querySelector('#plgTodo').onclick = () => plegarTodo(C, true);
    main.querySelector('#ocArbol').onclick = () => { arbolOculto = true; try { localStorage.setItem('rq-arbol-oculto', '1'); } catch { } C.render(); };
  }
  const nv = main.querySelector('#nuevo'); if (nv) nv.onclick = () => dialogoNuevo(C);
  enlazarArbol(main, C);
  main.querySelectorAll('#det [data-sel]').forEach(a => a.onclick = e => { e.preventDefault(); C.sel = a.dataset.sel; C.render(); });
  main.querySelectorAll('#det [data-tab]').forEach(a => a.onclick = e => { e.preventDefault(); C.irA(a.dataset.tab); });
  C._guardar = null;
  if (!r) return;
  // edición de datos
  const borr = () => { let b = borradores.get(r.uid); if (!b) { b = borradorDe(r); borradores.set(r.uid, b); } return b; };
  const det = main.querySelector('#det');
  const alCambiar = ev => {
    const el = ev.target, p = el.dataset?.c; if (!p || el.disabled) return;
    const b = borr();
    setP(b, p, el.type === 'checkbox' ? el.checked : p === 'padre' ? (el.value || null) : el.value);
    if (el.type === 'checkbox' || el.hasAttribute('data-rerender')) return C.render();
    refrescar(main, C, r);
  };
  det.addEventListener('input', alCambiar);
  const pOn = main.querySelector('#prop-on'), pSel = main.querySelector('#prop-sel');
  if (pOn) pOn.onchange = () => { borr().propietario = pOn.checked ? { id: '', nombre: '' } : null; C.render(); };
  if (pSel) pSel.onchange = () => { const p = (C.proveedores || []).find(x => x.id === pSel.value); borr().propietario = p ? { id: p.id, nombre: p.nombre } : { id: '', nombre: '' }; refrescar(main, C, r); };
  main.querySelectorAll('[data-modo]').forEach(bt => bt.onclick = () => {
    const b = borr(), m = bt.dataset.modo; if (b.modo === m) return;
    if (m === 'libre') { const x = { ...r, ...b }; b.texto = E.earsTexto(b.ears, M.sujetoDe(d, x)); const c = E.criterioDe(x, M.redaccionDe(d)); if (c) Object.assign(b.criterio, { dir: c.dir, obj: E.fmt(c.obj), unidad: c.unidad }); }
    else { const e = E.parseEars(b.texto); if (e) b.ears = Object.assign(E.earsVacio(), e); else toast('No se reconoce el patrón EARS: rellena los campos', 'err'); }
    b.modo = m; C.render();
  });
  const ae = main.querySelector('#aEars'); if (ae) ae.onclick = () => main.querySelector('[data-modo=ears]').click();
  main.querySelectorAll('[data-src]').forEach(bt => bt.onclick = () => { const b = borr(); if (b._src === bt.dataset.src) return; b._src = bt.dataset.src; C.render(); });
  const sol = u => VV.mensajes.find(m => m.uid === u);
  main.querySelectorAll('[data-preparar]').forEach(bt => bt.onclick = () => {
    const habia = borradores.has(r.uid), ok = aplicarPedido(borr(), sol(bt.dataset.preparar), M.redaccionDe(d)); if (!ok && !habia) borradores.delete(r.uid);
    C.render(); toast(ok ? 'Valor necesario puesto en el borrador: revísalo, guárdalo y sigue su aprobación' : 'El borrador ya admite ese valor, o no tiene un límite de esa magnitud', ok ? undefined : 'err');
  });
  main.querySelectorAll('[data-rechazar]').forEach(bt => bt.onclick = async () => {
    const res = await confirmar('Rechazar la solicitud', `${esc(r.id)} no cambia. Configuración verá el motivo.`, { boton: 'Rechazar', peligro: true, comentario: 'obligatorio' }); if (!res) return;
    try { await MEN.responder(C.io, C.proyecto, bt.dataset.rechazar, { perfil: 'requisitos', rol: true, estado: 'rechazada', texto: res.comentario, por: C.nombre(), cuenta: C.ident.cuenta, rev: r.rev }); }
    catch (x) { return toast('No se pudo responder: ' + x.message, 'err'); }
    await cargarVV(C); C.buzon?.actualizar(); C.render(); toast('Respuesta enviada a Configuración');
  });
  const guardar = async () => {
    const b = borradores.get(r.uid); if (!b) return;
    const x = aGuardar(d, r, b);
    if (!String(x.titulo || '').trim()) x.titulo = tituloDe(x);
    if (!x.titulo) return toast('El título es obligatorio', 'err');
    if (x.padre && d.requisitos[x.padre] && M.NIVELES.indexOf(d.requisitos[x.padre].nivel) >= M.NIVELES.indexOf(x.nivel)) return toast('El padre debe estar en un nivel superior', 'err');
    if (b._src === 'ext' && !x.fuenteExterna) return toast('Indica el id del nodo externo', 'err');
    const imp = await confirmarImpacto(C, r, x); if (!imp.ok) return;
    borradores.delete(r.uid); await C.sync.guardar('requisitos', x); toast('Guardado en tu copia local; se publicará en la carpeta');
    if (imp.responder.length) await responderAceptadas(C, r, imp.responder);
  };
  const g = main.querySelector('#guardar'); if (g) g.onclick = guardar;
  C._guardar = guardar;
  const ds = main.querySelector('#descartar'); if (ds) ds.onclick = () => { borradores.delete(r.uid); C.render(); };
  refrescar(main, C, r);
  enlazarVerificacion(main, C, r);
  // decisiones
  const trans = M.transicionesPosibles(d, r, C.ident.cuenta);
  main.querySelectorAll('[data-dec]').forEach(b => b.onclick = async () => {
    const t = trans[+b.dataset.dec];
    const res = await confirmar(t.etiqueta, `${esc(r.id)}: <b>${esc(t.de)} → ${esc(t.a)}</b> como ${esc(M.ROLES[t.rol])}, sobre la revisión ${r.rev}.`, { boton: t.etiqueta, peligro: t.a === 'Rechazado' || t.a === 'Eliminado', comentario: t.a === 'Rechazado' || (t.de === 'Aprobado' && t.a === 'En progreso') ? 'obligatorio' : true });
    if (res) { await C.sync.decidir(r, t, res.comentario); toast('Decisión registrada; se publicará en la carpeta'); }
  });
  // planes VV
  main.querySelectorAll('[data-plan]').forEach(tr => {
    const uid = tr.dataset.plan, btn = tr.querySelector('[data-gplan]');
    tr.querySelectorAll('[data-p]').forEach(el => el.addEventListener('input', () => { if (btn) btn.disabled = false; }));
    if (btn) btn.onclick = async () => {
      const p = { ...d.planesVV[uid] }; tr.querySelectorAll('[data-p]').forEach(el => { p[el.dataset.p] = el.dataset.p === 'moc' ? (el.value === '' ? null : +el.value) : el.value; });
      await C.sync.guardar('planesVV', p); toast('Plan VV guardado');
    };
  });
  const np = main.querySelector('#nuevoPlan'); if (np) np.onclick = async () => { await C.sync.guardar('planesVV', M.planNuevo({ requisito: r.uid, cuenta: C.ident.cuenta, fase: d.config.fases[0] })); };
  // relaciones
  const nr = main.querySelector('#nuevaRel'); if (nr) nr.onclick = () => dialogoRelacion(C, r);
  main.querySelectorAll('[data-quitar]').forEach(b => b.onclick = async () => { const l = d.relaciones[b.dataset.quitar]; await C.sync.guardar('relaciones', { ...l, activa: false }); });
  // otros
  main.querySelector('#verDiag').onclick = () => C.irA('diagrama');
  const dv = main.querySelector('#derivar'); if (dv) dv.onclick = () => dialogoDerivar(C, r);
  main.querySelectorAll('[data-rev]').forEach(a => a.onclick = e => { e.preventDefault(); const v = d.revisiones[a.dataset.rev];
    modal(`<h2>${esc(r.id)} · revisión ${v.rev}</h2><p class="muted small">${fecha(v.fecha)} · ${esc(v.cuenta)} · estado ${esc(v.estado)}</p><table class="t">${M.CAMPOS_CONTENIDO.map(k => `<tr><td>${k}</td><td>${esc(k === 'sistema' ? d.sistemas[v.datos[k]]?.codigo : k === 'padre' ? d.requisitos[v.datos[k]]?.id : ['ears', 'criterio', 'swap', 'modo'].includes(k) ? E.resumenCampo(k, v.datos[k]) : v.datos[k]) || '—'}</td><td>${M.igual(v.datos[k], r[k]) ? '' : '<span style="color:var(--warn)">cambiado</span>'}</td></tr>`).join('')}</table><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-cerrar>Cerrar</button></div>`); });
}
/* Título propuesto: la acción EARS (o el texto) resumida. */
function tituloDe(x) {
  const base = x.modo === 'ears' ? String(x.ears.accion || '').trim() : String(x.texto || '').replace(/^(when|while|where|if)\b[^,]*,\s*(then\s+)?/i, '').replace(/^the .+? shall\s+/i, '');
  const t = base.replace(/\s+/g, ' ').replace(/\.$/, ''); if (!t) return '';
  const c = t[0].toUpperCase() + t.slice(1); return c.length <= 70 ? c : c.slice(0, 67).replace(/\s+\S*$/, '') + '…';
}
function enlazarArbol(main, C) {
  const lista = main.querySelector('#arbol'); if (!lista) return;
  lista.querySelectorAll('[data-tog]').forEach(b => b.onclick = e => { e.stopPropagation(); const P = plegados(), k = b.dataset.tog; P.has(k) ? P.delete(k) : P.add(k); guardarPleg(); lista.innerHTML = arbol(C); enlazarArbol(main, C); });
  lista.querySelectorAll('[data-sel]').forEach(n => n.onclick = () => { C.sel = n.dataset.sel; C._ultSel = C.sel; C.render(); });
}
function plegarTodo(C, plegar) {
  const P = plegados(), d = C.d; P.clear();
  if (plegar) { Object.values(d.sistemas).forEach(s => P.add('s:' + s.uid)); Object.values(d.requisitos).forEach(r => { if (r.padre && d.requisitos[r.padre]) P.add(r.padre); }); }
  guardarPleg(); C._ultSel = C.sel; C.render();
}

function dialogoNuevo(C) {
  const d = C.d, sisSel = C.sel ? d.requisitos[C.sel]?.sistema : M.arbolSistemas(d)[0]?.s.uid;
  if (!Object.keys(d.sistemas).length) return toast('Primero crea un sistema en Configuración', 'err');
  modal(`<h2>Nuevo requisito</h2><div class="grid3"><label class="f"><span>Sistema</span><select class="inp" id="ns">${opciones(M.arbolSistemas(d).map(({ s, nivel }) => [s.uid, '  '.repeat(nivel) + s.codigo + ' · ' + s.nombre]), sisSel)}</select></label>
    <label class="f"><span>Nivel</span><select class="inp" id="nn">${opciones(M.NIVELES, 'L0')}</select></label><label class="f"><span>Tipo</span><select class="inp" id="nt">${opciones(d.config.tipos.map(t => [t.codigo, t.nombre]), '', '— elegir —')}</select></label></div>
    <label class="f" style="margin-top:8px"><span>Padre</span><select class="inp" id="np"></select></label>
    <label class="f" style="margin-top:8px"><span>Título (summary)</span><input class="inp" id="nti"></label>
    <label class="f" style="margin-top:8px"><span>Texto (opcional: si sigue el patrón EARS se reparte en sus campos; lo completas en la ficha)</span><textarea class="inp" rows="2" id="ntx" placeholder="When the C2 link is lost, the UAV shall initiate return-to-home within ≤ 3 s."></textarea></label>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" id="ok">Crear</button></div>`,
    (box, cerrar) => {
      const padres = () => { const nv = box.querySelector('#nn').value; box.querySelector('#np').innerHTML = opciones(Object.values(d.requisitos).filter(p => M.NIVELES.indexOf(p.nivel) < M.NIVELES.indexOf(nv) && p.estado !== 'Eliminado').sort((a, b) => M.natural(a.id, b.id)).map(p => [p.uid, `${p.id} · ${p.titulo}`.slice(0, 80)]), C.sel && d.requisitos[C.sel] && M.NIVELES.indexOf(d.requisitos[C.sel].nivel) < M.NIVELES.indexOf(nv) ? C.sel : '', '— ninguno —'); };
      box.querySelector('#nn').onchange = padres; padres();
      box.querySelector('#ok').onclick = async () => {
        const texto = box.querySelector('#ntx').value.trim();
        const r = M.requisitoNuevo(d, { sistema: box.querySelector('#ns').value, nivel: box.querySelector('#nn').value, padre: box.querySelector('#np').value || null, cuenta: C.ident.cuenta, titulo: box.querySelector('#nti').value.trim(), texto, tipo: box.querySelector('#nt').value });
        if (r.modo === 'ears' && texto) r.texto = E.earsTexto(r.ears, M.sujetoDe(d, r));
        if (!r.titulo) r.titulo = tituloDe(r) || 'Nuevo requisito';
        cerrar(); await C.sync.guardar('requisitos', r); C.sel = r.uid; C.render(); toast(`${r.id} creado`);
      };
    });
}

function dialogoRelacion(C, r) {
  const d = C.d, otros = Object.values(d.requisitos).filter(x => x.uid !== r.uid && x.estado !== 'Eliminado').sort((a, b) => M.natural(a.id, b.id));
  modal(`<h2>Nueva relación desde ${esc(r.id)}</h2><div class="grid2"><label class="f"><span>Tipo</span><select class="inp" id="rt">${opciones(Object.entries(M.TIPOS_RELACION).filter(([k]) => k !== 'derivado'), 'depende')}</select></label>
    <label class="f"><span>Requisito</span><select class="inp" id="ra">${opciones(otros.map(x => [x.uid, `${x.id} · ${x.titulo}`.slice(0, 80)]), '')}</select></label></div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" id="ok">Añadir</button></div>`,
    (box, cerrar) => box.querySelector('#ok').onclick = async () => {
      const a = box.querySelector('#ra').value, tipo = box.querySelector('#rt').value;
      if (M.relacionesDe(d, r.uid).some(l => l.activa !== false && l.de === r.uid && l.a === a && l.tipo === tipo)) return toast('Esa relación ya existe', 'err');
      cerrar(); await C.sync.guardar('relaciones', M.relacionNueva({ de: r.uid, a, tipo, cuenta: C.ident.cuenta }));
    });
}

function dialogoDerivar(C, r) {
  const d = C.d, sis = M.arbolSistemas(d);
  const fila = (i, dst = {}) => `<tr data-i="${i}"><td><select class="inp" data-k="sistema">${opciones(sis.map(({ s, nivel }) => [s.uid, '  '.repeat(nivel) + s.codigo + ' · ' + s.nombre]), dst.sistema || '')}</select></td>
    <td><select class="inp" data-k="nivel">${opciones(M.NIVELES, dst.nivel || r.nivel)}</select></td><td><select class="inp" data-k="padre"></select></td><td><button class="btn sm ghost" data-quita>✕</button></td></tr>`;
  modal(`<h2>Derivar ${esc(r.id)}</h2><p class="muted small" style="margin-top:0">Se copia el requisito completo (título, texto EARS, criterio, márgenes SWaP, tipo, justificación y planes VV) a cada destino, con identidad nueva y enlace al origen. Cada copia empieza en «Pendiente de validar».</p>
    <table class="t"><thead><tr><th>Sistema destino</th><th>Nivel</th><th>Padre en destino</th><th></th></tr></thead><tbody id="filas">${fila(0)}</tbody></table>
    <button class="btn sm" id="otra" style="margin-top:6px">+ Otro destino</button>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" id="ok">Derivar</button></div>`,
    (box, cerrar) => {
      const padres = tr => { const nv = tr.querySelector('[data-k=nivel]').value; tr.querySelector('[data-k=padre]').innerHTML = opciones(Object.values(d.requisitos).filter(p => M.NIVELES.indexOf(p.nivel) < M.NIVELES.indexOf(nv) && p.estado !== 'Eliminado').sort((a, b) => M.natural(a.id, b.id)).map(p => [p.uid, `${p.id} · ${p.titulo}`.slice(0, 60)]), M.NIVELES.indexOf(r.nivel) < M.NIVELES.indexOf(nv) ? r.uid : '', '— ninguno —'); };
      const bind = () => box.querySelectorAll('#filas tr').forEach(tr => { if (tr._b) return; tr._b = 1; tr.querySelector('[data-k=nivel]').onchange = () => padres(tr); padres(tr); tr.querySelector('[data-quita]').onclick = () => { if (box.querySelectorAll('#filas tr').length > 1) tr.remove(); }; });
      bind(); let n = 1;
      box.querySelector('#otra').onclick = () => { box.querySelector('#filas').insertAdjacentHTML('beforeend', fila(n++)); bind(); };
      box.querySelector('#ok').onclick = async () => {
        const dst = [...box.querySelectorAll('#filas tr')].map(tr => ({ sistema: tr.querySelector('[data-k=sistema]').value, nivel: tr.querySelector('[data-k=nivel]').value, padre: tr.querySelector('[data-k=padre]').value || null }));
        const out = M.derivar(d, r.uid, dst, C.ident.cuenta); cerrar();
        for (const [col, xs] of Object.entries(out)) for (const x of xs) await C.sync.guardar(col, x);
        toast(`${out.requisitos.length} copia(s) derivada(s): ${out.requisitos.map(x => x.id).join(', ')}`);
        C.sel = out.requisitos[0].uid; C.render();
      };
    });
}
