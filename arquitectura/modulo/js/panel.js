/* =====================================================================
   Vértice · Arquitectura — panel lateral del elemento seleccionado y panel de avisos.
   Solo pinta HTML (todo texto escapado) y llama a las acciones que le pasa app.js.
   ===================================================================== */
import { TIPOS, RELACIONES, VISTAS } from './catalogo.js';
import { cadena, usosDe, relacionPermitida } from './modelo.js';
import { ATRIBUTOS } from './catalogo.js';
import { extremosFlujo, extremosConexion, needlineDe, coberturaFlujos } from './flujos.js';
import { documentosDe } from './acuerdos.js';
import { listaPartidas } from './presupuestos-ui.js';
import { adrsDe } from './decisiones.js';
import { esc } from './formularios.js';

const etiqueta = e => `${e.codigo ? e.codigo + ' · ' : ''}${e.nombre}`;
const enlace = e => `<button type="button" class="enlace" data-sel="${esc(e.id)}" title="${esc(e.nombre)}">${esc(etiqueta(e))} <span class="muted">(${esc(TIPOS[e.tipo]?.nombre || e.tipo)})</span></button>`;
const lista = (titulo, els) => `<div><h4>${titulo}</h4>${els.length ? `<ul>${els.map(e => `<li>${enlace(e)}</li>`).join('')}</ul>` : '<p class="muted small">Ninguno.</p>'}</div>`;

/* pintarPanel(cont, { M, id, vista, puede, impacto, requisitos, acciones }) — `impacto`: elementos alcanzados si está activo, si no null.
   acciones: { seleccionar(id), acuerdo(id), decision(id), presupuesto(id), revisado(idAdr, idElemento), editar, relacion, borrarRelacion(id), impacto, quitar, borrar }. */
export function pintarPanel(cont, { M, id, vista, puede, impacto, requisitos = null, acciones }) {
  const e = id && M.elementos.get(id);
  if (!e) { cont.innerHTML = '<p class="muted">Selecciona un elemento para ver su ficha.</p><div id="vx-trazas"></div>'; return; }
  const def = TIPOS[e.tipo], usos = usosDe(M, e.id), cad = cadena(M, e.id), enVista = !!vista && (vista.elementos || []).includes(e.id);
  const relTxt = r => {
    const saliente = r.de === e.id, otro = M.elementos.get(saliente ? r.a : r.de);
    return `<li>${esc(saliente ? (RELACIONES[r.tipo]?.nombre || r.tipo) : '← ' + (RELACIONES[r.tipo]?.nombre || r.tipo))} ${otro ? enlace(otro) : '<span class="muted">(elemento inexistente)</span>'}${puede ? ` <button type="button" class="btn sm" data-borrar-rel="${esc(r.id)}" aria-label="Borrar relación ${esc(r.id)}">Borrar relación</button>` : ''}</li>`;
  };
  const fuera = impacto ? impacto.filter(x => !(vista?.elementos || []).includes(x.id)) : [];
  cont.innerHTML = `<h3 id="p-nombre">${esc(e.nombre)}</h3>
    <p class="muted small mono">${esc(e.id)}${e.codigo ? ' · ' + esc(e.codigo) : ''}</p>
    <dl class="ficha"><dt>Tipo</dt><dd>${esc(def ? `${def.nombre} (${def.nombreNaf})` : e.tipo)}</dd>
      <dt>Estado</dt><dd>${esc(e.estado)}</dd>${e.capaC3 ? `<dt>Capa C3</dt><dd>${esc(e.capaC3)}</dd>` : ''}
      ${e.descripcion ? `<dt>Descripción</dt><dd>${esc(e.descripcion)}</dd>` : ''}${(ATRIBUTOS[e.tipo] || []).map(a => e.atributos?.[a.clave] ? `<dt>${esc(a.nombre)}</dt><dd>${esc(e.atributos[a.clave])}</dd>` : '').join('')}</dl>
    ${seccionFlujos(M, e, puede)}${seccionAcuerdos(M, e)}${seccionDecisiones(M, e, puede)}${seccionPresupuestos(M, e, requisitos)}
    <div class="row">${puede ? '<button type="button" class="btn sm" id="p-editar">Editar</button><button type="button" class="btn sm" id="p-relacion">Nueva relación</button>' : ''}
      <button type="button" class="btn sm${impacto ? ' primary' : ''}" id="p-impacto" aria-pressed="${!!impacto}">Impacto</button></div>
    ${impacto ? `<div class="note warn" id="p-impacto-fuera">${fuera.length ? `Fuera de esta vista (${fuera.length}):<ul>${fuera.map(x => `<li>${enlace(x)}</li>`).join('')}</ul>` : 'Todo lo afectado (' + impacto.length + ') está en esta vista.'}</div>` : ''}
    <h4>Relaciones</h4>${usos.relaciones.length ? `<ul>${usos.relaciones.map(relTxt).join('')}</ul>` : '<p class="muted small">Sin relaciones.</p>'}
    <h4>Cadena de trazabilidad</h4>${lista('Arriba (hacia capacidades)', cad.arriba)}${lista('Abajo (hacia recursos)', cad.abajo)}
    <div id="vx-trazas"></div>
    <div class="row" style="margin-top:8px">${puede && enVista ? '<button type="button" class="btn sm" id="p-quitar" title="No se borra del modelo">Quitar de la vista</button>' : ''}
      ${puede ? '<button type="button" class="btn sm danger" id="p-borrar">Borrar</button>' : ''}</div>`;
  const q = s => cont.querySelector(s);
  cont.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => acciones.seleccionar(b.dataset.sel));
  cont.querySelectorAll('[data-acuerdo]').forEach(b => b.onclick = () => acciones.acuerdo(b.dataset.acuerdo));
  cont.querySelectorAll('[data-decision]').forEach(b => b.onclick = () => acciones.decision(b.dataset.decision));
  cont.querySelectorAll('[data-presupuesto]').forEach(b => b.onclick = () => acciones.presupuesto(b.dataset.presupuesto));
  cont.querySelectorAll('[data-revisado]').forEach(b => b.onclick = () => acciones.revisado(b.dataset.revisado, e.id));
  cont.querySelectorAll('[data-borrar-rel]').forEach(b => b.onclick = () => acciones.borrarRelacion(b.dataset.borrarRel));
  if (q('#p-asignar')) q('#p-asignar').onclick = () => acciones.asignar(e);
  for (const [s, f] of [['#p-editar', 'editar'], ['#p-relacion', 'relacion'], ['#p-impacto', 'impacto'], ['#p-quitar', 'quitar'], ['#p-borrar', 'borrar']]) if (q(s)) q(s).onclick = () => acciones[f](e);
}

/* Flujos y asignación en la ficha: un nodo lista dónde está y lo que emite y recibe; un recurso, los nodos que aloja; un flujo, sus nodos, needline y conexiones; una conexión,
   sus extremos y lo que transporta. */
function seccionFlujos(M, e, puede) {
  const els = ids => ids.map(id => M.elementos.get(id)).filter(Boolean);
  const vivos = (tipo, lado) => [...M.relaciones.values()].filter(r => r.tipo === tipo && r[lado] === e.id).map(r => M.elementos.get(lado === 'de' ? r.a : r.de)).filter(x => x && x.estado !== 'Retirado');
  if (e.tipo === 'nodo') return lista('Asignado a', vivos('asigna', 'de')) + lista('Flujos que emite', vivos('emite', 'de')) + lista('Flujos que recibe', vivos('recibe', 'a'));
  if (e.tipo === 'conexion') return lista('Extremos', els(extremosConexion(M, e.id))) + lista('Transporta', vivos('transporta', 'de'));
  if (relacionPermitida('asigna', 'nodo', e.tipo)) return lista('Nodos que aloja', vivos('asigna', 'a'));
  if (e.tipo !== 'informacion') return '';
  const { emisores, receptores } = extremosFlujo(M, e.id), nl = needlineDe(M, e.id), cob = coberturaFlujos(M).find(c => c.flujo.id === e.id);
  return `${lista('Origen', els(emisores))}${lista('Destino', els(receptores))}
    <p class="small">Needline: ${nl ? esc(nl) : '<span class="muted">—</span>'} · Cobertura: <strong id="p-cobertura">${esc(cob?.estado || 'SIN ASIGNAR')}</strong></p>
    ${lista('Transportado por', cob?.enlaces || [])}${puede ? '<div class="row"><button type="button" class="btn sm" id="p-asignar">Asignar conexiones</button></div>' : ''}`;
}

/* ICD y contratos del componente, la interfaz o la conexión. */
function seccionAcuerdos(M, e) {
  const ds = documentosDe(M, e.id);
  return ds.length ? `<div><h4>ICD y contratos</h4><ul>${ds.map(d => `<li><button type="button" class="enlace" data-acuerdo="${esc(d.id)}">${esc(d.texto)}</button></li>`).join('')}</ul></div>` : '';
}

/* ADR vigentes que gobiernan el elemento y los que obligan a revisarlo. */
function seccionDecisiones(M, e, puede) {
  const ds = adrsDe(M, e.id);
  return ds.length ? `<div><h4>Decisiones (ADR)</h4><ul>${ds.map(d => `<li><button type="button" class="enlace" data-decision="${esc(d.id)}">${esc(`${d.id} · ${d.titulo}`)}</button>${d.porRevisar ? ` <strong>por revisar</strong>${puede ? ` <button type="button" class="btn sm" data-revisado="${esc(d.id)}">Marcar como revisado</button>` : ''}` : ''}</li>`).join('')}</ul></div>` : '';
}

const seccionPresupuestos = (M, e, requisitos) => { const l = listaPartidas(M, [e.id], requisitos); return l && `<div><h4>Presupuestos</h4><ul>${l}</ul></div>`; };

/* pintarAvisos(cont, { avisos, conflictos, copias, puede, acciones }) — rellena el interior de <details>.
   puede(conflicto) → ¿se muestran sus botones? acciones: { seleccionar(id), aplicar(idConflicto), descartar(idConflicto) }. */
export function pintarAvisos(cont, { M, avisos, conflictos, copias, bloquea = () => false, puede = () => false, acciones }) {
  const total = avisos.length + conflictos.length + copias.length;
  const resumen = cont.querySelector('summary'); resumen.textContent = `Avisos (${total})`;
  const cuerpo = cont.querySelector('.cuerpo-avisos');
  const nivel = a => a.nivel === 'error' ? 'Error' : 'Aviso';
  cuerpo.innerHTML = `<h4>Conflictos (${conflictos.length})</h4>${conflictos.length ? `<ul id="lista-conflictos">${conflictos.map(c => `<li>${esc(c.k)} · ${esc(c.por || c.suyaPor || 'otro usuario')} ${esc(c.suyaTs || c.ts || '')}
      ${puede(c) ? `<button type="button" class="btn sm" data-aplicar="${esc(c.id)}">Aplicar mi versión</button> <button type="button" class="btn sm" data-descartar="${esc(c.id)}">Descartar</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted small">Sin conflictos.</p>'}
    ${copias.length ? `<ul id="lista-copias">${copias.map(c => `<li>Copia en conflicto de OneDrive: ${esc(c.k)} <span class="muted">${esc(c.file)}</span></li>`).join('')}</ul>` : ''}
    <h4>Validación (${avisos.length})</h4>${avisos.length ? `<ul id="lista-avisos">${avisos.map((a, i) => `<li><span class="nivel ${esc(a.nivel)}">${nivel(a)}</span>${bloquea(a) ? ' <strong class="bloquea small">bloquea</strong>' : ''} ${esc(a.texto)}${M.elementos.has(a.elemento) || M.decisiones?.has(a.elemento) || M.presupuestos?.has(a.elemento) ? ` <button type="button" class="enlace" data-ir="${esc(a.elemento)}">Ver</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted small">Sin avisos.</p>'}`;
  cuerpo.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => acciones.seleccionar(b.dataset.ir));
  cuerpo.querySelectorAll('[data-aplicar]').forEach(b => b.onclick = () => acciones.aplicar(b.dataset.aplicar));
  cuerpo.querySelectorAll('[data-descartar]').forEach(b => b.onclick = () => acciones.descartar(b.dataset.descartar));
}
