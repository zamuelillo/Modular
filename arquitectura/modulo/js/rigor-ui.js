/* =====================================================================
   Vértice · Arquitectura — pantalla «¿Listo?»: qué falta para aprobar una vista o cerrar la línea base con el perfil del
   proyecto (ver informe en rigor.js). Solo pinta (todo texto escapado) y llama a las acciones que le pasa app.js.
   ===================================================================== */
import { esc } from './formularios.js';
import { BLOQUES, bloqueosDeVista } from './rigor.js';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* vista: { id, nombre } de la que se intentaba aprobar, o null; ajustes: los del módulo; nombre(cuenta) → texto. */
export function pintarListo(cont, { informe: I, vista, ajustes, nombreVista, nombre, permisos, acciones }) {
  const caja = cont.querySelector('.listo'), scroll = caja?.scrollTop || 0, abiertos = caja ? [...caja.querySelectorAll('details[open]')].map(d => d.id) : [];
  const todas = [...I.bloqueos, ...I.fuera, ...I.eximidos, ...I.avisos];
  const boton = (attr, f, t) => `<button type="button" class="btn sm" ${attr}="${esc(f.elemento)}" data-n="${todas.indexOf(f)}">${t}</button>`;
  const enVistas = f => f.vistas.length ? ` <span class="muted small">${esc(f.vistas.map(nombreVista).join(', '))}</span>` : '';
  const fila = f => `<li>${esc(f.texto)}${f.caducada ? ` <strong class="small">Excepción ${f.caducada === 'Vencida' ? 'vencida' : 'sin efecto: el aviso ha cambiado'}.</strong>` : ''}${enVistas(f)} ${boton('data-ir', f, 'Ir')}${permisos.eximir && f.eximible ? ' ' + boton('data-eximir', f, 'Eximir…') : ''}</li>`;
  const eximida = f => `<li>${esc(f.texto)} <span class="small">Eximido por ${esc(nombre(f.excepcion.por))} hasta el ${esc(f.excepcion.fecha)}: ${esc(f.excepcion.motivo)}</span>${enVistas(f)} ${boton('data-ir', f, 'Ir')}${permisos.eximir ? ' ' + boton('data-retirar', f, 'Retirar') : ''}</li>`;
  const lista = (l, f = fila) => `<ul>${l.map(f).join('')}</ul>`, plegado = (id, titulo, l, f = x => `<li>${esc(x.texto)}${enVistas(x)} ${boton('data-ir', x, 'Ir')}</li>`) => l.length ? `<details id="${id}"><summary>${titulo} (${l.length})</summary>${lista(l, f)}</details>` : '';
  const cambio = ajustes.cambiosPerfil?.at(-1), suyos = vista ? bloqueosDeVista(I, vista.id) : [];
  cont.innerHTML = `<div class="matriz acuerdos listo">
    <p id="listo-estado"><strong>${esc(I.estado)}</strong> · ${plural(I.bloqueos.length, 'bloqueo', 'bloqueos')}${I.fuera.length ? ` (y ${I.fuera.length} fuera de lo aprobado)` : ''} · ${plural(I.eximidos.length, 'excepción', 'excepciones')} · ${plural(I.avisos.length, 'aviso', 'avisos')}</p>
    <p class="small" id="listo-perfil">Perfil: <strong>${esc(I.perfil)}</strong>${cambio ? ` · lo puso ${esc(nombre(cambio.por))} el ${esc(new Date(cambio.ts).toISOString().slice(0, 10))} (antes, ${esc(cambio.de)})` : ''}. ${I.estado === 'LISTO' ? 'Se puede cerrar la línea base.' : 'Esto es lo que falta para cerrar la línea base.'}</p>
    ${I.sinLeer.length ? `<p class="small aviso-lb">No se han podido leer: ${esc(I.sinLeer.join(', '))}. Hasta que se lean no se puede aprobar ni cerrar.</p>` : ''}
    ${vista ? `<section id="listo-vista"><h4>Para aprobar ${esc(vista.nombre)}</h4>${suyos.length ? lista(suyos) : '<p class="small">✓ Ya no tiene bloqueos.</p>'}</section>` : ''}
    <section id="listo-Vistas"><h4>Vistas</h4><p class="small">${I.vistas.aprobadas ? '' : '✗ No hay ninguna aprobada que congelar. '}${I.vistas.aprobadas} de ${I.vistas.total} aprobadas${I.vistas.fuera.length ? `; quedarían fuera: ${esc(I.vistas.fuera.map(v => `${nombreVista(v.id)} (${v.estado})`).join(', '))}` : ''}.</p></section>
    ${BLOQUES.map(b => { const l = I.bloqueos.filter(f => f.bloque === b), n = I.fuera.filter(f => f.bloque === b).length; return `<section id="listo-${b}"><h4>${l.length ? '✗' : I.sinLeer.length ? '?' : n ? '–' : '✓'} ${b}</h4>${l.length ? lista(l) : ''}${n ? `<p class="small muted">${plural(n, 'bloqueo', 'bloqueos')} fuera de lo aprobado (ver abajo).</p>` : ''}</section>`; }).join('')}
    ${I.eximidos.length ? `<section id="listo-eximidos"><h4>Excepciones</h4>${lista(I.eximidos, eximida)}</section>` : ''}
    ${I.noPasarian.length ? `<p class="small aviso-lb" id="listo-nopasarian">Aprobadas que hoy no pasarían: ${esc(I.noPasarian.map(nombreVista).join(', '))}. Siguen aprobadas.</p>` : ''}
    ${plegado('listo-fuera', 'Bloqueos fuera de lo aprobado: no impiden cerrar, pero sí aprobar esas vistas', I.fuera, fila)}${plegado('listo-avisos', 'Avisos que no bloquean', I.avisos)}</div>`;
  for (const [attr, k] of [['data-ir', 'ir'], ['data-eximir', 'eximir'], ['data-retirar', 'retirar']]) cont.querySelectorAll(`[${attr}]`).forEach(b => b.onclick = () => acciones[k](todas[+b.dataset.n]));
  for (const id of abiertos) { const d = cont.querySelector('#' + CSS.escape(id)); if (d) d.open = true; }
  cont.querySelector('.listo').scrollTop = scroll;
}
