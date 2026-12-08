import { exponer } from './global.js';
import * as __este from './24-matriz.js';
import {
  DEF_NIVELES, HEALTH, LVL_REQ, LVL_TEST, METODO, METODO_TIPOS, TEST_ST, TIPO_ABBR, TIPO_ACT, tipoOf, // 00-config.js
  C, S, UI, // 02-estado.js
  esc, hchip, pl, worst, // 03-utilidades.js
  fActive, filterBar, listChunk, reqMatch, topOf, // 08-indices.js
  legend, renderAll, // 10-render.js
  movMoc, // 14-requisitos.js
  toast, // 30-cripto.js
  loadScript, saveFile, // 35-exportacion.js
} from './vv.js';
exponer(__este);
/* ---------- Matriz de trazabilidad en dos niveles ---------- */
export const HORDER=["rojo","ambar","azul","gris","sincob","verde"];
export function mxRows(){const root=S.subsistemas.find(x=>!x.padre); return root?[root.id,...(C.kidsSS[root.id]||[])]:[];}
export function mxData(){
  const lv=S.niveles||DEF_NIVELES, rows=mxRows(), cells={};
  S.requisitos.forEach(r=>{if(!reqMatch(r)) return; const k=topOf(r.ss)+"|"+r.nivel; (cells[k]=cells[k]||[]).push(r);});
  return {lv,rows,cells};
}
export function cellStats(rs){const cnt={}; rs.forEach(r=>{const h=C.reqEff[r.id]; cnt[h]=(cnt[h]||0)+1;}); const w=Object.keys(cnt).reduce((a,b)=>worst(a,b),"verde"); return {cnt,w,n:rs.length,ver:cnt.verde||0};}
export function mbar(cnt,n){return `<div class="mbar">${HORDER.filter(h=>cnt[h]).map(h=>`<i class="h-${h}" style="flex:${cnt[h]}" title="${HEALTH[h].lbl}: ${cnt[h]}"></i>`).join("")}</div>`;}
export function setMx(ss,lv){UI.mx=UI.mx&&UI.mx.ss===ss&&UI.mx.lv===lv?null:{ss,lv}; UI.listLimit={}; renderAll();}
export function viewMatriz(){
  const {lv,rows,cells}=mxData(); let total=0;
  const head=`<tr><th>Subsistema</th>${lv.map(n=>`<th>${esc(n.reqNombre)}<br><span style="font-weight:400">↔ ${esc(n.testNombre)}</span></th>`).join("")}<th>Total</th></tr>`;
  const body=rows.map(ss=>{const all=[]; const tds=lv.map(n=>{const rs=cells[ss+"|"+n.req]||[]; all.push(...rs); if(!rs.length) return `<td class="empty">—</td>`; const st=cellStats(rs); const on=UI.mx&&UI.mx.ss===ss&&UI.mx.lv===n.req;
      return `<td class="cell h-${st.w} ${on?"on":""}" data-accion="setMx('${esc(ss)}','${esc(n.req)}')" tabindex="0" data-intro="setMx('${esc(ss)}','${esc(n.req)}')"><b>${st.n}</b> <span class="muted">· ${Math.round(100*st.ver/st.n)} % verif.</span>${mbar(st.cnt,st.n)}</td>`;}).join("");
    total+=all.length; const st=cellStats(all);
    return `<tr><th><span class="mono" style="font-size:11.5px">${esc(ss)}</span><br>${esc((C.SS[ss]||{}).nombre||ss)}</th>${tds}<td class="${all.length?"cell h-"+st.w:"empty"}" style="cursor:default">${all.length?`<b>${st.n}</b> <span class="muted">· ${Math.round(100*st.ver/st.n)} %</span>${mbar(st.cnt,st.n)}`:"—"}</td></tr>`;}).join("");
  let detail="";
  if(UI.mx){const rs=cells[UI.mx.ss+"|"+UI.mx.lv]||[];
    detail=`<div class="panel"><div class="p" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><h3 style="font-size:16px">${esc((C.SS[UI.mx.ss]||{}).nombre||UI.mx.ss)} · ${esc(LVL_REQ[UI.mx.lv]||UI.mx.lv)} · ${pl(rs.length,"requisito","requisitos")}</h3><button class="btn sm" data-accion="setMx('${esc(UI.mx.ss)}','${esc(UI.mx.lv)}')">Cerrar detalle</button></div>
      <div class="list">${listChunk("mx",rs,r=>{const ts=C.testsOfReq[r.id]||[];
        return `<div class="mxrow" data-accion="select('req','${esc(r.id)}')"><span class="mono" style="font-weight:600">${esc(r.id)}</span><span>${esc(r.texto)}${C.reqCov[r.id]?"":`<br><span class="sub" style="color:var(--warn)">Falta ${esc((METODO_TIPOS[r.metodo]||["ensayo"]).map(x=>TIPO_ACT[x].toLowerCase()).join(" o "))}</span>`}</span><span>${hchip(C.reqEff[r.id])}</span><span class="causes hide-s">${ts.map(t=>`<span class="idchip h-${C.test[t].h}" data-accion="event.stopPropagation();select('test','${esc(t)}')" title="${esc(TIPO_ACT[tipoOf(C.TT[t])]+" · "+TEST_ST[C.test[t].st].lbl)}">${esc(t)}${TIPO_ABBR[tipoOf(C.TT[t])]?" · "+TIPO_ABBR[tipoOf(C.TT[t])]:""}</span>`).join("")||'<span class="sub">Sin actividades</span>'}</span></div>`;})}</div></div>`;}
  return `${filterBar(fActive()?`${total} requisitos con estos filtros`:"")}
  <div class="toolbar"><button class="btn" data-accion="exportMatrixCSV()">Exportar CSV</button><button class="btn" data-accion="exportMatrixXLSX()">Exportar Excel</button><button class="btn" data-accion="exportResultsXLSX()">Excel de resultados completo</button><span class="muted" style="font-size:13px">Cada celda agrupa los requisitos de un subsistema y un nivel. Púlsala para ver sus actividades de verificación.</span></div>
  ${legend()}<div class="panel tblwrap" style="padding:6px"><table class="mx">${head}${body}</table></div>${detail}`;
}
export function matrixRows(){
  const head=["Requisito","Texto","Nivel","Subsistema","Grupo","Criticidad","Método","MoV · MOC (planes VV)","Estado","Cobertura por método","Actividad","Tipo","Nivel actividad","Entorno","Estado actividad","Última ejecución"];
  const rows=[];
  S.requisitos.filter(reqMatch).forEach(r=>{const ts=C.testsOfReq[r.id]||[]; const base=[r.id,r.texto,LVL_REQ[r.nivel]||r.nivel,r.ss,topOf(r.ss),r.crit,METODO[r.metodo],movMoc(r,true),HEALTH[C.reqEff[r.id]].lbl,C.reqCov[r.id]?"Sí":"No"];
    if(!ts.length) rows.push(base.concat(["","","","","",""]));
    ts.forEach(id=>{const t=C.TT[id], ct=C.test[id]; rows.push(base.concat([id,TIPO_ACT[tipoOf(t)],LVL_TEST[t.nivel]||t.nivel,t.entorno,TEST_ST[ct.st].lbl,ct.exec?ct.exec.fecha:""]));});});
  return {head,rows};
}
export function csvEsc(v){if(v==null)return""; let s=String(v); if(typeof v!=="number"){if(/^[=+\-@\t\r]/.test(s)&&!/^-?\d+([.,]\d+)?$/.test(s))s="'"+s;} return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
export function toCSV(head,rows){return "﻿"+[head,...rows].map(r=>r.map(csvEsc).join(";")).join("\r\n");}
export const fileStamp=()=>new Date().toISOString().slice(0,10);
export function exportMatrixCSV(){const {head,rows}=matrixRows(); saveFile(`Matriz-${(S.proyecto.nombre||"proyecto").replace(/[^A-Za-z0-9]+/g,"_")}-${fileStamp()}.csv`,toCSV(head,rows));}
export const CDN_XLSX="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
export async function ensureXlsx(){if(!window.XLSX) await loadScript(CDN_XLSX); if(!window.XLSX) throw new Error("No se pudo cargar el generador de Excel."); return window.XLSX;}
export async function exportMatrixXLSX(){
  try{const X=await ensureXlsx(); const {head,rows}=matrixRows(); const {lv,rows:ss,cells}=mxData(); const wb=X.utils.book_new();
    const sum=[["Subsistema",...lv.map(n=>n.reqNombre),"Total"]]; ss.forEach(s=>{let tot=0; const r=[(C.SS[s]||{}).nombre||s]; lv.forEach(n=>{const rs=cells[s+"|"+n.req]||[]; tot+=rs.length; const st=cellStats(rs); r.push(rs.length?`${st.ver}/${st.n} verificados`:"");}); r.push(tot); sum.push(r);});
    X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(sum),"Resumen");
    const ws=X.utils.aoa_to_sheet([head,...rows]); ws["!cols"]=head.map((h,i)=>({wch:i===1?60:16})); ws["!autofilter"]={ref:X.utils.encode_range({s:{r:0,c:0},e:{r:rows.length,c:head.length-1}})};
    X.utils.book_append_sheet(wb,ws,"Matriz");
    const out=X.write(wb,{type:"array",bookType:"xlsx"});
    await saveFile(`Matriz-${(S.proyecto.nombre||"proyecto").replace(/[^A-Za-z0-9]+/g,"_")}-${fileStamp()}.xlsx`,new Blob([out],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  }catch(e){toast(e.message||"No se pudo generar el Excel.");}
}
