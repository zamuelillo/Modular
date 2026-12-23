/* =====================================================================
   Vértice · Arquitectura — pantalla «Asignación»: Actividad × Recurso, Nodo × Recurso y Huecos, y su libro de Excel.
   Solo pinta (todo texto escapado) y llama a las acciones que le pasa app.js.
   ===================================================================== */
import { esExterno } from './catalogo.js';
import { matrizActividades, matrizNodos, huecos } from './asignacion.js';
import { esc } from './formularios.js';

const PESTANAS = [['actividades', 'Actividad × Recurso'], ['nodos', 'Nodo × Recurso'], ['huecos', 'Huecos']];
const cod = e => e.codigo || e.id;
const nom = e => `${cod(e)} · ${e.nombre}${esExterno(e) ? ' (externo)' : ''}`;
const REGLA = { 'actividad-sin-recurso': 'Actividad sin recurso', 'nodo-sin-recurso': 'Nodo sin recurso', 'recurso-sin-servicio': 'Recurso sin asignación lógica',
  'funcion-incompleta': 'Función incompleta', 'realizacion-directa': 'Realización directa', 'flujo-no-llega': 'Flujo que no llega' };
const CAB_HUECOS = ['Hueco', 'Elemento', 'Motivo'];

/* Las dos matrices como { recursos, filas: [{ fila, celdas: [[líneas]], hueco }] }, comunes a la pantalla y al Excel. */
const simbolos = c => [...c.funciones.map(f => '● ' + cod(f)), ...(c.directa ? ['○'] : []), ...c.servicios.map(s => '◇ ' + cod(s))];
function tabla(M, pestana) {
  const m = pestana === 'nodos' ? matrizNodos(M) : matrizActividades(M);
  return { recursos: m.recursos, filas: m.filas.map(f => ({ fila: f.nodo || f.actividad, celdas: f.celdas.map(c => f.nodo ? (c ? ['●'] : []) : simbolos(c)), hueco: f.hueco })) };
}
const filasHuecos = M => huecos(M).map(h => ({ id: h.elemento, celdas: [REGLA[h.regla], nom(M.elementos.get(h.elemento)), h.texto] }));

/* pintarAsignacion(cont, { M, estado: { pestana }, puede, acciones }) — acciones: pestana(p), celda(actividadId, recursoId),
   nodo(nodoId, recursoId, poner), ir(id), excel(). Al repintar conserva el desplazamiento y el foco. */
export function pintarAsignacion(cont, { M, estado, puede, acciones }) {
  const p = estado.pestana || 'actividades', hs = filasHuecos(M);
  const previa = cont.querySelector(`.matriz-tabla[data-pestana="${p}"]`), scroll = previa && [previa.scrollLeft, previa.scrollTop];
  const foco = previa?.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
  const pestanas = `<div class="row pestanas" role="tablist">${PESTANAS.map(([k, t]) => `<button type="button" role="tab" class="btn sm${k === p ? ' primary' : ''}" id="as-${k}" aria-selected="${k === p}">${t}${k === 'huecos' && hs.length ? ` (${hs.length})` : ''}</button>`).join('')}
    <span class="espacio"></span><button type="button" class="btn sm" id="btn-as-excel">Exportar a Excel</button></div>`;
  let cuerpo;
  if (p === 'huecos') {
    cuerpo = `<p class="small">${hs.length ? 'Lo que falta por asignar. Son avisos: no impiden aprobar.' : 'Sin huecos.'}</p>
      <div class="matriz-tabla" data-pestana="${p}"><table id="tabla-huecos"><thead><tr>${CAB_HUECOS.map(c => `<th>${c}</th>`).join('')}<th></th></tr></thead><tbody>${hs.map(h => `<tr>${h.celdas.map(c => `<td>${esc(c)}</td>`).join('')}<td><button type="button" class="btn sm" data-ir="${esc(h.id)}">Ver</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nada que mostrar.</td></tr>'}</tbody></table></div>`;
  } else {
    const t = tabla(M, p), que = p === 'nodos' ? 'Nodo' : 'Actividad';
    const celda = (f, r, ls) => {
      const datos = `data-fila="${esc(f.fila.id)}" data-rec="${esc(r.id)}"`, txt = ls.map(esc).join('<br>') || '—', clase = ls.length ? '' : ' class="muted"';
      return puede ? `<td${clase}><button type="button" ${datos} data-puesto="${ls.length ? 1 : ''}" aria-label="${esc(`${nom(f.fila)} × ${nom(r)}: ${ls.join(', ') || 'sin asignar'}`)}">${txt}</button></td>` : `<td${clase} ${datos}>${txt}</td>`;
    };
    const filas = t.filas.map(f => `<tr><th scope="row">${esc(nom(f.fila))}${f.hueco ? '<br><span class="sin-recurso">SIN RECURSO</span>' : ''}</th>${f.celdas.map((ls, i) => celda(f, t.recursos[i], ls)).join('')}</tr>`).join('');
    const vacio = !t.recursos.length ? 'Todavía no hay recursos en el modelo.' : !t.filas.length ? `Todavía no hay ${p === 'nodos' ? 'nodos' : 'actividades'} en el modelo.` : '';
    cuerpo = vacio ? `<p class="muted">${vacio}</p>` : `<p class="small muted">${p === 'nodos' ? '● el nodo está en ese recurso' : '● con función de recurso · ○ directa, sin función · ◇ a través de un servicio'}${puede ? '. Pulsa una celda para cambiarla.' : ''}</p>
      <div class="matriz-tabla" data-pestana="${p}"><table id="tabla-asignacion"><thead><tr><th>${que}</th>${t.recursos.map(r => `<th scope="col">${esc(nom(r))}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>`;
  }
  cont.innerHTML = `<div class="matriz flujos asignacion">${pestanas}${cuerpo}</div>`;
  for (const [k] of PESTANAS) cont.querySelector('#as-' + k).onclick = () => acciones.pestana(k);
  cont.querySelector('#btn-as-excel').onclick = () => acciones.excel();
  cont.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => acciones.ir(b.dataset.ir));
  const botones = [...cont.querySelectorAll('button[data-fila]')];
  for (const b of botones) b.onclick = () => p === 'nodos' ? acciones.nodo(b.dataset.fila, b.dataset.rec, !b.dataset.puesto) : acciones.celda(b.dataset.fila, b.dataset.rec);
  const nueva = cont.querySelector('.matriz-tabla'); if (scroll && nueva) [nueva.scrollLeft, nueva.scrollTop] = scroll;
  if (foco) botones.find(b => b.dataset.fila === foco.fila && b.dataset.rec === foco.rec)?.focus({ preventScroll: true });
}

/* Libro de Excel: las dos matrices y los huecos. */
export function libroAsignacion(XL, M) {
  const wb = XL.utils.book_new(), hoja = (nombre, filas) => XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(filas), nombre);
  for (const [k, nombre, que] of [['actividades', 'Actividades', 'Actividad'], ['nodos', 'Nodos', 'Nodo']]) {
    const t = tabla(M, k);
    hoja(nombre, [[que, ...t.recursos.map(nom), 'Estado'], ...t.filas.map(f => [nom(f.fila), ...f.celdas.map(ls => ls.join('; ') || '—'), f.hueco ? 'SIN RECURSO' : ''])]);
  }
  hoja('Huecos', [CAB_HUECOS, ...filasHuecos(M).map(h => h.celdas)]);
  return wb;
}
