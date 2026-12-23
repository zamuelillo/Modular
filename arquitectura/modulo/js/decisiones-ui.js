/* =====================================================================
   Vértice · Arquitectura — pantalla «Decisiones»: ASR (y candidatos a serlo) o ADR y, debajo, la ficha del elegido.
   Solo pinta (todo texto escapado) y llama a las acciones que le pasa app.js.
   ===================================================================== */
import { listaAsr, listaAdr, candidatos, idAsr, codReq } from './decisiones.js';
import { presupuestosDeAsr, estadoEscrito, textoLimite } from './presupuestos.js';
import { urlRef } from '../../../motor/modulos.js';
import { esc } from './formularios.js';

const fecha = t => String(t || '').slice(0, 16).replace('T', ' ');
const enlaceDec = (id, t, actual) => `<button type="button" class="enlace" data-decision="${esc(id)}"${actual ? ' aria-current="true"' : ''}>${esc(t)}</button>`;
const bloque = (t, v) => v ? `<div><h4>${esc(t)}</h4><p class="small texto">${esc(v)}</p></div>` : '';
const boton = (id, t, no = '') => `<button type="button" class="btn sm" id="de-${id}"${no ? ` disabled title="${esc(no)}"` : ''}>${t}</button>`;
const tabla = (id, cab, filas) => `<div class="matriz-tabla"><table id="${id}"><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>`;
const historial = d => `<details><summary>Historial (${d.historial.length})</summary><ul class="small">${[...d.historial].reverse().map(h => `<li>${esc(`${fecha(h.ts)} · ${h.que} · ${h.por}${h.motivo ? ' · ' + h.motivo : ''}`)}</li>`).join('')}</ul></details>`;
const lista = (t, xs, vacio) => `<div><h4>${t}</h4>${xs.length ? `<ul class="small">${xs.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p class="small muted">${vacio}</p>`}</div>`;
const cabecera = (titulo, estado, revisar, botones) => `<div class="row"><h3>${esc(titulo)}</h3><span class="chip-estado" id="de-estado">${esc(estado + (revisar ? ' · por revisar' : ''))}</span></div><div class="row">${botones.filter(Boolean).join('')}</div>`;

function fichaAsr(f, { M, requisitos, permisos: p, cuenta }) {
  const r = f.requisito, a = f.asr, propio = a?.propuestoPor === cuenta ? 'No puedes decidir sobre un ASR que propusiste tú' : '', vivo = r && r.estado !== 'Rechazado', prop = a?.estado === 'Propuesto';
  return cabecera(`${codReq(f.ref)}${r ? ' · ' + r.titulo : ''}`, f.estado, f.porRevisar, [
    p.editar && vivo && boton('proponer', f.candidato || a?.estado === 'No es ASR' ? 'Proponer como ASR' : 'Corregir'),
    p.confirmar && vivo && (prop || f.porRevisar) && boton('confirmar', 'Confirmar', propio),
    (p.confirmar ? a?.estado !== 'No es ASR' || f.candidato : p.editar && f.candidato) && boton('descartar', 'No es ASR', prop ? propio : ''),
    p.editar && prop && boton('retirar', 'Retirar propuesta')])
    + (f.porRevisar ? `<p class="small aviso-lb" id="de-motivo">${esc(f.porRevisar)}.</p>` : '')
    + (r ? `<div><h4>Requisito</h4><p class="small texto">${esc(r.texto)}</p><p class="small muted">${esc([r.version, r.estado, r.tipoReq].filter(Boolean).join(' · '))} · <a href="${esc(urlRef(f.ref))}">Abrir en Requisitos</a></p></div>` : '')
    + (f.candidato ? `<p class="small"><strong>Por qué se propone valorarlo:</strong> ${esc(f.candidato)}.</p>` : '')
    + (a?.driver ? bloque('Driver', a.driver) + bloque('Por qué condiciona la arquitectura', a.motivo) : '')
    + (a && r ? `<div id="de-presupuestos"><h4>Presupuestos</h4>${r.limite ? `<p class="small">Límite: ${esc(textoLimite(r.limite))}</p>` : ''}${r.swap.map(t => `<p class="small">${esc(t)}: se reparte en Configuración.</p>`).join('')}${(r.asignado || []).map(t => `<p class="small" data-asignado>${esc(t)}.</p>`).join('')}<ul class="small">${presupuestosDeAsr(M, f.ref, requisitos).map(x => `<li><button type="button" class="enlace" data-presupuesto="${esc(x.id)}">${esc(`${x.id} · ${x.p.nombre}`)}</button> ${esc(estadoEscrito(x, requisitos))}</li>`).join('')}</ul>${r.limite || r.swap.length ? '' : '<p class="small muted">El requisito no tiene ningún límite numérico que repartir.</p>'}</div>` : '')
    + (a ? lista('ADR que lo resuelven', f.adrs.map(id => enlaceDec(id, id)), 'Ninguno aceptado.') + historial(a) : '');
}

function fichaAdr(M, f, { requisitos, permisos: p, cuenta, citas }) {
  const d = f.adr, abierto = ['Propuesto', 'En revisión'].includes(d.estado), revision = d.estado === 'En revisión', vigente = f.estado === 'Aceptado';
  const el = id => { const e = M.elementos.get(id); return e ? `<button type="button" class="enlace" data-ir="${esc(id)}">${esc(`${e.codigo || e.id} · ${e.nombre}`)}</button>` : `<span class="muted">${esc(id)} (ya no está en el modelo)</span>`; };
  const req = ref => { const a = M.decisiones.get(idAsr(ref)), t = `${codReq(ref)}${requisitos?.get(ref) ? ' · ' + requisitos.get(ref).titulo : ''}`; return `${a ? enlaceDec(a.id, t) : esc(t)} <span class="muted">(${esc(d.base[ref] ? 'aceptado con la ' + d.base[ref] : a?.estado || 'sin proponer')})</span>`; };
  return cabecera(`${d.id} · ${d.titulo}`, f.estado + (d.vistoBueno ? ' · Visto bueno de ' + d.vistoBueno.por : ''), f.porRevisar.length || f.elementosPorRevisar.length, [
    p.editar && abierto && boton('editar', 'Editar'), p.editar && d.estado === 'Propuesto' && boton('revision', 'Enviar a revisión'), p.revisar && revision && boton('visto', 'Visto bueno'),
    p.aprobar && abierto && boton('aceptar', 'Aceptar', !revision ? 'Primero debe estar en revisión' : d.porUltimo === cuenta ? 'No puedes aceptar un ADR que editaste por último' : ''),
    p.aprobar && abierto && boton('rechazar', 'Rechazar'), p.aprobar && f.porRevisar.length && boton('sigue', 'Sigue valiendo'), p.editar && vigente && boton('sustituir', 'Sustituir'), boton('md', 'Exportar .md')])
    + (f.porRevisar.length ? `<ul class="small aviso-lb" id="de-motivo">${f.porRevisar.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '')
    + (d.sustituye ? `<p class="small">Sustituye a ${enlaceDec(d.sustituye, d.sustituye)}${abierto ? ', que sigue vigente hasta que se acepte este' : ''}.</p>` : '') + (f.sustituidoPor ? `<p class="small">Lo sustituye ${enlaceDec(f.sustituidoPor, f.sustituidoPor)}.</p>` : '')
    + (f.elementosPorRevisar.length ? `<div class="aviso-lb" id="de-pendientes"><strong class="small">Elementos por revisar tras la sustitución</strong><ul class="small">${f.elementosPorRevisar.map(id => `<li>${el(id)}${p.editar ? ` <button type="button" class="btn sm" data-revisado="${esc(id)}">Revisado</button>` : ''}</li>`).join('')}</ul></div>` : '')
    + bloque('Contexto', d.contexto) + bloque('Alternativas descartadas', d.alternativas) + bloque('Decisión', d.decision) + bloque('Consecuencias', d.consecuencias) + bloque('Riesgos', d.riesgos)
    + (citas?.get(d.id) ? `<div id="de-citas"><h4>Citado por el CCB en Configuración</h4><ul class="small">${citas.get(d.id).map(c => `<li>${esc(`${c.fecha.slice(0, 16).replace('T', ' ')} · ${c.por} · revisión ${c.nivel}${c.nota ? ' · ' + c.nota : ''}`)}</li>`).join('')}</ul></div>` : '')
    + lista('ASR que resuelve', d.asrs.map(req), 'Ninguno: es una decisión propia del equipo.') + lista('Elementos que gobierna', d.elementos.map(el), 'Ninguno.') + historial(d);
}

/* pintarDecisiones(cont, { M, estado: { pestana: 'asr'|'adr', sel }, requisitos, trazados, permisos: { editar, confirmar, revisar, aprobar }, cuenta, acciones })
   acciones: pestana(p), elegir(id), ir(idElemento), presupuesto(id), otro(), nuevo(), revisado(fila, idElemento) y las de la ficha, que reciben su fila. */
export function pintarDecisiones(cont, o) {
  const { M, estado, requisitos, trazados, permisos, acciones } = o, p = estado.pestana, asr = p === 'asr', asrs = listaAsr(M, requisitos), adrs = listaAdr(M, requisitos);
  const cands = asr ? candidatos(M, requisitos, trazados).map(c => { const id = idAsr(c.requisito.ref); return { id, ref: c.requisito.ref, requisito: c.requisito, asr: M.decisiones.get(id) || null, estado: 'Candidato', porRevisar: '', adrs: [], candidato: c.motivo }; }) : [];
  const filas = asr ? [...asrs, ...cands] : adrs, sel = filas.find(f => f.id === estado.sel);
  const caja = cont.querySelector('.acuerdos'), clave = p + '|' + (sel?.id || ''), scroll = caja?.dataset.clave?.split('|')[0] === p ? caja.scrollTop : 0, abierto = caja?.dataset.clave === clave && !!cont.querySelector('#de-detalle details[open]');
  const act = cont.contains(document.activeElement) ? document.activeElement : null, foco = act && (act.id ? '#' + act.id : act.dataset.decision ? `[data-decision="${CSS.escape(act.dataset.decision)}"]` : null);
  const tr = (f, celdas) => `<tr${f === sel ? ' class="on"' : ''}><td>${celdas.join('</td><td>')}</td></tr>`, est = f => { const r = f.porRevisar.length || f.elementosPorRevisar?.length; return r ? `<strong>${esc(f.estado)} · por revisar</strong>` : esc(f.estado); };
  const nomReq = f => enlaceDec(f.id, codReq(f.ref), f === sel);
  const cuerpo = asr ? [
    requisitos ? '' : '<p class="small aviso-lb">No se han podido leer los requisitos: no se sabe si han cambiado y no se puede decidir.</p>',
    asrs.length ? tabla('tabla-asr', ['Requisito', 'Título', 'Driver', 'ADR', 'Estado'], asrs.map(f => tr(f, [nomReq(f), esc(f.requisito?.titulo || '—'), esc(f.asr.driver || '—'), esc(f.adrs.join(', ') || '—'), est(f)]))) : '<p class="muted">Todavía no hay ASR.</p>',
    `<div class="row"><h4>Candidatos (${cands.length})</h4>${permisos.editar && requisitos ? boton('otro', 'Proponer otro requisito…') : ''}</div>`,
    cands.length ? tabla('tabla-candidatos', ['Requisito', 'Título', 'Por qué'], cands.map(f => tr(f, [nomReq(f), esc(f.requisito.titulo), esc(f.candidato)]))) : '<p class="small muted">Ningún requisito por valorar.</p>'] : [
    permisos.editar ? `<div class="row">${boton('nuevo', 'Nuevo ADR')}</div>` : '',
    adrs.length ? tabla('tabla-adr', ['ADR', 'Título', 'ASR', 'Elementos', 'Estado'], adrs.map(f => tr(f, [enlaceDec(f.id, f.id, f === sel), esc(f.adr.titulo), esc(f.adr.asrs.map(codReq).join(', ') || '—'), f.adr.elementos.length, est(f)]))) : '<p class="muted">Todavía no hay ADR.</p>'];
  cont.innerHTML = `<div class="matriz flujos acuerdos" data-clave="${esc(clave)}"><div class="row pestanas" role="tablist">${[['asr', 'ASR'], ['adr', 'ADR']].map(([k, t]) => `<button type="button" role="tab" class="btn sm${k === p ? ' primary' : ''}" id="de-${k}" aria-selected="${k === p}">${t}</button>`).join('')}</div>
    ${cuerpo.join('')}${sel ? `<section id="de-detalle">${asr ? fichaAsr(sel, o) : fichaAdr(M, sel, o)}</section>` : filas.length ? '<p class="small muted">Elige una fila para ver su ficha.</p>' : ''}</div>`;
  const q = s => cont.querySelector(s);
  for (const k of ['asr', 'adr']) q('#de-' + k).onclick = () => acciones.pestana(k);
  cont.querySelectorAll('[data-decision]').forEach(b => b.onclick = () => acciones.elegir(b.dataset.decision));
  cont.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => acciones.ir(b.dataset.ir));
  cont.querySelectorAll('[data-presupuesto]').forEach(b => b.onclick = () => acciones.presupuesto(b.dataset.presupuesto));
  cont.querySelectorAll('[data-revisado]').forEach(b => b.onclick = () => acciones.revisado(sel.id, b.dataset.revisado));
  for (const k of ['otro', 'nuevo', 'proponer', 'confirmar', 'descartar', 'retirar', 'editar', 'revision', 'visto', 'aceptar', 'rechazar', 'sigue', 'sustituir', 'md']) if (q('#de-' + k)) q('#de-' + k).onclick = () => acciones[k](sel);
  if (abierto) q('#de-detalle details').open = true;
  q('.acuerdos').scrollTop = scroll; if (foco) q(foco)?.focus({ preventScroll: true });
}
