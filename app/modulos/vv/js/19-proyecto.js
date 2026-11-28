import { exponer } from './global.js';
import * as __este from './19-proyecto.js';
import {
  C, DB, S, UI, persist, set_S, // 02-estado.js
  chip, esc, fdate, pl, tchip, tutBlock, // 03-utilidades.js
  execEval, lastExec, validity, // 04-motor.js
  SCHEMA_VERSION, clone, migrate, // 05-esquema.js
  askConfirm, // 09-gestion.js
  renderAll, select, // 10-render.js
  allPeople, configDiff, // 18-roles-aeronaves.js
  campPanel, // 25-campanas.js
  policyPanel, rolesSigBox, // 33-roles-firma.js
  SYNC, listenProject, syncProject, // 40-sync.js
  VINC, // 42-vinculo.js
} from './vv.js';
exponer(__este);
/* ---------- Proyecto ---------- */
export function viewRoles(){
  const roles=(S.roles||[]).map((r,i)=>`<div class="lrow prow" style="cursor:default"><input class="inp" aria-label="Nombre del rol" value="${esc(r.nombre)}" data-cambio="setRol(${i},'nombre',this.value)"><input class="inp" aria-label="Responsables de ${esc(r.nombre)}" value="${esc(r.personas.join(", "))}" placeholder="Nombres separados por comas" data-cambio="setRol(${i},'personas',this.value)">${["chief","cal","claves"].includes(r.id)?'<span class="sub" style="align-self:center">Rol fijo</span>':`<button class="btn sm" data-accion="delRol(${i})">Quitar</button>`}</div>`).join("");
  const people=allPeople().map(pp=>{const asign=S.ejecuciones.filter(e=>Object.values(e.firmantes||{}).includes(pp.nombre));
    const pend=asign.filter(e=>{const t=S.ensayos.find(x=>x.id===e.ensayo); return t&&lastExec(t.id)===e&&validity(e)!=="OK";}).length;
    return `<div class="lrow pplrow" style="cursor:default"><span><b>${esc(pp.nombre)}</b></span><span class="sub">${esc(pp.roles.join(", "))}</span><span class="sub num">${asign.length} ${asign.length===1?"ejecución":"ejecuciones"} como firmante${pend?` · ${pend} vigente${pend===1?"":"s"} sin cerrar`:""}</span></div>`;}).join("");
  return `<div class="stack">${rolesSigBox()}
  <div class="panel"><div class="p"><h2 style="font-size:17px">Roles y responsables</h2><p class="muted" style="margin:4px 0 0;font-size:13px">En cada ejecución se elige, de estas listas, quién firma cada rol y quién asiste al briefing.</p></div>
    <div class="list">${roles}<div class="lrow prow" style="cursor:default"><input class="inp" id="nr-n" placeholder="Nuevo rol"><input class="inp" id="nr-p" placeholder="Responsables, separados por comas"><button class="btn sm primary" data-accion="addRol()">Añadir</button></div></div></div>
  <div class="panel"><div class="p"><h2 style="font-size:17px">Personas del proyecto</h2><p class="muted" style="margin:4px 0 0;font-size:13px">Se obtiene de la lista de roles. Para cambiar a una persona de rol, edita los responsables arriba.</p></div>
    <div class="list">${people||'<div class="p muted">Todavía no hay personas asignadas a ningún rol.</div>'}</div></div>
  </div>`;
}
export function viewProyecto(){
  const ssOpts=cur=>S.subsistemas.map(x=>`<option value="${x.id}" ${x.id===cur?"selected":""}>${x.id} · ${esc(x.nombre)}</option>`).join("");
  const acs=(S.aeronaves||[]).map((a,ai)=>{const nEx=S.ejecuciones.filter(e=>e.aeronave===a.sn).length;
    const nRe=S.ejecuciones.filter(e=>e.aeronave===a.sn&&lastExec(e.ensayo)===e&&configDiff(e).length).length;
    const open=!!UI.acOpen[a.sn];
    return `<details class="panel acard" ${open?"open":""} data-plegar="uiPon(['acOpen','${esc(a.sn)}'],this.open,'')"><summary class="acsum"><span class="acarrow" aria-hidden="true">▸</span><span class="mono" style="font-size:17px;font-weight:600">${esc(a.sn)}</span><span class="muted" style="font-size:13px">${esc(a.modelo)} · ${esc(a.estado)}</span><span class="acmeta">${nRe?chip("ambar",`${nRe} por revisar`):""}<span class="muted" style="font-size:12px">${pl(a.config.length,"elemento","elementos")} · ${nEx} ${nEx===1?"ejecución":"ejecuciones"}</span></span></summary><div class="p stack" style="gap:8px;padding-top:0">${nEx?`<div class="toolbar"><button class="btn sm" data-accion="openZip({sn:'${esc(a.sn)}'})">ZIP de evidencias de ${esc(a.sn)}</button></div>`:""}${acExecs(a)}
      <div class="formgrid"><label class="f" for="acm-${ai}">Modelo<input class="inp" id="acm-${ai}" value="${esc(a.modelo)}" data-cambio="setAc(${ai},'modelo',this.value)"></label><label class="f" for="ace-${ai}">Estado<input class="inp" id="ace-${ai}" value="${esc(a.estado)}" data-cambio="setAc(${ai},'estado',this.value)"></label></div></div>
      <div class="tblwrap"><table class="ct cfgt"><thead><tr><th>Elemento</th><th>P/N</th><th>S/N</th><th>Versión</th><th></th></tr></thead><tbody>${a.config.map((c,ci)=>`<tr><td><select class="inp" aria-label="Elemento" data-cambio="setCfg(${ai},${ci},'ss',this.value)">${ssOpts(c.ss)}</select></td><td><input class="inp" aria-label="P/N" value="${esc(c.pn)}" data-cambio="setCfg(${ai},${ci},'pn',this.value)"></td><td><input class="inp" aria-label="S/N" value="${esc(c.ns)}" data-cambio="setCfg(${ai},${ci},'ns',this.value)"></td><td><input class="inp" aria-label="Versión" value="${esc(c.ver)}" data-cambio="setCfg(${ai},${ci},'ver',this.value)"></td><td><button class="btn sm" data-accion="delCfg(${ai},${ci})">Quitar</button></td></tr>`).join("")}</tbody></table></div>
      <div class="p toolbar"><button class="btn sm" data-accion="addCfg(${ai})">Añadir elemento</button><label class="f" for="dup-${ai}" style="flex-direction:row">Duplicar como nuevo S/N <input class="inp" id="dup-${ai}" placeholder="Ej.: P2-03" style="width:110px"></label><button class="btn sm" data-accion="dupAc(${ai})">Duplicar</button></div></details>`;}).join("");
  return `<div class="stack">
  <div class="panel p stack"><h2 style="font-size:17px">Proyecto</h2>
    <div class="formgrid"><label class="f" for="pj-n">Nombre${SYNC.mode==="db"?`<input class="inp" id="pj-n" value="${esc(S.proyecto.nombre)}" disabled title="El nombre es del proyecto: lo cambia un superusuario en la pantalla inicial">`:`<input class="inp" id="pj-n" value="${esc(S.proyecto.nombre)}" data-cambio="proyPon(['proyecto','nombre'],this.value)">`}</label><label class="f" for="pj-f">Fase<input class="inp" id="pj-f" value="${esc(S.proyecto.fase)}" data-cambio="proyPon(['proyecto','fase'],this.value)"></label></div>
    ${SYNC.mode==="db"?`<p class="muted" style="margin:0;font-size:12px;border-top:1px solid var(--line);padding-top:10px">Este es el proyecto de V&amp;V del proyecto activo (<span class="mono">${esc(VINC.P||"")}</span>). Cada proyecto tiene uno solo; el proyecto se abre, crea, importa o exporta en la <a href="../../inicio.html?elegir">pantalla inicial</a>.</p>`:`<div class="toolbar" style="border-top:1px solid var(--line);padding-top:10px"><button class="btn primary" data-accion="wizOpen('nuevo')">Nuevo proyecto con asistente</button><button class="btn" data-accion="wizOpen('dup')">Duplicar este proyecto</button><button class="btn" style="margin-left:auto" data-accion="openModal('proyectos')">Gestionar proyectos</button></div><p class="muted" style="margin:0;font-size:12px">El asistente recoge los niveles de la V, los parámetros de propagación, los subsistemas, los entornos y checklists, los requisitos y actividades, los roles y las aeronaves. Al duplicar se parte de un proyecto existente y se elige qué copiar; las ejecuciones no se copian nunca. Cambia de proyecto con el selector de la cabecera.</p>`}</div>
  ${campPanel()}
  ${policyPanel()}
  <div class="stack"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="font-size:17px">Aeronaves y configuración por número de serie</h2>${(S.aeronaves||[]).length?`<span class="toolbar"><button class="btn sm" data-accion="acAbrirTodas()">Desplegar todas</button><button class="btn sm" data-accion="uiPon('acOpen',{})">Plegar todas</button></span>`:""}</div>${cfgCompare()}${acs||'<p class="muted">Sin aeronaves todavía.</p>'}
    <div class="panel p formgrid"><label class="f" for="na-sn">Nuevo número de serie<input class="inp" id="na-sn" placeholder="Ej.: P2-03"></label><label class="f" for="na-m">Modelo<input class="inp" id="na-m" placeholder="Ej.: UAV-X1 · Prototipo P2"></label><div style="display:flex;align-items:end"><button class="btn primary" data-accion="addAc()">Añadir aeronave</button></div></div></div>
  </div>`;
}
export function cfgCompare(){
  const acs=S.aeronaves||[]; if(acs.length<1) return "";
  const keys=[...new Set(acs.flatMap(a=>a.config.map(c=>c.ss)))];
  const order=S.subsistemas.map(x=>x.id); keys.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
  const rows=keys.map(k=>{const cells=acs.map(a=>a.config.find(c=>c.ss===k)); const sig=cells.map(c=>c?c.pn+"|"+c.ver:"—"); const differs=new Set(sig).size>1;
    return `<tr class="${differs?"cdiff":""}"><td>${esc(k)}<br><span class="muted">${esc(C.SS[k]?C.SS[k].nombre:"")}</span></td>${cells.map(c=>c?`<td><b>${esc(c.ver)}</b><br><span class="muted">${esc(c.pn)} · ${esc(c.ns||"sin S/N")}</span></td>`:'<td class="muted">No instalado</td>').join("")}</tr>`;}).join("");
  const nd=keys.filter(k=>new Set(acs.map(a=>{const c=a.config.find(x=>x.ss===k); return c?c.pn+"|"+c.ver:"—";})).size>1).length;
  return `<details class="panel" ${UI.cmpOpen?"open":""} data-plegar="uiPon('cmpOpen',this.open,'')"><summary class="acsum"><span class="acarrow" aria-hidden="true">▸</span><b>Comparar todas las configuraciones</b><span class="acmeta muted" style="font-size:12px">${pl(acs.length,"aeronave","aeronaves")} · ${pl(keys.length,"elemento","elementos")}${nd?` · ${nd} con versión o P/N distinto`:" · todas iguales"}</span></summary><div class="tblwrap" style="padding:0 12px 12px"><table class="ct cmp"><thead><tr><th>Elemento</th>${acs.map(a=>`<th>${esc(a.sn)}<br><span class="muted" style="font-weight:400">${esc(a.estado)}</span></th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div></details>`;
}
export function acExecs(a){
  const ex=S.ejecuciones.filter(e=>e.aeronave===a.sn).slice().sort((x,y)=>x.fecha<y.fecha?1:x.fecha>y.fecha?-1:0);
  if(!ex.length) return "";
  const rows=ex.map(e=>{const t=S.ensayos.find(x=>x.id===e.ensayo); if(!t) return ""; const last=lastExec(t.id)===e;
    const ev=execEval(t,e), v=validity(e); const st=e.bloqueado?"BLOQ":v==="INVAL"?"INVAL":v==="PEND"?"PEND":(ev.lvl||"PEND");
    const diff=configDiff(e);
    return `<div class="row" data-accion="openExec('${t.id}','${e.id}')" tabindex="0" data-intro="openExec('${t.id}','${e.id}')"><span class="rowname"><span class="mono" style="font-weight:600">${t.id}</span><span>${esc(t.nombre)}<br><span class="muted" style="font-size:12px">${fdate(e.fecha)} · ${esc(e.sw)}${last?"":" · histórica"}${diff.length?` · ${last?"configuración cambiada en":"configuración distinta de la actual en"} ${esc(diff.join(", "))}`:""}</span></span></span><span style="display:flex;gap:6px;align-items:center">${diff.length&&last?chip("ambar","Revisar re-verificación"):""}${tchip(st)}</span></div>`;}).join("");
  const nDiff=ex.filter(e=>configDiff(e).length&&lastExec(e.ensayo)===e).length;
  return `<details ${nDiff?"open":""}><summary style="cursor:pointer;font-size:13px">Ver ejecuciones${nDiff?` · ${nDiff} vigente${nDiff===1?"":"s"} con la configuración cambiada desde la ejecución`:""}</summary><div class="list" style="margin-top:6px;border:1px solid var(--line);border-radius:8px;overflow:hidden">${rows}</div></details>`;
}
export function openExec(tid,eid){UI.execSel[tid]=eid; select("test",tid);}
export function setRol(i,f,v){const r=S.roles[i]; if(f==="personas") r.personas=v.split(",").map(x=>x.trim()).filter(Boolean); else r.nombre=v.trim()||r.nombre; persist(); renderAll();}
export async function delRol(i){if(!await askConfirm({titulo:`Eliminar el rol «${S.roles[i].nombre}»`,texto:"Las ejecuciones que lo usaban dejarán de pedir esa firma."})) return; S.roles.splice(i,1); persist(); renderAll();}
export function addRol(){const n=document.getElementById("nr-n").value.trim(); if(!n) return; S.roles.push({id:"r"+Date.now().toString(36),nombre:n,personas:document.getElementById("nr-p").value.split(",").map(x=>x.trim()).filter(Boolean)}); persist(); renderAll();}
export function setAc(ai,f,v){S.aeronaves[ai][f]=v; persist(); renderAll();}
export function setCfg(ai,ci,f,v){S.aeronaves[ai].config[ci][f]=v; persist(); renderAll();}
export function addCfg(ai){S.aeronaves[ai].config.push({ss:S.subsistemas[0]?S.subsistemas[0].id:"",pn:"",ns:"",ver:""}); persist(); renderAll();}
export function delCfg(ai,ci){S.aeronaves[ai].config.splice(ci,1); persist(); renderAll();}
export function addAc(){const sn=document.getElementById("na-sn").value.trim(); if(!sn||S.aeronaves.some(a=>a.sn===sn)) return; S.aeronaves.push({sn,modelo:document.getElementById("na-m").value.trim()||S.proyecto.nombre,estado:"En integración",config:S.aeronaves[0]?clone(S.aeronaves[0].config).map(c=>({...c,ns:""})):[]}); persist(); renderAll();}
export function dupAc(ai){const sn=document.getElementById("dup-"+ai).value.trim(); if(!sn||S.aeronaves.some(a=>a.sn===sn)) return; const a=clone(S.aeronaves[ai]); a.sn=sn; a.estado="En integración"; a.config=a.config.map(c=>({...c,ns:""})); S.aeronaves.push(a); persist(); renderAll();}
export function switchProject(i){
  if(tutBlock()) {renderAll(); return;}
  if(SYNC.mode==="db"){ if(S.id!=="__loading"&&!SYNC.loading) syncProject(S); DB.activo=+i; set_S(DB.proyectos[DB.activo]); try{localStorage.setItem("vv-activo-pid",S.id);}catch(e){} UI.sel=null; UI.doc=null; UI.execSel={}; listenProject(S); renderAll(); return; }
  persist(); DB.activo=+i; set_S(DB.proyectos[DB.activo]); if(migrate()<SCHEMA_VERSION) persist(); UI.sel=null; UI.doc=null; UI.execSel={}; persist(); renderAll();}
export function newProject(){if(tutBlock()) return;const n=document.getElementById("np-n").value.trim(); if(!n) return;
  const P={proyecto:{nombre:n,fase:document.getElementById("np-f").value.trim()||"Prototipo"},subsistemas:[{id:"SYS",nombre:n+" (sistema completo)",padre:null}],requisitos:[],ensayos:[],plantillas:clone(S.plantillas),ejecuciones:[],roles:S.roles.map(r=>({id:r.id,nombre:r.nombre,personas:[]})),aeronaves:[]};
  persist(); DB.proyectos.push(P); switchProject(DB.proyectos.length-1);}


/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_setRol(v) { setRol = v; return v; }
export function set_viewRoles(v) { viewRoles = v; return v; }
