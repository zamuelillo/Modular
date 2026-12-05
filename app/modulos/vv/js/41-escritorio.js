import { exponer } from './global.js';
import * as __este from './41-escritorio.js';
import {
  VINCULO, // enlace-motor.js
  DEF_NIVELES, DEF_PARAMS, // 00-config.js
  demo, // 01-demo.js
  DB, S, UI, persist, // 02-estado.js
  esc, // 03-utilidades.js
  clone, demoRoles, // 05-esquema.js
  backupProject, // 06-copias.js
  markDirty, // 08-indices.js
  askConfirm, closeModal, renderModal, syncLog, // 09-gestion.js
  renderAll, // 10-render.js
  toast, // 30-cripto.js
  fmtFecha, fmtHora, idbGet, newPid, // 38-persistencia.js
  COLLS, META_KEYS, SYNC, encId, migrateP, setSt, syncProject, useDB, // 40-sync.js
  VINC, vincIo, vincOn, vincSync, vincV, // 42-vinculo.js
} from './vv.js';
exponer(__este);
/* ---------- Datos de V&V en la carpeta del proyecto (escritorio y navegador) ----------
   V&V guarda sus datos con la colección de sobres del motor (motor/almacen/coleccion.js) sobre el io del
   motor: en el escritorio, la carpeta de red real (SharePoint sincronizado con OneDrive); en el navegador,
   la carpeta de proyecto simulada. Un JSON por documento:
     <proyecto>/vv/vertice/proyectos/<id>.json              metadatos del proyecto
     <proyecto>/vv/vertice/proyectos/<id>/<colección>/<id>.json
   Cada fichero es un sobre {k, v, por, ts, d}. Si otro usuario cambió el mismo documento, no se sobrescribe:
   la versión propia va a <proyecto>/vv/vertice/conflictos/ y se avisa. Los cambios de otros se detectan
   sondeando la carpeta cada pocos segundos. Es el formato de la FolderDB de Vértice 1.6 (sin migración).
   Sin proyecto activo, en el navegador V&V trabaja en local (IndexedDB). */
export const DESK={on:!!(window.__TAURI__&&window.__TAURI__.core),carpeta:false,root:"",who:"",client:"",pollMs:3000,conflicts:[],copies:[],lastScan:null,err:"",migrado:""};
export const IS_WIN=/Windows/i.test(navigator.userAgent);

/* Diálogo «Guardar como» del escritorio (comandos Rust; las pruebas los sustituyen por window.__DESK_IO). */
export const deskIO={
  call(cmd,args){ if(window.__DESK_IO) return window.__DESK_IO(cmd,args); return window.__TAURI__.core.invoke(cmd,args); },
  write:(p,t)=>deskIO.call("write_text",{path:p,text:t}),// escritura atómica (temporal + renombrar)
  writeB64:(p,b)=>deskIO.call("write_b64",{path:p,data:b}),
};
export const fname=id=>String(id).replace(/:/g,"~3a")+".json";

/* Los módulos del motor (vinculo-carga.js, módulo ES) se cargan después de los scripts clásicos. */
export const vincListo=()=>Promise.resolve(VINCULO);
export const deskListar=async dir=>{try{return await VINC.io.listar(dir);}catch(e){return null;}};

/* ---- Sondeo ----
   Un único sondeo común por página (motor/sondeo.js, 2.0.16) con dos tareas: la carpeta de V&V (vacía la cola del
   almacén y lee los cambios de otros) y el vínculo con Requisitos (buzón, registro, ficha, requisitos publicados,
   enlaces). Sustituye al temporizador propio de la colección y al setInterval del vínculo. */
export function deskSondeo(){
  if(SYNC.sondeo) return SYNC.sondeo;
  SYNC.sondeo=vincV().crearSondeo({intervalo:DESK.pollMs,tareas:[
    {id:"vv",intervalo:DESK.pollMs,leer:()=>DESK.alm?DESK.alm.tareaSondeo().leer():undefined},
    {id:"vinculo",intervalo:5000,leer:()=>vincOn()?vincSync():undefined}]});
  SYNC.sondeo.iniciar().catch(()=>{});
  return SYNC.sondeo;
}

/* ---- Conexión ---- */
export const DESK_KEY="vertice-escritorio";
export function deskCfg(){try{return JSON.parse(localStorage.getItem(DESK_KEY)||"{}");}catch(e){return {};}}
export function deskSaveCfg(o){try{localStorage.setItem(DESK_KEY,JSON.stringify(Object.assign(deskCfg(),o)));}catch(e){}}
export async function connectFolder(){
  try{ await conectarCarpeta(); } finally { DESK.conectado=true; }
}
export async function conectarCarpeta(){
  const V=await vincListo(); let io; try{io=await vincIo();}catch(e){DESK.err=String(e&&e.message||e); setSt(); return;}
  const c=deskCfg(); DESK.client=c.client||((DESK.on?"pc":"nav")+Math.random().toString(36).slice(2,8)); if(!c.client) deskSaveCfg({client:DESK.client});
  /* El usuario es la identidad del motor: en el escritorio, la cuenta de la sesión de Windows; en el navegador, el usuario de demostración. */
  DESK.who=(VINC.ident&&VINC.ident.cuenta)||c.who||"";
  /* Un proyecto de V&V por carpeta de proyecto: los datos de V&V van en <proyecto>/vv. */
  let P=""; try{P=await V.PR.carpetaProyecto(io)||"";}catch(e){}
  /* V&V trabaja siempre sobre el proyecto activo del motor (pantalla inicial): sin proyecto no hay datos que abrir. */
  if(!P){ DESK.sinProyecto=true; setSt(); renderAll(); return; }
  if(!DESK.who){ DESK.err="No se ha podido leer tu cuenta: vuelve a abrir Vértice."; setSt(); renderAll(); return; }
  const root=sepJoin(P,"vv");
  DESK.root=root; DESK.carpeta=true; DESK.sinProyecto=false;
  /* Almacén común del motor colección (2.0.16): la cola de escritura es la del motor y los conflictos van a vertice/conflictos/. */
  if(DESK.alm) try{DESK.alm.parar();}catch(e){}   // al volver a conectar no quedan dos almacenes leyendo
  const alm=V.abrirAlmacen({io,P,modulo:"vv",ident:{cuenta:DESK.who,equipo:DESK.client},motor:"coleccion",carpeta:root,sondeoExterno:true,
    alConflicto:r=>{DESK.conflicts.unshift(r); deskConflictToast(r);},
    alEscribir:x=>syncLog(x.op,x.ruta,x.ok,x.error)});
  const db=alm.coleccion;
  alm.on("estado",()=>{DESK.err=db.estado.error?deskErrText(db.estado.error):""; DESK.copies=db.estado.copias; setSt();});
  await alm.iniciar();
  DESK.alm=alm; DESK.db=db; SYNC.cola=alm.cola; SYNC.sent=alm.cola.enviados;
  deskSondeo();
  SYNC.user={id:async()=>"pc:"+DESK.who,profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:V.PR.nombreDe(VINC.reg,String(i).replace(/^pc:/,""),String(i).replace(/^pc:/,""))}]))};
  await useDB(alm.leer(),"pc:"+DESK.who);
  try{const old=await db.collection("conflictos").get(); DESK.conflicts=old.docs.map(d=>Object.assign({id:d.id},d.data())).filter(x=>x&&x.k).sort((a,b)=>a.ts<b.ts?1:-1);}catch(e){}
  await deskMigrarSiVacia(io,P);
}
/* La parte de V&V del proyecto, la primera vez que V&V abre su carpeta y no hay datos en vv/vertice:
   1. la copia vv/proyecto.json de Vértice 1.6 (paquete importado o proyecto guardado por 1.6 en el navegador);
   2. en el navegador, el proyecto de V&V guardado en él que ya estaba vinculado a esta carpeta (nunca otro);
   3. en la carpeta de demostración, el proyecto de ejemplo;
   4. si no, un proyecto de V&V vacío.
   Después vincProyecto() lo vincula con el Requisitos del proyecto, sin preguntar: un proyecto de V&V por carpeta. */
export async function deskMigrarSiVacia(io,P){
  for(let i=0;i<80&&!SYNC.primeraLista;i++) await new Promise(r=>setTimeout(r,125));
  if(!SYNC.empty) return;
  /* El proyecto subido queda en DB.proyectos tal cual: la lista de la carpeta lo reutiliza en vez de abrir una copia parcial
     sin los documentos que aún se están guardando (el siguiente guardado los daría por borrados). */
  const subir=(Ps,origen)=>{Ps.forEach(p=>{if(!p.id) p.id=newPid(); migrateP(p,{fresh:!p.schema}); syncProject(p); if(!DB.proyectos.some(x=>x.id===p.id)) DB.proyectos.push(p);}); SYNC.empty=false; DESK.migrado=origen; if(origen) toast(`Datos de V&V copiados a la carpeta del proyecto desde ${origen}.`);};
  let snap=null; try{const l=await io.leer(sepJoin(P,"vv")+"/proyecto.json"); snap=l?JSON.parse(l.texto):null;}catch(e){}
  if(snap&&snap.S){const N=clone(snap.S); N.vinculo=Object.assign({},N.vinculo||{},{carpeta:P,importado:snap.importado||null}); subir([N],"la copia vv/proyecto.json"); return;}
  const V=vincV();
  if(!DESK.on){
    let L=SYNC.localDB; try{const j=await idbGet("db"); const d=j&&JSON.parse(j); if(d&&Array.isArray(d.proyectos)&&d.proyectos.length&&(!L||!L.proyectos.length||(d.guardado||"")>(L.guardado||""))) L=d;}catch(e){}
    const lig=((L&&L.proyectos)||[]).filter(p=>p&&p.id!=="__loading"&&p.vinculo&&p.vinculo.carpeta&&V.PR.mismaCarpeta(p.vinculo.carpeta,P));
    if(lig.length){subir(clone(lig),"este navegador"); return;}
    if(V.PR.mismaCarpeta(P,V.CARPETA_DEMO)){const D=demo(); subir([D],""); return;}
  }
  let inf=null; try{inf=await V.PR.infoProyecto(io,P);}catch(e){}
  subir([vvProyectoVacio((inf&&(inf.nombre||inf.codigo))||P.split("/").pop())],"");
}
/* Proyecto de V&V vacío con los valores por defecto (los del asistente de proyecto nuevo). */
export function vvProyectoVacio(nombre){
  return {id:newPid(),proyecto:{nombre,fase:"Prototipo"},niveles:clone(DEF_NIVELES),params:clone(DEF_PARAMS),subsistemas:[{id:"SYS",nombre:nombre+" (sistema completo)",padre:null}],
    requisitos:[],ensayos:[],plantillas:demo().plantillas,ejecuciones:[],roles:demoRoles().map(r=>({...r,personas:[]})),aeronaves:[]};
}
/* Carpeta del proyecto activo (pantalla inicial). */
export async function deskProyecto(){try{const V=await vincListo(); return (await V.PR.carpetaProyecto(await vincIo()))||"";}catch(e){return "";}}
export async function deskPickFolder(){
  try{const dlg=window.__TAURI__&&window.__TAURI__.dialog; const r=dlg?await dlg.open({directory:true,multiple:false,title:"Carpeta sincronizada de SharePoint"}):prompt("Ruta de la carpeta");
    if(r){UI.deskRoot=String(r); renderModal();}}catch(e){toast("No se pudo abrir el selector: "+(e&&e.message||e));}}
export async function deskConnect(){
  const root=(UI.deskRoot||deskCfg().root||"").trim(), who=(document.getElementById("dk-who")||{}).value||"";
  if(!root){toast("Elige la carpeta sincronizada."); return;} if(!who.trim()){toast("No se ha podido leer tu cuenta de Windows: vuelve a abrir Vértice."); return;}
  deskSaveCfg({root,who:who.trim()}); DESK.err=""; closeModal(); await connectFolder(); renderAll();
}
export function deskDialog(){const c=deskCfg(), root=UI.deskRoot||c.root||"";
  return `<p class="muted" style="margin:0 0 10px;font-size:13px">Vértice guarda los proyectos en una biblioteca de SharePoint sincronizada en este equipo. En SharePoint, abre la biblioteca y pulsa <b>Sincronizar</b> (o «Agregar acceso directo a Mis archivos»); después elige aquí esa carpeta. Todos los usuarios deben elegir la misma biblioteca. Si el proyecto ya tiene carpeta en el perfil Requisitos, usa su subcarpeta <span class="mono">vv</span> (se propone abajo): así Requisitos, usuarios, V&amp;V y mensajes comparten la carpeta del proyecto.</p>
  ${DESK.err?`<div class="note h-ambar">${esc(DESK.err)}</div>`:""}
  <div class="stack"><label class="f">Carpeta compartida<div class="toolbar"><input class="inp mono" id="dk-root" value="${esc(root)}" readonly style="flex:1;min-width:0"><button class="btn" data-accion="deskPickFolder()">Elegir…</button></div></label>
  <label class="f" for="dk-who">Tu usuario (la cuenta de tu sesión de Windows; aparece en el historial de cambios)<input class="inp mono" id="dk-who" value="${esc(c.who||UI.deskWho||"")}" readonly></label></div>
  <div class="toolbar" style="margin-top:12px"><button class="btn primary" data-accion="deskConnect()">Conectar</button>${c.root&&c.who?'<button class="btn" data-accion="closeModal()">Cancelar</button>':""}</div>`;}

/* ---- Conflictos ---- */
export function deskConflictToast(r){toast(`Otro usuario${r.suyaPor?" ("+r.suyaPor+")":""} cambió ${deskLabel(r.k)} antes que tú. Se conserva su versión; la tuya está en Conflictos.`); setSt();}
export function deskLabel(k){const a=String(k).split("/"); const col={requisitos:"el requisito",ensayos:"la actividad",ejecuciones:"la ejecución",firmantes:"el firmante",ncs:"la NC",eventos:"el registro de auditoría",copias:"una copia"}[a[2]]; return col?`${col} ${a[3]}`:"los datos del proyecto";}
export async function deskApplyMine(id){const r=DESK.conflicts.find(x=>x.id===id); if(!r) return;
  if(!await askConfirm({titulo:"Aplicar tu versión",html:`Tu versión de ${esc(deskLabel(r.k))} sustituirá a la actual. Antes se guarda una copia de seguridad del proyecto.`,accion:"Aplicar",peligro:false})) return;
  const a=r.k.split("/"), pid=a[1], P=DB.proyectos.find(x=>encId(x.id)===pid); if(!P){toast("El proyecto ya no existe."); return;}
  backupProject(P,"Antes de aplicar una versión en conflicto");
  if(a.length===2){ if(r.mia) META_KEYS.forEach(k=>{if(k in r.mia) P[k]=r.mia[k];}); }
  else if(COLLS.includes(a[2])){ const arr=P[a[2]]=P[a[2]]||[]; const i=arr.findIndex(x=>encId(x.id)===a[3]); if(r.mia){const o=JSON.parse(JSON.stringify(r.mia)); delete o.orden; if(i>=0) arr[i]=o; else arr.push(o);} else if(i>=0) arr.splice(i,1); }
  await deskDismiss(id,true); markDirty(); if(P===S) persist(); else syncProject(P); renderAll(); renderModal(); toast("Versión aplicada.");}
export async function deskDismiss(id,quiet){const i=DESK.conflicts.findIndex(x=>x.id===id); if(i<0) return; try{await DESK.alm.resolver(id);}catch(e){} DESK.conflicts.splice(i,1); if(!quiet){renderModal(); setSt();}}
export function deskPanel(){ if(!DESK.carpeta) return ""; DESK.lastScan=DESK.db&&DESK.db.estado.ultimaLectura;
  const cf=DESK.conflicts.map(r=>`<div class="row" style="cursor:default;display:block"><b>${esc(deskLabel(r.k))}</b> <span class="muted" style="font-size:12px">· ${esc(r.accion==="borrar"?"intentaste borrarlo":"tu cambio")} ${esc(fmtFecha(r.ts))}${r.suyaPor?` · versión vigente de ${esc(r.suyaPor)}`:""}</span>
    <div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="deskApplyMine('${esc(r.id)}')">${r.mia?"Aplicar mi versión":"Borrarlo igualmente"}</button><button class="btn sm" data-accion="deskDismiss('${esc(r.id)}')">Descartar la mía</button></div></div>`).join("");
  const cp=DESK.copies.map(x=>`<div class="row" style="cursor:default"><span class="mono" style="font-size:12px">${esc(x.file.split(/[\\/]/).slice(-3).join("/"))}</span><span class="muted" style="font-size:12px">copia de OneDrive de ${esc(deskLabel(x.k))}</span></div>`).join("");
  return `<div class="panel p stack" id="desk-panel"><h2 style="font-size:17px">Carpeta del proyecto${DESK.on?" (SharePoint)":" (simulada en este navegador)"}</h2>
    <dl class="meta"><dt>Carpeta</dt><dd class="mono" style="word-break:break-all">${esc(DESK.root||"—")}</dd><dt>Datos en</dt><dd class="mono" style="word-break:break-all">${esc(DESK.db?DESK.db.base:"—")}</dd><dt>Proyectos</dt><dd>${DB.proyectos.length}</dd><dt>Usuario</dt><dd>${esc(DESK.who||"—")}</dd>
    <dt>Última lectura</dt><dd>${DESK.lastScan?fmtHora(DESK.lastScan):"—"} · se comprueba cada ${DESK.pollMs/1000} s</dd></dl>
    ${DESK.err?`<div class="note h-ambar">${esc(DESK.err)}</div>`:""}
    <h3 style="font-size:15px;margin:4px 0 0">Conflictos (${DESK.conflicts.length})</h3>${cf?`<div class="panel list">${cf}</div>`:'<p class="muted" style="margin:0;font-size:13px">Ninguno. Si dos personas cambian lo mismo a la vez, la segunda verá aquí su versión para aplicarla o descartarla.</p>'}
    ${cp?`<h3 style="font-size:15px;margin:4px 0 0">Copias en conflicto de OneDrive</h3><p class="muted" style="margin:0;font-size:12px">OneDrive creó estos ficheros al sincronizar cambios simultáneos. Vértice no los usa; revísalos y bórralos desde el Explorador o el Finder.</p><div class="panel list">${cp}</div>`:""}
    ${UI.deskDiag?`<label class="f" for="dk-diag">Diagnóstico (cópialo y envíalo a soporte)<textarea class="inp mono" id="dk-diag" rows="8" readonly>${esc(UI.deskDiag)}</textarea></label><div class="toolbar"><button class="btn sm" data-accion="deskDiagCopy()">Copiar diagnóstico</button></div>`:""}
    <div class="toolbar"><button class="btn sm" data-accion="deskSondearAhora()">Comprobar ahora</button><button class="btn sm" data-accion="deskDiag()">Diagnóstico</button><a class="btn sm" href="../../inicio.html?elegir">Cambiar de proyecto…</a></div>${DESK.migrado?`<p class="muted" style="margin:0;font-size:12px">Datos copiados a la carpeta desde ${esc(DESK.migrado)} al abrirla por primera vez.</p>`:""}</div>`;}

/* ---- Descargas en escritorio: diálogo Guardar como ---- */
export async function deskSave(name,data){
  const dlg=window.__TAURI__&&window.__TAURI__.dialog; if(!dlg) return false;
  const p=await dlg.save({defaultPath:name,title:"Guardar"}); if(!p) return true;
  if(typeof data==="string") await deskIO.write(String(p),data);
  else { const buf=data instanceof Blob?new Uint8Array(await data.arrayBuffer()):data instanceof ArrayBuffer?new Uint8Array(data):data; let s=""; for(let i=0;i<buf.length;i+=32768) s+=String.fromCharCode.apply(null,buf.subarray(i,i+32768)); await deskIO.writeB64(String(p),btoa(s)); }
  toast("Guardado en "+String(p).split(/[\\/]/).pop()); return true;
}

/* ---- Diagnóstico de la carpeta ---- */
export function deskErrText(e){const m=String(e&&e.message||e);
  if(/not permitted|os error 1\b|denied|os error 13|os error 5\b/i.test(m)) return "Vértice no tiene permiso para leer la carpeta. "+(IS_WIN?"Comprueba que OneDrive ha descargado la biblioteca.":"En macOS: Ajustes del Sistema › Privacidad y seguridad › Archivos y carpetas (o Acceso total al disco) › activa Vértice, y vuelve a abrir la app.")+" ("+m+")";
  return m;}
export const sepJoin=(a,b)=>a.replace(/[\\/]+$/,"")+"/"+b;
export const hasData=async dir=>{const l=await deskListar(sepJoin(dir,"vertice/proyectos")); return !!(l&&l.length);};
/* Si el usuario eligió la carpeta "vertice" de dentro, o la biblioteca está un nivel por encima o por debajo, usa la que tiene datos. */
export async function deskFixRoot(root){
  const name=root.replace(/[\\/]+$/,"").split(/[\\/]/).pop(), parent=root.replace(/[\\/]+$/,"").replace(/[\\/][^\\/]*$/,"");
  if(name.toLowerCase()==="vertice"&&parent&&(await hasData(parent)||!(await hasData(root)))) { if(((await deskListar(sepJoin(root,"proyectos")))||[]).length||await hasData(parent)) return parent; }
  if(await hasData(root)) return root;
  if(parent&&await hasData(parent)) return parent;
  for(const e of ((await deskListar(root))||[]).filter(x=>x.d&&!x.n.startsWith(".")).slice(0,50)) if(await hasData(sepJoin(root,e.n))) return sepJoin(root,e.n);
  return root;
}
export async function deskDiag(){
  const io=VINC.io, out={version:"modular",modo:DESK.on?"escritorio":"navegador",so:navigator.userAgent,carpeta:DESK.root,datos:DESK.db?DESK.db.base:"",usuario:DESK.who,error:DESK.err||"",ultimaLectura:DESK.db&&DESK.db.estado.ultimaLectura?DESK.db.estado.ultimaLectura.toISOString():"",proyectosEnMemoria:DB.proyectos.length};
  try{out.contenidoCarpeta=(await io.listar(DESK.root)).map(e=>e.n+(e.d?"/":"")).slice(0,40);}catch(e){out.contenidoCarpeta="ERROR: "+deskErrText(e);}
  try{const ps=await io.listar(sepJoin(DESK.root,"vertice/proyectos")); out.ficherosProyectos=ps.map(e=>e.n+(e.d?"/":""));
    for(const e of ps.filter(x=>x.d).slice(0,5)){ try{out["proyecto "+e.n]=(await io.listar(sepJoin(DESK.root,"vertice/proyectos/"+e.n))).map(x=>x.n);}catch(er){out["proyecto "+e.n]="ERROR: "+deskErrText(er);} }
    const meta=ps.find(x=>!x.d); if(meta){ try{const l=await io.leer(sepJoin(DESK.root,"vertice/proyectos/"+meta.n)), t=l?l.texto:null; out.lecturaDePrueba=t==null?"no existe":(t.length+" caracteres, "+(()=>{try{const j=JSON.parse(t); return "k="+j.k+" v="+j.v;}catch(e){return "JSON no válido";}})());}catch(er){out.lecturaDePrueba="ERROR: "+deskErrText(er);} }
  }catch(e){out.ficherosProyectos="ERROR: "+deskErrText(e);}
  UI.deskDiag=JSON.stringify(out,null,1); renderModal();
}
export function deskDiagCopy(){try{navigator.clipboard.writeText(UI.deskDiag||""); toast("Diagnóstico copiado.");}catch(e){toast("Selecciona el texto y cópialo.");}}
