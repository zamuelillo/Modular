import { exponer } from './global.js';
import * as __este from './09-gestion.js';
import {
  DB, S, UI, persist, // 02-estado.js
  chip, esc, fdt, pl, tutBlock, // 03-utilidades.js
  backupProject, // 06-copias.js
  renderAll, // 10-render.js
  switchProject, // 19-proyecto.js
  critDialog, importDialog, // 26-importacion.js
  curAuthor, toast, // 30-cripto.js
  saveFile, // 35-exportacion.js
  zipDialog, // 36-informes.js
  chkDialog, // 37-configuracion.js
  persPanel, // 38-persistencia.js
  deskDialog, deskPanel, // 41-escritorio.js
  COLLS, SYNC, loadFull, projBase, syncProject, // 40-sync.js
  bandejaDialog, identidadDialog, pedirCambioDialog, vinculoDialog, // 42-vinculo.js
} from './vv.js';
exponer(__este);
/* ---------- Gestión de proyectos y estado de la carpeta del proyecto ---------- */
export function openModal(kind){if(kind==="proyectos"&&tutBlock()) return;UI.modal=kind; renderModal(); clearInterval(UI.modalTimer); if(kind==="sync") UI.modalTimer=setInterval(()=>{if(UI.modal==="sync") renderModal(); else clearInterval(UI.modalTimer);},1000);}
export function closeModal(){UI.modal=null; clearInterval(UI.modalTimer); const r=document.getElementById("modalRoot"); if(r) r.innerHTML="";}
export function renderModal(){
  const r=document.getElementById("modalRoot"); if(!r) return; if(!UI.modal){r.innerHTML=""; return;}
  const M={sync:[syncDialog,"Estado de los datos de V&V"],proyectos:[projectsDialog,"Gestión de proyectos"],paquete:[zipDialog,"Paquete de evidencias (ZIP)"],escritorio:[deskDialog,"Carpeta del proyecto"],checklists:[chkDialog,"Importar checklists (CSV)"],importar:[importDialog,"Importar requisitos: diferencias"],criterios:[critDialog,"Importar criterios de requisitos"],vinculo:[vinculoDialog,"Vínculo con el perfil Requisitos"],bandeja:[bandejaDialog,"Bandeja: peticiones de Requisitos"],pedircambio:[pedirCambioDialog,"Pedir un cambio al perfil Requisitos"],identidad:[identidadDialog,"Tu usuario en el proyecto"]}[UI.modal]||[projectsDialog,"Gestión de proyectos"];
  const body=M[0](), title=M[1];
  const sc=r.querySelector(".mbody")?r.querySelector(".mbody").scrollTop:0;
  r.innerHTML=`<div class="docscrim" onclick="closeModal()"></div><div class="wiz modal" role="dialog" aria-label="${title}"><div class="dvbar"><b>${title}</b><button class="btn sm" onclick="closeModal()">Cerrar</button></div><div class="wbody mbody">${body}</div></div>`;
  const nb=r.querySelector(".mbody"); if(nb) nb.scrollTop=sc;
}
export const ago=t=>{if(!t) return "—"; const s=Math.round((Date.now()-new Date(t).getTime())/1000); return s<60?`hace ${s} s`:s<3600?`hace ${Math.round(s/60)} min`:fdt(t);};

/* Estado real de la sincronización */
export function syncDialog(){
  if(SYNC.mode!=="db"){
    return `<div class="note h-gris"><b>Guardado en este equipo.</b> No hay un proyecto activo con carpeta: elígelo en la pantalla inicial. Los cambios se guardan en la base de datos local del navegador (IndexedDB) y, si vinculas una carpeta, también en disco; no los ve nadie más.</div>
      <dl class="meta"><dt>Proyectos locales</dt><dd>${DB.proyectos.length}</dd><dt>Tamaño aproximado</dt><dd>${Math.round(JSON.stringify(DB).length/1024)} KB</dd><dt>Descargas</dt><dd>${SYNC.downloads?"Disponibles":"Del navegador"}</dd></dl>${persPanel()}`;}
  const base=S.id!=="__loading"?projBase(S):null, pend=[...SYNC.q.entries()];
  const groups={}; pend.forEach(([p,op])=>{const parts=p.split("/"); const proj=parts[1]; const coll=parts[2]||"datos generales"; const k=(proj===(base||"").split("/")[1]?"":"otro proyecto · ")+coll+(op.del?" (borrar)":""); groups[k]=(groups[k]||0)+1;});
  const synced=base?Object.keys(SYNC.sent).filter(p=>p===base||p.startsWith(base+"/")).length:0;
  const counts=base?COLLS.map(k=>`${k}: ${(S[k]||[]).length}${SYNC.loaded[k]?" ✓":SYNC.loading?" (cargando)":""}`).join(" · "):"—";
  let st,h; if(SYNC.err){st=SYNC.err; h="rojo";} else if(SYNC.loading){st="Cargando el proyecto desde la carpeta"; h="azul";} else if(SYNC.busy||pend.length||SYNC.timer){st=`Guardando: ${pl(pend.length,"documento","documentos")} pendientes`; h="azul";} else {st="Sincronizado: todos los cambios están guardados"; h="verde";}
  const log=(SYNC.log||[]).slice(-15).reverse();
  return `<div class="note h-${h}"><b>${esc(st)}</b></div>
    <dl class="meta"><dt>Modo</dt><dd>Base de datos compartida (documentos JSON del artefacto)</dd>
      <dt>Proyecto activo</dt><dd>${esc(S.proyecto.nombre)} <span class="mono muted" style="font-size:11.5px">${esc(S.id)}</span></dd>
      <dt>Contenido cargado</dt><dd>${esc(counts)}</dd>
      <dt>Documentos sincronizados</dt><dd>${synced}</dd>
      <dt>Pendientes de guardar</dt><dd>${pend.length?Object.entries(groups).map(([k,n])=>`${esc(k)}: ${n}`).join(" · "):"Ninguno"}${SYNC.busy?" · escribiendo ahora":""}</dd>
      <dt>Último guardado correcto</dt><dd>${ago(SYNC.lastOk)}</dd>
      <dt>Último cambio recibido</dt><dd>${ago(SYNC.lastRemote)}</dd>
      ${liveRow()}
      <dt>Firmante en esta sesión</dt><dd>${SYNC.sessKey?esc(SYNC.sessKey.nombre):"Ninguno (cambios sin identificar en la auditoría)"}</dd>
      <dt>Descargas y adjuntos</dt><dd>${SYNC.downloads?"Descargas disponibles":"Descargas no disponibles"} · ${SYNC.assets?"adjuntos disponibles":"adjuntos no disponibles (requiere permiso de colaborador o editor)"}</dd>
      ${SYNC.deleting&&SYNC.deleting.size?`<dt>Eliminando</dt><dd>${[...SYNC.deleting].map(esc).join(", ")}</dd>`:""}</dl>
    <div class="toolbar"><button class="btn sm" onclick="SYNC.err='';syncProject(S);drain();renderModal()">Reintentar guardado</button><button class="btn sm" onclick="listenProject(S);renderModal()">Volver a cargar desde la base de datos</button></div>
    <div class="sec"><h3>Últimas operaciones</h3>${log.length?`<div class="panel list">${log.map(x=>`<div class="row" style="cursor:default"><span class="rowname"><span class="mono muted" style="font-size:11.5px">${fdt(x.t)}</span><span class="mono" style="font-size:12px">${esc(x.op)} ${esc(x.p)}</span></span>${x.ok?chip("verde","Correcto"):chip("rojo",x.code||"Error")}</div>`).join("")}</div>`:'<p class="muted" style="margin:0">Sin operaciones en esta sesión.</p>'}</div>${typeof deskPanel==="function"?deskPanel():""}${persPanel()}`;
}
export function syncLog(op,p,ok,code){SYNC.log=SYNC.log||[]; SYNC.log.push({t:new Date().toISOString(),op,p:p.replace(/^proyectos\/[^/]+\/?/,"")||"datos generales",ok,code}); if(SYNC.log.length>60) SYNC.log.shift(); if(ok) SYNC.lastOk=new Date().toISOString();}

/* Gestión de proyectos: abrir, duplicar, copiar, descargar, archivar y eliminar */
export const projCounts=P=>P._partial?null:{r:(P.requisitos||[]).length,a:(P.ensayos||[]).length,e:(P.ejecuciones||[]).length};
export async function ensureFull(P){if(SYNC.mode==="db"&&P._partial){await loadFull(P);} return P;}
export async function projBackup(pid){const P=DB.proyectos.find(x=>x.id===pid); if(!P) return; UI.pmBusy=pid; renderModal(); await ensureFull(P); backupProject(P,"Copia manual desde la gestión de proyectos"); UI.pmBusy=null; toast(`Copia de «${P.proyecto.nombre}» creada.`); renderModal();}
export async function projDownload(pid){const P=DB.proyectos.find(x=>x.id===pid); if(!P) return; UI.pmBusy=pid; renderModal(); await ensureFull(P); UI.pmBusy=null; renderModal();
  const data=JSON.parse(JSON.stringify(P)); delete data._partial; delete data._loadingFull; saveFile(`Proyecto-${(P.proyecto.nombre||"proyecto").replace(/[^A-Za-z0-9]+/g,"_")}-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(data,null,1));}
export async function projSize(pid){const P=DB.proyectos.find(x=>x.id===pid); if(!P) return; UI.pmBusy=pid; renderModal(); await ensureFull(P); UI.pmBusy=null; renderModal();}
export function projOpen(pid){const i=DB.proyectos.findIndex(x=>x.id===pid); if(i<0) return; closeModal(); switchProject(i);}
export function projArchive(pid,on){const P=DB.proyectos.find(x=>x.id===pid); if(!P) return;
  if(on&&P===S){const other=DB.proyectos.find(x=>x!==P&&!x.archivado); if(!other){toast("No se puede archivar el único proyecto activo."); return;}}
  P.archivado=on?{fecha:new Date().toISOString(),por:curAuthor()}:null; if(!on) delete P.archivado;
  if(SYNC.mode==="db") syncProject(P); else persist();
  if(on&&P===S){projOpen(DB.proyectos.find(x=>x!==P&&!x.archivado).id); openModal("proyectos");} else renderAll();
  toast(on?`«${P.proyecto.nombre}» archivado.`:`«${P.proyecto.nombre}» vuelve a estar activo.`);}
export async function projDelete(pid){
  const P=DB.proyectos.find(x=>x.id===pid); if(!P) return;
  if(DB.proyectos.length<2){toast("No se puede eliminar el único proyecto."); return;}
  const c=projCounts(P);
  if(!await askConfirm({titulo:`Eliminar el proyecto «${P.proyecto.nombre}»`,html:`Se borrará el proyecto completo${SYNC.mode==="db"?" de la carpeta del proyecto, para todos los usuarios, incluidas sus copias automáticas":""}: ${c?`${pl(c.r,"requisito")}, ${pl(c.a,"actividad","actividades")} y ${pl(c.e,"ejecución","ejecuciones")}`:"todo su contenido"}. No se puede deshacer. Si dudas, descárgalo antes en JSON o archívalo.`,escribir:P.proyecto.nombre})) return;
  if(P===S){const other=DB.proyectos.find(x=>x!==P&&!x.archivado)||DB.proyectos.find(x=>x!==P); projOpen(other.id); openModal("proyectos");}
  if(SYNC.mode!=="db"){backupProject(P,"Antes de eliminar el proyecto"); DB.proyectos=DB.proyectos.filter(x=>x!==P); DB.activo=DB.proyectos.indexOf(S); persist(); renderAll(); renderModal(); toast("Proyecto eliminado. Queda una copia en Datos › Copias automáticas."); return;}
  await deleteProjectDB(P);
}
/* Borrado en la base de datos: primero se cancelan las escrituras pendientes del proyecto, después
   desaparece de la lista (documento general) y por último se borran sus colecciones, con un repaso final. */
export async function deleteProjectDB(P){
  SYNC.deleting=SYNC.deleting||new Set(); SYNC.deleting.add(P.id); const base=projBase(P);
  [...SYNC.q.keys()].forEach(p=>{if(p===base||p.startsWith(base+"/")) SYNC.q.delete(p);});
  DB.proyectos=DB.proyectos.filter(x=>x!==P); DB.activo=Math.max(0,DB.proyectos.indexOf(S)); renderAll();
  UI.pmProg={pid:P.id,nombre:P.proyecto.nombre,done:0,total:0}; renderModal();
  const del=async p=>{try{await SYNC.db.doc(p).delete();}catch(e){} delete SYNC.sent[p]; UI.pmProg.done++; if(UI.pmProg.done%25===0) renderModal();};
  try{
    await del(base);
    for(let pass=0;pass<2;pass++){
      for(const k of [...COLLS,"eventos","copias"]){const snap=await SYNC.db.collection(base+"/"+k).get(); UI.pmProg.total+=snap.docs.length; renderModal();
        for(const d of snap.docs) await del(base+"/"+k+"/"+d.id);}
      const again=await SYNC.db.doc(base).get(); if(again.exists) await del(base);
      if(pass===0) await new Promise(r=>setTimeout(r,1500));
    }
    toast(`«${P.proyecto.nombre}» eliminado de la carpeta del proyecto.`);
  }catch(e){toast("No se pudo eliminar por completo: "+(e.code||e.message)+". Vuelve a intentarlo desde la gestión de proyectos.");}
  UI.pmProg=null; renderModal(); renderAll();
}
export function projectsDialog(){
  const showArch=!!UI.pmArch, list=DB.proyectos.filter(P=>showArch||!P.archivado), nArch=DB.proyectos.filter(P=>P.archivado).length;
  const rows=list.map(P=>{const c=projCounts(P), busy=UI.pmBusy===P.id, act=P===S, del=UI.pmDel===P.id;
    return `<div class="panel p stack" style="gap:6px;${act?"border-color:var(--accent)":""}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><span><b style="font-size:15px">${esc(P.proyecto.nombre)}</b> <span class="muted" style="font-size:12.5px">${esc(P.proyecto.fase||"")}</span></span><span class="toolbar">${act?chip("verde","Abierto"):""}${P.archivado?chip("gris","Archivado"):""}</span></div>
      <span class="muted" style="font-size:12.5px">${c?`${c.r} requisitos · ${c.a} actividades · ${c.e} ejecuciones`:`Tamaño sin cargar · <button class="btn sm" ${busy?"disabled":""} onclick="projSize('${esc(P.id)}')">Ver tamaño</button>`} · esquema ${P.schema||0}${P.archivado?` · archivado el ${fdt(P.archivado.fecha)}`:""} · <span class="mono">${esc(P.id)}</span></span>
      <div class="toolbar">${act||P.archivado?"":`<button class="btn sm primary" onclick="projOpen('${esc(P.id)}')">Abrir</button>`}
        <button class="btn sm" onclick="closeModal();wizOpen('dup');UI.wiz.src=DB.proyectos.findIndex(x=>x.id==='${esc(P.id)}');UI.wiz.nombre=DB.proyectos[UI.wiz.src].proyecto.nombre+' (copia)';renderAll()">Duplicar</button>
        <button class="btn sm" ${busy?"disabled":""} onclick="projBackup('${esc(P.id)}')">Copia de seguridad</button>
        <button class="btn sm" ${busy?"disabled":""} onclick="projDownload('${esc(P.id)}')">Descargar JSON</button>
        <button class="btn sm" onclick="projArchive('${esc(P.id)}',${P.archivado?"false":"true"})">${P.archivado?"Desarchivar":"Archivar"}</button>
        <button class="btn sm" onclick="projDelete('${esc(P.id)}')">${del?"Confirmar eliminación":"Eliminar"}</button></div>
      ${del?`<div class="note h-rojo">Se borrará el proyecto completo${SYNC.mode==="db"?" de la carpeta del proyecto, para todos los usuarios, incluidas sus copias automáticas. Si quieres conservarlo, descarga antes el JSON":""}. Escribe <b>${esc(P.proyecto.nombre)}</b> y pulsa «Confirmar eliminación».<input class="inp" id="pm-confirm-${esc(P.id)}" style="width:100%;margin-top:6px" autocomplete="off" aria-label="Nombre del proyecto para confirmar"><button class="btn sm" style="margin-top:6px" onclick="UI.pmDel=null;renderModal()">Cancelar</button></div>`:""}
    </div>`;}).join("");
  return `${UI.pmProg?`<div class="note h-azul">Eliminando «${esc(UI.pmProg.nombre)}»: ${UI.pmProg.done} de ${UI.pmProg.total||"…"} documentos borrados. Puedes seguir trabajando.</div>`:""}
    <div class="toolbar"><button class="btn sm primary" onclick="closeModal();wizOpen('nuevo')">Nuevo proyecto</button>${nArch?`<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" ${showArch?"checked":""} onchange="UI.pmArch=this.checked;renderModal()"> Mostrar archivados (${nArch})</label>`:""}</div>
    <p class="muted" style="margin:0;font-size:12.5px">Los proyectos archivados no aparecen en el selector y no se pueden abrir hasta desarchivarlos. Sus datos se conservan.</p>
    ${rows||'<p class="muted">No hay proyectos.</p>'}`;
}

/* Recepción de cambios en tiempo real: lista de proyectos + colecciones del proyecto + auditoría */
export const LIVE_NAMES={proyectos:"lista de proyectos",requisitos:"requisitos",ensayos:"actividades",ejecuciones:"ejecuciones",firmantes:"firmantes",ncs:"no conformidades",eventos:"auditoría"};
export function liveRow(){
  const total=COLLS.length+2, open=(SYNC.listUnsub?1:0)+SYNC.unsub.length, down=[...SYNC.down], ok=Math.max(0,Math.min(open,total)-down.length);
  const bad=ok<total;
  return `<dt>Recepción de cambios en tiempo real</dt><dd><span class="${bad?"txt-rojo":""}"><b>${ok}/${total} conectadas</b></span>${bad?` · sin conexión: ${(down.length?down:["parte de las colecciones"]).map(k=>esc(LIVE_NAMES[k]||k)).join(", ")}. Pulsa «Volver a cargar desde la base de datos».`:" · ves al momento lo que cambian los demás"}</dd>`;
}

/* ---------- Confirmación única con Cancelar ----------
   askConfirm({titulo, texto, accion, peligro, escribir}) -> Promise<boolean>.
   Cancelar es el botón por defecto; Esc y pulsar fuera también cancelan. Si se indica `escribir`, hay que teclear ese texto. */
export let CONF=null;
export function askConfirm(o){if(window.__autoConfirm) return Promise.resolve(true); return new Promise(res=>{CONF=Object.assign({accion:"Eliminar",peligro:true},o,{res}); paintConfirm(); setTimeout(()=>{const el=document.getElementById(CONF&&CONF.escribir?"cf-in":"cf-cancel"); if(el) el.focus();},30);});}
export function closeConfirm(ok){if(!CONF) return; const r=CONF.res; CONF=null; paintConfirm(); r(!!ok);}
export function confirmOk(){if(!CONF) return; if(CONF.escribir){const v=(document.getElementById("cf-in")||{}).value||""; if(v.trim()!==String(CONF.escribir).trim()){const e=document.getElementById("cf-err"); if(e) e.textContent="El texto no coincide."; return;}} closeConfirm(true);}
export function paintConfirm(){let root=document.getElementById("confirmRoot"); if(!root){root=document.createElement("div"); root.id="confirmRoot"; document.body.appendChild(root);}
  if(!CONF){root.innerHTML=""; return;}
  root.innerHTML=`<div class="cfback" onclick="if(event.target===this)closeConfirm(false)"><div class="cfbox" role="alertdialog" aria-modal="true" aria-labelledby="cf-t" aria-describedby="cf-x">
    <h2 id="cf-t" style="font-size:17px;margin:0">${esc(CONF.titulo||"¿Confirmas?")}</h2>
    <div id="cf-x" style="font-size:14px;line-height:1.5">${CONF.html||esc(CONF.texto||"")}</div>
    ${CONF.escribir?`<label class="f" for="cf-in">Escribe «${esc(CONF.escribir)}» para confirmar<input class="inp" id="cf-in" autocomplete="off" onkeydown="if(event.key==='Enter')confirmOk()"></label><div id="cf-err" class="txt-rojo" style="font-size:13px"></div>`:""}
    <div class="toolbar" style="justify-content:flex-end"><button class="btn" id="cf-cancel" onclick="closeConfirm(false)">Cancelar</button><button class="btn ${CONF.peligro?"danger":"primary"}" onclick="confirmOk()">${esc(CONF.accion)}</button></div></div></div>`;}
document.addEventListener("keydown",e=>{if(CONF&&e.key==="Escape"){e.stopImmediatePropagation(); closeConfirm(false);}},true);
