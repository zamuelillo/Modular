/* Pintado de las vistas de Costes (texto HTML; app.js monta los eventos). Sin estado propio. */
import { CABECERA, UNIDADES, vigenteEn } from './tarifas.js';
import { CATEGORIAS } from './presupuesto.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FMT = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });   // 6.720,00 € (es-ES no agrupa 4 cifras por defecto)
export const eur = n => n === null || n === undefined ? '—' : FMT.format(n);
const inc = b => b ? ' <span class="incompleto" title="Alguna línea no tiene importe (tarifa sin vigencia, sin elegir o no válida)">incompleto</span>' : '';

export const VISTAS = [['resumen', 'Resumen'], ['presupuesto', 'Presupuesto'], ['tarifas', 'Tarifas'], ['ajustes', 'Ajustes']];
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

// ---------------------------------------------------------------- Resumen (cuadro de control de costes)
const indice = v => v === null || v === undefined ? '' : v >= 0.95 ? 'ok' : v >= 0.85 ? 'warn' : 'fail';
const f3 = v => v === null || v === undefined ? '—' : v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const p100 = v => v === null || v === undefined ? '—' : v + ' %';
const dias = v => v === null || v === undefined ? '—' : (v > 0 ? '+' : '') + v.toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' días';
const kpi = (id, etiqueta, valor, sub = '', cls = '', titulo = '') => `<div class="kpi-c ${cls}" data-kpi="${id}"${titulo ? ` title="${esc(titulo)}"` : ''}><span>${etiqueta}</span><b>${valor}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const delta = (a, b) => b === undefined || b === null || a === null ? '' : `<small class="delta">${a - b >= 0 ? '+' : '−'}${eur(Math.abs(Math.round((a - b) * 100) / 100))} desde el cierre</small>`;

function curvaSvg(ind) {
  const c = ind.curva; if (!c.length) return '<p class="muted small">Sin presupuesto repartido en el tiempo.</p>';
  const W = 1000, H = 240, n = c.length, max = Math.max(ind.bac, ind.ev, 1), x = k => (k / Math.max(1, n - 1)) * W, y = v => H - (v / max) * H;
  let kc = -1; for (let k = 0; k < n && c[k].fecha <= ind.corte; k++) kc = k;   // último día hábil hasta la fecha de corte
  const linea = c.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(p.pv).toFixed(1)}`).join('');
  const area = `${linea}L${W},${H}L0,${H}Z`;
  const enCorte = kc >= 0;
  const es = ind.es.es > 0 ? x(Math.min(n - 1, ind.es.es - 1)) : null;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Curva S: valor planificado acumulado; valor ganado a la fecha de corte">
    <line x1="0" y1="${y(ind.bac)}" x2="${W}" y2="${y(ind.bac)}" class="c-bac" vector-effect="non-scaling-stroke"/>
    <path d="${area}" class="c-area"/><path d="${linea}" class="c-pv" vector-effect="non-scaling-stroke"/>
    ${enCorte ? `<line x1="${x(kc)}" y1="0" x2="${x(kc)}" y2="${H}" class="c-corte" vector-effect="non-scaling-stroke"/>
      ${es !== null ? `<line x1="${es}" y1="${y(ind.ev)}" x2="${x(kc)}" y2="${y(ind.ev)}" class="c-es" vector-effect="non-scaling-stroke"/>` : ''}
      <circle cx="${x(kc)}" cy="${y(ind.ev)}" r="6" class="c-ev" vector-effect="non-scaling-stroke"/>` : ''}</svg>
    <div class="ejes small muted"><span>${esc(c[0].fecha)}</span><span>BAC ${eur(ind.bac)}</span><span>${esc(c[n - 1].fecha)}</span></div>
    <div class="leyenda small"><span><i class="l-pv"></i>VP acumulado (planificación actual)</span><span><i class="l-ev"></i>VG a la fecha de corte</span><span><i class="l-es"></i>Earned schedule: dónde debería estar el VG</span></div>`;
}
export function htmlResumen({ ind, edt, cierres, puede, corte }) {
  if (edt.estado !== 'ok') return htmlPresupuesto({ edt, totales: null, huer: [], plegados: new Set(), puede });
  const ult = cierres.filter(c => c.mes < corte.slice(0, 7)).at(-1) || null, mesCorte = corte.slice(0, 7);
  const prodUlt = id => ult?.productos?.find(p => p.id === id);
  const yaCerrado = cierres.some(c => c.mes === mesCorte);
  const avisos = [
    ind.incompleto ? `${ind.actividades.incompletas} actividades con líneas sin importe: su BAC está incompleto.` : '',
    ind.huerfano ? `${eur(ind.huerfano)} de presupuesto huérfano (actividades que ya no están en Planificación).` : '',
    ind.actividades.sinPresupuesto ? `${ind.actividades.sinPresupuesto} de ${ind.actividades.total} actividades sin presupuesto.` : '',
    ind.es.finPrevisto && ind.es.finPlan && ind.es.finPrevisto > ind.es.finPlan ? `Al ritmo actual (SPI(t) ${f3(ind.es.spit)}) el fin previsto es el ${ind.es.finPrevisto}, después del planificado (${ind.es.finPlan}).` : ''].filter(Boolean);
  const maxCat = Math.max(1, ...ind.porCategoria.map(c => c.importe));
  return `<div id="cuadro">
  <div class="card"><div class="row" style="justify-content:space-between;align-items:flex-end">
    <div><h3 style="margin:0">Control de costes</h3><p class="small muted" style="margin:2px 0 0">Contra la planificación actual (sin línea base de coste) · VP repartido en días hábiles · VG = BAC × avance de Planificación</p></div>
    <div class="row"><label class="small" for="corte">Fecha de corte</label><input class="inp" type="date" id="corte" value="${esc(corte)}" style="width:auto">
      ${puede ? `<button class="btn sm" id="guardar-cierre" title="Guarda la foto de los indicadores como cierre de ${esc(mesCorte)}">${yaCerrado ? 'Actualizar' : 'Guardar'} cierre de ${esc(mesCorte)}</button>` : ''}</div></div>
  <div class="kpis" id="kpis">
    ${kpi('bac', 'Presupuesto (BAC)', eur(ind.bac), ind.incompleto ? 'incompleto' : `${ind.actividades.conPresupuesto} actividades`)}
    ${kpi('pv', 'Valor planificado (VP)', eur(ind.pv), `${p100(ind.planificado)} del BAC`)}
    ${kpi('ev', 'Valor ganado (VG)', eur(ind.ev), delta(ind.ev, ult?.ev) || `${p100(ind.avanceEconomico)} del BAC`)}
    ${kpi('ac', 'Coste real (CR)', '—', 'pendiente de reales', 'pend', ind.pendiente)}
    ${kpi('sv', 'SV = VG − VP', eur(ind.sv), '', ind.sv < 0 ? 'fail' : 'ok')}
    ${kpi('spi', 'SPI = VG / VP', f3(ind.spi), ult ? `cierre ${esc(ult.mes)}: ${f3(ult.spi)}` : '', indice(ind.spi))}
    ${kpi('cpi', 'CPI = VG / CR', '—', 'pendiente de reales', 'pend', ind.pendiente)}
    ${kpi('eac', 'EAC · VAC', '—', 'pendiente de reales', 'pend', ind.pendiente)}
  </div></div>
  <div class="cuadro-2">
    <div class="card" id="curva"><h3>Curva S</h3>${curvaSvg(ind)}</div>
    <div class="card" id="es"><h3>Plazo (earned schedule)</h3>
      <div class="kpis kpis-2">
        ${kpi('spit', 'SPI(t) = ES / AT', f3(ind.es.spit), '', indice(ind.es.spit))}
        ${kpi('svt', 'SV(t) = ES − AT', dias(ind.es.svt), '', ind.es.svt < 0 ? 'fail' : ind.es.svt === null ? '' : 'ok')}
        ${kpi('fin-plan', 'Fin planificado', esc(ind.es.finPlan || '—'), `${ind.es.pd} días hábiles`)}
        ${kpi('fin-prev', 'Fin previsto (ES)', esc(ind.es.finPrevisto || '—'), ind.es.at ? `ES ${f3(ind.es.es)} de ${ind.es.at} días transcurridos` : '', ind.es.finPrevisto && ind.es.finPlan && ind.es.finPrevisto > ind.es.finPlan ? 'fail' : '')}
        ${kpi('av-tec', 'Avance técnico', p100(ind.avanceTecnico), 'Planificación')}
        ${kpi('av-eco', 'Avance económico', p100(ind.avanceEconomico), 'VG / BAC')}
      </div>
      ${avisos.length ? `<ul class="avisos small" id="avisos-cuadro">${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="small muted">Sin avisos.</p>'}</div>
  </div>
  <div class="card"><h3>Por producto</h3><div class="tablewrap"><table class="t" id="productos"><thead><tr><th>Producto</th><th class="num">BAC</th><th class="num">VP</th><th class="num">VG</th><th class="num">SV</th><th class="num">SPI</th><th class="num">Técnico</th><th class="num">Económico</th></tr></thead><tbody>
      ${ind.productos.slice().sort((a, b) => b.bac - a.bac).map(p => `<tr data-producto="${esc(p.id)}"><td><b>${esc(p.nombre)}</b> <span class="muted small mono">${esc(p.edt)}</span>${p.incompleto ? inc(true) : ''}</td><td class="num">${eur(p.bac)}</td><td class="num">${eur(p.pv)}</td><td class="num">${eur(p.ev)}${prodUlt(p.id) ? `<div class="delta small">${p.ev - prodUlt(p.id).ev >= 0 ? '+' : '−'}${eur(Math.abs(p.ev - prodUlt(p.id).ev))}</div>` : ''}</td>
        <td class="num ${p.sv < 0 ? 'fail' : ''}">${eur(p.sv)}</td><td class="num ${indice(p.spi)}">${f3(p.spi)}</td><td class="num">${p100(p.avanceTecnico)}</td><td class="num">${p100(p.bac ? Math.round(100 * p.ev / p.bac) : null)}</td></tr>`).join('')}
      </tbody></table></div></div>
  <div class="card"><h3>Por categoría</h3><div id="categorias">
      ${ind.porCategoria.map(c => `<div class="barra" data-cat="${esc(c.categoria)}"><span>${esc(c.categoria)}</span><div><i style="width:${(100 * c.importe / maxCat).toFixed(1)}%"></i></div><b>${eur(c.importe)}</b></div>`).join('') || '<p class="muted small">Sin líneas con importe.</p>'}
  </div></div>
  <div class="card"><h3>Cierres mensuales</h3>
    ${cierres.length ? `<div class="tablewrap"><table class="t" id="cierres"><thead><tr><th>Mes</th><th>Corte</th><th class="num">BAC</th><th class="num">VP</th><th class="num">VG</th><th class="num">SPI</th><th class="num">SPI(t)</th><th>Fin previsto</th><th class="num">Técnico</th><th class="num">Económico</th></tr></thead><tbody>
      ${cierres.slice().reverse().map(c => `<tr data-mes="${esc(c.mes)}"><td><b>${esc(c.mes)}</b></td><td>${esc(c.corte)}</td><td class="num">${eur(c.bac)}</td><td class="num">${eur(c.pv)}</td><td class="num">${eur(c.ev)}</td><td class="num ${indice(c.spi)}">${f3(c.spi)}</td><td class="num ${indice(c.spit)}">${f3(c.spit)}</td><td>${esc(c.finPrevisto || '—')}</td><td class="num">${p100(c.avanceTecnico)}</td><td class="num">${p100(c.avanceEconomico)}</td></tr>`).join('')}
    </tbody></table></div>` : `<p class="small muted" id="cierres">Todavía no hay cierres. ${puede ? 'Guarda el cierre del mes con la fecha de corte a fin de mes para ver la tendencia.' : ''}</p>`}</div>
</div>`;
}
