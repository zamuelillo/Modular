import { exponer } from './global.js';
import * as __este from './17-detalle.js';
import {
  DEF_PARAMS, LVL_TEST, TEST_ST, TIPO_ACT, VEREDICTO, esVeredicto, tipoOf, // 00-config.js
  C, S, UI, persist, // 02-estado.js
  chip, esc, fdate, fdt, fmt, pl, sym, tchip, // 03-utilidades.js
  CUAL, execEval, execsOf, impactOfTest, measured, preClosed, progress, syncPre, validityInfo, // 04-motor.js
  ESTL, clone, subDefault, syncSub, // 05-esquema.js
  renderAll, // 10-render.js
  newChecklist, nextExecId, // 16-datos.js
  aircraftBlock, firmaIssues, teamSection, // 18-roles-aeronaves.js
  wizView, // 20-asistente.js
  DOC_TYPES, NOTE_DOCS, docOf, docViewer, drawerReq, drawerSS, // 21-documentos.js
  currentRevs, suspectBlock, // 22-revisiones.js
  editReqView, editTestView, // 23-editores.js
  campOptions, defaultCamp, // 25-campanas.js
  drawerNC, execNcBlock, ncExecWarn, // 27-nc.js
  curAuthor, fpShort, gv, sha256Bytes, toast, // 30-cripto.js
  isClosed, lockGuard, qualState, requiresQualified, signatureSection, // 32-firmas.js
  SYNC, // 40-sync.js
  adjuntosHTML, // 45-adjuntos.js
} from './vv.js';
exponer(__este);
/* ---------- Cajón de detalle ---------- */
export function renderDrawer(){
  const root=document.getElementById("drawerRoot");
  if(!UI.sel){root.innerHTML=UI.wiz?wizView():""; return;}
  const {kind,id}=UI.sel;
  const body = kind==="editReq"?editReqView():kind==="editTest"?editTestView():kind==="test"?drawerTest(id):kind==="req"?drawerReq(id):kind==="nc"?drawerNC(id):drawerSS(id);
  const keepScroll = root.querySelector("aside")?root.querySelector("aside").scrollTop:0;
  root.innerHTML=`<div class="scrim" data-accion="closeDrawer()"></div><aside class="drawer" role="dialog" aria-label="Detalle"><div class="drawer-asa" title="Arrastra para cambiar el ancho del panel" aria-hidden="true"></div>${body}</aside>${UI.doc?docViewer():""}${UI.wiz?wizView():""}`;
  root.querySelector("aside").scrollTop=keepScroll;
}
export const closeBtn=`<button class="btn sm x" data-accion="closeDrawer()" aria-label="Cerrar detalle">Cerrar</button>`;
export function drawerTest(id){
  const t=S.ensayos.find(x=>x.id===id); if(!t) return "";
  const ct=C.test[id]; const ex=execsOf(id);
  const selId=UI.execSel[id]&&ex.find(e=>e.id===UI.execSel[id])?UI.execSel[id]:(ex.length?ex[ex.length-1].id:null);
  const e=ex.find(x=>x.id===selId); const isLast=e&&e===ex[ex.length-1];
  const ev=execEval(t,e); const locked=e?isClosed(t,e):false;
  let html=`<div class="dhd">${closeBtn}<span class="mono muted" style="font-size:12px">${esc(t.id)} · ${esc(TIPO_ACT[tipoOf(t)])} · ${esc(LVL_TEST[t.nivel]||t.nivel)} · ${esc(t.entorno)}</span><h2>${esc(t.nombre)}</h2><div class="toolbar">${tchip(ct.st)}${ct.exec&&isClosed(t,ct.exec)?chip("verde","Cerrada y firmada"):""}${requiresQualified(t)&&ct.exec?(q=>chip(q[0],q[1]))(qualState(t,ct.exec)):""}${ct.crit?`<span class="muted" style="font-size:12px">Verifica requisitos de criticidad ${esc(((S.params||DEF_PARAMS).critRojo||"").toLowerCase())}</span>`:""}<span class="muted mono" style="font-size:12px">rev ${t.rev||1}</span><button class="btn sm" data-accion="openTestEditor('${t.id}')">Editar actividad</button></div></div><div class="dbody">`+suspectBlock(t,ct);
  html+=`<div class="sec"><h3>Trazabilidad</h3><dl class="meta"><dt>Verifica</dt><dd class="causes">${t.verifica.map(r=>`<span class="idchip h-${C.reqEff[r]}" data-accion="select('req','${r}')">${r}</span>`).join("")}</dd><dt>Subsistemas</dt><dd class="causes">${t.subsistemas.map(s=>`<span class="idchip h-${C.ssEff[s]}" data-accion="select('ss','${s}')">${s}</span>`).join("")}</dd></dl></div>`;
  if(["rojo","ambar"].includes(ct.h)){
    const imp=impactOfTest(id);
    html+=`<div class="note h-${ct.h}"><b>Impacto de este resultado.</b> Requisitos afectados: ${[...imp.reqs].join(", ")}. Subsistemas afectados: ${[...imp.ss].join(", ")}.</div>`;
  }
  if(UI.newExec===id) html+=newExecForm(t,ex[ex.length-1]);
  else html+=`<div class="toolbar"><button class="btn primary" data-accion="nuevaEjec('${id}')">Registrar nueva ejecución</button></div>`;
  if(UI.flash) html+=`<div class="note h-azul">${esc(UI.flash)}</div>`;
  html+=adjuntosHTML("act",t,false);
  if(!e){html+=`<p class="muted">Esta actividad aún no tiene ejecuciones.</p></div>`; return html;}
  html+=`<fieldset class="lockfs" ${locked?"disabled":""}>${locked?'<div class="note h-verde">Ejecución cerrada y firmada: sus datos no se pueden modificar. Para cambiarlos, el Chief Engineer debe reabrirla.</div>':""}`;
  html+=`<div class="sec"><h3>Ejecución</h3>
    ${ex.length>1?`<label class="f" for="exsel">Historial<select id="exsel" class="inp" data-cambio="uiPon(['execSel','${id}'],this.value)">${ex.slice().reverse().map(x=>`<option value="${x.id}" ${x.id===selId?"selected":""}>${fdate(x.fecha)} · ${esc(x.sw)}${x===ex[ex.length-1]?" (vigente)":""}</option>`).join("")}</select></label>`:""}
    <dl class="meta" style="margin-top:8px"><dt>Fecha</dt><dd>${fdate(e.fecha)}${isLast?"":' <span class="muted">(histórica, no cuenta para el estado)</span>'}</dd><dt>HW</dt><dd>${esc(e.hw)}</dd><dt>SW</dt><dd>${esc(e.sw)}</dd><dt>Responsable</dt><dd>${esc((e.firmantes&&e.firmantes.resp)||e.operador)}</dd></dl>${aircraftBlock(e)}
    ${e.bloqueado?`<div class="note h-azul" style="margin-top:8px">Bloqueado: ${esc(e.motivo||"sin motivo indicado")}</div>`:""}</div>`+teamSection(e);
  const [v,vtxt]=validityInfo(e), p=progress(e), pc=preClosed(e), ms=measured(e);
  const vh={OK:"verde",PEND:"azul",INVAL:"rojo"}[v];
  const gate={pre:false,dur:!pc,post:!(ms||(e.bloqueado&&pc))};
  const items=f=>e.checklist.filter(i=>i.fase===f).map(i=>{const dk=docOf(i);
    const showN=i.estado==="ko"||i.estado==="na"||i.nota||NOTE_DOCS.includes(dk);
    const ph=i.estado==="na"?"Justificación (necesaria para N/A)":NOTE_DOCS.includes(dk)?"Contenido para el documento":"Comentario";
    const hasSub=i.sub&&i.sub.length, sd=hasSub?i.sub.filter(x=>x.estado!=="pend").length:0, open=hasSub&&isSubOpen(e.id,i.id);
    const subHtml=open?`<div class="sublist">${i.sub.map((x,n)=>`<div class="si">${selEstado(x.estado,gate[f],`setSub('${e.id}','${i.id}',${n},this.value)`,x.t)}<span>${esc(x.t)}${x.extra?` <span class="ob" style="color:var(--pend)">${x.extra==="permanente"?"AÑADIDO A LA PLANTILLA":"SOLO EN ESTA EJECUCIÓN"}</span>`:""}</span>${(x.estado==="ko"||x.estado==="na"||x.nota)?`<input class="inp" id="sn-${e.id}-${i.id}-${n}" value="${esc(x.nota)}" placeholder="${x.estado==="na"?"Justificación (necesaria para N/A)":"Observación"}" ${gate[f]?"disabled":""} data-cambio="setSubNota('${e.id}','${i.id}',${n},this.value)">`:""}</div>`).join("")}</div>`:"";
    return `<div class="ci">${hasSub?`<button class="cbtn ${i.estado} subtog" data-accion="toggleSub('${e.id}','${i.id}')" aria-expanded="${open}" aria-label="${open?"Plegar":"Desplegar"} sublista de ${esc(i.texto)}">${open?"▾":"▸"} ${sd}/${i.sub.length}</button>`:selEstado(i.estado,gate[f],`setChk('${e.id}','${i.id}',this.value)`,i.texto)}<span>${esc(i.texto)}${i.ob?'<span class="ob">OBLIGATORIO</span>':""}${i.extra?`<span class="ob" style="color:var(--pend)">${i.extra==="permanente"?"AÑADIDO A LA PLANTILLA":"SOLO EN ESTA EJECUCIÓN"}</span>`:""}${hasSub?`<br><span class="muted" style="font-size:12px">${i.estado==="ok"?`Verificados ${i.sub.length} de ${pl(i.sub.length,"subpunto","subpuntos")}`:`${open?"":"Despliega para verificar. "}Estado: ${ESTL[i.estado]} · se cierra al verificar todos los subpuntos`}</span>`:""}</span>${showN?`<input class="inp" id="nota-${e.id}-${i.id}" value="${esc(i.nota)}" placeholder="${ph}" ${gate[f]?"disabled":""} data-cambio="setNota('${e.id}','${i.id}',this.value)">`:""}${dk?`<div class="docbtns"><span class="muted" style="font-size:12px">Sección del documento final: ${esc(DOC_TYPES[dk].lbl)}</span></div>`:""}${subHtml}${gate[f]?"":addSubForm(e,i)}</div>`;}).join("");
  const markBtn=f=>!gate[f]&&e.checklist.some(i=>i.fase===f&&i.estado==="pend")?`<button class="btn sm" data-accion="markPhase('${e.id}','${f}')">Marcar pendientes como OK</button>`:"";
  const step=(n,title,f,hint)=>`<div class="stepb"><span><b>${n} · ${title}</b>${hint?`<br><span class="muted" style="font-size:12px">${hint}</span>`:""}</span>${f?markBtn(f):""}</div>`;
  const fase=(n,title,f,hint,extra)=>{const pend=e.checklist.filter(i=>i.fase===f&&i.estado!=="ok"&&i.estado!=="na").length, tot=e.checklist.filter(i=>i.fase===f).length;
    return `<details class="fasechk" ${phaseOpen(e.id,f)?"open":""} data-plegar="uiPon(['phOpen','${e.id}:${f}'],this.open,'')"><summary>${step(n,title,f,hint).replace('<div class="stepb">',`<div class="stepb"><span class="facnt">${tot-pend}/${tot}</span>`)}</summary>${extra||""}${items(f)}${gate[f]?"":addItemForm(e,f)}</details>`;};
  const chkAb=!(UI.chkSec&&UI.chkSec[e.id]===false);
  html+=`<details class="sec chksec" ${chkAb?"open":""} data-plegar="uiPon(['chkSec','${e.id}'],this.open,'')"><summary><h3 style="display:inline">Checklist de validación de la ejecución · ${Math.round(p*100)} %</h3></summary><div class="note h-${vh}">${vtxt}</div>
    <div class="toolbar" style="margin-top:8px">${e.informe?`<button class="btn" data-accion="openFinal('${e.id}')">Ver ${esc(e.informe.codigo)}</button>`:""}<button class="btn ${e.informe?"":"primary"}" data-accion="genFinal('${e.id}')">${e.informe?"Regenerar documento final":"Generar documento final"}</button><span class="muted" style="font-size:12px">${v==="OK"&&!firmaIssues(e).length?"Saldrá como versión final.":"Saldrá como borrador hasta que la ejecución sea válida y estén asignados todos los firmantes."}</span></div>
    <p class="muted" style="font-size:12px;margin:6px 0 0">Elige el estado de cada punto en su desplegable (o teclea 1 Pend, 2 OK, 3 KO, 4 N/A con el desplegable seleccionado). Cada fase se pliega pulsando su título. Los puntos con sublista (▸) se despliegan y se cierran solos al verificar cada subpunto; «Marcar pendientes como OK» no los toca. Los puntos que implican documentación aportan su sección al documento final único de la ejecución.</p>
    <div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="phaseAll('${e.id}',true)">Desplegar todo</button><button class="btn sm" data-accion="phaseAll('${e.id}',false)">Plegar todo</button></div>
    <div class="chk">
    ${fase(1,"Preparación","pre","Antes de medir. Su cierre habilita el registro de medidas.")}
    ${fase(2,"Ejecución y medidas","dur","Las medidas se toman aquí, con la preparación ya cerrada.",measureBlock(t,e,ev,pc,ms))}
    ${fase(3,"Cierre","post","Se habilita cuando hay medidas válidas registradas.")}
    </div>
    <p style="margin:10px 0 0;font-size:13px">Nivel de éxito: <b>${ev.lvl?TEST_ST[ev.lvl].lbl:"sin evaluar"}</b>${ev.score!==null?` · puntuación ${ev.score} / 100`:""}${ev.lvl&&!ms?' <span class="muted">(provisional, aún no cuenta)</span>':""}</p></details>`;
  html+=adjuntosHTML("ej",e,locked)+`</fieldset>`+signatureSection(t,e)+execNcBlock(t,e)+`</div>`;
  return html;
}
export function newExecForm(t,last){
  const today=new Date().toISOString().slice(0,10);
  return `<div class="panel p stack" style="border-color:var(--accent)">${ncExecWarn(t)}
    <h3 style="font-size:15px">Nueva ejecución de ${t.id}</h3>
    <div class="formgrid">
      <label class="f" for="ne-fecha">Fecha<input class="inp" type="date" id="ne-fecha" value="${today}"></label>
      <label class="f" for="ne-ac">Aeronave (S/N)<select class="inp" id="ne-ac"><option value="">Ninguna (banco o componente)</option>${(S.aeronaves||[]).map(a=>`<option value="${esc(a.sn)}" ${last&&last.aeronave===a.sn?"selected":""}>${esc(a.sn)}</option>`).join("")}</select></label>
      <label class="f" for="ne-camp">Campaña<select class="inp" id="ne-camp">${campOptions(defaultCamp({fecha:today,aeronave:last?last.aeronave:"",ensayo:t.id},last))}</select></label>
      <label class="f" for="ne-hw">HW / banco<input class="inp" id="ne-hw" value="${esc(last?last.hw:"")}"></label>
      <label class="f" for="ne-sw">SW<input class="inp" id="ne-sw" value="${esc(last?last.sw:"")}"></label>
      <label class="f" for="ne-op">Responsable del ensayo<select class="inp" id="ne-op"><option value="">Sin asignar</option>${((S.roles.find(r=>r.id==="resp")||{personas:[]}).personas).map(pn=>`<option value="${esc(pn)}" ${last&&((last.firmantes||{}).resp||last.operador)===pn?"selected":""}>${esc(pn)}</option>`).join("")}</select></label>
    </div>
    <p class="muted" style="margin:0;font-size:13px">El resto de firmantes se copia de la ejecución anterior y se puede cambiar en «Equipo y firmas». Las medidas se registran después, en el paso 2 del checklist, cuando la preparación esté cerrada.</p>
    <label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" id="ne-bloq"> Ensayo bloqueado</label>
    <label class="f" for="ne-mot">Motivo del bloqueo<input class="inp" id="ne-mot" placeholder="Solo si está bloqueado"></label>
    <div class="toolbar"><button class="btn primary" data-accion="saveExec('${t.id}')">Guardar ejecución</button><button class="btn" data-accion="uiPon('newExec',null)">Cancelar</button></div>
  </div>`;
}
export function saveExec(tid){
  const t=S.ensayos.find(x=>x.id===tid); const g=k=>document.getElementById(k).value;
  const valores={};
  const e={id:nextExecId(),ensayo:tid,fecha:g("ne-fecha")||new Date().toISOString().slice(0,10),hw:g("ne-hw")||"—",sw:g("ne-sw")||"—",operador:g("ne-op")||"—",valores,checklist:newChecklist(t.entorno,"pend",t.lista),bloqueado:document.getElementById("ne-bloq").checked,motivo:g("ne-mot"),importado:false,medidoEn:null,preCerradaEn:null,firmantes:Object.assign({},(execsOf(tid).slice(-1)[0]||{}).firmantes||{}),asistentes:[],aeronave:"",configSnap:null};
  if(g("ne-op")) e.firmantes.resp=g("ne-op"); else delete e.firmantes.resp;
  const ac=S.aeronaves.find(a=>a.sn===g("ne-ac")); if(ac){e.aeronave=ac.sn; e.configSnap=clone(ac.config); if(e.hw==="—") e.hw=ac.sn;}
  e.campana=g("ne-camp")||"";
  S.ejecuciones.push(e); UI.execSel[tid]=e.id; UI.newExec=null;
  UI.flash="Ejecución abierta. Cierra la preparación (paso 1) para habilitar el registro de medidas.";
  persist(); renderAll();
}
export function findItem(eid,iid){const e=S.ejecuciones.find(x=>x.id===eid); return e?e.checklist.find(i=>i.id===iid):null;}
export const exById=eid=>S.ejecuciones.find(x=>x.id===eid);
export function cycleChk(eid,iid){if(lockGuard(eid)) return;const it=findItem(eid,iid); if(!it) return; if(it.sub&&it.sub.length){toggleSub(eid,iid); return;} const o=["pend","ok","ko","na"]; it.estado=o[(o.indexOf(it.estado)+1)%o.length]; syncPre(exById(eid)); UI.flash=""; persist(); renderAll();}
export const ESTOPT=[["pend","PEND"],["ok","OK"],["ko","KO"],["na","N/A"]];
export function selEstado(cur,dis,on,lbl){return `<select class="csel ${cur}" ${dis?"disabled":""} data-cambio="${on}" data-tecla="chkTecla(event,this)" aria-label="Estado de ${esc(lbl)}">${ESTOPT.map(([k,l])=>`<option value="${k}" ${k===cur?"selected":""}>${l}</option>`).join("")}</select>`;}
export function setChk(eid,iid,v){if(lockGuard(eid)) return;const it=findItem(eid,iid); if(!it||it.sub&&it.sub.length) return; it.estado=v; syncPre(exById(eid)); UI.flash=""; persist(); renderAll();}
export function setSub(eid,iid,n,v){if(lockGuard(eid)) return;const e=exById(eid), it=findItem(eid,iid); if(!it||!it.sub[n]) return; it.sub[n].estado=v; syncSub(it); syncPre(e); UI.flash=""; persist(); renderAll();}
UI.phOpen=UI.phOpen||{};
export function phaseOpen(eid,f){const k=eid+":"+f; return k in UI.phOpen?UI.phOpen[k]:true;}
export function phaseAll(eid,open){["pre","dur","post"].forEach(f=>{UI.phOpen[eid+":"+f]=open;}); const e=exById(eid); if(e) e.checklist.forEach(i=>{if(i.sub&&i.sub.length) UI.subOpen[subKey(eid,i.id)]=open;}); renderAll();}
/* Pasos y subtareas añadidos al ejecutar: solo en esta ejecución o, si se marca, también en la plantilla del entorno. */
export function addItemForm(e,f){const k=e.id+":"+f; if(UI.addStep!==k) return `<div class="addstep"><button class="btn sm" data-accion="uiPon('addStep','${k}')">+ Añadir paso</button></div>`;
  return `<div class="addstep panel p stack" style="gap:6px"><label class="f">Nuevo paso<input class="inp" id="as-t" placeholder="Qué hay que comprobar"></label>
    <label class="f">Subtareas (una por línea, opcional)<textarea class="inp" id="as-s" rows="2"></textarea></label>
    <div class="toolbar"><label class="zchk"><input type="checkbox" id="as-o"> Obligatorio</label><label class="zchk"><input type="checkbox" id="as-p"> Añadir también a la checklist del entorno (permanente)</label></div>
    <div class="toolbar"><button class="btn sm primary" data-accion="addStep('${e.id}','${f}')">Añadir</button><button class="btn sm" data-accion="uiPon('addStep',null)">Cancelar</button></div></div>`;}
export function addStep(eid,f){if(lockGuard(eid)) return; const e=exById(eid), t=e&&S.ensayos.find(x=>x.id===e.ensayo), txt=gv("as-t").trim(); if(!txt){toast("Escribe el paso."); return;}
  const subs=gv("as-s").split("\n").map(x=>x.trim()).filter(Boolean), perm=document.getElementById("as-p").checked, ob=document.getElementById("as-o").checked, id="e"+Date.now().toString(36);
  const it={id,fase:f,texto:txt,ob,estado:"pend",nota:"",extra:perm?"permanente":"puntual",por:curAuthor()||"",en:new Date().toISOString()}; if(subs.length) it.sub=subs.map(s=>({t:s,estado:"pend",nota:""}));
  e.checklist.push(it); if(perm&&t&&S.plantillas[t.entorno]) S.plantillas[t.entorno].push({id,fase:f,texto:txt,ob,doc:null,sub:subs});
  UI.addStep=null; syncPre(e); persist(); renderAll(); toast(perm?`Paso añadido a esta ejecución y a la checklist de ${t.entorno}.`:"Paso añadido solo a esta ejecución.");}
export function addSubForm(e,i){const k=e.id+":"+i.id; if(UI.addSub!==k) return `<div class="addsub"><button class="btn sm ghostl" data-accion="uiPon('addSub','${k}')">+ subtarea</button></div>`;
  return `<div class="addsub stack" style="gap:6px;grid-column:1/-1"><input class="inp" id="ss-t" placeholder="Nueva subtarea"><div class="toolbar"><label class="zchk"><input type="checkbox" id="ss-p"> Añadir también a la checklist del entorno</label><button class="btn sm primary" data-accion="addSubTask('${e.id}','${i.id}')">Añadir</button><button class="btn sm" data-accion="uiPon('addSub',null)">Cancelar</button></div></div>`;}
export function addSubTask(eid,iid){if(lockGuard(eid)) return; const e=exById(eid), it=findItem(eid,iid), t=e&&S.ensayos.find(x=>x.id===e.ensayo), txt=gv("ss-t").trim(); if(!it||!txt){toast("Escribe la subtarea."); return;}
  const perm=document.getElementById("ss-p").checked;
  if(!(it.sub&&it.sub.length)) it.sub=[]; it.sub.push({t:txt,estado:"pend",nota:"",extra:perm?"permanente":"puntual"}); syncSub(it);
  if(perm&&t){const tp=(S.plantillas[t.entorno]||[]).find(x=>x.id===iid); if(tp){tp.sub=(subDefault(tp)||[]).concat([txt]);} else toast("Ese punto no está en la plantilla: la subtarea queda solo en esta ejecución.");}
  UI.addSub=null; UI.subOpen[subKey(eid,iid)]=true; syncPre(e); persist(); renderAll();}
export function setNota(eid,iid,v){if(lockGuard(eid)) return;const it=findItem(eid,iid); if(!it) return; it.nota=v; syncPre(exById(eid)); persist(); renderAll();}
export function subKey(eid,iid){return eid+":"+iid;}
export function toggleSub(eid,iid){const k=subKey(eid,iid); UI.subOpen[k]=!isSubOpen(eid,iid); renderAll();}
export function isSubOpen(eid,iid){const k=subKey(eid,iid); if(k in UI.subOpen) return UI.subOpen[k]; const it=findItem(eid,iid); return !!(it&&it.estado!=="ok");}
export function cycleSub(eid,iid,n){if(lockGuard(eid)) return;const e=exById(eid), it=findItem(eid,iid); if(!it||!it.sub[n]) return; const o=["pend","ok","ko","na"]; const x=it.sub[n]; x.estado=o[(o.indexOf(x.estado)+1)%o.length]; syncSub(it); syncPre(e); UI.flash=""; persist(); renderAll();}
export function setSubNota(eid,iid,n,v){if(lockGuard(eid)) return;const e=exById(eid), it=findItem(eid,iid); if(!it||!it.sub[n]) return; it.sub[n].nota=v; syncSub(it); syncPre(e); persist(); renderAll();}
export function markPhase(eid,f){if(lockGuard(eid)) return;const e=exById(eid); if(!e) return; e.checklist.forEach(i=>{if(i.fase===f&&i.estado==="pend"&&!(i.sub&&i.sub.length)) i.estado="ok";}); syncPre(e); UI.flash=""; persist(); renderAll();}
export function saveMeasures(eid){if(lockGuard(eid)) return;const e=exById(eid); if(!e||!preClosed(e)||e.bloqueado) return; const t=S.ensayos.find(x=>x.id===e.ensayo);
  const v={}, obs={}; let falta=null; t.criterios.forEach(c=>{const el=document.getElementById(`m-${eid}-${c.id}`); if(el&&el.value!=="") v[c.id]=c.tipo==="cual"?el.value:Number(el.value);
    if(c.tipo==="cual"){const o=(document.getElementById(`mo-${eid}-${c.id}`)||{}).value||""; if(o.trim()) obs[c.id]=o.trim(); else if(v[c.id]==="obs"&&!falta) falta=c.nombre;}});
  if(falta){toast(`Escribe las observaciones de «${falta}»: es obligatorio si cumple con observaciones.`); return;}
  e.valores=v; if(Object.keys(obs).length) e.obs=obs; else delete e.obs; e.medidoEn=new Date().toISOString(); e.importado=false; e.revs=currentRevs(t); UI.flash=""; persist(); renderAll();}
export function measureBlock(t,e,ev,pc,ms){
  if(esVeredicto(t)) return verdictBlock(t,e,pc,ms);
  const lock=!pc||e.bloqueado;
  const head=e.bloqueado?`<div class="note h-azul">Ensayo bloqueado: no se registran medidas.</div>`
    :!pc?`<div class="note h-gris">Bloqueado hasta cerrar la preparación: todos los puntos obligatorios del paso 1 en OK, o en N/A justificado.</div>`
    :(e.importado&&!e.medidoEn)?`<div class="note h-azul">Medidas importadas desde CSV, pendientes de confirmar.</div>`
    :ms?`<div class="note h-verde">Medidas registradas el ${fdt(e.medidoEn)}, después de cerrar la preparación (${fdt(e.preCerradaEn)}).</div>`
    :e.medidoEn?`<div class="note h-ambar">Estas medidas son anteriores al último cierre de la preparación. Vuelve a registrarlas.</div>`:"";
  return `<div class="stack" style="gap:6px">${head}<div class="tblwrap"><table class="ct"><thead><tr><th>Criterio</th><th>Objetivo</th><th>Aceptable</th><th>Límite</th><th>Medido</th><th>Nivel</th></tr></thead><tbody>${t.criterios.map(c=>{const l=ev.per[c.id];
    if(c.tipo==="cual") return `<tr><td>${esc(c.nombre)} <span class="muted">(cualitativo)</span></td><td colspan="3" class="muted">Cumple · con observaciones · no cumple</td><td><select class="inp" style="padding:4px 6px" id="m-${e.id}-${c.id}" aria-label="Resultado de ${esc(c.nombre)}" data-cambio="obsVisible('${e.id}','${c.id}',this.value)" ${lock?"disabled":""}><option value="">—</option>${Object.entries(CUAL).map(([k,v])=>`<option value="${k}" ${e.valores[c.id]===k?"selected":""}>${v}</option>`).join("")}</select>
      <textarea class="inp" rows="2" id="mo-${e.id}-${c.id}" aria-label="Observaciones de ${esc(c.nombre)}" placeholder="Observaciones (obligatorias si cumple con observaciones)" style="margin-top:4px;min-width:220px;font-size:12.5px;${e.valores[c.id]==="obs"||(e.obs&&e.obs[c.id])?"":"display:none"}" ${lock?"disabled":""}>${esc((e.obs&&e.obs[c.id])||"")}</textarea></td><td>${l?chip(TEST_ST[l].h,TEST_ST[l].lbl):"—"}</td></tr>`;
    return `<tr><td>${esc(c.nombre)} <span class="muted">(${esc(c.unidad)})</span></td><td>${sym(c)} ${fmt(c.obj)}</td><td>${sym(c)} ${fmt(c.acc)}</td><td>${sym(c)} ${fmt(c.lim)}</td><td><input class="inp num" style="width:72px;text-align:right;padding:4px 6px" type="number" step="any" id="m-${e.id}-${c.id}" aria-label="Medida de ${esc(c.nombre)}" value="${e.valores[c.id]!==undefined?e.valores[c.id]:""}" ${lock?"disabled":""}></td><td>${l?chip(TEST_ST[l].h,TEST_ST[l].lbl):"—"}</td></tr>`;}).join("")}</tbody></table></div>
    ${lock?"":`<div class="toolbar"><button class="btn primary sm" data-accion="saveMeasures('${e.id}')">${e.importado&&!e.medidoEn?"Confirmar medidas":"Registrar medidas"}</button></div>`}</div>`;
}


/* Paso 2 para análisis, inspecciones y demostraciones sin criterios numéricos: veredicto, conclusión e informe. */
export function verdictBlock(t,e,pc,ms){
  const lock=!pc||e.bloqueado;
  const head=e.bloqueado?`<div class="note h-azul">Actividad bloqueada: no se registra veredicto.</div>`
    :!pc?`<div class="note h-gris">Bloqueado hasta cerrar la preparación del paso 1.</div>`
    :ms?`<div class="note h-verde">Veredicto registrado el ${fdt(e.medidoEn)}, después de cerrar la preparación (${fdt(e.preCerradaEn)}).</div>`
    :e.medidoEn?`<div class="note h-ambar">Este veredicto es anterior al último cierre de la preparación. Vuelve a registrarlo.</div>`:"";
  const o=(v,l)=>`<option value="${v}" ${e.veredicto===v?"selected":""}>${l}</option>`;
  return `<div class="stack" style="gap:6px">${head}
    <div class="formgrid"><label class="f" for="vd-${esc(e.id)}">Veredicto<select class="inp" id="vd-${esc(e.id)}" ${lock?"disabled":""}>${o("","Elige…")}${Object.entries(VEREDICTO).map(([k,v])=>o(k,v)).join("")}</select></label></div>
    <label class="f" for="vc-${esc(e.id)}">Conclusión<textarea class="inp" id="vc-${esc(e.id)}" rows="3" style="font-family:var(--body);font-size:13.5px" ${lock?"disabled":""}>${esc(e.conclusion||"")}</textarea></label>
    <div class="toolbar">${lock?"":`<button class="btn primary sm" data-accion="saveVerdict('${esc(e.id)}')">Registrar veredicto</button>`}
      ${e.adjunto?`<a href="/_blob/${esc(e.adjunto.assetId)}" target="_blank" rel="noopener">${esc(e.adjunto.nombre)}</a><span class="fpc">SHA-256 ${fpShort(e.adjunto.sha256)}…</span>`:""}
      ${lock?"":`<label class="btn sm" for="rp-${esc(e.id)}">${e.adjunto?"Sustituir informe":"Adjuntar informe (PDF)"}</label><input type="file" id="rp-${esc(e.id)}" accept="application/pdf" hidden data-cambio="uploadReport('${esc(e.id)}',this)">`}</div>
    <p class="muted" style="margin:0;font-size:12px">La huella del informe adjunto forma parte del contenido firmado.</p></div>`;
}
export function saveVerdict(eid){if(lockGuard(eid)) return; const e=exById(eid); if(!e||!preClosed(e)||e.bloqueado) return; const t=S.ensayos.find(x=>x.id===e.ensayo);
  const v=gv("vd-"+eid); if(!VEREDICTO[v]) return toast("Elige un veredicto.");
  e.veredicto=v; e.conclusion=gv("vc-"+eid).trim(); e.medidoEn=new Date().toISOString(); e.importado=false; e.revs=currentRevs(t); persist(); renderAll();}
export async function uploadReport(eid,inp){if(lockGuard(eid)) return; const f=inp.files&&inp.files[0]; if(!f) return; const e=exById(eid);
  if(!SYNC.assets) return toast("Adjuntar ficheros no está disponible en esta vista (requiere permiso de colaborador o editor en el artefacto).");
  try{const buf=new Uint8Array(await f.arrayBuffer()); if(String.fromCharCode(...buf.slice(0,4))!=="%PDF") return toast("El fichero no es un PDF.");
    const r=await SYNC.assets.upload(f,{type:"application/pdf"}); e.adjunto={assetId:r.id,nombre:f.name,sha256:sha256Bytes(buf),fecha:new Date().toISOString()}; persist(); renderAll(); toast("Informe adjuntado.");}
  catch(err){toast("No se pudo subir: "+(err.code||err.message));}}

/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_drawerTest(v) { drawerTest = v; return v; }

/* Ancho del panel de detalle: arrastrando su borde izquierdo (entre 480 px y el 96 % de la ventana); se recuerda en este equipo. */
(()=>{const K="vv-drawer-w", pon=w=>document.documentElement.style.setProperty("--drawer-w",Math.round(w)+"px");
  try{const w=+localStorage.getItem(K); if(w) pon(w);}catch(e){}
  let arr=null;
  document.addEventListener("pointerdown",e=>{const a=e.target.closest&&e.target.closest(".drawer-asa"); if(!a||e.button) return; arr={a}; a.classList.add("activa"); e.preventDefault();});
  document.addEventListener("pointermove",e=>{if(!arr) return; pon(Math.min(innerWidth*0.96,Math.max(480,innerWidth-e.clientX)));});
  document.addEventListener("pointerup",()=>{if(!arr) return; arr.a.classList.remove("activa"); arr=null; try{localStorage.setItem(K,parseInt(getComputedStyle(document.documentElement).getPropertyValue("--drawer-w"))||"");}catch(e){}});
})();

/* Observaciones de un criterio cualitativo: el campo aparece al elegir «Cumple con observaciones» (y se puede usar con cualquier resultado). */
export function obsVisible(eid,cid,v){const t=document.getElementById(`mo-${eid}-${cid}`); if(!t) return; if(v==="obs"||t.value.trim()){t.style.display=""; if(v==="obs") t.focus();} else t.style.display="none";}
