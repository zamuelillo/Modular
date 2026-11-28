import { exponer } from './global.js';
import * as __este from './37-configuracion.js';
import {
  DEF_NIVELES, DEF_PARAMS, // 00-config.js
  S, UI, persist, set_S, // 02-estado.js
  esc, pl, // 03-utilidades.js
  compute, // 04-motor.js
  subDefault, // 05-esquema.js
  backupProject, // 06-copias.js
  markDirty, // 08-indices.js
  askConfirm, openModal, renderModal, // 09-gestion.js
  renderAll, // 10-render.js
  DOC_TYPES, // 21-documentos.js
  fileStamp, toCSV, // 24-matriz.js
  normKey, parseCsvText, // 26-importacion.js
  gv, toast, // 30-cripto.js
  saveFile, // 35-exportacion.js
  projSlug, // 36-informes.js
  stable, // 40-sync.js
  vincOn, vincSync, // 42-vinculo.js
} from './vv.js';
exponer(__este);
/* ---------- Parámetros del proyecto y checklists por CSV ----------
   Todo cambio se valida contra lo que está en uso, renombrar actualiza referencias,
   y si el cambio altera estados calculados se avisa antes de aplicarlo (con copia de seguridad). */

/* ---- Impacto de un cambio en los estados calculados ---- */
export function stateImpact(mutate){
  const saved=S, before=compute(); let after;
  try{ const P=JSON.parse(JSON.stringify(saved)); mutate(P); set_S(P); markDirty(); after=compute(); }
  finally{ set_S(saved); markDirty(); }
  let req=0, ss=0, act=0;
  saved.requisitos.forEach(r=>{if(after.reqEff[r.id]!==undefined&&before.reqEff[r.id]!==after.reqEff[r.id]) req++;});
  saved.subsistemas.forEach(s=>{if(after.ssEff[s.id]!==undefined&&before.ssEff[s.id]!==after.ssEff[s.id]) ss++;});
  saved.ensayos.forEach(t=>{if(after.test[t.id]&&before.test[t.id].st!==after.test[t.id].st) act++;});
  return {req,ss,act,total:req+ss+act};
}
export function impactText(im){return im.total?`Cambiará el estado calculado de ${[im.req?pl(im.req,"requisito"):"",im.ss?pl(im.ss,"subsistema"):"",im.act?pl(im.act,"actividad","actividades"):""].filter(Boolean).join(", ")}.`:"No cambia ningún estado calculado.";}
/* Aplica un cambio: avisa si altera estados, hace copia y registra. */
export async function applyParam(titulo,mutate,{silentIfNoImpact=true,detalle=""}={}){
  const im=stateImpact(mutate);
  if(im.total||!silentIfNoImpact){ if(!await askConfirm({titulo,html:`${esc(detalle)}${detalle?" ":""}<b>${esc(impactText(im))}</b>${im.total?" Se guardará antes una copia de seguridad.":""}`,accion:"Aplicar",peligro:false})){renderAll(); return false;} }
  if(im.total) backupProject(S,"Antes de cambiar parámetros: "+titulo);
  mutate(S); persist(); renderAll(); if(im.total) toast(impactText(im)); return true;
}

/* ---- Niveles de la V ---- */
export const lvlUsedReq=c=>S.requisitos.some(r=>r.nivel===c), lvlUsedTest=c=>S.ensayos.some(t=>t.nivel===c);
export async function setLevel(i,k,v){
  v=String(v).trim(); const lv=S.niveles, n=lv[i]; if(!v){toast("El valor no puede quedar vacío."); renderAll(); return;}
  if((k==="req"||k==="test")&&lv.some((x,j)=>j!==i&&(x.req===v||x.test===v))){toast(`El código ${v} ya existe.`); renderAll(); return;}
  const old=n[k]; if(old===v) return;
  await applyParam(`Nivel ${old} → ${v}`,P=>{const m=P.niveles[i]; m[k]=v;
    if(k==="req") P.requisitos.forEach(r=>{if(r.nivel===old) r.nivel=v;});
    if(k==="test"){P.ensayos.forEach(t=>{if(t.nivel===old) t.nivel=v;}); const q=P.params.cualificada; if(q&&q.niveles) q.niveles=q.niveles.map(x=>x===old?v:x);}});
}
export async function setLevelReq(i,v){if(v&&S.niveles.some((x,j)=>j!==i&&x.nivelReq===v)){toast(`${v} ya está asignado a otro nivel.`); renderAll(); return;}
  S.niveles[i].nivelReq=v||undefined; if(!v) delete S.niveles[i].nivelReq; persist(); renderAll(); if(typeof vincOn==="function"&&vincOn()) vincSync({forzar:true,pintar:true});}
export async function addLevel(){const lv=S.niveles, k=lv.length+1; let c=`L${k}`, t=`T${k}`; while(lv.some(x=>x.req===c||x.test===c)) c+="x"; while(lv.some(x=>x.req===t||x.test===t)) t+="x";
  await applyParam("Añadir nivel",P=>{P.niveles.push({req:c,reqNombre:"Nuevo nivel",test:t,testNombre:"Actividades del nuevo nivel"});});}
export async function delLevel(i){const n=S.niveles[i];
  if(lvlUsedReq(n.req)||lvlUsedTest(n.test)){toast("Ese nivel tiene requisitos o actividades: reasígnalos antes de quitarlo."); return;}
  if(S.niveles.length<2){toast("La V necesita al menos un nivel."); return;}
  if(!await askConfirm({titulo:`Quitar el nivel ${n.reqNombre}`,texto:"No tiene requisitos ni actividades."})) return;
  S.niveles.splice(i,1); persist(); renderAll();}
export async function moveLevel(i,d){const j=i+d; if(j<0||j>=S.niveles.length) return;
  await applyParam("Reordenar niveles",P=>{const a=P.niveles; [a[i],a[j]]=[a[j],a[i]];});}

/* ---- Criticidades ---- */
export async function setCrits(txt){
  const list=[...new Set(String(txt).split(",").map(x=>x.trim()).filter(Boolean))];
  if(!list.length){toast("Indica al menos una criticidad."); renderAll(); return;}
  const used=[...new Set(S.requisitos.map(r=>r.crit))].filter(c=>!list.includes(c));
  if(used.length){toast(`No se puede quitar ${used.join(", ")}: hay requisitos con esa criticidad.`); renderAll(); return;}
  await applyParam("Criticidades",P=>{P.params.criticidades=list; if(!list.includes(P.params.critRojo)) P.params.critRojo=list[0]; const q=P.params.cualificada; if(q&&q.crit) q.crit=q.crit.filter(x=>list.includes(x));});
}
export async function setCritRojo(v){await applyParam("Criticidad que propaga en rojo",P=>{P.params.critRojo=v;},{silentIfNoImpact:true,detalle:`Los fallos en requisitos «${v}» pondrán en rojo a su padre y a su subsistema; los demás, en ámbar.`});}

/* ---- Subsistemas ---- */
export const ssUsed=id=>S.requisitos.some(r=>r.ss===id)||S.ensayos.some(t=>(t.subsistemas||[]).includes(id))||S.subsistemas.some(s=>s.padre===id)||(S.aeronaves||[]).some(a=>(a.config||[]).some(c=>c.ss===id))||(S.ncs||[]).some(n=>(n.subsistemas||[]).includes(id));
export function ssCycle(P,id,padre){let x=padre, k=0; while(x&&k++<500){if(x===id) return true; x=(P.subsistemas.find(s=>s.id===x)||{}).padre;} return false;}
export async function setSs(i,k,v){v=String(v).trim(); const s=S.subsistemas[i], old=s[k];
  if(k==="id"){ if(!v||S.subsistemas.some((x,j)=>j!==i&&x.id===v)){toast(v?`El código ${v} ya existe.`:"El código no puede quedar vacío."); renderAll(); return;}
    await applyParam(`Subsistema ${old} → ${v}`,P=>{P.subsistemas[i].id=v; P.subsistemas.forEach(x=>{if(x.padre===old) x.padre=v;}); P.requisitos.forEach(r=>{if(r.ss===old) r.ss=v;});
      P.ensayos.forEach(t=>{t.subsistemas=(t.subsistemas||[]).map(x=>x===old?v:x);}); (P.aeronaves||[]).forEach(a=>(a.config||[]).forEach(c=>{if(c.ss===old) c.ss=v;})); (P.ncs||[]).forEach(n=>{n.subsistemas=(n.subsistemas||[]).map(x=>x===old?v:x);});}); return;}
  if(k==="padre"){ v=v||null; if(v&&ssCycle(S,s.id,v)){toast("Ese padre crearía un ciclo."); renderAll(); return;} await applyParam(`Padre de ${s.id}`,P=>{P.subsistemas[i].padre=v;}); return;}
  s[k]=v; persist(); renderAll();}
export function addSs(){const id=gv("ss-new-id").trim(), nombre=gv("ss-new-n").trim(), padre=gv("ss-new-p")||null;
  if(!id||!nombre){toast("Indica código y nombre."); return;} if(S.subsistemas.some(s=>s.id===id)){toast(`El código ${id} ya existe.`); return;}
  S.subsistemas.push({id,nombre,padre}); persist(); renderAll();}
export async function delSs(i){const s=S.subsistemas[i]; if(ssUsed(s.id)){toast(`${s.id} está en uso (requisitos, actividades, hijos, aeronaves o NC).`); return;}
  if(!await askConfirm({titulo:`Quitar el subsistema ${s.id}`,texto:"No está en uso."})) return; S.subsistemas.splice(i,1); persist(); renderAll();}

/* ---- Entornos (plantillas de checklist) ---- */
export async function renameEnv(old,v){v=String(v).trim(); if(!v||v===old) return; if(S.plantillas[v]){toast(`El entorno ${v} ya existe.`); renderAll(); return;}
  await applyParam(`Entorno ${old} → ${v}`,P=>{const o={}; Object.keys(P.plantillas).forEach(k=>{o[k===old?v:k]=P.plantillas[k];}); P.plantillas=o;
    P.ensayos.forEach(t=>{if(t.entorno===old) t.entorno=v;}); const q=P.params.cualificada; if(q&&q.entornos) q.entornos=q.entornos.map(x=>x===old?v:x); (P.campanas||[]).forEach(c=>{c.entornos=(c.entornos||[]).map(x=>x===old?v:x);});});}
export function addEnv(){const v=gv("env-new").trim(); if(!v) return; if(S.plantillas[v]){toast("Ya existe."); return;} S.plantillas[v]=[]; persist(); renderAll();}
export async function delEnv(k){if(S.ensayos.some(t=>t.entorno===k)){toast(`Hay actividades en el entorno ${k}.`); return;}
  if(!await askConfirm({titulo:`Quitar el entorno ${k}`,texto:"Se borra su plantilla de checklist. Ninguna actividad lo usa."})) return; delete S.plantillas[k]; persist(); renderAll();}

/* ---- Checklists por CSV ---- */
export const CHK_HEAD=["entorno","fase","id","texto","obligatorio","subpuntos","documento"];
export const FASE_IN={pre:"pre",preparacion:"pre","preparación":"pre",antes:"pre",dur:"dur",durante:"dur",ejecucion:"dur","ejecución":"dur",post:"post",cierre:"post",despues:"post","después":"post"};
export function chkRows(){const rows=[]; Object.keys(S.plantillas).forEach(env=>S.plantillas[env].forEach(i=>rows.push([env,i.fase,i.id,i.texto,i.ob?"si":"no",(subDefault(i)||[]).join(" | "),i.doc===undefined?(DOC_TYPES[i.id]?i.id:""):(i.doc||"")]))); return rows;}
export function exportChkCSV(){saveFile(`Checklists-${projSlug()}-${fileStamp()}.csv`,toCSV(CHK_HEAD,chkRows()));}
export function templateChkCSV(){saveFile("Plantilla-checklists.csv",toCSV(CHK_HEAD,[["Banco","pre","b-alim","Fuente de alimentación verificada","si","Tensión nominal | Límite de corriente | Protecciones",""],["Banco","dur","b-reg","Registro de datos activo durante toda la prueba","si","",""],["Banco","post","b-crit","Resultados comparados con la hoja de criterios","si","","crit"],["Banco","post","b-desv","Desviaciones registradas","no","","desv"]]));}
export function analyzeChk(txt){
  const A={errs:[],envs:{},resumen:[]}; const rows=parseCsvText(txt); if(rows.length<2){A.errs.push("El fichero necesita una cabecera y al menos una fila."); return A;}
  const hdr=rows[0].map(normKey), ix={}; CHK_HEAD.forEach(k=>{ix[k]=hdr.indexOf(k);});
  const falta=["entorno","fase","texto"].filter(k=>ix[k]<0); if(falta.length){A.errs.push("Faltan columnas: "+falta.join(", ")+"."); return A;}
  const g=(c,k)=>ix[k]>=0?(c[ix[k]]||"").trim():"";
  rows.slice(1).forEach((c,n)=>{const ln=n+2, env=g(c,"entorno"), f=FASE_IN[normKey(g(c,"fase"))], texto=g(c,"texto");
    if(!env){A.errs.push(`Línea ${ln}: falta el entorno.`); return;} if(!f){A.errs.push(`Línea ${ln}: fase «${g(c,"fase")}» desconocida (usa pre, dur o post).`); return;} if(!texto){A.errs.push(`Línea ${ln}: falta el texto.`); return;}
    const ob=normKey(g(c,"obligatorio")||"si"); if(!["si","sí","s","1","true","no","n","0","false"].includes(ob)){A.errs.push(`Línea ${ln}: obligatorio debe ser si o no.`); return;}
    const doc=g(c,"documento"); if(doc&&!DOC_TYPES[doc]){A.errs.push(`Línea ${ln}: documento «${doc}» no existe (${Object.keys(DOC_TYPES).join(", ")}).`); return;}
    const L=A.envs[env]=A.envs[env]||[]; let id=g(c,"id")||("c"+(L.length+1)); if(L.some(x=>x.id===id)){A.errs.push(`Línea ${ln}: el id ${id} se repite en ${env}.`); return;}
    const sub=g(c,"subpuntos").split("|").map(x=>x.trim()).filter(Boolean);
    L.push({id,fase:f,texto,ob:["si","sí","s","1","true"].includes(ob),doc:doc||null,sub});});
  if(A.errs.length) return A;
  Object.keys(A.envs).forEach(env=>{const cur=S.plantillas[env]||[], nu=A.envs[env]; const cid=new Set(cur.map(i=>i.id)), nid=new Set(nu.map(i=>i.id));
    const nuevos=nu.filter(i=>!cid.has(i.id)).length, quitados=cur.filter(i=>!nid.has(i.id)).length;
    const cambiados=nu.filter(i=>{const o=cur.find(x=>x.id===i.id); return o&&stable({f:o.fase,t:o.texto,o:!!o.ob,d:o.doc===undefined?null:o.doc,s:subDefault(o)||[]})!==stable({f:i.fase,t:i.texto,o:i.ob,d:i.doc,s:i.sub});}).length;
    A.resumen.push({env,existe:!!S.plantillas[env],puntos:nu.length,nuevos,cambiados,quitados,actividades:S.ensayos.filter(t=>t.entorno===env).length});});
  return A;}
export function chkPreview(){const ta=document.getElementById("chk-in"); if(ta) UI.chkTxt=ta.value; if(!String(UI.chkTxt||"").trim()){toast("Pega el CSV o elige un fichero."); return;} UI.chkImp={A:analyzeChk(UI.chkTxt),res:null}; openModal("checklists");}
export async function chkFile(inp){const f=inp.files&&inp.files[0]; if(!f) return; UI.chkTxt=await f.text(); chkPreview();}
export function chkDialog(){const I=UI.chkImp; if(!I) return ""; const A=I.A;
  if(I.res) return `<div class="note h-verde"><b>Checklists actualizados:</b> ${I.res}. Las ejecuciones ya registradas conservan su checklist; el cambio se aplica a las nuevas.</div><div class="toolbar"><button class="btn primary" data-accion="closeModal();go('checklists')">Ver checklists</button></div>`;
  if(A.errs.length) return `<div class="note h-rojo"><b>No se puede importar.</b> Corrige y vuelve a validar; no se ha aplicado nada.</div><div class="panel list" style="max-height:50vh;overflow:auto">${A.errs.slice(0,100).map(e=>`<div class="row" style="cursor:default"><span>${esc(e)}</span></div>`).join("")}</div>`;
  return `<p class="muted" style="margin:0 0 8px;font-size:13px">Se sustituyen las plantillas de los entornos que vienen en el fichero; los demás no cambian. Las ejecuciones ya registradas conservan su checklist.</p>
  <div class="tblwrap"><table class="ttab"><thead><tr><th>Entorno</th><th>Puntos</th><th>Nuevos</th><th>Cambiados</th><th>Quitados</th><th>Actividades que lo usan</th></tr></thead><tbody>${A.resumen.map(r=>`<tr><td>${esc(r.env)}${r.existe?"":" (nuevo)"}</td><td>${r.puntos}</td><td>${r.nuevos}</td><td>${r.cambiados}</td><td>${r.quitados}</td><td>${r.actividades}</td></tr>`).join("")}</tbody></table></div>
  <div class="toolbar" style="margin-top:10px"><button class="btn primary" data-accion="chkApply()">Aplicar</button><button class="btn" data-accion="closeModal()">Cancelar</button></div>`;}
export function chkApply(){const I=UI.chkImp; if(!I||I.res) return; backupProject(S,"Antes de importar checklists por CSV");
  Object.keys(I.A.envs).forEach(env=>{S.plantillas[env]=I.A.envs[env].map(i=>Object.assign({id:i.id,fase:i.fase,texto:i.texto,ob:i.ob,doc:i.doc},i.sub.length?{sub:i.sub}:{sub:[]}));});
  I.res=I.A.resumen.map(r=>`${r.env} (${pl(r.puntos,"punto")})`).join(", "); UI.chkTxt=""; persist(); renderAll(); renderModal();}
export function chkPanel(){return `<div class="panel p stack"><h2 style="font-size:17px">Checklists (CSV)</h2>
  <p class="muted" style="margin:0;font-size:13px">Columnas: <span class="mono">entorno; fase; id; texto; obligatorio; subpuntos; documento</span>. Fase: pre, dur o post. Obligatorio: si o no. Subpuntos separados por «|». Documento: sección del informe final (${Object.keys(DOC_TYPES).join(", ")}) o vacío.</p>
  <label class="f" for="chk-in">Contenido del CSV<textarea id="chk-in" class="inp" rows="5" placeholder="entorno;fase;id;texto;obligatorio;subpuntos;documento">${esc(UI.chkTxt||"")}</textarea></label>
  <div class="toolbar" style="flex-wrap:wrap"><label class="btn" for="chk-file">Elegir fichero .csv</label><input type="file" id="chk-file" accept=".csv,text/csv,text/plain" hidden data-cambio="chkFile(this)"><button class="btn primary" data-accion="chkPreview()">Validar y ver diferencias</button><button class="btn" data-accion="exportChkCSV()">Exportar checklists actuales</button><button class="btn" data-accion="templateChkCSV()">Descargar plantilla</button></div></div>`;}

/* ---- Tablas por CSV: subsistemas, roles, aeronaves ---- */
export const TBL={
  subsistemas:{tit:"Subsistemas",head:["id","nombre","padre"],rows:()=>S.subsistemas.map(s=>[s.id,s.nombre,s.padre||""]),
    parse(rows,E){const out=[]; rows.forEach((c,n)=>{const [id,nombre,padre]=[c[0],c[1],c[2]].map(x=>(x||"").trim()); if(!id||!nombre){E(`Línea ${n+2}: faltan id o nombre.`); return;} if(out.some(x=>x.id===id)){E(`Línea ${n+2}: ${id} repetido.`); return;} out.push({id,nombre,padre:padre||null});});
      out.forEach(s=>{if(s.padre&&!out.some(x=>x.id===s.padre)) E(`${s.id}: el padre ${s.padre} no está en el fichero.`);});
      const ids=new Set(out.map(s=>s.id)); S.subsistemas.forEach(s=>{if(!ids.has(s.id)&&ssUsed(s.id)) E(`${s.id} no viene en el fichero pero está en uso.`);});
      const P={subsistemas:out}; out.forEach(s=>{if(s.padre&&ssCycle(P,s.id,s.padre)) E(`${s.id}: la cadena de padres forma un ciclo.`);}); return out;},
    apply:(P,v)=>{P.subsistemas=v;}},
  roles:{tit:"Roles",head:["id","nombre","personas"],rows:()=>S.roles.map(r=>[r.id,r.nombre,r.personas.join(" | ")]),
    parse(rows,E){const out=[]; rows.forEach((c,n)=>{const id=(c[0]||"").trim(), nombre=(c[1]||"").trim(); if(!id||!nombre){E(`Línea ${n+2}: faltan id o nombre.`); return;} if(out.some(x=>x.id===id)){E(`Línea ${n+2}: ${id} repetido.`); return;} out.push({id,nombre,personas:String(c[2]||"").split("|").map(x=>x.trim()).filter(Boolean)});});
      ["chief","cal","claves"].forEach(f=>{if(!out.some(r=>r.id===f)) E(`Falta el rol fijo «${f}».`);}); return out;},
    apply:(P,v)=>{P.roles=v;}},
  aeronaves:{tit:"Aeronaves",head:["sn","modelo","estado","elemento","pn","ns","version"],rows:()=>{const r=[]; (S.aeronaves||[]).forEach(a=>{if(!(a.config||[]).length) r.push([a.sn,a.modelo||"",a.estado||"","","","",""]); (a.config||[]).forEach(c=>r.push([a.sn,a.modelo||"",a.estado||"",c.ss,c.pn||"",c.ns||"",c.ver||""]));}); return r;},
    parse(rows,E){const by=new Map(); rows.forEach((c,n)=>{const [sn,modelo,estado,ss,pn,ns,ver]=c.map(x=>(x||"").trim()); if(!sn){E(`Línea ${n+2}: falta el número de serie.`); return;}
        const a=by.get(sn)||{sn,modelo,estado,config:[]}; by.set(sn,a); if(ss){ if(!S.subsistemas.some(s=>s.id===ss)){E(`Línea ${n+2}: el elemento ${ss} no es un subsistema.`); return;} a.config.push({ss,pn,ns,ver}); }});
      const sns=new Set(by.keys()); (S.aeronaves||[]).forEach(a=>{if(!sns.has(a.sn)&&S.ejecuciones.some(e=>e.aeronave===a.sn)) E(`${a.sn} no viene en el fichero pero tiene ejecuciones.`);}); return [...by.values()];},
    apply:(P,v)=>{P.aeronaves=v;}}};
export function exportTbl(k){const T=TBL[k]; saveFile(`${T.tit}-${projSlug()}-${fileStamp()}.csv`,toCSV(T.head,T.rows()));}
export async function importTbl(k,inp){const f=inp.files&&inp.files[0]; inp.value=""; if(!f) return; const T=TBL[k], rows=parseCsvText(await f.text());
  if(rows.length<2){toast("El fichero está vacío."); return;} const errs=[], v=T.parse(rows.slice(1),m=>errs.push(m));
  if(errs.length){await askConfirm({titulo:`No se puede importar ${T.tit.toLowerCase()}`,html:`<ul style="margin:0;padding-left:18px">${errs.slice(0,12).map(e=>`<li>${esc(e)}</li>`).join("")}</ul>`,accion:"Entendido",peligro:false}); return;}
  await applyParam(`Importar ${T.tit.toLowerCase()}`,P=>T.apply(P,v),{silentIfNoImpact:false,detalle:`${pl(v.length,"elemento")} sustituirán a los actuales.`});}

/* ---- Configuración completa (JSON) ---- */
export const CFG_KEYS=["proyecto","niveles","params","subsistemas","roles","aeronaves","plantillas","tierra"];
export function configOf(P){const o={formato:"vertice-config-1",exportado:new Date().toISOString()}; CFG_KEYS.forEach(k=>{o[k]=JSON.parse(JSON.stringify(P[k]===undefined?null:P[k]));}); return o;}
export function exportConfigJSON(){saveFile(`Configuracion-${projSlug()}-${fileStamp()}.json`,JSON.stringify(configOf(S),null,1));}
export function validateConfig(c){const E=[]; if(!c||c.formato!=="vertice-config-1"){E.push("No es un fichero de configuración de Vértice."); return E;}
  if(!Array.isArray(c.niveles)||!c.niveles.length) E.push("Faltan los niveles de la V.");
  const lr=new Set((c.niveles||[]).map(n=>n.req)), lt=new Set((c.niveles||[]).map(n=>n.test)), ss=new Set((c.subsistemas||[]).map(s=>s.id)), cr=new Set(((c.params||{}).criticidades)||[]), env=new Set(Object.keys(c.plantillas||{}));
  const miss=(lab,arr)=>{if(arr.length) E.push(`${lab}: ${arr.slice(0,6).join(", ")}${arr.length>6?"…":""}`);};
  miss("Niveles de requisito en uso que no vienen",[...new Set(S.requisitos.map(r=>r.nivel))].filter(x=>!lr.has(x)));
  miss("Niveles de actividad en uso que no vienen",[...new Set(S.ensayos.map(t=>t.nivel))].filter(x=>!lt.has(x)));
  miss("Subsistemas en uso que no vienen",[...new Set([...S.requisitos.map(r=>r.ss),...S.ensayos.flatMap(t=>t.subsistemas||[])])].filter(x=>!ss.has(x)));
  miss("Criticidades en uso que no vienen",[...new Set(S.requisitos.map(r=>r.crit))].filter(x=>!cr.has(x)));
  miss("Entornos en uso que no vienen",[...new Set(S.ensayos.map(t=>t.entorno))].filter(x=>!env.has(x)));
  ["chief","cal","claves"].forEach(f=>{if(!(c.roles||[]).some(r=>r.id===f)) E.push(`Falta el rol fijo «${f}».`);});
  return E;}
export async function importConfigJSON(inp){const f=inp.files&&inp.files[0]; inp.value=""; if(!f) return; let c; try{c=JSON.parse(await f.text());}catch(e){toast("El fichero no es un JSON válido."); return;}
  const E=validateConfig(c); if(E.length){await askConfirm({titulo:"No se puede aplicar la configuración",html:`<ul style="margin:0;padding-left:18px">${E.map(e=>`<li>${esc(e)}</li>`).join("")}</ul>`,accion:"Entendido",peligro:false}); return;}
  const ch=CFG_KEYS.filter(k=>stable(c[k])!==stable(S[k])); if(!ch.length){toast("La configuración es igual a la actual."); return;}
  const LBL={proyecto:"datos generales",niveles:"niveles de la V",params:"parámetros",subsistemas:"subsistemas",roles:"roles",aeronaves:"aeronaves",plantillas:"checklists",tierra:"segmento tierra"};
  await applyParam("Aplicar configuración",P=>{ch.forEach(k=>{P[k]=JSON.parse(JSON.stringify(c[k]));});},{silentIfNoImpact:false,detalle:`Cambian: ${ch.map(k=>LBL[k]).join(", ")}. Requisitos, actividades y ejecuciones no se tocan.`});}

/* ---- Vista ---- */
export function viewParametros(){
  if(!S.niveles) S.niveles=JSON.parse(JSON.stringify(DEF_NIVELES)); if(!S.params) S.params=JSON.parse(JSON.stringify(DEF_PARAMS)); if(!S.plantillas) S.plantillas={};
  const lv=S.niveles, P=S.params, inUse=i=>lvlUsedReq(lv[i].req)||lvlUsedTest(lv[i].test);
  const levels=lv.map((n,i)=>`<tr><td><input class="inp" aria-label="Código del requisito" value="${esc(n.req)}" data-cambio="setLevel(${i},'req',this.value)" style="width:80px"></td><td><input class="inp" aria-label="Nombre del nivel de requisitos" value="${esc(n.reqNombre)}" data-cambio="setLevel(${i},'reqNombre',this.value)"></td><td><input class="inp" aria-label="Código de la actividad" value="${esc(n.test)}" data-cambio="setLevel(${i},'test',this.value)" style="width:80px"></td><td><input class="inp" aria-label="Nombre del nivel de actividades" value="${esc(n.testNombre)}" data-cambio="setLevel(${i},'testNombre',this.value)"></td><td><select class="inp" aria-label="Nivel en Requisitos" data-cambio="setLevelReq(${i},this.value)" style="width:76px"><option value="">—</option>${["L0","L1","L2"].map(x=>`<option ${n.nivelReq===x?"selected":""}>${x}</option>`).join("")}</select></td><td style="white-space:nowrap"><button class="btn sm" aria-label="Subir" ${i?"":"disabled"} data-accion="moveLevel(${i},-1)">↑</button><button class="btn sm" aria-label="Bajar" ${i<lv.length-1?"":"disabled"} data-accion="moveLevel(${i},1)">↓</button><button class="btn sm" ${inUse(i)?'disabled title="En uso"':""} data-accion="delLevel(${i})">Quitar</button></td></tr>`).join("");
  const ssOpts=cur=>`<option value="">— raíz —</option>`+S.subsistemas.map(s=>`<option value="${esc(s.id)}" ${s.id===cur?"selected":""}>${esc(s.id)}</option>`).join("");
  const subs=S.subsistemas.map((s,i)=>`<tr><td><input class="inp" aria-label="Código" value="${esc(s.id)}" data-cambio="setSs(${i},'id',this.value)" style="width:110px"></td><td><input class="inp" aria-label="Nombre" value="${esc(s.nombre)}" data-cambio="setSs(${i},'nombre',this.value)"></td><td><select class="inp" aria-label="Padre" data-cambio="setSs(${i},'padre',this.value)">${ssOpts(s.padre).replace(`value="${esc(s.id)}"`,`value="${esc(s.id)}" disabled`)}</select></td><td><button class="btn sm" ${ssUsed(s.id)?'disabled title="En uso"':""} data-accion="delSs(${i})">Quitar</button></td></tr>`).join("");
  const envs=Object.keys(S.plantillas).map(k=>{const n=S.ensayos.filter(t=>t.entorno===k).length; return `<tr><td><input class="inp" aria-label="Entorno" value="${esc(k)}" data-cambio="renameEnv('${esc(k)}',this.value)"></td><td>${pl(S.plantillas[k].length,"punto")}</td><td>${pl(n,"actividad","actividades")}</td><td><button class="btn sm" ${n?'disabled title="En uso"':""} data-accion="delEnv('${esc(k)}')">Quitar</button></td></tr>`;}).join("");
  const csvBtns=k=>`<button class="btn sm" data-accion="exportTbl('${k}')">Exportar CSV</button><label class="btn sm" for="tbl-${k}">Importar CSV</label><input type="file" id="tbl-${k}" accept=".csv,text/csv" hidden data-cambio="importTbl('${k}',this)">`;
  return `<div class="stack">
  <div class="note h-azul">Los cambios que alteran estados ya calculados se avisan antes de aplicarse y guardan una copia de seguridad. Renombrar un código actualiza todas sus referencias; lo que está en uso no se puede quitar.</div>
  <div class="panel p stack"><h2 style="font-size:17px">Configuración completa</h2><p class="muted" style="margin:0;font-size:13px">Datos generales, niveles, parámetros, subsistemas, roles, aeronaves y checklists en un JSON, para copiar la configuración entre proyectos o editarla fuera.</p>
    <div class="toolbar"><button class="btn" data-accion="exportConfigJSON()">Exportar configuración (JSON)</button><label class="btn" for="cfg-in">Importar configuración (JSON)</label><input type="file" id="cfg-in" accept=".json,application/json" hidden data-cambio="importConfigJSON(this)"></div></div>
  <div class="panel p stack"><h2 style="font-size:17px">Niveles de la V</h2><p class="muted" style="margin:0;font-size:13px">De arriba abajo. Cada nivel de requisitos se verifica con su nivel de actividades. «Requisitos L» indica a qué nivel del perfil Requisitos (L0, L1, L2) corresponde, para el vínculo; sin indicarlo se asocian por orden.</p>
    <div class="tblwrap"><table class="ttab"><thead><tr><th>Código req.</th><th>Requisitos</th><th>Código act.</th><th>Actividades</th><th title="Nivel L0/L1/L2 del perfil Requisitos que corresponde a este nivel de la V">Requisitos L</th><th></th></tr></thead><tbody>${levels}</tbody></table></div><div class="toolbar"><button class="btn sm" data-accion="addLevel()">Añadir nivel</button></div></div>
  <div class="panel p stack"><h2 style="font-size:17px">Criticidad y propagación</h2><div class="formgrid">
    <label class="f" for="pa-cr">Criticidades (separadas por comas)<input class="inp" id="pa-cr" value="${esc(P.criticidades.join(", "))}" data-cambio="setCrits(this.value)"></label>
    <label class="f" for="pa-rojo">Un fallo pone en rojo al padre si el requisito es<select class="inp" id="pa-rojo" data-cambio="setCritRojo(this.value)">${P.criticidades.map(c=>`<option ${c===P.critRojo?"selected":""}>${esc(c)}</option>`).join("")}</select></label></div>
    <p class="muted" style="margin:0;font-size:12px">La política de firmas (reapertura y firma cualificada) está en Configuración › Proyecto, campañas y aeronaves.</p></div>
  <div class="panel p stack"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="font-size:17px">Subsistemas</h2><span class="toolbar">${csvBtns("subsistemas")}</span></div>
    <div class="tblwrap"><table class="ttab"><thead><tr><th>Código</th><th>Nombre</th><th>Padre</th><th></th></tr></thead><tbody>${subs}</tbody></table></div>
    <div class="formgrid"><label class="f" for="ss-new-id">Código<input class="inp" id="ss-new-id"></label><label class="f" for="ss-new-n">Nombre<input class="inp" id="ss-new-n"></label><label class="f" for="ss-new-p">Padre<select class="inp" id="ss-new-p">${ssOpts("")}</select></label><div style="display:flex;align-items:end"><button class="btn primary" data-accion="addSs()">Añadir subsistema</button></div></div></div>
  <div class="panel p stack"><h2 style="font-size:17px">Entornos</h2><p class="muted" style="margin:0;font-size:13px">Cada entorno tiene su plantilla de checklist (Ejecución › Checklists).</p>
    <div class="tblwrap"><table class="ttab"><thead><tr><th>Entorno</th><th>Checklist</th><th>En uso</th><th></th></tr></thead><tbody>${envs}</tbody></table></div>
    <div class="toolbar"><input class="inp" id="env-new" placeholder="Nuevo entorno" style="max-width:220px"><button class="btn sm" data-accion="addEnv()">Añadir entorno</button></div></div>
  ${chkPanel()}
  <div class="panel p stack"><h2 style="font-size:17px">Roles y aeronaves por CSV</h2><p class="muted" style="margin:0;font-size:13px">Roles: <span class="mono">id; nombre; personas</span> (personas separadas por «|»). Aeronaves: <span class="mono">sn; modelo; estado; elemento; pn; ns; version</span>, una fila por elemento. La edición individual está en Roles y responsables y en Proyecto, campañas y aeronaves.</p>
    <div class="toolbar" style="flex-wrap:wrap"><b style="font-size:13px">Roles:</b>${csvBtns("roles")}<b style="font-size:13px;margin-left:12px">Aeronaves:</b>${csvBtns("aeronaves")}</div></div>
  </div>`;}
