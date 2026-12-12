/* =====================================================================
   Conexiones del proyecto (página del motor): impacto de un cambio en un elemento y elementos sin conectar,
   a través de las trazas y de lo que cuelga de cada elemento en su módulo. Solo lectura.
   Cálculo: motor/conexiones.js. Diseño: docs/superpowers/specs/2026-12-07-conexiones-proyecto-design.md
   ===================================================================== */
import { celdaCsv } from './seguridad.js';
import * as PR from './proyecto.js';
import * as MOD from './modulos.js';
import { volverSeguro } from './util.js';
import { grafo, impacto, sinConectar, REGLAS, tieneFicha, columnas } from './conexiones.js';
import { datosTrazas, fechasHTML } from './interfaz/trazas.js';
import { datosSinRecoger } from './pendientes.js';
import { abrirBuscador } from './interfaz/buscador.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = { io: null, P: '', G: null, origen: null, prof: 'todo', fmodImp: '', fmodSuel: '', fregla: '', pestana: 'impacto', sueltos: null };

const moduloDe = ref => MOD.leerRef(ref)?.modulo || '';
const etiqueta = ref => X.G?.nodos.get(ref)?.etiqueta || MOD.leerRef(ref)?.objeto || ref;
const titulo = ref => X.G?.nodos.get(ref)?.titulo || '';
const enlace = ref => X.G && tieneFicha(X.G, ref) ? `<a class="cx-ref" href="${esc(MOD.urlRef(ref, ''))}" title="Abrir en ${esc(MOD.nombre(moduloDe(ref)))}">${esc(etiqueta(ref))}</a>` : `<span class="cx-ref">${esc(etiqueta(ref))}</span>`;
const nombreTipo = ref => { const o = X.G?.nodos.get(ref); return o ? `${MOD.nombre(moduloDe(ref))} · ${o.tipo}` : MOD.nombre(moduloDe(ref)); };

async function cargar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo());
  const ident = await PR.identidad(X.io);
  X.P = await PR.carpetaProyecto(X.io);
  if (!X.P) { $('#main').innerHTML = '<div class="note warn">Todavía no hay carpeta de proyecto: ábrela o créala en la pantalla inicial.</div>'; return; }
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  const R = await PR.leerRegistro(X.io, X.P).catch(() => null), u = R ? PR.usuarioDe(R, ident.cuenta) : null;
  $('#proj').textContent = X.P; $('#sesion').innerHTML = `<span class="muted small">${esc(u?.nombre || ident.nombre || ident.cuenta || '')}</span>`;
  /* Costes solo para quien tiene acceso a Costes: sus paquetes y sus aristas no entran en el cálculo. */
  const ocultos = MOD.modulo('costes') && PR.accesoModulo(R, ident.cuenta, 'costes') === 'no' ? ['costes'] : [];
  const d = await datosTrazas(X.io, X.P, true);
  X.G = grafo(d.enlaces || [], d.objetos || new Map(), { ocultos });
  X.fechas = fechasHTML(d.fechas || {}, MOD.ids().filter(id => !ocultos.includes(id)), 'cx-fechas');
  X.sinRecoger = await datosSinRecoger(X.io, X.P, { ocultos }).catch(() => []);
  const q = new URLSearchParams(location.search), ref = q.get('ref');
  if (ref && MOD.leerRef(ref)) X.origen = ref;
  if (q.get('ver') === 'sueltos') X.pestana = 'sueltos';
  if (X.origen) history.replaceState({ ref: X.origen, prev: history.state?.prev || null }, '');
  window.addEventListener('popstate', e => { const r = e.state?.ref || new URLSearchParams(location.search).get('ref');
    X.origen = r && MOD.leerRef(r) ? r : null; X.pestana = 'impacto'; pintar(); });
  esqueleto(); pintar();
}

/* Centrar el recorrido en otro elemento. Cada cambio es un paso del historial (con el anterior en su estado),
   así que «Volver a …» y el botón Atrás del navegador deshacen el recentrado. */
function irA(ref) {
  if (ref === X.origen) return;
  const q = new URLSearchParams(location.search); q.set('ref', ref); q.delete('ver');
  const st = { ref, prev: X.origen };
  if (X.origen) history.pushState(st, '', '?' + q); else history.replaceState(st, '', '?' + q);
  X.origen = ref; X.pestana = 'impacto'; pintar();
}

function esqueleto() {
  $('#main').innerHTML = `
    <div class="note warn" id="sin-recoger" role="status" ${X.sinRecoger?.length ? '' : 'hidden'}>${(X.sinRecoger || []).map(x => `<p style="margin:0">${esc(x.texto)}</p>`).join('')}</div>
    <div id="cx-fechas" aria-label="Fecha de los datos de cada módulo">${X.fechas || ''}</div>
    <div class="cx-tabs" role="tablist">
      <button type="button" role="tab" id="tab-impacto" aria-controls="p-impacto">Impacto de un cambio</button>
      <button type="button" role="tab" id="tab-sueltos" aria-controls="p-sueltos">Sin conectar</button>
    </div>
    <section id="p-impacto" role="tabpanel" aria-labelledby="tab-impacto" class="card"></section>
    <section id="p-sueltos" role="tabpanel" aria-labelledby="tab-sueltos" class="card"></section>`;
  $('#tab-impacto').onclick = () => { X.pestana = 'impacto'; pintar(); };
  $('#tab-sueltos').onclick = () => { X.pestana = 'sueltos'; pintar(); };
}

function pintar() {
  for (const p of ['impacto', 'sueltos']) { $('#tab-' + p).setAttribute('aria-selected', String(X.pestana === p)); $('#p-' + p).hidden = X.pestana !== p; }
  if (X.pestana === 'impacto') pintarImpacto(); else pintarSueltos();
}

// ---------------------------------------------------------------- impacto
function elegir() {
  abrirBuscador({ placeholder: 'Buscar un elemento de cualquier módulo…', vacio: 'Ningún elemento con esa búsqueda',
    buscar: q => { q = String(q || '').trim().toLowerCase();
      return [...X.G.nodos.values()].filter(o => !q || `${o.ref} ${o.etiqueta || ''} ${o.titulo || ''} ${o.sub || ''}`.toLowerCase().includes(q)).slice(0, 60)
        .map(o => ({ id: etiqueta(o.ref), titulo: o.titulo, sub: `${MOD.nombre(moduloDe(o.ref))}${o.sub ? ' · ' + o.sub : ''}`,
          abrir: () => irA(o.ref) })); } });
}

function pintarImpacto() {
  const el = $('#p-impacto');
  const barra = `<div class="cx-barra">
      ${history.state?.prev && X.origen ? `<button type="button" class="btn" id="atras" title="Vuelve al elemento anterior del recorrido">← Volver a ${esc(etiqueta(history.state.prev))}</button>` : ''}
      <button type="button" class="btn primary" id="elegir">${X.origen ? 'Cambiar de elemento…' : 'Elegir elemento…'}</button>
      <label class="f">Profundidad<select class="inp" id="prof">${[['1', '1 salto'], ['2', '2 saltos'], ['3', '3 saltos'], ['todo', 'Todo']].map(([v, t]) => `<option value="${v}" ${X.prof === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="f">Módulo<select class="inp" id="fmod-imp"></select></label></div>`;
  if (!X.origen) {
    el.innerHTML = barra + `<p class="muted">Elige un elemento (requisito, nodo de la PBS, actividad de V&amp;V…) para ver todo lo que quedaría afectado si cambia: por sus trazas y por lo que cuelga de él en su módulo.</p>`;
  } else {
    const todo = impacto(X.G, X.origen, { profundidad: X.prof === 'todo' ? Infinity : Number(X.prof) });
    const mods = [...new Set(todo.map(x => moduloDe(x.ref)))];
    if (X.fmodImp && !mods.includes(X.fmodImp)) X.fmodImp = '';
    const vis = todo.filter(x => !X.fmodImp || moduloDe(x.ref) === X.fmodImp), revisar = todo.filter(x => x.porRevisar).length;
    const grupos = new Map(); for (const x of vis) { if (!grupos.has(x.saltos)) grupos.set(x.saltos, []); grupos.get(x.saltos).push(x); }
    const fila = x => { const prev = x.camino[x.camino.length - 2]?.ref, cls = [x.porRevisar ? 'por-revisar' : '', x.existe ? '' : 'no-existe'].filter(Boolean).join(' ');
      return `<li data-ref="${esc(x.ref)}" class="${cls}"><span class="cx-mod">${esc(MOD.nombre(moduloDe(x.ref)))}</span>${enlace(x.ref)}
        <span>${esc(titulo(x.ref))}</span><span class="cx-via">← ${esc(etiqueta(prev))} ${x.camino[x.camino.length - 1].clase === 'traza' ? 'por traza' : 'cuelga de él'}</span>
        ${x.porRevisar ? `<span class="cx-marca" title="La traza se confirmó con otra versión: revísala">por revisar · cambió ${esc(x.cambio.map(etiqueta).join(' y '))}</span>` : ''}${x.existe ? '' : '<span class="cx-marca">no existe en su módulo</span>'}</li>`; };
    const existe = X.G.existe(X.origen);
    el.innerHTML = barra + `<p class="cx-origen" id="origen">${enlace(X.origen)} <span>${esc(titulo(X.origen))}</span> <span class="muted small">${esc(nombreTipo(X.origen))}</span>${existe ? '' : ' <span class="muted small">(no existe en su módulo o no tienes acceso)</span>'}</p>
      <p class="muted small">Afectados: <b>${todo.length}</b>${revisar ? ` · por revisar: <b>${revisar}</b>` : ''}. Las trazas cuentan en los dos sentidos; dentro de un módulo, solo lo que cuelga del elemento. Desde un elemento alcanzado por traza no se salta a otros del mismo tipo que el de partida (p. ej. de una actividad a los demás requisitos que verifica).</p>
      ${recorrido(todo)}
      <div class="cx-lista" id="impacto-lista">${vis.length ? [...grupos].map(([s, xs]) => `<section data-saltos="${s}"><h3>${s === 1 ? 'Directo' : s + ' saltos'} · ${xs.length}</h3><ul>${xs.map(fila).join('')}</ul></section>`).join('') : '<p class="muted">Nada afectado.</p>'}</div>`;
    $('#fmod-imp').innerHTML = `<option value="">Todos</option>` + mods.map(m => `<option value="${esc(m)}" ${X.fmodImp === m ? 'selected' : ''}>${esc(MOD.nombre(m))}</option>`).join('');
  }
  if (!X.origen) $('#fmod-imp').innerHTML = '<option value="">Todos</option>';
  $('#elegir').onclick = elegir;
  if ($('#atras')) $('#atras').onclick = () => history.back();
  const svgEl = $('#impacto-svg');
  if (svgEl) {
    const centrar = e => { const g = e.target.closest('g[data-clic]'); if (g) irA(g.dataset.ref); };
    svgEl.addEventListener('click', centrar);
    svgEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); centrar(e); } });
  }
  $('#prof').onchange = e => { X.prof = e.target.value; pintarImpacto(); };
  $('#fmod-imp').onchange = e => { X.fmodImp = e.target.value; pintarImpacto(); };
}

/* Recorrido del impacto por columnas de saltos, de izquierda a derecha: el elemento, lo directo, 2 saltos…
   Cada caja lleva el color de su módulo; lo que no cabe en una columna se agrupa por módulo. Pulsar una caja
   centra el recorrido en ella. Con un filtro de módulo, las cajas de los demás se atenúan (el camino no se corta). */
const CW = 204, BOX = 172, ROW = 34, TOP = 40;
function recorrido(todo) {
  const { cols, fuera } = columnas(todo);
  const filas = Math.max(1, ...cols.map(c => c.nodos.length + c.grupos.length));
  const W = (cols.length + 1) * CW + 12, H = TOP + filas * ROW + 8;
  const yDe = (i, n) => TOP + ((filas - n) * ROW) / 2 + i * ROW + ROW / 2;
  const pos = new Map([[X.origen, { x: 10, y: yDe(0, 1) }]]), gpos = new Map();
  let cab = '<text class="col" x="10" y="22">Elemento</text>';
  cols.forEach((c, j) => {
    const x = 10 + (j + 1) * CW, n = c.nodos.length + c.grupos.length;
    cab += `<text class="col" x="${x}" y="22">${c.saltos === 1 ? 'Directo' : c.saltos + ' saltos'} · ${c.total}</text>`;
    c.nodos.forEach((d, i) => pos.set(d.ref, { x, y: yDe(i, n), d }));
    c.grupos.forEach((g, i) => { const p = { x, y: yDe(c.nodos.length + i, n), g, s: c.saltos }; gpos.set(c.saltos + '|' + g.modulo, p); for (const it of g.items) pos.set(it.ref, { ...p, oculto: true }); });
  });
  const curva = (a, b, cls) => { const x1 = a.x + BOX, x2 = b.x, m = (x1 + x2) / 2;
    return `<path class="${cls}" d="M${x1},${a.y.toFixed(1)} C${m},${a.y.toFixed(1)} ${m},${b.y.toFixed(1)} ${x2},${b.y.toFixed(1)}"/>`; };
  const clase = d => [d.camino[d.camino.length - 1]?.clase === 'traza' ? '' : 'cuelga', d.porRevisar ? 'revisar' : ''].filter(Boolean).join(' ');
  let lineas = '';
  for (const c of cols) {
    for (const d of c.nodos) { const a = pos.get(d.camino[d.camino.length - 2]?.ref); if (a) lineas += curva(a, pos.get(d.ref), clase(d)); }
    for (const g of c.grupos) { const b = gpos.get(c.saltos + '|' + g.modulo), hechos = new Set();
      for (const it of g.items) { const a = pos.get(it.camino[it.camino.length - 2]?.ref); const k = a && a.x + ',' + a.y; if (!a || hechos.has(k)) continue; hechos.add(k); lineas += curva(a, b, 'grupo'); } }
  }
  const corta = t => (t = String(t)).length > 21 ? t.slice(0, 20) + '…' : t;
  const tenue = ref => X.fmodImp && moduloDe(ref) !== X.fmodImp;
  const caja = (ref, p, origen) => { const m = moduloDe(ref), d = p.d, noEx = origen ? !X.G.existe(ref) : d && !d.existe;
    const tip = `${etiqueta(ref)} · ${titulo(ref)} (${MOD.nombre(m)})`;
    return `<g data-ref="${esc(ref)}" data-modulo="${esc(m)}" class="cx-n${origen ? ' origen' : ''}${noEx ? ' no-existe' : ''}${d?.porRevisar ? ' revisar' : ''}${tenue(ref) && !origen ? ' tenue' : ''}" style="--mc:var(--m-${esc(m)},var(--accent))"
      ${origen ? '' : `data-clic tabindex="0" role="button" aria-label="${esc('Centrar en ' + etiqueta(ref))}"`}><title>${esc(tip)}</title>
      <rect x="${p.x}" y="${(p.y - 13).toFixed(1)}" width="${BOX}" height="26" rx="6"/><text x="${p.x + 10}" y="${(p.y + 4).toFixed(1)}">${esc(corta(etiqueta(ref)))}</text></g>`; };
  const nodos = [...pos].filter(([, p]) => p.d && !p.oculto).map(([r, p]) => caja(r, p, false)).join('');
  const grupos = [...gpos.values()].map(p => `<g class="cx-g${tenue(p.g.items[0].ref) ? ' tenue' : ''}" data-grupo="${esc(p.g.modulo)}" style="--mc:var(--m-${esc(p.g.modulo)},var(--accent))"><title>${p.g.n} más en ${esc(MOD.nombre(p.g.modulo))}: están en la lista</title>
      <rect x="${p.x}" y="${(p.y - 13).toFixed(1)}" width="${BOX}" height="26" rx="6"/><text x="${p.x + 10}" y="${(p.y + 4).toFixed(1)}">+${p.g.n} más en ${esc(corta(MOD.nombre(p.g.modulo)))}</text></g>`).join('');
  const mods = [...new Set([X.origen, ...todo.map(x => x.ref)].map(moduloDe))];
  return `<div class="cx-plano"><svg id="impacto-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Recorrido del impacto de ${esc(etiqueta(X.origen))} por saltos">
      ${cab}${lineas}${grupos}${nodos}${caja(X.origen, pos.get(X.origen), true)}</svg></div>
    <p class="cx-leyenda" id="leyenda">${mods.map(m => `<span><i style="background:var(--m-${esc(m)},var(--accent))"></i>${esc(MOD.nombre(m))}</span>`).join('')}<span>── traza</span><span>- - cuelga de él</span><span class="rev">── por revisar</span>
      <span>Pulsa un elemento para centrar el recorrido en él.${fuera ? ` ${fuera} más a más de ${cols.length} saltos: están en la lista.` : ''}</span></p>`;
}

// ---------------------------------------------------------------- sin conectar
const nombreRegla = id => REGLAS.find(r => r.id === id)?.nombre || id;
function filasSueltos() {
  const { sueltos } = X.sueltos;
  return sueltos.filter(s => (!X.fmodSuel || moduloDe(s.ref) === X.fmodSuel) && (!X.fregla || s.regla === X.fregla));
}
function pintarSueltos() {
  if (!X.sueltos) X.sueltos = sinConectar(X.G);
  const { sueltos, omitidas } = X.sueltos, el = $('#p-sueltos'), filas = filasSueltos();
  const cuenta = id => sueltos.filter(s => s.regla === id).length, mods = [...new Set(sueltos.map(s => moduloDe(s.ref)))];
  const faltan = r => [...new Set([r.de, ...r.con].map(c => c.split(':')[0]))].filter(m => !X.G.modulosConDatos.has(m)).map(MOD.nombre).join(' y ');
  el.innerHTML = `<p class="muted small">Elementos a los que les falta la conexión que deberían tener. La asignación a la PBS se hereda del padre; la verificación sube desde los hijos (un padre cuenta si lo están todos sus hijos).</p>
    <div class="cx-resumen" id="sueltos-resumen">${REGLAS.filter(r => !omitidas.includes(r.id)).map(r => `<span data-regla="${r.id}">${esc(r.nombre)}: <b>${cuenta(r.id)}</b></span>`).join('')}</div>
    ${omitidas.length ? `<p class="note" id="omitidas">No se comprueba ${omitidas.map(id => { const r = REGLAS.find(x => x.id === id); return `«${esc(r.nombre)}» (sin datos de ${esc(faltan(r) || 'algún módulo')})`; }).join(', ')}.</p>` : ''}
    <div class="cx-barra">
      <label class="f">Módulo<select class="inp" id="fmod-suel"><option value="">Todos</option>${mods.map(m => `<option value="${esc(m)}" ${X.fmodSuel === m ? 'selected' : ''}>${esc(MOD.nombre(m))}</option>`).join('')}</select></label>
      <label class="f">Regla<select class="inp" id="fregla"><option value="">Todas</option>${REGLAS.filter(r => !omitidas.includes(r.id)).map(r => `<option value="${r.id}" ${X.fregla === r.id ? 'selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select></label>
      <button type="button" class="btn" id="exportar-csv" ${filas.length ? '' : 'disabled'}>Exportar CSV</button></div>
    ${filas.length ? `<div class="cx-tabla"><table class="t" id="sueltos"><thead><tr><th>Módulo</th><th>Elemento</th><th>Título</th><th>Regla</th></tr></thead><tbody>
      ${filas.map(s => `<tr data-ref="${esc(s.ref)}" data-regla="${s.regla}"><td>${esc(MOD.nombre(moduloDe(s.ref)))}</td><td>${enlace(s.ref)}</td><td>${esc(titulo(s.ref))}</td><td>${esc(nombreRegla(s.regla))}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="muted">Nada sin conectar con estos filtros.</p>'}`;
  $('#fmod-suel').onchange = e => { X.fmodSuel = e.target.value; pintarSueltos(); };
  $('#fregla').onchange = e => { X.fregla = e.target.value; pintarSueltos(); };
  $('#exportar-csv').onclick = exportar;
}
const celda = v => celdaCsv(v);
function exportar() {
  const filas = filasSueltos().map(s => [MOD.nombre(moduloDe(s.ref)), s.ref, [etiqueta(s.ref), titulo(s.ref)].filter(Boolean).join(' · '), nombreRegla(s.regla)]);
  const txt = '﻿' + [['Módulo', 'Referencia', 'Elemento', 'Regla'], ...filas].map(f => f.map(celda).join(';')).join('\r\n');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.href = url; a.download = 'conexiones-sin-conectar.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const volver = new URLSearchParams(location.search).get('volver');
if (volverSeguro(volver)) $('#volver').href = volver;
cargar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudieron leer las conexiones: ${esc(e.message)}</div>`; });
