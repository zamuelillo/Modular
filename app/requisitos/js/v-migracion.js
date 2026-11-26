/* Migración desde la carpeta compartida: análisis, opciones, informe de discrepancias y publicación. */
import * as M from './modelo.js';
import { recolectar, leerOrigenes, opcionesPorDefecto, planificar, aplicarMigracion, informeCSV, informeAgrupado } from './migracion.js';
import { unir } from './sync.js';
import { esc, toast, confirmar, opciones, descargar } from './ui.js';
import { sembrarOrigenVertice } from './demo.js';

const S = { origen: '', O: null, op: null, plan: null, leyendo: false };

export function vistaMigracion(main, C) {
  const d = C.d, admin = C.puede('admin');
  if (!S.origen) S.origen = C.escritorio ? '' : 'demo/vertice-datos';
  if (S.O) S.plan = planificar(S.O, d, S.op, C.ident.cuenta);
  const p = S.plan, inf = p?.informe;
  main.innerHTML = `<div class="view"><h2>Migración desde la carpeta compartida</h2>
    <p class="muted">Lee una <b>copia</b> de los datos existentes (Vértice: <span class="mono">vertice/proyectos/…</span>; Redactor: ficheros <span class="mono">.md</span> o su copia JSON). El origen no se modifica. Antes de publicar se muestra qué se migrará y un informe de discrepancias.</p>
    <div class="card"><h3>1 · Origen</h3><div class="row"><input class="inp grow mono" id="orig" value="${esc(S.origen)}" placeholder="Carpeta con los datos actuales">${C.escritorio ? '<button class="btn" id="elegir">Elegir…</button>' : '<button class="btn" id="ejemplo">Crear datos de ejemplo</button>'}<button class="btn primary" id="analizar" ${S.leyendo ? 'disabled' : ''}>${S.leyendo ? 'Leyendo…' : 'Analizar'}</button></div>
      ${S.O ? `<p class="muted small">Fuentes: ${esc([...S.O.fuentes].join(', ') || 'ninguna reconocida')} · ${S.O.requisitos.length} requisitos · ${S.O.actividades.length} actividades · ${S.O.subsistemas.size} sistemas · ${S.O.ignorados.length} ficheros ignorados</p>` : ''}</div>
    ${S.O ? `<div class="card"><h3>2 · Correspondencias y reglas</h3>
      <div class="grid4">${Object.keys(S.op.niveles).map(k => `<label class="f"><span>Nivel ${esc(k)} →</span><select class="inp" data-nv="${esc(k)}">${opciones([...M.NIVELES, ['', 'No migrar']], S.op.niveles[k])}</select></label>`).join('')}</div>
      <div class="grid3" style="margin-top:10px"><label class="f"><span>Estado de los requisitos activos</span><select class="inp" id="oest">${opciones(['En progreso', 'Propuesto'], S.op.estadoActivo)}</select></label>
        <label class="f"><span>Tipo por defecto</span><select class="inp" id="otipo">${opciones(d.config.tipos.map(t => [t.codigo, t.nombre]), S.op.tipoPorDefecto, 'Ninguno (se informa)')}</select></label>
        <label class="f"><span>Entornos que son simulación</span><input class="inp" id="osim" value="${esc(S.op.entornosSimulacion)}"></label></div>
      <div class="row" style="margin-top:8px"><label class="tog"><input type="checkbox" id="oS" ${S.op.sSignificaSimulacion ? 'checked' : ''}> En el origen, el método «S» significa Simulación (si no, es ambiguo y no se migra)</label>
        <label class="tog"><input type="checkbox" id="osob" ${S.op.sobrescribir ? 'checked' : ''}> Sustituir requisitos que ya existen en el almacén</label></div>
      <p class="muted small">Simulación pasa a Análisis con MOC 8 solo cuando se identifica sin ambigüedad. S queda reservada para Similaridad. Las decisiones previas no se migran: los requisitos entran sin aprobación y siguen el flujo de estados.</p></div>
    <div class="card"><h3>3 · Vista previa e informe<span class="sp"></span><button class="btn sm" id="csv">Descargar informe (CSV)</button></h3>
      <div class="kpis"><div class="kpi"><b>${inf.resumen.requisitos}</b><span>requisitos a migrar de ${inf.resumen.leidos}</span></div><div class="kpi"><b>${inf.resumen.sistemas}</b><span>sistemas nuevos</span></div><div class="kpi"><b>${inf.resumen.planesVV}</b><span>planes VV</span></div>
        <div class="kpi"><b>${inf.resumen.relaciones}</b><span>relaciones</span></div><div class="kpi"><b>${inf.resumen.simulacionAMOC8}</b><span>Simulación → MOC 8</span></div>
        <div class="kpi" style="--c:var(--fail)"><b>${inf.resumen.errores}</b><span>errores (no se migran)</span></div><div class="kpi" style="--c:var(--warn)"><b>${inf.resumen.avisos}</b><span>avisos</span></div></div>
      ${informeAgrupado(inf).map(g => `<details ${g.nivel === 'error' ? 'open' : ''} style="margin:4px 0"><summary><b style="color:${g.nivel === 'error' ? 'var(--fail)' : g.nivel === 'aviso' ? 'var(--warn)' : 'var(--muted)'}">${esc(g.nivel)}</b> · ${esc(g.tipo)} <span class="muted">(${g.items.length})</span></summary>
        <table class="t small">${g.items.slice(0, 300).map(x => `<tr><td class="mono">${esc(x.id)}</td><td>${esc(x.msg)}</td><td class="muted mono">${esc(x.fichero)}</td></tr>`).join('')}</table>${g.items.length > 300 ? `<p class="muted small">… y ${g.items.length - 300} más (en el CSV)</p>` : ''}</details>`).join('')}</div>
    <div class="card"><h3>4 · Migrar</h3>${admin ? `<p class="muted small" style="margin-top:0">Se publica como una revisión nueva del almacén, con una entrada «migración» en el registro, y el informe se guarda en <span class="mono">informes/</span> junto al almacén. Hay copia de la revisión anterior en el historial.</p>
      <button class="btn primary" id="migrar" ${inf.resumen.requisitos + inf.resumen.sistemas ? '' : 'disabled'}>Migrar ${inf.resumen.requisitos} requisitos</button>` : '<p class="muted">Solo un administrador puede publicar la migración.</p>'}</div>` : ''}</div>`;
  const $ = s => main.querySelector(s);
  $('#orig').oninput = e => S.origen = e.target.value.trim();
  const el = $('#elegir'); if (el) el.onclick = async () => { const r = await C.io.elegirCarpeta(); if (r) { S.origen = r; C.render(); } };
  const ej = $('#ejemplo'); if (ej) ej.onclick = async () => { await sembrarOrigenVertice(C.io, S.origen || 'demo/vertice-datos'); toast('Datos de ejemplo creados en ' + (S.origen || 'demo/vertice-datos')); };
  $('#analizar').onclick = async () => {
    if (!S.origen) return toast('Indica la carpeta de origen', 'err');
    S.leyendo = true; C.render();
    try { const fs = await recolectar(C.io, S.origen); S.O = leerOrigenes(fs); S.op = opcionesPorDefecto(S.O); if (!S.O.requisitos.length) toast('No se han encontrado requisitos en esa carpeta', 'err'); }
    catch (e) { toast(e.message, 'err'); }
    S.leyendo = false; C.render();
  };
  if (!S.O) return;
  main.querySelectorAll('[data-nv]').forEach(s => s.onchange = () => { S.op.niveles[s.dataset.nv] = s.value; C.render(); });
  $('#oest').onchange = e => { S.op.estadoActivo = e.target.value; C.render(); };
  $('#otipo').onchange = e => { S.op.tipoPorDefecto = e.target.value; C.render(); };
  $('#osim').onchange = e => { S.op.entornosSimulacion = e.target.value; C.render(); };
  $('#oS').onchange = e => { S.op.sSignificaSimulacion = e.target.checked; C.render(); };
  $('#osob').onchange = e => { S.op.sobrescribir = e.target.checked; C.render(); };
  $('#csv').onclick = () => descargar(C.io, `informe-migracion-${new Date().toISOString().slice(0, 10)}.csv`, informeCSV(p.informe), 'text/csv');
  const mg = $('#migrar'); if (mg) mg.onclick = async () => {
    if (C.sync.pendientes.length) return toast('Publica o resuelve antes tus cambios pendientes', 'err');
    const ok = await confirmar('Migrar', `Se publicarán ${inf.resumen.requisitos} requisitos, ${inf.resumen.sistemas} sistemas, ${inf.resumen.planesVV} planes VV y ${inf.resumen.relaciones} relaciones como revisión r${C.sync.oficial.revision + 1}. Hay ${inf.resumen.errores} errores y ${inf.resumen.avisos} avisos en el informe.`, { boton: 'Migrar' });
    if (!ok) return;
    try {
      const nombre = `informe-migracion-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
      await C.io.escribir(unir(C.sync.carpeta, 'informes', nombre), informeCSV(p.informe));
      const { out } = planificar(S.O, C.sync.oficial, S.op, C.ident.cuenta);
      await C.sync.publicarDocumento(async doc => aplicarMigracion(doc, out), { tipo: 'migracion', detalle: `Migración desde ${S.origen}: ${p.informe.resumen.requisitos} requisitos (informe ${nombre})`, resumen: p.informe.resumen });
      toast('Migración publicada'); S.O = null; S.plan = null; C.irA('requisitos');
    } catch (e) { toast(e.message, 'err'); }
  };
}
