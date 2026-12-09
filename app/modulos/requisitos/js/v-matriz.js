/* Pestaña Matriz: trazabilidad directa (requisito → planes, actividades de V&V y trazas) e inversa (objeto de otro
   módulo → requisitos que cubre), con sus huecos. Se exporta a CSV o se imprime (PDF). */
import * as MZ from './matriz.js';
import * as B from './baselines.js';
import * as M from './modelo.js';
import { VV } from './v-verificacion.js';
import { imprimir } from '../../../motor/escritorio.js';
import { esc, toast, chipEstado, chipVV, fecha, descargar } from './ui.js';

const F = { vista: 'directa', huecos: false, q: '', base: 'actual' };
let baselines = { k: '', lista: [] };
const ETQ_MET = M.METODOS;

async function cargarBaselines(C) {
  const k = C.sync.carpeta + '|' + (C.d?.revision || 0);
  if (baselines.k !== k) { try { baselines = { k, lista: (await B.listar(C.io, C.sync.carpeta)).filter(b => b.estado === 'cerrada') }; } catch { baselines = { k, lista: [] }; } }
  return baselines.lista;
}
export function matrizActual(C) {
  const bl = F.base === 'actual' ? null : baselines.lista.find(b => b.id === F.base) || null;
  return MZ.matrizTrazabilidad(C.d, { enlaces: VV.enlaces, resumenVV: VV.resumen, baseline: bl });
}
const coincide = (t, q) => !q || t.toLowerCase().includes(q.toLowerCase());
const huecos = hs => hs.length ? hs.map(h => `<span class="est hueco" style="--c:var(--fail)">${esc(MZ.HUECOS[h])}</span>`).join(' ') : '<span class="muted small">—</span>';

function tablaDirecta(m) {
  const filas = m.directa.filter(f => (!F.huecos || f.huecos.length) && coincide([f.id, f.titulo, f.sistema, ...f.trazas.map(t => t.ref), ...f.planes.flatMap(p => p.actividades.map(a => a.id))].join(' '), F.q));
  if (!filas.length) return '<p class="muted">Ningún requisito con ese filtro.</p>';
  return `<table class="t matriz"><thead><tr><th>Requisito</th><th>Estado</th><th>Padre / hijos</th><th>Relaciones</th><th>Planes VV y actividades de V&amp;V</th><th>Trazas</th><th>Huecos</th></tr></thead><tbody>
    ${filas.map(f => `<tr data-req="${esc(f.id)}"><td><b class="mono">${esc(f.id)}</b> <span class="muted small">r${f.rev}${f.cambiado ? ` · <span class="err">actual r${f.revActual ?? '—'}</span>` : ''}</span><br>${esc(f.titulo)}<br><span class="muted small">${esc(f.sistema)} · ${esc(f.nivel)}</span></td>
      <td>${chipEstado(f.estado)}<br>${f.verificado ? chipVV('Aprobado') : f.fallido ? chipVV('Fallido') : '<span class="muted small">Sin verificar</span>'}</td>
      <td class="small">${f.padre ? `↑ <span class="mono">${esc(f.padre)}</span>` : '<span class="muted">—</span>'}${f.hijos.length ? `<br>↓ <span class="mono">${f.hijos.map(esc).join(', ')}</span>` : ''}</td>
      <td class="small">${f.relaciones.map(l => `${esc(l.sentido === 'sale' ? M.TIPOS_RELACION[l.tipo] || l.tipo : '← ' + (M.TIPOS_RELACION[l.tipo] || l.tipo))} <span class="mono">${esc(l.id)}</span>`).join('<br>') || '<span class="muted">—</span>'}</td>
      <td class="small">${f.planes.map(p => `<div>${esc(ETQ_MET[p.metodo] || p.metodo)} · ${esc(p.fase)} · MOC ${esc(p.moc)} ${chipVV(p.estado)} <span class="muted">${p.origen === 'vv' ? 'según V&amp;V' : 'declarado'}</span>${p.actividades.length ? `<br><span class="mono">${p.actividades.map(a => `${esc(a.id)} (${esc(a.st)})`).join(', ')}</span>` : ''}</div>`).join('') || '<span class="muted">—</span>'}</td>
      <td class="small mono">${f.trazas.map(t => esc(t.ref)).join('<br>') || '<span class="muted">—</span>'}</td>
      <td>${huecos(f.huecos)}</td></tr>`).join('')}</tbody></table>`;
}
function tablaInversa(m) {
  const filas = m.inversa.filter(o => (!F.huecos || o.huecos.length) && coincide([o.ref, o.nombre, ...o.requisitos].join(' '), F.q));
  if (!filas.length) return '<p class="muted">Ningún objeto enlazado con ese filtro.</p>';
  return `<table class="t matriz"><thead><tr><th>Objeto</th><th>Módulo</th><th>Estado</th><th>Requisitos que cubre</th><th>Huecos</th></tr></thead><tbody>
    ${filas.map(o => `<tr data-obj="${esc(o.ref)}"><td><b class="mono">${esc(o.ref)}</b>${o.nombre ? `<br>${esc(o.nombre)}` : ''}</td><td>${esc(o.modulo)}</td><td class="small">${esc(o.estado) || '<span class="muted">—</span>'}</td>
      <td class="mono small">${o.requisitos.map(esc).join(', ') || '<span class="muted">—</span>'}</td><td>${huecos(o.huecos)}</td></tr>`).join('')}</tbody></table>`;
}

export async function vistaMatriz(main, C) {
  const lista = await cargarBaselines(C);
  if (F.base !== 'actual' && !lista.some(b => b.id === F.base)) F.base = 'actual';
  const m = matrizActual(C), bl = m.baseline;
  main.innerHTML = `<div class="view" id="matriz"><div class="row"><h2 style="flex:1">Matriz de trazabilidad</h2>
      <span class="noimp"><button class="btn sm" id="mz-csv">Exportar CSV</button> <button class="btn sm" id="mz-imp">Imprimir / PDF</button></span></div>
    <p class="cab-matriz small"><b>${esc(C.codigoProyecto())} · ${esc(C.nombreProyecto())}</b> · Base: ${bl ? `baseline «${esc(bl.nombre)}»` : `versión actual (r${m.revision})`} · ${fecha(new Date().toISOString())} · ${esc(C.nombre())}
      · ${m.resumen.requisitos} requisitos, ${m.resumen.verificados} verificados, ${m.resumen.fallidos} fallidos, <b id="mz-nh">${m.resumen.huecos}</b> huecos${VV.resumen ? '' : ' · <span class="muted">V&amp;V todavía no ha publicado resultados</span>'}</p>
    <div class="row noimp" style="gap:12px;flex-wrap:wrap;margin:8px 0">
      <div class="seg" role="tablist"><button class="btn sm${F.vista === 'directa' ? ' primary' : ''}" data-mz-vista="directa">Directa (requisito → verificación)</button><button class="btn sm${F.vista === 'inversa' ? ' primary' : ''}" data-mz-vista="inversa">Inversa (objeto → requisitos)</button></div>
      <label class="small"><input type="checkbox" id="mz-huecos" ${F.huecos ? 'checked' : ''}> Solo huecos</label>
      <label class="small">Base <select class="inp" id="mz-base" style="width:auto"><option value="actual">Versión actual</option>${lista.map(b => `<option value="${esc(b.id)}" ${F.base === b.id ? 'selected' : ''}>Baseline ${esc(b.nombre)}</option>`).join('')}</select></label>
      <input class="inp" id="mz-q" placeholder="Filtrar por ID, título, actividad o traza" value="${esc(F.q)}" style="flex:1;min-width:200px"></div>
    <div id="mz-tabla">${F.vista === 'inversa' ? tablaInversa(m) : tablaDirecta(m)}</div></div>`;
  const re = () => vistaMatriz(main, C);
  main.querySelectorAll('[data-mz-vista]').forEach(b => b.onclick = () => { F.vista = b.dataset.mzVista; re(); });
  main.querySelector('#mz-huecos').onchange = e => { F.huecos = e.target.checked; re(); };
  main.querySelector('#mz-base').onchange = e => { F.base = e.target.value; re(); };
  main.querySelector('#mz-q').oninput = e => { F.q = e.target.value; const t = main.querySelector('#mz-tabla'); t.innerHTML = F.vista === 'inversa' ? tablaInversa(m) : tablaDirecta(m); };
  main.querySelector('#mz-csv').onclick = async () => {
    try { await descargar(C.io, `matriz-${F.vista}-${C.codigoProyecto()}-${new Date().toISOString().slice(0, 10)}.csv`, MZ.csvMatriz(m, F.vista), 'text/csv;charset=utf-8'); }
    catch (e) { toast(e.message, 'err'); }
  };
  main.querySelector('#mz-imp').onclick = () => imprimir().catch(e => toast(e.message || String(e)));
}
