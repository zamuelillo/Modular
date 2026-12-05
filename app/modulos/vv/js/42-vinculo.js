import { exponer } from './global.js';
import * as __este from './42-vinculo.js';
import {
  MOTOR, VINCULO, // enlace-motor.js
  DEF_NIVELES, DEF_PARAMS, METODO, tipoOf, // 00-config.js
  C, DB, S, UI, persist, set_C, set_persist, // 02-estado.js
  esc, fdt, pl, // 03-utilidades.js
  compute, execEval, validity, // 04-motor.js
  backupProject, // 06-copias.js
  addProject, // 07-sintetico.js
  DATA_STAMP, DIRTY, markDirty, set_DIRTY, // 08-indices.js
  ago, askConfirm, closeModal, openModal, renderModal, // 09-gestion.js
  closeDrawer, go, renderAll, select, set_renderAll, // 10-render.js
  MOC_NOMBRE, set_viewReqs, viewReqs, // 14-requisitos.js
  drawerTest, set_drawerTest, // 17-detalle.js
  setRol, set_setRol, set_viewRoles, switchProject, viewRoles, // 19-proyecto.js
  drawerReq, set_drawerReq, // 21-documentos.js
  applyTipo, deriveReq, nextActId, openReqEditor, openTestEditor, saveTest, set_deriveReq, set_openReqEditor, set_saveTest, // 23-editores.js
  applyCritImport, applyImport, critsFromReqs, set_applyCritImport, set_applyImport, // 26-importacion.js
  ncRestringe, // 27-nc.js
  curAuthor, sha256, toast, // 30-cripto.js
  rolesSigBox, // 33-roles-firma.js
  DESK, vvProyectoVacio, // 41-escritorio.js
  TUT, // 29-tutorial.js
  SYNC, replaceS, scheduleRender, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Vínculo con el perfil Requisitos ----------
   Un proyecto de V&V vinculado toma sus requisitos del perfil Requisitos (solo lectura aquí), comparte con él las
   asignaciones de actividades (enlaces) y publica un resumen de ensayos, ejecuciones y NC para que Requisitos vea
   la verificación. Usa los mensajes y enlaces del motor y la API pública de Requisitos (cargados en vinculo-carga.js); aquí se adapta al modelo de V&V. */
export const VINC={io:null,timer:null,poll:null,ocupado:false,aplicando:false,err:"",ultimo:null,rev:null,resumenHash:"",mensajes:[],enlaces:[],plan:null,cargando:false,reg:null,foto:null,buzon:null};
export const vincV=()=>VINCULO||null;
export const vincOn=()=>!!(S&&S.vinculo&&S.vinculo.carpeta);
export const vincEspejado=r=>!!(r&&r.uidReq);
/* Usuario de la sesión según el registro de usuarios del proyecto (si lo hay). */
export const vincUsuario=()=>{const V=vincV(); return V&&VINC.reg?V.PR.usuarioDe(VINC.reg,vincCuenta()):null;};
export const vincAutor=()=>{const u=vincUsuario(); return (u&&u.nombre)||curAuthor()||(VINC.ident&&VINC.ident.nombre)||"V&V";};
/* Roles de V&V de la sesión (null si el proyecto no tiene registro: sin restricciones). */
export const vincRoles=()=>{const V=vincV(); return V&&VINC.reg?V.PR.rolesVV(VINC.reg,vincCuenta()):null;};
export const vincSuper=()=>{const V=vincV(); return !!(V&&VINC.reg&&V.PR.esSuper(VINC.reg,vincCuenta()));};
export const vincSoloLectura=()=>vincOn()&&!!VINC.reg&&!vincRoles().length;
export const vincPuedeAtender=()=>{const r=vincRoles(); return !r||vincSuper()||r.some(x=>vincV().PR.ROLES_VV_ATIENDEN.includes(x));};
export const vincPuedePedir=()=>{const r=vincRoles(); return !r||r.length>0;};
/* El proyecto gobierna: las personas de cada rol de V&V salen del registro de usuarios del proyecto. Solo un proyecto
   de V&V anterior al registro, con personas propias, espera a que se adopten (pantalla inicial › Usuarios y roles). */
export const vincRolesDelRegistro=()=>vincOn()&&!!VINC.reg&&(!!VINC.reg.vvAdoptado||!!(S.vinculo&&S.vinculo.rolesDelRegistro));

export async function vincIo(){
  if(VINC.io) return VINC.io; const V=vincV(); if(!V) throw new Error("El módulo del vínculo aún no se ha cargado");
  VINC.io=await V.abrirIo(V.ESCRITORIO?null:V.PR.identidadDemo());
  try{VINC.ident=await V.PR.identidad(VINC.io);}catch(e){VINC.ident=null;}
  return VINC.io;
}
export const vincCuenta=()=>(VINC.ident&&VINC.ident.cuenta)||"";
/* Asignación actividad ↔ requisito, con la traza genérica del motor (prefijos de los manifiestos: «vv:U-01» → «req:EPS-L1-001»). */
export const vincEnlace=(io,P,o)=>vincV().crearEnlace(io,P,Object.assign({de:vincV().ref("vv",o.ensayo),a:vincV().ref("requisitos",o.requisitoId||o.requisito)},o));

/* ---- Renombrado de identificadores al vincular (alias de V&V → id de Requisitos) ---- */
export function vincRenombrar(map){
  const ren=id=>map[id]||id, renKeys=o=>{if(!o) return o; const n={}; Object.keys(o).forEach(k=>{n[ren(k)]=o[k];}); return n;};
  S.requisitos.forEach(r=>{r.id=ren(r.id); if(r.padre) r.padre=ren(r.padre);});
  S.ensayos.forEach(t=>{t.verifica=[...new Set(t.verifica.map(ren))];});
  (S.ncs||[]).forEach(n=>{n.requisitos=(n.requisitos||[]).map(ren); if(n.revs0) n.revs0=renKeys(n.revs0); if(n.revsCierre) n.revsCierre=renKeys(n.revsCierre);});
  S.ejecuciones.forEach(e=>{if(e.revs&&e.revs.reqs) e.revs.reqs=renKeys(e.revs.reqs);});
}

/* ---- Plan de vinculación: qué pasará al vincular ---- */
export function vincPlanificar(doc){
  const V=vincV(), RR=V.requisitosParaVV(doc,S.niveles||DEF_NIVELES), map={}, usados=new Set();
  const porId=new Map(S.requisitos.map(r=>[r.id,r]));
  RR.forEach(x=>{const o=porId.get(x.id)||(x.alias&&porId.get(x.alias)); if(o&&!usados.has(o.id)){usados.add(o.id); if(o.id!==x.id) map[o.id]=x.id;}});
  const nuevos=RR.filter(x=>!porId.get(x.id)&&!(x.alias&&porId.get(x.alias)));
  const ausentes=S.requisitos.filter(r=>!usados.has(r.id)&&!r.estado).map(r=>r.id);
  const ssIds=new Set(S.subsistemas.map(s=>s.id)), ssNuevos=V.sistemasParaVV(doc).filter(s=>!ssIds.has(s.id));
  const pares=[]; S.ensayos.forEach(t=>t.verifica.forEach(r=>{if(usados.has(r)) pares.push([t.id,map[r]||r]);}));
  return {doc,RR,map,nuevos,ausentes,ssNuevos,pares,renombrados:Object.keys(map).length,coinciden:usados.size};
}

/* ---- Espejo: los requisitos de Requisitos dentro del proyecto de V&V ---- */
export const VINC_CMP=["texto","nivel","ss","padre","metodo","origen"];
export function vincEspejo(doc,inicial){
  const V=vincV(), RR=V.requisitosParaVV(doc,S.niveles||DEF_NIVELES), now=new Date().toISOString(), res={nuevos:0,cambian:0,revisar:0};
  const ssIds=new Set(S.subsistemas.map(s=>s.id)); V.sistemasParaVV(doc).forEach(s=>{if(!ssIds.has(s.id)){S.subsistemas.push({id:s.id,nombre:s.nombre,padre:s.padre&&ssIds.has(s.padre)||S.subsistemas.some(x=>x.id===s.padre)?s.padre:null}); ssIds.add(s.id);}});
  const crits=(S.params||DEF_PARAMS).criticidades, crDef=crits.includes("Media")?"Media":crits[crits.length-1];
  const vistos=new Set();
  RR.forEach(x=>{vistos.add(x.uid);
    let o=S.requisitos.find(r=>r.uidReq===x.uid)||S.requisitos.find(r=>r.id===x.id);
    const data={id:x.id,texto:x.texto,nivel:x.nivel,ss:x.ss,metodo:x.metodo,padre:x.padre,origen:x.origen,uidReq:x.uid,alias:x.alias,titulo:x.titulo,estadoReq:x.estadoReq,planes:x.planes,criterios:x.criterios};
    if(!o){S.requisitos.push(Object.assign({crit:crDef},data,{rev:x.rev,hist:[{rev:x.rev,fecha:now,autor:"Perfil Requisitos",cambios:"Alta desde el perfil Requisitos",motivo:""}]})); res.nuevos++; return;}
    o.hist=o.hist||[];
    const ch=VINC_CMP.filter(k=>String(o[k]??"")!==String(data[k]??"")); if(JSON.stringify(o.criterios||[])!==JSON.stringify(data.criterios)) ch.push("criterios");
    if(o.estado){o.hist.push({rev:o.rev||1,fecha:now,autor:"Perfil Requisitos",cambios:"Vuelve a estar en el perfil Requisitos",motivo:""}); delete o.estado; delete o.revisarDesde; delete o.retiradoEn;}
    if(inicial){
      /* Al vincular, las ejecuciones que estaban al día siguen al día con la revisión de Requisitos. */
      const viejo=o.rev||1; S.ejecuciones.forEach(e=>{if(e.revs&&e.revs.reqs&&e.revs.reqs[x.id]===viejo) e.revs.reqs[x.id]=x.rev;});
      (S.ncs||[]).forEach(n=>{[n.revs0,n.revsCierre].forEach(m=>{if(m&&m[x.id]===viejo) m[x.id]=x.rev;});});
      o.hist.push({rev:x.rev,fecha:now,autor:vincAutor(),cambios:`Vinculado con el perfil Requisitos${ch.length?" (toma de allí "+ch.join(", ")+")":""}`,motivo:""});
      o.rev=x.rev; Object.assign(o,data); if(ch.length) res.cambian++; return;}
    if(x.rev!==(o.rev||1)){o.hist.push({rev:x.rev,fecha:now,autor:"Perfil Requisitos",cambios:`Revisión ${x.rev} en Requisitos${ch.length?": cambia "+ch.join(", "):""}`,motivo:""}); o.rev=x.rev; res.cambian++;}
    else if(ch.length) res.cambian++;
    Object.assign(o,data);});
  S.requisitos.forEach(o=>{if(vincEspejado(o)&&!vistos.has(o.uidReq)&&!o.estado){o.estado="revisar"; o.revisarDesde=now; (o.hist=o.hist||[]).push({rev:o.rev||1,fecha:now,autor:"Perfil Requisitos",cambios:"Ya no está en el perfil Requisitos (eliminado o rechazado): pasa a «Retirado · revisar»",motivo:""}); res.revisar++;}});
  return res;
}

/* ---- Asignaciones: mezcla a tres bandas entre los «verifica» de V&V y los enlaces de la carpeta ---- */
/* Asignaciones con requisitos vinculados: las trazas de la carpeta mandan. Lo que este usuario ha añadido o quitado
   desde la última sincronización (VINC.pares, en memoria) se escribe como traza nueva o retirada; después, «verifica»
   de cada actividad se toma de las trazas activas. Nunca se retira una traza solo porque falte en la copia local
   (con una copia desfasada se retiraría la asignación que hizo otra persona). */
export async function vincEnlaces(io){
  const V=vincV(), P=S.vinculo.carpeta; let L=await V.leerEnlaces(io,P); VINC.enlaces=L;
  const porUid=new Map(S.requisitos.filter(vincEspejado).map(r=>[r.uidReq,r])), porId=new Map(S.requisitos.filter(vincEspejado).map(r=>[r.id,r]));
  const tests=new Set(S.ensayos.map(t=>t.id));
  const remotosDe=L=>new Set(V.activos(L).filter(e=>porUid.has(e.requisito)&&tests.has(e.ensayo)).map(e=>V.par(e.ensayo,porUid.get(e.requisito).id)));
  let remotos=remotosDe(L); const local=new Set();
  S.ensayos.forEach(t=>t.verifica.forEach(r=>{if(porId.has(r)) local.add(V.par(t.id,r));}));
  const clave=S.id+"|"+P, previos=VINC.paresClave===clave?VINC.pares:null, conocidos=new Set(S.vinculo.conocidos||[]);
  // Primera sincronización de la sesión: lo local que nadie ha retirado (no estaba entre las conocidas) se publica
  const crear=[...local].filter(k=>!remotos.has(k)&&(previos?!previos.has(k):!conocidos.has(k)));
  const retirar=previos?[...previos].filter(k=>!local.has(k)&&remotos.has(k)):[];
  for(const k of crear){const [t,r]=k.split("|"); await vincEnlace(io,P,{ensayo:t,requisito:porId.get(r).uidReq,requisitoId:r,plan:null,por:vincAutor(),cuenta:vincCuenta(),perfil:"vv"});}
  for(const k of retirar){const [t,r]=k.split("|"); for(const e of V.activos(L).filter(e=>e.ensayo===t&&porUid.has(e.requisito)&&porUid.get(e.requisito).id===r)) await V.retirarEnlace(io,P,e.uid,{por:vincAutor(),cuenta:vincCuenta(),perfil:"vv",motivo:"Desvinculado en V&V"});}
  if(crear.length||retirar.length){L=await V.leerEnlaces(io,P); VINC.enlaces=L; remotos=remotosDe(L);}
  let cambio=false;
  S.ensayos.forEach(t=>{const otros=t.verifica.filter(r=>!porId.has(r)), mios=[...porId.keys()].filter(r=>remotos.has(V.par(t.id,r)));
    const nv=[...otros,...t.verifica.filter(r=>mios.includes(r)),...mios.filter(r=>!t.verifica.includes(r))];
    if(nv.length!==t.verifica.length||nv.some((x,i)=>x!==t.verifica[i])){t.verifica=nv; cambio=true;}});
  VINC.pares=new Set(remotos); VINC.paresClave=clave;
  const kn=[...remotos].sort(), prev=(S.vinculo.conocidos||[]).slice().sort();
  if(kn.join()!==prev.join()){S.vinculo.conocidos=kn; cambio=true;}
  return cambio;
}

/* ---- Resumen que lee el perfil Requisitos ---- */
export function vincResumen(){
  if(DIRTY||!C||C._S!==S||C._stamp!==DATA_STAMP){set_C(compute()); C._S=S; C._stamp=DATA_STAMP; set_DIRTY(false);}
  const ensayos=S.ensayos.map(t=>{const ct=C.test[t.id]; return {id:t.id,nombre:t.nombre,nivel:t.nivel,entorno:t.entorno,tipo:tipoOf(t),porDefinir:!!t.porDefinir,criterios:(t.criterios||[]).map(c=>({id:c.id,nombre:c.nombre,unidad:c.unidad,dir:c.dir,obj:c.obj,acc:c.acc,lim:c.lim})),verifica:t.verifica.slice(),st:ct.st,h:ct.h,ultima:ct.exec?ct.exec.id:null,sospechas:ct.sus||[]};});
  const camp=Object.fromEntries((S.campanas||[]).map(c=>[c.id,c.nombre]));
  const ejecuciones=S.ejecuciones.map(e=>{const t=S.ensayos.find(x=>x.id===e.ensayo); const ev=t?execEval(t,e):{per:{},lvl:null}; const v=validity(e);
    return {id:e.id,ensayo:e.ensayo,fecha:e.fecha,hw:e.hw||"",sw:e.sw||"",operador:e.operador||"",campana:e.campana||"",campanaNombre:camp[e.campana]||"",valores:e.valores||{},per:ev.per||{},lvl:ev.lvl||null,validez:v,bloqueado:!!e.bloqueado,motivo:e.motivo||"",veredicto:e.veredicto||null,conclusion:e.conclusion||"",revs:(e.revs&&e.revs.reqs)||{},medido:!!e.medidoEn};});
  const ncs=(S.ncs||[]).map(n=>({id:n.id,titulo:n.titulo,nivel:n.nivel,estado:n.estado,abierta:ncRestringe(n),requisitos:n.requisitos||[],origen:n.origen||null}));
  const reqs={}; S.requisitos.forEach(r=>{reqs[r.id]={h:C.reqOwn[r.id],ef:C.reqEff[r.id],cubierto:!!C.reqCov[r.id],ensayos:C.testsOfReq[r.id]||[]};});
  const roles=(S.roles||[]).map(r=>({id:r.id,nombre:r.nombre,personas:(r.personas||[]).slice()}));
  return {proyecto:S.proyecto.nombre,por:vincAutor(),roles,ensayos,ejecuciones,ncs,campanas:(S.campanas||[]).map(c=>({id:c.id,nombre:c.nombre,estado:c.estado})),reqs};
}

/* ---- Roles de V&V desde el registro de usuarios del proyecto (cuando se han adoptado) ---- */
export function vincRolesEspejo(){
  const PR=vincV().PR, R=VINC.reg, per=PR.personasVV(R); let cambio=false; S.roles=S.roles||[];
  PR.catalogoVV(R).forEach(c=>{if(!S.roles.some(r=>r.id===c.id)){S.roles.push({id:c.id,nombre:c.nombre,personas:[]}); cambio=true;}});
  S.roles.forEach(r=>{const p=per[r.id]||[]; if(JSON.stringify(p)!==JSON.stringify(r.personas||[])){r.personas=p; cambio=true;}});
  return cambio;
}
/* Solo lectura: lo que cambie quien no tiene rol en V&V se deshace (puede consultar y comentar en el buzón). */
export function vincFoto(){if(vincOn()) try{VINC.foto=JSON.stringify(S);}catch(e){}}
export function vincRevertir(){if(VINC.foto){try{replaceS(JSON.parse(VINC.foto));}catch(e){}} UI.sel=null; toast("Solo lectura: no tienes rol en V&V. Puedes consultar todo y comentar en el buzón."); renderAll();}

/* ---- Sincronización ---- */
export async function vincSync(opts){
  opts=opts||{}; if(!vincOn()||VINC.ocupado||!vincV()) return; VINC.ocupado=true;
  try{
    const V=vincV(), io=await vincIo(), P=S.vinculo.carpeta; let cambio=false;
    /* El buzón va primero y por separado: si falla otro paso (requisitos.json a medio sincronizar, el registro…), las
       peticiones y los mensajes siguen llegando y avisando. */
    try{VINC.mensajes=await conTiempo(V.leerMensajes(io,P)); vincBuzon(); if(VINC.buzon) VINC.buzon.actualizar();}catch(e){}
    try{const R=await V.PR.leerRegistro(io,P); if(!V.PR.exigirAcceso(R,vincCuenta(),'vv')) return; if((R&&R.revision)!==(VINC.reg&&VINC.reg.revision)){VINC.reg=R; opts.pintar=true;}}catch(e){}
    /* Código y nombre los gobierna el proyecto (ficha del motor): V&V los refleja para sus informes y exportaciones. */
    try{const F=await V.PR.leerFicha(io,P); if(F&&(F.nombre||F.codigo)&&(S.proyecto.nombre!==F.nombre||S.proyecto.codigo!==F.codigo||(S.vinculo.proyecto||{}).nombre!==F.nombre)){S.proyecto.nombre=F.nombre||S.proyecto.nombre; S.proyecto.codigo=F.codigo||""; S.vinculo.proyecto={codigo:F.codigo,nombre:F.nombre}; cambio=true;}}catch(e){}
    /* Sin personas propias en los roles de V&V no hay nada que adoptar: desde ya, los roles los gobierna el registro. */
    if(VINC.reg&&!VINC.reg.vvAdoptado&&!S.vinculo.rolesDelRegistro&&!(S.roles||[]).some(r=>(r.personas||[]).length)){S.vinculo.rolesDelRegistro=true; cambio=true;}
    if(vincRolesDelRegistro()&&vincRolesEspejo()) cambio=true;
    const doc=await conTiempo(V.leerOficial(io,P));
    if(!doc) throw new Error("No se pueden leer los requisitos publicados (requisitos.json): puede que aún se esté sincronizando la carpeta");
    if(doc.revision!==S.vinculo.rev||opts.forzar||VINC.bl===undefined){try{VINC.bl=V.baselineVigente(await V.leerBaselines(io,P));}catch(e){VINC.bl=null;}}
    if(doc.revision!==S.vinculo.rev||opts.forzar){const r=vincEspejo(doc,false); S.vinculo.rev=doc.revision; cambio=true;
      if(r.nuevos||r.cambian||r.revisar) toast(`Requisitos (r${doc.revision}): ${[r.nuevos?pl(r.nuevos,"nuevo"):"",r.cambian?pl(r.cambian,"cambio","cambios"):"",r.revisar?r.revisar+" a revisar":""].filter(Boolean).join(", ")}.`);}
    if(await conTiempo(vincEnlaces(io))) cambio=true;
    if(cambio){markDirty(); VINC.aplicando=true; try{persist();}finally{VINC.aplicando=false;}}
    vincFoto();
    const res=vincResumen(), h=sha256(JSON.stringify(res));
    if(h!==VINC.resumenHash){await V.escribirResumen(io,P,Object.assign({generado:new Date().toISOString()},res)); VINC.resumenHash=h;}
    const habiaError=!!VINC.err; VINC.err=""; VINC.ultimo=new Date();
    if(opts.pintar||habiaError) renderAll(); else if(cambio) scheduleRender(); else vincPintarChip();
  }catch(e){const nuevo=!VINC.err; VINC.err=e.message||String(e); if(nuevo){toast("No se pudo sincronizar con Requisitos: "+VINC.err); renderAll();} else vincPintarChip();}
  finally{VINC.ocupado=false;}
}
/* Una lectura colgada (carpeta de red sin respuesta) no puede dejar parada la sincronización para siempre. */
export const conTiempo=(pr,ms=30000)=>Promise.race([pr,new Promise((_,no)=>setTimeout(()=>no(new Error("La carpeta del proyecto no responde")),ms))]);
export function vincProgramar(ms){if(!vincOn()||VINC.aplicando) return; clearTimeout(VINC.timer); VINC.timer=setTimeout(()=>vincSync(),ms??1200);}
export function vincSondeo(){clearInterval(VINC.poll); VINC.poll=setInterval(()=>{if(vincOn()&&!document.hidden) vincSync();},5000);}

/* ---- Vincular ---- */
export async function vincLeer(){
  const V=vincV(); if(!V){toast("Cargando el módulo del vínculo…"); return;}
  const el=document.getElementById("vinc-carpeta"); const P=(el&&el.value.trim())||VINC.P||V.CARPETA_DEMO; VINC.cargando=true; VINC.plan=null; VINC.err=""; renderModal();
  try{const io=await vincIo(); if(await V.sembrarDemoSiFalta(io,P)) toast("Se ha creado el proyecto de ejemplo del perfil Requisitos.");
    const doc=await V.leerOficial(io,P); if(!doc) throw new Error("En esa carpeta no hay un proyecto del perfil Requisitos (requisitos.json).");
    VINC.plan=Object.assign(vincPlanificar(doc),{carpeta:P});}
  catch(e){VINC.err=e.message||String(e);}
  VINC.cargando=false; renderModal();
}
export async function vincElegirCarpeta(){const V=vincV(); if(!V||!V.ESCRITORIO) return; const io=await vincIo(); const d=await io.elegirCarpeta(); if(d){const el=document.getElementById("vinc-carpeta"); if(el) el.value=d;}}
export async function vincAplicar(){
  const p=VINC.plan; if(!p) return; const V=vincV(), io=await vincIo();
  backupProject(S,"Antes de vincular con el perfil Requisitos");
  vincRenombrar(p.map);
  vincEspejo(p.doc,true);
  S.requisitos.forEach(r=>{if(!r.estado&&!vincEspejado(r)&&p.ausentes.includes(r.id)){r.estado="revisar"; r.revisarDesde=new Date().toISOString(); (r.hist=r.hist||[]).push({rev:r.rev||1,fecha:r.revisarDesde,autor:vincAutor(),cambios:"No está en el perfil Requisitos: pasa a «Retirado · revisar»",motivo:"Vínculo con Requisitos"});}});
  S.vinculo={carpeta:p.carpeta,rev:p.doc.revision,proyecto:{codigo:p.doc.proyecto.codigo,nombre:p.doc.proyecto.nombre},desde:new Date().toISOString(),por:vincAutor(),conocidos:[]};
  /* Las asignaciones que ya había pasan a la carpeta, salvo las que ya estén. */
  const L=V.activos(await V.leerEnlaces(io,p.carpeta)), porId=new Map(S.requisitos.filter(vincEspejado).map(r=>[r.id,r])), ya=new Set(L.map(e=>e.ensayo+"|"+e.requisito)); const kn=[];
  for(const [t,rid] of p.pares){const r=porId.get(rid); if(!r) continue; kn.push(V.par(t,rid)); if(ya.has(t+"|"+r.uidReq)) continue;
    await vincEnlace(io,p.carpeta,{ensayo:t,requisito:r.uidReq,requisitoId:rid,plan:null,por:vincAutor(),cuenta:vincCuenta(),perfil:"vv",motivo:"Asignación que ya existía en V&V al vincular"});}
  S.vinculo.conocidos=[...new Set(kn)].sort();
  VINC.plan=null; VINC.resumenHash=""; markDirty(); persist(); closeModal(); renderAll();
  toast(`Proyecto vinculado con «${p.doc.proyecto.nombre}».`); await vincSync({pintar:true}); vincSondeo();
}
export async function vincDesvincular(){
  if(!await askConfirm({titulo:"Desvincular del perfil Requisitos",texto:"Los requisitos se quedan como están y vuelven a poder editarse aquí. Las asignaciones de la carpeta no se borran.",accion:"Desvincular"})) return;
  delete S.vinculo; S.requisitos.forEach(r=>{delete r.uidReq;}); clearInterval(VINC.poll); persist(); closeModal(); renderAll();}

export function vinculoDialog(){
  const V=vincV();
  if(vincOn()){const v=S.vinculo;
    return `<p>Este proyecto está vinculado con <b>${esc(v.proyecto?v.proyecto.nombre:"")}</b> del perfil Requisitos.</p>
    <dl class="meta"><dt>Carpeta</dt><dd class="mono">${esc(v.carpeta)}</dd><dt>Revisión leída</dt><dd>r${esc(v.rev)}</dd><dt>Baseline vigente</dt><dd>${VINC.bl?`${esc(VINC.bl.nombre)} · cerrada ${fdt(VINC.bl.cerrada)} · ${VINC.bl.requisitos.length} requisitos`:"ninguna cerrada"}</dd><dt>Última sincronización</dt><dd>${VINC.ultimo?ago(VINC.ultimo):"—"}</dd><dt>Asignaciones</dt><dd>${pl((v.conocidos||[]).length,"asignación","asignaciones")} activas</dd>${VINC.err?`<dt>Error</dt><dd style="color:var(--fail)">${esc(VINC.err)}</dd>`:""}</dl>
    <ul style="margin:8px 0;padding-left:18px"><li>Los requisitos, sus criterios y sus planes VV vienen del perfil Requisitos y se editan allí. Una revisión nueva deja las ejecuciones afectadas pendientes de re-verificación.</li><li>Asignar o desvincular actividades aquí lo ve Requisitos, y al revés.</li><li>Requisitos ve los ensayos, las ejecuciones y las NC de este proyecto.</li></ul>
    <div class="toolbar"><button class="btn" data-accion="vincSincronizar()">Sincronizar ahora</button><button class="btn" data-accion="openModal('bandeja')">Bandeja</button><button class="btn" data-accion="vincDesvincular()">Desvincular</button></div>`;}
  const p=VINC.plan;
  return `<p>Vincula este proyecto con un proyecto del <b>perfil Requisitos</b>: los requisitos pasarán a venir de allí (solo lectura aquí), las asignaciones de actividades se compartirán y Requisitos verá los resultados de V&amp;V.</p>
    <label class="f"><span>Carpeta del proyecto (la del almacén de Requisitos)</span><span style="display:flex;gap:6px"><input class="inp mono" id="vinc-carpeta" value="${esc((p&&p.carpeta)||VINC.P||(V?V.CARPETA_DEMO:"demo/UAV-X1"))}" style="flex:1">${V&&V.ESCRITORIO?`<button class="btn" data-accion="vincElegirCarpeta()">Elegir…</button>`:""}<button class="btn primary" data-accion="vincLeer()" ${VINC.cargando?"disabled":""}>${VINC.cargando?"Leyendo…":"Leer"}</button></span></label>
    ${V&&!V.ESCRITORIO?'<p class="muted" style="font-size:12px">En el navegador la carpeta está simulada y es la misma que usa el perfil Requisitos en modo demostración.</p>':""}
    ${VINC.err?`<div class="note h-rojo">${esc(VINC.err)}</div>`:""}
    ${p?`<div class="sec"><h3>${esc(p.doc.proyecto.nombre)} · r${p.doc.revision}</h3>
      <div class="kpis" style="margin:8px 0"><div class="kpi"><b>${p.coinciden}</b> requisitos coinciden${p.renombrados?` (${p.renombrados} cambian de identificador)`:""}</div><div class="kpi"><b>${p.nuevos.length}</b> nuevos</div><div class="kpi"><b>${p.ausentes.length}</b> pasan a «Retirado · revisar»</div><div class="kpi"><b>${p.pares.length}</b> asignaciones pasan a la carpeta</div></div>
      ${p.renombrados?`<details><summary>Cambios de identificador (${p.renombrados})</summary><p class="mono" style="font-size:12px">${Object.entries(p.map).map(([a,b])=>`${esc(a)} → ${esc(b)}`).join("<br>")}</p></details>`:""}
      ${p.nuevos.length?`<details><summary>Nuevos (${p.nuevos.length})</summary><p style="font-size:13px">${p.nuevos.map(x=>`<span class="mono">${esc(x.id)}</span> ${esc(x.titulo)}`).join("<br>")}</p></details>`:""}
      ${p.ausentes.length?`<details><summary>No están en Requisitos (${p.ausentes.length})</summary><p style="font-size:13px">${p.ausentes.map(esc).join(", ")}. Siguen contando hasta que decidas, como al importar un CSV.</p></details>`:""}
      ${p.ssNuevos.length?`<p class="muted" style="font-size:13px">Se añaden ${pl(p.ssNuevos.length,"elemento")} del árbol de sistemas: ${p.ssNuevos.map(s=>esc(s.id)).join(", ")}.</p>`:""}
      <p class="muted" style="font-size:13px">Las ejecuciones que estaban al día siguen al día: el texto de cada requisito pasa a ser el del perfil Requisitos. Se guarda una copia del proyecto antes de vincular.</p>
      <div class="toolbar"><button class="btn primary" data-accion="vincAplicar()">Vincular</button></div></div>`:""}`;
}

/* ---- Bandeja: peticiones de Requisitos y respuestas ---- */
export const vincReq=uid=>S.requisitos.find(r=>r.uidReq===uid);
export function bandejaDialog(){
  const M=VINC.mensajes||[], pet=M.filter(m=>m.tipo==="peticion"), mios=M.filter(m=>m.tipo==="cambio");
  const atd=m=>vincV().atendida(m,VINC.enlaces||[]), traza=m=>(VINC.enlaces||[]).find(e=>e.activo!==false&&e.peticion===m.uid);
  const abiertas=pet.filter(m=>!atd(m)), hechas=pet.filter(atd);
  const fila=m=>{const r=vincReq(m.requisito), pln=r&&(r.planes||[]).find(p=>p.uid===m.plan);
    return `<div class="panel" style="padding:12px;margin-bottom:10px;display:grid;gap:6px"><span class="muted" style="font-size:12px">Desde Requisitos · ${esc(m.por||"")} · ${fdt(m.ts)}</span>
      <b>${m.metodo==="A"?"Análisis":m.metodo==="I"?"Inspección":m.metodo==="D"?"Demostración":"Ensayo"} pedido para <span class="mono">${esc(r?r.id:m.requisitoId)}</span>${pln?` · plan VV ${esc(pln.metodo)} · MOC ${esc(pln.moc??"—")}`:""}</b>
      <span>${esc(m.texto||"")}</span>${r?`<span class="muted" style="font-size:13px">${esc(r.texto)}</span>`:""}
      ${m.respuesta?`<span class="chip h-verde">${esc(m.respuesta.estado==="atendida"?"Atendida":m.respuesta.estado)}${m.respuesta.ensayo?" · "+esc(m.respuesta.ensayo):""}</span>`:traza(m)?`<span class="chip h-verde">Atendida · ${esc(traza(m).ensayo)}</span>`:r?`<div class="toolbar"><button class="btn sm primary" data-accion="vincCrearDesdePeticion('${esc(m.uid)}')">Crear actividad</button><select class="inp" id="vp-${esc(m.uid)}" style="width:auto"><option value="">Asignar una existente…</option>${S.ensayos.map(t=>`<option value="${esc(t.id)}">${esc(t.id)} · ${esc(t.nombre).slice(0,50)}</option>`).join("")}</select><button class="btn sm" data-accion="vincAsignarPeticion('${esc(m.uid)}')">Asignar</button><input class="inp" id="vr-${esc(m.uid)}" placeholder="Motivo si no procede" style="width:auto;flex:1;min-width:160px"><button class="btn sm" data-accion="vincRechazarPeticion('${esc(m.uid)}')">No procede</button></div>`:`<div class="note h-ambar" style="margin:0">Este requisito todavía no está en la copia de V&amp;V${m.rev!=null?` (se pidió sobre la rev ${esc(m.rev)})`:""}: Requisitos aún no lo ha publicado o se ha retirado. Se podrá atender en cuanto Requisitos publique; se actualiza solo.${m.plan&&m.planCopia?` Plan pedido: ${esc(m.planCopia.metodo||"")} · MOC ${esc(m.planCopia.moc??"—")} · ${esc(m.planCopia.fase||"")}.`:""}</div>`}</div>`;};
  return `${!vincOn()?'<p class="muted">El proyecto no está vinculado con el perfil Requisitos.</p>':""}${vincOn()&&!vincPuedeAtender()?'<div class="note h-gris">Las peticiones las atienden el Chief Engineer, el Responsable del ensayo, Ingeniería de ensayos o la Jefatura de V&amp;V. Puedes verlas y comentarlas en el buzón.</div>':""}
    <div class="sec"><h3>Peticiones de Requisitos (${abiertas.length})</h3>${abiertas.length?abiertas.map(fila).join(""):'<p class="muted" style="margin:0">Ninguna pendiente.</p>'}</div>
    <div class="sec"><h3>Mis solicitudes de cambio</h3>${mios.length?mios.map(m=>{const r=vincReq(m.requisito); return `<div class="panel" style="padding:10px;margin-bottom:8px;display:grid;gap:4px"><span><span class="mono">${esc(r?r.id:m.requisitoId)}</span> · ${fdt(m.ts)} · ${esc(m.por||"")}</span><span>«${esc(m.texto)}»</span>${m.respuesta?`<span class="chip h-${m.respuesta.estado==="aceptada"?"verde":m.respuesta.estado==="rechazada"?"rojo":"azul"}">${esc(m.respuesta.estado)} · ${esc(m.respuesta.por||"")}</span>${m.respuesta.texto?`<span class="muted">«${esc(m.respuesta.texto)}»</span>`:""}`:'<span class="chip h-azul">Pendiente</span>'}</div>`;}).join(""):'<p class="muted" style="margin:0">No has enviado ninguna.</p>'}</div>
    ${hechas.length?`<details><summary>Peticiones atendidas (${hechas.length})</summary>${hechas.map(fila).join("")}</details>`:""}`;
}
export const TIPO_DE_METODO={T:"ensayo",A:"analisis",I:"inspeccion",D:"demostracion",S:"analisis"};
export function vincCrearDesdePeticion(uid){
  if(!vincPuedeAtender()){toast("Atienden las peticiones el Chief Engineer, el Responsable del ensayo, Ingeniería de ensayos o la Jefatura de V&V."); return;}
  const m=(VINC.mensajes||[]).find(x=>x.uid===uid), r=m&&vincReq(m.requisito); if(!r) return;
  const pln=(r.planes||[]).find(p=>p.uid===m.plan)||{}; UI.vincPeticion={uid,req:r.id,plan:m.plan||null};
  closeModal();
  const tipo=TIPO_DE_METODO[pln.metodo||m.metodo]||"ensayo", preset={verifica:[r.id],nombre:pln.estrategia||m.texto||"",criterios:critsFromReqs([r.id],[])};
  if(tipo!=="ensayo"&&typeof applyTipo==="function"){preset.tipo=tipo;}
  openTestEditor(null,preset);
  if(tipo!=="ensayo"&&typeof applyTipo==="function"){applyTipo(UI.form,tipo); UI.form.id=nextActId(UI.form); if(!UI.form.criterios.length) UI.form.criterios=critsFromReqs([r.id],[]); renderAll();}
  toast(`Crea la actividad: al guardarla queda asignada a ${r.id} y se responde a Requisitos.`);
}
/* Actividad nueva para un plan VV: tipo, MOC, nombre y criterios desde el plan; al guardarla se asigna al plan. */
export function vincCrearDesdePlan(reqId,planUid){
  const r=S.requisitos.find(x=>x.id===reqId), pln=r&&(r.planes||[]).find(p=>p.uid===planUid); if(!pln) return;
  UI.vincPlan={req:r.id,uid:r.uidReq,plan:planUid,moc:pln.moc}; closeDrawer&&closeDrawer();
  const tipo=TIPO_DE_METODO[pln.metodo]||"ensayo", preset={verifica:[r.id],nombre:pln.estrategia||r.titulo||"",criterios:critsFromReqs([r.id],[])};
  openTestEditor(null,preset);
  if(tipo!=="ensayo"&&typeof applyTipo==="function"){applyTipo(UI.form,tipo); UI.form.id=nextActId(UI.form); if(!UI.form.criterios.length) UI.form.criterios=critsFromReqs([r.id],[]);}
  UI.form.moc=pln.moc; UI.form.planVV=planUid; renderAll();
  toast(`Actividad para el plan VV ${pln.metodo} · MOC ${pln.moc??"—"} de ${r.id}: al guardarla queda asignada a ese plan.`);
}
export async function vincCerrarPeticion(uid,ensayo,estado,texto){
  const V=vincV(), io=await vincIo(), m=(VINC.mensajes||[]).find(x=>x.uid===uid); if(!m) return;
  if(ensayo){const r=vincReq(m.requisito); const t=S.ensayos.find(x=>x.id===ensayo);
    await vincEnlace(io,S.vinculo.carpeta,{ensayo,requisito:m.requisito,requisitoId:r?r.id:m.requisitoId,plan:m.plan||null,peticion:uid,por:vincAutor(),cuenta:vincCuenta(),perfil:"vv",motivo:"Respuesta a una petición de Requisitos"});
    if(t&&r&&!t.verifica.includes(r.id)) t.verifica.push(r.id);
    if(r){const k=V.par(ensayo,r.id); S.vinculo.conocidos=[...new Set([...(S.vinculo.conocidos||[]),k])].sort();}}
  await V.responder(io,S.vinculo.carpeta,uid,{perfil:"vv",rol:true,estado,texto:texto||"",ensayo:ensayo||null,por:vincAutor(),cuenta:vincCuenta()});
  VINC.mensajes=await V.leerMensajes(io,S.vinculo.carpeta); markDirty(); persist(); renderAll(); vincProgramar(200);
}
export function vincAsignarPeticion(uid){if(!vincPuedeAtender()){toast("No tienes un rol de V&V que atienda peticiones."); return;} const el=document.getElementById("vp-"+uid); if(!el||!el.value){toast("Elige una actividad."); return;} vincCerrarPeticion(uid,el.value,"atendida",`Asignada la actividad ${el.value}`).then(()=>{toast("Asignada y respondida."); renderModal();});}
export async function vincRechazarPeticion(uid){if(!vincPuedeAtender()){toast("No tienes un rol de V&V que atienda peticiones."); return;} const el=document.getElementById("vr-"+uid), t=el?el.value.trim():""; if(!t){toast("Escribe el motivo en el campo de al lado: se envía a Requisitos."); if(el) el.focus(); return;} await vincCerrarPeticion(uid,null,"no procede",t); renderModal();}

/* ---- Pedir un cambio de requisito ---- */
export function vincPedirCambio(id){if(!vincPuedePedir()){toast("Sin rol en V&V no puedes pedir cambios; puedes comentar en el buzón."); return;} UI.vincCambio=id; openModal("pedircambio");}
export function pedirCambioDialog(){const r=S.requisitos.find(x=>x.id===UI.vincCambio); if(!r) return '<p class="muted">Requisito no encontrado.</p>';
  return `<p><span class="mono">${esc(r.id)}</span> · rev ${esc(r.rev||1)} · ${esc(r.estadoReq||"")}</p><p class="muted">${esc(r.texto)}</p>
    <label class="f"><span>Qué propones y por qué</span><textarea class="inp" id="pc-txt" rows="4" placeholder="Por ejemplo: con el pack 6S4P el objetivo no es alcanzable; propongo ≥ 920 Wh."></textarea></label>
    <p class="muted" style="font-size:13px">La solicitud llega a la ficha del requisito en el perfil Requisitos. V&amp;V no modifica el requisito.</p>
    <div class="toolbar"><button class="btn primary" data-accion="vincEnviarCambio()">Enviar a Requisitos</button></div>`;}
export async function vincEnviarCambio(){const r=S.requisitos.find(x=>x.id===UI.vincCambio), t=(document.getElementById("pc-txt")||{}).value||""; if(!r||!t.trim()){toast("Escribe la propuesta."); return;}
  const V=vincV(), io=await vincIo(); await V.enviarMensaje(io,S.vinculo.carpeta,{tipo:"cambio",de:"vv",requisito:r.uidReq,requisitoId:r.id,rev:r.rev||1,texto:t.trim(),por:vincAutor(),cuenta:vincCuenta(),rol:true});
  VINC.mensajes=await V.leerMensajes(io,S.vinculo.carpeta); closeModal(); toast(`Solicitud enviada al perfil Requisitos para ${r.id}.`); renderAll();}

/* ---- Interfaz: chip de la cabecera, avisos y bloqueos ---- */
export function vincPendientes(){return (VINC.mensajes||[]).filter(m=>m.tipo==="peticion"&&!vincV().atendida(m,VINC.enlaces||[])).length;}
export function vincPintarChip(){
  let b=document.getElementById("vincst"); const sy=document.getElementById("syncst"); if(!sy) return;
  if(!b){b=document.createElement("button"); b.id="vincst"; b.className="chip syncbtn"; b.onclick=()=>openModal("vinculo"); sy.insertAdjacentElement("afterend",b);}
  const n=vincPendientes();
  let u=document.getElementById("vincusr");
  if(vincOn()&&VINC.ident){if(!u){u=document.createElement("button"); u.id="vincusr"; u.className="chip syncbtn h-azul"; u.onclick=()=>openModal("identidad"); b.insertAdjacentElement("afterend",u);}
    const r=vincRoles(); u.textContent=`${vincAutor()} · ${vincSuper()?"Superusuario":r===null?"sin registro de usuarios":r.length?r.map(x=>vincV().PR.nombreRol(VINC.reg,'vv',x)).join(", "):"solo lectura"}`; u.className="chip syncbtn h-"+(vincSoloLectura()?"gris":"azul"); u.title=u.textContent;}
  else if(u&&u.remove) u.remove();
  /* El sobre va en el hueco común de la cabecera (a la izquierda de «Tutorial»), solo con el proyecto vinculado. */
  if(VINC.buzon) MOTOR.acciones.ponerBuzon(vincOn()?VINC.buzon.boton:null);
  b.className="chip syncbtn h-"+(vincOn()?(VINC.err?"rojo":"verde"):"gris");
  b.textContent=vincOn()?`Requisitos: ${VINC.err?"sin acceso":"r"+S.vinculo.rev}${n?` · ${n} ${n===1?"petición":"peticiones"}`:""}`:"Vincular con Requisitos";
  b.title=vincOn()?(VINC.err||"Vinculado con el perfil Requisitos"):"Tomar los requisitos del perfil Requisitos";
}
(function(){
  const _persist=persist; set_persist(function(){if(vincSoloLectura()&&!VINC.aplicando){vincRevertir(); return;} _persist.apply(this,arguments); vincFoto(); vincProgramar();});
  const _render=renderAll; set_renderAll(function(){_render.apply(this,arguments); vincPintarChip(); vincTrazas();
    const m=document.getElementById("main"); if(m&&!document.getElementById("vinc-pa")){const a=vincAvisoProyecto(); if(a) m.insertAdjacentHTML("afterbegin",a);}
    const ve=document.getElementById("vinc-err"); if(ve&&ve.remove) ve.remove();
    if(m&&vincOn()&&VINC.err) m.insertAdjacentHTML("afterbegin",`<div class="note h-rojo" id="vinc-err"><b>No se pudo sincronizar con Requisitos.</b> ${esc(VINC.err)}. ${VINC.ultimo?"Última sincronización correcta: "+esc(fdt(VINC.ultimo.toISOString()))+". ":""}Se reintenta cada 5 s; los mensajes del buzón siguen llegando. <button class="btn sm" data-accion="vincSincronizar()">Reintentar ahora</button></div>`);
    if(m&&vincSoloLectura()&&!document.getElementById("vinc-ro")) m.insertAdjacentHTML("afterbegin",`<div class="note h-gris" id="vinc-ro"><b>Solo lectura.</b> ${esc(vincAutor())} no tiene rol en V&amp;V: puedes consultar todo y comentar en el buzón, pero no modificar. Los roles de V&amp;V los asigna el administrador de V&amp;V o un superusuario, en la pantalla inicial.</div>`);});
  if(typeof setRol==="function"){const _setRol=setRol; set_setRol(function(i,k,v){if(vincRolesDelRegistro()&&k==="personas"){toast("Las personas de cada rol vienen del registro de usuarios del proyecto."); renderAll(); return;} return _setRol.apply(this,arguments);});}
  if(typeof viewRoles==="function"){const _viewRoles=viewRoles; set_viewRoles(function(){if(!vincRolesDelRegistro()) return _viewRoles.apply(this,arguments); return vincVistaRoles();});}
  const _openReq=openReqEditor; set_openReqEditor(function(id,preset){if(vincOn()){const r=id&&S.requisitos.find(x=>x.id===id); if(!id||vincEspejado(r)){toast("Los requisitos se crean y editan en el perfil Requisitos. Desde aquí puedes pedir un cambio."); if(id) vincPedirCambio(id); return;}} return _openReq(id,preset);});
  const _derive=deriveReq; set_deriveReq(function(pid){if(vincOn()){toast("Los requisitos derivados se crean en el perfil Requisitos."); return;} return _derive(pid);});
  const _imp=applyImport; set_applyImport(function(A,o){if(vincOn()){toast("El proyecto está vinculado: los requisitos vienen del perfil Requisitos."); return null;} return _imp(A,o);});
  const _crit=applyCritImport; set_applyCritImport(function(A){if(vincOn()){toast("El proyecto está vinculado: los criterios de los requisitos vienen del perfil Requisitos (EARS y márgenes SWaP)."); return null;} return _crit(A);});
  const _saveTest=saveTest; set_saveTest(function(){const antes=new Set(S.ensayos.map(t=>t.id)); const r=_saveTest.apply(this,arguments); const p=UI.vincPeticion;
    const pv=UI.vincPlan; if(pv&&vincOn()){const nuevo=S.ensayos.find(t=>!antes.has(t.id)); if(nuevo){UI.vincPlan=null; nuevo.moc=pv.moc; nuevo.planVV=pv.plan;
      vincIo().then(io=>vincEnlace(io,S.vinculo.carpeta,{ensayo:nuevo.id,requisito:pv.uid,requisitoId:pv.req,plan:pv.plan,por:vincAutor(),cuenta:vincCuenta(),perfil:"vv",motivo:"Actividad creada para el plan VV"})).then(()=>{if(!nuevo.verifica.includes(pv.req)) nuevo.verifica.push(pv.req); S.vinculo.conocidos=[...new Set([...(S.vinculo.conocidos||[]),vincV().par(nuevo.id,pv.req)])].sort(); persist(); vincProgramar(200); toast(`${nuevo.id} asignada al plan VV de ${pv.req}.`);});}}
    if(p&&vincOn()){const nuevo=S.ensayos.find(t=>!antes.has(t.id)); if(nuevo){UI.vincPeticion=null; vincCerrarPeticion(p.uid,nuevo.id,"atendida",`Creada la actividad ${nuevo.id}`).then(()=>toast(`${nuevo.id} asignada a ${p.req} y respondida a Requisitos.`));}}
    return r;});
  const _drawerTest=drawerTest; set_drawerTest(function(id){const h=_drawerTest.apply(this,arguments); if(!h||!vincOn()) return h;
    const PET=(VINC.mensajes||[]).filter(m=>m.tipo==="peticion"&&m.respuesta&&m.respuesta.ensayo===id), tt=S.ensayos.find(x=>x.id===id);
    const planes=(tt?tt.verifica:[]).map(rid=>{const r=S.requisitos.find(x=>x.id===rid); const ps=(r&&r.planes||[]).filter(p=>(VINC.enlaces||[]).some(e=>e.activo&&e.ensayo===id&&e.requisito===r.uidReq&&e.plan===p.uid)||p.uid===(tt&&tt.planVV)); return ps.map(p=>`<span class="mono">${esc(rid)}</span> · ${esc(p.metodo)} ${esc(METODO[p.metodo]||"")} · MOC ${esc(p.moc??"—")}${MOC_NOMBRE[p.moc]?" "+esc(MOC_NOMBRE[p.moc]):""} · ${esc(p.fase||"")}`).join("<br>");}).filter(Boolean);
    if(!PET.length&&!planes.length) return h;
    const extra=`${planes.length?`<div class="sec"><h3>Planes VV que verifica (perfil Requisitos)</h3><p style="margin:0;font-size:13px">${planes.join("<br>")}</p></div>`:""}${!PET.length?"":`<div class="sec"><h3>A petición de Requisitos</h3>`}${PET.map(m=>{const r=vincReq(m.requisito); return `<div class="note h-azul"><span class="mono">${esc(r?r.id:m.requisitoId)}</span> · pedido por ${esc(m.por||"")} el ${fdt(m.ts)}: «${esc(m.texto)}» · ${esc(m.respuesta.estado)} por ${esc(m.respuesta.por||"")} el ${fdt(m.respuesta.ts)} <button class="btn sm" data-accion="vincAbrirHilo('${esc(m.uid)}')">Hilo</button></div>`;}).join("")}${PET.length?"</div>":""}`;
    const i=h.indexOf('<div class="sec">'); return i>0?h.slice(0,i)+extra+h.slice(i):h+extra;});
  /* Trazas de la actividad con la PBS y con Calificación (panel común del motor), al final de su ficha. */
  const _dtTrz=drawerTest; set_drawerTest(function(id){const h=_dtTrz.apply(this,arguments); return h&&vincOn()?h+`<div class="sec" id="vx-trazas-vv" data-ref="vv:${esc(id)}"></div>`:h;});
  const _viewReqs=viewReqs; set_viewReqs(function(){let h=_viewReqs.apply(this,arguments); if(!vincOn()) return h;
    h=h.replace('<button class="btn primary" data-accion="openReqEditor(null)">Nuevo requisito</button>','<button class="btn" data-accion="openModal(\'vinculo\')">Vínculo con Requisitos</button><button class="btn" data-accion="openModal(\'bandeja\')">Bandeja'+(vincPendientes()?` (${vincPendientes()})`:"")+'</button>');
    return `<div class="note h-azul" style="margin-bottom:10px"><b>Requisitos del perfil Requisitos</b> · ${esc(S.vinculo.proyecto?S.vinculo.proyecto.nombre:"")} · r${esc(S.vinculo.rev)}${VINC.bl?` · baseline vigente <b>${esc(VINC.bl.nombre)}</b> (${fdt(VINC.bl.cerrada)})`:""}. Se editan allí; aquí asignas actividades y puedes pedir cambios.</div>`+h;});
  const _drawerReq=drawerReq; set_drawerReq(function(id){let h=_drawerReq.apply(this,arguments); const r=C.R[id]; if(!h||!vincOn()||!vincEspejado(r)) return h;
    const M=(VINC.mensajes||[]).filter(m=>m.requisito===r.uidReq&&m.tipo==="cambio"), PET=(VINC.mensajes||[]).filter(m=>m.requisito===r.uidReq&&m.tipo==="peticion");
    const bx=VINC.bl&&VINC.bl.requisitos.find(x=>x.uid===r.uidReq);
    const blTxt=VINC.bl?(bx?`<dt>Baseline</dt><dd>${esc(VINC.bl.nombre)} · rev ${esc(bx.rev)}${bx.rev!==(r.rev||1)?' <span class="chip h-ambar">cambiado desde la baseline</span>':""}</dd>`:`<dt>Baseline</dt><dd class="muted">No está en «${esc(VINC.bl.nombre)}»</dd>`):"";
    const petTxt=PET.map(m=>`<div class="note h-${m.respuesta?(m.respuesta.estado==="atendida"?"verde":"gris"):"azul"}">Petición de verificación de Requisitos (${esc(m.por||"")}, ${fdt(m.ts)}): «${esc(m.texto)}»${m.respuesta?` · <b>${esc(m.respuesta.estado)}</b>${m.respuesta.ensayo?` con <a href="#" data-accion="event.preventDefault();select('test','${esc(m.respuesta.ensayo)}')">${esc(m.respuesta.ensayo)}</a>`:""} por ${esc(m.respuesta.por||"")}`:" · pendiente"} <button class="btn sm" data-accion="vincAbrirHilo('${esc(m.uid)}')">Hilo</button></div>`).join("");
    const extra=`<div class="sec"><h3>Perfil Requisitos</h3><dl class="meta"><dt>Estado</dt><dd>${esc(r.estadoReq||"—")} · rev ${esc(r.rev||1)}</dd>${blTxt}${r.alias?`<dt>Alias en V&amp;V</dt><dd class="mono">${esc(r.alias)}</dd>`:""}<dt>Planes VV</dt><dd>${(r.planes||[]).length?(r.planes||[]).map(p=>`${esc(p.metodo)} · MOC ${esc(p.moc??"—")} · ${esc(p.fase)} · <i>${esc(p.estadoVV)}</i>${p.estrategia?` · ${esc(p.estrategia)}`:""}${vincPuedeAtender()&&!vincSoloLectura()?` <button class="btn sm" data-accion="vincCrearDesdePlan('${esc(id)}','${esc(p.uid)}')">Crear actividad</button>`:""}`).join("<br>"):"—"}</dd></dl>
      ${petTxt}${M.length?M.map(m=>`<div class="note h-${m.respuesta?(m.respuesta.estado==="aceptada"?"verde":"gris"):"azul"}">Solicitud de cambio (${fdt(m.ts)}): «${esc(m.texto)}»${m.respuesta?` · <b>${esc(m.respuesta.estado)}</b>${m.respuesta.texto?`: «${esc(m.respuesta.texto)}»`:""}`:" · pendiente"}</div>`).join(""):""}
      <div class="toolbar"><button class="btn sm" data-accion="vincPedirCambio('${esc(id)}')">Pedir un cambio en Requisitos</button></div></div>`;
    const i=h.lastIndexOf("</div>"); return i>0?h.slice(0,i)+extra+h.slice(i):h+extra;});
})();
export function vincBuzon(){
  const V=vincV(); if(VINC.buzon||!V||!V.crearBuzon) return;
  VINC.buzon=V.crearBuzon({perfil:"vv",io:()=>VINC.io,P:()=>S.vinculo&&S.vinculo.carpeta,ident:()=>VINC.ident,nombre:()=>vincAutor(),mensajes:()=>VINC.mensajes||[],enlaces:()=>VINC.enlaces||[],
    requisitos:()=>S.requisitos.filter(r=>vincEspejado(r)&&!r.estado).map(r=>({uid:r.uidReq,id:r.id,titulo:r.titulo||r.texto})),
    etiquetaReq:m=>{const r=vincReq(m.requisito); return r?r.id:(m.requisitoId||"");},acciones:vincAccionesBuzon,toast,conRol:()=>{const r=vincRoles(); return !r||r.length>0;},
    recargar:async()=>{const io=await vincIo(); VINC.mensajes=await vincV().leerMensajes(io,S.vinculo.carpeta); renderAll();}});
}
export function vincAccionesBuzon(m){
  const r=vincReq(m.requisito), out=[];
  if(m.tipo==="peticion"&&!m.respuesta) out.push({etiqueta:"Atender en la bandeja",primaria:true,deshabilitada:vincPuedeAtender()?null:"Atienden el Chief Engineer, el Responsable del ensayo, Ingeniería de ensayos o la Jefatura de V&V",fn:()=>openModal("bandeja")});
  if(r) out.push({etiqueta:`Ver ${r.id}`,fn:()=>{go("requisitos"); select("req",r.id);}});
  return out;
}
/* Roles y responsables cuando vienen del registro de usuarios del proyecto. */
export function vincVistaRoles(){
  const volver=encodeURIComponent("modulos/vv/"+(location.pathname.split("/").pop()||"index.html")), PR=vincV().PR, gest=PR.puedeGestionar(VINC.reg,vincCuenta(),"vv");
  const roles=(S.roles||[]).map(r=>`<div class="lrow prow" style="cursor:default"><b>${esc(r.nombre)}</b><span>${r.personas.length?r.personas.map(p=>{const u=Object.values(VINC.reg.usuarios).find(x=>x.nombre===p); return esc(p)+(u&&!u.acceso?' <span class="sub">(sin acceso)</span>':"");}).join(", "):'<span class="muted">Nadie</span>'}</span><span class="sub">${["chief","cal","claves"].includes(r.id)?"rol fijo":""}</span></div>`).join("");
  return `<div class="stack">${rolesSigBox()}
    <div class="note h-azul">Las personas de cada función de ensayo vienen del <b>registro de usuarios del proyecto</b>, común a todos los módulos (revisión ${esc(VINC.reg.revision)}). Las asigna el administrador de V&amp;V o un superusuario. Las funciones no dan permisos sobre los datos: eso lo dan los roles (Administrador, Responsable, Técnico, Revisor). <a class="btn sm${gest?" primary":""}" href="../../usuarios.html?volver=${volver}">${gest?"Gestionar usuarios y roles":"Ver usuarios y roles"}</a></div>
    <div class="panel"><div class="p"><h2 style="font-size:17px">Funciones en los ensayos</h2><p class="muted" style="margin:4px 0 0;font-size:13px">En cada ejecución se elige, de estas listas, quién firma cada paso y quién asiste al briefing.</p></div><div class="list">${roles}</div></div></div>`;
}
export function identidadDialog(){
  const V=vincV(); if(!V||!VINC.ident) return '<p class="muted">Sin identidad: vincula el proyecto con el perfil Requisitos.</p>';
  const PR=V.PR, R=VINC.reg, u=vincUsuario(), volver=encodeURIComponent("modulos/vv/"+(location.pathname.split("/").pop()||"index.html"));
  return `<dl class="meta"><dt>Usuario</dt><dd><b>${esc(vincAutor())}</b> · <span class="mono">${esc(vincCuenta())}</span></dd>
    <dt>Requisitos</dt><dd>${R?esc(PR.rolesReq(R,vincCuenta()).map(r=>PR.ROLES_REQ[r]).join(", ")||"solo lectura"):"—"}</dd>
    <dt>V&amp;V</dt><dd>${R?esc(vincSuper()?"Superusuario (todos los roles)":(vincRoles().map(x=>PR.nombreRol(R,'vv',x)).join(", ")||"solo lectura")):"El proyecto no tiene registro de usuarios"}</dd></dl>
    ${R&&!u?'<div class="note h-ambar">Tu cuenta no está en el registro de usuarios del proyecto: ves todo en solo lectura.</div>':""}
    <div class="toolbar" style="margin-top:10px"><a class="btn" href="../../usuarios.html?volver=${volver}">Usuarios y roles del proyecto</a></div>
    ${!V.ESCRITORIO?`<label class="f" style="margin-top:12px">Usuario de demostración (el mismo en los dos módulos)<select class="inp" data-cambio="fijarDemo(this.value)">${PR.DEMO_USUARIOS.map(d=>`<option value="${esc(d.cuenta)}" ${d.cuenta===vincCuenta()?"selected":""}>${esc(d.nombre)} · ${esc(d.nota)}</option>`).join("")}</select></label>`:""}`;
}
/* ---- Proyecto activo (pantalla inicial): un proyecto de V&V por carpeta de proyecto ---- */
/* Al abrir: el proyecto de V&V de la carpeta del proyecto activo. Los datos ya están en <proyecto>/vv
   (colección del motor); la copia antigua vv/proyecto.json la migra connectFolder() si hace falta. */
export async function vincProyecto(){
  const V=vincV(); if(!V||(typeof TUT!=="undefined"&&TUT.on)) return; let io; try{io=await vincIo();}catch(e){return;}
  const P=await V.PR.carpetaProyecto(io); VINC.P=P||""; if(!P) return;
  for(let i=0;i<120&&(!DESK.conectado||(typeof SYNC!=="undefined"&&(SYNC.loading||(SYNC.mode==="db"&&!SYNC.primeraLista)))||!S||S.id==="__loading");i++) await new Promise(r=>setTimeout(r,250));
  let i=DB.proyectos.findIndex(p=>p.vinculo&&p.vinculo.carpeta&&V.PR.mismaCarpeta(p.vinculo.carpeta,P));
  /* En la carpeta del proyecto, el proyecto de V&V vinculado es el de esa carpeta aunque venga de otra (paquete importado o carpeta movida). */
  if(i<0&&SYNC.mode==="db"){ const j=DB.proyectos.findIndex(p=>p.vinculo&&p.vinculo.carpeta&&!p.archivado);
    if(j>=0){ const Q=DB.proyectos[j], antes=Q.vinculo.carpeta; Q.vinculo=Object.assign({},Q.vinculo,{carpeta:P}); if(DB.activo!==j) switchProject(j); markDirty(); persist(); toast(`Vínculo actualizado: ${antes} → ${P}.`); i=j; } }
  if(i>=0){ if(DB.activo!==i) switchProject(i); VINC.sinProyecto=false; vincSync({forzar:true,pintar:true}); vincSondeo(); return; }
  /* Un proyecto de V&V por carpeta: el que hay (recién creado, el de ejemplo o uno anterior sin vincular) se vincula solo con su Requisitos. */
  if(SYNC.mode==="db"){ const j=Math.max(0,DB.proyectos.findIndex(p=>!p.archivado));
    if(DB.proyectos[j]){ if(DB.activo!==j) switchProject(j);
      for(let k=0;k<80&&(SYNC.loading||S.id==="__loading");k++) await new Promise(r=>setTimeout(r,250));
      VINC.sinProyecto=false; try{ await vincUsarParaProyecto(false,{silencioso:true}); }catch(e){ VINC.err=String(e&&e.message||e); VINC.sinProyecto=true; } renderAll(); return; } }
  VINC.sinProyecto=true; renderAll();
}
/* El proyecto activo aún no tiene parte de V&V: usar el abierto o crear uno vacío, ya vinculado. */
export async function vincUsarParaProyecto(nuevo,{silencioso=false}={}){
  const V=vincV(), io=await vincIo(), P=VINC.P; if(!P) return;
  const doc=await V.leerOficial(io,P); if(!doc){ VINC.sinRequisitos=true; if(!silencioso) toast("En la carpeta del proyecto no hay almacén de Requisitos."); throw new Error("La carpeta del proyecto no tiene almacén de Requisitos"); }
  VINC.sinRequisitos=false;
  if(nuevo){addProject(vvProyectoVacio(doc.proyecto.nombre||doc.proyecto.codigo));}
  else if(!silencioso&&vincOn()&&!V.PR.mismaCarpeta(S.vinculo.carpeta,P)&&!await askConfirm({titulo:"Cambiar el vínculo",texto:`«${S.proyecto.nombre}» está vinculado con ${S.vinculo.carpeta}. Se vinculará con ${P}.`,accion:"Vincular",peligro:false})) return;
  VINC.plan=Object.assign(vincPlanificar(doc),{carpeta:P}); VINC.sinProyecto=false; await vincAplicar();
}
/* Aviso solo si V&V no puede preparar su parte del proyecto (p. ej. la carpeta aún no tiene almacén de Requisitos). */
export function vincAvisoProyecto(){
  if(!VINC.sinProyecto||vincOn()||!VINC.P) return "";
  return `<div class="note h-ambar" id="vinc-pa"><b>Proyecto activo: <span class="mono">${esc(VINC.P)}</span>.</b> ${VINC.sinRequisitos?"La carpeta del proyecto todavía no tiene almacén de Requisitos: ábrelo primero en el módulo Requisitos o crea el proyecto desde la pantalla inicial.":`No se ha podido vincular V&amp;V con el proyecto${VINC.err?": "+esc(VINC.err):"."}`}
    <div class="toolbar" style="margin-top:8px"><button class="btn sm primary" data-accion="vincProyecto()">Reintentar</button><a class="btn sm" href="../../inicio.html?elegir">Pantalla inicial</a></div></div>`;
}
export function vincArranque(){vincBuzon(); vincPintarChip(); if(vincOn()){vincFoto(); vincIo().then(()=>{vincPintarChip(); return vincSync({pintar:true});}); vincSondeo();} vincProyecto(); vincIr();}
/* Panel de trazas en la ficha de la actividad: elementos de la PBS (dónde se verifica) y requisitos normativos de Calificación (qué evidencia aporta). */
export function vincTrazas(){const el=document.getElementById("vx-trazas-vv"); if(!el||!vincOn()||!VINC.io||!S.vinculo) return;
  MOTOR.montarTrazas(el,{io:VINC.io,P:S.vinculo.carpeta,ref:el.dataset.ref,con:["planificacion","calificacion:requisito"],puedeEditar:vincPuedeAtender()&&!vincSoloLectura(),perfil:"vv",
    autor:{nombre:vincAutor(),cuenta:vincCuenta()},titulo:"Elementos de la PBS y normas que respalda"});}
/* ?ir=vv:<actividad>: abre su ficha (enlace directo desde otro módulo). */
/* Se espera a que V&V tenga cargado el proyecto vinculado (al cargarlo se reinicia la selección). */
export function vincIr(){const x=MOTOR.refPedida("vv"); if(!x) return; let n=0, hecho=0;
  const paso=()=>{const hay=S.vinculo&&S.ensayos.some(t=>t.id===x.objeto);
    const abierta=UI.sel&&UI.sel.id===x.objeto;
    if(abierta&&hecho) return;                        // abierta y sigue abierta tras la carga: listo
    if(hay&&!abierta){if(hecho++>=2) return; select("test",x.objeto);}
    if(++n<24) setTimeout(paso,700); else if(!hay) toast(`La actividad ${x.objeto} no existe en este proyecto`);};
  paso();}
