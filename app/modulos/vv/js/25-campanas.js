import { exponer } from './global.js';
import * as __este from './25-campanas.js';
import {
  TEST_ST, // 00-config.js
  C, S, UI, persist, // 02-estado.js
  chip, esc, fdate, pl, tchip, // 03-utilidades.js
  askConfirm, // 09-gestion.js
  renderAll, // 10-render.js
  exById, // 17-detalle.js
  toast, // 30-cripto.js
  isClosed, // 32-firmas.js
  execState, // 36-informes.js
} from './vv.js';
exponer(__este);
/* ---------- Campañas de ensayo ----------
   Agrupan ejecuciones (p. ej. «Campaña HIL noviembre», «Vuelos P2-01»). La campaña es un dato organizativo:
   no forma parte del contenido firmado, así que puede asignarse o cambiarse aunque la ejecución esté cerrada. */
export const campById=id=>(S.campanas||[]).find(c=>c.id===id);
export const campName=id=>{const c=campById(id); return c?`${c.id} · ${c.nombre}`:"";};
export const campExecs=id=>(S.ejecuciones||[]).filter(e=>e.campana===id);
export function nextCampId(){let n=0; (S.campanas||[]).forEach(c=>{const m=/(\d+)$/.exec(c.id); if(m) n=Math.max(n,+m[1]);}); return "CAM-"+String(n+1).padStart(2,"0");}
export function campFits(c,e){ if(c.desde&&(e.fecha||"")<c.desde) return false; if(c.hasta&&(e.fecha||"")>c.hasta) return false;
  if((c.aeronaves||[]).length&&!c.aeronaves.includes(e.aeronave)) return false; if((c.entornos||[]).length){const t=C.TT[e.ensayo]; if(!t||!c.entornos.includes(t.entorno)) return false;} return true;}
/* Campaña por defecto para una ejecución nueva: la única campaña abierta que encaja; si no, la de la ejecución anterior si sigue abierta. */
export function defaultCamp(e,last){const open=(S.campanas||[]).filter(c=>c.estado!=="cerrada"&&campFits(c,e)); if(open.length===1) return open[0].id;
  const lc=last&&campById(last.campana); return lc&&lc.estado!=="cerrada"?lc.id:"";}
export function campOptions(cur,withNone){const cs=(S.campanas||[]).filter(c=>c.estado!=="cerrada"||c.id===cur);
  return `${withNone!==false?`<option value="">Sin campaña</option>`:""}${cs.map(c=>`<option value="${esc(c.id)}" ${c.id===cur?"selected":""}>${esc(c.id)} · ${esc(c.nombre)}${c.estado==="cerrada"?" (cerrada)":""}</option>`).join("")}`;}
export function setCampana(eid,id){const e=exById(eid); if(!e) return; const c=campById(id); if(c&&c.estado==="cerrada"&&e.campana!==id){toast("Esa campaña está cerrada."); return;} e.campana=id||""; persist(); renderAll();}
export function campSelect(e){return `<label class="f" for="cp-${esc(e.id)}" style="margin-top:8px">Campaña<select class="inp" id="cp-${esc(e.id)}" data-cambio="setCampana('${esc(e.id)}',this.value)">${campOptions(e.campana)}</select><span class="muted" style="font-size:12px">Dato organizativo: no forma parte del contenido firmado y puede cambiarse aunque la ejecución esté cerrada.</span></label>`;}

/* Resumen de una campaña */
export function campStats(id){const E=campExecs(id), st={OK:0,DESV:0,DEG:0,FALLO:0,PEND:0,INVAL:0,BLOQ:0}; let closed=0;
  E.forEach(e=>{const t=C.TT[e.ensayo]; if(!t) return; const s=execState(t,e); st[s in st?s:"PEND"]++; if(isClosed(t,e)) closed++;});
  return {n:E.length,acts:new Set(E.map(e=>e.ensayo)).size,ac:[...new Set(E.map(e=>e.aeronave).filter(Boolean))],st,closed,
    desde:E.reduce((m,e)=>!m||e.fecha<m?e.fecha:m,""),hasta:E.reduce((m,e)=>e.fecha>m?e.fecha:m,"")};}

/* Panel en «Proyecto, campañas y aeronaves» */
UI.campOpen=UI.campOpen||{}; UI.campEdit=UI.campEdit||null;
export function campForm(c){const isNew=!c; c=c||{nombre:"",objetivo:"",desde:"",hasta:"",aeronaves:[],entornos:[]};
  const ents=[...new Set(S.ensayos.map(t=>t.entorno).filter(Boolean))].sort(), k=isNew?"new":c.id;
  const cb=(name,v,on)=>`<label class="zchk"><input type="checkbox" data-${name}="${esc(v)}" ${on?"checked":""}> ${esc(v)}</label>`;
  return `<div class="panel p stack" id="cf-${esc(k)}" style="border-color:var(--accent)"><h3 style="font-size:15px">${isNew?"Nueva campaña":`Editar ${esc(c.id)}`}</h3>
    <div class="formgrid"><label class="f">Nombre<input class="inp" data-f="nombre" value="${esc(c.nombre)}" placeholder="Ej.: Campaña de vuelo P2 noviembre"></label>
      <label class="f">Desde<input type="date" class="inp" data-f="desde" value="${esc(c.desde||"")}"></label><label class="f">Hasta<input type="date" class="inp" data-f="hasta" value="${esc(c.hasta||"")}"></label></div>
    <label class="f">Objetivo<input class="inp" data-f="objetivo" value="${esc(c.objetivo||"")}" placeholder="Qué se quiere demostrar con esta campaña"></label>
    ${(S.aeronaves||[]).length?`<div><div class="muted" style="font-size:12px;margin-bottom:4px">Aeronaves (vacío = cualquiera)</div><div class="toolbar" style="flex-wrap:wrap">${S.aeronaves.map(a=>cb("ac",a.sn,(c.aeronaves||[]).includes(a.sn))).join("")}</div></div>`:""}
    ${ents.length?`<div><div class="muted" style="font-size:12px;margin-bottom:4px">Entornos (vacío = cualquiera)</div><div class="toolbar" style="flex-wrap:wrap">${ents.map(x=>cb("en",x,(c.entornos||[]).includes(x))).join("")}</div></div>`:""}
    <p class="muted" style="margin:0;font-size:12px">Fechas, aeronaves y entornos sirven para proponer la campaña al crear ejecuciones y para asignar de golpe las del periodo. Puedes asignar cualquier ejecución a mano desde su ficha.</p>
    <div class="toolbar"><button class="btn primary" data-accion="saveCamp('${esc(k)}')">${isNew?"Crear campaña":"Guardar"}</button><button class="btn" data-accion="uiPon('campEdit',null)">Cancelar</button></div></div>`;}
export function saveCamp(k){const root=document.getElementById("cf-"+k); if(!root) return; const v=f=>root.querySelector(`[data-f="${f}"]`).value.trim();
  const nombre=v("nombre"); if(!nombre){toast("Pon un nombre a la campaña."); return;}
  const desde=v("desde"), hasta=v("hasta"); if(desde&&hasta&&hasta<desde){toast("La fecha final es anterior a la inicial."); return;}
  const data={nombre,objetivo:v("objetivo"),desde,hasta,aeronaves:[...root.querySelectorAll("[data-ac]:checked")].map(x=>x.dataset.ac),entornos:[...root.querySelectorAll("[data-en]:checked")].map(x=>x.dataset.en)};
  S.campanas=S.campanas||[];
  if(k==="new"){const c=Object.assign({id:nextCampId(),estado:"abierta",creada:new Date().toISOString()},data); S.campanas.push(c); UI.campOpen[c.id]=true; toast(`Campaña ${c.id} creada.`);}
  else Object.assign(campById(k),data);
  UI.campEdit=null; persist(); renderAll();}
export const campCandidates=c=>(S.ejecuciones||[]).filter(e=>!e.campana&&campFits(c,e));
export function assignPeriod(id){const c=campById(id); if(!c||c.estado==="cerrada") return; const E=campCandidates(c); E.forEach(e=>{e.campana=id;}); persist(); renderAll(); toast(`${pl(E.length,"ejecución","ejecuciones")} asignadas a ${id}.`);}
export function toggleCamp(id){const c=campById(id); if(!c) return; c.estado=c.estado==="cerrada"?"abierta":"cerrada"; if(c.estado==="cerrada") c.cerradaEn=new Date().toISOString(); else delete c.cerradaEn; persist(); renderAll();}
export async function delCamp(id){const c=campById(id); if(!c) return; const n=campExecs(id).length;
  if(!await askConfirm({titulo:`Eliminar la campaña ${id}`,texto:n?`${pl(n,"ejecución queda","ejecuciones quedan")} sin campaña; no se borra ninguna evidencia.`:"La campaña no tiene ejecuciones."})) return;
  campExecs(id).forEach(e=>{e.campana="";}); S.campanas=S.campanas.filter(x=>x.id!==id); UI.campDel=null; persist(); renderAll(); toast(`Campaña ${id} eliminada${n?`; ${n} ejecuciones quedan sin campaña`:""}.`);}
export function campPanel(){
  const cs=S.campanas||[], free=(S.ejecuciones||[]).filter(e=>!e.campana).length;
  const cards=cs.map(c=>{const s=campStats(c.id), open=!!UI.campOpen[c.id], cand=c.estado==="cerrada"?[]:campCandidates(c);
    const res=[["OK","verde"],["DESV","verde"],["DEG","ambar"],["FALLO","rojo"],["PEND","azul"],["INVAL","azul"],["BLOQ","azul"]].filter(([k])=>s.st[k]).map(([k,h])=>chip(h,`${s.st[k]} ${TEST_ST[k].lbl.toLowerCase()}`)).join(" ");
    const per=c.desde||c.hasta?`${c.desde?fdate(c.desde):"…"} – ${c.hasta?fdate(c.hasta):"…"}`:s.n?`${fdate(s.desde)} – ${fdate(s.hasta)}`:"sin fechas";
    const E=campExecs(c.id).slice().sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha)));
    return `<details class="panel acard" ${open?"open":""} data-plegar="uiPon(['campOpen','${esc(c.id)}'],this.open,'')"><summary class="acsum"><span class="acarrow" aria-hidden="true">▸</span><span class="mono" style="font-weight:600">${esc(c.id)}</span><b style="font-size:15px">${esc(c.nombre)}</b><span class="acmeta">${c.estado==="cerrada"?chip("gris","Cerrada"):chip("verde","Abierta")}<span class="muted" style="font-size:12px">${per} · ${s.n} ${s.n===1?"ejecución":"ejecuciones"}</span></span></summary>
      <div class="p stack" style="gap:8px;padding-top:0">
        ${c.objetivo?`<p style="margin:0;font-size:13px">${esc(c.objetivo)}</p>`:""}
        <dl class="meta"><dt>Actividades</dt><dd>${s.acts}</dd><dt>Aeronaves</dt><dd>${s.ac.length?s.ac.map(esc).join(", "):(c.aeronaves||[]).length?c.aeronaves.map(esc).join(", "):"—"}</dd><dt>Resultados</dt><dd>${res||"—"}</dd><dt>Firmadas y cerradas</dt><dd>${s.closed} de ${s.n}</dd>${(c.entornos||[]).length?`<dt>Entornos</dt><dd>${c.entornos.map(esc).join(", ")}</dd>`:""}</dl>
        ${E.length?`<div class="panel list" style="max-height:240px;overflow:auto">${E.map(e=>{const t=C.TT[e.ensayo]; return t?`<div class="row" data-accion="openExec('${esc(t.id)}','${esc(e.id)}')"><span class="rowname"><span class="mono" style="font-weight:600">${esc(e.id)}</span><span>${esc(t.id)} · ${esc(t.nombre)} · ${fdate(e.fecha)}${e.aeronave?" · "+esc(e.aeronave):""}</span></span>${tchip(execState(t,e))}</div>`:"";}).join("")}</div>`:'<p class="muted" style="margin:0;font-size:13px">Sin ejecuciones asignadas.</p>'}
        <div class="toolbar" style="flex-wrap:wrap">
          ${cand.length?`<button class="btn sm" data-accion="assignPeriod('${esc(c.id)}')">Asignar ${cand.length} ${cand.length===1?"ejecución":"ejecuciones"} sin campaña que encajan</button>`:""}
          ${s.n?`<button class="btn sm" data-accion="openZip({camp:'${esc(c.id)}',nombre:${esc(JSON.stringify(c.nombre))}})">ZIP de evidencias</button>`:""}
          <button class="btn sm" data-accion="uiPon('campEdit','${esc(c.id)}')">Editar</button>
          <button class="btn sm" data-accion="toggleCamp('${esc(c.id)}')">${c.estado==="cerrada"?"Reabrir":"Cerrar campaña"}</button>
          <button class="btn sm" data-accion="delCamp('${esc(c.id)}')">Eliminar</button>
        </div>${UI.campEdit===c.id?campForm(c):""}</div></details>`;}).join("");
  return `<div class="stack"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="font-size:17px">Campañas</h2><span class="toolbar"><span class="muted" style="font-size:12px">${free} ${free===1?"ejecución":"ejecuciones"} sin campaña</span><button class="btn sm primary" data-accion="uiPon('campEdit','new')">Nueva campaña</button></span></div>
    ${UI.campEdit==="new"?campForm(null):""}${cards||'<p class="muted" style="margin:0">Sin campañas todavía. Una campaña agrupa ejecuciones (por periodo, aeronave o entorno) para seguirlas y exportar sus evidencias juntas.</p>'}</div>`;}
