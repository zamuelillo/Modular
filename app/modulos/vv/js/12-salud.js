import { exponer } from './global.js';
import * as __este from './12-salud.js';
import {
  DEF_PARAMS, // 00-config.js
  C, S, // 02-estado.js
  esc, hchip, // 03-utilidades.js
  legend, // 10-render.js
} from './vv.js';
exponer(__este);
/* ---------- Mapa de salud ---------- */
export function causeChips(list){return list.length?`<span class="causes">${list.map(t=>`<span class="idchip h-${C.test[t].h}" data-accion="event.stopPropagation();select('test','${t}')">${t}</span>`).join("")}</span>`:"";}
export function viewSalud(){
  const root=S.subsistemas.find(s=>!s.padre);
  const sub=(id,depth)=>(C.kidsSS[id]||[]).map(k=>{const s=C.SS[k];
    return `<div class="row" data-accion="select('ss','${k}')" style="padding-left:${12+depth*16}px"><span class="rowname"><span class="mono muted" style="font-size:12px">${k}</span><span>${esc(s.nombre)}</span></span><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${causeChips(C.ssCause[k])}${hchip(C.ssEff[k])}</span></div>`+sub(k,depth+1);}).join("");
  const cards=(C.kidsSS[root.id]||[]).map(k=>{const s=C.SS[k];
    return `<div class="card h-${C.ssEff[k]}"><div class="hd" data-accion="select('ss','${k}')"><div><h3>${esc(s.nombre)}</h3><span class="mono muted" style="font-size:12px">${k}</span></div>${hchip(C.ssEff[k])}</div>${sub(k,0)}</div>`;}).join("");
  return `
  <div class="panel banner h-${C.ssEff[root.id]}" style="cursor:pointer" data-accion="select('ss','${root.id}')">
    <div><h2 style="font-size:18px">${esc(root.nombre)}</h2><span class="muted" style="font-size:13px">Estado agregado del prototipo. Un fallo en un requisito de criticidad ${esc(((S.params||DEF_PARAMS).critRojo||"").toLowerCase())} sube en rojo; el resto, en ámbar.</span></div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${causeChips(C.ssCause[root.id])}${hchip(C.ssEff[root.id])}</div>
  </div>
  ${legend()}
  <div class="cards">${cards}</div>`;
}

