import { exponer } from './global.js';
import * as __este from './26-importacion.js';
import {
  DEF_NIVELES, DEF_PARAMS, LVL_REQ, METODO, TIPO_ACT, TIPO_PLANTILLA, // 00-config.js
  S, UI, persist, // 02-estado.js
  chip, esc, fdt, pl, // 03-utilidades.js
  backupProject, // 06-copias.js
  DATA_STAMP, // 08-indices.js
  askConfirm, openModal, renderModal, // 09-gestion.js
  renderAll, // 10-render.js
  parseNum, // 20-asistente.js
  fileStamp, toCSV, // 24-matriz.js
  curAuthor, toast, // 30-cripto.js
  recordEvents, // 34-auditoria.js
  saveFile, // 35-exportacion.js
  projSlug, // 36-informes.js
  SYNC, projBase, stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Fase D1: importación de requisitos con CSV propio ----------
   La app solo entiende este formato; el preprocesado desde DOORS u otra herramienta se hace fuera.
   Flujo: validar -> previsualizar diferencias -> aplicar (copia de seguridad previa).
   Los requisitos que ya no vienen pasan a «Retirado · revisar» y siguen contando hasta que se decide:
   reincorporar (vuelve a vigente) o confirmar retirada (sale de cobertura e indicadores, conserva historial y evidencias). */
export const IMP_COLS={id:["id","identificador"],texto:["texto","requisito","descripcion","descripción"],nivel:["nivel"],ss:["subsistema","ss"],padre:["padre","deriva de","deriva_de"],crit:["criticidad","crit"],metodo:["metodo","método"],acts:["actividades","verificado por","verificado_por"],origen:["origen","referencia"]};
export const IMP_OBL=["id","texto","nivel","ss"];
export const IMP_LBL={texto:"texto",nivel:"nivel",ss:"subsistema",padre:"padre",crit:"criticidad",metodo:"método",origen:"origen"};
export const METODO_TIPO1={T:"ensayo",A:"analisis",I:"inspeccion",D:"demostracion"};
export const esRetirado=r=>!!r&&r.estado==="retirado", esRevisar=r=>!!r&&r.estado==="revisar";
export let RQ_MEMO={stamp:-1,pid:null,list:[]};
/* Requisitos que cuentan (vigentes y en revisión). */
export function reqActivos(){if(RQ_MEMO.stamp!==DATA_STAMP||RQ_MEMO.pid!==S.id) RQ_MEMO={stamp:DATA_STAMP,pid:S.id,list:S.requisitos.filter(r=>!esRetirado(r))}; return RQ_MEMO.list;}

export function parseCsvText(txt){
  txt=String(txt||"").replace(/^﻿/,""); const first=txt.split(/\r?\n/)[0]||"";
  const d=[";","\t",","].map(x=>[x,first.split(x).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[]; let row=[], cell="", q=false;
  for(let i=0;i<txt.length;i++){const ch=txt[i];
    if(q){ if(ch==='"'){ if(txt[i+1]==='"'){cell+='"'; i++;} else q=false; } else cell+=ch; continue; }
    if(ch==='"'&&cell===""){q=true; continue;}
    if(ch===d){row.push(cell); cell=""; continue;}
    if(ch==="\n"||ch==="\r"){ if(ch==="\r"&&txt[i+1]==="\n") i++; row.push(cell); cell=""; if(row.some(x=>x.trim()!=="")) rows.push(row); row=[]; continue; }
    cell+=ch;}
  row.push(cell); if(row.some(x=>x.trim()!=="")) rows.push(row);
  return rows.map(r=>r.map(x=>{x=x.trim(); return (/^'[=+\-@\t\r]/.test(x)?x.slice(1):x);}));
}
export const normKey=s=>String(s||"").trim().toLowerCase();
export function analyzeImport(txt){
  const A={errs:[],avisos:[],total:0,nuevos:[],modificados:[],iguales:0,ausentes:[],reincorporados:[],enlaces:[],porDefinir:[],cols:[]};
  const rows=parseCsvText(txt); if(rows.length<2){A.errs.push("El fichero necesita una cabecera y al menos una fila."); return A;}
  const hdr=rows[0].map(normKey), ix={}; Object.entries(IMP_COLS).forEach(([k,al])=>{ix[k]=hdr.findIndex(h=>al.includes(h));});
  const falta=IMP_OBL.filter(k=>ix[k]<0); if(falta.length){A.errs.push("Faltan columnas obligatorias: "+falta.map(k=>IMP_COLS[k][0]).join(", ")+"."); return A;}
  A.cols=Object.keys(ix).filter(k=>ix[k]>=0); const has=k=>ix[k]>=0;
  const desc=hdr.filter((h,i)=>h&&!Object.values(ix).includes(i)); if(desc.length) A.avisos.push("Columnas ignoradas: "+desc.join(", ")+".");
  const lv=S.niveles||DEF_NIVELES, lvBy={}; lv.forEach(n=>{lvBy[normKey(n.req)]=n.req; lvBy[normKey(n.reqNombre)]=n.req;});
  const ssBy={}; S.subsistemas.forEach(x=>{ssBy[normKey(x.id)]=x.id;});
  const crits=(S.params||DEF_PARAMS).criticidades, crBy={}; crits.forEach(c=>{crBy[normKey(c)]=c;});
  const mtBy={}; Object.entries(METODO).forEach(([k,n])=>{mtBy[normKey(k)]=k; mtBy[normKey(n)]=k;}); mtBy["analisis"]="A"; mtBy["demostracion"]="D"; mtBy["inspeccion"]="I";
  const crDef=crits.includes("Media")?"Media":crits[crits.length-1];
  const cur=new Map(S.requisitos.map(r=>[r.id,r])), seen=new Map(), E=m=>{if(A.errs.length<200) A.errs.push(m);};
  rows.slice(1).forEach((c,i)=>{const n=i+2, g=k=>has(k)?(c[ix[k]]||""):"";
    const id=g("id"); if(!id){E(`Línea ${n}: falta el id.`); return;}
    if(seen.has(id)){E(`Línea ${n}: el id ${id} está repetido (línea ${seen.get(id).n}).`); return;}
    const o=cur.get(id), r={id,n,texto:g("texto")};
    if(!r.texto) E(`Línea ${n} (${id}): falta el texto.`);
    r.nivel=lvBy[normKey(g("nivel"))]; if(!r.nivel) E(`Línea ${n} (${id}): el nivel «${g("nivel")}» no existe en la V del proyecto.`);
    r.ss=ssBy[normKey(g("ss"))]; if(!r.ss) E(`Línea ${n} (${id}): el subsistema «${g("ss")}» no existe.`);
    if(has("crit")&&g("crit")){r.crit=crBy[normKey(g("crit"))]; if(!r.crit) E(`Línea ${n} (${id}): la criticidad «${g("crit")}» no está definida.`);} else r.crit=o?o.crit:crDef;
    if(has("metodo")&&g("metodo")){r.metodo=mtBy[normKey(g("metodo"))]; if(!r.metodo) E(`Línea ${n} (${id}): método «${g("metodo")}» desconocido (usa T, A, I o D).`);} else r.metodo=o?o.metodo:"T";
    r.padre=has("padre")?(g("padre")||null):(o?o.padre||null:null);
    r.origen=has("origen")?g("origen"):(o?o.origen||"":"");
    r.acts=has("acts")?[...new Set(g("acts").split(/[,|]/).map(x=>x.trim()).filter(Boolean))]:[];
    seen.set(id,r);});
  A.total=seen.size;
  /* Padres: deben existir en el fichero o en el proyecto, sin ciclos y sin apuntar a un retirado que no vuelve. */
  const padreDe=id=>seen.has(id)?seen.get(id).padre:(cur.get(id)||{}).padre||null;
  seen.forEach(r=>{ if(!r.padre) return; if(r.padre===r.id){E(`Línea ${r.n} (${r.id}): un requisito no puede ser su propio padre.`); return;}
    const p=cur.get(r.padre); if(!seen.has(r.padre)&&!p){E(`Línea ${r.n} (${r.id}): el padre ${r.padre} no existe ni en el fichero ni en el proyecto.`); return;}
    if(!seen.has(r.padre)&&esRetirado(p)){E(`Línea ${r.n} (${r.id}): el padre ${r.padre} está retirado y no viene en el fichero.`); return;}
    let x=r.padre, k=0; const path=new Set([r.id]); while(x&&k++<5000){ if(path.has(x)){E(`Línea ${r.n} (${r.id}): la cadena de padres forma un ciclo.`); break;} path.add(x); x=padreDe(x); }});
  if(A.errs.length) return A;
  /* Diferencias */
  const tests=new Map(S.ensayos.map(t=>[t.id,t])), pd=new Map();
  seen.forEach(r=>{const o=cur.get(r.id);
    if(!o) A.nuevos.push(r);
    else{const cambios=["texto","nivel","ss","padre","crit","metodo","origen"].filter(k=>String(o[k]??"").trim()!==String(r[k]??"").trim()).map(k=>({k,antes:o[k]??"",despues:r[k]??""}));
      if(o.estado==="retirado"||o.estado==="revisar") A.reincorporados.push({id:r.id,desde:o.estado,r,cambios});
      if(cambios.length) A.modificados.push({id:r.id,r,cambios}); else if(!o.estado) A.iguales++;}
    r.acts.forEach(a=>{const t=tests.get(a); if(t){ if(!t.verifica.includes(r.id)) A.enlaces.push({req:r.id,act:a}); }
      else{ if(!pd.has(a)) pd.set(a,{id:a,reqs:[],tipo:METODO_TIPO1[r.metodo]||"ensayo"}); pd.get(a).reqs.push(r.id); }});});
  A.porDefinir=[...pd.values()];
  S.requisitos.forEach(o=>{if(!seen.has(o.id)&&!o.estado) A.ausentes.push(o.id);});
  A.yaRevisar=S.requisitos.filter(o=>!seen.has(o.id)&&o.estado==="revisar").length;
  A.rows=[...seen.values()];
  return A;
}
export function stubActivity(d,now){
  const reqs=d.reqs.map(id=>S.requisitos.find(r=>r.id===id)).filter(Boolean), r0=reqs[0], lv=S.niveles||DEF_NIVELES, par=lv.find(n=>n.req===(r0&&r0.nivel))||lv[lv.length-1];
  const fuera=new Set(Object.values(TIPO_PLANTILLA)), ent=d.tipo==="ensayo"?(Object.keys(S.plantillas||{}).find(k=>!fuera.has(k))||Object.keys(S.plantillas||{})[0]||"Banco"):TIPO_PLANTILLA[d.tipo];
  return {id:d.id,nombre:`Por definir · verifica ${d.reqs.slice(0,3).join(", ")}${d.reqs.length>3?"…":""}`,tipo:d.tipo,nivel:par.test,entorno:ent,verifica:d.reqs.slice(),subsistemas:[...new Set(reqs.map(r=>r.ss))],criterios:critsFromReqs(d.reqs,[]),porDefinir:true,rev:1,
    hist:[{rev:1,fecha:now,autor:curAuthor(),cambios:"Alta por importación CSV (por definir)",motivo:""}]};
}
export function applyImport(A,opts){
  opts=opts||{}; if(!A||A.errs.length) return null;
  backupProject(S,"Antes de importar requisitos por CSV");
  const now=new Date().toISOString(), au=curAuthor(), cur=new Map(S.requisitos.map(r=>[r.id,r])), res={nuevos:0,modificados:0,revisar:0,reincorporados:0,enlaces:0,actividades:0};
  const REV=["texto","nivel","crit","metodo"];
  A.rows.forEach(r=>{const o=cur.get(r.id), data={nivel:r.nivel,texto:r.texto,ss:r.ss,crit:r.crit,metodo:r.metodo,padre:r.padre||null,origen:r.origen||""};
    if(!o){S.requisitos.push(Object.assign({id:r.id},data,{rev:1,hist:[{rev:1,fecha:now,autor:au,cambios:"Alta por importación CSV",motivo:""}]})); res.nuevos++; return;}
    const ch=Object.keys(data).filter(k=>String(o[k]??"").trim()!==String(data[k]??"").trim());
    o.hist=o.hist||[];
    if(o.estado){o.hist.push({rev:o.rev||1,fecha:now,autor:au,cambios:`Reincorporado: vuelve a venir en el CSV (estaba ${o.estado==="retirado"?"retirado":"en revisión"})`,motivo:"Importación CSV"}); delete o.estado; delete o.revisarDesde; delete o.retiradoEn; res.reincorporados++;}
    if(ch.length){ if(ch.some(k=>REV.includes(k))) o.rev=(o.rev||1)+1;
      o.hist.push({rev:o.rev||1,fecha:now,autor:au,cambios:"Cambia "+ch.map(k=>IMP_LBL[k]||k).join(", ")+" (CSV)",motivo:"Importación CSV"}); Object.assign(o,data); res.modificados++;}});
  A.ausentes.forEach(id=>{const o=cur.get(id); if(!o||o.estado) return; o.estado="revisar"; o.revisarDesde=now; (o.hist=o.hist||[]).push({rev:o.rev||1,fecha:now,autor:au,cambios:"Ya no viene en el CSV: pasa a «Retirado · revisar»",motivo:"Importación CSV"}); res.revisar++;});
  A.enlaces.forEach(l=>{const t=S.ensayos.find(x=>x.id===l.act); if(t&&!t.verifica.includes(l.req)){t.verifica.push(l.req); res.enlaces++;}});
  if(opts.crearActs) A.porDefinir.forEach(d=>{ if(S.ensayos.some(t=>t.id===d.id)) return; S.ensayos.push(stubActivity(d,now)); res.actividades++; });
  UI.sel=null; persist(); renderAll();
  if(SYNC.mode==="db"&&typeof recordEvents==="function") recordEvents(S,projBase(S),[{doc:"requisitos",accion:"importación CSV",campos:[],cantidad:A.total,resumen:res}]);
  return res;
}

/* ---- Retirada: revisar -> reincorporar o confirmar ---- */
export function reqReincorporar(id,silent){const r=S.requisitos.find(x=>x.id===id); if(!r||!r.estado) return; const was=r.estado;
  if(r.padre&&esRetirado(S.requisitos.find(x=>x.id===r.padre))) r.padre=null;
  delete r.estado; delete r.revisarDesde; delete r.retiradoEn; (r.hist=r.hist||[]).push({rev:r.rev||1,fecha:new Date().toISOString(),autor:curAuthor(),cambios:was==="retirado"?"Reincorporado desde retirado":"Reincorporado: se mantiene vigente",motivo:""});
  if(!silent){persist(); renderAll(); toast(`${id} vuelve a estar vigente.`);}}
export function reqConfirmarRetirada(id,silent){const r=S.requisitos.find(x=>x.id===id); if(!r||r.estado!=="revisar") return; const now=new Date().toISOString(), au=curAuthor();
  S.requisitos.filter(k=>k.padre===id).forEach(k=>{k.padre=r.padre||null; (k.hist=k.hist||[]).push({rev:k.rev||1,fecha:now,autor:au,cambios:`Su padre ${id} se retira: pasa a derivar de ${r.padre||"ninguno (raíz)"}`,motivo:""});});
  r.estado="retirado"; r.retiradoEn=now; delete r.revisarDesde; (r.hist=r.hist||[]).push({rev:r.rev||1,fecha:now,autor:au,cambios:"Retirada confirmada: sale de cobertura e indicadores",motivo:""});
  if(!silent){if(UI.sel&&UI.sel.id===id) UI.sel=null; persist(); renderAll(); toast(`${id} retirado. Conserva su historial y sus evidencias.`);}}
export async function reqRevisarTodos(acc){const ids=S.requisitos.filter(esRevisar).map(r=>r.id); if(!ids.length) return;
  if(!await askConfirm(acc==="retirar"?{titulo:`Confirmar la retirada de ${pl(ids.length,"requisito")}`,texto:"Saldrán de cobertura e indicadores. Conservan su historial y evidencias y se pueden reincorporar.",accion:"Retirar"}:{titulo:`Reincorporar ${pl(ids.length,"requisito")}`,texto:"Vuelven a estar vigentes.",accion:"Reincorporar",peligro:false})) return;
  if(acc==="retirar") backupProject(S,"Antes de confirmar la retirada de requisitos");
  ids.forEach(id=>acc==="retirar"?reqConfirmarRetirada(id,true):reqReincorporar(id,true)); UI.sel=null; persist(); renderAll();
  toast(acc==="retirar"?`${pl(ids.length,"requisito","requisitos")} retirados.`:`${pl(ids.length,"requisito","requisitos")} reincorporados.`);}
export function reqEstadoNote(r){
  if(esRevisar(r)) return `<div class="note h-ambar"><b>Retirado · revisar.</b> Dejó de venir en el CSV importado el ${fdt(r.revisarDesde)}. Sigue contando en cobertura e indicadores hasta que decidas.<div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="reqReincorporar('${esc(r.id)}')">Reincorporar (mantener vigente)</button><button class="btn sm" data-accion="reqConfirmarRetirada('${esc(r.id)}')">Confirmar retirada</button></div></div>`;
  if(esRetirado(r)) return `<div class="note h-gris"><b>Retirado</b> el ${fdt(r.retiradoEn)}. No cuenta en cobertura ni en indicadores; conserva su historial y las evidencias de sus actividades.<div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="reqReincorporar('${esc(r.id)}')">Reincorporar</button></div></div>`;
  return "";}
export function revisarBanner(){const n=S.requisitos.filter(esRevisar).length, nr=S.requisitos.length-reqActivos().length; if(!n&&!nr) return "";
  return `<div class="note h-${n?"ambar":"gris"}" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between"><span>${n?`<b>${n} ${n===1?"requisito":"requisitos"} en «Retirado · revisar»</b>: ya no vienen en el CSV y siguen contando hasta que decidas.`:""}${nr?` ${nr} ${nr===1?"retirado":"retirados"} fuera de cobertura.`:""}</span>
    <span class="toolbar" style="flex-wrap:wrap">${n?`<button class="btn sm" data-accion="reqVerAlternar('revisar')">${UI.reqVer==="revisar"?"Ver todos":"Ver solo estos"}</button><button class="btn sm" data-accion="reqRevisarTodos('reincorporar')">Reincorporar todos</button><button class="btn sm" data-accion="reqRevisarTodos('retirar')">Confirmar retirada de todos</button>`:""}${nr?`<button class="btn sm" data-accion="reqVerAlternar('retirado')">${UI.reqVer==="retirado"?"Ver vigentes":"Ver retirados"}</button>`:""}</span></div>`;}

/* ---- Exportación al mismo formato y plantilla ---- */
export const IMP_HEAD=["id","texto","nivel","subsistema","padre","criticidad","metodo","actividades","origen"];
export function reqCanonRows(){const by={}; S.ensayos.forEach(t=>t.verifica.forEach(r=>(by[r]=by[r]||[]).push(t.id)));
  return reqActivos().map(r=>[r.id,r.texto,r.nivel,r.ss,r.padre||"",r.crit,r.metodo,(by[r.id]||[]).join(","),r.origen||""]);}
export function exportReqCSV(){saveFile(`Requisitos-${projSlug()}-${fileStamp()}.csv`,toCSV(IMP_HEAD,reqCanonRows()));}
export function templateReqCSV(){const lv=S.niveles||DEF_NIVELES, ss=S.subsistemas, a=lv[0].req, b=(lv[1]||lv[0]).req, s0=ss[0].id, s1=(ss[1]||ss[0]).id;
  saveFile("Plantilla-requisitos.csv",toCSV(IMP_HEAD,[["REQ-001","El sistema debe completar la misión tipo con una autonomía mínima de 45 min",a,s0,"","Alta","T","","DOORS-1234"],["REQ-002","La batería debe entregar 22 A continuos durante 45 min",b,s1,"REQ-001","Media","T","I-02","DOORS-1250"],["REQ-003","El margen de fase del lazo de actitud debe ser de al menos 45°",b,s1,"REQ-001","Alta","A","AN-10","DOORS-1251"]]));}

/* ---- Interfaz ---- */
export function importPanel(){
  const lv=S.niveles||DEF_NIVELES;
  return `<div class="panel p stack">
    <h2 style="font-size:17px">Importar requisitos (CSV)</h2>
    <p class="muted" style="margin:0;font-size:13px">Formato propio de la app, separado por punto y coma. Obligatorias: <span class="mono">id; texto; nivel; subsistema</span>. Opcionales: <span class="mono">padre; criticidad; metodo; actividades; origen</span>. Niveles válidos: ${lv.map(n=>`<span class="mono">${esc(n.req)}</span>`).join(", ")}. Método: T (ensayo), A (análisis), I (inspección) o D (demostración). Nada se aplica hasta que revises las diferencias.</p>
    <p class="muted" style="margin:0;font-size:13px">Los requisitos existentes que no vengan en el fichero pasan a «Retirado · revisar». La columna <span class="mono">actividades</span> solo añade enlaces, nunca los quita.</p>
    <label class="f" for="imp-in">Contenido del CSV<textarea id="imp-in" class="inp" rows="6" placeholder="id;texto;nivel;subsistema;padre;criticidad;metodo;actividades;origen">${esc(UI.impTxt||"")}</textarea></label>
    <div class="toolbar" style="flex-wrap:wrap"><label class="btn" for="imp-file">Elegir fichero .csv</label><input type="file" id="imp-file" accept=".csv,text/csv,text/plain" hidden data-cambio="importFile(this)">
      <button class="btn primary" data-accion="importPreview()">Validar y ver diferencias</button><button class="btn" data-accion="exportReqCSV()">Exportar requisitos actuales</button><button class="btn" data-accion="templateReqCSV()">Descargar plantilla</button></div>
  </div>`;}
export async function importFile(inp){const f=inp.files&&inp.files[0]; if(!f) return; UI.impTxt=await f.text(); const ta=document.getElementById("imp-in"); if(ta) ta.value=UI.impTxt; importPreview();}
export function importPreview(){const ta=document.getElementById("imp-in"); if(ta) UI.impTxt=ta.value; if(!String(UI.impTxt||"").trim()){toast("Pega el CSV o elige un fichero."); return;}
  UI.imp={A:analyzeImport(UI.impTxt),crearActs:true,res:null}; openModal("importar");}
export function importDialog(){
  const I=UI.imp; if(!I) return ""; const A=I.A;
  if(I.res){const r=I.res; return `<div class="note h-verde"><b>Importación aplicada.</b> ${r.nuevos} nuevos · ${r.modificados} modificados · ${r.revisar} a «Retirado · revisar» · ${r.reincorporados} reincorporados · ${r.enlaces} enlaces añadidos · ${r.actividades} actividades creadas.</div><p class="muted" style="font-size:13px">Se guardó una copia de seguridad antes de aplicar. ${r.modificados?"Las ejecuciones de los requisitos modificados quedan pendientes de re-verificación. ":""}</p><div class="toolbar"><button class="btn primary" data-accion="closeModal();go('requisitos')">Ver requisitos</button></div>`;}
  if(A.errs.length) return `<div class="note h-rojo"><b>No se puede importar: ${A.errs.length>=200?"200 o más":A.errs.length} ${A.errs.length===1?"error":"errores"}.</b> Corrige el fichero y vuelve a validarlo; no se ha aplicado nada.</div><div class="panel list" style="max-height:60vh;overflow:auto">${A.errs.slice(0,200).map(e=>`<div class="row" style="cursor:default"><span>${esc(e)}</span></div>`).join("")}</div>`;
  const sec=(tit,h,items,row,nota)=>items.length?`<details class="panel acard" ${items.length<=12?"open":""}><summary class="acsum"><span class="acarrow" aria-hidden="true">▸</span><b>${tit}</b><span class="acmeta">${chip(h,String(items.length))}</span></summary><div class="p" style="padding-top:0">${nota?`<p class="muted" style="margin:0 0 6px;font-size:12.5px">${nota}</p>`:""}<div class="panel list" style="max-height:260px;overflow:auto">${items.slice(0,100).map(row).join("")}${items.length>100?`<div class="p muted">…y ${items.length-100} más</div>`:""}</div></div></details>`:"";
  const R=id=>S.requisitos.find(r=>r.id===id), line=(a,b)=>`<div class="row" style="cursor:default"><span class="rowname"><span class="mono" style="font-weight:600">${esc(a)}</span><span>${b}</span></span></div>`;
  const nada=!A.nuevos.length&&!A.modificados.length&&!A.ausentes.length&&!A.reincorporados.length&&!A.enlaces.length&&!A.porDefinir.length;
  const revs=A.modificados.filter(m=>m.cambios.some(c=>["texto","nivel","crit","metodo"].includes(c.k))).length;
  return `<div class="note h-azul"><b>${A.total} requisitos en el fichero.</b> ${pl(A.nuevos.length,"nuevo","nuevos")} · ${pl(A.modificados.length,"modificado","modificados")} · ${A.iguales} sin cambios · ${pl(A.ausentes.length,"ausente","ausentes")} · ${pl(A.reincorporados.length,"reincorporado","reincorporados")}.</div>
    ${A.avisos.map(a=>`<p class="muted" style="margin:0;font-size:12.5px">${esc(a)}</p>`).join("")}
    ${sec("Nuevos","verde",A.nuevos,r=>line(r.id,`${esc(r.texto)}<br><span class="sub">${esc(LVL_REQ[r.nivel])} · ${esc(r.ss)} · ${esc(r.crit)} · ${METODO[r.metodo]}${r.padre?" · deriva de "+esc(r.padre):""}</span>`))}
    ${sec("Modificados","ambar",A.modificados,m=>line(m.id,m.cambios.map(c=>`<span class="sub"><b>${IMP_LBL[c.k]}:</b> ${esc(String(c.antes)||"—")} → ${esc(String(c.despues)||"—")}</span>`).join("<br>")),revs?`${revs} cambian texto, nivel, criticidad o método: suben de revisión y sus ejecuciones quedan pendientes de re-verificación.`:"Cambios que no suben la revisión.")}
    ${sec("Ausentes del fichero → «Retirado · revisar»","ambar",A.ausentes,id=>line(id,esc((R(id)||{}).texto||"")),"No se borran y siguen contando. Después decides, uno a uno o en bloque, si se reincorporan o se confirma su retirada.")}
    ${sec("Reincorporados","azul",A.reincorporados,x=>line(x.id,`Estaba ${x.desde==="retirado"?"retirado":"en revisión"} y vuelve a venir en el fichero.`))}
    ${sec("Enlaces nuevos a actividades existentes","azul",A.enlaces,l=>line(l.req,`se enlaza con <span class="mono">${esc(l.act)}</span>`),"La ejecución vigente de esas actividades quedará marcada: el requisito se vinculó después.")}
    ${sec("Actividades por definir","gris",A.porDefinir,d=>line(d.id,`${TIPO_ACT[d.tipo]} · verificaría ${d.reqs.map(esc).join(", ")}`),"No existen todavía en el proyecto.")}
    ${A.porDefinir.length?`<label class="zchk"><input type="checkbox" ${I.crearActs?"checked":""} data-cambio="uiPon(['imp','crearActs'],this.checked,'')"> Crear las ${pl(A.porDefinir.length,"actividad","actividades")} por definir, vacías y del tipo que corresponde al método</label>`:""}
    ${A.yaRevisar?`<p class="muted" style="margin:0;font-size:12.5px">${A.yaRevisar} requisitos ya estaban en «Retirado · revisar» y siguen igual.</p>`:""}
    <div class="toolbar" style="margin-top:10px">${nada?'<span class="muted">El fichero coincide con el proyecto: no hay nada que aplicar.</span>':`<button class="btn primary" data-accion="importApply()">Aplicar importación</button>`}<button class="btn" data-accion="closeModal()">Cancelar</button></div>`;}
export function importApply(){const I=UI.imp; if(!I||I.res) return; I.res=applyImport(I.A,{crearActs:I.crearActs}); UI.impTxt=""; renderModal();}

/* ---------- Criterios de aceptación de los requisitos (CSV) ----------
   Formato del Redactor de requisitos (herramientas/redactor-requisitos.html):
   requisito; criterio; unidad; sentido; objetivo; aceptable; limite; fuente(opcional)
   Mismo modelo que los criterios de las actividades (04-motor.js evalCrit).
   Los requisitos que vienen en el fichero sustituyen sus criterios; los que no vienen no cambian.
   Al crear una actividad que verifica requisitos con criterios, se copian; en el editor de
   actividades, «Traer de los requisitos» añade los que falten. */
export const CRQ_HEAD=["requisito","criterio","unidad","sentido","objetivo","aceptable","limite","fuente"];
export const critOrderOk=c=>c.dir==="<="?(c.obj<=c.acc&&c.acc<=c.lim):(c.obj>=c.acc&&c.acc>=c.lim);
export const critCanon=l=>stable((l||[]).map(c=>({nombre:c.nombre,unidad:c.unidad||"",dir:c.dir,obj:c.obj,acc:c.acc,lim:c.lim})));
export function analyzeCritImport(txt){
  const A={errs:[],avisos:[],porReq:new Map(),cambian:[],iguales:0,total:0};
  const rows=parseCsvText(txt); if(rows.length<2){A.errs.push("El fichero necesita una cabecera y al menos una fila."); return A;}
  const h=rows[0].map(normKey), ix=k=>h.indexOf(k);
  const falta=["requisito","criterio","sentido","objetivo","aceptable","limite"].filter(k=>ix(k)<0);
  if(falta.length){A.errs.push("Faltan columnas obligatorias: "+falta.join(", ")+"."); return A;}
  const cur=new Map(S.requisitos.map(r=>[r.id,r])), E=m=>{if(A.errs.length<200) A.errs.push(m);}, ret=new Set();
  rows.slice(1).forEach((c,i)=>{const n=i+2, g=k=>ix(k)>=0?(c[ix(k)]||"").trim():"";
    const id=g("requisito"), nombre=g("criterio");
    if(!id){E(`Línea ${n}: falta el requisito.`); return;}
    if(!cur.has(id)){E(`Línea ${n}: el requisito ${id} no existe en el proyecto (importa antes los requisitos).`); return;}
    if(esRetirado(cur.get(id))) ret.add(id);
    if(!nombre){E(`Línea ${n} (${id}): falta el nombre del criterio.`); return;}
    const dir=g("sentido"); if(dir!=="<="&&dir!==">="){E(`Línea ${n} (${id} · ${nombre}): el sentido debe ser <= o >=.`); return;}
    const x={nombre,unidad:g("unidad"),dir,obj:parseNum(g("objetivo")),acc:parseNum(g("aceptable")),lim:parseNum(g("limite"))}; if(g("fuente")) x.fuente=g("fuente");
    if([x.obj,x.acc,x.lim].some(isNaN)){E(`Línea ${n} (${id} · ${nombre}): objetivo, aceptable y límite deben ser números.`); return;}
    if(!critOrderOk(x)){E(`Línea ${n} (${id} · ${nombre}): con ${dir} debe cumplirse objetivo ${dir==="<="?"≤":"≥"} aceptable ${dir==="<="?"≤":"≥"} límite.`); return;}
    const list=A.porReq.get(id)||[]; if(list.some(y=>normKey(y.nombre)===normKey(nombre))){E(`Línea ${n} (${id}): el criterio «${nombre}» está repetido.`); return;}
    list.push(x); A.porReq.set(id,list); A.total++;});
  if(ret.size) A.avisos.push(`${[...ret].join(", ")}: ${ret.size===1?"está retirado":"están retirados"}; sus criterios se guardan pero no cuentan.`);
  if(A.errs.length) return A;
  A.porReq.forEach((l,id)=>{const r=cur.get(id); if(critCanon(r.criterios)===critCanon(l)) A.iguales++; else A.cambian.push({id,antes:r.criterios||[],despues:l});});
  return A;
}
/* La primera vez que un requisito recibe criterios no sube de revisión (no invalida evidencias);
   si ya tenía y cambian, sube de revisión y las ejecuciones que lo verifican quedan pendientes de re-verificación. */
export function applyCritImport(A){
  if(!A||A.errs.length) return null;
  backupProject(S,"Antes de importar criterios de requisitos por CSV");
  const now=new Date().toISOString(), au=curAuthor(), res={nuevos:0,cambiados:0,iguales:A.iguales};
  A.cambian.forEach(c=>{const r=S.requisitos.find(x=>x.id===c.id); if(!r) return; const habia=(r.criterios||[]).length>0;
    r.criterios=c.despues.map((x,i)=>Object.assign({id:"c"+(i+1)},x)); r.hist=r.hist||[];
    if(habia){ r.rev=(r.rev||1)+1; res.cambiados++; } else res.nuevos++;
    r.hist.push({rev:r.rev||1,fecha:now,autor:au,cambios:`${habia?"Cambian":"Se definen"} los criterios de aceptación (${c.despues.map(x=>x.nombre).join(", ")}) por CSV`,motivo:"Importación de criterios"});});
  /* Las actividades «por definir» todavía vacías y sin ejecuciones toman los criterios de sus requisitos. */
  res.actividades=0; S.ensayos.forEach(t=>{ if(!t.porDefinir||(t.criterios||[]).length||S.ejecuciones.some(e=>e.ensayo===t.id)) return;
    const cs=critsFromReqs(t.verifica,[]); if(cs.length){ t.criterios=cs; res.actividades++; } });
  UI.sel=null; persist(); renderAll();
  if(SYNC.mode==="db"&&typeof recordEvents==="function") recordEvents(S,projBase(S),[{doc:"requisitos",accion:"importación de criterios",campos:["criterios"],cantidad:A.total,resumen:res}]);
  return res;
}
/* Criterios de los requisitos indicados que aún no están en «existing» (por nombre), con ids nuevos. */
export function critsFromReqs(ids,existing){
  existing=existing||[]; const seen=new Set(existing.map(c=>normKey(c.nombre))), out=[];
  let m=existing.reduce((k,c)=>Math.max(k,parseInt(String(c.id).replace(/\D/g,""))||0),0);
  (ids||[]).forEach(id=>{const r=S.requisitos.find(x=>x.id===id); ((r&&r.criterios)||[]).forEach(c=>{const k=normKey(c.nombre); if(seen.has(k)) return; seen.add(k);
    out.push({id:"c"+(++m),nombre:c.nombre,unidad:c.unidad||"",dir:c.dir,obj:c.obj,acc:c.acc,lim:c.lim});});});
  return out;
}
export function critReqRows(){const out=[]; reqActivos().forEach(r=>(r.criterios||[]).forEach(c=>out.push([r.id,c.nombre,c.unidad||"",c.dir,c.obj,c.acc,c.lim,c.fuente||""]))); return out;}
export function exportCritReqCSV(){saveFile(`Criterios-requisitos-${projSlug()}-${fileStamp()}.csv`,toCSV(CRQ_HEAD,critReqRows()));}
export function critReqTable(r){const cs=r.criterios||[]; if(!cs.length) return "";
  return `<div class="sec"><h3>Criterios de aceptación</h3><div class="tblwrap"><table class="ct"><thead><tr><th>Criterio</th><th>Objetivo</th><th>Aceptable</th><th>Límite</th><th>Fuente</th></tr></thead><tbody>${cs.map(c=>{const s=c.dir==="<="?"≤":"≥";
    return `<tr><td>${esc(c.nombre)}${c.unidad?` <span class="muted">(${esc(c.unidad)})</span>`:""}</td><td class="mono">${s} ${esc(c.obj)}</td><td class="mono">${s} ${esc(c.acc)}</td><td class="mono">${s} ${esc(c.lim)}</td><td class="muted">${esc(c.fuente||"")}</td></tr>`;}).join("")}</tbody></table></div>
    <p class="muted" style="font-size:12px;margin:6px 0 0">Se copian a las actividades que lo verifican al crearlas, o con «Traer de los requisitos» en el editor de la actividad.</p></div>`;}
export function critPanel(){const n=reqActivos().filter(r=>(r.criterios||[]).length).length;
  return `<div class="panel p stack">
    <h2 style="font-size:17px">Criterios de aceptación de requisitos (CSV)</h2>
    <p class="muted" style="margin:0;font-size:13px">El fichero <span class="mono">criterios-vertice.csv</span> del Redactor de requisitos: <span class="mono">requisito; criterio; unidad; sentido; objetivo; aceptable; limite; fuente</span>. Los requisitos que vienen sustituyen sus criterios; los demás no cambian. Importa antes los requisitos. ${n?`Ahora hay ${pl(n,"requisito","requisitos")} con criterios.`:""}</p>
    <div class="toolbar" style="flex-wrap:wrap"><label class="btn" for="crq-file">Elegir fichero .csv</label><input type="file" id="crq-file" accept=".csv,text/csv,text/plain" hidden data-cambio="critFile(this)">
      <button class="btn" data-accion="exportCritReqCSV()">Exportar criterios actuales</button></div>
  </div>`;}
export async function critFile(inp){const f=inp.files&&inp.files[0]; inp.value=""; if(!f) return; critPreview(await f.text());}
export function critPreview(txt){UI.crq={A:analyzeCritImport(txt),res:null}; openModal("criterios");}
export function critDialog(){
  const I=UI.crq; if(!I) return ""; const A=I.A;
  if(I.res){const r=I.res; return `<div class="note h-verde"><b>Criterios aplicados.</b> ${r.nuevos} requisitos con criterios nuevos · ${r.cambiados} con criterios cambiados · ${r.iguales} sin cambios${r.actividades?` · ${pl(r.actividades,"actividad por definir completada","actividades por definir completadas")}`:""}.</div><p class="muted" style="font-size:13px">Se guardó una copia de seguridad antes de aplicar.${r.cambiados?" Los requisitos con criterios cambiados suben de revisión: sus ejecuciones quedan pendientes de re-verificación.":""}</p><div class="toolbar"><button class="btn primary" data-accion="closeModal();go('requisitos')">Ver requisitos</button></div>`;}
  if(A.errs.length) return `<div class="note h-rojo"><b>No se puede importar: ${A.errs.length>=200?"200 o más":A.errs.length} ${A.errs.length===1?"error":"errores"}.</b> Corrige el fichero; no se ha aplicado nada.</div><div class="panel list" style="max-height:60vh;overflow:auto">${A.errs.slice(0,200).map(e=>`<div class="row" style="cursor:default"><span>${esc(e)}</span></div>`).join("")}</div>`;
  const fx=l=>l.map(c=>`${esc(c.nombre)} ${c.dir==="<="?"≤":"≥"} ${esc(c.obj)}${c.unidad?" "+esc(c.unidad):""}`).join(" · ")||"—";
  return `<div class="note h-azul"><b>${pl(A.total,"criterio","criterios")} para ${pl(A.porReq.size,"requisito","requisitos")}.</b> ${A.cambian.length} con cambios · ${A.iguales} sin cambios.</div>
    ${A.avisos.map(a=>`<p class="muted" style="margin:0;font-size:12.5px">${esc(a)}</p>`).join("")}
    ${A.cambian.length?`<div class="panel list" style="max-height:50vh;overflow:auto">${A.cambian.map(c=>`<div class="row" style="cursor:default"><span class="rowname"><span class="mono" style="font-weight:600">${esc(c.id)}</span><span>${c.antes.length?`<span class="sub">Antes: ${fx(c.antes)}</span><br>`:""}<span class="sub">${c.antes.length?"Después":"Nuevos"}: ${fx(c.despues)}</span></span></span></div>`).join("")}</div>
      <p class="muted" style="font-size:12.5px;margin:0">Los requisitos que ya tenían criterios y cambian suben de revisión. Las actividades existentes conservan sus criterios: usa «Traer de los requisitos» en su editor si quieres actualizarlos.</p>`:""}
    <div class="toolbar" style="margin-top:10px">${A.cambian.length?`<button class="btn primary" data-accion="critApply()">Aplicar criterios</button>`:'<span class="muted">Coinciden con el proyecto: no hay nada que aplicar.</span>'}<button class="btn" data-accion="closeModal()">Cancelar</button></div>`;}
export function critApply(){const I=UI.crq; if(!I||I.res) return; I.res=applyCritImport(I.A); renderModal();}

/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_applyImport(v) { applyImport = v; return v; }
export function set_applyCritImport(v) { applyCritImport = v; return v; }
