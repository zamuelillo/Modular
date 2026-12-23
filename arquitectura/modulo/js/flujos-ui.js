/* =====================================================================
   Vértice · Arquitectura — pantalla «Flujos»: cuatro pestañas (Catálogo L3, Cobertura L3→P3, Impacto P3→L3 y
   Calidad) y su libro de Excel. Solo pinta (todo texto escapado) y llama a las acciones que le pasa app.js.
   ===================================================================== */
import { catalogoFlujos, coberturaFlujos, impactoConexiones, bloqueantes } from './flujos.js';
import { esc } from './formularios.js';

export const PESTANAS = [['catalogo', 'Catálogo L3'], ['cobertura', 'Cobertura L3 → P3'], ['impacto', 'Impacto P3 → L3'], ['calidad', 'Calidad']];
const cod = e => e ? (e.codigo || e.id) : '—';
const nom = e => e ? `${cod(e)} · ${e.nombre}` : '—';
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const GRAVES = new Set(['Crítica', 'Alta']);

/* Filas de cada tabla como texto (las comparten la pantalla y el Excel). */
export const CAB = {
  catalogo: ['ID', 'Nombre', 'Origen', 'Destino', 'Sentido', 'Información', 'Needline', 'Criticidad', 'Periodicidad', 'Latencia', 'Volumen', 'Clasificación', 'Escenario', 'Horizonte'],
  cobertura: ['ID', 'Flujo', 'Origen → destino', 'Criticidad', 'Enlaces asignados', 'Estado'],
  impacto: ['Conexión', 'Extremos', 'Medio', 'Flujos', 'Estado', 'Si cae (flujos sin otra ruta)'],
  calidad: ['Regla', 'Elemento', 'Motivo'],
};
const REGLA = { 'nodo-aislado': 'Nodo aislado', 'flujo-sin-dueno': 'Flujo sin dueño', 'flujo-duplicado': 'Flujo duplicado', 'flujo-contradictorio': 'Flujo contradictorio', 'horizonte-incoherente': 'Horizonte incoherente', 'conexion-mal-formada': 'Conexión mal formada' };

export function tablasFlujos(M) {
  const cat = catalogoFlujos(M), cob = coberturaFlujos(M), imp = impactoConexiones(M), cal = bloqueantes(M);
  return {
    catalogo: cat.map(f => ({ id: f.id, escenario: f.escenario, celdas: [f.codigo || f.id, f.nombre, nom(f.origen), nom(f.destino), f.sentido, f.contenido, f.needline || '—', f.criticidad, f.periodicidad, f.latencia, f.volumen, f.clasificacion, f.escenario, f.horizonte] })),
    cobertura: cob.map(c => { const fila = cat.find(x => x.id === c.flujo.id); return { id: c.flujo.id, estado: c.estado, celdas: [cod(c.flujo), c.flujo.nombre, `${cod(fila?.origen)} → ${cod(fila?.destino)}`, c.flujo.atributos?.criticidad || '', c.enlaces.map(cod).join(', ') || '—', c.estado] }; }),
    impacto: imp.conexiones.map(c => ({ id: c.conexion.id, huerfano: c.huerfano, grave: c.siCae.some(f => GRAVES.has(f.atributos?.criticidad)),
      celdas: [nom(c.conexion), c.extremos.map(cod).join(' – ') || '—', c.conexion.atributos?.medio || '', c.flujos.map(cod).join(', ') || '—', c.huerfano ? 'HUÉRFANO' : !c.flujos.length ? c.conexion.atributos.naturaleza : `${c.flujos.length} flujo${c.flujos.length === 1 ? '' : 's'}`,
        c.siCae.map(f => `${cod(f)} (${f.atributos?.criticidad || 'sin criticidad'})`).join(', ') || '—'] })),
    recursosHuerfanos: imp.recursosHuerfanos,
    calidad: cal.map(b => ({ id: b.elemento, celdas: [REGLA[b.regla] || b.regla, nom(M.elementos.get(b.elemento)), b.texto] })),
  };
}

/* pintarFlujos(cont, { M, estado: { pestana, escenario, texto }, puede, acciones }) — acciones: pestana(p), filtro(escenario, texto),
   nuevo(), editar(id), asignar(id), borrar(id), ir(id), excel(). */
export function pintarFlujos(cont, { M, estado, puede, acciones }) {
  const T = tablasFlujos(M), p = estado.pestana || 'catalogo';
  const pestanas = `<div class="row pestanas" role="tablist">${PESTANAS.map(([k, t]) => `<button type="button" role="tab" class="btn sm${k === p ? ' primary' : ''}" id="fl-${k}" aria-selected="${k === p}">${esc(t)}${k === 'calidad' && T.calidad.length ? ` (${T.calidad.length})` : ''}</button>`).join('')}
    <span class="espacio"></span><button type="button" class="btn sm" id="btn-fl-excel">Exportar a Excel</button></div>`;
  const tabla = (filas, cab, celda, acc = () => '') => `<div class="matriz-tabla"><table id="tabla-fl-${p}"><thead><tr>${cab.map(c => `<th>${esc(c)}</th>`).join('')}<th></th></tr></thead>
    <tbody>${filas.map(f => `<tr data-id="${esc(f.id)}">${f.celdas.map((c, i) => celda(f, c, i)).join('')}<td class="acciones">${acc(f)}</td></tr>`).join('') || `<tr><td colspan="${cab.length + 1}" class="muted">Nada que mostrar.</td></tr>`}</tbody></table></div>`;
  const td = (c, clase = '') => `<td${clase ? ` class="${clase}"` : ''}>${esc(c)}</td>`;
  const b = (attr, id, t) => `<button type="button" class="btn sm" ${attr}="${esc(id)}">${t}</button>`;
  let cuerpo = '';
  if (p === 'catalogo') {
    const escenarios = [...new Set(T.catalogo.map(f => f.escenario).filter(Boolean))].sort();
    const q = norm(estado.texto);
    const filas = T.catalogo.filter(f => (!estado.escenario || f.escenario === estado.escenario) && (!q || norm(f.celdas.join(' ')).includes(q)));
    cuerpo = `<div class="row">${puede ? '<button type="button" class="btn sm primary" id="btn-nuevo-flujo">Nuevo flujo</button>' : ''}
        <label class="small">Escenario <select class="inp" id="fl-escenario"><option value="">Todos</option>${escenarios.map(x => `<option${x === estado.escenario ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <input class="inp" id="fl-texto" type="search" placeholder="Buscar…" value="${esc(estado.texto || '')}" aria-label="Buscar en el catálogo">
        <span class="muted small">${filas.length} de ${T.catalogo.length} flujos</span></div>`
      + tabla(filas, CAB.catalogo, (f, c) => td(c), f => puede ? b('data-editar', f.id, 'Editar') + b('data-asignar', f.id, 'Asignar') + b('data-borrar', f.id, 'Borrar') : b('data-ir', f.id, 'Ver'));
  } else if (p === 'cobertura') {
    cuerpo = tabla(T.cobertura, CAB.cobertura, (f, c, i) => td(c, i === 5 ? (f.estado === 'SIN ASIGNAR' ? 'aviso-fl' : f.estado === 'INTERNO' ? '' : f.estado.includes('redundante') ? 'ok-fl redundante' : 'ok-fl') : ''),
      f => puede ? b('data-asignar', f.id, 'Asignar') : b('data-ir', f.id, 'Ver'));
  } else if (p === 'impacto') {
    cuerpo = tabla(T.impacto, CAB.impacto, (f, c, i) => td(c, i === 4 && f.huerfano ? 'aviso-fl' : i === 5 ? 'si-cae' + (f.grave ? ' critico' : '') : ''), f => b('data-ir', f.id, 'Ver'))
      + `<h4>Recursos, plataformas y aplicaciones sin ningún flujo</h4>${T.recursosHuerfanos.length ? `<ul id="fl-recursos-huerfanos">${T.recursosHuerfanos.map(e => `<li>HUÉRFANO · ${esc(nom(e))} ${b('data-ir', e.id, 'Ver')}</li>`).join('')}</ul>` : '<p class="muted small">Ninguno.</p>'}`;
  } else {
    cuerpo = `<p class="small">${T.calidad.length ? `${T.calidad.length} bloqueante${T.calidad.length === 1 ? '' : 's'}: impiden enviar a revisión o aprobar las vistas L3 y P3 donde están.` : 'Sin bloqueantes.'}</p>`
      + tabla(T.calidad, CAB.calidad, (f, c) => td(c), f => M.elementos.has(f.id) ? b('data-ir', f.id, 'Ver') : '');
  }
  cont.innerHTML = `<div class="matriz flujos">${pestanas}${cuerpo}</div>`;
  const q = s => cont.querySelector(s);
  for (const [k] of PESTANAS) q('#fl-' + k).onclick = () => acciones.pestana(k);
  q('#btn-fl-excel').onclick = () => acciones.excel();
  if (q('#btn-nuevo-flujo')) q('#btn-nuevo-flujo').onclick = () => acciones.nuevo();
  if (q('#fl-escenario')) q('#fl-escenario').onchange = e => acciones.filtro(e.target.value, estado.texto);
  if (q('#fl-texto')) q('#fl-texto').oninput = e => acciones.filtro(estado.escenario, e.target.value);
  for (const [attr, f] of [['data-editar', 'editar'], ['data-asignar', 'asignar'], ['data-borrar', 'borrar'], ['data-ir', 'ir']])
    cont.querySelectorAll(`[${attr}]`).forEach(x => x.onclick = () => acciones[f](x.getAttribute(attr)));
}

/* Libro de Excel con las cuatro tablas (y los recursos huérfanos al pie del impacto). */
export function libroFlujos(XL, M) {
  const T = tablasFlujos(M), wb = XL.utils.book_new();
  const hoja = (nombre, cab, filas) => XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([cab, ...filas]), nombre);
  hoja('Catálogo L3', CAB.catalogo, T.catalogo.map(f => f.celdas));
  hoja('Cobertura L3-P3', CAB.cobertura, T.cobertura.map(f => f.celdas));
  hoja('Impacto P3-L3', CAB.impacto, [...T.impacto.map(f => f.celdas), ...T.recursosHuerfanos.map(e => [nom(e), '', '', '—', 'HUÉRFANO (recurso sin flujos)', ''])]);
  hoja('Calidad', CAB.calidad, T.calidad.map(f => f.celdas));
  return wb;
}
