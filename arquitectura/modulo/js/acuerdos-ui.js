/* =====================================================================
   Vértice · Arquitectura — pantalla «ICD y contratos»: lista de componentes o de fronteras y, debajo, la ficha del
   elegido. Solo pinta (todo texto escapado) y llama a las acciones que le pasa app.js.
   ===================================================================== */
import { esExterno } from './catalogo.js';
import { componentes, fronteras, contenido, cambios, vigente, basesDe } from './acuerdos.js';
import { adrsDe } from './decisiones.js';
import { listaPartidas } from './presupuestos-ui.js';
import { esc } from './formularios.js';

const cod = e => e.codigo || e.id;
const nom = e => `${cod(e)} · ${e.nombre}${esExterno(e) ? ' (externo)' : ''}`;
const fecha = t => String(t || '').slice(0, 16).replace('T', ' ');
const PESTANAS = [['icd', 'Componentes (ICD)'], ['contratos', 'Contratos']];
/* Estados que piden atención: se resaltan en la lista. */
const ATENCION = /^SIN |con cambios/;
const ir = e => `<button type="button" class="enlace" data-ir="${esc(e.id)}">${esc(nom(e))}</button>`;
const tabla = (id, cab, filas) => `<div class="matriz-tabla"><table${id ? ` id="${id}"` : ''}><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const parrafo = (t, v) => v ? `<p class="small"><strong>${esc(t)}:</strong> ${esc(v)}</p>` : '';

/* Contenido de un ICD o contrato (el actual o el de una versión) como tablas. */
function contenidoHtml(c, sin = []) {
  return c.grupos.filter(g => g.filas.length && !sin.includes(g.titulo)).map(g => `<h4>${esc(g.titulo)}</h4>${tabla('', ['Código', 'Nombre', 'Datos'],
    g.filas.map(f => [esc(f.cod), esc(f.nombre), Object.entries(f.campos).map(([k, v]) => esc(`${k}: ${v}`)).join('<br>') || '—']))}`).join('')
    + `<h4>Requisitos</h4>${!c.requisitos ? '<p class="small aviso-lb">No se han podido leer los requisitos: no se comparan y no se puede aprobar.</p>'
      : c.requisitos.length ? `<ul class="small">${c.requisitos.map(r => `<li>${esc(`${r.cod}: ${r.refs.join(', ')}`)}</li>`).join('')}</ul>` : '<p class="small muted">Ninguno.</p>'}`;
}
/* Datos guardados con el documento; `nombres` son sus componentes. */
function datosHtml(d, nombres) {
  return nombres.map((n, i) => parrafo(nombres.length > 1 ? `Responsable de ${n}` : 'Responsable', d.responsables?.[i])).join('')
    + parrafo('Notas', d.notas) + parrafo('Condiciones acordadas', d.condiciones)
    + (d.aceptacion?.por ? parrafo('Aceptado por el otro lado', [d.aceptacion.por, d.aceptacion.fecha].filter(Boolean).join(' · ')) : '');
}

function cabecera(f, permisos, cuenta) {
  const ac = f.acuerdo, icd = f.id.startsWith('ICD.'), suelto = /^SIN (COMPONENTE|FRONTERA)$/.test(f.estado), externo = icd && f.externo;
  const b = (id, t, extra = '') => `<button type="button" class="btn sm" id="${id}"${extra}>${t}</button>`, motivo = !ac || ac.estado !== 'En revisión' ? 'Primero debe estar en revisión' : ac.porUltimo === cuenta ? 'No puedes aprobar un documento que editaste por último' : '';
  const vivo = !suelto && f.estado !== 'SIN DEFINIR' && !(f.estado === 'Retirado' && !(icd || f.conexiones.length));
  return `<div class="row"><h3>${esc(ac?.referencia || (icd ? 'ICD' : 'CTR') + ' ' + (icd ? cod(f.componente) : f.lados.map(l => l.map(cod).join(', ')).join(' / ')))}</h3>
    <span class="chip-estado" id="ic-estado">${esc(f.estado)}${ac?.vistoBueno ? ' · Visto bueno de ' + esc(ac.vistoBueno.por) : ''}</span></div>
    <div class="row">${[
      vivo && permisos.editar && b('ic-editar', !ac ? (icd ? 'Abrir ICD' : 'Abrir contrato') : 'Editar'),
      vivo && permisos.editar && icd && b('ic-interfaz', 'Nueva interfaz'), vivo && permisos.editar && !icd && b('ic-interfaces', 'Interfaces…'),
      vivo && permisos.editar && ac && !externo && !['En revisión', 'Retirado'].includes(ac.estado) && !/^Aprobado v\d+$/.test(f.estado) && b('ic-revision', 'Enviar a revisión'),
      vivo && permisos.revisar && ac?.estado === 'En revisión' && b('ic-visto', 'Visto bueno'),
      vivo && permisos.aprobar && ac && !externo && ['Borrador', 'En revisión'].includes(ac.estado) && b('ic-aprobar', 'Aprobar', motivo ? ` disabled title="${motivo}"` : ''),
      suelto && permisos.editar && b('ic-retirar', 'Retirar'), ac && b('ic-md', 'Markdown', ' title="Descargar la ficha en Markdown"')].filter(Boolean).join('')}</div>`;
}

const FALTA = { 'SIN DEFINIR': 'Estos flujos van entre los dos, pero ninguna conexión los lleva. Crea la conexión en una vista P3 y asígnales los flujos en «Flujos».', 'SIN FRONTERA': 'Ya no hay ninguna conexión entre los dos componentes. El contrato se conserva hasta que lo retires.',
  'SIN COMPONENTE': 'El componente ya no está en el modelo. El ICD se conserva hasta que lo retires.' };

function ficha(M, f, { filas, permisos, requisitosDe, requisitos, cuenta }) {
  const ac = f.acuerdo, icd = f.id.startsWith('ICD.'), v = vigente(ac), nombres = (icd ? [f.componente] : f.extremos).map(cod);
  const difs = ac && !['SIN COMPONENTE', 'SIN FRONTERA'].includes(f.estado) ? cambios(M, ac, requisitosDe) : [];
  const partes = [cabecera(f, permisos, cuenta), FALTA[f.estado] ? `<p class="small aviso-lb">${FALTA[f.estado]}</p>` : ''];
  if (ac) partes.push(datosHtml(ac, nombres));
  if (icd && f.externo) partes.push('<p class="small muted">Es un componente externo: su ICD lo publica su proveedor. Aquí se anotan su referencia y las interfaces que nos afectan.</p>');
  if (ac && !icd && f.externa && !ac.aceptacion?.por) partes.push('<p class="small aviso-lb">Pendiente de aceptación por el otro lado.</p>');
  const gobiernan = new Map((icd ? [f.componente, ...f.interfaces.map(i => i.interfaz)] : [...f.extremos, ...f.conexiones]).flatMap(e => adrsDe(M, e.id)).map(d => [d.id, d]));
  if (gobiernan.size) partes.push(`<p class="small" id="ic-adr"><strong>Decisiones que lo gobiernan:</strong> ${[...gobiernan.values()].map(d => `<button type="button" class="enlace" data-decision="${esc(d.id)}">${esc(`${d.id} · ${d.titulo}`)}</button>`).join(', ')}</p>`);
  const partidas = listaPartidas(M, (icd ? [f.componente] : [...f.extremos, ...f.conexiones]).map(e => e.id), requisitos);
  if (partidas) partes.push(`<div id="ic-presupuestos"><h4>Presupuestos</h4><ul class="small">${partidas}</ul></div>`);
  if (difs.length) partes.push(`<div id="ic-cambios" class="aviso-lb"><strong class="small">Cambios desde v${v.n}</strong><ul class="small">${difs.map(d => `<li>${esc(d)}</li>`).join('')}</ul></div>`);
  if (v?.base) { const hoy = basesDe(M, ac); partes.push(`<ul class="small" id="ic-bases">${f.extremos.map(e => `<li>${esc(`Se basa en ICD ${cod(e)}: ${v.base[e.id] || 'sin aprobar'}`)}${hoy[e.id] !== v.base[e.id] ? esc(`; vigente: ${hoy[e.id] || 'ninguno'}`) + (difs.length ? '' : ', sin cambios en lo que usa') : ''}</li>`).join('')}</ul>`); }
  if (f.estado === 'SIN DEFINIR') partes.push(`<ul>${f.flujos.map(x => `<li>${ir(x)}</li>`).join('')}</ul>`);
  else if (!FALTA[f.estado]) {
    const hoy = contenido(M, icd ? [f.componente.id] : f.extremos.map(e => e.id), requisitosDe);
    if (icd) {
      const campos = new Map(hoy.grupos[1].filas.map(x => [x.id, x.campos])), estado = u => u.con.map(e => filas.contratos.get('CTR.' + [f.componente.id, e.id].sort().join('.')) || '—').join(', ');
      partes.push('<h4>Interfaces</h4>', f.interfaces.length ? tabla('tabla-interfaces', ['Interfaz', 'Naturaleza', 'Normas y protocolos', 'La usa', 'Contrato'], f.interfaces.map(({ interfaz: t, usos }) =>
        [ir(t), esc(campos.get(t.id).Naturaleza), esc(campos.get(t.id)['Normas y protocolos'] || '—'), usos.map(u => esc(`${cod(u.conexion)} → ${u.con.map(nom).join(', ')}`)).join('<br>') || 'nadie', usos.map(u => esc(estado(u))).join('<br>') || '—']))
        : '<p class="small muted">No declara ninguna interfaz.</p>');
      if (f.sinInterfaz.length) partes.push(`<p class="small"><strong>Conexiones que no usan ninguna interfaz declarada:</strong> ${f.sinInterfaz.map(u => esc(`${cod(u.conexion)} → ${u.con.map(nom).join(', ')}`)).join('; ')}</p>`);
    }
    partes.push(contenidoHtml(hoy, icd ? ['Interfaces'] : []));
    if (icd && f.interfaces.length) partes.push(`<details data-abierto="datos"><summary>Todos los datos de las interfaces</summary>${contenidoHtml({ grupos: [hoy.grupos[1]], requisitos: hoy.requisitos })}</details>`);
  }
  if (ac?.versiones.length) partes.push(`<div id="ic-versiones"><h4>Versiones aprobadas</h4>${[...ac.versiones].reverse().map(x => `<details data-abierto="v${x.n}"><summary>${esc(`v${x.n} · ${fecha(x.ts)} · ${x.por}${x.vistoBueno ? ' · visto bueno de ' + x.vistoBueno.por : ''}`)}</summary>${datosHtml(x.datos, nombres)}${contenidoHtml(x.contenido)}</details>`).join('')}</div>`);
  return `<section id="ic-detalle">${partes.join('')}</section>`;
}

/* pintarAcuerdos(cont, { M, estado: { pestana, sel }, permisos: { editar, revisar, aprobar }, cuenta, requisitosDe, requisitos, acciones })
   acciones: pestana(p), elegir(id), ir(idElemento), decision(id), presupuesto(id) y las de la ficha, que reciben su fila. Al repintar conserva el
   desplazamiento, el foco y lo desplegado. */
export function pintarAcuerdos(cont, { M, estado, permisos, cuenta, requisitosDe, requisitos = null, acciones }) {
  const p = estado.pestana, comps = componentes(M, requisitosDe), fronts = fronteras(M, requisitosDe), lista = p === 'icd' ? comps : fronts, sel = lista.find(f => f.id === estado.sel);
  const caja = cont.querySelector('.acuerdos'), mismo = caja?.dataset.clave === p + '|' + (sel?.id || ''), scroll = caja?.dataset.clave?.split('|')[0] === p ? caja.scrollTop : 0;
  const abiertos = new Set(mismo ? [...cont.querySelectorAll('details[open]')].map(d => d.dataset.abierto) : []);
  const act = cont.contains(document.activeElement) ? document.activeElement : null, foco = act && (act.id ? '#' + act.id : act.dataset.acuerdo ? `[data-acuerdo="${CSS.escape(act.dataset.acuerdo)}"]` : null);
  const boton = (f, t) => `<button type="button" class="enlace" data-acuerdo="${esc(f.id)}"${f === sel ? ' aria-current="true"' : ''}>${esc(t)}</button>`;
  const fila = p === 'icd' ? f => [boton(f, nom(f.componente)), esc(f.acuerdo?.referencia || '—'), f.interfaces.length, f.contratos.length]
    : f => [boton(f, f.lados.map(l => l.map(nom).join(', ')).join(' ↔ ')), esc(f.acuerdo?.referencia || '—'), esc(f.conexiones.map(cod).join(', ') || '—'), f.flujos.length];
  const cab = p === 'icd' ? ['Componente', 'Referencia', 'Interfaces', 'Contratos', 'Estado'] : ['Entre', 'Referencia', 'Conexiones', 'Flujos', 'Estado'];
  cont.innerHTML = `<div class="matriz flujos acuerdos" data-clave="${esc(p + '|' + (sel?.id || ''))}"><div class="row pestanas" role="tablist">${PESTANAS.map(([k, t]) => `<button type="button" role="tab" class="btn sm${k === p ? ' primary' : ''}" id="ic-${k}" aria-selected="${k === p}">${t}</button>`).join('')}</div>
    ${lista.length ? `<div class="matriz-tabla"><table id="tabla-acuerdos"><thead><tr>${cab.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${lista.map(f => `<tr${f === sel ? ' class="on"' : ''}>${fila(f).map(c => `<td>${c}</td>`).join('')}<td${ATENCION.test(f.estado) ? ' class="aviso-fl"' : ''}>${esc(f.estado)}</td></tr>`).join('')}</tbody></table></div>`
      : `<p class="muted">${p === 'icd' ? 'Todavía no hay recursos, plataformas ni aplicaciones en el modelo.' : 'Todavía no hay componentes conectados.'}</p>`}
    ${sel ? ficha(M, sel, { filas: { contratos: new Map(fronts.map(f => [f.id, f.estado])) }, permisos, requisitosDe, requisitos, cuenta }) : lista.length ? '<p class="small muted">Elige una fila para ver su ficha.</p>' : ''}</div>`;
  const q = s => cont.querySelector(s);
  for (const [k] of PESTANAS) q('#ic-' + k).onclick = () => acciones.pestana(k);
  cont.querySelectorAll('[data-acuerdo]').forEach(b => b.onclick = () => acciones.elegir(b.dataset.acuerdo));
  cont.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => acciones.ir(b.dataset.ir));
  cont.querySelectorAll('[data-decision]').forEach(b => b.onclick = () => acciones.decision(b.dataset.decision));
  cont.querySelectorAll('[data-presupuesto]').forEach(b => b.onclick = () => acciones.presupuesto(b.dataset.presupuesto));
  for (const k of ['editar', 'interfaz', 'interfaces', 'revision', 'visto', 'aprobar', 'retirar', 'md']) if (q('#ic-' + k)) q('#ic-' + k).onclick = () => acciones[k](sel);
  cont.querySelectorAll('details').forEach(d => { d.open = abiertos.has(d.dataset.abierto); });
  q('.acuerdos').scrollTop = scroll; if (foco) q(foco)?.focus({ preventScroll: true });
}
