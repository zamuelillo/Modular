import { exponer } from './global.js';
import * as __este from './06-copias.js';
import {
  S, UI, persist, // 02-estado.js
  esc, fdt, // 03-utilidades.js
  SCHEMA_VERSION, migrate, // 05-esquema.js
  askConfirm, // 09-gestion.js
  renderAll, // 10-render.js
  sha256, toast, // 30-cripto.js
  SYNC, drain, projBase, replaceS, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Copias de seguridad automáticas ---------- */
export const BKEY="vv-copias", COPIA_CHUNK=180000;
export function backupBeforeMigration(P,from){return backupProject(P,`Antes de actualizar los datos del esquema ${from} al ${SCHEMA_VERSION}`);}
/* Guarda una copia completa del proyecto: en la carpeta del proyecto si está conectada
   (troceada en documentos de menos de 256 KB) o, si no, en este navegador. */
export function backupProject(P,motivo){
  if(P&&P._tut) return null;
  const json=JSON.stringify(P);
  const rec={id:new Date().toISOString().replace(/[:.]/g,"-")+"-"+Math.random().toString(36).slice(2,5),pid:P.id||"",nombre:(P.proyecto||{}).nombre||"",fecha:new Date().toISOString(),motivo,esquema:P.schema||0,sha256:sha256(json),bytes:json.length};
  if(SYNC.mode==="db"&&P.id&&P.id!=="__loading"){
    const base=projBase(P)+"/copias", parts=[];
    for(let i=0;i<json.length;i+=COPIA_CHUNK) parts.push(json.slice(i,i+COPIA_CHUNK));
    parts.forEach((d,i)=>SYNC.q.set(base+"/"+rec.id+"-p"+i,{body:{i,data:d},j:"copia"}));
    SYNC.q.set(base+"/"+rec.id,{body:Object.assign({},rec,{partes:parts.length}),j:"copia"});
    drain(); setTimeout(()=>pruneBackups(P),4000); return rec;
  }
  try{
    const list=JSON.parse(localStorage.getItem(BKEY)||"[]"); list.unshift(Object.assign({},rec,{json}));
    while(list.length>5) list.pop();
    for(;;){try{localStorage.setItem(BKEY,JSON.stringify(list)); break;}catch(e){if(list.length<=1) break; list.pop();}}
  }catch(e){}
  return rec;
}
export async function listBackups(){
  if(SYNC.mode==="db"){
    const snap=await SYNC.db.collection(projBase(S)+"/copias").get();
    return snap.docs.map(d=>d.data()).filter(d=>d&&d.partes).sort((a,b)=>a.fecha<b.fecha?1:-1);
  }
  try{return JSON.parse(localStorage.getItem(BKEY)||"[]").map(x=>{const y=Object.assign({},x); delete y.json; return y;});}catch(e){return [];}
}
export async function pruneBackups(P){
  if(SYNC.mode!=="db") return;
  try{const base=projBase(P)+"/copias", snap=await SYNC.db.collection(base).get();
    const heads=snap.docs.map(d=>d.data()).filter(d=>d&&d.partes).sort((a,b)=>a.fecha<b.fecha?1:-1);
    for(const h of heads.slice(3)){ for(let i=0;i<h.partes;i++) await SYNC.db.doc(base+"/"+h.id+"-p"+i).delete(); await SYNC.db.doc(base+"/"+h.id).delete(); }
  }catch(e){}
}
export async function loadBackup(id){
  let json, rec;
  if(SYNC.mode==="db"){
    const base=projBase(S)+"/copias"; const h=await SYNC.db.doc(base+"/"+id).get(); if(!h.exists) throw new Error("La copia ya no existe.");
    rec=h.data(); const parts=[]; for(let i=0;i<rec.partes;i++){const d=await SYNC.db.doc(base+"/"+id+"-p"+i).get(); if(!d.exists) throw new Error("Falta una parte de la copia."); parts.push(d.data().data);} json=parts.join("");
  } else { const list=JSON.parse(localStorage.getItem(BKEY)||"[]"); rec=list.find(x=>x.id===id); if(!rec) throw new Error("La copia ya no existe."); json=rec.json; }
  if(sha256(json)!==rec.sha256) throw new Error("La copia está dañada: su huella no coincide.");
  return {rec,data:JSON.parse(json)};
}
export async function restoreBackup(id){
  if(!await askConfirm({titulo:"Restaurar copia de seguridad",texto:"El proyecto vuelve al estado de esta copia. Antes se guarda una copia del estado actual.",accion:"Restaurar"})) return;
  try{const {rec,data}=await loadBackup(id);
    if(data.id&&data.id!==S.id&&SYNC.mode!=="db"){/* copia de otro proyecto en modo local: se restaura sobre el activo */}
    backupProject(S,"Antes de restaurar la copia del "+fdt(rec.fecha));
    data.id=S.id; replaceS(data); migrate(); UI.sel=null; persist(); renderAll(); toast("Copia restaurada.");
  }catch(e){toast(e.message||"No se pudo restaurar la copia.");}
}
export async function refreshBackups(){UI.copias=null; renderAll(); try{UI.copias=await listBackups();}catch(e){UI.copias=[];} renderAll();}
export function backupsPanel(){
  const list=UI.copias;
  return `<div class="panel p stack"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="font-size:17px">Copias automáticas</h2><span class="toolbar"><button class="btn sm" onclick="refreshBackups()">${list?"Actualizar":"Ver copias"}</button><button class="btn sm" onclick="backupProject(S,'Copia manual');toast('Copia creada.');setTimeout(refreshBackups,1500)">Crear copia ahora</button></span></div>
    <p class="muted" style="margin:0;font-size:13px">Se crea una copia completa antes de cada actualización del formato de datos, de restaurar otra copia, de cargar un JSON o de sustituir requisitos y ensayos por CSV. ${SYNC.mode==="db"?"Se guardan las 3 últimas en la base de datos compartida.":"Se guardan las 5 últimas en este navegador."}</p>
    ${list===undefined?"":list===null?'<p class="muted">Cargando…</p>':list.length?`<div class="panel list">${list.map(c=>`<div class="row" style="cursor:default"><span class="rowname"><span class="mono muted" style="font-size:11.5px;white-space:nowrap">${fdt(c.fecha)}</span><span>${esc(c.motivo||"")}<br><span class="muted" style="font-size:12px">${esc(c.nombre)} · esquema ${c.esquema} · ${Math.round((c.bytes||0)/1024)} KB</span></span></span><button class="btn sm" onclick="restoreBackup('${esc(c.id)}')">Restaurar</button></div>`).join("")}</div>`:'<p class="muted">Todavía no hay copias.</p>'}</div>`;
}
