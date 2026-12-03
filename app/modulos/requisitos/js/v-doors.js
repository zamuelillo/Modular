/* Importar de DOORS: fichero, módulo, correspondencia de columnas y métodos, vista previa e importación. */
import * as M from './modelo.js';
import * as D from './doors.js';
import { esc, toast, confirmar, opciones, descargar } from './ui.js';

const S = { fichero: '', csv: null, modulo: '', conf: null };
const ACCION = { nuevo: ['Nuevo', 'var(--ok)'], cambia: ['Cambia', 'var(--pend)'], igual: ['Sin cambios', 'var(--muted)'], error: ['Error', 'var(--fail)'] };

function cargarConf(d) {
  const g = d.config?.doors?.modulos?.[S.modulo];
  S.conf = g ? { modulo: S.modulo, ...M.clone(g) } : { modulo: S.modulo, columnas: D.proponerColumnas(S.csv.cabeceras), fijos: {}, metodos: {} };
  for (const c of D.CAMPOS) if (S.conf.columnas[c] && !S.csv.cabeceras.includes(S.conf.columnas[c])) S.conf.columnas[c] = '';
}
function valoresMetodo() {
  const col = S.conf.columnas.metodo; if (!col) return [];
  return [...new Set(S.csv.filas.flatMap(f => D.partirMetodos(f.celdas[col])))].sort();
}

export function vistaDoors(main, C) {
  const d = C.d, admin = C.puede('admin'), guardados = Object.keys(d.config?.doors?.modulos || {}).sort();
  const sis = M.arbolSistemas(d).map(({ s, nivel }) => [s.uid, '  '.repeat(nivel) + s.codigo + ' · ' + s.nombre]);
  let a = null;
  if (S.csv && S.modulo) {
    for (const v of valoresMetodo()) if (!S.conf.metodos[v]) { const m = D.proponerMetodo(v); S.conf.metodos[v] = { metodo: m, fase: d.config.fases[0], moc: 4 }; }
    a = D.analizar(d, S.csv.filas, S.conf, { cuenta: C.ident.cuenta });
  }
  const r = a?.resumen;
  main.innerHTML = `<div class="view"><h2>Importar de DOORS</h2>
    <p class="muted">Carga un CSV exportado de DOORS. Los requisitos se reconocen por <b>módulo + ID de DOORS</b>: al volver a importar se actualizan (revisión nueva si cambia su contenido). En Vértice no se edita su contenido; se trabaja su validación, sus relaciones y sus notas.</p>
    ${admin ? '' : '<div class="note">Solo el Administrador de Requisitos importa de DOORS.</div>'}
    <div class="card"><h3>1 · Fichero</h3><div class="row"><input type="file" id="dr-fich" accept=".csv,.txt,text/csv" aria-label="Fichero CSV de DOORS">
      ${S.csv ? `<span class="muted small">${esc(S.fichero)} · ${S.csv.filas.length} filas · ${S.csv.cabeceras.length} columnas</span>` : ''}</div></div>
    ${S.csv ? `<div class="card"><h3>2 · Módulo de DOORS</h3><div class="row">
      <select class="inp" id="dr-mod" aria-label="Módulo de DOORS">${opciones(guardados, guardados.includes(S.modulo) ? S.modulo : '', '— módulo nuevo —')}</select>
      <input class="inp" id="dr-modnuevo" aria-label="Nombre del módulo nuevo" placeholder="Nombre del módulo (p. ej. SRS) e Intro" value="${guardados.includes(S.modulo) ? '' : esc(S.modulo)}"></div>
      <p class="muted small">Cada módulo recuerda su correspondencia de columnas y métodos. Si el CSV mezcla módulos, asigna abajo la columna «Módulo de DOORS».</p></div>` : ''}
    ${S.csv && S.modulo ? `<div class="card"><h3>3 · Correspondencia de columnas</h3>
      <div class="grid3">${D.CAMPOS.map(c => `<label class="f"><span>${esc(D.NOMBRES_CAMPOS[c])}${['id', 'texto'].includes(c) ? ' *' : ''}</span><select class="inp" data-campo="${c}">${opciones(S.csv.cabeceras, S.conf.columnas[c] || '', '—')}</select></label>`).join('')}</div>
      <div class="grid3" style="margin-top:8px">
        ${S.conf.columnas.sistema ? '' : `<label class="f"><span>Sistema para todo el fichero *</span><select class="inp" id="dr-sis">${opciones(sis, S.conf.fijos.sistema || '', '— elegir —')}</select></label>`}
        ${S.conf.columnas.nivel ? '' : `<label class="f"><span>Nivel para todo el fichero *</span><select class="inp" id="dr-niv">${opciones(M.NIVELES, S.conf.fijos.nivel || '', '— elegir —')}</select></label>`}</div>
      ${valoresMetodo().length ? `<h3 style="margin-top:12px">Métodos de verificación</h3><table class="t small"><tr><th>Valor en DOORS</th><th>Método</th><th>Fase</th><th>MOC</th></tr>
        ${valoresMetodo().map(v => { const m = S.conf.metodos[v]; return `<tr><td class="mono">${esc(v)}</td>
          <td><select class="inp" data-met="${esc(v)}" aria-label="Método para ${esc(v)}">${opciones(Object.entries(M.METODOS), m.metodo, 'ignorar')}</select></td>
          <td><select class="inp" data-fase="${esc(v)}" aria-label="Fase para ${esc(v)}">${opciones(d.config.fases, m.fase)}</select></td>
          <td><select class="inp" data-moc="${esc(v)}" aria-label="MOC para ${esc(v)}">${opciones(M.MOC.map(x => [String(x.n), x.codigo + ' · ' + x.nombre]), String(m.moc))}</select></td></tr>`; }).join('')}</table>` : ''}</div>
    <div class="card"><h3>4 · Vista previa<span class="sp"></span><button class="btn sm" id="dr-inf">Descargar informe (CSV)</button></h3>
      <p id="dr-resumen"><b>${r.nuevos} nuevos</b> · ${r.cambian} cambian · ${r.iguales} sin cambios · <span style="color:${r.errores ? 'var(--fail)' : 'inherit'}">${r.errores} con error</span> · ${r.planes} planes de V&amp;V nuevos</p>
      <table class="t small"><tr><th>Línea</th><th>Acción</th><th>ID de DOORS</th><th>Detalle</th></tr>
        ${a.filas.slice(0, 300).map(f => `<tr><td class="mono">${f.linea}</td><td style="color:${ACCION[f.accion][1]}">${ACCION[f.accion][0]}</td><td class="mono">${esc(f.modulo)}:${esc(f.doorsId)}</td>
          <td>${esc([f.errores.join(' · '), f.campos.length ? 'Campos: ' + f.campos.join(', ') : '', f.planes.length ? 'Planes: ' + f.planes.map(p => M.METODOS[p.metodo]).join(', ') : '', f.avisos.join(' · ')].filter(Boolean).join(' — '))}</td></tr>`).join('')}</table>
      ${a.filas.length > 300 ? `<p class="muted small">Se muestran 300 de ${a.filas.length} filas; el informe las tiene todas.</p>` : ''}
      ${a.desaparecidos.length ? `<p style="margin-top:10px"><b>${a.desaparecidos.length} requisitos de DOORS del módulo no vienen en el fichero</b>: ${esc(a.desaparecidos.slice(0, 20).map(x => x.modulo + ':' + x.doorsId).join(', '))}${a.desaparecidos.length > 20 ? '…' : ''}</p>
        <label class="tog"><input type="checkbox" id="dr-elim" ${S.eliminar ? 'checked' : ''}> Marcarlos como Eliminado (déjalo sin marcar si el CSV es una vista parcial)</label>` : ''}</div>
    <div class="card"><h3>5 · Importar</h3><button class="btn primary" id="dr-imp" ${admin && !r.errores && (r.nuevos + r.cambian + r.planes || (S.eliminar && a.desaparecidos.length)) ? '' : 'disabled'}>Importar</button>
      ${r.errores ? '<span class="muted small"> Corrige las filas con error en DOORS o en la correspondencia: no se importa nada mientras haya errores.</span>' : ''}</div>` : ''}</div>`;

  const $ = s => main.querySelector(s);
  $('#dr-fich').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { S.csv = D.leerCsv(D.decodificar(await f.arrayBuffer())); S.fichero = f.name; S.eliminar = false; if (!S.csv.cabeceras.length) { S.csv = null; toast('El fichero está vacío', 'err'); } else if (S.modulo) cargarConf(d); }
    catch (err) { toast(err.message, 'err'); }
    C.render();
  };
  if (!S.csv) return;
  $('#dr-mod').onchange = e => { S.modulo = e.target.value; if (S.modulo) cargarConf(d); C.render(); };
  $('#dr-modnuevo').onkeydown = e => { if (e.key !== 'Enter') return; const v = e.target.value.trim(); if (!v) return; S.modulo = v; cargarConf(d); C.render(); };
  $('#dr-modnuevo').onchange = e => { const v = e.target.value.trim(); if (v && v !== S.modulo) { S.modulo = v; cargarConf(d); C.render(); } };
  if (!a) return;
  main.querySelectorAll('[data-campo]').forEach(s => s.onchange = () => { S.conf.columnas[s.dataset.campo] = s.value; C.render(); });
  const fs = $('#dr-sis'); if (fs) fs.onchange = () => { S.conf.fijos.sistema = fs.value; C.render(); };
  const fn = $('#dr-niv'); if (fn) fn.onchange = () => { S.conf.fijos.nivel = fn.value; C.render(); };
  main.querySelectorAll('[data-met]').forEach(s => s.onchange = () => { S.conf.metodos[s.dataset.met].metodo = s.value; C.render(); });
  main.querySelectorAll('[data-fase]').forEach(s => s.onchange = () => { S.conf.metodos[s.dataset.fase].fase = s.value; C.render(); });
  main.querySelectorAll('[data-moc]').forEach(s => s.onchange = () => { S.conf.metodos[s.dataset.moc].moc = +s.value; C.render(); });
  const el = $('#dr-elim'); if (el) el.onchange = () => { S.eliminar = el.checked; C.render(); };
  $('#dr-inf').onclick = () => descargar(C.io, `informe-doors-${S.modulo}-${new Date().toISOString().slice(0, 10)}.csv`, D.informeCSV(a), 'text/csv');
  const im = $('#dr-imp'); if (im) im.onclick = async () => {
    if (C.sync.pendientes.length) return toast('Publica o resuelve antes tus cambios pendientes', 'err');
    const elim = S.eliminar ? a.desaparecidos.length : 0;
    const ok = await confirmar('Importar de DOORS', `Módulo <b>${esc(S.modulo)}</b>: ${r.nuevos} nuevos, ${r.cambian} cambian, ${r.planes} planes de V&amp;V nuevos${elim ? `, ${elim} pasan a Eliminado` : ''}. Se publica como revisión r${C.sync.oficial.revision + 1}.`, { boton: 'Importar' });
    if (!ok) return;
    try {
      const conf = M.clone(S.conf), fichero = S.fichero, eliminar = S.eliminar, filas = S.csv.filas;
      await C.sync.publicarDocumento(async doc => D.aplicarDoors(doc, D.analizar(doc, filas, conf, { cuenta: C.ident.cuenta }), conf, { cuenta: C.ident.cuenta, fichero, eliminarDesaparecidos: eliminar }),
        { tipo: 'importacion-doors', detalle: `DOORS ${conf.modulo} (${fichero}): ${r.nuevos} nuevos, ${r.cambian} cambian, ${r.planes} planes de V&V${elim ? `, ${elim} eliminados` : ''}` });
      toast('Importación de DOORS publicada'); S.csv = null; S.fichero = ''; C.irA('requisitos');
    } catch (e) { toast(e.message, 'err'); }
  };
}
