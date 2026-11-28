import { exponer } from './global.js';
import * as __este from './38-persistencia.js';
import {
  DB, S, SKEY2, UI, set_S, // 02-estado.js
  esc, pl, // 03-utilidades.js
  migrateProject, // 05-esquema.js
  backupProject, // 06-copias.js
  addProject, // 07-sintetico.js
  loadFilters, markDirty, // 08-indices.js
  askConfirm, renderModal, // 09-gestion.js
  renderAll, // 10-render.js
  fileStamp, // 24-matriz.js
  toast, // 30-cripto.js
  saveFile, // 35-exportacion.js
  DESK, // 41-escritorio.js
  TUT, // 29-tutorial.js
  SYNC, setSt, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Persistencia local: IndexedDB + carpeta en disco ----------
   - IndexedDB es el almacén principal en modo local (sin límite práctico de 5 MB) y la copia de trabajo en modo base de datos.
   - "Vincular carpeta" (File System Access API, Chrome/Edge): guarda vertice-datos.json tras cada cambio y una copia diaria fechada.
   - Sin esa API (Firefox/Safari): guardar/cargar JSON a mano, con aviso de cambios sin guardar en disco. */
export const PERS={ready:false,idb:null,idbOk:false,idbAt:null,idbTimer:null,dir:null,dirName:"",dirPerm:"",dirAt:null,dirErr:"",dirTimer:null,diskAt:null,dirtyDisk:false,lastDaily:"",fsApi:typeof window.showDirectoryPicker==="function"&&!window.__TAURI__};
export const IDB_NAME="vertice", IDB_STORE="kv";
export function idbOpen(){if(PERS.idb) return Promise.resolve(PERS.idb);
  return new Promise((res,rej)=>{let rq; try{rq=indexedDB.open(IDB_NAME,1);}catch(e){rej(e); return;}
    rq.onupgradeneeded=()=>rq.result.createObjectStore(IDB_STORE); rq.onsuccess=()=>{PERS.idb=rq.result; PERS.idbOk=true; res(PERS.idb);}; rq.onerror=()=>rej(rq.error);});}
export async function idbGet(k){const d=await idbOpen(); return new Promise((res,rej)=>{const rq=d.transaction(IDB_STORE).objectStore(IDB_STORE).get(k); rq.onsuccess=()=>res(rq.result); rq.onerror=()=>rej(rq.error);});}
export async function idbSet(k,v){const d=await idbOpen(); return new Promise((res,rej)=>{const tx=d.transaction(IDB_STORE,"readwrite"); tx.objectStore(IDB_STORE).put(v,k); tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error);});}
export async function idbDel(k){const d=await idbOpen(); return new Promise(res=>{const tx=d.transaction(IDB_STORE,"readwrite"); tx.objectStore(IDB_STORE).delete(k); tx.oncomplete=()=>res(); tx.onerror=()=>res();});}
export const idbKey=()=>SYNC.mode==="db"?"copia-trabajo":"db";
export const dbSnapshot=()=>{if(SYNC.mode!=="db") DB.proyectos[DB.activo]=S; return JSON.stringify({formato:"vertice-datos-1",guardado:DB.guardado,activo:DB.activo,proyectos:DB.proyectos});};

/* Llamado desde persist() tras cada cambio. */
export function persHook(){
  if(typeof TUT!=="undefined"&&TUT.on) return;
  if(SYNC.mode==="db"&&(S.id==="__loading"||SYNC.loading)) return;
  DB.guardado=new Date().toISOString(); PERS.dirtyDisk=true;
  if(!PERS.ready) return;
  clearTimeout(PERS.idbTimer); PERS.idbTimer=setTimeout(async()=>{try{await idbSet(idbKey(),dbSnapshot()); PERS.idbAt=new Date(); PERS.idbErr="";}catch(e){PERS.idbErr=String(e&&e.message||e);}},400);
  if(PERS.dir&&PERS.dirPerm==="granted"){clearTimeout(PERS.dirTimer); PERS.dirTimer=setTimeout(dirSave,1200);}
}

/* ---- Arranque ---- */
export async function persInit(){
  try{await idbOpen();}catch(e){PERS.idbErr="IndexedDB no disponible en este navegador o vista."; PERS.ready=true; return;}
  if(SYNC.mode!=="db"){ try{const j=await idbGet("db"); if(j){const d=JSON.parse(j);
      if(d&&Array.isArray(d.proyectos)&&d.proyectos.length&&(!DB._ls||!DB.guardado||(d.guardado&&d.guardado>DB.guardado))) adoptDB(d,"");
      PERS.idbAt=d.guardado?new Date(d.guardado):null;}}catch(e){} }
  PERS.ready=true; delete DB._ls; persHookNow();
  if(PERS.fsApi){ try{const h=await idbGet("carpeta"); if(h){PERS.dir=h; PERS.dirName=h.name; PERS.dirPerm=await h.queryPermission({mode:"readwrite"}); if(PERS.dirPerm==="granted") dirOffer();}}catch(e){} }
  renderAll();
}
export function persHookNow(){idbSet(idbKey(),dbSnapshot()).then(()=>{PERS.idbAt=new Date();}).catch(()=>{});}
export function adoptDB(d,origen){
  const cur=S; DB.proyectos=d.proyectos; DB.activo=Math.min(d.activo||0,d.proyectos.length-1); DB.guardado=d.guardado||new Date().toISOString();
  if(SYNC.mode==="db"){ /* en modo compartido solo se usa como copia: se sube el proyecto activo */ set_S(cur); return; }
  DB.proyectos.forEach(p=>{try{migrateProject(p);}catch(e){}}); set_S(DB.proyectos[DB.activo]);
  try{localStorage.setItem(SKEY2,JSON.stringify(DB));}catch(e){} markDirty(); UI.sel=null; if(typeof loadFilters==="function") loadFilters();
  if(origen) toast(`Datos cargados desde ${origen}.`);
}

/* ---- Carpeta vinculada (Chrome/Edge) ---- */
export async function dirLink(){
  if(!PERS.fsApi){toast("Este navegador no permite vincular carpetas: usa Guardar en disco."); return;}
  try{const h=await window.showDirectoryPicker({id:"vertice",mode:"readwrite"}); PERS.dir=h; PERS.dirName=h.name; PERS.dirPerm="granted"; PERS.dirErr="";
    try{await idbSet("carpeta",h);}catch(e){}
    const prev=await dirRead(); if(prev&&prev.guardado&&(!DB.guardado||prev.guardado>DB.guardado)){ await dirOffer(prev); } else await dirSave();
    renderAll(); renderModal();}
  catch(e){ if(e&&e.name==="AbortError") return; PERS.dirErr=e&&e.name==="SecurityError"?"Esta vista no permite acceder a carpetas (abre la app como fichero local o en una pestaña propia).":String(e&&e.message||e); toast(PERS.dirErr); renderModal();}
}
export async function dirResume(){ if(!PERS.dir) return; try{PERS.dirPerm=await PERS.dir.requestPermission({mode:"readwrite"});}catch(e){PERS.dirPerm="denied";} if(PERS.dirPerm==="granted"){await dirOffer(); if(PERS.dirPerm==="granted") await dirSave();} renderAll(); renderModal();}
export async function dirUnlink(){PERS.dir=null; PERS.dirName=""; PERS.dirPerm=""; PERS.dirAt=null; try{await idbDel("carpeta");}catch(e){} renderAll(); renderModal();}
export async function dirRead(){try{const fh=await PERS.dir.getFileHandle("vertice-datos.json"); return JSON.parse(await (await fh.getFile()).text());}catch(e){return null;}}
export async function dirWrite(dir,name,txt){const fh=await dir.getFileHandle(name,{create:true}); const w=await fh.createWritable(); await w.write(txt); await w.close();}
export async function dirSave(){ if(!PERS.dir||PERS.dirPerm!=="granted") return;
  try{const txt=dbSnapshot(); await dirWrite(PERS.dir,"vertice-datos.json",txt);
    const day=new Date().toISOString().slice(0,10); if(PERS.lastDaily!==day){const cp=await PERS.dir.getDirectoryHandle("copias",{create:true}); await dirWrite(cp,`vertice-${day}.json`,txt); PERS.lastDaily=day;}
    PERS.dirAt=new Date(); PERS.dirErr=""; PERS.dirtyDisk=false; setSt();}
  catch(e){PERS.dirErr="No se pudo escribir en la carpeta: "+(e&&e.message||e); if(e&&e.name==="NotAllowedError") PERS.dirPerm="prompt"; setSt();}}
/* Al abrir: si la carpeta tiene datos más recientes que el navegador, ofrece cargarlos. */
export async function dirOffer(prev){ prev=prev||await dirRead(); if(!prev||!Array.isArray(prev.proyectos)) return;
  if(prev.guardado&&DB.guardado&&prev.guardado<=DB.guardado) return;
  if(SYNC.mode==="db"){toast("La carpeta tiene una copia más reciente; en modo compartido cárgala desde Datos si la necesitas."); return;}
  const ok=await askConfirm({titulo:"Hay datos más recientes en la carpeta",html:`La carpeta <b>${esc(PERS.dirName)}</b> se guardó el ${esc(fmtFecha(prev.guardado))} (${pl(prev.proyectos.length,"proyecto")}); el navegador, el ${esc(DB.guardado?fmtFecha(DB.guardado):"—")}. ¿Cargar los de la carpeta? Antes se guarda una copia de seguridad del proyecto actual.`,accion:"Cargar de la carpeta",peligro:false});
  if(!ok) return; backupProject(S,"Antes de cargar desde la carpeta"); adoptDB(prev,"la carpeta"); persHookNow(); renderAll();}

/* ---- Guardar/cargar a mano (todos los navegadores) ---- */
export function diskSave(){saveFile(`vertice-datos-${fileStamp()}.json`,dbSnapshot()); PERS.diskAt=new Date(); PERS.dirtyDisk=false; setSt(); renderModal();}
export async function diskLoad(inp){const f=inp.files&&inp.files[0]; inp.value=""; if(!f) return; let d; try{d=JSON.parse(await f.text());}catch(e){toast("El fichero no es un JSON válido."); return;}
  if(d&&d.requisitos&&d.ensayos){ /* proyecto suelto (formato antiguo) */ d={guardado:new Date().toISOString(),activo:0,proyectos:[d]}; d._suelto=true; }
  if(!d||!Array.isArray(d.proyectos)||!d.proyectos.length){toast("El fichero no tiene el formato de Vértice."); return;}
  if(SYNC.mode==="db"||d._suelto){ /* se añaden como proyectos nuevos */
    if(!await askConfirm({titulo:"Cargar proyectos desde disco",html:`Se añadirán ${pl(d.proyectos.length,"proyecto")} como proyectos nuevos; los actuales no cambian.`,accion:"Añadir",peligro:false})) return;
    d.proyectos.forEach(p=>{p.id=newPid(); addProject(p);}); toast("Proyectos añadidos."); return;}
  if(!await askConfirm({titulo:"Sustituir los datos de este navegador",html:`El fichero contiene ${pl(d.proyectos.length,"proyecto")} (guardado el ${esc(d.guardado?fmtFecha(d.guardado):"—")}). Sustituirá a los ${pl(DB.proyectos.length,"proyecto")} actuales; antes se guarda una copia de seguridad de cada uno.`,accion:"Sustituir"})) return;
  DB.proyectos.forEach(p=>backupProject(p,"Antes de cargar datos desde disco")); adoptDB(d,"disco"); PERS.dirtyDisk=false; persHookNow(); if(PERS.dir&&PERS.dirPerm==="granted") dirSave(); renderAll();}
export function newPid(){return "p"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
export const fmtFecha=iso=>{try{return new Date(iso).toLocaleString("es-ES",{dateStyle:"short",timeStyle:"short"});}catch(e){return iso;}};
export const fmtHora=d=>d?d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit",second:"2-digit"}):"—";
window.addEventListener("beforeunload",e=>{ if(PERS.dirtyDisk&&!(PERS.dir&&PERS.dirPerm==="granted")&&PERS.diskAt){e.preventDefault(); e.returnValue="";} });

/* ---- Panel (Datos y diálogo de estado) ---- */
export function persPanel(){
  /* Con proyecto activo los datos son los de la carpeta del proyecto (almacén del motor); la copia completa es el paquete del motor. */
  if(SYNC.mode==="db") return `<div class="panel p stack" id="pers-panel"><h2 style="font-size:17px">Dónde están los datos</h2>
    <p class="muted" style="margin:0;font-size:13px">Los datos de V&amp;V están en la carpeta del proyecto, en <span class="mono">${esc((typeof DESK!=="undefined"&&DESK.root)||"vv/")}</span>, un fichero por elemento, con control de versiones y conflictos. Los ven todos los usuarios del proyecto. Antes de cada cambio de formato o restauración se guarda una copia del proyecto (Configuración › Copias).</p>
    <p class="muted" style="margin:0;font-size:13px">Para una copia completa o para llevar el proyecto a otro sitio (todos los módulos, usuarios y mensajes), usa <b>Exportar proyecto completo</b> en la pantalla inicial.</p>
    <div class="toolbar"><a class="btn" href="../../inicio.html?elegir">Ir a la pantalla inicial</a><button class="btn" data-accion="projDownloadActivo()">Descargar solo V&amp;V (JSON)</button></div></div>`;
  const linked=PERS.dir&&PERS.dirPerm==="granted";
  const dirRow=!PERS.fsApi?`<dd>No disponible en este navegador (solo Chrome y Edge). Usa «Guardar en disco».</dd>`
    :!PERS.dir?`<dd>Sin vincular. <button class="btn sm" data-accion="dirLink()">Vincular carpeta…</button></dd>`
    :linked?`<dd><b>${esc(PERS.dirName)}</b> · último guardado ${fmtHora(PERS.dirAt)} · copia diaria en <span class="mono">copias/</span> <button class="btn sm" data-accion="dirSave()">Guardar ahora</button><button class="btn sm" data-accion="dirUnlink()">Desvincular</button></dd>`
    :`<dd><b>${esc(PERS.dirName)}</b> · pendiente de permiso <button class="btn sm primary" data-accion="dirResume()">Reanudar guardado</button><button class="btn sm" data-accion="dirUnlink()">Desvincular</button></dd>`;
  return `<div class="panel p stack" id="pers-panel"><h2 style="font-size:17px">Guardado en este equipo</h2>
    <dl class="meta"><dt>Navegador (IndexedDB)</dt><dd>${PERS.idbOk?`${SYNC.mode==="db"?"Copia de trabajo":"Almacén principal"} · último guardado ${fmtHora(PERS.idbAt)}`:esc(PERS.idbErr||"No disponible")}</dd>
      <dt>Carpeta en disco</dt>${dirRow}
      <dt>Fichero manual</dt><dd>${PERS.diskAt?`Último guardado ${fmtHora(PERS.diskAt)}${PERS.dirtyDisk?' · <span class="txt-rojo">hay cambios sin guardar en disco</span>':""}`:"Nunca en esta sesión"}</dd></dl>
    ${PERS.dirErr?`<div class="note h-ambar">${esc(PERS.dirErr)}</div>`:""}
    <div class="toolbar" style="flex-wrap:wrap"><button class="btn" data-accion="diskSave()">Guardar en disco (JSON)</button><label class="btn" for="disk-in">Cargar desde disco…</label><input type="file" id="disk-in" accept=".json,application/json" hidden data-cambio="diskLoad(this)"></div>
    <p class="muted" style="margin:0;font-size:12px">El fichero incluye todos los proyectos de este navegador. Al vincular una carpeta, cada cambio se guarda en <span class="mono">vertice-datos.json</span> y una vez al día en <span class="mono">copias/vertice-AAAA-MM-DD.json</span>; al abrir la app se ofrece cargar la carpeta si es más reciente.</p></div>`;}
