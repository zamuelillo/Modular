/* Verificación vista desde Requisitos: lo que publica el perfil V&V del mismo proyecto (ensayos, ejecuciones, NC),
   las asignaciones ensayo ↔ plan VV y los mensajes entre módulos. Lee de V&V solo su API pública (modulos/vv/js/publico.js). */
import * as M from './modelo.js';
import * as MEN from '../../../motor/mensajes.js';
import { ids } from '../../../motor/modulos.js';
import * as ENL from '../../../motor/enlaces.js';
import * as VVP from '../../vv/js/publico.js';
import { ref } from '../../../motor/modulos.js';
const V = { ...MEN, ...ENL, ...VVP };
import { esc, toast, modal, confirmar, fechaCorta, chipVV } from './ui.js';

/* Datos de V&V en memoria; se recargan al sincronizar y cada pocos segundos. */
export const VV = { resumen: null, enlaces: [], mensajes: [], cfg: null, asignado: () => [], firma: '', cargado: false, error: '' };
export async function cargarVV(C) {
  if (!C.io || !C.proyecto) return false;
  try {
    // Cada lectura por separado: si falla una (p. ej. el resumen de V&V a medio sincronizar), las otras llegan igual
    const P = C.proyecto, [resumen, enlaces, mensajes] = await Promise.all([V.leerResumen(C.io, P).catch(() => VV.resumen), V.leerEnlaces(C.io, P).catch(() => VV.enlaces), V.leerMensajes(C.io, P).catch(() => VV.mensajes)]);
    if (ids().includes('configuracion')) try {
      const K = await import('../../configuracion/js/publico.js'); VV.cfg = { resumen: await K.leerResumen(C.io, P), vinculos: await K.leerVinculos(C.io, P), enlaces }; VV.asignado = r => K.asignadoA(VV.cfg, r);
    } catch { /* se queda lo último leído */ }
    const firma = JSON.stringify([VV.cfg?.resumen?.generado, VV.cfg?.vinculos, resumen?.generado, enlaces.map(e => e.uid + e.activo), mensajes.map(m => m.uid + (m.respuesta ? 1 : 0) + '.' + (m.comentarios || []).length)]);
    const cambio = firma !== VV.firma; Object.assign(VV, { resumen, enlaces, mensajes, firma, cargado: true, error: '' }); return cambio;
  } catch (e) { VV.error = e.message; return false; }
}
const activos = () => V.activos(VV.enlaces);
const ens = id => (VV.resumen?.ensayos || []).find(t => t.id === id);
const H_COLOR = { verde: 'var(--ok)', ambar: 'var(--warn)', rojo: 'var(--fail)', azul: 'var(--pend)', gris: 'var(--none)', sincob: 'var(--none)' };
const H_TXT = { verde: 'Verificado', ambar: 'Degradado', rojo: 'Fallo', azul: 'Pendiente', gris: 'Sin evidencia', sincob: 'Sin cobertura', retirado: 'Retirado' };
const ST_COLOR = { OK: 'var(--ok)', DESV: 'var(--warn)', DEG: 'var(--warn)', FALLO: 'var(--fail)', CONC: 'var(--ok)', SOSP: 'var(--pend)', PEND: 'var(--pend)', INVAL: 'var(--pend)', BLOQ: 'var(--pend)', NOEJEC: 'var(--none)' };
const chipSt = st => `<span class="est" style="--c:${ST_COLOR[st] || 'var(--none)'}">${esc(V.ETQ_ST[st] || st || '—')}</span>`;
const chipLvl = l => l ? `<span class="est" style="--c:${ST_COLOR[l]}">${esc(V.ETQ_LVL[l])}</span>` : '<span class="muted">—</span>';

/* Punto de verificación para el árbol (estado propio del requisito en V&V). */
export function puntoVV(r) {
  const x = VV.resumen?.reqs?.[r.id], n = VV.mensajes.filter(m => m.requisito === r.uid && ((!m.respuesta && m.tipo !== 'nota') || V.novedadPara(m, 'requisitos'))).length;
  return (x ? `<i class="vvd" style="background:${H_COLOR[x.ef] || 'var(--none)'}" title="V&V: ${esc(H_TXT[x.ef] || x.ef)}"></i>` : '')
    + (n ? `<i class="vvsobre" title="${n} mensaje(s) abiertos o nuevos sobre este requisito">✉</i>` : '');
}
/* Ejecuciones medidas contra una revisión anterior del requisito: quedarían pendientes de re-verificación. */
export function afectadas(r) {
  const ids = new Set(activos().filter(e => e.requisito === r.uid).map(e => e.ensayo));
  const ej = V.ejecucionesDe(VV.resumen, ids).filter(x => x.medido && !x.bloqueado);
  return { ensayos: [...ids], ejecuciones: ej, planificadas: V.ejecucionesDe(VV.resumen, ids).filter(x => !x.medido) };
}
export const cambiosPendientes = r => VV.mensajes.filter(m => m.tipo === 'cambio' && m.requisito === r.uid && !m.respuesta);

// ---------------------------------------------------------------- tarjeta de la ficha
export function tarjetaVerificacion(C, r, planes) {
  const d = C.d, P = C.proyecto;
  if (!VV.resumen) return `<div class="card"><h3>Verificación (perfil V&V)</h3><p class="muted small" style="margin:0">V&amp;V todavía no ha publicado resultados para este proyecto. Se vincula desde el perfil V&amp;V con la carpeta <span class="mono">${esc(P)}</span>.</p>${peticionesSueltas(C, r)}</div>`;
  const vivos = planes.filter(p => p.estadoVV !== 'Eliminado'), act = activos().filter(e => e.requisito === r.uid);
  const usados = new Set(), puedeAsignar = C.puede('autor') || C.puede('validador');
  const bloques = vivos.map((p, i) => { const it = V.ensayosDePlan(p, act, VV.resumen); it.forEach(x => usados.add(x.enlace.uid)); return bloquePlan(C, r, p, i + 1, it, puedeAsignar); }).join('');
  const sueltos = act.filter(e => !usados.has(e.uid));
  const ncs = (VV.resumen.ncs || []).filter(n => n.abierta && n.requisitos.includes(r.id));
  const x = VV.resumen.reqs?.[r.id];
  return `<div class="card" id="c-verif"><h3>Verificación (perfil V&amp;V)<span class="sp"></span>${x ? `<span class="est" style="--c:${H_COLOR[x.ef] || 'var(--none)'}">${esc(H_TXT[x.ef] || x.ef)}</span>` : ''}<span class="muted small">publicado ${fechaCorta(VV.resumen.generado)}</span></h3>
    ${mensajesCambio(C, r)}
    ${vivos.length ? bloques : '<p class="muted small">Añade un plan VV para asignarle ensayos.</p>'}
    ${sueltos.length ? `<div class="vvplan"><div class="vvh"><b>Otras asignaciones</b><span class="muted small">asignadas al requisito sin un plan que encaje por método</span></div>${tablaEnsayos(C, r, sueltos.map(e => ({ enlace: e, ensayo: ens(e.ensayo) })), puedeAsignar)}</div>` : ''}
    ${ncs.length ? `<div class="vvnc">${ncs.map(n => `<span class="est" style="--c:var(--fail)"><b>${esc(n.id)}</b> abierta · ${esc(n.titulo || n.nivel)}</span>`).join(' ')}</div>` : ''}
    ${peticionesSueltas(C, r)}
  </div>`;
}
function bloquePlan(C, r, p, n, it, puede) {
  const sug = V.sugerenciaVV(it), esVal = C.puede('validador');
  const pet = VV.mensajes.filter(m => m.tipo === 'peticion' && m.plan === p.uid);
  return `<div class="vvplan" data-vplan="${p.uid}"><div class="vvh"><b>Plan VV ${n} · ${esc(p.metodo || '—')} ${esc(M.METODOS[p.metodo] || '')} · MOC ${esc(p.moc ?? '—')} · ${esc(p.fase)}</b><span class="muted small">${esc(p.estrategia || '')}</span><span class="sp"></span>
      <span class="small">Estado VV: ${chipVV(p.estadoVV)}${it.length ? '' : ' <span class="muted" title="Sin actividades de V&amp;V asignadas: el estado lo pone el validador">declarado</span>'}</span>
      ${sug && sug.estado !== p.estadoVV ? `<span class="small muted">V&amp;V sugiere ${chipVV(sug.estado)}</span>${esVal ? `<button class="btn sm" data-aplicavv="${p.uid}" data-estado="${esc(sug.estado)}" title="${esc(sug.motivo)}">Aplicar</button>` : ''}` : ''}</div>
    ${it.length ? tablaEnsayos(C, r, it, puede) : '<p class="muted small" style="margin:4px 0">Sin ensayos asignados.</p>'}
    ${pet.map(notaPeticion).join('')}
    ${puede ? `<div class="row" style="margin-top:6px"><button class="btn sm" data-asignar="${p.uid}">Asignar ensayo</button><button class="btn sm ghost" data-pedir="${p.uid}">Pedir a V&amp;V</button></div>` : ''}</div>`;
}
function tablaEnsayos(C, r, it, puede) {
  const filas = it.map(({ enlace: e, ensayo: t }) => {
    const ejs = V.ejecucionesDe(VV.resumen, [e.ensayo]);
    return `<tr><td style="white-space:nowrap"><span class="mono" style="color:var(--pend);font-weight:600">${esc(e.ensayo)}</span></td><td>${t ? esc(t.nombre) : '<span class="muted">no está en V&amp;V</span>'}<div class="muted small">${t ? esc(t.entorno) + ' · ' : ''}asignado por ${esc(e.por)} (${e.perfil === 'vv' ? 'V&amp;V' : 'Requisitos'}), ${fechaCorta(e.ts)}</div></td><td>${t ? chipSt(t.st) : ''}</td>
      <td>${puede ? `<button class="btn sm ghost" data-retirar="${e.uid}" title="Retirar la asignación">Retirar</button>` : ''}</td></tr>
      ${ejs.length ? `<tr class="vvej"><td></td><td colspan="3">${tablaEjecuciones(r, t, ejs)}</td></tr>` : ''}`;
  }).join('');
  return `<table class="t vvt"><tbody>${filas}</tbody></table>`;
}
function tablaEjecuciones(r, t, ejs) {
  const cs = t?.criterios || [];
  const filas = ejs.map(x => { const rv = x.revs?.[r.id], vieja = x.medido && rv != null && rv !== r.rev;
    const vals = cs.map(c => `${x.valores?.[c.id] != null && x.valores[c.id] !== '' ? `<span class="mono">${esc(x.valores[c.id])}</span> ${esc(c.unidad || '')}` : '—'} ${chipLvl(x.per?.[c.id])}`).join('<br>');
    return `<tr><td class="mono" style="white-space:nowrap">${fechaCorta(x.fecha)}</td><td>${esc(x.campanaNombre || x.campana || '—')}</td><td class="small">${esc([x.hw, x.sw].filter(s => s && s !== '—').join(' · '))}</td>
      <td>${x.bloqueado ? `<span class="muted">Bloqueada${x.motivo ? ': ' + esc(x.motivo) : ''}</span>` : !x.medido ? '<span class="muted">Planificada / sin medir</span>' : cs.length ? vals : x.veredicto ? esc(x.veredicto) : '—'}</td>
      <td class="small">${rv != null ? `rev ${esc(rv)}` : ''}${vieja ? ' <span class="est" style="--c:var(--pend)">Re-verificar</span>' : ''}</td></tr>`; }).join('');
  return `<div class="vvgrid"><table class="t"><thead><tr><th>Ejecución</th><th>Campaña</th><th>HW / SW</th><th>Valor</th><th>Contra</th></tr></thead><tbody>${filas}</tbody></table>${tendencia(t, ejs)}</div>`;
}
/* Tendencia del primer criterio numérico frente a objetivo, aceptable y límite. */
function tendencia(t, ejs) {
  const c = (t?.criterios || []).find(c => isFinite(c.obj) && isFinite(c.acc) && isFinite(c.lim)); if (!c) return '';
  const pts = ejs.filter(x => x.medido && isFinite(+x.valores?.[c.id]) && x.valores[c.id] !== '').map(x => ({ f: x.fecha, v: +x.valores[c.id], l: x.per?.[c.id] }));
  if (!pts.length) return '';
  const vals = [c.obj, c.acc, c.lim, ...pts.map(p => p.v)], lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.15 || 1, a = lo - pad, b = hi + pad;
  const W = 300, H = 130, L = 40, R = 10, T = 8, B = 22, y = v => T + (b - v) / (b - a) * (H - T - B), x = i => L + (pts.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (pts.length - 1));
  const banda = (v1, v2, col) => `<rect x="${L}" y="${Math.min(y(v1), y(v2))}" width="${W - L - R}" height="${Math.abs(y(v1) - y(v2))}" fill="${col}" opacity=".14"/>`;
  const mejor = c.dir === '<=' ? a : b, peor = c.dir === '<=' ? b : a;
  const col = { OK: 'var(--ok)', DESV: 'var(--warn)', DEG: 'var(--warn)', FALLO: 'var(--fail)' };
  return `<figure class="vvtrend"><figcaption class="muted small">${esc(c.nombre)} (${esc(c.unidad || '')}) · ${c.dir === '<=' ? '≤' : '≥'} ${c.obj}</figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.nombre)}: ${pts.map(p => p.v).join(', ')} frente a objetivo ${c.obj}, aceptable ${c.acc} y límite ${c.lim}">
    ${banda(mejor, c.obj, 'var(--ok)')}${banda(c.obj, c.acc, 'var(--ok)').replace('opacity=".14"', 'opacity=".07"')}${banda(c.acc, c.lim, 'var(--warn)')}${banda(c.lim, peor, 'var(--fail)')}
    ${[c.obj, c.acc, c.lim].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width=".7"/><text x="${L - 4}" y="${y(v) + 3}" text-anchor="end" font-size="9" fill="var(--muted)">${v}</text>`).join('')}
    ${pts.length > 1 ? `<polyline fill="none" stroke="var(--ink)" stroke-width="1.5" points="${pts.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')}"/>` : ''}
    ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="${col[p.l] || 'var(--pend)'}"><title>${esc(fechaCorta(p.f))}: ${p.v}</title></circle><text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="var(--muted)">${esc(fechaCorta(p.f).replace(/ \d{4}$/, ''))}</text>`).join('')}
    </svg></figure>`;
}
function mensajesCambio(C, r) {
  const ms = VV.mensajes.filter(m => m.tipo === 'cambio' && m.requisito === r.uid);
  if (!ms.length) return '';
  return ms.map(m => m.respuesta
    ? `<div class="note small" style="--c:var(--none)">Solicitud de cambio de V&amp;V (${esc(m.por)}, ${fechaCorta(m.ts)}): «${esc(m.texto)}» · <b>${esc(m.respuesta.estado)}</b> por ${esc(m.respuesta.por)}${m.respuesta.texto ? `: «${esc(m.respuesta.texto)}»` : ''}</div>`
    : `<div class="note vvcambio"><div class="grow"><b>Solicitud de cambio desde V&amp;V</b> · ${esc(m.por)}, ${fechaCorta(m.ts)} (sobre la rev ${esc(m.rev ?? '')})<br>«${esc(m.texto)}»</div>${C.puede('autor') ? `<button class="btn sm" data-responder="${m.uid}">Responder</button>` : ''}<button class="btn sm ghost" data-hilo="${esc(m.uid)}">Hilo${(m.comentarios || []).length ? ` (${m.comentarios.length})` : ''}</button></div>`).join('');
}
function peticionesSueltas(C, r) {
  return VV.mensajes.filter(m => m.tipo === 'peticion' && m.requisito === r.uid && !M.planesDe(C.d, r.uid).some(p => p.uid === m.plan)).map(notaPeticion).join('');
}
/* Traza de una petición de verificación: quién la pidió, quién la atendió, con qué actividad y su estado en V&V. */
function notaPeticion(m) {
  const tz = !m.respuesta && VV.enlaces.find(e => e.activo !== false && e.peticion === m.uid);
  const x = m.respuesta || (tz ? { estado: 'atendida', ensayo: tz.ensayo, por: tz.por, ts: tz.ts, texto: '' } : null), t = x?.ensayo ? ens(x.ensayo) : null, n = (m.comentarios || []).length;
  const est = !x ? '<span class="est" style="--c:var(--pend)">Pendiente en V&amp;V</span>' : `<span class="est" style="--c:${x.estado === 'atendida' ? 'var(--ok)' : 'var(--none)'}">${esc(x.estado === 'atendida' ? 'Atendida' : x.estado)}</span>`;
  return `<div class="note small vvcambio" style="--c:${x ? 'var(--none)' : 'var(--pend)'}"><div class="grow"><b>Petición de verificación a V&amp;V</b> ${est} · ${esc(m.por)}, ${fechaCorta(m.ts)}${m.rev != null ? ` (rev ${esc(m.rev)})` : ''}<br>«${esc(m.texto)}»
    ${x ? `<br>${esc(x.por || '')}, ${fechaCorta(x.ts)}: ${x.ensayo ? `actividad <span class="mono" style="color:var(--pend);font-weight:600">${esc(x.ensayo)}</span>${t ? ` · ${esc(t.nombre)} · ${chipSt(t.st)}` : ''}` : ''}${x.texto ? ` · ${esc(x.texto)}` : ''}` : ''}</div>
    <button class="btn sm ghost" data-hilo="${esc(m.uid)}">Hilo${n ? ` (${n})` : ''}</button></div>`;
}

// ---------------------------------------------------------------- acciones
export function enlazarVerificacion(main, C, r) {
  const d = C.d, P = C.proyecto, id = C.ident, refrescar = async () => { await cargarVV(C); C.render(); };
  main.querySelectorAll('[data-asignar]').forEach(b => b.onclick = () => {
    const p = d.planesVV[b.dataset.asignar], ya = new Set(activos().filter(e => e.requisito === r.uid && e.plan === p.uid).map(e => e.ensayo));
    const lista = (VV.resumen?.ensayos || []).filter(t => !ya.has(t.id));
    modal(`<h2>Asignar un ensayo al plan VV</h2><p class="muted small">${esc(r.id)} · ${esc(p.metodo)} · MOC ${esc(p.moc ?? '—')} · ${esc(p.estrategia || '')}</p>
      <label class="f"><span>Buscar</span><input class="inp" id="aq" placeholder="id, nombre o entorno"></label>
      <div class="vvlista" id="al">${lista.map(t => `<label class="tog"><input type="radio" name="ae" value="${esc(t.id)}"><span class="mono" style="color:var(--pend)">${esc(t.id)}</span> ${esc(t.nombre)} <span class="muted small">· ${esc(t.entorno)} · ${esc(V.ETQ_ST[t.st] || t.st)}</span></label>`).join('') || '<p class="muted">V&amp;V no tiene ensayos publicados.</p>'}</div>
      <label class="f" style="margin-top:8px"><span>Motivo (opcional)</span><input class="inp" id="am"></label>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" id="aok">Asignar</button></div>`, (box, cerrar) => {
      box.querySelector('#aq').oninput = e => { const q = e.target.value.toLowerCase(); box.querySelectorAll('#al label').forEach(l => l.hidden = !l.textContent.toLowerCase().includes(q)); };
      box.querySelector('#aok').onclick = async () => { const v = box.querySelector('input[name=ae]:checked')?.value; if (!v) return toast('Elige un ensayo', 'err');
        await V.crearEnlace(C.io, P, { de: ref('vv', v), a: ref('requisitos', r.id), ensayo: v, requisito: r.uid, requisitoId: r.id, plan: p.uid, por: C.nombre(), cuenta: id.cuenta, perfil: 'requisitos', motivo: box.querySelector('#am').value });
        cerrar(); toast(`${v} asignado a ${r.id}: V&V lo verá en su próxima sincronización`); refrescar(); };
    });
  });
  main.querySelectorAll('[data-pedir]').forEach(b => b.onclick = async () => {
    const p = d.planesVV[b.dataset.pedir];
    /* V&V solo ve lo publicado: una petición sobre un requisito o plan sin publicar se quedaría sin poder atenderse. */
    const publicado = () => { const o = C.sync?.oficial; return !C.sync || !!(o?.requisitos?.[r.uid] && o?.planesVV?.[p.uid]); };
    if (!publicado()) { toast('Publicando el requisito antes de pedir a V&V…'); try { await C.sync.publicar(); } catch { }
      if (!publicado()) return toast('No se puede pedir a V&V hasta publicar el requisito y su plan VV (revisa la conexión o los conflictos)', 'err'); }
    modal(`<h2>Pedir a V&amp;V un ${p.metodo === 'A' ? 'análisis' : p.metodo === 'I' ? 'inspección' : p.metodo === 'D' ? 'demostración' : 'ensayo'}</h2><p class="muted small">${esc(r.id)} · plan VV ${esc(p.metodo)} · MOC ${esc(p.moc ?? '—')} · ${esc(p.fase)}</p>
      <label class="f"><span>Qué necesitas</span><textarea class="inp" id="pt" rows="3">${esc(p.estrategia || '')}</textarea></label>
      <p class="muted small">Llega a la bandeja de V&amp;V con el texto y el criterio del requisito. Al crear o asignar la actividad, la verás aquí.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" id="pok">Enviar</button></div>`, (box, cerrar) => {
      box.querySelector('#pok').onclick = async () => { const t = box.querySelector('#pt').value.trim(); if (!t) return toast('Describe lo que necesitas', 'err');
        await V.enviarMensaje(C.io, P, { tipo: 'peticion', de: 'requisitos', requisito: r.uid, requisitoId: r.id, plan: p.uid, metodo: p.metodo, moc: p.moc, rev: r.rev, texto: t,
          titulo: r.titulo || '', planCopia: { metodo: p.metodo, moc: p.moc, fase: p.fase, estrategia: p.estrategia || '' }, por: C.nombre(), cuenta: id.cuenta, rol: C.roles().length > 0 });
        cerrar(); toast('Petición enviada a V&V'); refrescar(); };
    });
  });
  main.querySelectorAll('[data-retirar]').forEach(b => b.onclick = async () => {
    const e = VV.enlaces.find(x => x.uid === b.dataset.retirar); if (!e) return;
    const ok = await confirmar(`Retirar ${e.ensayo} de ${r.id}`, 'V&amp;V verá la retirada, con tu nombre y el motivo, en su próxima sincronización.', { boton: 'Retirar', peligro: true, comentario: 'obligatorio' }); if (!ok) return;
    await V.retirarEnlace(C.io, P, e.uid, { por: C.nombre(), cuenta: id.cuenta, perfil: 'requisitos', motivo: ok.comentario }); toast('Asignación retirada'); refrescar();
  });
  main.querySelectorAll('[data-aplicavv]').forEach(b => b.onclick = async () => {
    const p = { ...d.planesVV[b.dataset.aplicavv], estadoVV: b.dataset.estado };
    await C.sync.guardar('planesVV', p); toast(`Estado VV: ${b.dataset.estado} (confirmado por ${id.cuenta})`);
  });
  main.querySelectorAll('[data-hilo]').forEach(b => b.onclick = () => C.buzon?.abrirHilo(b.dataset.hilo));
  main.querySelectorAll('[data-responder]').forEach(b => b.onclick = () => responderCambio(C, VV.mensajes.find(x => x.uid === b.dataset.responder)));
}
/* Responder a una solicitud de cambio de V&V (desde la ficha o desde el buzón). */
export function responderCambio(C, m) {
  if (!m) return; const r = C.d?.requisitos[m.requisito];
  if (!C.puede('autor')) return toast('Responde un técnico de Requisitos', 'err');
  modal(`<h2>Responder a V&amp;V</h2><p class="small">${r ? `<span class="mono">${esc(r.id)}</span> · ` : ''}«${esc(m.texto)}» · ${esc(m.por)}</p>
    <label class="f"><span>Respuesta</span><textarea class="inp" id="rt" rows="3" placeholder="Qué se hace y en qué revisión"></textarea></label>
    <p class="muted small">Para incorporar el cambio, edita el requisito: al guardar se ofrece responder «aceptada» automáticamente.</p>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-cerrar>Cancelar</button><button class="btn danger" data-est="rechazada">Rechazar</button><button class="btn primary" data-est="aceptada">Aceptar</button></div>`, (box, cerrar) => {
    box.querySelectorAll('[data-est]').forEach(x => x.onclick = async () => {
      await V.responder(C.io, C.proyecto, m.uid, { perfil: 'requisitos', rol: true, estado: x.dataset.est, texto: box.querySelector('#rt').value.trim(), por: C.nombre(), cuenta: C.ident.cuenta, rev: r?.rev ?? m.rev });
      cerrar(); toast('Respuesta enviada a V&V'); await cargarVV(C); C.buzon?.actualizar(); C.render(); });
  });
}

/* Antes de guardar un cambio de contenido: qué pasará en V&V. Devuelve false si el usuario cancela. */
export function confirmarImpacto(C, r, x) {
  const cambia = M.CAMPOS_CONTENIDO.filter(k => !M.igual(r[k] ?? null, x[k] ?? null));
  const A = afectadas(r), pend = cambiosPendientes(r);
  if (!cambia.length || (!A.ensayos.length && !pend.length)) return Promise.resolve({ ok: true, responder: [] });
  const nombres = { titulo: 'título', texto: 'texto', modo: 'modo', ears: 'campos EARS', criterio: 'criterio', swap: 'márgenes SWaP', tipo: 'tipo', nivel: 'nivel', sistema: 'sistema', padre: 'padre', fuenteExterna: 'origen externo', justificacion: 'justificación' };
  const sube = ['Propuesto', 'En revisión', 'Aceptado', 'Aprobado'].includes(r.estado);
  return new Promise(res => {
    const { el, cerrar } = modal(`<h2>Este cambio afecta a la verificación</h2><p class="muted small mono">${esc(r.id)} · rev ${r.rev}${sube ? ` → rev ${r.rev + 1}` : ' (sigue en progreso)'}</p>
      <p>Cambia: ${cambia.map(k => esc(nombres[k] || k)).join(', ')}.</p>
      <div class="grid3"><div class="kpi"><b>${A.ejecuciones.length}</b> ejecución(es) de ${esc(A.ensayos.join(', ') || '—')} ${sube ? 'quedarán pendientes de re-verificación en V&amp;V' : 'medidas contra la rev ' + r.rev}</div>
        <div class="kpi"><b>${A.planificadas.length}</b> sin medir, que se harán contra la revisión nueva</div>
        <div class="kpi"><b>${pend.length}</b> solicitud(es) de cambio de V&amp;V abiertas</div></div>
      ${pend.map(m => `<label class="tog" style="margin-top:6px"><input type="checkbox" data-resp="${m.uid}" checked> Responder «aceptada» a la solicitud de ${esc(m.por)}: «${esc(m.texto).slice(0, 90)}»</label>`).join('')}
      ${sube ? '<p class="muted small">El requisito vuelve a «En progreso» y tendrá que aceptarse de nuevo.</p>' : ''}
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="ic">Cancelar</button><button class="btn primary" id="iok">Guardar${A.ensayos.length ? ' y avisar a V&amp;V' : ''}</button></div>`);
    el.querySelector('#ic').onclick = () => { cerrar(); res({ ok: false }); };
    el.querySelector('#iok').onclick = () => { const responder = [...el.querySelectorAll('[data-resp]:checked')].map(i => i.dataset.resp); cerrar(); res({ ok: true, responder }); };
  });
}
export async function responderAceptadas(C, r, uids) {
  for (const u of uids) await V.responder(C.io, C.proyecto, u, { perfil: 'requisitos', rol: true, estado: 'aceptada', texto: `Cambio incorporado en la ${['Propuesto', 'En revisión', 'Aceptado', 'Aprobado'].includes(r.estado) ? 'rev ' + (r.rev + 1) : 'rev ' + r.rev}`, por: C.nombre(), cuenta: C.ident.cuenta });
}
