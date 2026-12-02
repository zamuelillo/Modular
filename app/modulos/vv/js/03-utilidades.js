import { exponer } from './global.js';
import * as __este from './03-utilidades.js';
import {
  HEALTH, TEST_ST, // 00-config.js
  toast, // 30-cripto.js
  TUT, // 29-tutorial.js
} from './vv.js';
exponer(__este);
/* ---------- Utilidades ---------- */
export const esc=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
export const fmt=v=>(v===null||v===undefined||v===""||isNaN(v))?"—":Number(v).toLocaleString("es-ES",{maximumFractionDigits:4});
export const byId=(arr)=>Object.fromEntries(arr.map(x=>[x.id,x]));
export const rank=h=>HEALTH[h]?HEALTH[h].r:0;
export const worst=(a,b)=>rank(b)>rank(a)?b:a;
export const tutBlock=()=>{if(typeof TUT!=="undefined"&&TUT.on){toast("En el modo práctica no se pueden crear ni cambiar proyectos. Sal del tutorial primero."); return true;} return false;};
export const pl=(n,s,p)=>`${n} ${n===1?s:(p||s+"s")}`;
export const chip=(h,lbl)=>`<span class="chip h-${h}">${esc(lbl)}</span>`;
export const hchip=h=>chip(h,HEALTH[h].lbl);
export const tchip=st=>chip(TEST_ST[st].h,TEST_ST[st].lbl);
export const sym=c=>c.dir==="<="?"≤":"≥";
/* Umbral de un criterio para tablas y documentos (los cualitativos no tienen umbral numérico). */
export const umbral=(c,k)=>c.tipo==="cual"?(k==="obj"?"Cumple":"—"):`${sym(c)} ${fmt(c[k])}`;
export const medidoTxt=(c,v)=>c.tipo==="cual"?({cumple:"Cumple",obs:"Con observaciones",no:"No cumple"}[v]||"—"):fmt(v);
export const fdt=d=>d?new Date(d).toLocaleString("es-ES",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}):"—";
export const fdate=d=>d?new Date(d+"T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric"}):"—";

