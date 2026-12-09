/* Generador del documento de base de calificación (imprimible a PDF, HTML o Word). */
'use strict';

const CSS_DOC = `
  @page { size: A4; margin: 20mm 18mm; }
  body { font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 10.5pt; color: #111; line-height: 1.35; }
  h1 { font-size: 20pt; margin: 0 0 6pt; } h2 { font-size: 14pt; margin: 18pt 0 6pt; border-bottom: 1px solid #999; padding-bottom: 2pt; }
  h3 { font-size: 11.5pt; margin: 12pt 0 4pt; }
  h2, h3 { page-break-after: avoid; }
  table { border-collapse: collapse; width: 100%; margin: 4pt 0 8pt; }
  th, td { border: 1px solid #999; padding: 3pt 5pt; vertical-align: top; text-align: left; font-size: 9.5pt; }
  th { background: #e8eaf0; }
  .portada { page-break-after: always; padding-top: 60mm; }
  .portada table { width: 60%; margin-top: 30mm; } .portada td { border: none; padding: 2pt 0; font-size: 10.5pt; }
  .muted { color: #555; } .sec { page-break-inside: avoid; }`;

function generarDocumento(p, opt) {
  const fuente = opt.blId ? p.baselines.find(b => b.id === opt.blId) : null;
  const nodos = fuente ? fuente.nodos : p.nodos;
  const base = (fuente ? fuente.base : p.base).filter(b => opt.incluirNA || b.aplicabilidad !== 'no_aplica');
  const pTmp = { ...p, nodos, base };
  const sys = nodos.find(n => n.tipo === 'sistema');
  const aplicTxt = v => APLIC.find(a => a[0] === v)?.[1] ?? v;
  const fila = cels => `<tr>${cels.map(c => `<td>${c}</td>`).join('')}</tr>`;
  const tabla = (cab, filas) => filas.length ? `<table><thead><tr>${cab.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table>` : '<p class="muted">—</p>';
  const ordenNodos = [];
  (function rec(pid) { nodos.filter(n => n.parentId === pid).forEach(n => { ordenNodos.push(n); rec(n.id); }); })(null);

  // normas citadas y métodos usados
  const normasUsadas = [...new Set(base.map(b => b.normaId))].map(findNorma).filter(Boolean).sort((a, b) => a.codigo.localeCompare(b.codigo));
  const mocsUsados = S.config.mocs.filter(m => base.some(b => b.mocs.includes(m.codigo)));
  const atributosTxt = n => {
    const c = contexto(pTmp, n);
    return [c.ambito && (AMBITOS.find(a => a[0] === c.ambito)?.[1] ?? c.ambito), c.mtow && `MTOW ${c.mtow} kg`, c.configuracion, c.dal && `DAL ${c.dal}`, c.entorno,
      ...BOOLEANOS.filter(([k]) => n.attrs[k]).map(([, l]) => l)].filter(Boolean).map(esc).join(' · ');
  };
  const reqTxt = b => { const n = findNorma(b.normaId), r = findReq(n, b.reqId); return `<b>${esc(n?.codigo ?? '¿?')}</b> ${esc(r?.ref ?? '')}<br><span class="muted">${esc(r?.titulo ?? 'Norma completa')}</span>`; };

  let s = 1;
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(opt.titulo)}</title><style>${CSS_DOC}</style></head><body>
  <div class="portada">
    <h1>${esc(opt.titulo)}</h1><div style="font-size:14pt">${esc(p.nombre)}</div>
    <table>
      <tr><td><b>Referencia</b></td><td>${esc(opt.ref || '—')}</td></tr>
      <tr><td><b>Edición</b></td><td>${esc(opt.rev || '—')}</td></tr>
      <tr><td><b>Fecha</b></td><td>${new Date().toLocaleDateString('es-ES')}</td></tr>
      <tr><td><b>Autor</b></td><td>${esc(opt.autor || '—')}</td></tr>
      <tr><td><b>Origen de datos</b></td><td>${fuente ? `Baseline ${esc(fuente.nombre)} (${fmtFecha(fuente.fecha)})` : 'Estado actual'}</td></tr>
    </table>
  </div>

  <h2>${s++}. Objeto y alcance</h2>
  <p>Este documento establece la base de calificación del sistema <b>${esc(p.nombre)}</b>: la normativa aplicable a cada elemento del sistema, su aplicabilidad (completa, adaptada o no aplicable) con la justificación correspondiente, y los métodos de cumplimiento acordados.</p>
  <p>Comprende ${ordenNodos.length} elementos del árbol de producto y ${base.length} requisitos${opt.incluirNA ? '' : ' (no se listan los declarados no aplicables)'}.</p>

  <h2>${s++}. Descripción del sistema</h2>
  <p>${atributosTxt(sys) || '—'}</p>
  ${tabla(['Elemento', 'Tipo', 'Características'], ordenNodos.filter(n => n.tipo !== 'sistema').map(n => {
    const prof = ancestros(nodos, n.id).length - 2;
    return fila([`${'&nbsp;'.repeat(Math.max(0, prof) * 4)}${esc(n.nombre)}`, esc(n.tipo), atributosTxt(n)]);
  }))}

  <h2>${s++}. Normativa aplicable</h2>
  ${tabla(['Código', 'Título', 'Edición', 'Requisitos citados'], normasUsadas.map(n => fila([esc(n.codigo), esc(n.titulo), esc(n.edicion || '—') + (n.verificar ? ' <span class="muted">(por verificar)</span>' : ''), base.filter(b => b.normaId === n.id).length])))}

  <h2>${s++}. Métodos de cumplimiento</h2>
  ${tabla(['Código', 'Método', 'Observaciones'], mocsUsados.map(m => fila([esc(m.codigo), esc(m.nombre), esc(m.nota)])))}

  <h2>${s}. Base de calificación por elemento</h2>
  ${ordenNodos.filter(n => base.some(b => b.nodoId === n.id)).map((n, i) => `<div class="sec"><h3>${s}.${i + 1} ${esc(rutaNodo(nodos, n.id))}</h3>
    ${tabla(['Norma / requisito', 'Aplicabilidad', 'MoC', 'Evidencia', 'Estado'], base.filter(b => b.nodoId === n.id).map(b => fila([reqTxt(b), aplicTxt(b.aplicabilidad), esc(b.mocs.join(', ')), esc(b.evidencia), esc(b.estado)])))}</div>`).join('')}

  <h2>${++s}. Adaptaciones y exclusiones justificadas</h2>
  ${tabla(['Elemento', 'Norma / requisito', 'Aplicabilidad', 'Justificación'], base.filter(b => b.aplicabilidad !== 'aplica').map(b => fila([esc(rutaNodo(nodos, b.nodoId)), reqTxt(b), aplicTxt(b.aplicabilidad), esc(b.justificacion) || '<i>Pendiente</i>'])))}

  ${opt.incluirJust ? `<h2>${++s}. Justificación de requisitos aplicables</h2>
  ${tabla(['Elemento', 'Norma / requisito', 'Justificación'], base.filter(b => b.aplicabilidad === 'aplica' && b.justificacion.trim()).map(b => fila([esc(rutaNodo(nodos, b.nodoId)), reqTxt(b), esc(b.justificacion)])))}` : ''}

  <h2>${++s}. Estado de cumplimiento</h2>
  ${tabla(['Estado', 'Requisitos', '%'], S.config.estados.map(e => { const c = base.filter(b => b.estado === e).length; return fila([esc(e), c, base.length ? Math.round(c / base.length * 100) + '%' : '—']); }))}

  ${p.baselines?.length ? `<h2>Anexo A. Historial de baselines</h2>
  ${tabla(['Baseline', 'Fecha', 'Autor', 'Requisitos', 'Descripción'], p.baselines.map(b => fila([esc(b.nombre), fmtFecha(b.fecha), esc(b.autor), b.base.length, esc(b.desc)])))}` : ''}
  </body></html>`;
  return html;
}

async function dialogoDocumento(p, blId = '') {
  const fd = await modal({
    title: 'Generar documento de base de calificación', ok: 'Generar',
    body: `<label class="lbl">Título<input class="inp" name="titulo" value="Base de calificación"></label>
    <div class="grid grid-cols-2 gap-3"><label class="lbl">Referencia<input class="inp" name="ref" placeholder="p. ej. QB-001"></label><label class="lbl">Edición<input class="inp" name="rev" value="A"></label></div>
    <label class="lbl">Autor<input class="inp" name="autor" value="${esc(usuario())}"></label>
    <label class="lbl">Origen de datos<select class="inp" name="blId"><option value="">Estado actual</option>${(p.baselines ?? []).map(b => `<option value="${b.id}" ${b.id === blId ? 'selected' : ''}>Baseline ${esc(b.nombre)} (${fmtFecha(b.fecha)})</option>`).join('')}</select></label>
    <label class="flex gap-2"><input type="checkbox" name="incluirNA" checked> Incluir requisitos no aplicables</label>
    <label class="flex gap-2"><input type="checkbox" name="incluirJust"> Incluir justificaciones de los requisitos aplicables</label>
    <label class="lbl">Formato<select class="inp" name="formato"><option value="ver">Vista previa en pantalla</option><option value="pdf">PDF (imprimir)</option><option value="doc">Word (.doc)</option><option value="html">HTML</option></select></label>`,
  });
  if (!fd) return;
  const opt = Object.fromEntries(fd); opt.incluirNA = fd.has('incluirNA'); opt.incluirJust = fd.has('incluirJust');
  const html = generarDocumento(p, opt);
  const nombre = `${opt.ref || 'base_calificacion'}_${p.nombre}`.replace(/[^\w\-áéíóúñÁÉÍÓÚÑ ]+/g, '_');
  if (opt.formato === 'ver') {
    return modal({ title: opt.titulo + ' — vista previa', wide: true, cancel: null, ok: 'Cerrar',
      body: '<iframe data-doc class="w-full border rounded-lg bg-white" style="height:65vh"></iframe>', onMount: f => { f.querySelector('[data-doc]').srcdoc = html; } });
  }
  if (opt.formato === 'html') return download(nombre + '.html', html, 'text/html;charset=utf-8');
  if (opt.formato === 'doc') return download(nombre + '.doc', '﻿' + html, 'application/msword');
  imprimirDocumento(html);
}

/* Imprimir (y desde ahí «Guardar como PDF») el documento. En el navegador, con un iframe oculto. En el escritorio, la vista
   web de macOS ignora la impresión del iframe: se muestra el documento a pantalla completa (lo demás no se imprime) y se
   abre el diálogo nativo de la ventana; «Volver» lo cierra. */
function imprimirDocumento(html) {
  if (!window.__TAURI__?.core) {
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;width:0;height:0;border:0';
    document.body.appendChild(fr);
    fr.onload = () => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 60000); };
    fr.srcdoc = html;
    return;
  }
  document.getElementById('cal-imp')?.remove();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const ov = document.createElement('div'); ov.id = 'cal-imp';
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:#fff;color:#111';
  const css = document.createElement('style');
  css.textContent = [...doc.querySelectorAll('style')].map(x => x.textContent).join('\n')
    + '\n#cal-imp .cal-imp-barra{position:sticky;top:0;display:flex;gap:8px;justify-content:flex-end;padding:8px 12px;background:#f3f4f6;border-bottom:1px solid #ddd}'
    + '\n#cal-imp .cal-imp-doc{padding:16px 24px;max-width:900px;margin:0 auto}'
    + '\n@media print{body>*:not(#cal-imp){display:none!important}#cal-imp{position:static!important;overflow:visible!important}#cal-imp .cal-imp-barra{display:none!important}#cal-imp .cal-imp-doc{padding:0;max-width:none}}';
  const barra = document.createElement('div'); barra.className = 'cal-imp-barra';
  const otra = document.createElement('button'); otra.type = 'button'; otra.className = 'btn'; otra.textContent = 'Imprimir de nuevo';
  const volver = document.createElement('button'); volver.type = 'button'; volver.className = 'btn'; volver.dataset.volver = ''; volver.textContent = 'Volver';
  barra.append(otra, volver);
  const cuerpo = document.createElement('div'); cuerpo.className = 'cal-imp-doc';
  cuerpo.append(...[...doc.body.childNodes].map(n => document.importNode(n, true)));
  ov.append(css, barra, cuerpo); document.body.append(ov);
  const imprimir = () => Promise.resolve(window.__TAURI__?.core?.invoke('imprimir')).catch(e => alert('No se pudo imprimir: ' + (e?.message || e)));
  volver.onclick = () => ov.remove(); otra.onclick = imprimir;
  imprimir();
}
window.imprimirDocumento = imprimirDocumento;
