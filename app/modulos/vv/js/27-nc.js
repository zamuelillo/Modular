import { exponer } from './global.js';
import * as __este from './27-nc.js';
import {
  TEST_ST, VEREDICTO, VEREDICTO_LVL, esVeredicto, // 00-config.js
  C, S, UI, persist, // 02-estado.js
  chip, esc, fdate, fdt, fmt, sym, // 03-utilidades.js
  execEval, validity, // 04-motor.js
  listChunk, // 08-indices.js
  askConfirm, // 09-gestion.js
  renderAll, select, // 10-render.js
  closeBtn, exById, // 17-detalle.js
  allPeople, rolName, // 18-roles-aeronaves.js
  fileStamp, toCSV, // 24-matriz.js
  esRetirado, reqActivos, // 26-importacion.js
  authorLabel, curAuthor, fpShort, gv, sha256, signStr, toast, unlockKey, vcheck, // 30-cripto.js
  rolePeople, signerById, // 31-firmantes.js
  isClosed, // 32-firmas.js
  ensurePdf, saveFile, // 35-exportacion.js
  docToDocx, docToPdf, execState, projSlug, // 36-informes.js
  stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Fase D2: no conformidades ----------
   Tres ejes separados:
   - Nivel: cuánto restringe mientras está abierta (bloqueante = rojo, degradante = ámbar como máximo, sin impacto = solo aviso).
   - Disposición: qué se decide hacer (corregir y re-verificar, aceptar con concesión, cambiar el requisito, anular).
   - Cierre: firma electrónica de Chief Engineer o Calidad (la concesión, siempre Chief Engineer).
   El estado de un requisito es el peor entre su evidencia y la restricción de sus NC abiertas. */
export const NC_NIVEL={bloqueante:{lbl:"Bloqueante",h:"rojo",r:3,efecto:"Bloqueado por"},degradante:{lbl:"Degradante",h:"ambar",r:2,efecto:"Limitado por"},sin_impacto:{lbl:"Sin impacto técnico",h:"gris",r:1,efecto:"Aviso de"}};
export const NC_ESTADOS=["abierta","analisis","disposicion","implementada","verificada","cerrada"];
export const NC_EST={abierta:"Abierta",analisis:"En análisis",disposicion:"Disposición decidida",implementada:"Acción implementada",verificada:"Eficacia verificada",cerrada:"Cerrada",anulada:"Anulada"};
export const NC_DISP={corregir:"Corregir y re-verificar",concesion:"Aceptar con concesión («usar tal cual»)",cambio_req:"Cambiar el requisito",anular:"Anular (no era una no conformidad)"};
export const ncById=id=>(S.ncs||[]).find(n=>n.id===id);
export function ncContent(n){return {formato:"vv-nc-1",proyecto:S.id,id:n.id,titulo:n.titulo||"",descripcion:n.descripcion||"",nivel:n.nivel,origen:n.origen||null,requisitos:n.requisitos||[],subsistemas:n.subsistemas||[],aeronave:n.aeronave||"",causa:n.causa||"",accion:n.accion||"",disposicion:n.disposicion||"",justificacion:n.justificacion||"",verificacion:n.verificacion||null};}
export const ncHash=n=>sha256(stable(ncContent(n)));
export function ncPayload(n,f){return stable({tipo:"firma-nc",proyecto:S.id,nc:n.id,accion:f.tipo,detalle:f.detalle||"",rol:f.rol,hash:f.hash,fecha:f.fecha,firmante:f.firmanteId});}
export function ncCierre(n){const fs=(n.firmas||[]).filter(f=>f.tipo==="cierre"||f.tipo==="anulacion"); return fs.length?fs[fs.length-1]:null;}
/* Estado de la firma de cierre: [color, texto] */
export function ncFirmaState(n,f){if(!f) return ["gris","Sin firma"]; const sg=signerById(f.firmanteId); if(!sg) return ["rojo","Firmante desconocido"];
  if((f.tipo==="cierre"||f.tipo==="anulacion")&&f.hash!==ncHash(n)) return ["ambar","Invalidada: el contenido cambió después de firmar"];
  const v=vcheck(sg.spki,f.sig,ncPayload(n,f)); if(v===null) return ["azul","Comprobando firma…"]; if(!v) return ["rojo","Firma criptográfica no válida"]; return ["verde","Válida"];}
export function ncFirmaOk(n){const f=ncCierre(n); return !!f&&["verde","azul"].includes(ncFirmaState(n,f)[0]);}
export const ncCerrada=n=>n.estado==="cerrada"&&ncFirmaOk(n);
export const ncAnulada=n=>n.estado==="anulada"&&ncFirmaOk(n);
/* Una NC restringe mientras no esté cerrada o anulada con firma válida. */
export const ncRestringe=n=>!ncCerrada(n)&&!ncAnulada(n);
export const ncLocked=n=>n.estado==="cerrada"||n.estado==="anulada";
export function nextNcId(){let m=0; (S.ncs||[]).forEach(n=>{const k=parseInt(String(n.id).replace(/\D/g,""))||0; if(k>m) m=k;}); return "NC-"+String(m+1).padStart(3,"0");}
export function ncLog(n,cambio){(n.hist=n.hist||[]).push({fecha:new Date().toISOString(),autor:curAuthor(),cambio});}
export function ncNew(pre){S.ncs=S.ncs||[]; const now=new Date().toISOString();
  const n=Object.assign({id:nextNcId(),titulo:"",descripcion:"",nivel:"degradante",estado:"abierta",origen:null,requisitos:[],subsistemas:[],aeronave:"",responsable:"",causa:"",accion:"",fechaObjetivo:"",disposicion:"",justificacion:"",verificacion:null,creada:now,autor:curAuthor(),firmas:[],hist:[]},pre||{});
  n.revs0=Object.fromEntries(n.requisitos.map(r=>[r,(S.requisitos.find(x=>x.id===r)||{}).rev||1]));
  ncLog(n,`Alta como ${NC_NIVEL[n.nivel].lbl.toLowerCase()}${n.origen?` desde la ejecución ${n.origen.ejecucion} de ${n.origen.ensayo}`:""}`);
  S.ncs.push(n); persist(); UI.ncSign=null; select("nc",n.id); return n;}
export function ncFromExec(tid,eid){const t=S.ensayos.find(x=>x.id===tid), e=exById(eid); if(!t||!e) return;
  const ev=execEval(t,e), out=t.criterios.filter(c=>["DEG","FALLO"].includes(ev.per[c.id])), lvl=esVeredicto(t)?VEREDICTO_LVL[e.veredicto]:ev.lvl;
  const nivel=lvl==="FALLO"?"bloqueante":lvl==="DEG"?"degradante":"sin_impacto";
  const desc=out.length?out.map(c=>`${c.nombre}: medido ${fmt(e.valores[c.id])} ${c.unidad} (aceptable ${sym(c)} ${fmt(c.acc)}, límite ${sym(c)} ${fmt(c.lim)}) → ${TEST_ST[ev.per[c.id]].lbl.toLowerCase()}`).join("\n"):esVeredicto(t)&&e.veredicto?`Veredicto: ${VEREDICTO[e.veredicto]}. ${e.conclusion||""}`:"";
  return ncNew({titulo:`${t.id}: ${lvl&&TEST_ST[lvl]?TEST_ST[lvl].lbl.toLowerCase():"incidencia"} en ${out.length?out.map(c=>c.nombre.toLowerCase()).join(", "):t.nombre}`,descripcion:desc,nivel,origen:{ensayo:t.id,ejecucion:e.id,criterios:out.map(c=>c.id)},
    requisitos:t.verifica.filter(r=>C.R[r]&&!esRetirado(C.R[r])),subsistemas:t.subsistemas.slice(),aeronave:e.aeronave||"",responsable:(e.firmantes&&e.firmantes.resp)||""});}
export function ncGuard(n){if(!n) return true; if(ncLocked(n)){toast("La no conformidad está cerrada: hay que reabrirla con firma para modificarla."); return true;} return false;}
export function ncSet(id,k,v){const n=ncById(id); if(ncGuard(n)) return; if(k==="nivel") return ncSetNivel(id,v);
  if(k==="disposicion"&&v==="concesion"&&n.nivel==="bloqueante"){toast("Una NC bloqueante no se puede aceptar con concesión. Si es aceptable, baja antes su nivel con firma."); renderAll(); return;}
  n[k]=v; if(k==="disposicion") ncLog(n,`Disposición: ${NC_DISP[v]||"sin decidir"}`); persist(); renderAll();}
export function ncSetNivel(id,v){const n=ncById(id); if(ncGuard(n)||!NC_NIVEL[v]||v===n.nivel) return;
  if(NC_NIVEL[v].r<NC_NIVEL[n.nivel].r){UI.ncSign={id,accion:"nivel",nivel:v,err:""}; renderAll(); return;}
  ncLog(n,`Nivel: ${NC_NIVEL[n.nivel].lbl} → ${NC_NIVEL[v].lbl}`); n.nivel=v; persist(); renderAll();}
export function ncAddRef(id,k,inp){const n=ncById(id); if(ncGuard(n)) return; const v=inp.value.trim(); if(!v) return;
  const ok=k==="requisitos"?reqActivos().some(r=>r.id===v):S.subsistemas.some(s=>s.id===v); if(!ok){toast(`${v} no existe en el proyecto.`); return;}
  if(!n[k].includes(v)){n[k].push(v); if(k==="requisitos") (n.revs0=n.revs0||{})[v]=(C.R[v]||{}).rev||1; ncLog(n,`Añade ${k==="requisitos"?"requisito":"subsistema"} ${v}`);} persist(); renderAll();}
export function ncDelRef(id,k,v){const n=ncById(id); if(ncGuard(n)) return; n[k]=n[k].filter(x=>x!==v); ncLog(n,`Quita ${k==="requisitos"?"requisito":"subsistema"} ${v}`); persist(); renderAll();}
export function ncSetVerif(id,eid){const n=ncById(id); if(ncGuard(n)) return; n.verificacion=eid?{ejecucion:eid,ensayo:(exById(eid)||{}).ensayo}:null; persist(); renderAll();}
/* Ejecuciones candidatas a demostrar la corrección */
export function ncVerifCands(n){const acts=new Set(S.ensayos.filter(t=>(n.origen&&t.id===n.origen.ensayo)||t.verifica.some(r=>n.requisitos.includes(r))).map(t=>t.id));
  return (S.ejecuciones||[]).filter(e=>(!acts.size||acts.has(e.ensayo))&&!(n.origen&&e.id===n.origen.ejecucion)).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));}
export function ncVerifIssues(n){const out=[], v=n.verificacion, e=v&&exById(v.ejecucion), t=e&&C.TT[e.ensayo];
  if(!e||!t){out.push("Falta enlazar la ejecución de re-verificación."); return out;}
  const o=n.origen&&exById(n.origen.ejecucion); if(o&&(e.id===o.id)) out.push("La re-verificación no puede ser la misma ejecución que originó la NC.");
  if(o&&String(e.fecha)<String(o.fecha)) out.push("La ejecución de re-verificación es anterior a la que originó la NC.");
  if(!o&&String(e.fecha)<String(n.creada).slice(0,10)) out.push("La ejecución de re-verificación es anterior a la apertura de la NC.");
  if(validity(e)!=="OK") out.push(`La ejecución ${e.id} todavía no es válida como evidencia.`);
  else if(!["OK","DESV"].includes(execState(t,e))) out.push(`El resultado de ${e.id} es «${TEST_ST[execState(t,e)].lbl}»: debe ser OK.`);
  if(!isClosed(t,e)) out.push(`La ejecución ${e.id} no está firmada y cerrada.`);
  return out;}
/* Qué falta para poder cerrar según la disposición */
export function ncCloseIssues(n){const out=[];
  if(!String(n.titulo||"").trim()) out.push("Falta el título.");
  if(!n.disposicion){out.push("Falta decidir la disposición."); return out;}
  if(n.disposicion==="corregir"){ if(!String(n.accion||"").trim()) out.push("Falta describir la acción correctiva."); out.push(...ncVerifIssues(n)); }
  if(n.disposicion==="cambio_req"){ if(!n.requisitos.some(r=>C.R[r]&&(C.R[r].rev||1)>((n.revs0||{})[r]||1))) out.push("Ningún requisito afectado tiene una revisión nueva desde que se abrió la NC."); out.push(...ncVerifIssues(n)); }
  if(n.disposicion==="concesion"){ if(n.nivel==="bloqueante") out.push("Una NC bloqueante no admite concesión: baja antes su nivel con firma."); if(!String(n.justificacion||"").trim()) out.push("Falta la justificación técnica de la concesión."); }
  if(n.disposicion==="anular"&&!String(n.justificacion||"").trim()) out.push("Falta la justificación de la anulación.");
  return out;}
export function ncStepIssues(n,to){const out=[];
  if(to==="disposicion"){ if(!String(n.causa||"").trim()) out.push("Falta la causa raíz."); if(!n.disposicion) out.push("Falta decidir la disposición."); if(n.disposicion==="concesion"&&n.nivel==="bloqueante") out.push("Una NC bloqueante no admite concesión."); }
  if(to==="implementada"){ if(["corregir","cambio_req"].includes(n.disposicion)&&!String(n.accion||"").trim()) out.push("Falta describir la acción."); if(["concesion","anular"].includes(n.disposicion)&&!String(n.justificacion||"").trim()) out.push("Falta la justificación."); }
  if(to==="verificada") out.push(...ncCloseIssues(n));
  return out;}
export function ncAdvance(id,dir){const n=ncById(id); if(ncGuard(n)) return; const i=NC_ESTADOS.indexOf(n.estado), to=NC_ESTADOS[i+dir]; if(!to||to==="cerrada") return;
  if(dir>0){const iss=ncStepIssues(n,to); if(iss.length){toast(iss[0]); return;}}
  ncLog(n,`Estado: ${NC_EST[n.estado]} → ${NC_EST[to]}`); n.estado=to; persist(); renderAll();}
export const ncRolesFor=acc=>acc==="concesion"?["chief"]:["chief","cal"];
export function ncOpenSign(id,accion){const n=ncById(id); if(!n) return;
  if(accion==="cerrar"){ if(n.estado!=="verificada"&&n.disposicion!=="anular"){toast("Avanza la NC hasta «Eficacia verificada» antes de cerrarla."); return;} const iss=ncCloseIssues(n); if(iss.length){toast(iss[0]); return;} }
  UI.ncSign={id,accion,err:""}; renderAll();}
export async function ncDoSign(){
  const F=UI.ncSign, n=F&&ncById(F.id); if(!n) return; const sg=signerById(gv("ncs-f")), pass=gv("ncs-p"), motivo=gv("ncs-m").trim();
  const fail=m=>{F.err=m; F.busy=false; renderAll();};
  const conc=F.accion==="cerrar"&&n.disposicion==="concesion", roles=ncRolesFor(conc?"concesion":F.accion);
  if(!sg) return fail("Elige tu clave de firmante."); if(sg.revocada) return fail("Esa clave está revocada.");
  const rol=roles.find(r=>rolePeople(r).includes(sg.nombre)); if(!rol) return fail(conc?"La concesión solo puede firmarla un Chief Engineer.":"Solo pueden firmar Chief Engineer o Calidad.");
  if((F.accion==="nivel"||F.accion==="reabrir")&&!motivo) return fail("Indica el motivo.");
  if(F.accion==="cerrar"){const iss=ncCloseIssues(n); if(iss.length) return fail(iss[0]);}
  F.busy=true; F.err=""; renderAll();
  try{const key=await unlockKey(sg,pass), now=new Date().toISOString(); n.firmas=n.firmas||[];
    const mk=async(tipo,detalle)=>{const f={tipo,detalle,rol,firmanteId:sg.id,nombre:sg.nombre,fp:sg.fp,fecha:now,hash:ncHash(n)}; f.sig=await signStr(key,ncPayload(n,f)); n.firmas.push(f); return f;};
    if(F.accion==="nivel"){const de=n.nivel; n.nivel=F.nivel; await mk("nivel",`${de} -> ${F.nivel}: ${motivo}`); ncLog(n,`Nivel rebajado con firma de ${sg.nombre}: ${NC_NIVEL[de].lbl} → ${NC_NIVEL[F.nivel].lbl}. Motivo: ${motivo}`); toast("Nivel rebajado.");}
    else if(F.accion==="reabrir"){const was=n.estado; n.estado="analisis"; delete n.cerradaEn; await mk("reapertura",motivo); ncLog(n,`Reabierta por ${sg.nombre} (estaba ${NC_EST[was].toLowerCase()}). Motivo: ${motivo}`); toast("No conformidad reabierta: vuelve a aplicar su restricción.");}
    else if(n.disposicion==="anular"){n.estado="anulada"; n.cerradaEn=now; await mk("anulacion",n.justificacion); ncLog(n,`Anulada con firma de ${sg.nombre}`); toast("No conformidad anulada.");}
    else {n.estado="cerrada"; n.cerradaEn=now; n.revsCierre=Object.fromEntries(n.requisitos.map(r=>[r,(C.R[r]||{}).rev||1])); await mk("cierre",NC_DISP[n.disposicion]); ncLog(n,`Cerrada con firma de ${sg.nombre} (${rolName(rol)}). Disposición: ${NC_DISP[n.disposicion]}`); toast(conc?"Cerrada con concesión: los requisitos quedan «verificados con concesión».":"No conformidad cerrada: deja de restringir.");}
    UI.ncSign=null; persist(); renderAll();}
  catch(err){fail(err.message||"No se pudo firmar.");}
}
export async function ncDelete(id){const n=ncById(id); if(!n) return; if((n.firmas||[]).length){toast("Tiene firmas: no se puede borrar. Anúlala con justificación."); return;}
  if(!await askConfirm({titulo:`Eliminar ${id}`,texto:"La no conformidad no tiene firmas y se borra por completo. Si ya no aplica, puedes anularla con justificación."})) return; S.ncs=S.ncs.filter(x=>x.id!==id); UI.ncDel=null; UI.sel=null; persist(); renderAll(); toast(`${id} eliminada.`);}

/* ---- Presentación ---- */
export const ncChip=n=>chip(NC_NIVEL[n.nivel].h,NC_NIVEL[n.nivel].lbl);
export const ncEstChip=n=>chip(n.estado==="cerrada"?(ncFirmaOk(n)?"verde":"ambar"):n.estado==="anulada"?"gris":"azul",NC_EST[n.estado]+((ncLocked(n)&&!ncFirmaOk(n))?" · firma no válida":""));
export const ncLink=id=>{const n=ncById(id); return n?`<span class="idchip h-${NC_NIVEL[n.nivel].h}" data-accion="event.stopPropagation();select('nc','${esc(id)}')" title="${esc(n.titulo)}">${esc(id)}</span>`:esc(id);};
/* Marcas junto al estado de un requisito */
export function reqNcMarks(id){let h=""; const own=(C.reqNcOwn[id]||[]), eff=(C.reqNc[id]||[]), conc=(C.reqConc[id]||[]);
  if(eff.length) h+=` <span class="sub">${C.reqNcH[id]==="rojo"?"Bloqueado":C.reqNcH[id]==="ambar"?"Limitado":"Afectado"} por ${eff.slice(0,3).map(ncLink).join(" ")}</span>`;
  else if(own.length) h+=` <span class="sub">Aviso ${own.slice(0,3).map(ncLink).join(" ")}</span>`;
  if(conc.length&&C.reqEff[id]==="verde") h+=` <span class="sub conc">con concesión ${conc.slice(0,2).map(ncLink).join(" ")}</span>`;
  return h;}
export function reqNcNote(id){let h=""; const own=(C.reqNcOwn[id]||[]).map(ncById).filter(Boolean), inh=(C.reqNc[id]||[]).filter(x=>!(C.reqNcOwn[id]||[]).includes(x)), conc=C.reqConc[id]||[];
  own.sort((a,b)=>NC_NIVEL[b.nivel].r-NC_NIVEL[a.nivel].r).forEach(n=>{h+=`<div class="note h-${NC_NIVEL[n.nivel].h}"><b>${NC_NIVEL[n.nivel].efecto} ${ncLink(n.id)}</b> · ${esc(n.titulo)} · ${NC_EST[n.estado].toLowerCase()}. ${n.nivel==="bloqueante"?"Sigue en rojo aunque la evidencia sea buena, hasta que la NC se cierre con firma.":n.nivel==="degradante"?"No puede pasar de ámbar hasta que la NC se cierre con firma.":"No restringe el estado."}</div>`;});
  if(inh.length) h+=`<div class="note h-ambar"><b>Restricción heredada</b> de requisitos derivados: ${inh.map(ncLink).join(" ")}</div>`;
  if(conc.length&&C.reqEff[id]==="verde") h+=`<div class="note h-verde"><b>Verificado con concesión.</b> Aceptado tal cual por el Chief Engineer en ${conc.map(ncLink).join(" ")}.</div>`;
  return h;}
export function ssNcNote(id){const l=C.ssNc[id]||[]; return l.length?`<div class="note h-${l.some(x=>ncById(x).nivel==="bloqueante")?"rojo":"ambar"}"><b>No conformidades abiertas que lo restringen:</b> ${l.map(ncLink).join(" ")}</div>`:"";}
export function execNcBlock(t,e){const l=(S.ncs||[]).filter(n=>n.origen&&n.origen.ejecucion===e.id), ver=(S.ncs||[]).filter(n=>n.verificacion&&n.verificacion.ejecucion===e.id);
  return `<div class="sec"><h3>No conformidades</h3>${l.length?`<div class="panel list">${l.map(ncRow).join("")}</div>`:'<p class="muted" style="margin:0;font-size:13px">Esta ejecución no ha originado ninguna.</p>'}${ver.length?`<p class="muted" style="margin:6px 0 0;font-size:13px">Re-verifica: ${ver.map(n=>ncLink(n.id)).join(" ")}</p>`:""}<div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="ncFromExec('${esc(t.id)}','${esc(e.id)}')">Abrir no conformidad desde esta ejecución</button></div></div>`;}
/* Aviso al abrir una ejecución nueva */
export function ncExecWarn(t){const l=(S.ncs||[]).filter(n=>n.nivel==="bloqueante"&&ncRestringe(n)&&((n.subsistemas||[]).some(s=>t.subsistemas.includes(s))||(n.requisitos||[]).some(r=>t.verifica.includes(r))));
  const ac=(S.ncs||[]).filter(n=>n.nivel==="bloqueante"&&ncRestringe(n)&&n.aeronave&&!l.includes(n));
  if(!l.length&&!ac.length) return "";
  return `<div class="note h-rojo"><b>Aviso: hay no conformidades bloqueantes abiertas.</b>${l.length?` Afectan a los requisitos o subsistemas de esta actividad: ${l.map(n=>ncLink(n.id)).join(" ")}.`:""}${ac.length?` En aeronaves: ${ac.map(n=>`${ncLink(n.id)} (${esc(n.aeronave)})`).join(", ")}.`:""} Puedes abrir la ejecución igualmente.</div>`;}
export function ncRow(n){const late=n.fechaObjetivo&&ncRestringe(n)&&n.fechaObjetivo<new Date().toISOString().slice(0,10);
  return `<div class="row" data-accion="select('nc','${esc(n.id)}')"><span class="rowname"><span class="mono" style="font-weight:600">${esc(n.id)}</span><span>${esc(n.titulo||"(sin título)")}<br><span class="sub">${n.origen?`${esc(n.origen.ensayo)} · ${esc(n.origen.ejecucion)} · `:""}${n.requisitos.length} ${n.requisitos.length===1?"requisito":"requisitos"}${n.responsable?" · "+esc(n.responsable):""}${n.fechaObjetivo?` · objetivo <span class="${late?"txt-rojo":""}">${fdate(n.fechaObjetivo)}${late?" (vencida)":""}</span>`:""}</span></span></span><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end">${ncChip(n)}${ncEstChip(n)}</span></div>`;}
UI.ncF=UI.ncF||{est:"abiertas",nivel:"",q:""};
export function ncCounts(){const o={bloqueante:0,degradante:0,sin_impacto:0,total:0}; (S.ncs||[]).forEach(n=>{if(ncRestringe(n)){o[n.nivel]++; o.total++;}}); return o;}
export function viewNC(){
  const f=UI.ncF, all=S.ncs||[], q=f.q.trim().toLowerCase(), c=ncCounts();
  const list=all.filter(n=>(f.est==="abiertas"?ncRestringe(n):f.est==="cerradas"?!ncRestringe(n):true)&&(!f.nivel||n.nivel===f.nivel)&&(!q||[n.id,n.titulo,n.descripcion,n.responsable,...n.requisitos,...n.subsistemas].join(" ").toLowerCase().includes(q)))
    .sort((a,b)=>(ncRestringe(b)-ncRestringe(a))||(NC_NIVEL[b.nivel].r-NC_NIVEL[a.nivel].r)||String(b.creada).localeCompare(String(a.creada)));
  const o=(v,l,cur)=>`<option value="${v}" ${cur===v?"selected":""}>${l}</option>`;
  return `<div class="fbar" role="search"><input class="inp" type="search" placeholder="Filtrar por texto, requisito o responsable" value="${esc(f.q)}" data-cambio="uiPon(['ncF','q'],this.value)" aria-label="Filtrar">
      <select class="inp" aria-label="Estado" data-cambio="uiPon(['ncF','est'],this.value)">${o("abiertas","Abiertas",f.est)}${o("cerradas","Cerradas y anuladas",f.est)}${o("todas","Todas",f.est)}</select>
      <select class="inp" aria-label="Nivel" data-cambio="uiPon(['ncF','nivel'],this.value)">${o("","Todos los niveles",f.nivel)}${Object.keys(NC_NIVEL).map(k=>o(k,NC_NIVEL[k].lbl,f.nivel)).join("")}</select><span class="fcount">${list.length} de ${all.length}</span></div>
    <div class="toolbar" style="flex-wrap:wrap"><button class="btn primary" data-accion="ncNew()">Nueva no conformidad</button><button class="btn" data-accion="exportNcCSV()">Exportar CSV</button>
      <span class="legend" style="margin:0">${chip("rojo",`${c.bloqueante} bloqueantes`)}${chip("ambar",`${c.degradante} degradantes`)}${chip("gris",`${c.sin_impacto} sin impacto`)}</span></div>
    <p class="muted" style="margin:0;font-size:12.5px">Mientras está abierta, una NC bloqueante mantiene en rojo sus requisitos y una degradante los limita a ámbar, aunque la evidencia sea buena. La restricción solo se levanta al cerrarla con firma de Chief Engineer o Calidad.</p>
    <div class="panel list">${list.length?listChunk("nc",list,ncRow,150):'<div class="p muted">Ninguna no conformidad con estos filtros.</div>'}</div>`;}
export function ncSignForm(n){const F=UI.ncSign; if(!F||F.id!==n.id) return "";
  const conc=F.accion==="cerrar"&&n.disposicion==="concesion", roles=ncRolesFor(conc?"concesion":F.accion), ppl=new Set(roles.flatMap(rolePeople));
  const sgs=(S.firmantes||[]).filter(s=>!s.revocada&&ppl.has(s.nombre));
  const tit={cerrar:n.disposicion==="anular"?"Anular con firma":conc?"Cerrar con concesión (firma del Chief Engineer)":"Cerrar con firma",nivel:`Rebajar el nivel a «${NC_NIVEL[F.nivel||n.nivel].lbl}»`,reabrir:"Reabrir con firma"}[F.accion];
  return `<div class="panel p stack" style="border-color:var(--accent)"><h3 style="font-size:15px">${tit}</h3>
    <p class="muted" style="margin:0;font-size:12.5px">${conc?"Solo puede firmar un Chief Engineer, como autoridad técnica.":"Puede firmar un Chief Engineer o Calidad."}${F.accion==="nivel"?" Rebajar el nivel cambia lo que se ve en rojo o ámbar, por eso exige firma.":""}</p>
    ${sgs.length?"":`<div class="werr">Ninguna persona de ${roles.map(rolName).join(" o ")} tiene clave de firmante. Créala en la pestaña Firmantes.</div>`}
    ${F.accion==="nivel"||F.accion==="reabrir"?`<label class="f" for="ncs-m">Motivo<input class="inp" id="ncs-m" placeholder="Obligatorio"></label>`:'<input type="hidden" id="ncs-m" value="">'}
    <div class="formgrid"><label class="f" for="ncs-f">Clave de firmante<select class="inp" id="ncs-f">${sgs.map(s=>`<option value="${esc(s.id)}">${esc(s.nombre)}</option>`).join("")}</select></label>
      <label class="f" for="ncs-p">Frase de paso<input class="inp" type="password" id="ncs-p" autocomplete="off"></label></div>
    ${F.err?`<div class="werr">${esc(F.err)}</div>`:""}
    <div class="toolbar"><button class="btn primary" ${F.busy||!sgs.length?"disabled":""} data-accion="ncDoSign()">${F.busy?"Firmando…":"Firmar"}</button><button class="btn" data-accion="uiPon('ncSign',null)">Cancelar</button></div></div>`;}
export function drawerNC(id){
  const n=ncById(id); if(!n) return ""; const lk=ncLocked(n), dis=lk?"disabled":"", i=NC_ESTADOS.indexOf(n.estado), next=NC_ESTADOS[i+1], prev=NC_ESTADOS[i-1];
  const inp=(k,lbl,ph,type)=>`<label class="f">${lbl}<input class="inp" ${type?`type="${type}"`:""} value="${esc(n[k]||"")}" placeholder="${esc(ph||"")}" ${dis} data-cambio="ncSet('${esc(id)}','${k}',this.value)"></label>`;
  const ta=(k,lbl,ph,rows)=>`<label class="f">${lbl}<textarea class="inp" rows="${rows||2}" placeholder="${esc(ph||"")}" ${dis} data-cambio="ncSet('${esc(id)}','${k}',this.value)">${esc(n[k]||"")}</textarea></label>`;
  const refs=(k,lbl,hf)=>`<div><div class="muted" style="font-size:12px;margin-bottom:4px">${lbl}</div><div class="causes">${n[k].map(x=>`<span class="idchip h-${hf(x)||"gris"}" data-accion="select('${k==="requisitos"?"req":"ss"}','${esc(x)}')">${esc(x)}${lk?"":` <b data-accion="event.stopPropagation();ncDelRef('${esc(id)}','${k}','${esc(x)}')" title="Quitar" style="cursor:pointer">×</b>`}</span>`).join("")||'<span class="sub">Ninguno</span>'}</div>${lk?"":`<input class="inp" style="margin-top:6px;max-width:260px" placeholder="Añadir por código y pulsar Intro" list="dl-${k}" data-cambio="ncAddRef('${esc(id)}','${k}',this)">`}</div>`;
  const step=next&&next!=="cerrada"?ncStepIssues(n,next):[], closeIss=ncCloseIssues(n), cf=ncCierre(n), cs=cf?ncFirmaState(n,cf):null;
  const people=allPeople().map(p=>p.nombre), cands=["corregir","cambio_req"].includes(n.disposicion)?ncVerifCands(n):[];
  let h=`<div class="dhd">${closeBtn}<span class="mono muted" style="font-size:12px">${esc(n.id)} · abierta el ${fdt(n.creada)}${n.autor?" por "+esc(authorLabel(n.autor)):""}</span><h2>${esc(n.titulo||"No conformidad sin título")}</h2><div class="toolbar">${ncChip(n)}${ncEstChip(n)}</div>
    <div class="toolbar" style="flex-wrap:wrap"><button class="btn sm" data-accion="exportNcDoc('${esc(id)}','pdf')">Informe PDF</button><button class="btn sm" data-accion="exportNcDoc('${esc(id)}','docx')">Informe Word</button>${!(n.firmas||[]).length?`<button class="btn sm" data-accion="ncDelete('${esc(id)}')">Eliminar</button>`:""}</div></div><div class="dbody">`;
  h+=`<div class="note h-${ncRestringe(n)?NC_NIVEL[n.nivel].h:"verde"}">${ncRestringe(n)?(n.nivel==="bloqueante"?"<b>Restringe:</b> sus requisitos y subsistemas quedan en rojo hasta el cierre firmado.":n.nivel==="degradante"?"<b>Restringe:</b> sus requisitos y subsistemas no pasan de ámbar hasta el cierre firmado.":"<b>Sin restricción:</b> solo se muestra como aviso en los elementos afectados."):n.estado==="anulada"?"<b>Anulada:</b> no tiene efecto.":n.disposicion==="concesion"?"<b>Cerrada con concesión:</b> los requisitos afectados cuentan como «verificados con concesión».":"<b>Cerrada:</b> ya no restringe."}${lk&&!ncFirmaOk(n)?" <b>La firma de cierre no es válida, así que vuelve a restringir.</b>":""}</div>`;
  h+=ncSignForm(n);
  h+=`<datalist id="dl-requisitos">${reqActivos().slice(0,1500).map(r=>`<option value="${esc(r.id)}">${esc(r.texto.slice(0,60))}</option>`).join("")}</datalist><datalist id="dl-subsistemas">${S.subsistemas.map(s=>`<option value="${esc(s.id)}">${esc(s.nombre)}</option>`).join("")}</datalist><datalist id="dl-personas">${people.map(p=>`<option value="${esc(p)}">`).join("")}</datalist>`;
  h+=`<div class="sec"><h3>1 · Descripción y nivel</h3><div class="stack" style="gap:8px">${inp("titulo","Título","Qué no cumple")}${ta("descripcion","Descripción","Qué se observó, dónde y en qué condiciones",3)}
    <div class="formgrid"><label class="f">Nivel<select class="inp" ${dis} data-cambio="ncSet('${esc(id)}','nivel',this.value)">${Object.keys(NC_NIVEL).map(k=>`<option value="${k}" ${n.nivel===k?"selected":""}>${NC_NIVEL[k].lbl}</option>`).join("")}</select></label>
      <label class="f">Responsable<input class="inp" list="dl-personas" value="${esc(n.responsable||"")}" ${dis} data-cambio="ncSet('${esc(id)}','responsable',this.value)"></label>${inp("fechaObjetivo","Fecha objetivo","","date")}
      <label class="f">Aeronave<select class="inp" ${dis} data-cambio="ncSet('${esc(id)}','aeronave',this.value)"><option value="">No aplica</option>${(S.aeronaves||[]).map(a=>`<option value="${esc(a.sn)}" ${n.aeronave===a.sn?"selected":""}>${esc(a.sn)}</option>`).join("")}</select></label></div>
    <p class="muted" style="margin:0;font-size:12px">Subir el nivel es libre. Rebajarlo exige firma de Chief Engineer o Calidad.</p>
    ${n.origen?`<p style="margin:0;font-size:13px">Origen: <span class="idchip h-${(C.test[n.origen.ensayo]||{}).h||"gris"}" data-accion="openExec('${esc(n.origen.ensayo)}','${esc(n.origen.ejecucion)}')">${esc(n.origen.ensayo)} · ${esc(n.origen.ejecucion)}</span> <span class="muted">La ejecución de origen se puede firmar y cerrar igualmente: es el registro de lo que pasó.</span></p>`:""}
    ${refs("requisitos","Requisitos afectados",x=>C.reqEff[x])}${refs("subsistemas","Subsistemas afectados",x=>C.ssEff[x])}</div></div>`;
  h+=`<div class="sec"><h3>2 · Análisis y disposición</h3><div class="stack" style="gap:8px">${ta("causa","Causa raíz","Por qué ocurrió")}
    <label class="f">Disposición<select class="inp" ${dis} data-cambio="ncSet('${esc(id)}','disposicion',this.value)"><option value="">Sin decidir</option>${Object.keys(NC_DISP).map(k=>`<option value="${k}" ${n.disposicion===k?"selected":""} ${k==="concesion"&&n.nivel==="bloqueante"?"disabled":""}>${NC_DISP[k]}${k==="concesion"&&n.nivel==="bloqueante"?" — no disponible en bloqueante":""}</option>`).join("")}</select></label>
    ${["corregir","cambio_req"].includes(n.disposicion)?ta("accion",n.disposicion==="corregir"?"Acción correctiva":"Cambio del requisito y acción","Qué se hace, quién y cómo se comprueba"):""}
    ${["concesion","anular"].includes(n.disposicion)?ta("justificacion",n.disposicion==="concesion"?"Justificación técnica de la concesión":"Justificación de la anulación","Obligatoria",3):""}
    ${n.disposicion==="concesion"?'<p class="muted" style="margin:0;font-size:12px">La concesión la firma siempre el Chief Engineer. Los requisitos quedarán como «verificados con concesión», con referencia a esta NC.</p>':""}
    ${n.disposicion==="cambio_req"?`<p class="muted" style="margin:0;font-size:12px">Revisión de los requisitos al abrir la NC → ahora: ${n.requisitos.map(r=>`${esc(r)} rev ${(n.revs0||{})[r]||1} → ${(C.R[r]||{}).rev||1}`).join(" · ")||"—"}</p>`:""}</div></div>`;
  if(["corregir","cambio_req"].includes(n.disposicion)){const vi=ncVerifIssues(n);
    h+=`<div class="sec"><h3>3 · Verificación de eficacia</h3><label class="f">Ejecución de re-verificación<select class="inp" ${dis} data-cambio="ncSetVerif('${esc(id)}',this.value)"><option value="">Sin enlazar</option>${cands.slice(0,200).map(e=>{const t=C.TT[e.ensayo]; return `<option value="${esc(e.id)}" ${n.verificacion&&n.verificacion.ejecucion===e.id?"selected":""}>${esc(e.id)} · ${esc(e.ensayo)} · ${fdate(e.fecha)} · ${t?TEST_ST[execState(t,e)].lbl:""}${t&&isClosed(t,e)?" · firmada":""}</option>`;}).join("")}</select></label>
      ${vi.length?`<div class="note h-azul" style="margin-top:6px">Para cerrar hace falta una ejecución posterior, válida, con resultado OK y firmada:<ul style="margin:4px 0 0;padding-left:18px">${vi.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:'<div class="note h-verde" style="margin-top:6px">La ejecución enlazada demuestra la corrección.</div>'}</div>`;}
  h+=`<div class="sec"><h3>Flujo y cierre</h3><div class="ncflow">${NC_ESTADOS.map((s,k)=>`<span class="${n.estado==="anulada"?"":k<i?"done":k===i?"cur":""}">${NC_EST[s]}</span>`).join("")}${n.estado==="anulada"?'<span class="cur">Anulada</span>':""}</div>`;
  if(!lk){
    h+=`<div class="toolbar" style="flex-wrap:wrap;margin-top:8px">${prev?`<button class="btn sm" data-accion="ncAdvance('${esc(id)}',-1)">← ${NC_EST[prev]}</button>`:""}${next&&next!=="cerrada"&&n.disposicion!=="anular"?`<button class="btn sm primary" ${step.length?"disabled":""} data-accion="ncAdvance('${esc(id)}',1)">Pasar a «${NC_EST[next]}»</button>`:""}
      ${n.disposicion==="anular"?`<button class="btn sm primary" ${closeIss.length?"disabled":""} data-accion="ncOpenSign('${esc(id)}','cerrar')">Anular con firma…</button>`:n.estado==="verificada"?`<button class="btn sm primary" ${closeIss.length?"disabled":""} data-accion="ncOpenSign('${esc(id)}','cerrar')">Cerrar con firma…</button>`:""}</div>`;
    const miss=n.disposicion==="anular"||n.estado==="verificada"?closeIss:step;
    if(miss.length) h+=`<ul class="muted" style="margin:6px 0 0;padding-left:18px;font-size:12.5px">${miss.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`;
  } else h+=`<dl class="meta" style="margin-top:8px"><dt>${n.estado==="anulada"?"Anulada":"Cerrada"}</dt><dd>${fdt(n.cerradaEn)}</dd><dt>Firma</dt><dd>${cf?`${esc(cf.nombre)} (${esc(rolName(cf.rol))}) · ${chip(cs[0],cs[1])}<br><span class="fpc">${fpShort(cf.fp)}</span>`:"—"}</dd><dt>Disposición</dt><dd>${esc(NC_DISP[n.disposicion]||"—")}</dd></dl><div class="toolbar" style="margin-top:8px"><button class="btn sm" data-accion="ncOpenSign('${esc(id)}','reabrir')">Reabrir con firma…</button></div>`;
  h+=`</div>`;
  const fs=(n.firmas||[]); if(fs.length) h+=`<div class="sec"><h3>Firmas</h3><div class="panel list">${fs.slice().reverse().map(f=>{const st=f.tipo==="cierre"||f.tipo==="anulacion"?(f===cf?ncFirmaState(n,f):["gris","Sustituida"]):ncFirmaState(n,f); return `<div class="row" style="cursor:default"><span class="rowname"><b>${({cierre:"Cierre",anulacion:"Anulación",nivel:"Rebaja de nivel",reapertura:"Reapertura"})[f.tipo]}</b><span>${esc(f.nombre)} (${esc(rolName(f.rol))}) · ${fdt(f.fecha)}<br><span class="sub">${esc(f.detalle||"")}</span></span></span>${chip(st[0],st[1])}</div>`;}).join("")}</div></div>`;
  h+=`<div class="sec"><h3>Historial</h3><div class="panel list" style="max-height:220px;overflow:auto">${(n.hist||[]).slice().reverse().map(x=>`<div class="row" style="cursor:default"><span class="rowname"><span class="mono muted" style="font-size:11.5px">${fdt(x.fecha)}</span><span>${esc(x.cambio)}${x.autor?` <span class="sub">· ${esc(authorLabel(x.autor))}</span>`:""}</span></span></div>`).join("")}</div></div></div>`;
  return h;}

/* ---- Exportación ---- */
export function ncCsvRows(){const head=["id","titulo","descripcion","nivel","estado","disposicion","responsable","fecha_objetivo","creada","cerrada","actividad_origen","ejecucion_origen","requisitos","subsistemas","aeronave","causa_raiz","accion","justificacion","ejecucion_verificacion","firmada_por","restringe"];
  return {head,rows:(S.ncs||[]).map(n=>{const cf=ncCierre(n); return [n.id,n.titulo,n.descripcion,NC_NIVEL[n.nivel].lbl,NC_EST[n.estado],NC_DISP[n.disposicion]||"",n.responsable||"",n.fechaObjetivo||"",String(n.creada||"").slice(0,10),String(n.cerradaEn||"").slice(0,10),n.origen?n.origen.ensayo:"",n.origen?n.origen.ejecucion:"",n.requisitos.join(","),n.subsistemas.join(","),n.aeronave||"",n.causa||"",n.accion||"",n.justificacion||"",n.verificacion?n.verificacion.ejecucion:"",ncLocked(n)&&cf?cf.nombre:"",ncRestringe(n)?"Sí":"No"];})};}
export function exportNcCSV(){const {head,rows}=ncCsvRows(); if(!rows.length){toast("No hay no conformidades que exportar."); return;} saveFile(`No-conformidades-${projSlug()}-${fileStamp()}.csv`,toCSV(head,rows));}
export function ncDoc(n){const cf=ncCierre(n), o=n.origen&&exById(n.origen.ejecucion), t=n.origen&&C.TT[n.origen.ensayo];
  const secs=[{kv:[["Proyecto",`${S.proyecto.nombre} · ${S.proyecto.fase||""}`],["No conformidad",`${n.id} · ${n.titulo}`],["Nivel",NC_NIVEL[n.nivel].lbl],["Estado",NC_EST[n.estado]],["Abierta",fdt(n.creada)],["Responsable",n.responsable||"—"],["Fecha objetivo",n.fechaObjetivo?fdate(n.fechaObjetivo):"—"],["Aeronave",n.aeronave||"—"]]},
    {h:"Descripción",p:n.descripcion||"—"},
    ...(t&&o?[{h:"Origen",kv:[["Actividad",`${t.id} · ${t.nombre}`],["Ejecución",`${o.id} · ${fdate(o.fecha)}`],["Configuración",`HW ${o.hw} · SW ${o.sw}`]]},
      ...((n.origen.criterios||[]).length?[{h:"Incumplimientos",table:{cols:["Criterio","Medido","Aceptable","Límite"],rows:t.criterios.filter(c=>n.origen.criterios.includes(c.id)).map(c=>[c.nombre,`${fmt(o.valores[c.id])} ${c.unidad}`,`${sym(c)} ${fmt(c.acc)}`,`${sym(c)} ${fmt(c.lim)}`])}}]:[])]:[]),
    {h:"Requisitos afectados",list:n.requisitos.length?n.requisitos.map(r=>`${r}: ${C.R[r]?C.R[r].texto:""}`):["Ninguno"]},{h:"Subsistemas afectados",list:n.subsistemas.length?n.subsistemas.map(x=>`${x}: ${C.SS[x]?C.SS[x].nombre:""}`):["Ninguno"]},
    {h:"Causa raíz",p:n.causa||"Pendiente de análisis."},{h:"Disposición",p:NC_DISP[n.disposicion]||"Sin decidir."},
    ...(n.accion?[{h:"Acción",p:n.accion}]:[]),...(n.justificacion?[{h:"Justificación",p:n.justificacion}]:[]),
    ...(n.verificacion?[{h:"Verificación de eficacia",p:(e=>e?`Ejecución ${e.id} de ${e.ensayo}, ${fdate(e.fecha)}.`:"—")(exById(n.verificacion.ejecucion))}]:[]),
    ...((n.firmas||[]).length?[{h:"Firmas electrónicas",table:{cols:["Acto","Firmante","Rol","Fecha","Huella de la clave","Detalle"],rows:n.firmas.map(f=>[({cierre:"Cierre",anulacion:"Anulación",nivel:"Rebaja de nivel",reapertura:"Reapertura"})[f.tipo],f.nombre,rolName(f.rol),fdt(f.fecha),fpShort(f.fp),f.detalle||""])}}]:[]),
    {h:"Historial",table:{cols:["Fecha","Cambio","Autor"],rows:(n.hist||[]).map(x=>[fdt(x.fecha),x.cambio,authorLabel(x.autor)])}},
    {firmas:["Emitido por","Chief Engineer o Calidad"]}];
  return {codigo:`${n.id}-${S.id}`,titulo:"Informe de no conformidad",v:1,en:new Date().toISOString(),huella:ncHash(n),borrador:!ncLocked(n),motivos:ncLocked(n)?[]:["la no conformidad sigue abierta"],secciones:secs};}
export async function exportNcDoc(id,fmt2){const n=ncById(id); if(!n) return; const d=ncDoc(n);
  try{ if(fmt2==="pdf"){const J=await ensurePdf(); await saveFile(`${n.id}.pdf`,docToPdf(J,d));} else await saveFile(`${n.id}.docx`,await docToDocx(d)); }catch(err){toast(err.message||"No se pudo generar el informe.");}}
