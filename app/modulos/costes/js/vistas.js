/* Pintado de las vistas de Costes (texto HTML; app.js monta los eventos). Sin estado propio. */
import { CABECERA, UNIDADES, vigenteEn } from './tarifas.js';
import { CATEGORIAS } from './presupuesto.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FMT = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });   // 6.720,00 € (es-ES no agrupa 4 cifras por defecto)
export const eur = n => n === null || n === undefined ? '—' : FMT.format(n);
const inc = b => b ? ' <span class="incompleto" title="Alguna línea no tiene importe (tarifa sin vigencia, sin elegir o no válida)">incompleto</span>' : '';

export const VISTAS = [['presupuesto', 'Presupuesto'], ['tarifas', 'Tarifas'], ['ajustes', 'Ajustes']];
export const htmlTabs = (vista, esAdmin) => `<nav class="tabs" id="tabs" role="tablist">${VISTAS.filter(([v]) => v !== 'ajustes' || esAdmin)
  .map(([v, n]) => `<button class="btn sm${v === vista ? ' primary' : ''}" role="tab" aria-selected="${v === vista}" data-vista="${v}">${n}</button>`).join('')}</nav>`;

export const htmlFrase = error => `<div class="card" id="frase-card" style="max-width:520px">
  <h2>Fichero de costes cifrado</h2>
  <p class="small muted">Escribe la frase de paso de Costes. Solo la conocen el Administrador y el Responsable; no se guarda en este equipo.</p>
  ${error ? `<div class="note err" role="alert">${esc(error)}</div>` : ''}
  <form class="row" id="frase-form"><input class="inp" type="password" id="frase" autocomplete="current-password" aria-label="Frase de paso" style="max-width:320px" autofocus>
  <button class="btn primary" type="submit">Abrir</button></form></div>`;

// ---------------------------------------------------------------- Presupuesto
function filasNodo(n, nivel, totales, plegados, out) {
  const t = totales.porNodo.get(n.id) || { bac: 0, incompleto: false }, plegado = plegados.has(n.id), hay = n.hijos.length + n.actividades.length;
  out.push(`<tr class="nodo" data-nodo="${esc(n.id)}"><td class="mono">${esc(n.edt)}</td><td style="padding-left:${8 + nivel * 18}px">${hay ? `<button class="btn sm plegar" data-plegar="${esc(n.id)}" aria-expanded="${!plegado}" aria-label="${plegado ? 'Desplegar' : 'Plegar'} ${esc(n.nombre)}">${plegado ? '▸' : '▾'}</button> ` : ''}<b>${esc(n.nombre)}</b> <span class="muted small">${esc(n.tipo)}</span></td><td class="num">${eur(t.bac)}${inc(t.incompleto)}</td></tr>`);
  if (plegado) return;
  for (const a of n.actividades) {
    const r = totales.porActividad.get(a.id) || { bac: 0, incompleto: false, lineas: [] };
    out.push(`<tr class="act" data-act="${esc(a.id)}"><td class="mono">${esc(a.edt)}</td><td style="padding-left:${26 + nivel * 18}px"><button class="enlace" data-abrir="${esc(a.id)}">${esc(a.nombre)}</button> <span class="muted small mono">${esc(a.id)}</span> <span class="muted small">${esc(a.inicio)} → ${esc(a.fin)}</span></td><td class="num">${r.lineas.length ? eur(r.bac) + inc(r.incompleto) : '<span class="muted">—</span>'}</td></tr>`);
  }
  for (const h of n.hijos) filasNodo(h, nivel + 1, totales, plegados, out);
}
export function htmlPresupuesto({ edt, totales, huer, plegados, puede }) {
  if (edt.estado === 'sin-resumen' || edt.estado === 'sin-actividades') return `<div class="note warn" id="sin-edt" role="status"><b>Planificación aún no ha publicado sus actividades.</b> La EDT de Costes sale de la PBS y sus actividades: abre Planificación una vez (con un rol que pueda editar) para que las publique. <a href="../planificacion/index.html">Abrir Planificación</a></div>`;
  const filas = []; for (const n of edt.raices) filasNodo(n, 0, totales, plegados, filas);
  const sueltas = edt.sueltas.length ? `<p class="small muted">Actividades de nodos que ya no están en la PBS: ${edt.sueltas.map(a => esc(a.id)).join(', ')}.</p>` : '';
  return `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Presupuesto (BAC) por la EDT</h3><div class="kpi" id="bac-total">BAC total <b>${eur(totales.total)}</b>${inc(totales.incompleto)}</div></div>
    <p class="small muted" style="margin:4px 0 8px">Cuentas de control (nodos de la PBS) y paquetes de trabajo (actividades de Planificación). ${puede ? 'Pulsa una actividad para editar sus líneas.' : ''}</p>
    <div class="tablewrap"><table class="t" id="edt"><thead><tr><th style="width:110px">EDT</th><th>Nombre</th><th class="num" style="width:170px">BAC</th></tr></thead><tbody>${filas.join('')}</tbody></table></div>${sueltas}</div>
    ${huer.length ? htmlHuerfanas(huer, totales, edt, puede) : ''}`;
}
function htmlHuerfanas(huer, totales, edt, puede) {
  const opts = [...edt.porActividad.values()].sort((a, b) => a.edt.localeCompare(b.edt, 'es', { numeric: true })).map(a => `<option value="${esc(a.id)}">${esc(a.edt)} · ${esc(a.nombre)}</option>`).join('');
  return `<div class="card" id="huerfanas"><h3>Presupuesto huérfano <span class="muted small">(${eur(totales.huerfano)}, no suma en la EDT)</span></h3>
    <p class="small muted">Estas actividades ya no están en Planificación. Su presupuesto se conserva hasta que lo reasignes o lo borres.</p>
    <table class="t"><tbody>${huer.map(id => `<tr data-huerfana="${esc(id)}"><td class="mono">${esc(id)}</td><td class="num">${eur(totales.porActividad.get(id)?.bac)}</td><td>${puede ? `<select class="inp" data-destino="${esc(id)}" aria-label="Reasignar ${esc(id)} a"><option value="">Reasignar a…</option>${opts}</select> <button class="btn sm" data-reasignar="${esc(id)}">Reasignar</button> <button class="btn sm" data-borrar-huerfana="${esc(id)}">Borrar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
/* Ventana de una actividad: sus líneas, editables. */
export function htmlActividad({ act, res, tarifas, puede }) {
  const codigos = [...new Set(tarifas.filter(t => t.unidad !== 'unidad').map(t => t.codigo))];
  const sel = (n, v, ops, lab) => `<select class="inp" data-c="${n}" aria-label="${lab}" ${puede ? '' : 'disabled'}>${ops.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const fila = l => `<tr data-linea="${esc(l.id)}" data-tipo="${esc(l.tipo)}">
    <td>${l.tipo === 'horas' ? 'Horas × tarifa' : 'Importe'}</td><td>${sel('categoria', l.categoria, CATEGORIAS, 'Categoría')}</td>
    <td><input class="inp" data-c="concepto" value="${esc(l.concepto || '')}" aria-label="Concepto" ${puede ? '' : 'disabled'}></td>
    <td>${l.tipo === 'horas' ? `${sel('tarifa', l.tarifa, ['', ...codigos], 'Tarifa')} <input class="inp" data-c="horas" type="number" min="0" step="0.5" value="${esc(l.horas ?? '')}" aria-label="Horas" style="width:90px" ${puede ? '' : 'disabled'}> h`
      : `<input class="inp" data-c="importe" type="number" min="0" step="0.01" value="${esc(l.importe ?? '')}" aria-label="Importe en euros" style="width:130px" ${puede ? '' : 'disabled'}> €`}</td>
    <td class="num">${eur(l.importe === undefined ? null : l.importe)}${l.incidencia ? `<div class="small aviso">${esc(l.incidencia)}</div>` : ''}</td>
    <td>${puede ? `<button class="btn sm" data-quitar="${esc(l.id)}" aria-label="Quitar línea">✕</button>` : ''}</td></tr>`;
  return `<div class="scrim" id="ventana"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="v-tit" style="width:min(1000px,100%)">
    <h3 id="v-tit" style="margin:0"><span class="mono">${esc(act.edt)}</span> · ${esc(act.nombre)}</h3>
    <p class="small muted" style="margin:0">Actividad <span class="mono">${esc(act.id)}</span> · ${esc(act.inicio)} → ${esc(act.fin)} · ${esc(act.dias)} días hábiles. Las horas son las de la actividad completa; se valoran con la tarifa vigente el día de inicio.</p>
    <div class="tablewrap"><table class="t" id="lineas"><thead><tr><th>Tipo</th><th>Categoría</th><th>Concepto</th><th>Cantidad</th><th class="num">Importe</th><th></th></tr></thead>
    <tbody>${res.lineas.map(fila).join('') || '<tr><td colspan="6" class="muted">Sin líneas de presupuesto.</td></tr>'}</tbody></table></div>
    <div class="row" style="justify-content:space-between"><div>${puede ? '<button class="btn sm" data-nueva="horas">+ Horas × tarifa</button> <button class="btn sm" data-nueva="importe">+ Importe</button>' : ''}</div>
      <div><b>BAC ${eur(res.bac)}</b>${inc(res.incompleto)}</div></div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-cerrar>Cerrar</button>${puede ? '<button class="btn primary" data-guardar-lineas>Guardar</button>' : ''}</div></div></div>`;
}

// ---------------------------------------------------------------- Tarifas
export function htmlTarifas({ tarifas, enUso, puede, revision, hoy }) {
  const filas = tarifas.slice().sort((a, b) => a.codigo.localeCompare(b.codigo) || (a.desde || '').localeCompare(b.desde || '')).map((t, k) => `<tr class="${vigenteEn(t, hoy) ? '' : 'baja'}">
    <td class="mono">${esc(t.codigo)}</td><td>${esc(t.nombre)}</td><td>${esc(t.perfil)}</td><td>${esc(t.unidad)}</td><td class="num">${eur(t.importe)}</td><td>${esc(t.desde || '—')}</td><td>${esc(t.hasta || '—')}</td>
    <td>${enUso.has(t.codigo) ? 'en uso' : ''}</td><td>${puede && !t.hasta ? `<button class="btn sm" data-cerrar-tarifa="${esc(t.codigo)}|${esc(t.desde)}" title="Cierra la vigencia el día anterior a hoy">Cerrar vigencia</button>` : ''}</td></tr>`).join('');
  const rev = revision ? htmlRevision(revision) : '';
  return `<div class="card"><h3>Catálogo de tarifas</h3>
    <div class="tablewrap"><table class="t" id="tarifas"><thead><tr><th>Código</th><th>Nombre</th><th>Perfil</th><th>Unidad</th><th class="num">Importe</th><th>Vigente desde</th><th>Hasta</th><th></th><th></th></tr></thead>
    <tbody>${filas || '<tr><td colspan="9" class="muted">Todavía no hay tarifas: cárgalas de un CSV.</td></tr>'}</tbody></table></div></div>
    ${puede ? `<div class="card" id="carga"><h3>Cargar tarifas de un CSV</h3>
      <p class="small muted">Separador «;». Cabecera: <span class="mono">${esc(CABECERA)}</span>. Unidad: ${UNIDADES.join(', ')}. Fechas aaaa-mm-dd o dd/mm/aaaa; vacía = sin límite. Las tarifas del CSV sustituyen a las de su código; las que están en uso y no vienen se conservan con la vigencia cerrada.</p>
      <div class="row"><input type="file" id="csv-fichero" accept=".csv,text/csv" aria-label="Fichero CSV de tarifas"></div>
      <textarea class="inp mono" id="csv-texto" rows="6" aria-label="Contenido CSV de tarifas" placeholder="${esc(CABECERA)}"></textarea>
      <div class="row"><button class="btn" id="csv-revisar">Revisar</button></div>${rev}</div>` : ''}`;
}
function htmlRevision(r) {
  const lista = (xs, cls) => xs.length ? `<ul class="small ${cls}">${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  return `<div id="revision" style="margin-top:10px"><p><b>${r.nuevas}</b> tarifas del CSV listas para cargar (el catálogo quedará con ${r.tarifas.length}).</p>
    ${lista(r.incidencias.map(i => `Fila ${i.fila}: ${i.texto}`), 'incidencias')}${lista(r.vigencias.map(i => i.texto), 'incidencias')}${lista(r.avisos, 'avisos')}
    ${r.nuevas ? '<button class="btn primary" id="csv-aplicar">Aplicar</button>' : ''} <button class="btn" id="csv-descartar">Descartar</button></div>`;
}

// ---------------------------------------------------------------- Ajustes (solo el Administrador)
export function htmlAjustes({ ajustes }) {
  const c = ajustes.cifrado;
  return `<div class="card" id="ajustes"><h3>Ajustes del fichero de costes</h3>
    <p class="small">Moneda: <b>euros</b>. Cierre de indicadores: <b>mensual</b>.</p>
    <h4>Cifrado con frase de paso</h4>
    <p class="small muted">El fichero de costes está en la carpeta compartida del proyecto. Cifrado, solo lo abre quien conoce la frase (Administrador y Responsable). La frase no se guarda en ningún sitio: <b>si se olvida, los datos no se pueden recuperar</b>. Al activarlo o cambiar la frase se borran las copias anteriores del historial.</p>
    <p>Estado: <b id="estado-cifrado">${c ? 'cifrado' : 'sin cifrar'}</b></p>
    <div class="row"><input class="inp" type="password" id="frase1" autocomplete="new-password" aria-label="${c ? 'Frase nueva' : 'Frase de paso'}" placeholder="${c ? 'Frase nueva' : 'Frase de paso'}" style="max-width:240px">
      <input class="inp" type="password" id="frase2" autocomplete="new-password" aria-label="Repite la frase" placeholder="Repite la frase" style="max-width:240px">
      <button class="btn primary" id="${c ? 'cambiar-frase' : 'activar-cifrado'}">${c ? 'Cambiar la frase' : 'Activar el cifrado'}</button></div>
    ${c ? '<div class="row"><button class="btn" id="desactivar-cifrado">Desactivar el cifrado</button></div>' : ''}
    <h4>Resumen para Dirección</h4>
    <p class="small muted">Costes publica un resumen con totales (BAC por producto y primer nivel; nunca tarifas ni líneas) para el cuadro de mando de Dirección. Con el fichero cifrado se publica solo «reservado», salvo que lo permitas aquí.</p>
    <label class="small"><input type="checkbox" id="resumen-direccion" ${ajustes.resumenDireccion ? 'checked' : ''} ${c ? '' : 'disabled'}> Publicar el resumen para Dirección aunque el fichero esté cifrado</label></div>`;
}
