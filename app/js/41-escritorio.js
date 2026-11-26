"use strict";
/* ---------- App de escritorio (Tauri 2): base de datos en una carpeta compartida ----------
   La carpeta es una biblioteca de SharePoint sincronizada en el equipo (OneDrive). Se emula la base de datos
   del artefacto (doc/collection/onSnapshot) con un JSON por documento:
     <carpeta>/vertice/proyectos/<id>.json              metadatos del proyecto
     <carpeta>/vertice/proyectos/<id>/<colección>/<id>.json
   Cada fichero es un sobre {k, v, por, ts, d}: k = ruta lógica, v = versión. Antes de escribir se compara la versión
   con la última leída: si otro usuario cambió el mismo documento, no se sobrescribe; se guarda la versión propia en
   <carpeta>/vertice/conflictos/ y se avisa. Los cambios de otros se detectan sondeando la carpeta cada pocos segundos. */
const DESK={on:!!(window.__TAURI__&&window.__TAURI__.core),root:"",who:"",client:"",pollMs:3000,conflicts:[],copies:[],lastScan:null,err:""};
const IS_WIN=/Windows/i.test(navigator.userAgent);

/* Operaciones de fichero: comandos Rust de src-tauri (las pruebas los sustituyen por window.__DESK_IO). */
const deskIO={
  call(cmd,args){ if(window.__DESK_IO) return window.__DESK_IO(cmd,args); return window.__TAURI__.core.invoke(cmd,args); },
  scan:dir=>deskIO.call("scan_dir",{path:dir}),          // → [{n:nombre, m:mtime ms, d:esDirectorio}]
  read:p=>deskIO.call("read_text",{path:p}),             // → texto o null
  write:(p,t)=>deskIO.call("write_text",{path:p,text:t}),// escritura atómica (temporal + renombrar)
  writeB64:(p,b)=>deskIO.call("write_b64",{path:p,data:b}),
  remove:p=>deskIO.call("remove_file",{path:p}),         // borra y, si queda vacía, la carpeta padre
  exists:p=>deskIO.call("path_exists",{path:p}),
};
const fname=id=>String(id).replace(/:/g,"~3a")+".json";
const unfname=n=>n.slice(0,-5).replace(/~3a/g,":");

function FolderDB(root){
  const base=root.replace(/[\\/]+$/,"")+"/vertice";
  const seen=new Map();            // ruta lógica → versión en la que se basa el estado local
  const subs=new Map();            // colección → {cbs:[], known:Map(nombre→{m,v,j,d})}
  const fileOf=p=>{const a=p.split("/"); const last=a.pop(); return base+"/"+(a.length?a.join("/")+"/":"")+fname(last);};
  const dirOf=c=>base+"/"+c;
  const pending=p=>typeof SYNC!=="undefined"&&SYNC.q&&SYNC.q.has(p);
  async function readEnv(file){const t=await deskIO.read(file); if(t==null) return null; try{return JSON.parse(t);}catch(e){return {corrupto:true};}}
  async function conflict(p,mine,theirs,accion){
    const ts=new Date().toISOString(), id=ts.replace(/[:.]/g,"-")+"-"+DESK.client;
    const rec={k:p,accion,por:DESK.who,ts,mia:mine,suya:theirs?theirs.d:null,suyaPor:theirs?theirs.por:"",suyaTs:theirs?theirs.ts:""};
    try{await deskIO.write(base+"/conflictos/"+id+".json",JSON.stringify(rec,null,1));}catch(e){}
    DESK.conflicts.unshift(Object.assign({id},rec)); deskConflictToast(rec);
  }
  async function scanColl(c){
    let list; try{list=await deskIO.scan(dirOf(c));}catch(e){DESK.err=deskErrText(e); DESK.scanErr=true; setSt(); throw e;}
    return list.filter(e=>!e.d&&e.n.endsWith(".json")&&!e.n.startsWith("."));
  }
  async function readDocs(c,known,changes){
    const files=await scanColl(c), now=new Set();
    for(const e of files){
      const id=unfname(e.n), p=c+"/"+id; now.add(e.n);
      const k=known&&known.get(e.n); if(k&&k.m===e.m) continue;
      const env=await readEnv(dirOf(c)+"/"+e.n); if(!env) continue;
      if(env.corrupto||env.k!==p){ /* copia en conflicto de OneDrive (otro nombre, misma ruta lógica) o fichero dañado */
        if(!DESK.copies.some(x=>x.file===dirOf(c)+"/"+e.n)) DESK.copies.push({file:dirOf(c)+"/"+e.n,k:env.k||"(dañado)",por:env.por||"",ts:env.ts||""}); continue; }
      if(pending(p)) continue;
      const j=stable(env.d); if(k&&k.j===j){k.m=e.m; k.v=env.v; seen.set(p,env.v); continue;}
      if(known) known.set(e.n,{m:e.m,v:env.v,j,d:env.d}); seen.set(p,env.v);
      if(changes) changes.push({type:k?"modified":"added",doc:mkDoc(id,env.d)});
    }
    if(known) [...known.keys()].forEach(n=>{ if(!now.has(n)){const id=unfname(n), p=c+"/"+id; if(pending(p)) return; const k=known.get(n); known.delete(n); seen.delete(p); if(changes) changes.push({type:"removed",doc:mkDoc(id,k.d)});}});
    return files;
  }
  const mkDoc=(id,d)=>({id,exists:d!=null,data:()=>d==null?undefined:JSON.parse(JSON.stringify(d))});
  const snapOf=(sub,changes)=>({docs:[...sub.known.entries()].map(([n,k])=>mkDoc(unfname(n),k.d)),docChanges:()=>changes,metadata:{fromCache:false}});
  async function poll(c){const sub=subs.get(c); if(!sub||sub.busy) return; sub.busy=true;
    try{const ch=[]; await readDocs(c,sub.known,ch); DESK.lastScan=new Date(); const rec=!!sub.failed; sub.failed=false; if(DESK.scanErr){DESK.scanErr=false; DESK.err=""; setSt();}
      if(ch.length||!sub.first||rec){sub.first=true; const s=snapOf(sub,ch); sub.cbs.slice().forEach(x=>{try{x.cb(s);}catch(e){console.error(e);}});}}
    catch(e){DESK.err=deskErrText(e); sub.failed=true; sub.cbs.forEach(x=>x.err&&x.err({code:"unavailable"}));}
    sub.busy=false;}
  let timer=null; const tick=async()=>{for(const c of [...subs.keys()]) await poll(c); timer=setTimeout(tick,DESK.pollMs);};
  return {
    base,
    pollNow:async()=>{for(const c of [...subs.keys()]) await poll(c);},
    doc(p){const file=fileOf(p); return {
      async get(){const env=await readEnv(file); if(env&&!env.corrupto&&env.k===p){seen.set(p,env.v); return mkDoc(p.split("/").pop(),env.d);} return mkDoc(p.split("/").pop(),null);},
      async set(data){const cur=await readEnv(file), j=stable(data);
        if(cur&&!cur.corrupto&&stable(cur.d)===j){seen.set(p,cur.v); return;}
        const base0=seen.get(p); const curV=cur&&!cur.corrupto?cur.v:0;
        if(cur&&!cur.corrupto&&curV!==base0){ await conflict(p,data,cur,"guardar"); return; }
        const env={k:p,v:curV+1,por:DESK.who,ts:new Date().toISOString(),d:data};
        await deskIO.write(file,JSON.stringify(env)); seen.set(p,env.v);
        const c=p.split("/").slice(0,-1).join("/"); if(subs.has(c)) setTimeout(()=>poll(c),30);},
      async delete(){const cur=await readEnv(file); if(!cur){seen.delete(p); return;}
        if(!cur.corrupto&&seen.has(p)&&cur.v!==seen.get(p)){ await conflict(p,null,cur,"borrar"); return; }
        await deskIO.remove(file); seen.delete(p);
        const c=p.split("/").slice(0,-1).join("/"), sub=subs.get(c); if(sub) sub.known.delete(fname(p.split("/").pop()));}
    };},
    collection(c){return {
      async get(){const tmp=new Map(); await readDocs(c,tmp,null); return {docs:[...tmp.entries()].map(([n,k])=>mkDoc(unfname(n),k.d))};},
      onSnapshot(cb,err){let sub=subs.get(c); if(!sub){sub={cbs:[],known:new Map(),first:false}; subs.set(c,sub);} const x={cb,err}; sub.cbs.push(x);
        if(sub.first){const s=snapOf(sub,[...sub.known.entries()].map(([n,k])=>({type:"added",doc:mkDoc(unfname(n),k.d)}))); setTimeout(()=>cb(s),0);} else setTimeout(()=>poll(c),0);
        if(!timer) timer=setTimeout(tick,DESK.pollMs);
        return ()=>{const i=sub.cbs.indexOf(x); if(i>=0) sub.cbs.splice(i,1); if(!sub.cbs.length) subs.delete(c);};}
    };},
  };
}

/* ---- Conexión ---- */
const DESK_KEY="vertice-escritorio";
function deskCfg(){try{return JSON.parse(localStorage.getItem(DESK_KEY)||"{}");}catch(e){return {};}}
function deskSaveCfg(o){try{localStorage.setItem(DESK_KEY,JSON.stringify(Object.assign(deskCfg(),o)));}catch(e){}}
async function connectFolder(){
  const c=deskCfg(); DESK.client=c.client||("pc"+Math.random().toString(36).slice(2,8)); if(!c.client) deskSaveCfg({client:DESK.client});
  /* El usuario es siempre la cuenta de la sesión de Windows (DOMINIO\usuario): no se escribe a mano. */
  try{const id=await window.__TAURI__.core.invoke("identidad"); if(id&&id.cuenta&&c.who!==id.cuenta){c.who=id.cuenta; deskSaveCfg({who:c.who});}}catch(e){}
  /* Un proyecto de V&V por carpeta de proyecto: los datos de V&V van en <proyecto>/vv. */
  {const P0=await deskProyecto(); if(P0){const r=sepJoin(P0,"vv"); if(c.root!==r){c.root=r; deskSaveCfg({root:r});}}}
  if(!c.root||!c.who){ const P=await deskProyecto(); if(P&&!UI.deskRoot) UI.deskRoot=sepJoin(P,"vv"); UI.deskWho=c.who||""; openModal("escritorio"); setSt(); return;}
  DESK.root=c.root; DESK.who=c.who;
  try{ const fixed=await deskFixRoot(c.root); if(fixed&&fixed!==c.root){ deskSaveCfg({root:fixed}); DESK.root=c.root=fixed; toast("Se usa la carpeta "+fixed.split(/[\\/]/).pop()+", que es la que contiene los datos de Vértice."); } }catch(e){}
  try{ if(!await deskIO.exists(c.root)) throw new Error("no existe"); }catch(e){ DESK.err=`No se encuentra la carpeta ${c.root}. Comprueba que OneDrive está sincronizando la biblioteca.`; openModal("escritorio"); setSt(); return; }
  const db=FolderDB(c.root); DESK.db=db;
  SYNC.user={id:async()=>"pc:"+DESK.who,profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:String(i).replace(/^pc:/,"")}]))};
  await useDB(db,"pc:"+DESK.who);
  try{const old=await db.collection("conflictos").get(); DESK.conflicts=old.docs.map(d=>Object.assign({id:d.id},d.data())).filter(x=>x&&x.k).sort((a,b)=>a.ts<b.ts?1:-1);}catch(e){}
}
/* Carpeta del proyecto elegida en el perfil Requisitos: los datos de V&V van en su subcarpeta vv/. */
async function deskProyecto(){try{const inv=window.__TAURI__.core.invoke, d=await inv("dir_local"), l=await inv("leer",{path:d+"/config.json"}); return l?(JSON.parse(l.texto).carpeta||""):"";}catch(e){return "";}}
async function deskPickFolder(){
  try{const dlg=window.__TAURI__&&window.__TAURI__.dialog; const r=dlg?await dlg.open({directory:true,multiple:false,title:"Carpeta sincronizada de SharePoint"}):prompt("Ruta de la carpeta");
    if(r){UI.deskRoot=String(r); renderModal();}}catch(e){toast("No se pudo abrir el selector: "+(e&&e.message||e));}}
async function deskConnect(){
  const root=(UI.deskRoot||deskCfg().root||"").trim(), who=(document.getElementById("dk-who")||{}).value||"";
  if(!root){toast("Elige la carpeta sincronizada."); return;} if(!who.trim()){toast("No se ha podido leer tu cuenta de Windows: vuelve a abrir Vértice."); return;}
  deskSaveCfg({root,who:who.trim()}); DESK.err=""; closeModal(); await connectFolder(); renderAll();
}
function deskDialog(){const c=deskCfg(), root=UI.deskRoot||c.root||"";
  return `<p class="muted" style="margin:0 0 10px;font-size:13px">Vértice guarda los proyectos en una biblioteca de SharePoint sincronizada en este equipo. En SharePoint, abre la biblioteca y pulsa <b>Sincronizar</b> (o «Agregar acceso directo a Mis archivos»); después elige aquí esa carpeta. Todos los usuarios deben elegir la misma biblioteca. Si el proyecto ya tiene carpeta en el perfil Requisitos, usa su subcarpeta <span class="mono">vv</span> (se propone abajo): así Requisitos, usuarios, V&amp;V y mensajes comparten la carpeta del proyecto.</p>
  ${DESK.err?`<div class="note h-ambar">${esc(DESK.err)}</div>`:""}
  <div class="stack"><label class="f">Carpeta compartida<div class="toolbar"><input class="inp mono" id="dk-root" value="${esc(root)}" readonly style="flex:1;min-width:0"><button class="btn" onclick="deskPickFolder()">Elegir…</button></div></label>
  <label class="f" for="dk-who">Tu usuario (la cuenta de tu sesión de Windows; aparece en el historial de cambios)<input class="inp mono" id="dk-who" value="${esc(c.who||UI.deskWho||"")}" readonly></label></div>
  <div class="toolbar" style="margin-top:12px"><button class="btn primary" onclick="deskConnect()">Conectar</button>${c.root&&c.who?'<button class="btn" onclick="closeModal()">Cancelar</button>':""}</div>`;}

/* ---- Conflictos ---- */
function deskConflictToast(r){toast(`Otro usuario${r.suyaPor?" ("+r.suyaPor+")":""} cambió ${deskLabel(r.k)} antes que tú. Se conserva su versión; la tuya está en Conflictos.`); setSt();}
function deskLabel(k){const a=String(k).split("/"); const col={requisitos:"el requisito",ensayos:"la actividad",ejecuciones:"la ejecución",firmantes:"el firmante",ncs:"la NC",eventos:"el registro de auditoría",copias:"una copia"}[a[2]]; return col?`${col} ${a[3]}`:"los datos del proyecto";}
async function deskApplyMine(id){const r=DESK.conflicts.find(x=>x.id===id); if(!r) return;
  if(!await askConfirm({titulo:"Aplicar tu versión",html:`Tu versión de ${esc(deskLabel(r.k))} sustituirá a la actual. Antes se guarda una copia de seguridad del proyecto.`,accion:"Aplicar",peligro:false})) return;
  const a=r.k.split("/"), pid=a[1], P=DB.proyectos.find(x=>encId(x.id)===pid); if(!P){toast("El proyecto ya no existe."); return;}
  backupProject(P,"Antes de aplicar una versión en conflicto");
  if(a.length===2){ if(r.mia) META_KEYS.forEach(k=>{if(k in r.mia) P[k]=r.mia[k];}); }
  else if(COLLS.includes(a[2])){ const arr=P[a[2]]=P[a[2]]||[]; const i=arr.findIndex(x=>encId(x.id)===a[3]); if(r.mia){const o=JSON.parse(JSON.stringify(r.mia)); delete o.orden; if(i>=0) arr[i]=o; else arr.push(o);} else if(i>=0) arr.splice(i,1); }
  await deskDismiss(id,true); markDirty(); if(P===S) persist(); else syncProject(P); renderAll(); renderModal(); toast("Versión aplicada.");}
async function deskDismiss(id,quiet){const i=DESK.conflicts.findIndex(x=>x.id===id); if(i<0) return; try{await deskIO.remove(DESK.db.base+"/conflictos/"+fname(id));}catch(e){} DESK.conflicts.splice(i,1); if(!quiet){renderModal(); setSt();}}
function deskPanel(){ if(!DESK.on) return "";
  const cf=DESK.conflicts.map(r=>`<div class="row" style="cursor:default;display:block"><b>${esc(deskLabel(r.k))}</b> <span class="muted" style="font-size:12px">· ${esc(r.accion==="borrar"?"intentaste borrarlo":"tu cambio")} ${esc(fmtFecha(r.ts))}${r.suyaPor?` · versión vigente de ${esc(r.suyaPor)}`:""}</span>
    <div class="toolbar" style="margin-top:6px"><button class="btn sm" onclick="deskApplyMine('${esc(r.id)}')">${r.mia?"Aplicar mi versión":"Borrarlo igualmente"}</button><button class="btn sm" onclick="deskDismiss('${esc(r.id)}')">Descartar la mía</button></div></div>`).join("");
  const cp=DESK.copies.map(x=>`<div class="row" style="cursor:default"><span class="mono" style="font-size:12px">${esc(x.file.split(/[\\/]/).slice(-3).join("/"))}</span><span class="muted" style="font-size:12px">copia de OneDrive de ${esc(deskLabel(x.k))}</span></div>`).join("");
  return `<div class="panel p stack" id="desk-panel"><h2 style="font-size:17px">Carpeta compartida (SharePoint)</h2>
    <dl class="meta"><dt>Carpeta</dt><dd class="mono" style="word-break:break-all">${esc(DESK.root||"—")}</dd><dt>Datos en</dt><dd class="mono" style="word-break:break-all">${esc(DESK.db?DESK.db.base:"—")}</dd><dt>Proyectos</dt><dd>${DB.proyectos.length}</dd><dt>Usuario</dt><dd>${esc(DESK.who||"—")}</dd>
    <dt>Última lectura</dt><dd>${DESK.lastScan?fmtHora(DESK.lastScan):"—"} · se comprueba cada ${DESK.pollMs/1000} s</dd></dl>
    ${DESK.err?`<div class="note h-ambar">${esc(DESK.err)}</div>`:""}
    <h3 style="font-size:15px;margin:4px 0 0">Conflictos (${DESK.conflicts.length})</h3>${cf?`<div class="panel list">${cf}</div>`:'<p class="muted" style="margin:0;font-size:13px">Ninguno. Si dos personas cambian lo mismo a la vez, la segunda verá aquí su versión para aplicarla o descartarla.</p>'}
    ${cp?`<h3 style="font-size:15px;margin:4px 0 0">Copias en conflicto de OneDrive</h3><p class="muted" style="margin:0;font-size:12px">OneDrive creó estos ficheros al sincronizar cambios simultáneos. Vértice no los usa; revísalos y bórralos desde el Explorador o el Finder.</p><div class="panel list">${cp}</div>`:""}
    ${UI.deskDiag?`<label class="f" for="dk-diag">Diagnóstico (cópialo y envíalo a soporte)<textarea class="inp mono" id="dk-diag" rows="8" readonly>${esc(UI.deskDiag)}</textarea></label><div class="toolbar"><button class="btn sm" onclick="deskDiagCopy()">Copiar diagnóstico</button></div>`:""}
    <div class="toolbar"><button class="btn sm" onclick="DESK.db&&DESK.db.pollNow().then(()=>renderModal())">Comprobar ahora</button><button class="btn sm" onclick="deskDiag()">Diagnóstico</button><button class="btn sm" onclick="openModal('escritorio')">Cambiar carpeta o usuario…</button></div></div>`;}

/* ---- Descargas en escritorio: diálogo Guardar como ---- */
async function deskSave(name,data){
  const dlg=window.__TAURI__&&window.__TAURI__.dialog; if(!dlg) return false;
  const p=await dlg.save({defaultPath:name,title:"Guardar"}); if(!p) return true;
  if(typeof data==="string") await deskIO.write(String(p),data);
  else { const buf=data instanceof Blob?new Uint8Array(await data.arrayBuffer()):data instanceof ArrayBuffer?new Uint8Array(data):data; let s=""; for(let i=0;i<buf.length;i+=32768) s+=String.fromCharCode.apply(null,buf.subarray(i,i+32768)); await deskIO.writeB64(String(p),btoa(s)); }
  toast("Guardado en "+String(p).split(/[\\/]/).pop()); return true;
}

/* ---- Diagnóstico de la carpeta ---- */
function deskErrText(e){const m=String(e&&e.message||e);
  if(/not permitted|os error 1\b|denied|os error 13|os error 5\b/i.test(m)) return "Vértice no tiene permiso para leer la carpeta. "+(IS_WIN?"Comprueba que OneDrive ha descargado la biblioteca.":"En macOS: Ajustes del Sistema › Privacidad y seguridad › Archivos y carpetas (o Acceso total al disco) › activa Vértice, y vuelve a abrir la app.")+" ("+m+")";
  return m;}
const sepJoin=(a,b)=>a.replace(/[\\/]+$/,"")+"/"+b;
const hasData=async dir=>{try{return (await deskIO.scan(sepJoin(dir,"vertice/proyectos"))).length>0;}catch(e){return false;}};
/* Si el usuario eligió la carpeta "vertice" de dentro, o la biblioteca está un nivel por encima o por debajo, usa la que tiene datos. */
async function deskFixRoot(root){
  const name=root.replace(/[\\/]+$/,"").split(/[\\/]/).pop(), parent=root.replace(/[\\/]+$/,"").replace(/[\\/][^\\/]*$/,"");
  if(name.toLowerCase()==="vertice"&&parent&&(await hasData(parent)||!(await hasData(root)))) { try{ if((await deskIO.scan(sepJoin(root,"proyectos"))).length||await hasData(parent)) return parent; }catch(e){} }
  if(await hasData(root)) return root;
  if(parent&&await hasData(parent)) return parent;
  try{ for(const e of (await deskIO.scan(root)).filter(x=>x.d&&!x.n.startsWith(".")).slice(0,50)) if(await hasData(sepJoin(root,e.n))) return sepJoin(root,e.n); }catch(e){}
  return root;
}
async function deskDiag(){
  const out={version:"1.6.0",so:navigator.userAgent,carpeta:DESK.root,datos:DESK.db?DESK.db.base:"",usuario:DESK.who,error:DESK.err||"",ultimaLectura:DESK.lastScan?DESK.lastScan.toISOString():"",proyectosEnMemoria:DB.proyectos.length};
  try{out.contenidoCarpeta=(await deskIO.scan(DESK.root)).map(e=>e.n+(e.d?"/":"")).slice(0,40);}catch(e){out.contenidoCarpeta="ERROR: "+deskErrText(e);}
  try{const ps=await deskIO.scan(sepJoin(DESK.root,"vertice/proyectos")); out.ficherosProyectos=ps.map(e=>e.n+(e.d?"/":""));
    for(const e of ps.filter(x=>x.d).slice(0,5)){ try{out["proyecto "+e.n]=(await deskIO.scan(sepJoin(DESK.root,"vertice/proyectos/"+e.n))).map(x=>x.n);}catch(er){out["proyecto "+e.n]="ERROR: "+deskErrText(er);} }
    const meta=ps.find(x=>!x.d); if(meta){ try{const t=await deskIO.read(sepJoin(DESK.root,"vertice/proyectos/"+meta.n)); out.lecturaDePrueba=t==null?"no existe":(t.length+" caracteres, "+(()=>{try{const j=JSON.parse(t); return "k="+j.k+" v="+j.v;}catch(e){return "JSON no válido";}})());}catch(er){out.lecturaDePrueba="ERROR: "+deskErrText(er);} }
  }catch(e){out.ficherosProyectos="ERROR: "+deskErrText(e);}
  UI.deskDiag=JSON.stringify(out,null,1); renderModal();
}
function deskDiagCopy(){try{navigator.clipboard.writeText(UI.deskDiag||""); toast("Diagnóstico copiado.");}catch(e){toast("Selecciona el texto y cópialo.");}}
