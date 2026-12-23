/* =====================================================================
   Vértice · Arquitectura — pantalla «Líneas base»: tabla de líneas base, detalle de la elegida (vistas incluidas y
   excluidas, cambios desde entonces) y su libro de Excel. Solo pinta (todo texto escapado) y llama a las acciones
   que le pasa app.js.
   ===================================================================== */
import { TIPOS } from './catalogo.js';
import { esc } from './formularios.js';
import { textoLimite, cifra } from './presupuestos.js';

const cod = e => e ? (e.codigo || e.id) : '—';
const nom = e => e ? `${cod(e)} · ${e.nombre || ''}` : '—';
const fecha = (t, p) => t ? `${String(t).slice(0, 16).replace('T', ' ')}${p ? ' · ' + p : ''}` : '—';
const CAMBIO_VISTA = { eliminada: 'eliminada o retirada', estado: 'cambio de estado', cambiada: 'cambiada' };

/* Filas [ámbito, elemento, cambio] de una comparación (las comparten la pantalla y el Excel). */
export function filasCambios(diff, lb) {
  const E = new Map(lb.elementos.map(e => [e.id, e])), n = id => nom(E.get(id)) === '—' ? id : nom(E.get(id));
  const rel = r => `${n(r.de)} —${r.tipo}→ ${n(r.a)}`;
  return [
    ...diff.vistas.map(v => ['Vista', `${v.id} · ${v.nombre}`, CAMBIO_VISTA[v.cambio] + (v.cambio === 'estado' ? `: ${v.de} → ${v.a}` : v.campos ? ': ' + v.campos.join(', ') : '')]),
    ...diff.nuevasAprobadas.map(v => ['Vista', `${v.id} · ${v.nombre}`, 'aprobada después (no está en la línea base)']),
    ...diff.elementos.anadidos.map(e => ['Elemento', nom(e), 'añadido']),
    ...diff.elementos.quitados.map(e => ['Elemento', nom(e), 'quitado']),
    ...diff.elementos.cambiados.map(c => ['Elemento', `${cod(E.get(c.id))} · ${c.nombre}`, 'cambiado: ' + c.campos.join(', ')]),
    ...diff.relaciones.anadidas.map(r => ['Relación', r.id, 'añadida: ' + r.tipo]),
    ...diff.relaciones.quitadas.map(r => ['Relación', r.id, 'quitada: ' + rel(r)]),
    ...diff.trazas.flatMap(t => [...t.anadidas.map(x => ['Traza', n(t.id), 'requisito añadido: ' + x]), ...t.quitadas.map(x => ['Traza', n(t.id), 'requisito quitado: ' + x])]),
    ...diff.presupuestos.anadidos.map(f => ['Presupuesto', `${f.id} · ${f.nombre}`, 'añadido']), ...diff.presupuestos.quitados.map(f => ['Presupuesto', `${f.id} · ${f.nombre}`, 'quitado']),
    ...diff.presupuestos.cambiados.map(f => ['Presupuesto', `${f.id} · ${f.nombre}`, f.campos.join(', ')]),
  ];
}

export function pintarLineasBase(cont, { lineas, integridad, sel, diff, puede, acciones }) {
  const b = (attr, id, txt) => `<button type="button" class="btn sm" ${attr}="${esc(id)}">${esc(txt)}</button>`;
  const filas = lineas.map(l => `<tr data-lb="${esc(l.id)}"${l.id === sel ? ' class="on"' : ''}><td>${esc(l.nombre)}</td><td>${esc(l.estado)}</td><td>${l.vistas.length}</td>
    <td>${esc(fecha(l.creada, l.por))}</td><td>${esc(fecha(l.cerrada, l.cerradaPor))}</td>
    <td${l.estado === 'cerrada' && !integridad.get(l.id) ? ' class="aviso-fl"' : ''}>${l.estado === 'cerrada' ? (integridad.get(l.id) ? 'Íntegra' : 'ALTERADA') : '—'}</td>
    <td class="acciones">${b('data-comparar', l.id, 'Comparar')}${b('data-excel-lb', l.id, 'Excel')}${l.estado === 'propuesta' && puede.proponer ? b('data-regenerar', l.id, 'Regenerar') : ''}${l.estado === 'propuesta' && puede.cerrar ? b('data-cerrar', l.id, 'Cerrar') : ''}</td></tr>`).join('');
  const lb = lineas.find(l => l.id === sel);
  let detalle = '';
  if (lb) {
    const F = diff ? filasCambios(diff, lb) : [];
    detalle = `<section id="lb-detalle"><h4>${esc(lb.nombre)}${lb.descripcion ? ' · <span class="muted small">' + esc(lb.descripcion) + '</span>' : ''}</h4>
      ${lb.comentario ? `<p class="small">${esc(lb.comentario)}</p>` : ''}
      <p class="small"><strong>Vistas incluidas</strong></p><ul>${lb.vistas.map(v => `<li>${esc(`${v.codigoNaf || ''} · ${v.nombre || v.id}`)} <span class="muted small">${esc(v.estado)} · rev ${esc(v.rev ?? '')}</span> ${b('data-ver-vista', v.id, 'Ver')}</li>`).join('') || '<li class="muted">Ninguna.</li>'}</ul>
      ${lb.excluidas?.length ? `<p class="small"><strong>Fuera por no estar aprobadas</strong></p><ul>${lb.excluidas.map(v => `<li>${esc(v.nombre || v.id)} <span class="muted small">${esc(v.estado)}</span></li>`).join('')}</ul>` : ''}
      ${lb.listo ? `<p class="small" id="lb-listo"><strong>Perfil al cerrar</strong>: ${esc(lb.listo.perfil)} · ${lb.listo.avisos.length} aviso${lb.listo.avisos.length === 1 ? '' : 's'} · ${lb.listo.eximidos.length} excepci${lb.listo.eximidos.length === 1 ? 'ón' : 'ones'}</p>${lb.listo.eximidos.length ? `<ul>${lb.listo.eximidos.map(x => `<li>${esc(x.texto)} <span class="muted small">eximido por ${esc(x.por)} hasta el ${esc(x.fecha)}: ${esc(x.motivo)}</span></li>`).join('')}</ul>` : ''}` : ''}
      ${lb.presupuestos ? `<p class="small"><strong>Presupuestos</strong></p><ul id="lb-presupuestos">${lb.presupuestos.map(f => `<li>${esc(`${f.id} · ${f.nombre}: previsto ${cifra(f.total)} frente a ${textoLimite(f.limite)}`)} <span class="muted small">${esc(f.estado)}</span></li>`).join('')}</ul>` : ''}
      <div id="lb-cambios"><p class="small"><strong>Cambios desde la línea base</strong></p>${diff && !diff.trazasComparadas ? '<p class="small aviso-lb">No se han podido leer las trazas a requisitos: no se comparan los requisitos.</p>' : ''}${diff && !diff.presupuestosComparados ? '<p class="small aviso-lb">No se han podido leer los requisitos: no se comparan los presupuestos.</p>' : ''}${F.length
        ? `<table class="tabla"><thead><tr><th>Ámbito</th><th>Elemento</th><th>Cambio</th></tr></thead><tbody>${F.map(f => `<tr>${f.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : '<p class="muted small">Sin cambios desde la línea base.</p>'}</div></section>`;
  }
  cont.innerHTML = `<div class="matriz lineas-base"><div class="row">${puede.proponer ? '<button type="button" class="btn sm primary" id="btn-nueva-lb">Nueva propuesta</button>' : ''}
      <span class="muted small">Una propuesta recoge las vistas no retiradas; al cerrarla se congelan solo las aprobadas, con hash, y ya no cambia.</span></div>
    ${lineas.length ? `<table class="tabla" id="tabla-lb"><thead><tr><th>Nombre</th><th>Estado</th><th>Vistas</th><th>Creada</th><th>Cerrada</th><th>Integridad</th><th></th></tr></thead><tbody>${filas}</tbody></table>`
      : '<table class="tabla" id="tabla-lb"><tbody><tr><td class="muted">Todavía no hay líneas base.</td></tr></tbody></table>'}${detalle}</div>`;
  const q = s => cont.querySelector(s);
  if (q('#btn-nueva-lb')) q('#btn-nueva-lb').onclick = () => acciones.nueva();
  for (const [attr, f] of [['data-comparar', 'comparar'], ['data-excel-lb', 'excel'], ['data-regenerar', 'regenerar'], ['data-cerrar', 'cerrar'], ['data-ver-vista', 'ver']])
    cont.querySelectorAll(`[${attr}]`).forEach(x => x.onclick = () => acciones[f](x.getAttribute(attr)));
}

/* Libro de Excel: contenido congelado y cambios desde entonces. */
export function libroLineaBase(XL, lb, diff) {
  const wb = XL.utils.book_new(), E = new Map(lb.elementos.map(e => [e.id, e]));
  const hoja = (nombre, cab, filas) => XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([cab, ...filas]), nombre);
  hoja('Vistas', ['ID', 'Código NAF', 'Nombre', 'Estado', 'Rev', 'Elementos'], lb.vistas.map(v => [v.id, v.codigoNaf || '', v.nombre || '', v.estado, v.rev ?? '', (v.elementos || []).map(id => cod(E.get(id)) === '—' ? id : cod(E.get(id))).join(', ')]));
  hoja('Elementos', ['ID', 'Tipo', 'Código', 'Nombre', 'Capa C3', 'Estado', 'Atributos'], lb.elementos.map(e => [e.id, TIPOS[e.tipo]?.nombre || e.tipo, e.codigo || '', e.nombre || '', e.capaC3 || '', e.estado || '',
    Object.entries(e.atributos || {}).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}: ${v}`).join('; ')]));
  hoja('Relaciones', ['ID', 'Tipo', 'De', 'A'], lb.relaciones.map(r => [r.id, r.tipo, nom(E.get(r.de)), nom(E.get(r.a))]));
  hoja('Trazas', ['Elemento', 'Requisito'], Object.entries(lb.trazas || {}).flatMap(([id, refs]) => refs.map(x => [nom(E.get(id)), x])));
  if (lb.presupuestos) hoja('Presupuestos', ['Presupuesto', 'Nombre', 'ASR', 'Límite', 'Regla', 'Previsto', 'Margen', 'Estado'], lb.presupuestos.map(f => [f.id, f.nombre, f.requisito, textoLimite(f.limite), f.regla, f.total ?? '', f.margen ?? '', f.estado]));
  hoja('Cambios', ['Ámbito', 'Elemento', 'Cambio'], filasCambios(diff, lb));
  return wb;
}
