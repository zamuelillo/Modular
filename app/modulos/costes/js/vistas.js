/* Pintado de las vistas de Costes (texto HTML; app.js monta los eventos). Sin estado propio. */
import { CABECERA, UNIDADES, vigenteEn } from './tarifas.js';
import { CATEGORIAS } from './presupuesto.js';
import { CABECERA_REALES } from './reales.js';
import { PERFILES } from './reparto.js';
const NOMBRE_PERFIL = { uniforme: 'Uniforme', inicio: 'Al inicio', fin: 'Al final', fecha: 'En una fecha' };

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FMT = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });   // 6.720,00 € (es-ES no agrupa 4 cifras por defecto)
export const eur = n => n === null || n === undefined ? '—' : FMT.format(n);
const inc = b => b ? ' <span class="incompleto" title="Alguna línea no tiene importe (tasa sin vigencia, sin elegir o no válida)">incompleto</span>' : '';

export const VISTAS = [['resumen', 'Resumen'], ['presupuesto', 'Presupuesto'], ['reales', 'Incurridos'], ['subcontratos', 'Subcontratos'], ['tarifas', 'Tasas'], ['ajustes', 'Ajustes']];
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
export function htmlPresupuesto({ edt, totales, huer, plegados, puede, lineaBase = '' }) {
  if (edt.estado === 'sin-resumen' || edt.estado === 'sin-actividades') return `<div class="note warn" id="sin-edt" role="status"><b>Planificación aún no ha publicado sus actividades.</b> La EDT de Costes sale de la PBS y sus actividades: abre Planificación una vez (con un rol que pueda editar) para que las publique. <a href="../planificacion/index.html">Abrir Planificación</a></div>`;
  const filas = []; for (const n of edt.raices) filasNodo(n, 0, totales, plegados, filas);
  const sueltas = edt.sueltas.length ? `<p class="small muted">Actividades de nodos que ya no están en la PBS: ${edt.sueltas.map(a => esc(a.id)).join(', ')}.</p>` : '';
  return `${lineaBase}<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Presupuesto (BAC) por la EDT</h3><div class="kpi" id="bac-total">BAC total <b>${eur(totales.total)}</b>${inc(totales.incompleto)}</div></div>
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
export function htmlActividad({ act, res, tarifas, puede, real = null }) {
  const codigos = [...new Set(tarifas.filter(t => t.unidad !== 'unidad').map(t => t.codigo))];
  const sel = (n, v, ops, lab) => `<select class="inp" data-c="${n}" aria-label="${lab}" ${puede ? '' : 'disabled'}>${ops.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const fila = l => `<tr data-linea="${esc(l.id)}" data-tipo="${esc(l.tipo)}">
    <td>${l.tipo === 'horas' ? 'Horas × tasa' : 'Importe'}</td><td>${sel('categoria', l.categoria, CATEGORIAS, 'Categoría')}</td>
    <td><input class="inp" data-c="concepto" value="${esc(l.concepto || '')}" aria-label="Concepto" ${puede ? '' : 'disabled'}></td>
    <td>${l.tipo === 'horas' ? `${sel('tarifa', l.tarifa, ['', ...codigos], 'Tasa')} <input class="inp" data-c="horas" type="number" min="0" step="0.5" value="${esc(l.horas ?? '')}" aria-label="Horas" style="width:90px" ${puede ? '' : 'disabled'}> h`
      : `<input class="inp" data-c="importe" type="number" min="0" step="0.01" value="${esc(('entrada' in l ? l.entrada : l.importe) ?? '')}" aria-label="Importe en euros" style="width:130px" ${puede ? '' : 'disabled'}> €
        <div class="reparto"><select class="inp" data-c="perfil" aria-label="Reparto en el tiempo" ${puede ? '' : 'disabled'}>${PERFILES.map(p => `<option value="${p}"${p === (l.perfil || 'uniforme') ? ' selected' : ''}>${NOMBRE_PERFIL[p]}</option>`).join('')}</select>
        <input class="inp" type="date" data-c="fechaReparto" value="${esc(l.fechaReparto || '')}" aria-label="Fecha del reparto" ${l.perfil === 'fecha' ? '' : 'hidden'} ${puede ? '' : 'disabled'}></div>`}</td>
    <td class="num">${eur(l.importe === undefined ? null : l.importe)}${l.incidencia ? `<div class="small aviso">${esc(l.incidencia)}</div>` : ''}${l.nota ? `<div class="small muted">${esc(l.nota)}</div>` : ''}</td>
    <td>${puede ? `<button class="btn sm" data-quitar="${esc(l.id)}" aria-label="Quitar línea">✕</button>` : ''}</td></tr>`;
  return `<div class="scrim" id="ventana"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="v-tit" style="width:min(1000px,100%)">
    <h3 id="v-tit" style="margin:0"><span class="mono">${esc(act.edt)}</span> · ${esc(act.nombre)}</h3>
    <p class="small muted" style="margin:0">Actividad <span class="mono">${esc(act.id)}</span> · ${esc(act.inicio)} → ${esc(act.fin)} · ${esc(act.dias)} días hábiles. Las horas son las de la actividad completa; se reparten en sus días hábiles y cada día se valora con su tasa.</p>
    <div class="tablewrap"><table class="t" id="lineas"><thead><tr><th>Tipo</th><th>Categoría</th><th>Concepto</th><th>Cantidad</th><th class="num">Importe</th><th></th></tr></thead>
    <tbody>${res.lineas.map(fila).join('') || '<tr><td colspan="6" class="muted">Sin líneas de presupuesto.</td></tr>'}</tbody></table></div>
    <div class="row" style="justify-content:space-between"><div>${puede ? '<button class="btn sm" data-nueva="horas">+ Horas × tasa</button> <button class="btn sm" data-nueva="importe">+ Importe</button>' : ''}</div>
      <div><b>BAC ${eur(res.bac)}</b>${inc(res.incompleto)}${real ? ` · <span id="incurrido-act">incurrido ${eur(real.total)} (${real.n} apuntes)</span>` : ''}</div></div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-cerrar>Cerrar</button>${puede ? '<button class="btn primary" data-guardar-lineas>Guardar</button>' : ''}</div></div></div>`;
}

// ---------------------------------------------------------------- Tasas
export function htmlTarifas({ tarifas, enUso, puede, revision, hoy }) {
  const filas = tarifas.slice().sort((a, b) => a.codigo.localeCompare(b.codigo) || (a.desde || '').localeCompare(b.desde || '')).map((t, k) => `<tr class="${vigenteEn(t, hoy) ? '' : 'baja'}">
    <td class="mono">${esc(t.codigo)}</td><td>${esc(t.nombre)}</td><td>${esc(t.perfil)}</td><td>${esc(t.unidad)}</td><td class="num">${eur(t.importe)}</td><td>${esc(t.desde || '—')}</td><td>${esc(t.hasta || '—')}</td>
    <td>${enUso.has(t.codigo) ? 'en uso' : ''}</td><td>${puede && !t.hasta ? `<button class="btn sm" data-cerrar-tarifa="${esc(t.codigo)}|${esc(t.desde)}" title="Cierra la vigencia el día anterior a hoy">Cerrar vigencia</button>` : ''}</td></tr>`).join('');
  const rev = revision ? htmlRevision(revision) : '';
  return `<div class="card"><h3>Catálogo de tasas</h3>
    <div class="tablewrap"><table class="t" id="tarifas"><thead><tr><th>Código</th><th>Nombre</th><th>Perfil</th><th>Unidad</th><th class="num">Importe</th><th>Vigente desde</th><th>Hasta</th><th></th><th></th></tr></thead>
    <tbody>${filas || '<tr><td colspan="9" class="muted">Todavía no hay tasas: cárgalas de un CSV.</td></tr>'}</tbody></table></div></div>
    ${puede ? `<div class="card" id="carga"><h3>Cargar tasas de un CSV</h3>
      <p class="small muted">Separador «;». Cabecera: <span class="mono">${esc(CABECERA)}</span>. Unidad: ${UNIDADES.join(', ')}. Fechas aaaa-mm-dd o dd/mm/aaaa; vacía = sin límite. Las tasas del CSV sustituyen a las de su código; las que están en uso y no vienen se conservan con la vigencia cerrada.</p>
      <div class="row"><input type="file" id="csv-fichero" accept=".csv,text/csv" aria-label="Fichero CSV de tasas"></div>
      <textarea class="inp mono" id="csv-texto" rows="6" aria-label="Contenido CSV de tasas" placeholder="${esc(CABECERA)}"></textarea>
      <div class="row"><button class="btn" id="csv-revisar">Revisar</button></div>${rev}</div>` : ''}`;
}
function htmlRevision(r) {
  const lista = (xs, cls) => xs.length ? `<ul class="small ${cls}">${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  return `<div id="revision" style="margin-top:10px"><p><b>${r.nuevas}</b> tasas del CSV listas para cargar (el catálogo quedará con ${r.tarifas.length}).</p>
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
    <p class="small muted">Costes publica un resumen con totales (BAC por producto y primer nivel; nunca tasas ni líneas) para el cuadro de mando de Dirección. Con el fichero cifrado se publica solo «reservado», salvo que lo permitas aquí.</p>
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
  const W = 1000, H = 240, n = c.length, max = Math.max(ind.bac, ind.ev, ind.ac || 0, 1), x = k => (k / Math.max(1, n - 1)) * W, y = v => H - (v / max) * H;
  let kc = -1; for (let k = 0; k < n && c[k].fecha <= ind.corte; k++) kc = k;   // último día hábil hasta la fecha de corte
  const linea = c.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(p.pv).toFixed(1)}`).join('');
  const area = `${linea}L${W},${H}L0,${H}Z`;
  const conAc = c.filter(p => p.ac !== undefined && p.ac !== null);
  const lineaAc = conAc.length ? conAc.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(p.ac).toFixed(1)}`).join('') : '';
  const enCorte = kc >= 0;
  const es = ind.es.es > 0 ? x(Math.min(n - 1, ind.es.es - 1)) : null;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Curva S: valor planificado acumulado, coste real acumulado y valor ganado a la fecha de corte">
    <line x1="0" y1="${y(ind.bac)}" x2="${W}" y2="${y(ind.bac)}" class="c-bac" vector-effect="non-scaling-stroke"/>
    <path d="${area}" class="c-area"/><path d="${linea}" class="c-pv" vector-effect="non-scaling-stroke"/>${lineaAc ? `<path d="${lineaAc}" class="c-ac" vector-effect="non-scaling-stroke"/>` : ''}
    ${enCorte ? `<line x1="${x(kc)}" y1="0" x2="${x(kc)}" y2="${H}" class="c-corte" vector-effect="non-scaling-stroke"/>
      ${es !== null ? `<line x1="${es}" y1="${y(ind.ev)}" x2="${x(kc)}" y2="${y(ind.ev)}" class="c-es" vector-effect="non-scaling-stroke"/>` : ''}
      <circle cx="${x(kc)}" cy="${y(ind.ev)}" r="6" class="c-ev" vector-effect="non-scaling-stroke"/>` : ''}</svg>
    <div class="ejes small muted"><span>${esc(c[0].fecha)}</span><span>BAC ${eur(ind.bac)}</span><span>${esc(c[n - 1].fecha)}</span></div>
    <div class="leyenda small"><span><i class="l-pv"></i>PV acumulado (${ind.lineaBase ? `línea base «${esc(ind.lineaBase.nombre)}»` : 'planificación actual'})</span>${lineaAc ? '<span><i class="l-ac"></i>AC acumulado (costes incurridos)</span>' : ''}<span><i class="l-ev"></i>EV a la fecha de corte</span><span><i class="l-es"></i>Earned schedule: dónde debería estar el EV</span></div>`;
}
/* Avisos del cuadro (Resumen e informe para Dirección). */
export function avisosCuadro({ ind, edt, coh = null, comp = null }) {
  return [
    ind.incompleto ? `${ind.actividades.incompletas} actividades con líneas sin importe: su BAC está incompleto.` : '',
    ind.huerfano ? `${eur(ind.huerfano)} de presupuesto huérfano (actividades que ya no están en Planificación).` : '',
    ...avisosCoherencia(coh, edt),
    ind.huerfanoReal ? `${eur(ind.huerfanoReal)} de costes incurridos en actividades que ya no están en Planificación (no suman al AC).` : '',
    ind.realesIncompletos ? `${ind.realesIncompletos} costes incurridos sin importe (tasa sin vigencia en su fecha o no válida).` : '',
    ind.cpi !== null && ind.cpi < 0.95 && ind.vac !== null ? `Al ritmo de coste actual (CPI ${f3(ind.cpi)}) el proyecto acabaría en ${eur(ind.eac)}, ${eur(-ind.vac)} por encima del BAC.` : '',
    ...avisosCompromisos(comp),
    ind.atadoSobreEac ? `El coste atado (AC + comprometido pendiente, ${eur(ind.atado)}) ya supera el EAC (${eur(ind.eac)}).` : '',
    ind.actividades.sinPresupuesto ? `${ind.actividades.sinPresupuesto} de ${ind.actividades.total} actividades sin presupuesto.` : '',
    ind.critica?.es.finPrevisto && ind.es.finPlan && ind.critica.es.finPrevisto > ind.es.finPlan ? `La ruta crítica (${ind.critica.n} ${ind.critica.n === 1 ? 'actividad' : 'actividades'}, SPI(t) ${f3(ind.critica.es.spit)}) acabaría el ${ind.critica.es.finPrevisto}, después del fin planificado (${ind.es.finPlan}).` : '',
    ind.es.p !== null && ind.es.p < 0.9 ? `Factor P ${f3(ind.es.p)}: ${eur(ind.es.adelantado)} del valor ganado se ha conseguido fuera del orden previsto (riesgo de retrabajo).` : '',
    ind.es.finPrevisto && ind.es.finPlan && ind.es.finPrevisto > ind.es.finPlan ? `Al ritmo actual (SPI(t) ${f3(ind.es.spit)}) el fin previsto es el ${ind.es.finPrevisto}, después del planificado (${ind.es.finPlan}).` : ''].filter(Boolean);
}
export function htmlResumen({ ind, edt, cierres, puede, corte, coh = null, comp = null, ambito = '' }) {
  // Ámbito de la curva S y del plazo: todo el proyecto o la rama de un nodo de la EDT
  const cn = ambito ? ind.curvaDe(ambito) : null, pn = cn ? ind.porNodo.get(ambito) : null;
  const vc = cn && pn ? { ...ind, curva: cn.curva, es: cn.es, bac: pn.bac, ev: pn.ev, ac: pn.ac, avanceTecnico: pn.avanceTecnico, avanceEconomico: pn.bac ? Math.round(100 * pn.ev / pn.bac) : null } : ind;
  const opcAmbito = []; const recorrerA = (n, d) => { opcAmbito.push(`<option value="${esc(n.id)}"${n.id === ambito ? ' selected' : ''}>${'\u00a0\u00a0'.repeat(d)}${esc(n.edt)} ${esc(n.nombre)}</option>`); n.hijos.forEach(h => recorrerA(h, d + 1)); };
  edt.raices.forEach(n => recorrerA(n, 0));
  const selAmbito = `<label class="small ambito">Ámbito <select class="inp" id="ambito"><option value="">Todo el proyecto</option>${opcAmbito.join('')}</select></label>`;
  if (edt.estado !== 'ok') return htmlPresupuesto({ edt, totales: null, huer: [], plegados: new Set(), puede });
  const ult = cierres.filter(c => c.mes < corte.slice(0, 7)).at(-1) || null, mesCorte = corte.slice(0, 7);
  const prodUlt = id => ult?.productos?.find(p => p.id === id);
  const yaCerrado = cierres.some(c => c.mes === mesCorte);
  const avisos = avisosCuadro({ ind, edt, coh, comp });
  const maxCat = Math.max(1, ...ind.porCategoria.map(c => c.importe)), cr = ind.ac !== null;
  const crDe = c => ind.porCategoriaReal.find(x => x.categoria === c)?.importe || 0;
  const crCat = c => cr ? `<small>AC ${eur(crDe(c))}</small>` : '';
  const maxBarra = Math.max(maxCat, ...(cr ? ind.porCategoriaReal.map(c => c.importe) : []));
  return `<div id="cuadro">
  <div class="card"><div class="row" style="justify-content:space-between;align-items:flex-end">
    <div><h3 style="margin:0">Control de costes</h3><p class="small muted" style="margin:2px 0 0" id="contra">${ind.lineaBase ? `Contra la línea base <b>«${esc(ind.lineaBase.nombre)}»</b> (Planificación ${esc(ind.lineaBase.fechaPlan || '')}; BAC y fechas congelados)` : 'Contra la planificación actual (sin línea base de coste: fíjala en Presupuesto)'} · PV repartido en días hábiles del calendario de Planificación · EV = BAC × avance de Planificación · AC = costes incurridos hasta el corte</p></div>
    <div class="row"><label class="small" for="corte">Fecha de corte</label><input class="inp" type="date" id="corte" value="${esc(corte)}" style="width:auto">
      <button class="btn sm" id="informe" title="Documento para Dirección: se imprime o se guarda como PDF">Informe para Dirección</button>
      <details class="menu-csv" id="exportar-csv"><summary class="btn sm">Exportar CSV</summary><div class="menu-csv-op">${[['indicadores', 'Indicadores por nodo'], ['meses', 'Por meses'], ['cierres', 'Cierres'], ['subcontratos', 'Subcontratos']].map(([k, t]) => `<button class="btn sm" data-csv="${k}">${t}</button>`).join('')}</div></details>
      ${puede ? `<button class="btn sm" id="guardar-cierre" title="Guarda la foto de los indicadores como cierre de ${esc(mesCorte)}">${yaCerrado ? 'Actualizar' : 'Guardar'} cierre de ${esc(mesCorte)}</button>` : ''}</div></div>
  <div class="kpis" id="kpis">
    ${kpi('bac', ind.lineaBase ? 'Presupuesto hasta la conclusión (BAC, línea base)' : 'Presupuesto hasta la conclusión (BAC)', eur(ind.bac), ind.lineaBase ? (Math.round(ind.bacActual * 100) !== Math.round(ind.bac * 100) ? `presupuesto actual ${eur(ind.bacActual)}` : 'igual al presupuesto actual') : ind.incompleto ? 'incompleto' : `${ind.actividades.conPresupuesto} actividades`, ind.lineaBase && Math.round(ind.bacActual * 100) !== Math.round(ind.bac * 100) ? 'warn' : '')}
    ${kpi('pv', 'Valor planificado (PV)', eur(ind.pv), `${p100(ind.planificado)} del BAC`, '', 'El presupuesto de cada tarea repartido en el tiempo hasta el corte: el avance planificado valorado con el presupuesto de cada tarea')}
    ${kpi('ev', 'Valor ganado (EV)', eur(ind.ev), delta(ind.ev, ult?.ev) || `${p100(ind.avanceEconomico)} del BAC`, '', 'Suma de BAC de cada tarea × su avance técnico en Planificación: el avance técnico valorado con el presupuesto de cada tarea')}
    ${ind.ac === null ? kpi('ac', 'Coste real (AC)', '—', 'sin costes incurridos', 'pend', ind.pendiente) : kpi('ac', 'Coste real (AC)', eur(ind.ac), `variación del coste (CV) = EV − AC: ${eur(ind.cv)} · avance económico (AC / BAC): ${p100(ind.gastado)}`, ind.cv < 0 ? 'fail' : '')}
    ${kpi('sv', 'Variación del cronograma (SV)', eur(ind.sv), 'EV − PV', ind.sv < 0 ? 'fail' : 'ok')}
    ${kpi('spi', 'Índice de desempeño del cronograma (SPI)', f3(ind.spi), `EV / PV${ult ? ` · cierre ${esc(ult.mes)}: ${f3(ult.spi)}` : ''}`, indice(ind.spi))}
    ${ind.ac === null ? kpi('cpi', 'Índice de desempeño del coste (CPI)', '—', 'sin costes incurridos', 'pend', ind.pendiente) : kpi('cpi', 'Índice de desempeño del coste (CPI)', f3(ind.cpi), `EV / AC · ${ind.tcpi === null ? 'el AC ya supera el BAC' : 'TCPI ' + f3(ind.tcpi)}${ult?.cpi != null ? ` · cierre ${esc(ult.mes)}: ${f3(ult.cpi)}` : ''}`, indice(ind.cpi), 'TCPI, índice de desempeño del trabajo por completar = (BAC − EV) / (BAC − AC): eficiencia necesaria en lo que queda para acabar en el BAC')}
    ${ind.ac === null ? kpi('eac', 'Estimación a la conclusión (EAC)', '—', 'sin costes incurridos', 'pend', ind.pendiente) : kpi('eac', 'Estimación a la conclusión (EAC)', eur(ind.eac), ind.vac === null ? 'sin CPI' : `BAC / CPI · ETC (EAC − AC): ${eur(ind.etc)} · VAC (BAC − EAC): ${eur(ind.vac)}`, ind.vac === null ? '' : ind.vac < 0 ? 'fail' : 'ok')}
    ${ind.eacs ? kpi('eac-plan', 'EAC: trabajo restante según presupuesto', eur(ind.eacs.plan), 'AC + (BAC − EV)', '', 'Supone que lo que falta cuesta lo presupuestado: la desviación ya incurrida no se repite') : ''}
    ${ind.eacs ? kpi('eac-cpispit', 'EAC: trabajo restante con CPI y SPI(t)', eur(ind.eacs.cpiSpit), 'AC + (BAC − EV) / (CPI × SPI(t))', ind.eacs.cpiSpit !== null && ind.eacs.cpiSpit > ind.bac ? 'fail' : '', 'Lo que falta, al ritmo de coste y de plazo actuales: el más pesimista cuando se va retrasado y caro') : ''}
    ${kpi('comp-pendiente', 'Comprometido pendiente', eur(ind.comprometidoPendiente), `subcontratos: comprometido ${eur(ind.comprometido)} · facturado ${eur(ind.facturadoSub)}`, '', 'Provisión de la facturación pendiente de los subcontratos comprometidos (no entra en el AC ni en el CPI)')}
    ${kpi('atado', 'Coste atado', eur(ind.atado), ind.atadoSobreEac ? 'por encima del EAC' : 'AC + comprometido pendiente', ind.atadoSobreEac ? 'fail' : '')}
  </div></div>
  <div class="cuadro-2">
    <div class="card" id="curva"><div class="row cab-curva"><h3>Curva S${cn ? ` <span class="muted small">${esc(cn.edt)} ${esc(cn.nombre)}</span>` : ''}</h3>${selAmbito}</div>${curvaSvg(vc)}</div>
    <div class="card" id="es"><h3>Cronograma ganado (earned schedule)${cn ? ` <span class="muted small">${esc(cn.edt)} ${esc(cn.nombre)}</span>` : ''}</h3>
      <div class="kpis kpis-2">
        ${kpi('spit', 'SPI(t) = ES / AT', f3(vc.es.spit), '', indice(vc.es.spit))}
        ${kpi('svt', 'SV(t) = ES − AT', dias(vc.es.svt), '', vc.es.svt < 0 ? 'fail' : vc.es.svt === null ? '' : 'ok')}
        ${kpi('tspit', 'TSPI(t) = (PD − ES) / (PD − AT)', f3(vc.es.tspit), vc.es.tspit === null ? 'pasado el fin planificado' : 'ritmo de plazo necesario para acabar en fecha', vc.es.tspit === null ? '' : vc.es.tspit > 1.1 ? 'fail' : vc.es.tspit > 1 ? 'warn' : 'ok', 'Por encima de 1, hay que ir más rápido que lo planificado para llegar a la fecha')}
        ${kpi('fin-plan', 'Fin planificado', esc(vc.es.finPlan || '—'), `${vc.es.pd} días hábiles`)}
        ${!cn && ind.critica ? kpi('fin-critica', 'Fin previsto (ES, ruta crítica)', esc(ind.critica.es.finPrevisto || '—'), `SPI(t) de la ruta crítica ${f3(ind.critica.es.spit)} · ${ind.critica.n} ${ind.critica.n === 1 ? 'actividad' : 'actividades'}`, ind.critica.es.finPrevisto && vc.es.finPlan && ind.critica.es.finPrevisto > vc.es.finPlan ? 'fail' : '', 'Cronograma ganado solo con las actividades de la ruta crítica de Planificación, medido por duración (días hábiles × avance técnico), no por presupuesto: el proyecto puede ir bien en conjunto con la ruta crítica retrasada') : ''}
        ${kpi('factor-p', 'Factor P (adherencia al plan)', f3(vc.es.p), vc.es.p === null ? 'sin valor ganado' : `adelantado fuera de plan: ${eur(vc.es.adelantado)}`, indice(vc.es.p), 'Parte del valor ganado conseguida donde tocaba según el plan a la fecha del ES (1 = en orden). Lo ganado fuera de orden puede acabar en retrabajo')}
        ${kpi('fin-prev', 'Fin previsto (ES)', esc(vc.es.finPrevisto || '—'), vc.es.at ? `ES ${f3(vc.es.es)} de ${vc.es.at} días transcurridos` : '', vc.es.finPrevisto && vc.es.finPlan && vc.es.finPrevisto > vc.es.finPlan ? 'fail' : '')}
        ${kpi('av-tec', 'Avance técnico (Planificación)', p100(vc.avanceTecnico), 'avance de las tareas')}
        ${kpi('av-plan', 'Avance planificado (tiempo)', p100(vc.avancePlanificado), 'días hábiles transcurridos', vc.avanceTecnico !== null && vc.avancePlanificado !== null && vc.avanceTecnico < vc.avancePlanificado ? 'warn' : '', 'Días hábiles transcurridos al corte sobre los de cada actividad, agregado por duración')}
        ${kpi('pct-completado', 'Porcentaje completado', p100(vc.avanceEconomico), 'EV / BAC')}
        ${kpi('av-eco', 'Avance económico (AC / BAC)', vc.ac === null ? '—' : p100(vc.bac ? Math.round(100 * vc.ac / vc.bac) : null), vc.ac === null ? 'sin costes incurridos' : 'AC / BAC')}
      </div>
      ${avisos.length ? `<ul class="avisos small" id="avisos-cuadro">${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="small muted">Sin avisos.</p>'}</div>
  </div>
  <div class="card"><h3>Por producto</h3><div class="tablewrap"><table class="t" id="productos"><thead><tr><th>Producto</th><th class="num">BAC</th><th class="num">PV</th><th class="num">EV</th><th class="num">SV</th><th class="num">SPI</th>${cr ? '<th class="num">AC</th><th class="num">CPI</th>' : ''}<th class="num">Pendiente</th><th class="num" title="Avance técnico de Planificación">Técnico</th><th class="num" title="Avance planificado por tiempo">Planificado</th><th class="num" title="Porcentaje completado: EV / BAC">Completado</th>${cr ? '<th class="num" title="AC / BAC">Económico</th>' : ''}</tr></thead><tbody>
      ${ind.productos.slice().sort((a, b) => b.bac - a.bac).map(p => `<tr data-producto="${esc(p.id)}"><td><b>${esc(p.nombre)}</b> <span class="muted small mono">${esc(p.edt)}</span>${p.incompleto ? inc(true) : ''}</td><td class="num">${eur(p.bac)}</td><td class="num">${eur(p.pv)}</td><td class="num">${eur(p.ev)}${prodUlt(p.id) ? `<div class="delta small">${p.ev - prodUlt(p.id).ev >= 0 ? '+' : '−'}${eur(Math.abs(p.ev - prodUlt(p.id).ev))}</div>` : ''}</td>
        <td class="num ${p.sv < 0 ? 'fail' : ''}">${eur(p.sv)}</td><td class="num ${indice(p.spi)}">${f3(p.spi)}</td>${cr ? `<td class="num">${eur(p.ac)}</td><td class="num ${indice(p.cpi)}">${f3(p.cpi)}</td>` : ''}<td class="num">${p.comprometidoPendiente ? eur(p.comprometidoPendiente) : '<span class="muted">—</span>'}</td><td class="num">${p100(p.avanceTecnico)}</td><td class="num">${p100(p.avancePlanificado)}</td><td class="num">${p100(p.bac ? Math.round(100 * p.ev / p.bac) : null)}</td>${cr ? `<td class="num">${p100(p.bac ? Math.round(100 * p.ac / p.bac) : null)}</td>` : ''}</tr>`).join('')}
      </tbody></table></div></div>
  <div class="card"><h3>Por categoría</h3><div id="categorias">
      ${ind.porCategoria.map(c => `<div class="barra" data-cat="${esc(c.categoria)}"><span>${esc(c.categoria)}</span><div class="pistas"><div><i style="width:${(100 * c.importe / maxBarra).toFixed(1)}%"></i></div>${cr ? `<div><i class="cr" style="width:${(100 * crDe(c.categoria) / maxBarra).toFixed(1)}%"></i></div>` : ''}</div><b>${eur(c.importe)}${crCat(c.categoria)}</b></div>`).join('') || '<p class="muted small">Sin líneas con importe.</p>'}
  </div></div>
  <div class="card"><h3>Por meses</h3>
    ${ind.meses.length ? `<div class="tablewrap"><table class="t" id="meses"><thead><tr><th>Mes</th><th class="num">PV del mes</th><th class="num">PV acumulado</th><th class="num">AC del mes</th><th class="num">AC acumulado</th></tr></thead><tbody>
      ${ind.meses.map(m => `<tr data-mes="${esc(m.mes)}"${m.mes === corte.slice(0, 7) ? ' class="mes-corte"' : ''}><td><b>${esc(m.mes)}</b></td><td class="num">${eur(m.pv)}</td><td class="num">${eur(m.pvAcum)}</td><td class="num">${m.mes > corte.slice(0, 7) ? '<span class="muted">—</span>' : eur(m.ac)}</td><td class="num">${m.mes > corte.slice(0, 7) ? '<span class="muted">—</span>' : eur(m.acAcum)}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="small muted" id="meses">Sin presupuesto repartido en el tiempo.</p>'}</div>
  <div class="card"><h3>Cierres mensuales</h3>
    ${cierres.length ? `<div class="tablewrap"><table class="t" id="cierres"><thead><tr><th>Mes</th><th>Corte</th><th>Línea base</th><th class="num">BAC</th><th class="num">PV</th><th class="num">EV</th><th class="num">AC</th><th class="num">SPI</th><th class="num">CPI</th><th class="num">Pendiente</th><th class="num">SPI(t)</th><th>Fin previsto</th><th class="num" title="Avance técnico de Planificación">Técnico</th><th class="num">% completado</th></tr></thead><tbody>
      ${cierres.slice().reverse().map(c => `<tr data-mes="${esc(c.mes)}"><td><b>${esc(c.mes)}</b></td><td>${esc(c.corte)}</td><td class="small">${esc(c.lineaBaseNombre || '—')}</td><td class="num">${eur(c.bac)}</td><td class="num">${eur(c.pv)}</td><td class="num">${eur(c.ev)}</td><td class="num">${eur(c.ac ?? null)}</td><td class="num ${indice(c.spi)}">${f3(c.spi)}</td><td class="num ${indice(c.cpi)}">${f3(c.cpi ?? null)}</td><td class="num">${c.comprometidoPendiente == null ? '<span class="muted">—</span>' : eur(c.comprometidoPendiente)}</td><td class="num ${indice(c.spit)}">${f3(c.spit)}</td><td>${esc(c.finPrevisto || '—')}</td><td class="num">${p100(c.avanceTecnico)}</td><td class="num">${p100(c.avanceEconomico)}</td></tr>`).join('')}
    </tbody></table></div>` : `<p class="small muted" id="cierres">Todavía no hay cierres. ${puede ? 'Guarda el cierre del mes con la fecha de corte a fin de mes para ver la tendencia.' : ''}</p>`}</div>
</div>`;
}

// ---------------------------------------------------------------- Informe para Dirección
/* Documento para imprimir o guardar como PDF desde el navegador, a la fecha de corte del Resumen. */
export function htmlInforme({ ind, comp, cierres, proyecto, corte, avisos, emitido }) {
  const t = (id, titulo, cuerpo) => `<section id="${id}" class="inf-sec"><h2>${titulo}</h2>${cuerpo}</section>`;
  const tabla = (cab, filas, attrs = '') => `<table class="t inf-t"${attrs}><thead><tr>${cab.map(([c, n]) => `<th${n ? ' class="num"' : ''}>${c}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table>`;
  const cr = ind.ac !== null, k = (et, v, sub = '') => `<div class="inf-kpi"><span>${et}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const ultimos = cierres.slice(-6).reverse();
  return `<div class="no-imprimir inf-barra row"><button class="btn primary" id="imprimir">Imprimir / PDF</button><button class="btn" id="volver">Volver al Resumen</button>
    <span class="small muted">En el diálogo de impresión, elige «Guardar como PDF».</span></div>
  <article id="doc-informe">
  ${t('inf-cabecera', 'Informe de costes para Dirección', `<p class="inf-proy"><b>${esc(proyecto.nombre || 'Proyecto')}</b>${proyecto.codigo ? ` <span class="mono">${esc(proyecto.codigo)}</span>` : ''}</p>
    <p class="small">Fecha de corte <b>${esc(corte)}</b> · ${ind.lineaBase ? `Línea base de coste <b>«${esc(ind.lineaBase.nombre)}»</b>` : 'Sin línea base de coste (contra la planificación actual)'} · Emitido el ${esc(emitido)}</p>`)}
  ${t('inf-kpis', 'Indicadores', `<div class="inf-kpis">${[k('Presupuesto hasta la conclusión (BAC)', eur(ind.bac)), k('Valor planificado (PV)', eur(ind.pv)), k('Valor ganado (EV)', eur(ind.ev)), k('Coste real (AC)', cr ? eur(ind.ac) : '—', cr ? `avance económico (AC / BAC) ${p100(ind.gastado)}` : 'sin costes incurridos'),
      k('Comprometido pendiente', eur(ind.comprometidoPendiente)), k('Coste atado', eur(ind.atado), 'AC + comprometido pendiente'), k('Índice de desempeño del coste (CPI)', f3(ind.cpi)), k('Índice de desempeño del cronograma (SPI)', f3(ind.spi)),
      k('Estimación a la conclusión (EAC)', cr ? eur(ind.eac) : '—', 'BAC / CPI'), k('Estimación hasta la conclusión (ETC)', cr ? eur(ind.etc) : '—', 'EAC − AC'), k('Variación a la conclusión (VAC)', cr ? eur(ind.vac) : '—', 'BAC − EAC'), ...(ind.eacs ? [k('EAC: trabajo restante según presupuesto', eur(ind.eacs.plan), 'AC + (BAC − EV)'), k('EAC: trabajo restante con CPI y SPI(t)', eur(ind.eacs.cpiSpit), 'AC + (BAC − EV) / (CPI × SPI(t))')] : []), k('SPI(t)', f3(ind.es.spit)), k('TSPI(t)', f3(ind.es.tspit), 'necesario para acabar en fecha'), k('Avance técnico (Planificación)', p100(ind.avanceTecnico)), k('Avance planificado (tiempo)', p100(ind.avancePlanificado)), k('Porcentaje completado', p100(ind.avanceEconomico), 'EV / BAC'), ...(ind.critica ? [k('Fin previsto (ruta crítica)', esc(ind.critica.es.finPrevisto || '—'), `SPI(t) ${f3(ind.critica.es.spit)}`)] : []), k('Factor P', f3(ind.es.p), 'adherencia al plan'), k('Fin previsto', esc(ind.es.finPrevisto || '—'), ind.es.finPlan ? `planificado ${esc(ind.es.finPlan)}` : '')].join('')}</div>`)}
  ${t('inf-curva', 'Curva S', curvaSvg(ind))}
  ${t('inf-productos', 'Por producto', tabla([['Producto'], ['BAC', 1], ['EV', 1], ['AC', 1], ['CPI', 1], ['Pendiente', 1]],
      ind.productos.slice().sort((a, b) => b.bac - a.bac).map(p => `<tr><td>${esc(p.nombre)} <span class="muted mono small">${esc(p.edt)}</span></td><td class="num">${eur(p.bac)}</td><td class="num">${eur(p.ev)}</td><td class="num">${cr ? eur(p.ac) : '—'}</td><td class="num">${f3(p.cpi)}</td><td class="num">${eur(p.comprometidoPendiente || 0)}</td></tr>`)))}
  ${t('inf-meses', 'Por meses', ind.meses.length ? tabla([['Mes'], ['PV del mes', 1], ['PV acumulado', 1], ['AC del mes', 1], ['AC acumulado', 1]],
      ind.meses.map(m => `<tr><td>${esc(m.mes)}</td><td class="num">${eur(m.pv)}</td><td class="num">${eur(m.pvAcum)}</td><td class="num">${m.mes > corte.slice(0, 7) ? '—' : eur(m.ac)}</td><td class="num">${m.mes > corte.slice(0, 7) ? '—' : eur(m.acAcum)}</td></tr>`)) : '<p class="small muted">Sin presupuesto repartido en el tiempo.</p>')}
  ${t('inf-subcontratos', 'Subcontratos', comp.filas.length ? tabla([['Pedido'], ['Paquete'], ['Proveedor'], ['Estado'], ['Comprometido', 1], ['Facturado', 1], ['Pendiente', 1]],
      [...comp.filas.map(f => `<tr><td class="mono">${esc(f.po || '—')}</td><td>${esc(f.nombre)}</td><td>${esc(f.proveedor || '—')}</td><td>${f.cerrado ? 'Finalizado' : esc(f.estado || '—')}</td><td class="num">${eur(f.comprometido)}</td><td class="num">${eur(f.facturado)}</td><td class="num">${eur(f.pendiente)}</td></tr>`),
        `<tr class="inf-total"><td colspan="4"><b>Total</b></td><td class="num"><b>${eur(comp.total.comprometido)}</b></td><td class="num"><b>${eur(comp.total.facturado)}</b></td><td class="num"><b>${eur(comp.total.pendiente)}</b></td></tr>`]) : '<p class="small muted">Sin subcontratos.</p>')}
  ${t('inf-cierres', 'Últimos cierres y avisos', (ultimos.length ? tabla([['Mes'], ['BAC', 1], ['EV', 1], ['AC', 1], ['CPI', 1], ['SPI', 1], ['Pendiente', 1], ['Fin previsto']],
      ultimos.map(c => `<tr data-mes="${esc(c.mes)}"><td>${esc(c.mes)}</td><td class="num">${eur(c.bac)}</td><td class="num">${eur(c.ev)}</td><td class="num">${eur(c.ac ?? null)}</td><td class="num">${f3(c.cpi ?? null)}</td><td class="num">${f3(c.spi)}</td><td class="num">${c.comprometidoPendiente == null ? '—' : eur(c.comprometidoPendiente)}</td><td>${esc(c.finPrevisto || '—')}</td></tr>`)) : '<p class="small muted">Todavía no hay cierres.</p>')
      + (avisos.length ? `<ul class="avisos small">${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="small muted">Sin avisos.</p>'))}
  </article>`;
}

// ---------------------------------------------------------------- Subcontratos (compromisos)
/* Avisos de los compromisos de subcontratos (los usan el Resumen y la vista Subcontratos). */
export function avisosCompromisos(comp) {
  if (!comp) return [];
  const a = comp.avisos, n = (k, uno, varios) => k === 1 ? uno : varios;
  return [
    a.sinComprometer.length ? `${n(a.sinComprometer.length, 'Un subcontrato adjudicado', `${a.sinComprometer.length} subcontratos adjudicados`)} sin coste comprometido: ${a.sinComprometer.map(s => s.po).join(', ')}.` : '',
    a.poDesconocido.length ? `${n(a.poDesconocido.length, 'Una factura lleva', `${a.poDesconocido.length} facturas llevan`)} un pedido que no está en Planificación: ${[...new Set(a.poDesconocido.map(r => r.po))].join(', ')}.` : '',
    a.fueraDePaquete.length ? `${n(a.fueraDePaquete.length, 'Una factura de subcontrato está', `${a.fueraDePaquete.length} facturas de subcontrato están`)} en una actividad que no es de su paquete.` : '',
    a.facturadoSinFinalizar.length ? `${n(a.facturadoSinFinalizar.length, 'Un subcontrato está', `${a.facturadoSinFinalizar.length} subcontratos están`)} como Facturado en Planificación y sin finalizar aquí: ${a.facturadoSinFinalizar.map(s => s.po).join(', ')}.` : '',
    a.huerfanos.length ? `${n(a.huerfanos.length, 'Un compromiso es', `${a.huerfanos.length} compromisos son`)} de subcontratos que ya no están en Planificación: ${a.huerfanos.map(f => f.po).join(', ')}.` : '',
    a.finalizadoSinFacturado.length ? `${n(a.finalizadoSinFacturado.length, 'Un subcontrato finalizado ya no está', `${a.finalizadoSinFacturado.length} subcontratos finalizados ya no están`)} como Facturado en Planificación: ${a.finalizadoSinFacturado.map(s => s.po).join(', ')}.` : ''].filter(Boolean);
}
export function htmlSubcontratos({ comp, puede, esAdmin, editando = null, hoy, corte = null }) {
  const filas = comp.filas.map(f => {
    const comprometido = f.comprometidoEl !== null, cerrado = !!f.cerrado;
    const acc = [
      puede && f.po && !cerrado && !f.huerfano ? `<button class="btn sm" data-comprometer="${esc(f.id)}">${comprometido ? 'Corregir' : 'Comprometer'}</button>` : '',
      puede && comprometido && !cerrado ? `<button class="btn sm" data-finalizar="${esc(f.id)}"${f.estado === 'Facturado' ? '' : ' disabled title="Solo cuando Planificación lo marque como Facturado"'}>Finalizar</button>` : '',
      cerrado ? `<span class="small ok-txt">Finalizado ${esc(f.cerrado.fecha)}</span>` : '',
      cerrado && esAdmin ? `<button class="btn sm" data-reabrir="${esc(f.id)}">Reabrir</button>` : '',
      f.huerfano && esAdmin ? `<button class="btn sm" data-quitar="${esc(f.id)}" title="Ya no está en Planificación: deja de contar su pendiente">Quitar</button>` : ''].filter(Boolean).join(' ');
    const fact = f.facturas.length ? `<details class="small"><summary>${f.facturas.length} ${f.facturas.length === 1 ? 'factura' : 'facturas'}</summary><ul>${f.facturas.map(r => `<li>${esc(r.fecha)} · ${esc(r.concepto || r.ref || '')} · ${eur(r.importe)}</li>`).join('')}</ul></details>` : '';
    const form = editando === f.id ? `<tr class="edicion"><td colspan="8"><form id="f-comprometer" data-sub="${esc(f.id)}" class="row">
        <label class="small">Importe comprometido (€)<input class="inp" type="number" id="c-importe" min="0" step="0.01" value="${esc(f.comprometidoEl ?? '')}" required></label>
        <label class="small">Fecha<input class="inp" type="date" id="c-fecha" value="${esc(f.fecha || hoy)}" required></label>
        <button class="btn primary sm" type="submit">Comprometer</button> <button class="btn sm" type="button" id="c-cancelar">Cancelar</button></form></td></tr>` : '';
    return `<tr data-sub="${esc(f.id)}"${f.huerfano ? ' class="baja"' : ''}><td class="mono">${f.po ? esc(f.po) : '<span class="muted">sin pedido</span>'}</td><td><b>${esc(f.nombre)}</b>${fact}</td><td>${esc(f.proveedor || '—')}</td>
      <td>${f.huerfano ? '<span class="incompleto">ya no está en Planificación</span>' : esc(f.estado)}</td><td class="num">${comprometido ? eur(f.comprometidoEl) + (corte && f.fecha > corte ? `<br><span class="small muted">desde ${esc(f.fecha)}, posterior al corte: no suma</span>` : '') : '<span class="muted">—</span>'}</td><td class="num">${eur(f.facturado)}</td>
      <td class="num">${eur(f.pendiente)}${f.exceso ? `<div class="small aviso">${eur(f.exceso)} por encima</div>` : ''}</td><td>${acc}</td></tr>${form}`;
  }).join('');
  const av = avisosCompromisos(comp);
  return `<div class="card"><h3>Subcontratos</h3>
    <p class="small muted">Los gestiona Planificación (paquete, proveedor, estado y número de pedido). Aquí se compromete su coste: una provisión de la facturación que llegará. Las facturas (en Incurridos, con su pedido) la van rebajando; al finalizar, lo pendiente pasa a cero. Solo se finaliza cuando Planificación lo marca como Facturado.</p>
    ${comp.filas.length ? `<div class="tablewrap"><table class="t" id="subcontratos"><thead><tr><th>Pedido</th><th>Paquete</th><th>Proveedor</th><th>Estado</th><th class="num">Comprometido</th><th class="num">Facturado</th><th class="num">Pendiente</th><th></th></tr></thead><tbody>${filas}</tbody>
      <tfoot><tr><td colspan="4"><b>Total</b></td><td class="num"><b>${eur(comp.total.comprometido)}</b></td><td class="num"><b>${eur(comp.total.facturado)}</b></td><td class="num"><b>${eur(comp.total.pendiente)}</b></td><td></td></tr></tfoot></table></div>`
      : '<p class="small muted" id="subcontratos">Planificación no tiene subcontratos. Se crean allí, en Subcontratación.</p>'}
    ${av.length ? `<ul class="avisos small" id="avisos-sub">${av.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}</div>`;
}

// ---------------------------------------------------------------- Incurridos (costes reales)
const MAX_FILAS = 400;
export function htmlReales({ cr, edt, tarifas, puede, revision, filtro, hoy, pos = [] }) {
  const acts = [...edt.porActividad.values()].sort((a, b) => a.edt.localeCompare(b.edt, 'es', { numeric: true }));
  const nombre = id => { const a = edt.porActividad.get(id); return a ? `<span class="mono">${esc(a.edt)}</span> ${esc(a.nombre)}` : `<span class="mono">${esc(id)}</span> <span class="incompleto" title="Ya no está en Planificación: no suma al AC">huérfano</span>`; };
  const meses = [...new Set(cr.lineas.map(l => l.fecha.slice(0, 7)))].sort().reverse();
  const todas = cr.lineas.filter(l => !filtro || l.fecha.startsWith(filtro)).sort((a, b) => b.fecha.localeCompare(a.fecha) || a.actividad.localeCompare(b.actividad));
  const filas = todas.slice(0, MAX_FILAS).map(l => `<tr data-real="${esc(l.id)}"><td>${esc(l.fecha)}</td><td>${nombre(l.actividad)}</td><td>${esc(l.categoria)}</td><td>${esc(l.concepto)}</td>
    <td>${l.tipo === 'horas' ? `${esc(String(l.horas).replace('.', ','))} h × <span class="mono">${esc(l.tarifa)}</span>` : '—'}</td>
    <td class="num">${eur(l.importe)}${l.incidencia ? `<div class="small aviso">${esc(l.incidencia)}</div>` : ''}</td><td class="small mono">${esc(l.ref || '')}${l.po ? `<div class="muted">PO ${esc(l.po)}</div>` : ''}</td><td class="small muted">${l.origen === 'csv' ? 'CSV' : 'a mano'}</td>
    <td>${puede ? `<button class="btn sm" data-borrar-real="${esc(l.id)}" aria-label="Borrar el coste del ${esc(l.fecha)}">✕</button>` : ''}</td></tr>`).join('');
  const suma = todas.reduce((s, l) => s + Math.round((l.importe || 0) * 100), 0) / 100;
  const codigos = [...new Set(tarifas.filter(t => t.unidad !== 'unidad').map(t => t.codigo))];
  const form = puede ? `<div class="card" id="nuevo-real-card"><h3>Anotar un coste incurrido</h3>
    <p class="small muted">Horas de un parte (se valoran con la tasa vigente ese día) o un importe (factura de material, subcontratación, viajes…).</p>
    <form id="nuevo-real" class="form-real">
      <label>Fecha<input class="inp" type="date" id="r-fecha" value="${esc(hoy)}" required></label>
      <label class="ancho">Actividad<select class="inp" id="r-actividad" required><option value="">Elige la actividad…</option>${acts.map(a => `<option value="${esc(a.id)}">${esc(a.edt)} · ${esc(a.nombre)}</option>`).join('')}</select></label>
      <label>Tipo<select class="inp" id="r-tipo"><option value="horas">Horas × tasa</option><option value="importe">Importe</option></select></label>
      <label>Categoría<select class="inp" id="r-categoria">${CATEGORIAS.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
      <label class="solo-horas">Tasa<select class="inp" id="r-tarifa"><option value="">—</option>${codigos.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
      <label class="solo-horas">Horas<input class="inp" type="number" id="r-horas" min="0" step="0.25"></label>
      <label class="solo-importe" hidden>Importe (€)<input class="inp" type="number" id="r-importe" step="0.01"></label>
      <label class="ancho">Concepto<input class="inp" id="r-concepto"></label>
      <label>Referencia<input class="inp" id="r-ref" placeholder="factura, parte…"></label>
      <label>Pedido (PO)<select class="inp" id="r-po" title="Si es una factura de un subcontrato, su número de pedido"><option value="">—</option>${pos.map(p => `<option>${esc(p)}</option>`).join('')}</select></label>
      <div><button class="btn primary" type="submit">Anotar</button></div>
    </form></div>` : '';
  const csv = puede ? `<div class="card" id="carga-reales"><h3>Cargar costes incurridos de un CSV</h3>
    <p class="small muted">Por ejemplo, la exportación de contabilidad o de partes de horas. Separador «;». Cabecera: <span class="mono">${esc(CABECERA_REALES)}</span>. Tipo: horas o importe (vacío: horas si solo hay horas). Categoría: ${CATEGORIAS.join(', ')}. Actividad: el identificador de Planificación. Al volver a cargar, una fila con la misma referencia sustituye a la anterior y las filas sin referencia idénticas a otra ya anotada no se duplican.</p>
    <div class="row"><input type="file" id="reales-fichero" accept=".csv,text/csv" aria-label="Fichero CSV de costes incurridos"></div>
    <textarea class="inp mono" id="reales-texto" rows="6" aria-label="Contenido CSV de costes incurridos" placeholder="${esc(CABECERA_REALES)}"></textarea>
    <div class="row"><button class="btn" id="reales-revisar">Revisar</button></div>${revision ? htmlRevisionReales(revision) : ''}</div>` : '';
  return `<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-end"><div><h3 style="margin:0">Costes incurridos</h3>
      <p class="small muted" style="margin:2px 0 0">El coste real (AC) del cuadro resumen es la suma de lo anotado hasta la fecha de corte en actividades de la EDT.</p></div>
      <div class="kpi" id="cr-total">Incurrido <b>${eur(cr.total)}</b></div></div>
    <div class="row" style="margin-top:8px"><label class="small" for="filtro-mes">Mes</label><select class="inp" id="filtro-mes" style="width:auto"><option value="">Todos</option>${meses.map(m => `<option${m === filtro ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>
      <span class="small muted">${todas.length} apuntes · ${eur(suma)}${todas.length > MAX_FILAS ? ` · se muestran los ${MAX_FILAS} más recientes` : ''}</span></div>
    <div class="tablewrap"><table class="t" id="reales"><thead><tr><th>Fecha</th><th>Actividad</th><th>Categoría</th><th>Concepto</th><th>Cantidad</th><th class="num">Importe</th><th>Ref.</th><th>Origen</th><th></th></tr></thead>
    <tbody>${filas || `<tr><td colspan="9" class="muted">Todavía no hay costes incurridos${puede ? ': anótalos abajo o cárgalos de un CSV' : ''}.</td></tr>`}</tbody></table></div></div>
    ${form}${csv}`;
}
function htmlRevisionReales(r) {
  const lista = xs => xs.length ? `<ul class="small incidencias">${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const listos = r.nuevos + r.sustituidos;
  return `<div id="revision-reales" style="margin-top:10px"><p><b>${r.nuevos}</b> costes nuevos y <b>${r.sustituidos}</b> que sustituyen a otros con la misma referencia${r.repetidos ? `; ${r.repetidos} filas repetidas no se cargan` : ''}.</p>
    ${lista(r.incidencias.map(i => `Fila ${i.fila}: ${i.texto}`))}${lista(r.sinActividad.length ? [`Actividades que no están en Planificación (se cargan como huérfanas): ${r.sinActividad.join(', ')}`] : [])}
    ${listos ? '<button class="btn primary" id="reales-aplicar">Aplicar</button>' : ''} <button class="btn" id="reales-descartar">Descartar</button></div>`;
}

// ---------------------------------------------------------------- Línea base de coste (en Presupuesto)
const nombreAct = (edt, id) => { const a = edt.porActividad.get(id); return a ? `${a.edt} ${a.nombre}` : id; };
/* Avisos de coherencia entre la línea base de coste, el presupuesto actual y Planificación. */
export function avisosCoherencia(coh, edt) {
  if (!coh) return [];
  const acts = n => n === 1 ? '1 actividad' : `${n} actividades`;
  const lista = xs => xs.slice(0, 4).map(x => nombreAct(edt, x.id)).join(', ') + (xs.length > 4 ? ` y ${xs.length - 4} más` : '');
  return [
    coh.cambiadas.length ? `Presupuesto cambiado desde la línea base en ${acts(coh.cambiadas.length)} (${lista(coh.cambiadas)}): el cuadro sigue midiendo con el BAC congelado.` : '',
    coh.nuevas.length ? `Alcance sin línea base: ${coh.nuevas.length === 1 ? '1 actividad con presupuesto que no estaba' : `${coh.nuevas.length} actividades con presupuesto que no estaban`} (${lista(coh.nuevas)}; ${eur(coh.nuevas.reduce((s, x) => s + x.bac, 0))}) ${coh.nuevas.length === 1 ? 'no cuenta' : 'no cuentan'} en PV ni EV. Guarda una línea base nueva en Planificación y fíjala aquí.` : '',
    coh.eliminadas.length ? `${coh.eliminadas.length === 1 ? '1 actividad de la línea base ya no está' : `${coh.eliminadas.length} actividades de la línea base ya no están`} en Planificación (${lista(coh.eliminadas)}): ${coh.eliminadas.length === 1 ? 'sigue' : 'siguen'} en el PV con EV 0.` : '',
    coh.planBorrada ? 'Planificación ya no tiene esta línea base (se borró allí): Costes conserva su copia de las fechas, pero el Gantt ya no puede compararse con ella.' : ''].filter(Boolean);
}
export function htmlLineasBase({ lbs, activa, planLbs, coh, edt, puede, puedeBorrar }) {
  const libres = planLbs.filter(p => !lbs.some(l => l.id === p.id));
  const filas = lbs.slice().sort((a, b) => (b.fijada || '').localeCompare(a.fijada || '')).map(l => `<tr data-lb="${esc(l.id)}"${l.id === activa ? ' class="activa"' : ''}>
    <td><b>${esc(l.nombre)}</b>${l.id === activa ? ' <span class="chip-lb">la que mide el cuadro</span>' : ''}</td><td>${esc(l.fechaPlan || '—')}${l.porPlan ? ` · ${esc(l.porPlan)}` : ''}</td>
    <td>${esc((l.fijada || '').slice(0, 10))} · ${esc(l.por || '')}</td><td class="num">${eur(l.bac)}</td><td class="num">${Object.keys(l.actividades || {}).length}</td>
    <td>${puede ? `${l.id === activa ? `<button class="btn sm" data-usar-lb="">Medir sin línea base</button>` : `<button class="btn sm" data-usar-lb="${esc(l.id)}">Medir con esta</button>`}${puedeBorrar ? ` <button class="btn sm" data-borrar-lb="${esc(l.id)}" aria-label="Borrar la línea base ${esc(l.nombre)}">✕</button>` : ''}` : ''}</td></tr>`).join('');
  const av = avisosCoherencia(coh, edt);
  return `<div class="card" id="lineas-base"><h3>Línea base de coste</h3>
    <p class="small muted">Para que costes y planificación midan lo mismo, la línea base de coste se fija sobre una <b>línea base de Planificación</b> (sus fechas y tramos, con el mismo nombre) y congela el presupuesto de cada actividad en ese momento. El cuadro resumen mide el PV y el EV contra ella. La fijan el Administrador o el Responsable; borrarla, solo el Administrador.</p>
    ${lbs.length ? `<div class="tablewrap"><table class="t" id="tabla-lb"><thead><tr><th>Línea base</th><th>Planificación</th><th>Fijada</th><th class="num">BAC</th><th class="num">Actividades</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>` : '<p class="small" id="sin-lb">Todavía no hay línea base de coste: el cuadro mide contra la planificación y el presupuesto actuales.</p>'}
    ${av.length ? `<ul class="avisos small" id="coherencia">${av.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : activa ? '<p class="small ok-txt" id="coherencia">Coherente: el presupuesto y las actividades coinciden con la línea base.</p>' : ''}
    ${puede ? (libres.length ? `<div class="row"><select class="inp" id="lb-plan" aria-label="Línea base de Planificación" style="width:auto">${libres.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)} · ${esc(p.fecha || '')}</option>`).join('')}</select>
        <button class="btn primary" id="fijar-lb">Fijar línea base de coste</button></div>`
      : `<p class="small muted" id="lb-guia">${planLbs.length ? 'Todas las líneas base de Planificación ya están fijadas. ' : ''}Para una nueva, guarda primero una línea base en Planificación (Planificación › Línea base › Guardar…) y vuelve aquí. <a href="../planificacion/index.html">Abrir Planificación</a></p>`) : ''}
  </div>`;
}
