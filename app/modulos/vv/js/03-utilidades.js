"use strict";
/* ---------- Utilidades ---------- */
const esc=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const fmt=v=>(v===null||v===undefined||v===""||isNaN(v))?"—":Number(v).toLocaleString("es-ES",{maximumFractionDigits:4});
const byId=(arr)=>Object.fromEntries(arr.map(x=>[x.id,x]));
const rank=h=>HEALTH[h]?HEALTH[h].r:0;
const worst=(a,b)=>rank(b)>rank(a)?b:a;
const tutBlock=()=>{if(typeof TUT!=="undefined"&&TUT.on){toast("En el modo práctica no se pueden crear ni cambiar proyectos. Sal del tutorial primero."); return true;} return false;};
const pl=(n,s,p)=>`${n} ${n===1?s:(p||s+"s")}`;
const chip=(h,lbl)=>`<span class="chip h-${h}">${esc(lbl)}</span>`;
const hchip=h=>chip(h,HEALTH[h].lbl);
const tchip=st=>chip(TEST_ST[st].h,TEST_ST[st].lbl);
const sym=c=>c.dir==="<="?"≤":"≥";
const fdt=d=>d?new Date(d).toLocaleString("es-ES",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}):"—";
const fdate=d=>d?new Date(d+"T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric"}):"—";

