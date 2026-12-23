/* =====================================================================
   Vértice · Arquitectura — salidas: matriz de trazabilidad (en pantalla y a Excel) y exportación de vistas y proyecto.
   descargar(): en el navegador, <a download>; en la app de escritorio, diálogo nativo de guardar.
   ===================================================================== */
import * as PR from '../../../motor/proyecto.js';
import { esc } from './formularios.js';
import { dibujarVista } from './dibujo.js';
import { filasMatriz, celdasDeFila, COLUMNAS } from './matriz.js';
import { fotoPresupuestos } from './presupuestos.js';
import { vistaMarkdown, proyectoMarkdown, acuerdoMarkdown, adrMarkdown, presupuestoMarkdown, svgABlob, svgAPng, nombreFichero } from './exportar.js';
import { exportarArchimate as xmlArchimate } from './archimate.js';
import { exportarPlantuml as textoPlantuml } from './plantuml.js';

/* crearSalidas({ $, modelo(), vistaActual(), reqs() → Map, requisitosDe() → función(id) que da [null] si no se han leído, colorPor() → string, notacion() → string, io(), P(), falla(e) }) */
export function crearSalidas({ $, modelo, vistaActual, reqs, requisitosDe, colorPor, notacion = () => 'naf', io, P, falla }) {
  /* Matriz de trazabilidad: sustituye al lienzo; las celdas vacías van en ámbar y con «—». */
  function pintarMatriz() {
    const cont = $('#lienzo'), filas = filasMatriz(modelo(), reqs());
    $('#cab-vista').innerHTML = '<strong>Matriz de trazabilidad</strong>'; $('#acc-vista').innerHTML = '';
    cont.innerHTML = `<div class="matriz"><div class="row"><button type="button" class="btn sm" id="btn-excel">Exportar a Excel</button><span class="muted small">${filas.length} filas · servicios y recursos con su actividad, capacidad y requisitos.</span></div>
      <div class="matriz-tabla"><table id="tabla-matriz"><thead><tr>${COLUMNAS.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr data-id="${esc(f.elemento.id)}">${celdasDeFila(f).map(c => c ? `<td>${esc(c)}</td>` : '<td class="vacia" title="Sin dato">—</td>').join('')}</tr>`).join('') || `<tr><td colspan="${COLUMNAS.length}" class="muted">No hay servicios ni recursos.</td></tr>`}</tbody></table></div></div>`;
    $('#btn-excel').onclick = exportarExcel;
  }
  /* Carga bajo demanda una biblioteca de app/vendor/; listo() da lo que deja en window (o nada si no cargó). */
  function cargarScript(fichero, listo, error) {
    if (listo()) return Promise.resolve(listo());
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = '../../vendor/' + fichero;
      s.onload = () => listo() ? ok(listo()) : no(new Error(error)); s.onerror = () => { s.remove(); no(new Error(error)); }; document.head.appendChild(s); });
  }
  const cargarXlsx = () => cargarScript('xlsx.full.min.js', () => window.XLSX, 'No se pudo cargar el generador de Excel.');
  /* El plugin de tablas se engancha solo al generador si este ya está cargado. */
  const cargarPdf = async () => {
    const jsPDF = await cargarScript('jspdf.umd.min.js', () => window.jspdf?.jsPDF, 'No se pudo cargar el generador de PDF.');
    await cargarScript('jspdf.plugin.autotable.min.js', () => jsPDF.API.autoTable && jsPDF, 'No se pudo cargar el generador de PDF.');
    return jsPDF;
  };
  const cargarZip = () => cargarScript('jszip.min.js', () => window.JSZip, 'No se pudo cargar el generador de ZIP.');
  /* Descarga un Blob con un <a download>; lo comparten Excel y las exportaciones de vistas. */
  function descargar(blob, nombre) {
    /* En la app de escritorio la vista web no guarda los <a download>: diálogo nativo y escritura en base64. */
    if (io()?.tipo === 'escritorio') return guardarEscritorio(blob, nombre).catch(falla);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function guardarEscritorio(blob, nombre) {
    const ruta = await (await import('../../../motor/escritorio.js')).elegirGuardar(nombre); if (!ruta) return;
    const b = new Uint8Array(await blob.arrayBuffer()); let bin = '';
    for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    await window.__TAURI__.core.invoke('write_b64', { path: ruta, data: btoa(bin) });
  }
  const codigoProyecto = async () => { const ficha = await PR.leerFicha(io(), P()).catch(() => null); return nombreFichero(ficha?.codigo || P().split(/[\\/]/).filter(Boolean).pop()); };
  const opcionesMd = () => ({ requisitosDe: requisitosDe() });
  async function exportarExcel() {
    try {
      const XL = await cargarXlsx(), filas = filasMatriz(modelo(), reqs()), wb = XL.utils.book_new();
      XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([COLUMNAS, ...filas.map(celdasDeFila)]), 'Matriz');
      descargar(new Blob([XL.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `matriz-trazabilidad-${await codigoProyecto()}.xlsx`);
    } catch (e) { falla(e); }
  }
  /* Exporta la vista actual: SVG autónomo, PNG a 2× o Markdown. */
  async function exportarVista(formato) {
    const v = vistaActual(); if (!v) return;
    const nombre = `vista-${nombreFichero(v.codigoNaf, 'X')}-${nombreFichero(v.id, 'vista')}.${formato}`;
    try {
      if (formato === 'md') return descargar(new Blob([vistaMarkdown(modelo(), v.id, opcionesMd())], { type: 'text/markdown;charset=utf-8' }), nombre);
      const svg = dibujarVista(modelo(), v.id, { colorPor: colorPor(), notacion: notacion() });
      descargar(formato === 'svg' ? svgABlob(svg) : await svgAPng(svg, 2), nombre);
    } catch (e) { falla(e); }
  }
  /* Ficha .md de un ICD o de un contrato. */
  function exportarAcuerdo(id) {
    try { descargar(new Blob([acuerdoMarkdown(modelo(), id, opcionesMd())], { type: 'text/markdown;charset=utf-8' }), nombreFichero(modelo().acuerdos.get(id).referencia, 'icd') + '.md'); }
    catch (e) { falla(e); }
  }
  /* Ficha .md de un ADR. */
  function exportarAdr(id, requisitos) {
    try { descargar(new Blob([adrMarkdown(modelo(), id, { requisitos })], { type: 'text/markdown;charset=utf-8' }), id + '.md'); }
    catch (e) { falla(e); }
  }
  /* Ficha .md de un presupuesto. */
  function exportarPresupuesto(id, requisitos) {
    try { descargar(new Blob([presupuestoMarkdown(fotoPresupuestos(modelo(), null, requisitos).find(f => f.id === id))], { type: 'text/markdown;charset=utf-8' }), id + '.md'); }
    catch (e) { falla(e); }
  }
  async function exportarProyecto() {
    try {
      const ficha = await PR.leerFicha(io(), P()).catch(() => null), codigo = await codigoProyecto();
      const titulo = [ficha?.codigo, ficha?.nombre].filter(Boolean).join(' · ') || codigo;
      descargar(new Blob([proyectoMarkdown(modelo(), { ...opcionesMd(), proyecto: titulo })], { type: 'text/markdown;charset=utf-8' }), `arquitectura-${codigo}.md`);
    } catch (e) { falla(e); }
  }

  /* El proyecto en ArchiMate Open Exchange; devuelve los avisos (flujos que no se pueden expresar como Flow). */
  async function exportarArchimate() {
    try {
      const ficha = await PR.leerFicha(io(), P()).catch(() => null), codigo = await codigoProyecto();
      const titulo = [ficha?.codigo, ficha?.nombre].filter(Boolean).join(' · ') || codigo;
      const { xml, avisos } = xmlArchimate(modelo(), { proyecto: titulo, requisitosDe: id => (reqs().get(id)?.refs || []).map(r => String(r).replace(/^req:/, '')) });
      descargar(new Blob([xml], { type: 'application/xml;charset=utf-8' }), `arquitectura-${codigo}-archimate.xml`);
      return avisos;
    } catch (e) { falla(e); return []; }
  }

  /* PlantUML (.puml) de la vista actual, en la notación del selector; devuelve los avisos (flujos sin extremos). */
  async function exportarPlantuml() {
    try {
      const v = vistaActual(); if (!v) return [];
      const ficha = await PR.leerFicha(io(), P()).catch(() => null), codigo = await codigoProyecto();
      const titulo = [ficha?.codigo, ficha?.nombre].filter(Boolean).join(' · ') || codigo;
      const { texto, avisos } = textoPlantuml(modelo(), { vistas: [v.id], notacion: notacion(), proyecto: titulo, fecha: new Date().toISOString().slice(0, 10),
        requisitosDe: id => (reqs().get(id)?.refs || []).map(r => String(r).replace(/^req:/, '')) });
      descargar(new Blob([texto], { type: 'text/plain;charset=utf-8' }), `vista-${nombreFichero(v.codigoNaf, 'X')}-${nombreFichero(v.id, 'vista')}.puml`);
      return avisos;
    } catch (e) { falla(e); return []; }
  }

  return { pintarMatriz, exportarExcel, exportarVista, exportarAcuerdo, exportarAdr, exportarPresupuesto, exportarProyecto, exportarArchimate, exportarPlantuml, cargarXlsx, cargarPdf, cargarZip, descargar, codigoProyecto };
}
