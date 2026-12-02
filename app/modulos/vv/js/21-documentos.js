import { exponer } from './global.js';
import * as __este from './21-documentos.js';
import {
  FASES, HEALTH, LVL_REQ, LVL_TEST, METODO, TEST_ST, TIPO_ACT, VEREDICTO, esVeredicto, tipoOf, // 00-config.js
  C, S, UI, persist, // 02-estado.js
  esc, fdate, fdt, fmt, hchip, medidoTxt, pl, sym, tchip, umbral, // 03-utilidades.js
  ancestorsReq, execEval, impactOfTest, progress, validityInfo, // 04-motor.js
  ESTL, SUB_DEFAULT, // 05-esquema.js
  renderAll, // 10-render.js
  closeBtn, exById, // 17-detalle.js
  allPeople, firmaIssues, rolName, rolesNeeded, // 18-roles-aeronaves.js
  histBlock, linkBlock, suspectInfo, // 22-revisiones.js
  campById, campName, // 25-campanas.js
  critReqTable, reqActivos, reqEstadoNote, // 26-importacion.js
  NC_DISP, NC_EST, NC_NIVEL, reqNcNote, ssNcNote, // 27-nc.js
  authorLabel, fpShort, // 30-cripto.js
  accLabel, signerById, // 31-firmantes.js
  execHash, firmaState, isClosed, qualState, requiresQualified, // 32-firmas.js
  lanzSeccion, // 43-tierra.js
} from './vv.js';
exponer(__este);
/* ---------- Documentos generados ---------- */
export const DOC_TYPES={
  cfg:{lbl:"Registro de configuración",cod:"CFG"}, proc:{lbl:"Procedimiento de ensayo",cod:"PRC"},
  crit:{lbl:"Hoja de criterios congelados",cod:"CRT"}, brief:{lbl:"Acta de briefing de seguridad",cod:"BRF"},
  prev:{lbl:"Hoja de inspección prevuelo",cod:"IPV"}, desv:{lbl:"Registro de desviaciones",cod:"DSV"},
  anom:{lbl:"Registro de anomalías",cod:"ANM"}, eval:{lbl:"Informe de evaluación",cod:"EVL"},
  rev:{lbl:"Hoja de revisión independiente",cod:"REV"}, nc:{lbl:"No conformidades de la ejecución",cod:"NC"},
  debr:{lbl:"Acta de debriefing",cod:"DBR"}
};
export const NOTE_DOCS=["desv","anom","debr"];
export function docOf(i){const k=i.doc!==undefined?i.doc:i.id; return k&&DOC_TYPES[k]?k:null;}
export function buildDoc(k,t,e){
  const nota=id=>{const it=e.checklist.find(i=>i.id===id); return it&&String(it.nota||"").trim();};
  const subOf=key=>{const it=e.checklist.find(i=>docOf(i)===key&&i.sub&&i.sub.length); return it?it.sub:(SUB_DEFAULT[key]||[]).map(t=>({t,estado:"pend",nota:""}));};
  const subRows=key=>subOf(key).map(x=>[x.t,ESTL[x.estado],x.nota||""]);
  const head={kv:[["Proyecto",`${S.proyecto.nombre} · ${S.proyecto.fase}`],["Ensayo",`${t.id} · ${t.nombre}`],["Nivel de la V",LVL_TEST[t.nivel]],["Entorno",t.entorno],["Ejecución",`${e.id} · ${fdate(e.fecha)}`],["Aeronave",e.aeronave||"—"],...(e.campana&&campById(e.campana)?[["Campaña",campName(e.campana)]]:[]),["Configuración",`HW ${e.hw} · SW ${e.sw}`],["Responsable",(e.firmantes&&e.firmantes.resp)||e.operador]]};
  const ev=execEval(t,e), ct=C.test[t.id], [,vtxt]=validityInfo(e);
  const objeto={h:"Objeto",list:t.verifica.map(r=>`${r}: ${C.R[r]?C.R[r].texto:""}`)};
  const critT=(meas)=>({table:{cols:["Criterio","Unidad","Objetivo","Aceptable","Límite"].concat(meas?["Medido","Nivel"]:[]),
    rows:t.criterios.map(c=>[c.nombre,c.tipo==="cual"?"cualitativo":c.unidad,umbral(c,"obj"),umbral(c,"acc"),umbral(c,"lim")].concat(meas?[medidoTxt(c,e.valores[c.id])+(e.obs&&e.obs[c.id]?` — ${e.obs[c.id]}`:""),ev.per[c.id]?TEST_ST[ev.per[c.id]].lbl:"—"]:[]))}});
  const nivel=ev.lvl?`${TEST_ST[ev.lvl].lbl}${ev.score!==null?` (puntuación ${ev.score} / 100)`:""}`:"Sin evaluar";
  const imp=impactOfTest(t.id);
  switch(k){
    case "cfg": return {titulo:"Registro de configuración",secciones:[head,{h:"Elementos bajo ensayo",table:{cols:["Código","Elemento"],rows:t.subsistemas.map(x=>[x,C.SS[x]?C.SS[x].nombre:""])}},{h:"Configuración registrada",kv:[["Hardware",e.hw],["Software",e.sw],["Registrada al cerrar la preparación",fdt(e.preCerradaEn)]]},...(e.configSnap?[{h:`Configuración de la aeronave ${e.aeronave}`,table:{cols:["Elemento","P/N","S/N","Versión"],rows:e.configSnap.map(c=>[`${c.ss}${C.SS[c.ss]?" · "+C.SS[c.ss].nombre:""}`,c.pn,c.ns,c.ver])}}]:[]),...(typeof lanzSeccion==="function"?lanzSeccion(e):[]),{firmas:["Registrado por"]}]};
    case "proc": return {titulo:({analisis:"Método de análisis",inspeccion:"Procedimiento de inspección",demostracion:"Guion de demostración"})[tipoOf(t)]||(t.entorno==="Vuelo"?"Tarjetas de ensayo en vuelo":"Procedimiento de ensayo"),secciones:[head,objeto,
      {h:"Elementos bajo ensayo",list:t.subsistemas.map(x=>`${x}: ${C.SS[x]?C.SS[x].nombre:""}`)},
      {h:"Precondiciones",list:e.checklist.filter(i=>i.fase==="pre").map(i=>i.texto+(i.ob?" (obligatorio)":""))},
      {h:"Secuencia",list:["Completar y cerrar la preparación (paso 1 del checklist).",...t.criterios.map(c=>`Medir ${c.nombre.toLowerCase()} (${c.unidad}) y registrar el valor.`),"Registrar desviaciones y anomalías con marca de tiempo durante la ejecución.","Evaluar los resultados contra los umbrales y completar el cierre."]},
      Object.assign({h:"Criterios de aceptación"},critT(false)),{firmas:["Elaborado por","Aprobado por"]}]};
    case "crit": return {titulo:"Hoja de criterios de éxito congelados",secciones:[head,{p:e.preCerradaEn?`Criterios congelados al cerrar la preparación (${fdt(e.preCerradaEn)}), antes de registrar medidas. Cualquier cambio posterior exige una nueva versión del documento.`:"Criterios aún no congelados: la preparación no está cerrada."},Object.assign({h:"Criterios"},critT(false)),{firmas:["Congelado por","Aprobado por"]}]};
    case "brief": return {titulo:"Acta de briefing de seguridad",secciones:[head,{h:"Contenido tratado",table:{cols:["Tema","Estado","Observaciones"],rows:subRows("brief")}},((e.asistentes||[]).length?{h:"Asistentes",table:{cols:["Nombre","Rol"],rows:e.asistentes.map(n=>{const pp=allPeople().find(x=>x.nombre===n); return [n,pp?pp.roles.join(", "):""];})}}:{h:"Asistentes",p:"No se han registrado asistentes."}),{firmas:["Director de ensayo"]}]};
    case "prev": return {titulo:"Hoja de inspección prevuelo",secciones:[head,{h:"Puntos de inspección",table:{cols:["Punto","Estado","Observaciones"],rows:subRows("prev")}},{firmas:["Inspector","Piloto"]}]};
    case "desv": return {titulo:"Registro de desviaciones del procedimiento",secciones:[head,{h:"Desviaciones",p:nota("desv")||"No se registraron desviaciones del procedimiento."},{firmas:["Responsable del ensayo"]}]};
    case "anom": return {titulo:"Registro de anomalías",secciones:[head,{h:"Anomalías",p:nota("anom")||"No se registraron anomalías."},{firmas:["Responsable del ensayo"]}]};
    case "eval": if(esVeredicto(t)) return {titulo:`Informe de ${TIPO_ACT[tipoOf(t)].toLowerCase()}`,secciones:[head,objeto,{h:"Trazabilidad temporal",kv:[["Preparación cerrada",fdt(e.preCerradaEn)],["Veredicto registrado",fdt(e.medidoEn)]]},
      {h:"Resultado",kv:[["Veredicto",VEREDICTO[e.veredicto]||"Sin registrar"],["Conclusión",e.conclusion||"—"],["Informe adjunto",e.adjunto?`${e.adjunto.nombre} (SHA-256 ${e.adjunto.sha256})`:"Ninguno"]]},
      ...(e.veredicto==="no_cumple"?[{h:"Impacto",list:[`Requisitos: ${[...imp.reqs].join(", ")}`,`Subsistemas: ${[...imp.ss].join(", ")}`]}]:[]),{h:"Validez",p:vtxt},{firmas:["Evaluado por"]}]};
    return {titulo:"Informe de evaluación contra umbrales",secciones:[head,objeto,{h:"Trazabilidad temporal",kv:[["Preparación cerrada",fdt(e.preCerradaEn)],["Medidas registradas",fdt(e.medidoEn)]]},Object.assign({h:"Resultados"},critT(true)),{h:"Nivel de éxito",p:nivel},
      ...(ev.lvl==="DEG"||ev.lvl==="FALLO"?[{h:"Impacto",list:[`Requisitos: ${[...imp.reqs].join(", ")}`,`Subsistemas: ${[...imp.ss].join(", ")}`]}]:[]),{h:"Validez",p:vtxt},{firmas:["Evaluado por"]}]};
    case "rev": return {titulo:"Hoja de revisión independiente",secciones:[head,{kv:[["Resultado",TEST_ST[ct.st].lbl],["Nivel de éxito",nivel],["Checklist",`${Math.round(progress(e)*100)} %`]]},{h:"Puntos revisados",table:{cols:["Punto","Estado","Observaciones"],rows:subRows("rev")}},{h:"Observaciones del revisor",p:nota("rev")||" "},{firmas:["Revisor independiente (distinto del responsable)"]}]};
    case "nc": {const ncs=(S.ncs||[]).filter(n=>n.origen&&n.origen.ejecucion===e.id), out=t.criterios.filter(c=>["DEG","FALLO"].includes(ev.per[c.id]));
      return {titulo:"No conformidades de la ejecución",secciones:[head,ncs.length?{table:{cols:["NC","Título","Nivel","Estado","Disposición"],rows:ncs.map(n=>[n.id,n.titulo,NC_NIVEL[n.nivel].lbl,NC_EST[n.estado],NC_DISP[n.disposicion]||"Sin decidir"])}}
        :{p:out.length?`Hay ${pl(out.length,"criterio fuera de objetivo","criterios fuera de objetivo")} y ninguna no conformidad abierta desde esta ejecución.`:"No se detectaron incumplimientos y no se abrió ninguna no conformidad."},
        {p:"El detalle, la disposición y el cierre firmado de cada no conformidad están en su informe propio (pestaña No conformidades)."}]};}
    case "debr": return {titulo:"Acta de debriefing",secciones:[head,{kv:[["Resultado",TEST_ST[ct.st].lbl],["Nivel de éxito",nivel]]},{h:"Desviaciones",p:nota("desv")||"Ninguna registrada."},{h:"Anomalías",p:nota("anom")||"Ninguna registrada."},{h:"Conclusiones y acciones",p:nota("debr")||"—"},{firmas:["Director de ensayo"]}]};
  }
  return null;
}
export function buildFinal(t,e){
  const ev=execEval(t,e), [v,vtxt]=validityInfo(e);
  const st=e.bloqueado?"BLOQ":v==="INVAL"?"INVAL":v==="PEND"?"PEND":(ev.lvl||"PEND");
  const nivel=ev.lvl?`${TEST_ST[ev.lvl].lbl}${ev.score!==null?` (puntuación ${ev.score} / 100)`:""}`:"Sin evaluar";
  const base=buildDoc("cfg",t,e).secciones[0];
  const secs=[base,{h:"Objeto",list:[`Ensayo ${t.id}, revisión ${t.rev||1}`,...t.verifica.map(r=>`${r} (rev ${C.R[r]?C.R[r].rev||1:"?"}): ${C.R[r]?C.R[r].texto:""}`)]},
    {h:"Resumen",kv:[["Estado",TEST_ST[st].lbl],["Nivel de éxito",nivel],["Validez",vtxt],["Preparación cerrada",fdt(e.preCerradaEn)],["Medidas registradas",fdt(e.medidoEn)]]}];
  const firmas=[]; let n=0; const kinds=[];
  ["pre","dur","post"].forEach(f=>e.checklist.filter(i=>i.fase===f).forEach(i=>{const k=docOf(i); if(!k||kinds.includes(k)) return; kinds.push(k);
    const d=buildDoc(k,t,e); if(!d) return; n++;
    secs.push({part:`${n}. ${d.titulo}`,sub:`${FASES[f]} · punto «${i.texto}» · ${{pend:"pendiente",ok:"OK",ko:"KO",na:"N/A"}[i.estado]}`});
    d.secciones.slice(1).forEach(x=>{ if(x.firmas){x.firmas.forEach(fm=>{if(!firmas.includes(fm)) firmas.push(fm);}); return;} if(x.h==="Objeto") return; secs.push(x); });
  }));
  if((e.aceptaciones||[]).length) secs.push({part:`${++n}. Cambios aceptados sin re-verificar`},{table:{cols:["Fecha","Cambios","Análisis de impacto","Aceptado por"],rows:e.aceptaciones.map(a=>[fdt(a.fecha),(a.cambios||[]).join("; "),a.motivo,authorLabel(a.autor)])}});
  const sus=suspectInfo(t,e); if(sus.length) secs.push({part:`${++n}. Cambios pendientes de re-verificación`},{list:sus});
  if(!kinds.includes("eval")&&esVeredicto(t)) secs.push({part:`${++n}. Veredicto`},{kv:[["Veredicto",VEREDICTO[e.veredicto]||"Sin registrar"],["Conclusión",e.conclusion||"—"],["Informe adjunto",e.adjunto?e.adjunto.nombre:"Ninguno"]]});
  else if(!kinds.includes("eval")) secs.push({part:`${++n}. Medidas`},{table:{cols:["Criterio","Medido","Nivel"],rows:t.criterios.map(c=>[c.nombre,c.tipo==="cual"?medidoTxt(c,e.valores[c.id])+(e.obs&&e.obs[c.id]?` — ${e.obs[c.id]}`:""):`${fmt(e.valores[c.id])} ${c.unidad}`,ev.per[c.id]?TEST_ST[ev.per[c.id]].lbl:"—"])}});
  secs.push({part:`${++n}. Checklist de validación`},{table:{cols:["Fase","Punto","Oblig.","Estado"],rows:e.checklist.flatMap(i=>[[FASES[i.fase],i.texto+(i.nota?` (${i.nota})`:""),i.ob?"Sí":"No",ESTL[i.estado]],...(i.sub||[]).map(x=>["","   · "+x.t+(x.nota?` (${x.nota})`:""),"",ESTL[x.estado]])])}});
  ["Responsable del ensayo","Revisor independiente (distinto del responsable)"].forEach(fm=>{if(!firmas.includes(fm)) firmas.push(fm);});
  const hash=execHash(t,e), closed=isClosed(t,e);
  const iss=firmaIssues(e), motivos=[...(v!=="OK"?["la ejecución todavía no es válida como evidencia"]:[]),...(v==="OK"&&!closed?["faltan firmas electrónicas requeridas"]:[]),...(sus.length?["hay cambios posteriores pendientes de re-verificación"]:[]),...iss];
  secs.push({part:`${++n}. Firmas electrónicas`,hoja:true},{hoja:true,kv:[["Huella del contenido (SHA-256)",hash],["Estado",closed?"Cerrada: todas las firmas requeridas son válidas":"Abierta"]]},
    {hoja:true,table:{cols:["Rol","Persona asignada","Firma","Fecha","Huella de la clave","Acreditación"],rows:rolesNeeded(e).map(r=>{const fs=(e.firmas||[]).filter(f=>f.rol===r); const f=fs[fs.length-1]; const sg=f&&signerById(f.firmanteId);
      return [rolName(r),(e.firmantes||{})[r]||"Sin asignar",f?firmaState(t,e,f,hash)[1]:"Sin firmar",f?fdt(f.fecha):"—",f?fpShort(f.fp):"—",sg?accLabel(sg):"—"];})}});
  if(requiresQualified(t)) secs.push({hoja:true,kv:[["Firma cualificada",qualState(t,e)[1]],...(e.cualificada?[["PDF firmado",e.cualificada.nombre],["SHA-256 del PDF",e.cualificada.sha256]]:[])]});
  if((e.reaperturas||[]).length) secs.push({part:`${++n}. Reaperturas`},{table:{cols:["Fecha","Motivo","Firmado por"],rows:e.reaperturas.map(r=>[fdt(r.fecha),r.motivo,r.firmas.map(f=>`${f.nombre} (${rolName(f.rol)})`).join(", ")])}});
  const roles=rolesNeeded(e).map(r=>({lbl:rolName(r),nombre:(e.firmantes||{})[r]||""}));
  return {titulo:`Informe de ${esVeredicto(t)?TIPO_ACT[tipoOf(t)].toLowerCase():"ensayo"}`,secciones:secs,borrador:motivos.length>0,motivos,
    portada:{actividad:`${t.id} · ${t.nombre}`,proyecto:`${S.proyecto.nombre}${S.proyecto.fase?" · "+S.proyecto.fase:""}`,estado:TEST_ST[st].lbl,aeronave:e.aeronave||"",fecha:e.fecha||""},
    hojaFirmas:{roles,cualificada:requiresQualified(t)}};
}
export function genFinal(eid){
  const e=exById(eid); if(!e) return; const t=S.ensayos.find(x=>x.id===e.ensayo);
  const v=e.informe?e.informe.v+1:1; const d=buildFinal(t,e);
  d.codigo=`INF-${t.id}-${e.id}-v${v}`; d.v=v; d.en=new Date().toISOString();
  e.informe=d; UI.doc={d}; persist(); renderAll();
}
export function openFinal(eid){const e=exById(eid); if(e&&e.informe){UI.doc={d:e.informe}; renderAll();}}
export function closeDoc(){UI.doc=null; renderAll();}
export function docHTML(d){
  return `<article class="paper"><div class="phd"><div><div class="pcode">${esc(d.codigo)}</div><h2>${esc(d.titulo)}</h2></div><div class="pmeta">Versión ${d.v}${d.borrador?" · <b>BORRADOR</b>":" · Final"}<br>Generado ${esc(fdt(d.en))}</div></div>${d.borrador?'<p class="pdraft">Borrador: ${esc((d.motivos&&d.motivos.length?d.motivos:["la ejecución todavía no es válida como evidencia"]).join("; "))}. Regenera el documento cuando esté resuelto.</p>':""}${d.secciones.map(sec=>`<section>${sec.part?`<h3 class="part">${esc(sec.part)}</h3>${sec.sub?`<p class="psub">${esc(sec.sub)}</p>`:""}`:""}${sec.h?`<h4>${esc(sec.h)}</h4>`:""}${sec.kv?`<table class="pkv">${sec.kv.map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>`:""}${sec.p?`<p>${esc(sec.p)}</p>`:""}${sec.list?`<ol>${sec.list.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>`:""}${sec.table?`<table><thead><tr>${sec.table.cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${sec.table.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`:""}${sec.firmas?`<div class="firmas">${sec.firmas.map(f=>{const o=typeof f==="string"?{lbl:f,nombre:""}:f; return `<div class="firma"><div class="fl"></div><b>${esc(o.lbl)}</b><span>${o.nombre?esc(o.nombre):"Nombre: ____________________"}</span><span>Fecha y firma</span></div>`;}).join("")}</div>`:""}</section>`).join("")}</article>`;
}
export function docMD(d){
  let m=`# ${d.titulo}\n\n${d.codigo} · versión ${d.v}${d.borrador?" · BORRADOR":" · final"} · generado ${fdt(d.en)}\n`;
  d.secciones.forEach(s=>{
    if(s.part) m+=`\n## ${s.part}\n`+(s.sub?`\n_${s.sub}_\n`:"");
    if(s.h) m+=`\n### ${s.h}\n`;
    if(s.kv) m+="\n"+s.kv.map(([k,v])=>`- **${k}:** ${v}`).join("\n")+"\n";
    if(s.p) m+=`\n${s.p}\n`;
    if(s.list) m+="\n"+s.list.map((x,i)=>`${i+1}. ${x}`).join("\n")+"\n";
    if(s.table) m+=`\n| ${s.table.cols.join(" | ")} |\n|${s.table.cols.map(()=>"---").join("|")}|\n`+s.table.rows.map(r=>`| ${r.join(" | ")} |`).join("\n")+"\n";
    if(s.firmas) m+="\n"+s.firmas.map(f=>{const o=typeof f==="string"?{lbl:f,nombre:""}:f; return `- **${o.lbl}:** ${o.nombre||"____________________"} · Firma: __________ · Fecha: __________`;}).join("\n")+"\n";
  });
  return m;
}
export function copyDoc(btn){navigator.clipboard.writeText(docMD(UI.doc.d)).then(()=>{btn.textContent="Copiado";},()=>{btn.textContent="No se pudo copiar";});}
export function docViewer(){const d=UI.doc&&UI.doc.d; if(!d) return "";
  return `<div class="docscrim" data-accion="closeDoc()"></div><div class="docview" role="dialog" aria-label="${esc(d.titulo)}"><div class="dvbar"><span><b>${esc(d.titulo)}</b> <span class="mono muted" style="font-size:12px">${esc(d.codigo)}</span></span><span style="display:flex;gap:6px"><button class="btn sm" data-accion="exportDocPdf()">Descargar PDF</button><button class="btn sm" data-accion="exportDocWord()">Descargar Word</button><button class="btn sm" data-accion="copyDoc(this)">Copiar como Markdown</button><button class="btn sm" data-accion="closeDoc()">Cerrar</button></span></div><div class="dvbody">${docHTML(d)}</div></div>`;}

export function drawerReq(id){
  const r=C.R[id]; if(!r) return "";
  const own=C.reqOwn[id], ef=C.reqEff[id]; const ts=C.testsOfReq[id]||[]; const kids=C.kidsReq[id]||[];
  const chain=ancestorsReq(id).reverse();
  let html=`<div class="dhd">${closeBtn}<span class="mono muted" style="font-size:12px">${r.id} · ${LVL_REQ[r.nivel]} · criticidad ${r.crit.toLowerCase()}</span><h2>${esc(r.texto)}</h2><div class="toolbar">${hchip(ef)}${own!==ef?`<span class="muted" style="font-size:12px">Estado propio: ${HEALTH[own].lbl.toLowerCase()}. El resto llega de requisitos derivados.</span>`:""}<span class="muted mono" style="font-size:12px">rev ${r.rev||1}</span></div><div class="toolbar"><button class="btn sm" data-accion="openReqEditor('${r.id}')">Editar</button><button class="btn sm" data-accion="deriveReq('${r.id}')">Derivar requisito</button><button class="btn sm" data-accion="openTestEditor(null,{verifica:['${r.id}']})">Nueva actividad que lo verifica</button></div></div><div class="dbody">`;
  html+=reqEstadoNote(r)+reqNcNote(id);
  html+=`<div class="sec"><h3>Ficha</h3><dl class="meta">${r.origen?`<dt>Origen</dt><dd>${esc(r.origen)}</dd>`:""}<dt>Subsistema</dt><dd><span class="idchip h-${C.ssEff[r.ss]}" data-accion="select('ss','${r.ss}')">${r.ss}</span> ${esc(C.SS[r.ss]?C.SS[r.ss].nombre:"")}</dd><dt>Método</dt><dd>${METODO[r.metodo]}</dd><dt>Deriva de</dt><dd class="causes">${chain.length?chain.map(a=>`<span class="idchip h-${C.reqEff[a]}" data-accion="select('req','${a}')">${a}</span>`).join(" → "):"Requisito raíz"}</dd><dt>Derivados</dt><dd class="causes">${kids.length?kids.map(k=>`<span class="idchip h-${C.reqEff[k]}" data-accion="select('req','${k}')">${k}</span>`).join(""):"Ninguno"}</dd></dl></div>`;
  html+=critReqTable(r);
  if(["rojo","ambar"].includes(ef)&&C.reqCause[id].length) html+=`<div class="note h-${ef}"><b>Causa del ${ef==="rojo"?"rojo":"ámbar"}:</b> ${C.reqCause[id].map(t=>`${t} (${TEST_ST[C.test[t].st].lbl.toLowerCase()})`).join(", ")}.</div>`;
  html+=`<div class="sec"><h3>Verificado por</h3>${ts.length?`<div class="list panel">${ts.map(t=>{const x=S.ensayos.find(e=>e.id===t), ct=C.test[t];
    return `<div class="row" data-accion="select('test','${t}')"><span class="rowname"><span class="mono" style="font-weight:600">${t}</span><span>${esc(x.nombre)}</span></span><span style="display:flex;gap:6px;align-items:center"><span class="muted" style="font-size:12px">${x.entorno}${ct.exec?" · "+fdate(ct.exec.fecha):""}</span>${tchip(ct.st)}<button class="btn sm" data-accion="event.stopPropagation();unlinkTest('${id}','${t}')" aria-label="Desvincular ${t}">Desvincular</button></span></div>`;}).join("")}</div>`:`<div class="note h-sincob">Sin actividades asociadas: este requisito no tiene cobertura de verificación.</div>`}${linkBlock(id)}</div>`+histBlock(r.hist)+`</div>`;
  return html;
}
export function drawerSS(id){
  const s=C.SS[id]; if(!s) return "";
  const reqs=reqActivos().filter(r=>r.ss===id), tests=S.ensayos.filter(t=>t.subsistemas.includes(id)), kids=C.kidsSS[id]||[];
  const ef=C.ssEff[id], own=C.ssOwn[id];
  let html=`<div class="dhd">${closeBtn}<span class="mono muted" style="font-size:12px">${id}${s.padre?" · dentro de "+s.padre:""}</span><h2>${esc(s.nombre)}</h2><div class="toolbar">${hchip(ef)}${own!==ef?`<span class="muted" style="font-size:12px">Estado propio: ${HEALTH[own].lbl.toLowerCase()}</span>`:""}</div></div><div class="dbody">`;
  if(["rojo","ambar"].includes(ef)&&C.ssCause[id].length) html+=`<div class="note h-${ef}"><b>Ensayos que lo marcan:</b> ${C.ssCause[id].map(t=>`<span class="idchip h-${C.test[t].h}" data-accion="select('test','${t}')">${t}</span>`).join(" ")}</div>`;
  html+=ssNcNote(id);
  if(kids.length) html+=`<div class="sec"><h3>Elementos</h3><div class="panel list">${kids.map(k=>`<div class="row" data-accion="select('ss','${k}')"><span class="rowname"><span class="mono muted" style="font-size:12px">${k}</span>${esc(C.SS[k].nombre)}</span>${hchip(C.ssEff[k])}</div>`).join("")}</div></div>`;
  html+=`<div class="sec"><h3>Requisitos asignados</h3>${reqs.length?`<div class="panel list">${reqs.map(r=>`<div class="row" data-accion="select('req','${r.id}')"><span class="rowname"><span class="mono" style="font-weight:600">${r.id}</span><span>${esc(r.texto)}</span></span>${hchip(C.reqEff[r.id])}</div>`).join("")}</div>`:'<p class="muted" style="margin:0">Ninguno directamente.</p>'}</div>`;
  html+=`<div class="sec"><h3>Ensayos vinculados</h3>${tests.length?`<div class="panel list">${tests.map(t=>`<div class="row" data-accion="select('test','${t.id}')"><span class="rowname"><span class="mono" style="font-weight:600">${t.id}</span><span>${esc(t.nombre)}</span></span>${tchip(C.test[t.id].st)}</div>`).join("")}</div>`:'<p class="muted" style="margin:0">Ninguno directamente.</p>'}</div></div>`;
  return html;
}


/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_drawerReq(v) { drawerReq = v; return v; }
