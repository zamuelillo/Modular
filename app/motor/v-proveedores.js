/* Panel «Proveedores y socios» del proyecto (ajuste del motor). */
import * as PV from './proveedores.js';
import { rutas } from './proyecto.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opc = (sel) => Object.entries(PV.TIPOS_PROVEEDOR).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');

export async function montarProveedores(el, ctx) {
  let doc = await PV.leerProveedores(ctx.io, ctx.P), msg = '';
  const puede = PV.puedeEditarProveedores(ctx.R, ctx.ident.cuenta);
  const guardar = async lista => {
    try { doc = await PV.guardarProveedores(ctx.io, ctx.P, ctx.ident, lista, { revisionBase: doc.revision }); msg = ''; }
    catch (e) { msg = e.message; }
    pintar();
  };
  const pintar = () => {
    const act = doc.lista.filter(p => p.activo !== false).sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre, 'es'));
    el.innerHTML = `<p class="muted small">Lista del proyecto: la usan Planificación (Subcontratación) y Requisitos (propietario externo). ${puede ? '' : '<b>Solo lectura</b>: la editan el superusuario y los administradores.'}</p>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <table class="t"><thead><tr><th>Nombre</th><th>Tipo</th><th>Área</th><th>Contacto</th>${puede ? '<th></th>' : ''}</tr></thead><tbody>
      ${act.map(p => `<tr><td><b>${esc(p.nombre)}</b></td><td>${esc(PV.TIPOS_PROVEEDOR[p.tipo])}</td><td>${esc(p.area)}</td><td>${esc(p.contacto)}</td>${puede ? `<td><button class="pb" data-quitar="${esc(p.id)}" title="Quitar de la lista" aria-label="Quitar ${esc(p.nombre)}">✕</button></td>` : ''}</tr>`).join('')
        || `<tr><td colspan="5" class="muted">Aún no hay proveedores ni socios.</td></tr>`}</tbody></table>
      ${puede ? `<div class="pv-alta"><input type="text" id="pv-nombre" placeholder="Nombre" aria-label="Nombre"><select id="pv-tipo" aria-label="Tipo">${opc('proveedor')}</select>
        <input type="text" id="pv-area" placeholder="Área" aria-label="Área"><input type="text" id="pv-contacto" placeholder="Contacto" aria-label="Contacto"><button class="pb p" id="pv-add">Añadir</button></div>` : ''}
      <div class="pv-csv"><button class="pb" id="pv-exp">Exportar CSV</button>${puede ? `<label class="pb">Importar CSV… <input type="file" id="pv-imp" accept=".csv,.txt" hidden></label>
        <label class="chk"><input type="checkbox" id="pv-sust"> Sustituir (da de baja a quien no venga)</label>` : ''}</div>`;
    el.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => guardar(doc.lista.map(p => p.id === b.dataset.quitar ? { ...p, activo: false } : p)));
    const add = el.querySelector('#pv-add');
    if (add) add.onclick = () => {
      const v = id => el.querySelector(id).value.trim(), nombre = v('#pv-nombre'); if (!nombre) return;
      guardar(PV.fusionarProveedores(doc.lista, [{ nombre, tipo: el.querySelector('#pv-tipo').value, area: v('#pv-area'), contacto: v('#pv-contacto') }], { modo: 'añadir' }));
    };
    el.querySelector('#pv-exp').onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([PV.proveedoresACsv(doc.lista)], { type: 'text/csv' }));
      a.download = `proveedores-${(rutas(ctx.P).proyecto.split(/[\\/]/).pop() || 'proyecto')}.csv`; document.body.append(a); a.click(); a.remove();
    };
    const imp = el.querySelector('#pv-imp');
    if (imp) imp.onchange = async () => {
      const f = imp.files[0]; if (!f) return;
      const ent = PV.leerCsvProveedores(await f.text()); if (!ent.length) { msg = 'El CSV no tiene proveedores'; return pintar(); }
      guardar(PV.fusionarProveedores(doc.lista, ent, { modo: el.querySelector('#pv-sust').checked ? 'sustituir' : 'añadir' }));
    };
  };
  pintar();
}
