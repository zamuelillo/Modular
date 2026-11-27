import { exponer } from './global.js';
import * as __este from './13-ensayos.js';
import {
  LVL_TEST, TIPO_ACT, tipoOf, // 00-config.js
  C, S, // 02-estado.js
  esc, fdate, pl, tchip, // 03-utilidades.js
  progress, // 04-motor.js
  filterBar, listChunk, testMatch, // 08-indices.js
} from './vv.js';
exponer(__este);
/* ---------- Actividades de verificación ---------- */
export function viewEnsayos(){
  const items=S.ensayos.filter(testMatch);
  const row=t=>{const ct=C.test[t.id], e=ct.exec, p=e?progress(e):0, ty=tipoOf(t);
    const vh=e?(ct.valid==="OK"?"verde":ct.valid==="INVAL"?"rojo":"azul"):"gris";
    return `<div class="lrow" onclick="select('test','${esc(t.id)}')" tabindex="0" onkeydown="if(event.key==='Enter')select('test','${esc(t.id)}')">
      <span class="mono" style="font-weight:600">${esc(t.id)}</span>
      <span><span>${esc(t.nombre)}</span><br><span class="sub">${ty!=="ensayo"?`<b>${esc(TIPO_ACT[ty])}</b> · `:""}Verifica ${esc(t.verifica.join(", "))} · ${esc(LVL_TEST[t.nivel]||t.nivel)}</span></span>
      <span class="hide-s">${esc(t.entorno)}</span>
      <span>${tchip(ct.st)}</span>
      <span class="hide-s">${e?`<div class="bar h-${vh}" title="Checklist ${Math.round(p*100)} %"><i style="width:${Math.round(p*100)}%"></i></div><span class="sub num">${Math.round(p*100)} % checklist</span>`:'<span class="sub">—</span>'}</span>
      <span class="hide-s sub num">${e?fdate(e.fecha):"Sin ejecutar"}</span>
    </div>`;};
  return `${filterBar(`${items.length} de ${pl(S.ensayos.length,"actividad","actividades")}`)}<div class="toolbar"><button class="btn primary" onclick="openTestEditor(null)">Nueva actividad</button></div>
  <div class="panel list">
    <div class="lrow head"><span>ID</span><span>Actividad</span><span>Entorno</span><span>Estado</span><span>Checklist</span><span>Última</span></div>
    ${items.length?listChunk("act",items,row):'<div class="p muted">Ninguna actividad con estos filtros.</div>'}
  </div>`;
}
