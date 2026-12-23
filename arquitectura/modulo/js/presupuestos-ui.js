/* =====================================================================
   Vértice · Arquitectura — pantalla «Presupuestos»: la lista y, debajo, la ficha del elegido.
   Solo pinta (todo texto escapado) y llama a las acciones que le pasa app.js.
   ===================================================================== */
import { riesgoVencido, listaPresupuestos, presupuestosDe, estadoEscrito, textoLimite, cifra } from './presupuestos.js';
import { adrsDe, idAsr, codReq } from './decisiones.js';
import { esc } from './formularios.js';

const fecha = t => String(t || '').slice(0, 16).replace('T', ' ');
const boton = (id, t, no = '') => `<button type="button" class="btn sm" id="pt-${id}"${no ? ` disabled title="${esc(no)}"` : ''}>${t}</button>`;
const enlace = (id, t, actual) => `<button type="button" class="enlace" data-presupuesto="${esc(id)}"${actual ? ' aria-current="true"' : ''}>${esc(t)}</button>`;
const tabla = (id, cab, filas) => `<div class="matriz-tabla"><table id="${id}"><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>`;
const margen = f => `${cifra(f.calculo.margen)}${Number.isFinite(f.calculo.pct) ? ` (${Math.round(f.calculo.pct * 10) / 10} %)`.replace('.', ',') : ''}`;

/* Presupuestos en los que tienen partida unos elementos: para la ficha del elemento y la de los ICD. */
export function listaPartidas(M, ids, requisitos) {
  return ids.flatMap(id => presupuestosDe(M, id, requisitos)).map(f => { const x = f.partida, e = M.elementos.get(x.elemento);
    return `<li>${enlace(f.id, `${f.id} · ${f.p.nombre}`)}${ids.length > 1 ? ' · ' + esc(e.codigo || e.id) : ''}: cuota ${esc(x.cuota || '—')}, previsto ${cifra(x.previsto)} ${esc(f.limite.unidad)}${x.superaCuota ? ' <strong>supera su cuota</strong>' : ''}</li>`; }).join('');
}

function ficha(M, f, { requisitos, permisos: p, cuenta }) {
  const d = f.p, c = f.calculo, r = f.requisito, u = f.limite.unidad;
  const elemento = id => { const e = M.elementos.get(id); return e ? `<button type="button" class="enlace" data-ir="${esc(id)}">${esc(`${e.codigo || e.id} · ${e.nombre}`)}</button>${e.estado === 'Retirado' ? ' <strong>retirado</strong>' : ''}` : `${esc(id)} <strong>ya no está en el modelo</strong>`; };
  const nota = x => [x.superaCuota && 'supera su cuota', isNaN(x.previsto) && 'falta cuota o estimación', adrsDe(M, x.elemento).some(a => a.porRevisar) && 'elemento por revisar (ADR)'].filter(Boolean).join(' · ');
  const riesgo = f.estado === 'Riesgo aceptado' && d.riesgo;
  return `<section id="pt-detalle"><div class="row"><h3>${esc(`${d.id} · ${d.nombre}`)}</h3><span class="chip-estado" id="pt-estado">${esc(estadoEscrito(f, requisitos))}</span></div>
    <div class="row">${[p.editar && !r?.enConfiguracion && boton('editar', 'Editar'), p.editar && !r?.enConfiguracion && f.porRevisar && boton('repasado', 'Repasado'),
      p.aprobar && (f.estado === 'Excedido' || riesgoVencido(f)) && boton('riesgo', 'Aceptar el riesgo…', d.porUltimo === cuenta ? 'No puedes aceptar el riesgo de un presupuesto que editaste por último' : ''), p.editar && boton('retirar', 'Retirar'), boton('md', 'Exportar .md')].filter(Boolean).join('')}</div>
    ${f.porRevisar ? `<p class="small aviso-lb" id="pt-motivo">${esc(f.porRevisar)}.</p>` : ''}
    <p class="small">Límite <strong>${esc(textoLimite(f.limite))}</strong> · <button type="button" class="enlace" data-decision="${esc(idAsr(d.requisito))}">${esc(codReq(d.requisito))}</button>${esc(`${r ? ' ' + r.titulo : ''}, ${r?.version || d.base.version} · Regla: ${d.regla}`)}</p>
    ${d.partidas.length ? tabla('pt-partidas', ['Partida', `Cuota${u ? ` (${u})` : ''}`, 'Estimación', 'Madurez', 'Previsto', ''], c.filas.map(x => `<tr><td>${elemento(x.elemento)}</td><td>${esc(x.cuota || '—')}</td><td>${esc(x.estimacion || '—')}</td><td>${x.estimacion ? esc(x.madurez) : '—'}</td><td>${cifra(x.previsto)}</td><td>${nota(x) ? `<strong>${esc(nota(x))}</strong>` : ''}</td></tr>`)) : '<p class="small muted">Todavía no hay partidas.</p>'}
    <p class="small" id="pt-total">Previsto <strong>${cifra(c.total)}</strong> ${esc(u)} · Margen <strong>${esc(margen(f))}</strong>${c.sinRepartir === null ? '' : ` · Sin repartir ${cifra(c.sinRepartir)}`}</p>
    ${riesgo ? `<p class="small aviso-lb" id="pt-aceptado"><strong>Riesgo aceptado</strong> por ${esc(riesgo.por)}: ${esc(riesgo.motivo)}. Se encarga ${esc(riesgo.encargado)}; se revisa el ${esc(riesgo.fecha)}.</p>` : ''}
    ${d.notas ? `<div><h4>Notas</h4><p class="small texto">${esc(d.notas)}</p></div>` : ''}
    <details><summary>Historial (${d.historial.length})</summary><ul class="small">${[...d.historial].reverse().map(h => `<li>${esc(`${fecha(h.ts)} · ${h.que} · ${h.por}${h.motivo ? ' · ' + h.motivo : ''}`)}</li>`).join('')}</ul></details></section>`;
}

/* pintarPresupuestos(cont, { M, estado: { sel }, requisitos, permisos: { editar, aprobar }, cuenta, acciones })
   acciones: elegir(id), ir(idElemento), decision(id), nuevo() y las de la ficha, que reciben su fila. */
export function pintarPresupuestos(cont, o) {
  const { M, estado, requisitos, permisos, acciones } = o, filas = listaPresupuestos(M, requisitos), sel = filas.find(f => f.id === estado.sel);
  const caja = cont.querySelector('.acuerdos'), mia = caja?.dataset.clave?.startsWith('pto|'), scroll = mia ? caja.scrollTop : 0, clave = 'pto|' + (sel?.id || ''), abierto = caja?.dataset.clave === clave && !!cont.querySelector('#pt-detalle details[open]');
  const act = cont.contains(document.activeElement) ? document.activeElement : null, foco = act && (act.id ? '#' + act.id : act.dataset.presupuesto ? `[data-presupuesto="${CSS.escape(act.dataset.presupuesto)}"]` : null);
  cont.innerHTML = `<div class="matriz flujos acuerdos" data-clave="${esc(clave)}">${requisitos ? '' : '<p class="small aviso-lb">No se han podido leer los requisitos: se usa el último límite conocido y no se puede crear, repasar ni aceptar un riesgo.</p>'}
    ${permisos.editar && requisitos ? `<div class="row">${boton('nuevo', 'Nuevo presupuesto')}</div>` : ''}
    ${filas.length ? tabla('tabla-presupuestos', ['Presupuesto', 'Nombre', 'ASR', 'Límite', 'Previsto', 'Margen', 'Estado'], filas.map(f => `<tr${f === sel ? ' class="on"' : ''}><td>${[enlace(f.id, f.id, f === sel), esc(f.p.nombre), esc(codReq(f.p.requisito)), esc(textoLimite(f.limite)), cifra(f.calculo.total), esc(margen(f)),
      f.porRevisar || ['Excedido', 'Incompleto'].includes(f.estado) ? `<strong>${esc(estadoEscrito(f, requisitos))}</strong>` : esc(estadoEscrito(f, requisitos))].join('</td><td>')}</td></tr>`)) : '<p class="muted">Todavía no hay presupuestos. Un presupuesto reparte el límite de un ASR (latencia, disponibilidad, capacidad…) entre equipos y conexiones.</p>'}
    ${sel ? ficha(M, sel, o) : filas.length ? '<p class="small muted">Elige una fila para ver su ficha.</p>' : ''}</div>`;
  const q = s => cont.querySelector(s);
  cont.querySelectorAll('[data-presupuesto]').forEach(b => b.onclick = () => acciones.elegir(b.dataset.presupuesto));
  cont.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => acciones.ir(b.dataset.ir));
  cont.querySelectorAll('[data-decision]').forEach(b => b.onclick = () => acciones.decision(b.dataset.decision));
  for (const k of ['nuevo', 'editar', 'repasado', 'riesgo', 'retirar', 'md']) if (q('#pt-' + k)) q('#pt-' + k).onclick = () => acciones[k](sel);
  if (abierto) q('#pt-detalle details').open = true;
  q('.acuerdos').scrollTop = scroll; if (foco) q(foco)?.focus({ preventScroll: true });
}
