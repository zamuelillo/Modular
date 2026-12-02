import { exponer } from './global.js';
import * as __este from './23-editores.js';
import {
  DEF_NIVELES, DEF_PARAMS, LVL_REQ, METODO, METODO_TIPOS, TIPO_ACT, TIPO_PLANTILLA, TIPO_PREFIJO, tipoOf, // 00-config.js
  S, UI, persist, // 02-estado.js
  esc, pl, // 03-utilidades.js
  clone, // 05-esquema.js
  askConfirm, // 09-gestion.js
  listasDe, // 15-checklists.js
  closeDrawer, renderAll, select, // 10-render.js
  closeBtn, // 17-detalle.js
  parseNum, // 20-asistente.js
  critsFromReqs, reqActivos, // 26-importacion.js
  curAuthor, toast, // 30-cripto.js
  stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Editores de requisitos y ensayos ---------- */
export const lvlIndexReq=c=>(S.niveles||DEF_NIVELES).findIndex(n=>n.req===c);
export function openReqEditor(id,preset){
  const r=id?S.requisitos.find(x=>x.id===id):null;
  const lv=(S.niveles||DEF_NIVELES);
  UI.form=r?{mode:"req",isNew:false,orig:r.id,id:r.id,nivel:r.nivel,texto:r.texto,ss:r.ss,crit:r.crit,metodo:r.metodo,padre:r.padre||"",motivo:"",errs:[]}
    :Object.assign({mode:"req",isNew:true,orig:null,id:"",nivel:lv[0]?lv[0].req:"",texto:"",ss:(S.subsistemas.find(x=>!x.padre)||{}).id||"",crit:(S.params||DEF_PARAMS).criticidades[0]||"",metodo:"T",padre:"",motivo:"",errs:[]},preset||{});
  UI.doc=null; UI.newExec=null; UI.sel={kind:"editReq",id:id||"__new"}; renderAll();
  const b=document.querySelector("aside.drawer"); if(b) b.scrollTop=0;
}
export function deriveReq(pid){const p=S.requisitos.find(x=>x.id===pid); const lv=S.niveles||DEF_NIVELES; const i=lvlIndexReq(p.nivel); const next=lv[Math.min(i+1,lv.length-1)];
  const sameLevel=S.requisitos.filter(r=>r.nivel===next.req).length+1;
  openReqEditor(null,{nivel:next.req,padre:p.id,ss:p.ss,crit:p.crit,id:`${next.req}-${String(sameLevel).padStart(2,"0")}`});}
export function fset(k,v,rerender){UI.form[k]=v; if(rerender) renderAll();}
/* Dependencias de Configuración: si cambia uno de estos elementos (o un antecesor) con una variación aplicada y la actividad es
   sensible a esa categoría, sus ejecuciones anteriores pasan a «Pendiente de re-verificación». */
const SENS={MASA:"Masa",POSICION:"Posición",ELECTRICO:"Eléctrico",GEOMETRIA:"Geometría"};
export function cfgSeccion(f){const cf=window.__VV_CFG, els=[...(cf.sistemas||[]).map(s=>[s.id,s.nombre+" (sistema)"]),...(cf.elementos||[]).filter(e=>!(cf.sistemas||[]).some(s=>s.id===e.codigo)).map(e=>[e.codigo,e.codigo+" · "+e.nombre])], disp=els.filter(([c])=>!f.dependeDe.includes(c));
  return `<div class="sec"><h3>Depende de (Configuración)</h3><div class="causes">${f.dependeDe.map(c=>`<span class="idchip" data-accion="fdep('${esc(c)}',false)" title="Quitar">${esc(c)} ×</span>`).join("")||'<span class="muted" style="font-size:13px">Ninguno: los cambios de configuración no afectan a esta actividad.</span>'}</div>
    ${disp.length?`<select class="inp" style="margin-top:6px;width:100%" aria-label="Añadir elemento de configuración" data-cambio="fdep(this.value,true)"><option value="">Añadir elemento…</option>${disp.map(([c,n])=>`<option value="${esc(c)}">${esc(n)}</option>`).join("")}</select>`:""}
    <div class="asis" style="margin-top:6px">${Object.entries(SENS).map(([k,n])=>`<label for="fsen-${k}"><input type="checkbox" id="fsen-${k}" ${f.sensibleA.includes(k)?"checked":""} data-cambio="fsen('${k}',this.checked)"><span>Sensible a ${n.toLowerCase()}</span></label>`).join("")}</div>
    <p class="muted" style="margin:4px 0 0;font-size:12px">Sin ninguna sensibilidad marcada, cualquier cambio de esos elementos la afecta.</p></div>`;}
export function fdep(c,on){if(!c) return; const f=UI.form; f.dependeDe=on?[...new Set([...f.dependeDe,c])]:f.dependeDe.filter(x=>x!==c); renderAll();}
export function fsen(k,on){const f=UI.form; f.sensibleA=on?[...new Set([...f.sensibleA,k])]:f.sensibleA.filter(x=>x!==k);}
const listaOk=f=>!!f.lista&&listasDe(f.entorno).some(l=>l.id===f.lista);
export function descendantsOf(id){const out=[]; S.requisitos.filter(r=>r.padre===id).forEach(k=>out.push(k.id,...descendantsOf(k.id))); return out;}
export function editReqView(){
  const f=UI.form, lv=S.niveles||DEF_NIVELES, P=S.params||DEF_PARAMS;
  const li=lvlIndexReq(f.nivel), blocked=new Set(f.orig?[f.orig,...descendantsOf(f.orig)]:[]);
  const padres=reqActivos().filter(r=>lvlIndexReq(r.nivel)<li&&!blocked.has(r.id));
  const affected=f.isNew?[]:S.ensayos.filter(t=>t.verifica.includes(f.orig)&&S.ejecuciones.some(e=>e.ensayo===t.id&&e.medidoEn));
  const o=(v,cur,l)=>`<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(l??v)}</option>`;
  return `<div class="dhd">${closeBtn}<span class="mono muted" style="font-size:12px">${f.isNew?"Nuevo requisito":"Editar "+esc(f.orig)}</span><h2>${f.isNew?"Nuevo requisito":"Editar requisito"}</h2></div><div class="dbody">
    ${f.errs.length?`<div class="werr"><b>Revisa:</b><ul>${f.errs.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:""}
    <div class="formgrid">
      <label class="f" for="fr-id">Identificador<input class="inp mono" id="fr-id" value="${esc(f.id)}" ${f.isNew?"":"disabled"} data-cambio="fsetId(this.value)"></label>
      <label class="f" for="fr-niv">Nivel de la V<select class="inp" id="fr-niv" data-cambio="fset('nivel',this.value,true)">${lv.map(n=>o(n.req,f.nivel,n.reqNombre)).join("")}</select></label>
      <label class="f" for="fr-ss">Subsistema<select class="inp" id="fr-ss" data-cambio="fset('ss',this.value)">${S.subsistemas.map(x=>o(x.id,f.ss,x.id+" · "+x.nombre)).join("")}</select></label>
      <label class="f" for="fr-cr">Criticidad<select class="inp" id="fr-cr" data-cambio="fset('crit',this.value)">${P.criticidades.map(c=>o(c,f.crit)).join("")}</select></label>
      <label class="f" for="fr-me">Método de verificación<select class="inp" id="fr-me" data-cambio="fset('metodo',this.value)">${Object.entries(METODO).map(([k,v])=>o(k,f.metodo,v)).join("")}</select></label>
      <label class="f" for="fr-pa">Deriva de<select class="inp" id="fr-pa" data-cambio="fset('padre',this.value)"><option value="">Ninguno (requisito raíz)</option>${padres.map(r=>o(r.id,f.padre,r.id+" · "+r.texto.slice(0,60))).join("")}</select></label>
    </div>
    <label class="f" for="fr-tx">Texto del requisito<textarea class="inp" id="fr-tx" rows="3" style="font-family:var(--body);font-size:14px" data-cambio="fset('texto',this.value)">${esc(f.texto)}</textarea></label>
    ${affected.length?`<div class="note h-ambar">Si cambias el texto, la criticidad, el nivel o el método, las evidencias de ${affected.map(t=>t.id).join(", ")} pasarán a pendientes de re-verificación.</div>
    <label class="f" for="fr-mo">Motivo del cambio (obligatorio si hay evidencias afectadas)<input class="inp" id="fr-mo" value="${esc(f.motivo)}" data-cambio="fset('motivo',this.value)"></label>`:""}
    <div class="toolbar"><button class="btn primary" data-accion="saveReq()">Guardar</button><button class="btn" data-accion="${f.orig?`select('req','${f.orig}')`:"closeDrawer()"}">Cancelar</button>
    ${f.isNew?"":`<button class="btn" style="margin-left:auto" data-accion="delReq()">Eliminar requisito</button>`}</div></div>`;
}
export function saveReq(){
  const f=UI.form, P=S.params||DEF_PARAMS, errs=[];
  ["id","texto"].forEach(k=>{const el=document.getElementById(k==="id"?"fr-id":"fr-tx"); if(el) f[k]=k==="id"?el.value.trim():el.value;});
  const mo=document.getElementById("fr-mo"); if(mo) f.motivo=mo.value;
  if(!f.id) errs.push("Falta el identificador.");
  if(f.isNew&&S.requisitos.some(r=>r.id===f.id)) errs.push(`Ya existe un requisito ${f.id}.`);
  if(!f.texto.trim()) errs.push("Falta el texto del requisito.");
  if(lvlIndexReq(f.nivel)<0) errs.push("Elige un nivel de la V.");
  if(!S.subsistemas.some(x=>x.id===f.ss)) errs.push("Elige un subsistema.");
  if(!P.criticidades.includes(f.crit)) errs.push("Elige una criticidad.");
  if(f.padre&&lvlIndexReq((S.requisitos.find(r=>r.id===f.padre)||{}).nivel)>=lvlIndexReq(f.nivel)) errs.push("El requisito padre debe estar en un nivel superior.");
  const now=new Date().toISOString();
  if(f.isNew){ if(errs.length){f.errs=errs; renderAll(); return;}
    const r={id:f.id,nivel:f.nivel,texto:f.texto.trim(),ss:f.ss,crit:f.crit,metodo:f.metodo,padre:f.padre||null,rev:1,hist:[{rev:1,fecha:now,autor:curAuthor(),cambios:"Alta del requisito",motivo:""}]};
    const lastSame=S.requisitos.map(x=>x.nivel).lastIndexOf(f.nivel); S.requisitos.splice(lastSame>=0?lastSame+1:S.requisitos.length,0,r);
    persist(); select("req",r.id); return; }
  const r=S.requisitos.find(x=>x.id===f.orig);
  const lbl={texto:"texto",crit:"criticidad",nivel:"nivel",metodo:"método"};
  const changed=Object.keys(lbl).filter(k=>String(r[k]).trim()!==String(f[k]).trim());
  const affected=S.ensayos.filter(t=>t.verifica.includes(r.id)&&S.ejecuciones.some(e=>e.ensayo===t.id&&e.medidoEn));
  if(changed.length&&affected.length&&!f.motivo.trim()) errs.push("Indica el motivo del cambio: hay evidencias que quedarán pendientes de re-verificación.");
  if(errs.length){f.errs=errs; renderAll(); return;}
  if(changed.length){r.rev=(r.rev||1)+1; r.hist=r.hist||[]; r.hist.push({rev:r.rev,fecha:now,autor:curAuthor(),cambios:"Cambia "+changed.map(k=>lbl[k]).join(", "),motivo:f.motivo.trim()});}
  Object.assign(r,{nivel:f.nivel,texto:f.texto.trim(),ss:f.ss,crit:f.crit,metodo:f.metodo,padre:f.padre||null});
  persist(); select("req",r.id);
}
export async function delReq(){
  const f=UI.form; const kids=S.requisitos.filter(r=>r.padre===f.orig);
  if(kids.length){f.errs=[`Tiene requisitos derivados (${kids.map(k=>k.id).join(", ")}): reasígnalos o elimínalos antes.`]; renderAll(); return;}
  if(!await askConfirm({titulo:`Eliminar el requisito ${f.orig}`,texto:"Se quita de la lista y de las actividades que lo verifican. Si viene de un CSV, es preferible retirarlo."})) return;
  S.requisitos=S.requisitos.filter(r=>r.id!==f.orig); S.ensayos.forEach(t=>t.verifica=t.verifica.filter(x=>x!==f.orig));
  UI.form=null; persist(); closeDrawer();
}
export function openTestEditor(id,preset){
  const t=id?S.ensayos.find(x=>x.id===id):null; const lv=S.niveles||DEF_NIVELES; const envs=Object.keys(S.plantillas||{});
  let base={mode:"test",isNew:true,orig:null,id:"",nivel:lv.length?lv[lv.length-1].test:"",nombre:"",entorno:envs[0]||"",verifica:[],subsistemas:[],criterios:[{id:"c1",nombre:"",unidad:"",dir:"<=",obj:"",acc:"",lim:""}],motivo:"",errs:[],tipo:"ensayo",lista:"",dependeDe:[],sensibleA:[],conCrit:true};
  if(t) base={mode:"test",isNew:false,orig:t.id,id:t.id,nivel:t.nivel,nombre:t.nombre,entorno:t.entorno,verifica:[...t.verifica],subsistemas:[...t.subsistemas],criterios:clone(t.criterios),motivo:"",errs:[],tipo:tipoOf(t),lista:t.lista||"",dependeDe:[...(t.dependeDe||[])],sensibleA:[...(t.sensibleA||[])],conCrit:t.criterios.length>0};
  else if(preset){Object.assign(base,preset);
    if(preset.verifica&&preset.verifica.length){const r=S.requisitos.find(x=>x.id===preset.verifica[0]); if(r){const n=lv.find(x=>x.req===r.nivel); if(n) base.nivel=n.test; base.subsistemas=[r.ss];
      const ty=(METODO_TIPOS[r.metodo]||["ensayo"])[0]; if(!preset.tipo) applyTipo(base,ty);
      base.id=nextActId(base);}}}
  UI.form=base; UI.doc=null; UI.newExec=null; UI.sel={kind:"editTest",id:id||"__new"}; renderAll();
  const b=document.querySelector("aside.drawer"); if(b) b.scrollTop=0;
}
export function nextActId(f){const pre=f.tipo==="ensayo"?f.nivel:TIPO_PREFIJO[f.tipo]; const k=S.ensayos.filter(x=>x.id.startsWith(pre+"-")).length+1; let id; let n=k; do{id=`${pre}-${String(n).padStart(2,"0")}`; n++;}while(S.ensayos.some(x=>x.id===id)); return id;}
export function applyTipo(f,ty){f.tipo=ty; const envs=Object.keys(S.plantillas||{});
  if(ty!=="ensayo"&&TIPO_PLANTILLA[ty]&&S.plantillas[TIPO_PLANTILLA[ty]]) f.entorno=TIPO_PLANTILLA[ty];
  else if(ty==="ensayo"&&Object.values(TIPO_PLANTILLA).includes(f.entorno)) f.entorno=envs.find(k=>!Object.values(TIPO_PLANTILLA).includes(k))||envs[0]||"";
  f.conCrit=ty==="ensayo";}
export function ftipo(ty){const f=UI.form; const auto=f.isNew&&(!f.id||f.id===nextActId(f)); applyTipo(f,ty); if(auto) f.id=nextActId(f); renderAll();}
export function fcrit(i,k,v){UI.form.criterios[i][k]=v;}
export function fcritTipo(i,v){const c=UI.form.criterios[i]; if(v==="cual") c.tipo="cual"; else delete c.tipo; renderAll();}
export function fcritAdd(){const c=UI.form.criterios; let m=0; c.forEach(x=>{const n=parseInt(String(x.id).replace(/\D/g,""))||0; if(n>m) m=n;}); c.push({id:"c"+(m+1),nombre:"",unidad:"",dir:"<=",obj:"",acc:"",lim:""}); renderAll();}
export function fcritDel(i){UI.form.criterios.splice(i,1); renderAll();}
/* Añade los criterios de aceptación de los requisitos que verifica la actividad (sin duplicar por nombre). */
export function fcritFromReqs(){const f=UI.form, keep=f.criterios.filter(c=>String(c.nombre).trim()||String(c.obj).trim()), add=critsFromReqs(f.verifica,keep);
  if(!add.length){toast("Los requisitos que verifica no tienen criterios nuevos que traer."); return;}
  f.criterios=keep.concat(add); f.conCrit=true; renderAll(); toast(`${pl(add.length,"criterio añadido","criterios añadidos")} desde los requisitos.`);}
export function fver(rid,on){const f=UI.form; f.verifica=f.verifica.filter(x=>x!==rid); if(on) f.verifica.push(rid); renderAll();}
export function fss(id,on){const f=UI.form; f.subsistemas=f.subsistemas.filter(x=>x!==id); if(on) f.subsistemas.push(id); renderAll();}
export function editTestView(){
  const f=UI.form, lv=S.niveles||DEF_NIVELES, envs=Object.keys(S.plantillas||{});
  const o=(v,cur,l)=>`<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(l??v)}</option>`;
  const hasEv=!f.isNew&&S.ejecuciones.some(e=>e.ensayo===f.orig&&e.medidoEn);
  const nEx=f.isNew?0:S.ejecuciones.filter(e=>e.ensayo===f.orig).length;
  const avail=reqActivos().filter(r=>!f.verifica.includes(r.id));
  return `<div class="dhd">${closeBtn}<span class="mono muted" style="font-size:12px">${f.isNew?"Nueva actividad":"Editar "+esc(f.orig)}</span><h2>${f.isNew?"Nueva actividad de verificación":"Editar actividad"}</h2></div><div class="dbody">
    ${f.errs.length?`<div class="werr"><b>Revisa:</b><ul>${f.errs.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:""}
    <div class="formgrid">
      <label class="f" for="ft-tipo">Tipo<select class="inp" id="ft-tipo" data-cambio="ftipo(this.value)">${Object.entries(TIPO_ACT).map(([k,v])=>o(k,f.tipo,v)).join("")}</select></label>
      <label class="f" for="ft-id">Identificador<input class="inp mono" id="ft-id" value="${esc(f.id)}" ${f.isNew?"":"disabled"} data-cambio="fsetId(this.value)"></label>
      <label class="f" for="ft-niv">Nivel de la V<select class="inp" id="ft-niv" data-cambio="fset('nivel',this.value)">${lv.map(n=>o(n.test,f.nivel,n.testNombre)).join("")}</select></label>
      <label class="f" for="ft-env">Entorno<select class="inp" id="ft-env" data-cambio="fset('entorno',this.value,true)">${envs.map(x=>o(x,f.entorno)).join("")}</select></label>
      <label class="f" for="ft-lista">Checklist<select class="inp" id="ft-lista" data-cambio="fset('lista',this.value)"><option value="">Predeterminada de ${esc(f.entorno)}</option>${listasDe(f.entorno).map(l=>`<option value="${esc(l.id)}" ${f.lista===l.id?"selected":""}>${esc(l.nombre)}</option>`).join("")}</select></label>
    </div>
    <label class="f" for="ft-no">Nombre<input class="inp" id="ft-no" value="${esc(f.nombre)}" data-cambio="fset('nombre',this.value)"></label>
    <div class="sec"><h3>Requisitos que verifica</h3><div class="causes">${f.verifica.map(r=>`<span class="idchip" data-accion="fver('${esc(r)}',false)" title="Quitar">${esc(r)} ×</span>`).join("")||'<span class="muted" style="font-size:13px">Ninguno todavía.</span>'}</div>
      ${avail.length?`<select class="inp" style="margin-top:6px;width:100%" aria-label="Añadir requisito" data-cambio="fverSi(this.value)"><option value="">Añadir requisito…</option>${Object.keys(LVL_REQ).map(lvc=>{const rs=avail.filter(r=>r.nivel===lvc); return rs.length?`<optgroup label="${esc(LVL_REQ[lvc])}">${rs.map(r=>`<option value="${esc(r.id)}">${esc(r.id)} · ${esc(r.texto.slice(0,70))}</option>`).join("")}</optgroup>`:"";}).join("")}</select>`:""}</div>
    ${(typeof window!=="undefined"&&window.__VV_CFG)?cfgSeccion(f):""}
    <div class="sec"><h3>Subsistemas implicados</h3><div class="asis">${S.subsistemas.map((x,k)=>`<label for="fts-${k}"><input type="checkbox" id="fts-${k}" ${f.subsistemas.includes(x.id)?"checked":""} data-cambio="fss('${esc(x.id)}',this.checked)"><span><span class="mono">${esc(x.id)}</span> ${esc(x.nombre)}</span></label>`).join("")}</div></div>
    ${f.tipo!=="ensayo"?`<label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="ft-cc" ${f.conCrit?"checked":""} data-cambio="uiPon(['form','conCrit'],this.checked)"> Evaluar con criterios numéricos (si no, se registra un veredicto: cumple, cumple con observaciones o no cumple)</label>${!f.conCrit&&f.verifica.some(id=>((S.requisitos.find(r=>r.id===id)||{}).criterios||[]).length)?`<button class="btn sm" style="align-self:flex-start" data-accion="fcritFromReqs()">Traer criterios de los requisitos</button>`:""}`:""}
    ${f.tipo==="ensayo"||f.conCrit?`<div class="sec"><h3>Criterios de éxito</h3><div class="tblwrap"><table class="wtbl"><thead><tr><th>Criterio</th><th>Unidad</th><th>Sentido</th><th>Objetivo</th><th>Aceptable</th><th>Límite</th><th></th></tr></thead><tbody>
      ${f.criterios.map((c,i)=>`<tr><td><input class="inp" aria-label="Criterio" value="${esc(c.nombre)}" placeholder="${c.tipo==="cual"?"Ej.: El paracaídas se despliega correctamente":""}" data-cambio="fcrit(${i},'nombre',this.value)"><select class="inp" style="margin-top:4px" aria-label="Tipo de criterio" data-cambio="fcritTipo(${i},this.value)"><option value="num" ${c.tipo!=="cual"?"selected":""}>Numérico</option><option value="cual" ${c.tipo==="cual"?"selected":""}>Cualitativo (cumple / no cumple)</option></select></td>${c.tipo==="cual"?`<td colspan="5" class="muted" style="font-size:12.5px">Se registra en la ejecución: cumple, cumple con observaciones o no cumple.</td>`:`<td><input class="inp" style="width:70px" aria-label="Unidad" value="${esc(c.unidad)}" data-cambio="fcrit(${i},'unidad',this.value)"></td><td><select class="inp" aria-label="Sentido" data-cambio="fcrit(${i},'dir',this.value)">${o("<=",c.dir,"≤ (máximo)")}${o(">=",c.dir,"≥ (mínimo)")}</select></td>${["obj","acc","lim"].map(k=>`<td><input class="inp num" style="width:78px" type="number" step="any" aria-label="${k}" value="${esc(c[k])}" data-cambio="fcrit(${i},'${k}',this.value)"></td>`).join("")}`}<td><button class="btn sm" data-accion="fcritDel(${i})">Quitar</button></td></tr>`).join("")}
      </tbody></table></div><div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="fcritAdd()">Añadir criterio</button>${f.verifica.some(id=>((S.requisitos.find(r=>r.id===id)||{}).criterios||[]).length)?`<button class="btn sm" data-accion="fcritFromReqs()">Traer de los requisitos</button>`:""}</div>
      <p class="muted" style="font-size:12px;margin:6px 0 0">Objetivo, aceptable y límite deben ir en orden: de menor a mayor si el sentido es ≤, de mayor a menor si es ≥.</p></div>`:""}
    ${hasEv?`<div class="note h-ambar">Esta actividad tiene evidencias. Si cambias criterios, tipo, entorno o nivel, pasarán a pendientes de re-verificación.</div>
    <label class="f" for="ft-mo">Motivo del cambio (obligatorio en ese caso)<input class="inp" id="ft-mo" value="${esc(f.motivo)}" data-cambio="fset('motivo',this.value)"></label>`:""}
    <div class="toolbar"><button class="btn primary" data-accion="saveTest()">Guardar</button><button class="btn" data-accion="${f.orig?`select('test','${f.orig}')`:"closeDrawer()"}">Cancelar</button>
    ${f.isNew?"":`<button class="btn" style="margin-left:auto" data-accion="delTest()">Eliminar actividad</button>`}</div></div>`;
}
export function saveTest(){
  const f=UI.form, errs=[], lv=S.niveles||DEF_NIVELES;
  const g=id=>{const el=document.getElementById(id); return el?el.value:null;};
  if(g("ft-id")!==null&&f.isNew) f.id=g("ft-id").trim(); if(g("ft-no")!==null) f.nombre=g("ft-no"); if(g("ft-mo")!==null) f.motivo=g("ft-mo");
  if(!f.id) errs.push("Falta el identificador."); if(f.isNew&&S.ensayos.some(t=>t.id===f.id)) errs.push(`Ya existe una actividad ${f.id}.`);
  if(!f.nombre.trim()) errs.push("Falta el nombre de la actividad.");
  if(!lv.some(n=>n.test===f.nivel)) errs.push("Elige un nivel de la V."); if(!(S.plantillas||{})[f.entorno]) errs.push("Elige un entorno con checklist.");
  const useCrit=f.tipo==="ensayo"||f.conCrit; if(!useCrit) f.criterios=[];
  if(useCrit&&!f.criterios.length) errs.push("Añade al menos un criterio de éxito.");
  const crit=f.criterios.map(c=>{if(c.tipo==="cual"){const n={id:c.id,tipo:"cual",nombre:String(c.nombre).trim()}; if(!n.nombre) errs.push("Todos los criterios necesitan nombre."); return n;}
    const n={id:c.id,nombre:String(c.nombre).trim(),unidad:String(c.unidad).trim(),dir:c.dir,obj:parseNum(c.obj),acc:parseNum(c.acc),lim:parseNum(c.lim)};
    if(!n.nombre) errs.push("Todos los criterios necesitan nombre.");
    if([n.obj,n.acc,n.lim].some(isNaN)) errs.push(`Criterio «${n.nombre||"sin nombre"}»: objetivo, aceptable y límite deben ser números.`);
    else if(n.dir==="<="?!(n.obj<=n.acc&&n.acc<=n.lim):!(n.obj>=n.acc&&n.acc>=n.lim)) errs.push(`Criterio «${n.nombre}»: los umbrales no están en orden para el sentido ${n.dir==="<="?"≤":"≥"}.`);
    return n;});
  const now=new Date().toISOString();
  if(f.isNew){ if(errs.length){f.errs=[...new Set(errs)]; renderAll(); return;}
    const t={id:f.id,tipo:f.tipo,nivel:f.nivel,nombre:f.nombre.trim(),entorno:f.entorno,verifica:f.verifica,subsistemas:f.subsistemas,criterios:crit,...(listaOk(f)?{lista:f.lista}:{}),...(f.dependeDe.length?{dependeDe:f.dependeDe,sensibleA:f.sensibleA}:{}),rev:1,hist:[{rev:1,fecha:now,autor:curAuthor(),cambios:"Alta de la actividad",motivo:""}]};
    S.ensayos.push(t); persist(); select("test",t.id); return; }
  const t=S.ensayos.find(x=>x.id===f.orig); const ch=[];
  if(stable(t.criterios)!==stable(crit)) ch.push("criterios"); if(tipoOf(t)!==f.tipo) ch.push("tipo"); if(t.entorno!==f.entorno) ch.push("entorno"); if(t.nivel!==f.nivel) ch.push("nivel");
  const hasEv=S.ejecuciones.some(e=>e.ensayo===t.id&&e.medidoEn);
  if(ch.length&&hasEv&&!f.motivo.trim()) errs.push("Indica el motivo del cambio: hay evidencias que quedarán pendientes de re-verificación.");
  if(errs.length){f.errs=[...new Set(errs)]; renderAll(); return;}
  if(ch.length){t.rev=(t.rev||1)+1; t.hist=t.hist||[]; t.hist.push({rev:t.rev,fecha:now,autor:curAuthor(),cambios:"Cambia "+ch.join(", "),motivo:f.motivo.trim()});}
  Object.assign(t,{tipo:f.tipo,nivel:f.nivel,nombre:f.nombre.trim(),entorno:f.entorno,verifica:f.verifica,subsistemas:f.subsistemas,criterios:crit}); if(listaOk(f)) t.lista=f.lista; else delete t.lista;
  if(f.dependeDe.length){t.dependeDe=f.dependeDe; t.sensibleA=f.sensibleA;} else {delete t.dependeDe; delete t.sensibleA;}
  persist(); select("test",t.id);
}
export async function delTest(){const f=UI.form; const nEx=S.ejecuciones.filter(e=>e.ensayo===f.orig).length; if(!await askConfirm({titulo:`Eliminar la actividad ${f.orig}`,texto:nEx?`Se borran también ${pl(nEx,"ejecución","ejecuciones")} con sus firmas y evidencias. No se puede deshacer.`:"La actividad no tiene ejecuciones."})) return;
  S.ensayos=S.ensayos.filter(t=>t.id!==f.orig); S.ejecuciones=S.ejecuciones.filter(e=>e.ensayo!==f.orig); UI.form=null; persist(); closeDrawer();}


/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_openReqEditor(v) { openReqEditor = v; return v; }
export function set_deriveReq(v) { deriveReq = v; return v; }
export function set_saveTest(v) { saveTest = v; return v; }
