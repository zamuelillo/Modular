import { exponer } from './global.js';
import { iguales, destino, ErrorCambiado } from '../../../motor/deshacer.js';
import * as __este from './40-sync.js';
import {
  DEF_NIVELES, DEF_PARAMS, // 00-config.js
  demo, // 01-demo.js
  DB, S, UI, persist, set_DB, set_S, // 02-estado.js
  SCHEMA_VERSION, clone, migrateProject, // 05-esquema.js
  markDirty, // 08-indices.js
  openModal, renderModal, syncLog, // 09-gestion.js
  renderAll, // 10-render.js
  switchProject, // 19-proyecto.js
  allEvents, auditFromChanges, // 34-auditoria.js
  PERS, // 38-persistencia.js
  DESK, connectFolder, // 41-escritorio.js
  VINCULO, PILA, // enlace-motor.js
  TUT, // 29-tutorial.js
} from './vv.js';
exponer(__este);
/* ---------- Datos compartidos de V&V (carpeta del proyecto, colección de sobres del motor) ---------- */
export const SYNC={sess:Math.random().toString(36).slice(2,8),events:{},sessKey:null,downloads:null,assets:null,mode:"local",db:null,cola:null,user:null,uid:null,st:"",err:"",sent:{},ord:{},timer:null,unsub:[],listUnsub:null,loading:false,empty:false,deferred:false,pid:null,loaded:{},names:{},localDB:null,down:new Set()};
export function stable(o){if(Array.isArray(o)) return "["+o.map(stable).join(",")+"]"; if(o&&typeof o==="object") return "{"+Object.keys(o).filter(k=>o[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+stable(o[k])).join(",")+"}"; return JSON.stringify(o===undefined?null:o);}
export function encId(id){let x=String(id).replace(/[^A-Za-z0-9_\-.~:@+]/g,c=>"~"+c.charCodeAt(0).toString(16).padStart(2,"0")); if(!x||x==="."||x==="..") x="~"+x; return x;}
export const COLLS=["requisitos","ensayos","ejecuciones","firmantes","ncs"];
export const META_KEYS=["id","proyecto","niveles","params","plantillas","roles","aeronaves","subsistemas","rolesFirma","schema","archivado","campanas","tierra","vinculo","listas"];
export function projBase(P){return "proyectos/"+encId(P.id);}
export function projDocs(P){const base=projBase(P), out={};
  out[base]={id:P.id,proyecto:P.proyecto,niveles:P.niveles,params:P.params,plantillas:P.plantillas,roles:P.roles,aeronaves:P.aeronaves,subsistemas:P.subsistemas,rolesFirma:P.rolesFirma||null,schema:P.schema||0,archivado:P.archivado||null,campanas:P.campanas||[],tierra:P.tierra||null,vinculo:P.vinculo||null,listas:P.listas||[]};
  COLLS.forEach(k=>(P[k]||[]).forEach((x,i)=>{out[base+"/"+k+"/"+encId(x.id)]=Object.assign({},x,{orden:i});}));
  return out;}
/* Estado de los datos de V&V con el indicador común del motor (motor/interfaz/estado.js): chip #syncst y ventana de
   sincronización. Sin carpeta (modo local) conserva sus textos propios. → { fase, texto, h, error } */
const COLOR_FASE={ok:"verde",inicio:"azul",guardando:"azul",pendiente:"azul",conflicto:"ambar","sin-conexion":"rojo",error:"rojo","sin-datos":"gris","solo-lectura":"gris"};
export function vvEstado(){
  if(SYNC.err&&SYNC.down&&!SYNC.down.size&&/^Conexión con la carpeta del proyecto interrumpida/.test(SYNC.err)) SYNC.err="";
  if(SYNC.mode!=="db"){const lk=typeof PERS!=="undefined"&&PERS.dir&&PERS.dirPerm==="granted";
    return {fase:"local",texto:lk?`Guardado en este equipo y en la carpeta ${PERS.dirName}`:(typeof PERS!=="undefined"&&PERS.dir?"Guardado en este equipo · carpeta pendiente de permiso":"Guardado en este equipo (sin copia en disco)"),h:lk?"verde":"gris",error:""};}
  const alm=typeof DESK!=="undefined"&&DESK.alm, conflictos=typeof DESK!=="undefined"?DESK.conflicts.length:0;
  let e;
  if(typeof DESK!=="undefined"&&DESK.carpeta&&DESK.err) e={fase:"sin-conexion",error:DESK.err,pendientes:alm?alm.estado.pendientes:0};
  else if(SYNC.err) e={fase:"error",texto:SYNC.err,error:SYNC.err};
  else if(SYNC.loading) e={fase:"inicio",texto:"Cargando…"};
  else if(alm){e={...alm.estado,conflictos}; if(e.fase==="ok"&&SYNC.timer) e.fase="guardando"; if(e.fase==="ok"&&conflictos) e.fase="conflicto";}
  else e={fase:"inicio"};
  return {fase:e.fase,texto:V_TXT(e),h:COLOR_FASE[e.fase]||"gris",error:e.error||""};
}
const V_TXT=e=>VINCULO.textoEstado(e);
export function setSt(){const el=document.getElementById("syncst"); if(!el) return;
  const e=vvEstado(), t=e.texto;
  el.className="chip syncbtn h-"+e.h; el.textContent=t; el.title=t+(e.error&&e.error!==t?" · "+e.error:"")+" · pulsa para ver el estado"; if(UI.modal==="sync") renderModal();}
export function syncProject(P){
  if(P&&P._tut) return;
  if(SYNC.mode!=="db"||!P||P.id==="__loading") return;
  const docs=projDocs(P), base=projBase(P);
  const cola=SYNC.cola; if(!cola) return;
  const prevJ=p=>{const q=cola.pendiente(p); return q?(q.borrar?null:q.j):(SYNC.sent[p]??null);}; const evs=[];
  Object.entries(docs).forEach(([p,b])=>{const j=stable(b); const pj=prevJ(p); if(pj!==j){evs.push({p,old:pj,neu:j}); cola.poner(p,b,j);}});
  Object.keys(SYNC.sent).forEach(p=>{if(p.startsWith(base+"/")&&COLLS.includes(p.slice(base.length+1).split("/")[0])&&!(p in docs)&&!(cola.pendiente(p)&&cola.pendiente(p).borrar)){evs.push({p,old:prevJ(p),neu:null}); cola.borrar(p);}});
  auditFromChanges(P,base,evs);
  anotarPaso(base,evs);
  COLLS.forEach(k=>(P[k]||[]).forEach((x,i)=>{(SYNC.ord[k]=SYNC.ord[k]||{})[x.id]=i;}));
  drain();
}
/* ---------- Deshacer / rehacer ----------
   Cada guardado (lo que syncProject manda a la carpeta) es un paso con los documentos que cambió, sin su «orden».
   Lo que toca firmas no se deshace: vacía los pasos. */
const sinOrden=j=>{if(j==null) return undefined; const o=JSON.parse(j); const orden=o.orden; delete o.orden; return {o,orden};};
const firmasDe=o=>o?JSON.stringify([o.firmas,o.firmasAnuladas]):"";
const SINGULAR={requisitos:"requisito",ensayos:"actividad",ejecuciones:"ejecución",firmantes:"firmante",ncs:"no conformidad"};
function anotarPaso(base,evs){
  if(!PILA||PILA.aplicando) return;
  const cambios=[]; let firmas=false;
  for(const ev of evs){const a=sinOrden(ev.old), d=sinOrden(ev.neu);
    if(firmasDe(a?.o)!==firmasDe(d?.o)) firmas=true;
    if(!iguales(a?.o,d?.o)) cambios.push({clave:ev.p,antes:a?.o,despues:d?.o,orden:a?.orden??d?.orden});}
  if(firmas){PILA.vaciar(); return;}
  if(!cambios.length) return;
  const nombre=c=>{if(c.clave===base) return "datos del proyecto"; const k=c.clave.slice(base.length+1).split("/")[0], x=c.despues||c.antes; return (SINGULAR[k]||k)+" "+(x?.id??"");};
  PILA.registrar({etiqueta:"cambio en "+nombre(cambios[0])+(cambios.length>1?` y ${cambios.length-1} más`:""),cambios});
}
export function vvAplicarDeshacer(cambios,sentido){
  const P=S, base=projBase(P);
  if(SYNC.timer){clearTimeout(SYNC.timer); SYNC.timer=null; syncProject(P);}
  const actual=projDocs(P); Object.values(actual).forEach(o=>delete o.orden);
  if(cambios.some(c=>!iguales(actual[c.clave],sentido==="rehacer"?c.antes:c.despues))) throw new ErrorCambiado();
  for(const c of cambios){const v=destino(c,sentido), val=v===undefined?undefined:JSON.parse(JSON.stringify(v));
    if(c.clave===base){META_KEYS.forEach(k=>{if(val&&k in val) P[k]=val[k];}); continue;}
    const [k,idE]=c.clave.slice(base.length+1).split("/"); if(!P[k]) P[k]=[];
    const i=P[k].findIndex(x=>encId(x.id)===idE);
    if(val===undefined){if(i>=0) P[k].splice(i,1);}
    else if(i>=0) P[k][i]=val; else P[k].splice(Math.min(c.orden??P[k].length,P[k].length),0,val);}
  markDirty();
  if(SYNC.mode==="db") syncProject(P); else persist();
  renderAll();
}
/* La cola de escritura es la del motor colección (2.0.16): si la carpeta falla, lo pendiente se conserva y se reintenta en
   la siguiente lectura del sondeo común (antes se descartaba tras un reintento). */
export function drain(){ if(!SYNC.cola) return Promise.resolve(); setSt(); return SYNC.cola.vaciar().then(setSt); }
export function isEditing(){const a=document.activeElement; return a&&["INPUT","TEXTAREA","SELECT"].includes(a.tagName)&&a.type!=="checkbox"&&a.type!=="radio";}
export function scheduleRender(){if(isEditing()){SYNC.deferred=true; return;} renderAll();}
document.addEventListener("focusout",()=>{if(SYNC.deferred) setTimeout(()=>{if(SYNC.deferred&&!isEditing()){SYNC.deferred=false; renderAll();}},60);});
export function emptyProject(){return {id:"__loading",proyecto:{nombre:"Cargando…",fase:""},niveles:clone(DEF_NIVELES),params:clone(DEF_PARAMS),subsistemas:[{id:"SYS",nombre:"Sistema",padre:null}],requisitos:[],ensayos:[],ejecuciones:[],firmantes:[],plantillas:{},roles:[],aeronaves:[]};}
export function replaceS(n){Object.keys(S).forEach(k=>delete S[k]); Object.assign(S,n); markDirty();}
export function migrateP(P,opts){return migrateProject(P,opts);}
export function listenProject(P){
  PILA?.vaciar();
  SYNC.unsub.forEach(u=>{try{u();}catch(e){}}); SYNC.unsub=[]; SYNC.pid=P.id; SYNC.loaded={}; [...SYNC.down].forEach(k=>{if(k!=='proyectos') SYNC.down.delete(k);}); SYNC.loading=true; setSt();
  const base=projBase(P); Object.keys(SYNC.sent).forEach(p=>{if(p.startsWith(base+"/")) delete SYNC.sent[p];});
  const timer=setTimeout(()=>{if(SYNC.pid===P.id&&SYNC.loading){SYNC.loading=false; SYNC.err="No se pudo confirmar la carga: los datos pueden estar desactualizados"; setSt(); scheduleRender();}},10000);
  COLLS.forEach(k=>{
    const u=SYNC.db.collection(base+"/"+k).onSnapshot(snap=>{ if(!P[k]) P[k]=[];
      if(SYNC.pid!==P.id) return; if(SYNC.down.delete(k)) setSt(); let changed=false; const ord=SYNC.ord[k]=SYNC.ord[k]||{};
      snap.docChanges().forEach(ch=>{const p=base+"/"+k+"/"+ch.doc.id; const q=SYNC.cola&&SYNC.cola.pendiente(p);
        if(ch.type==="removed"){ if(q) return; if(p in SYNC.sent){delete SYNC.sent[p]; const n=P[k].length; P[k]=P[k].filter(x=>encId(x.id)!==ch.doc.id); if(P[k].length!==n) changed=true;} return; }
        const d=ch.doc.data(); if(!d) return; const j=stable(d); const i=P[k].findIndex(x=>encId(x.id)===ch.doc.id);
        /* Pendiente de guardar: se ignora, salvo que sea nuestra propia escritura llegando a un proyecto que aún no la tiene
           (al sembrar o copiar un proyecto, el aviso puede llegar antes de que la cola lo dé por guardado y no se repite). */
        if(q&&(q.borrar||q.j!==j||i>=0)) return;
        if(SYNC.sent[p]===j&&i>=0) return; SYNC.sent[p]=j;
        const obj=JSON.parse(JSON.stringify(d)); ord[obj.id]=typeof obj.orden==="number"?obj.orden:1e9; delete obj.orden;
        if(i>=0) P[k][i]=obj; else P[k].push(obj); changed=true;});
      if(changed){const idx=new Map(P[k].map((x,i)=>[x.id,i])); P[k].sort((a,b)=>((ord[a.id]??idx.get(a.id))-(ord[b.id]??idx.get(b.id))));}
      if(!snap.metadata.fromCache) SYNC.loaded[k]=true;
      if(SYNC.loading&&COLLS.every(c=>SYNC.loaded[c])){SYNC.loading=false; clearTimeout(timer); const from=migrateP(P); if(from<SCHEMA_VERSION&&S===P) persist(); changed=true; setSt();}
      if(changed){markDirty(); SYNC.lastRemote=new Date().toISOString();} if(changed&&S===P) scheduleRender();
    },err=>{SYNC.down.add(k); SYNC.err="Conexión con la carpeta del proyecto interrumpida ("+(err&&err.code||"error")+")"; setSt();});
    SYNC.unsub.push(u);
  });
  SYNC.events={}; SYNC.evBucket=null; SYNC.auditRes=null;
  SYNC.unsub.push(SYNC.db.collection(base+"/eventos").onSnapshot(snap=>{ if(SYNC.pid!==P.id) return; if(SYNC.down.delete("eventos")) setSt(); const ev={}; snap.docs.forEach(d=>{ev[d.id]=d.data();}); SYNC.events=ev;
    if(!SYNC.evBucket){const all=allEvents(); if(all.length) SYNC.lastEvH=all[all.length-1].h;} if(UI.tab==="auditoria") scheduleRender(); },()=>{SYNC.down.add("eventos"); setSt();}));
}
export async function loadFull(P){
  if(!P._partial||P._loadingFull) return; P._loadingFull=true; const base=projBase(P);
  try{ for(const k of COLLS){const snap=await SYNC.db.collection(base+"/"+k).get(); const arr=snap.docs.map(d=>JSON.parse(JSON.stringify(d.data()))); arr.sort((a,b)=>(a.orden??1e9)-(b.orden??1e9)); arr.forEach(x=>delete x.orden); P[k]=arr;}
    P._partial=false; migrateP(P);
  }catch(e){} P._loadingFull=false; scheduleRender();
}
/* Los datos de V&V van en la carpeta del proyecto (escritorio y navegador), con la colección del motor.
   Dentro de un artefacto de claude.ai solo se usan las descargas y los adjuntos del artefacto. */
export async function connectDB(){
  if(typeof claude!=="undefined"&&claude&&typeof claude.use==="function"){ try{SYNC.downloads=await claude.use("downloads");}catch(e){} try{SYNC.assets=await claude.use("assets");}catch(e){} }
  return connectFolder();
}
export async function useDB(db,uid){
  SYNC.db=db; SYNC.mode="db"; SYNC.localDB=DB; SYNC.uid=uid;
  set_DB({activo:0,proyectos:[]}); set_S(emptyProject()); SYNC.loading=true; UI.sel=null; renderAll(); setSt();
  let first=true;
  SYNC.listUnsub=db.collection("proyectos").onSnapshot(snap=>{
    SYNC.down.delete("proyectos"); const list=[];
    snap.docs.forEach(d=>{const p="proyectos/"+d.id; const m=JSON.parse(JSON.stringify(d.data()||{})); if(!m.id) return; if(SYNC.deleting&&SYNC.deleting.has(m.id)){SYNC.db.doc(p).delete().catch(()=>{}); return;} const j=stable(m);
      let P=DB.proyectos.find(x=>x.id===m.id);
      if(!P){P=Object.assign({requisitos:[],ensayos:[],ejecuciones:[],firmantes:[],_partial:true},m);}
      else if(!SYNC.cola.pendiente(p)&&SYNC.sent[p]!==j){markDirty(); META_KEYS.forEach(k=>{if(k in m) P[k]=m[k]; else delete P[k];}); if(P===S&&!SYNC.loading&&(P.schema||0)<SCHEMA_VERSION){SYNC.sent[p]=j; migrateP(P); persist();}}
      if(!SYNC.cola.pendiente(p)) SYNC.sent[p]=j; list.push(P);});
    DB.proyectos.forEach(P=>{if(!list.includes(P)&&SYNC.cola.pendiente(projBase(P))) list.push(P);});
    list.sort((a,b)=>String(a.proyecto&&a.proyecto.nombre).localeCompare(String(b.proyecto&&b.proyecto.nombre)));
    DB.proyectos=list;
    SYNC.empty=!list.length&&!snap.metadata.fromCache; SYNC.primeraLista=true;
    if(SYNC.empty){SYNC.loading=false; setSt();}
    if(S.id==="__loading"&&list.length){let want=null; try{want=localStorage.getItem("vv-activo-pid");}catch(e){} const i=Math.max(0,list.findIndex(x=>x.id===want&&!x.archivado),list.findIndex(x=>!x.archivado)); switchProject(i); return;}
    DB.activo=Math.max(0,DB.proyectos.indexOf(S));
    if(first||!SYNC.loading) scheduleRender(); first=false;
  },err=>{SYNC.down.add("proyectos"); SYNC.primeraLista=true; SYNC.err="No se pudo leer la carpeta del proyecto ("+(err&&err.code||"error")+")"; SYNC.loading=false; setSt(); scheduleRender();});
}
export function uploadLocal(){const L=SYNC.localDB; if(!L) return; L.proyectos.forEach(P=>{migrateP(P); syncProject(P);}); }
export function uploadDemo(){const P=demo(); migrateP(P,{fresh:true}); syncProject(P);}
export function nameOf(id){if(!id) return "—"; if(id in SYNC.names) return SYNC.names[id]||"Persona sin nombre visible";
  SYNC.names[id]=""; if(SYNC.user&&SYNC.user.profiles) SYNC.user.profiles([id]).then(ps=>{const n=ps&&ps[id]&&ps[id].name; SYNC.names[id]=n||""; if(n) scheduleRender();}).catch(()=>{});
  return "…";}
/* Sin proyecto activo o mientras se prepara la parte de V&V del proyecto. */
export function dbBanner(){
  if(typeof DESK!=="undefined"&&DESK.sinProyecto&&!(typeof TUT!=="undefined"&&TUT.on)) return `<div class="panel p stack"><h2 style="font-size:17px">No hay ningún proyecto abierto</h2><p class="muted" style="margin:0;font-size:13px">V&amp;V trabaja sobre el proyecto activo, que se abre, crea o importa en la pantalla inicial y vale para todos los módulos. Sus datos van en la subcarpeta <span class="mono">vv/</span> de la carpeta del proyecto.</p>
    <div class="toolbar"><a class="btn primary" href="../../inicio.html?elegir">Ir a la pantalla inicial</a></div></div>`;
  if(SYNC.mode!=="db") return "";
  if((SYNC.loading&&S.id==="__loading")||SYNC.empty) return `<div class="panel p">Preparando los datos de V&amp;V del proyecto…</div>`;
  return "";
}
/* «Proyecto…»: el proyecto es el activo del motor; se cambia en la pantalla inicial. */
export function vvProyectos(){ if(SYNC.mode==="db"||DESK.sinProyecto) location.href="../../inicio.html?elegir"; else openModal("proyectos"); }

