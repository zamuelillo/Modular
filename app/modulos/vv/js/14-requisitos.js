import { exponer } from './global.js';
import * as __este from './14-requisitos.js';
import {
  HEALTH, LVL_REQ, METODO, METODO_TIPOS, TIPO_ACT, // 00-config.js
  C, S, UI, // 02-estado.js
  chip, esc, hchip, pl, // 03-utilidades.js
  filterBar, listChunk, reqMatch, // 08-indices.js
  legend, // 10-render.js
  esRetirado, esRevisar, reqActivos, revisarBanner, // 26-importacion.js
  reqNcMarks, // 27-nc.js
} from './vv.js';
exponer(__este);
/* ---------- Requisitos ---------- */
export const MOC_NOMBRE=["Declaración de cumplimiento","Revisión de diseño","Cálculo / análisis","Análisis de seguridad","Ensayos de laboratorio","Ensayos en tierra","Ensayos en vuelo","Inspección de diseño / auditoría","Simulación","Cualificación de equipos"];
/* MoV y MOC de los planes VV del perfil Requisitos (o el método propio si no está vinculado). */
export function movMoc(r,txt){const ps=(r.planes||[]).filter(p=>p.estadoVV!=="Eliminado"); if(!ps.length) return txt?(METODO[r.metodo]||""):esc(METODO[r.metodo]||"");
  return ps.map(p=>txt?`${p.metodo} · MOC ${p.moc??"—"}`:`<span title="${esc((METODO[p.metodo]||p.metodo)+" · "+(MOC_NOMBRE[p.moc]||""))}">${esc(p.metodo)} · MOC ${esc(p.moc??"—")}</span>`).join(txt?" / ":"<br>");}
export function viewReqs(){
  const lvls=Object.keys(LVL_REQ), items=[];
  lvls.forEach(lv=>{const ver=UI.reqVer||""; const rs=S.requisitos.filter(r=>r.nivel===lv&&(ver==="retirado"?esRetirado(r):(reqMatch(r)&&(ver!=="revisar"||esRevisar(r))))); if(rs.length){items.push({hd:lv,n:rs.length}); rs.forEach(r=>items.push(r));}});
  const nReq=items.filter(x=>!x.hd).length;
  const row=r=>{if(r.hd) return `<div class="grouphd">${esc(LVL_REQ[r.hd])} · ${r.n}</div>`;
    const ts=C.testsOfReq[r.id]||[]; const own=C.reqOwn[r.id], ef=C.reqEff[r.id];
    return `<div class="lrow rrow" onclick="select('req','${esc(r.id)}')" tabindex="0" onkeydown="if(event.key==='Enter')select('req','${esc(r.id)}')">
        <span class="mono" style="font-weight:600">${esc(r.id)}</span>
        <span>${esRevisar(r)?chip("ambar","Retirado · revisar")+" ":""}${esc(r.texto)}<br><span class="sub">${esc(C.SS[r.ss]?C.SS[r.ss].nombre:r.ss)}${r.padre?` · deriva de ${esc(r.padre)}`:""}${C.reqCov[r.id]?"":` · <span style="color:var(--warn)">falta ${esc((METODO_TIPOS[r.metodo]||["ensayo"]).map(x=>TIPO_ACT[x].toLowerCase()).join(" o "))}</span>`}</span></span>
        <span class="hide-s sub">${movMoc(r)}</span>
        <span class="hide-s sub">${esc(r.crit)}</span>
        <span>${hchip(ef)}${reqNcMarks(r.id)}${own!==ef?`<br><span class="sub">Propio: ${HEALTH[own].lbl.toLowerCase()}</span>`:""}</span>
        <span class="hide-s causes">${ts.map(t=>`<span class="idchip h-${C.test[t].h}" onclick="event.stopPropagation();select('test','${esc(t)}')">${esc(t)}</span>`).join("")||'<span class="sub">Sin actividades</span>'}</span>
      </div>`;};
  return `${filterBar(`${nReq} de ${pl(reqActivos().length,"requisito","requisitos")}`)}${revisarBanner()}<div class="toolbar"><button class="btn primary" onclick="openReqEditor(null)">Nuevo requisito</button></div>${legend()}<div class="panel list">
    <div class="lrow rrow head"><span>ID</span><span>Requisito</span><span>MoV · MOC</span><span>Criticidad</span><span>Estado</span><span>Actividades</span></div>${items.length?listChunk("req",items,row,200):'<div class="p muted">Ningún requisito con estos filtros.</div>'}</div>`;
}

/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_viewReqs(v) { viewReqs = v; return v; }
