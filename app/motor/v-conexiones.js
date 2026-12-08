/* =====================================================================
   Conexiones del proyecto (página del motor): impacto de un cambio en un elemento y elementos sin conectar,
   a través de las trazas y de lo que cuelga de cada elemento en su módulo. Solo lectura.
   Cálculo: motor/conexiones.js. Diseño: docs/superpowers/specs/2026-12-07-conexiones-proyecto-design.md
   ===================================================================== */
import * as PR from './proyecto.js';
import * as MOD from './modulos.js';
import { volverSeguro } from './util.js';
import { grafo, impacto, sinConectar, REGLAS, tieneFicha } from './conexiones.js';
import { datosTrazas } from './interfaz/trazas.js';
import { datosSinRecoger } from './pendientes.js';
import { abrirBuscador } from './interfaz/buscador.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = { io: null, P: '', G: null, origen: null, prof: 'todo', fmodImp: '', fmodSuel: '', fregla: '', pestana: 'impacto', sueltos: null };
const MAX_SVG = 40;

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
  X.sinRecoger = await datosSinRecoger(X.io, X.P, { ocultos }).catch(() => []);
  const q = new URLSearchParams(location.search), ref = q.get('ref');
  if (ref && MOD.leerRef(ref)) X.origen = ref;
  if (q.get('ver') === 'sueltos') X.pestana = 'sueltos';
  esqueleto(); pintar();
}

function esqueleto() {
  $('#main').innerHTML = `
    <div class="note warn" id="sin-recoger" role="status" ${X.sinRecoger?.length ? '' : 'hidden'}>${(X.sinRecoger || []).map(x => `<p style="margin:0">${esc(x.texto)}</p>`).join('')}</div>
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
          abrir: () => { X.origen = o.ref; history.replaceState(null, '', '?ref=' + encodeURIComponent(o.ref)); pintar(); } })); } });
}

function pintarImpacto() {
  const el = $('#p-impacto');
  const barra = `<div class="cx-barra">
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
      <div class="cx-imp"><div class="cx-lista" id="impacto-lista">${vis.length ? [...grupos].map(([s, xs]) => `<section data-saltos="${s}"><h3>${s === 1 ? 'Directo' : s + ' saltos'} · ${xs.length}</h3><ul>${xs.map(fila).join('')}</ul></section>`).join('') : '<p class="muted">Nada afectado.</p>'}</div>
      <div>${svg(todo)}<p class="cx-leyenda">Línea continua: traza · discontinua: cuelga · naranja: por revisar. Hasta 2 saltos y ${MAX_SVG} elementos; el resto se agrupa por módulo.</p></div></div>`;
    $('#fmod-imp').innerHTML = `<option value="">Todos</option>` + mods.map(m => `<option value="${esc(m)}" ${X.fmodImp === m ? 'selected' : ''}>${esc(MOD.nombre(m))}</option>`).join('');
  }
  if (!X.origen) $('#fmod-imp').innerHTML = '<option value="">Todos</option>';
  $('#elegir').onclick = elegir;
  $('#prof').onchange = e => { X.prof = e.target.value; pintarImpacto(); };
  $('#fmod-imp').onchange = e => { X.fmodImp = e.target.value; pintarImpacto(); };
}

/* Entorno del elemento: el origen en el centro y anillos para 1 y 2 saltos; lo que no cabe se agrupa por módulo. */
function svg(todo) {
  const W = 460, H = 420, cx = W / 2, cy = H / 2, RADIO = { 1: 105, 2: 185 }, cerca = todo.filter(x => x.saltos <= 2);
  const dibujados = [], grupos = [];
  for (const s of [1, 2]) {
    const xs = cerca.filter(x => x.saltos === s), hueco = Math.max(0, MAX_SVG - dibujados.length), cabe = xs.length <= hueco ? xs : xs.slice(0, Math.max(0, hueco - new Set(xs.map(x => moduloDe(x.ref))).size));
    const sobra = xs.filter(x => !cabe.includes(x)), porMod = new Map(); for (const x of sobra) porMod.set(moduloDe(x.ref), (porMod.get(moduloDe(x.ref)) || 0) + 1);
    const anillo = [...cabe.map(x => ({ x })), ...[...porMod].map(([m, n]) => ({ grupo: { m, n } }))];
    anillo.forEach((a, i) => { const ang = -Math.PI / 2 + (2 * Math.PI * i) / anillo.length + (s === 2 ? Math.PI / anillo.length : 0), px = cx + RADIO[s] * Math.cos(ang), py = cy + RADIO[s] * Math.sin(ang);
      if (a.x) dibujados.push({ ...a.x, px, py }); else grupos.push({ ...a.grupo, s, px, py }); });
  }
  const pos = new Map([[X.origen, { px: cx, py: cy }], ...dibujados.map(d => [d.ref, d])]);
  const corta = t => (t = String(t)).length > 14 ? t.slice(0, 13) + '…' : t;
  const lineas = dibujados.map(d => { const prev = d.camino[d.camino.length - 2]?.ref, p = pos.get(prev); if (!p) return '';
    const cls = [d.camino[d.camino.length - 1].clase === 'traza' ? '' : 'cuelga', d.porRevisar ? 'revisar' : ''].filter(Boolean).join(' ');
    return `<line class="${cls}" x1="${p.px.toFixed(1)}" y1="${p.py.toFixed(1)}" x2="${d.px.toFixed(1)}" y2="${d.py.toFixed(1)}"/>`; }).join('');
  const nodo = (ref, p, cls) => `${tieneFicha(X.G, ref) ? `<a href="${esc(MOD.urlRef(ref, ''))}">` : ''}<g data-ref="${esc(ref)}" class="${cls}"><title>${esc(`${etiqueta(ref)} · ${titulo(ref)} (${MOD.nombre(moduloDe(ref))})`)}</title><circle cx="${p.px.toFixed(1)}" cy="${p.py.toFixed(1)}" r="${cls.includes('origen') ? 9 : 6}"/><text x="${p.px.toFixed(1)}" y="${(p.py + 18).toFixed(1)}">${esc(corta(etiqueta(ref)))}</text></g>${tieneFicha(X.G, ref) ? '</a>' : ''}`;
  return `<svg id="impacto-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Entorno de ${esc(etiqueta(X.origen))}">
    <circle class="anillo" cx="${cx}" cy="${cy}" r="${RADIO[1]}"/><circle class="anillo" cx="${cx}" cy="${cy}" r="${RADIO[2]}"/>${lineas}
    ${dibujados.map(d => nodo(d.ref, d, d.existe ? '' : 'no-existe')).join('')}
    ${grupos.map(g => `<g class="grupo" data-grupo="${esc(g.m)}"><title>${g.n} más en ${esc(MOD.nombre(g.m))}</title><circle cx="${g.px.toFixed(1)}" cy="${g.py.toFixed(1)}" r="7"/><text x="${g.px.toFixed(1)}" y="${(g.py + 18).toFixed(1)}">+${g.n} ${esc(corta(MOD.nombre(g.m)))}</text></g>`).join('')}
    ${nodo(X.origen, { px: cx, py: cy }, 'origen')}</svg>`;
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
const celda = v => { const s = String(v ?? ''); return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function exportar() {
  const filas = filasSueltos().map(s => [MOD.nombre(moduloDe(s.ref)), s.ref, [etiqueta(s.ref), titulo(s.ref)].filter(Boolean).join(' · '), nombreRegla(s.regla)]);
  const txt = '﻿' + [['Módulo', 'Referencia', 'Elemento', 'Regla'], ...filas].map(f => f.map(celda).join(';')).join('\r\n');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.href = url; a.download = 'conexiones-sin-conectar.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const volver = new URLSearchParams(location.search).get('volver');
if (volverSeguro(volver)) $('#volver').href = volver;
cargar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudieron leer las conexiones: ${esc(e.message)}</div>`; });
