import { exponer } from './global.js';
import * as __este from './10-render.js';
import {
  HEALTH, LVL_REQ, TAB_GROUPS, applyNiveles, groupOf, // 00-config.js
  C, DB, S, UI, set_C, // 02-estado.js
  chip, esc, hchip, pl, tchip, // 03-utilidades.js
  compute, progress, validityInfo, // 04-motor.js
  DATA_STAMP, DIRTY, observeMore, prepFilters, set_DIRTY, // 08-indices.js
  renderModal, // 09-gestion.js
  vToggle, viewV, // 11-vista-v.js
  causeChips, viewSalud, // 12-salud.js
  viewEnsayos, // 13-ensayos.js
  viewReqs, // 14-requisitos.js
  viewChecklists, // 15-checklists.js
  viewDatos, // 16-datos.js
  renderDrawer, // 17-detalle.js
  viewProyecto, viewRoles, // 19-proyecto.js
  viewMatriz, // 24-matriz.js
  reqActivos, // 26-importacion.js
  NC_NIVEL, ncCounts, ncRestringe, ncRow, viewNC, // 27-nc.js
  viewTendencias, // 28-tendencias.js
  viewFirmantes, // 31-firmantes.js
  viewAuditoria, // 34-auditoria.js
  viewParametros, // 37-configuracion.js
  DESK, // 41-escritorio.js
  TUT, tutPaint, // 29-tutorial.js
  SYNC, dbBanner, setSt, // 40-sync.js
  viewTierra, // 43-tierra.js
} from './vv.js';
exponer(__este);
/* ---------- Render general ---------- */
/* Repintar sin perder el sitio: en la misma pestaña se conserva el desplazamiento de la página y de los paneles con desplazamiento propio. */
export let _vistaAnt="";
export function renderAll(){
  const vista=UI.tab+"|"+(UI.sel?UI.sel.kind+":"+UI.sel.id:""), misma=vista===_vistaAnt; _vistaAnt=vista;
  const clave=e=>e.id?"#"+e.id:(e.matches("#drawerRoot aside")?"#drawerRoot aside":null);
  const y=window.scrollY||0, pan=misma?[...document.querySelectorAll("#main [id], #drawerRoot [id], #drawerRoot aside")].filter(e=>e.scrollTop>0).map(e=>[clave(e),e.scrollTop]).filter(x=>x[0]):[];
  pintarTodo();
  if(misma){pan.forEach(([sel,t])=>{const e=document.querySelector(sel); if(e) e.scrollTop=t;}); if(Math.abs((window.scrollY||0)-y)>1) window.scrollTo(0,y);}
}
export function pintarTodo(){
  applyNiveles(); if(DIRTY||!C||C._S!==S||C._stamp!==DATA_STAMP){set_C(compute()); C._S=S; C._stamp=DATA_STAMP; set_DIRTY(false);} prepFilters();
  /* En la carpeta del proyecto hay un solo proyecto de V&V (el del proyecto activo): el selector solo aparece si una carpeta antigua tiene varios. */
  const ps=document.getElementById("projsel"), carpeta=SYNC.mode==="db", visibles=DB.proyectos.filter((x,i)=>!x.archivado||i===DB.activo);
  ps.innerHTML=DB.proyectos.map((x,i)=>x.archivado&&i!==DB.activo?"":`<option value="${i}" ${i===DB.activo?"selected":""}>${esc(x.proyecto.nombre)}</option>`).join(""); ps.hidden=carpeta&&visibles.length<=1;
  const bp=document.getElementById("btnproy"); if(bp){bp.textContent=carpeta||DESK.sinProyecto?"Proyecto…":"Proyectos"; bp.title=carpeta||DESK.sinProyecto?"El proyecto se abre, crea, importa o exporta en la pantalla inicial":"Gestión de proyectos";}
  document.getElementById("proj").textContent=carpeta&&visibles.length<=1?`${S.proyecto.nombre} · ${S.proyecto.fase||""}`:S.proyecto.fase;
  renderKpis(); renderTabs(); renderMain(); renderDrawer(); setSt(); renderModal(); if(typeof TUT!=="undefined"&&TUT.on) tutPaint();
}
export function renderKpis(){
  const RQ=reqActivos(), nReq=RQ.length, verL=RQ.filter(r=>C.reqEff[r.id]==="verde");
  const ssL=S.subsistemas.filter(s=>C.ssEff[s.id]==="rojo");
  const valL=S.ensayos.filter(t=>["PEND","INVAL"].includes(C.test[t.id].st));
  const cobL=RQ.filter(r=>!C.reqCov[r.id]);
  const reL=S.ensayos.filter(t=>C.test[t.id].sus&&C.test[t.id].sus.length);
  const ncC=ncCounts(), ncL=(S.ncs||[]).filter(ncRestringe).sort((a,b)=>NC_NIVEL[b.nivel].r-NC_NIVEL[a.nivel].r), concN=verL.filter(r=>(C.reqConc[r.id]||[]).length).length;
  const K=[
    ["ver",`${verL.length}<span class="muted" style="font-size:15px"> / ${nReq}</span>`,concN?`Requisitos verificados · ${concN} con concesión`:"Requisitos verificados","verde"],
    ["ss",ssL.length,"Subsistemas en rojo",ssL.length?"rojo":"verde"],
    ["val",valL.length,"Actividades por validar (checklist)",valL.length?"azul":"verde"],
    ["re",reL.length,"Pendientes de re-verificación",reL.length?"ambar":"verde"],
    ["cob",cobL.length,"Requisitos sin cobertura",cobL.length?"sincob":"verde"],
    ["nc",ncC.total,ncC.total?`NC abiertas · ${ncC.bloqueante} bloq. · ${ncC.degradante} degr.`:"No conformidades abiertas",ncC.bloqueante?"rojo":ncC.degradante?"ambar":ncC.total?"gris":"verde"]];
  if(UI.kpi&&!K.some(k=>k[0]===UI.kpi)) UI.kpi=null;
  const tiles=K.map(([k,v,l,h])=>`<button class="kpi h-${h}" aria-expanded="${UI.kpi===k}" aria-controls="kpipanel" onclick="UI.kpi=UI.kpi==='${k}'?null:'${k}';renderAll()"><b>${v}</b><span>${l}</span><i class="kpicue" aria-hidden="true">${UI.kpi===k?"▴":"▾"}</i></button>`).join("");
  const reqRow=r=>`<div class="row" onclick="select('req','${r.id}')"><span class="rowname"><span class="mono" style="font-weight:600">${r.id}</span><span>${esc(r.texto)}<br><span class="muted" style="font-size:12px">${esc(LVL_REQ[r.nivel])} · ${esc(C.SS[r.ss]?C.SS[r.ss].nombre:r.ss)}</span></span></span>${hchip(C.reqEff[r.id])}</div>`;
  let panel="";
  if(UI.kpi==="ver"){
    const groups=["rojo","ambar","azul","gris","sincob","verde"].map(h=>[h,RQ.filter(r=>C.reqEff[r.id]===h)]).filter(g=>g[1].length);
    const pct=nReq?Math.round(verL.length/nReq*100):0;
    panel=`<div class="kpihd"><div><b>Requisitos verificados: ${verL.length} de ${nReq} (${pct} %)</b><div class="kbar">${groups.map(([h,l])=>`<i class="h-${h}" style="flex:${l.length}" title="${HEALTH[h].lbl}: ${l.length}"></i>`).join("")}</div><div class="legend" style="margin-top:6px">${groups.map(([h,l])=>chip(h,`${HEALTH[h].lbl}: ${l.length}`)).join("")}</div></div></div>
      ${groups.filter(g=>g[0]!=="verde").map(([h,l])=>`<div class="grouphd">${HEALTH[h].lbl} · ${l.length}</div>${l.map(reqRow).join("")}`).join("")}
      ${verL.length?`<details><summary class="grouphd" style="cursor:pointer">Verificados · ${verL.length}</summary>${verL.map(reqRow).join("")}</details>`:""}`;
  } else if(UI.kpi==="ss"){
    panel=`<div class="kpihd"><b>${ssL.length?`${pl(ssL.length,"subsistema","subsistemas")} en rojo por fallos en requisitos de criticidad alta`:"Ningún subsistema en rojo"}</b></div>${ssL.map(x=>`<div class="row" onclick="select('ss','${x.id}')"><span class="rowname"><span class="mono muted" style="font-size:12px">${x.id}</span><span>${esc(x.nombre)}${x.padre?`<br><span class="muted" style="font-size:12px">dentro de ${esc(x.padre)}</span>`:""}</span></span><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${causeChips(C.ssCause[x.id])}${hchip("rojo")}</span></div>`).join("")}`;
  } else if(UI.kpi==="val"){
    panel=`<div class="kpihd"><b>${valL.length?`${pl(valL.length,"actividad","actividades")} con resultado que aún no cuenta como evidencia`:"Todas las actividades ejecutadas tienen su checklist cerrado"}</b></div>${valL.map(t=>{const ct=C.test[t.id], e=ct.exec, why=e?validityInfo(e)[1]:"";
      return `<div class="row" onclick="select('test','${t.id}')"><span class="rowname"><span class="mono" style="font-weight:600">${t.id}</span><span>${esc(t.nombre)}<br><span class="muted" style="font-size:12px">${esc(why)}</span></span></span><span style="display:flex;gap:8px;align-items:center"><span class="muted num" style="font-size:12px">${e?Math.round(progress(e)*100):0} %</span>${tchip(ct.st)}</span></div>`;}).join("")}`;
  } else if(UI.kpi==="re"){
    panel=`<div class="kpihd"><b>${reL.length?`${pl(reL.length,"actividad","actividades")} con evidencia anterior a un cambio`:"Ninguna evidencia afectada por cambios"}</b><p class="muted" style="margin:4px 0 0;font-size:12.5px">Cambios en requisitos, en criterios de la actividad o en la configuración de la aeronave posteriores a la medida.</p></div>${reL.map(t=>{const ct=C.test[t.id];
      return `<div class="row" onclick="select('test','${t.id}')"><span class="rowname"><span class="mono" style="font-weight:600">${t.id}</span><span>${esc(t.nombre)}<br><span class="muted" style="font-size:12px">${esc(ct.sus.join(" · "))}</span></span></span>${tchip(ct.st)}</div>`;}).join("")}`;
  } else if(UI.kpi==="cob"){
    panel=`<div class="kpihd"><b>${cobL.length?`${pl(cobL.length,"requisito","requisitos")} sin ninguna actividad que los verifique`:"Todos los requisitos tienen al menos una actividad"}</b></div>${cobL.map(reqRow).join("")}`;
  }
  else if(UI.kpi==="nc"){
    panel=`<div class="kpihd"><b>${ncL.length?`${ncL.length} ${ncL.length===1?"no conformidad abierta":"no conformidades abiertas"}: ${ncC.bloqueante} bloqueantes, ${ncC.degradante} degradantes y ${ncC.sin_impacto} sin impacto técnico`:"Ninguna no conformidad abierta"}</b><div class="toolbar" style="margin-top:6px"><button class="btn sm" onclick="UI.kpi=null;go('nc')">Ir a No conformidades</button></div></div>${ncL.map(ncRow).join("")}`;
  }
  document.getElementById("kpis").innerHTML=tiles;
  const pn=document.getElementById("kpipanel");
  pn.hidden=!UI.kpi;
  pn.innerHTML=UI.kpi?`<div class="kpip">${panel}<div class="p" style="padding-top:8px"><button class="btn sm" onclick="UI.kpi=null;renderAll()">Cerrar resumen</button></div></div>`:"";
}
export function renderTabs(){
  const g=groupOf(UI.tab);
  document.getElementById("tabs").innerHTML=`<div class="tgroups" role="tablist" aria-label="Secciones">${TAB_GROUPS.map(x=>`<button role="tab" aria-selected="${x===g}" onclick="goGroup('${x[0]}')">${x[1]}${x[0]==="cal"&&ncCounts().bloqueante?' <span class="dot h-rojo" aria-label="hay NC bloqueantes"></span>':""}</button>`).join("")}</div>
    <div class="tsub" role="tablist" aria-label="${esc(g[1])}">${g[2].map(([k,l])=>`<button role="tab" aria-selected="${UI.tab===k}" onclick="go('${k}')">${l}</button>`).join("")}</div>`;
}
UI.lastTab=UI.lastTab||{};
export function goGroup(gid){const g=TAB_GROUPS.find(x=>x[0]===gid); if(!g) return; go(UI.lastTab[gid]&&g[2].some(t=>t[0]===UI.lastTab[gid])?UI.lastTab[gid]:g[2][0][0]);}
export function go(k){UI.tab=k; UI.lastTab[groupOf(k)[0]]=k; try{history.replaceState(null,"","#"+k);}catch(e){} renderAll(); window.scrollTo({top:0});}
export function legend(){
  return `<div class="legend">${chip("verde","Verificado (OK, OK con desviación o con concesión)")}${chip("ambar","Degradado o limitado por NC")}${chip("rojo","Fallo o bloqueado por NC")}${chip("azul","Pendiente de validación, inválido o bloqueado")}${chip("gris","No ejecutado")}${chip("sincob","Sin cobertura")}</div>`;
}
export function renderMain(){
  const m=document.getElementById("main");
  const f={"vista-v":viewV,"salud":viewSalud,"ensayos":viewEnsayos,"requisitos":viewReqs,"nc":viewNC,"matriz":viewMatriz,"tendencias":viewTendencias,"checklists":viewChecklists,"roles":viewRoles,"tierra":viewTierra,"firmantes":viewFirmantes,"auditoria":viewAuditoria,"proyecto":viewProyecto,"parametros":viewParametros,"datos":viewDatos}[UI.tab]||viewV;
  const bn=dbBanner(); m.innerHTML=bn+((DESK.sinProyecto&&!TUT.on)||(SYNC.mode==="db"&&(SYNC.empty||S.id==="__loading"))?"":f());
  if(UI.tab==="vista-v"&&m.querySelector("svg.v")){
    const svg=m.querySelector("svg.v");
    const act=e=>{const g=e.target.closest(".vn,.vg"); if(!g) return; if(g.dataset.kind==="grp") vToggle(g.dataset.id); else select(g.dataset.kind,g.dataset.id);};
    svg.addEventListener("click",act);
    svg.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault(); act(e);}});
  }
  observeMore();
}
export function select(kind,id){UI.sel={kind,id}; UI.newExec=null; UI.flash=""; renderAll();}
export function closeDrawer(){UI.doc=null; UI.sel=null; UI.newExec=null; UI.flash=""; renderAll();}


/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_renderAll(v) { renderAll = v; return v; }
