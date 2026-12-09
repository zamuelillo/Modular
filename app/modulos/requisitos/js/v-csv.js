/* Importar CSV: requisitos nuevos (entran como Propuesto) o de DOORS. */
import * as M from './modelo.js';
import * as D from './doors.js';
import * as N from './csv-nuevos.js';
import { esc, toast, confirmar, opciones, descargar } from './ui.js';
import { vistaDoors } from './v-doors.js';

const S = { modo: 'nuevos', fichero: '', csv: null, columnas: null };
const ACCION = { nuevo: ['Nuevo', 'var(--ok)'], error: ['Error', 'var(--fail)'] };

export function vistaImportar(main, C) {
  main.innerHTML = `<div class="view"><h2>Importar CSV</h2>
    <div class="seg" role="tablist" aria-label="Qué importar" style="margin-bottom:10px">
      <button role="tab" data-imp-modo="nuevos" aria-selected="${S.modo === 'nuevos'}" class="${S.modo === 'nuevos' ? 'on' : ''}">Requisitos nuevos</button>
      <button role="tab" data-imp-modo="doors" aria-selected="${S.modo === 'doors'}" class="${S.modo === 'doors' ? 'on' : ''}">De DOORS</button></div>
    <div id="imp-cuerpo"></div></div>`;
  main.querySelectorAll('[data-imp-modo]').forEach(b => b.onclick = () => { S.modo = b.dataset.impModo; C.render(); });
  const cuerpo = main.querySelector('#imp-cuerpo');
  if (S.modo === 'doors') vistaDoors(cuerpo, C); else vistaNuevos(cuerpo, C);
}

function vistaNuevos(main, C) {
  const d = C.d, puede = N.puedeImportar(C.roles());
  const a = S.csv ? N.analizar(d, S.csv.filas, S.columnas) : null, r = a?.resumen;
  main.innerHTML = `<p class="muted">Carga requisitos que no vienen de DOORS. Entran siempre como <b>Propuesto</b>, contigo como autor, para que pasen el flujo de revisión y aprobación; desde ese momento son requisitos como los creados aquí. Volver a cargar el mismo fichero crea requisitos nuevos.</p>
    ${puede ? '' : '<div class="note">Importan requisitos el Técnico, el Responsable y el Administrador de Requisitos.</div>'}
    <div class="card"><h3>1 · Fichero<span class="sp"></span><button class="btn sm" id="cn-plantilla">Descargar plantilla</button></h3>
      <div class="row"><input type="file" id="cn-fich" accept=".csv,.txt,text/csv" aria-label="Fichero CSV de requisitos nuevos">
      ${S.csv ? `<span class="muted small">${esc(S.fichero)} · ${S.csv.filas.length} filas · ${S.csv.cabeceras.length} columnas</span>` : ''}</div>
      <p class="muted small">Columnas: Texto, Sistema (código o nombre) y Nivel (L0, L1, L2) obligatorias; Título, Tipo, Padre (ID de Vértice), Métodos (T, A, I, D, S separados por comas), Justificación y Notas opcionales. Excel: guardar como «CSV UTF-8».</p></div>
    ${a ? `<div class="card"><h3>2 · Columnas</h3>
      <div class="grid3">${N.CAMPOS.map(c => `<label class="f"><span>${esc(N.NOMBRES_CAMPOS[c])}${N.OBLIGATORIOS.includes(c) ? ' *' : ''}</span><select class="inp" data-cn-campo="${c}">${opciones(S.csv.cabeceras, S.columnas[c] || '', '—')}</select></label>`).join('')}</div></div>
    <div class="card"><h3>3 · Vista previa<span class="sp"></span><button class="btn sm" id="cn-inf">Descargar informe (CSV)</button></h3>
      <p id="cn-resumen"><b>${r.nuevos} nuevos</b> · <span style="color:${r.errores ? 'var(--fail)' : 'inherit'}">${r.errores} con error</span> · ${r.avisos} con aviso · ${r.planes} planes de V&amp;V</p>
      <table class="t small"><tr><th>Línea</th><th>Acción</th><th>Título</th><th>Detalle</th></tr>
        ${a.filas.slice(0, 300).map(f => `<tr><td class="mono">${f.linea}</td><td style="color:${ACCION[f.accion][1]}">${ACCION[f.accion][0]}</td><td>${esc(f.datos.titulo)}</td>
          <td>${esc([f.errores.join(' · '), f.planes.length ? 'Planes: ' + f.planes.map(p => M.METODOS[p.metodo]).join(', ') : '', f.avisos.join(' · ')].filter(Boolean).join(' — '))}</td></tr>`).join('')}</table>
      ${a.filas.length > 300 ? `<p class="muted small">Se muestran 300 de ${a.filas.length} filas; el informe las tiene todas.</p>` : ''}</div>
    <div class="card"><h3>4 · Importar</h3><button class="btn primary" id="cn-imp" ${puede && !r.errores && r.nuevos ? '' : 'disabled'}>Importar como Propuesto</button>
      ${r.errores ? '<span class="muted small"> Corrige las filas con error: no se importa nada mientras haya errores.</span>' : ''}</div>` : ''}`;

  const $ = s => main.querySelector(s);
  $('#cn-plantilla').onclick = () => descargar(C.io, `plantilla-requisitos-${C.codigoProyecto()}.csv`, N.plantilla(d), 'text/csv;charset=utf-8');
  $('#cn-fich').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const csv = D.leerCsv(D.decodificar(await f.arrayBuffer()));
      if (!csv.cabeceras.length) toast('El fichero está vacío', 'err');
      else { S.csv = csv; S.fichero = f.name; S.columnas = N.proponerColumnas(csv.cabeceras); }
    } catch (err) { toast(err.message, 'err'); }
    C.render();
  };
  if (!a) return;
  main.querySelectorAll('[data-cn-campo]').forEach(s => s.onchange = () => { S.columnas[s.dataset.cnCampo] = s.value; C.render(); });
  $('#cn-inf').onclick = () => descargar(C.io, `informe-importacion-${new Date().toISOString().slice(0, 10)}.csv`, N.informe(a), 'text/csv;charset=utf-8');
  const im = $('#cn-imp'); if (im) im.onclick = async () => {
    if (C.sync.pendientes.length) return toast('Publica o resuelve antes tus cambios pendientes', 'err');
    const ok = await confirmar('Importar requisitos', `${r.nuevos} requisitos nuevos en estado <b>Propuesto</b>${r.planes ? ` y ${r.planes} planes de V&amp;V` : ''}${r.avisos ? `. ${r.avisos} filas tienen avisos (revisa los posibles duplicados)` : ''}. Se publica como revisión r${C.sync.oficial.revision + 1}.`, { boton: 'Importar' });
    if (!ok) return;
    try {
      const columnas = M.clone(S.columnas), fichero = S.fichero, filas = S.csv.filas, cuenta = C.ident.cuenta;
      await C.sync.publicarDocumento(async doc => N.aplicar(doc, N.analizar(doc, filas, columnas), { cuenta, fichero }),
        { tipo: 'importacion-csv', detalle: `CSV ${fichero}: ${r.nuevos} requisitos nuevos (Propuesto), ${r.planes} planes de V&V` });
      toast(`${r.nuevos} requisitos importados como Propuesto`); S.csv = null; S.fichero = ''; C.irA('requisitos');
    } catch (e) { toast(e.message, 'err'); }
  };
}
