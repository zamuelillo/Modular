import { exponer } from './global.js';
import * as __este from './16-datos.js';
import {
  demo, // 01-demo.js
  S, UI, persist, // 02-estado.js
  esc, pl, // 03-utilidades.js
  SCHEMA_VERSION, clone, migrate, subDefault, // 05-esquema.js
  backupProject, backupsPanel, // 06-copias.js
  askConfirm, // 09-gestion.js
  renderAll, // 10-render.js
  parseTests, testToCsv, // 20-asistente.js
  defaultCamp, // 25-campanas.js
  critPanel, importPanel, // 26-importacion.js
  curAuthor, // 30-cripto.js
  saveFile, // 35-exportacion.js
  persPanel, // 38-persistencia.js
  SYNC, replaceS, stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Datos ---------- */
export const CSV_SAMPLE=`ensayo;fecha;sw;criterio;valor
U-04;2026-11-13;AP 1.4.1;c1;0
U-04;2026-11-13;AP 1.4.1;c2;74
I-03;2026-11-13;AP 1.4.1;c1;48,5
I-03;2026-11-13;AP 1.4.1;c2;7,2`;
export function viewDatos(){
  return `<div class="stack">
  <div class="panel p stack">
    <h2 style="font-size:17px">Exportar</h2>
    <p class="muted" style="margin:0;font-size:13px">El informe de cada ejecución (PDF con portada, índice y hoja de firmas, o Word editable) se descarga desde su ficha. Aquí tienes las exportaciones de conjunto.</p>
    <div class="toolbar" style="flex-wrap:wrap"><button class="btn" data-accion="exportResultsXLSX()">Excel de resultados completo</button><button class="btn" data-accion="openZip()">Paquete de evidencias (ZIP)…</button></div>
  </div>
  <div class="panel p stack">
    <h2 style="font-size:17px">Importar resultados de HIL o de vuelo (CSV)</h2>
    <p class="muted" style="margin:0;font-size:13px">Columnas: <span class="mono">ensayo; fecha; sw; criterio; valor</span> (opcional <span class="mono">hw</span>). El criterio puede ser su código (c1, c2…) o su nombre. Cada grupo ensayo + fecha + versión crea una ejecución. Las medidas importadas solo cuentan cuando se confirman después de cerrar la preparación.</p>
    <label class="f" for="csv-in">Resultados<textarea id="csv-in" class="inp" rows="7">${esc(CSV_SAMPLE)}</textarea></label>
    <div class="toolbar"><button class="btn primary" data-accion="importCSV()">Importar resultados</button><span id="csv-msg" class="muted" style="font-size:13px"></span></div>
  </div>
  ${persPanel()}${docsPanel()}
  ${importPanel()}
  ${critPanel()}
  <div class="panel p stack">
    <h2 style="font-size:17px">Actividades (CSV)</h2>
    <p class="muted" style="margin:0;font-size:13px">Una fila por criterio. Al aplicar se validan contra los niveles de la V, los subsistemas, los entornos y los requisitos del proyecto, y sustituyen a las actividades actuales. Las ejecuciones de actividades que sigan existiendo se conservan.</p>
    <label class="f" for="dq-tst">Actividades<textarea id="dq-tst" class="inp" rows="6">${esc(testToCsv(S))}</textarea></label>
    <div class="toolbar"><button class="btn primary" data-accion="applyRT()">Validar y aplicar</button></div><div id="rt-msg"></div>
  </div>
  <div class="panel p stack">
    <h2 style="font-size:17px">Verificar un paquete de firmas</h2>
    <p class="muted" style="margin:0;font-size:13px">Comprueba un paquete exportado desde una ejecución sin usar la base de datos ni ninguna cuenta: recalcula la huella del contenido y verifica cada firma con la clave pública incluida.</p>
    <div class="toolbar"><label class="btn" for="vp-in">Elegir paquete (.json)</label><input type="file" id="vp-in" accept=".json,application/json" hidden data-cambio="verifyPackage(this)"></div><div id="vp-msg"></div>
  </div>
  ${backupsPanel()}
  <div class="panel p stack">
    <h2 style="font-size:17px">Prueba de escala</h2>
    <p class="muted" style="margin:0;font-size:13px">Crea un proyecto aparte con 1.000 requisitos, unas 800 actividades y sus ejecuciones, para comprobar el rendimiento. ${SYNC.mode==="db"?"Se guardará en la carpeta del proyecto (unos 2.500 ficheros, tarda varios minutos). Puedes eliminarlo después desde Proyecto y aeronaves.":"Se guarda solo en este navegador."}</p>
    <div class="toolbar">${SYNC.mode==="db"?'<span class="muted" style="font-size:13px">En la carpeta del proyecto hay un solo proyecto de V&amp;V: el proyecto sintético se crea fuera de un proyecto (en local).</span>':'<button class="btn" data-accion="createSynthetic()">Crear proyecto sintético</button>'}</div>
  </div>
  <div class="panel p stack">
    <h2 style="font-size:17px">Copia de seguridad</h2>
    <div class="toolbar">
      <button class="btn" data-accion="copyJSON(this)">Copiar todo como JSON</button>
      <label class="btn" for="jsonfile" style="display:inline-block">Cargar JSON…</label>
      <input type="file" id="jsonfile" accept=".json,application/json" style="display:none" data-cambio="loadJSON(this)">
      <button class="btn" data-accion="resetDemo(this)">Restaurar datos de ejemplo</button>
      <span id="json-msg" class="muted" style="font-size:13px"></span>
    </div>
  </div></div>`;
}
export function applyRT(){
  const t=parseTests(document.getElementById("dq-tst").value,S,S.requisitos), errs=t.errs;
  const out=document.getElementById("rt-msg");
  if(errs.length){out.innerHTML=`<div class="werr"><b>No se ha aplicado nada:</b><ul>${errs.slice(0,12).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`; return;}
  backupProject(S,"Antes de sustituir actividades por CSV");
  const ids=new Set(t.out.map(x=>x.id)), lost=S.ejecuciones.filter(e=>!ids.has(e.ensayo));
  t.out.forEach(nt=>{const old=S.ensayos.find(x=>x.id===nt.id); if(old){nt.criterios.forEach(c=>{const oc=old.criterios.find(x=>x.nombre===c.nombre); if(oc) c.id=oc.id;}); ["tipo","porDefinir"].forEach(k=>{if(old[k]!==undefined&&nt[k]===undefined) nt[k]=old[k];});}});
  const now=new Date().toISOString();
  t.out.forEach(nt=>{const o=S.ensayos.find(x=>x.id===nt.id); if(!o){nt.rev=1; nt.hist=[{rev:1,fecha:now,autor:curAuthor(),cambios:"Alta por CSV",motivo:""}]; return;}
    nt.rev=o.rev||1; nt.hist=clone(o.hist||[]); const ch=[]; if(stable(o.criterios)!==stable(nt.criterios)) ch.push("criterios"); if(o.entorno!==nt.entorno) ch.push("entorno"); if(o.nivel!==nt.nivel) ch.push("nivel");
    if(ch.length){nt.rev++; nt.hist.push({rev:nt.rev,fecha:now,autor:curAuthor(),cambios:"Cambia "+ch.join(", ")+" (CSV)",motivo:"Actualización por CSV"});}});
  S.ensayos=t.out; S.ejecuciones=S.ejecuciones.filter(e=>ids.has(e.ensayo)); UI.sel=null; persist(); renderAll();
  document.getElementById("rt-msg").innerHTML=`<div class="note h-verde">Aplicado: ${pl(t.out.length,"actividad","actividades")}.${lost.length?` Se han retirado ${pl(lost.length,"ejecución","ejecuciones")} de actividades que ya no existen.`:""}</div>`;
}
export function newChecklist(env,estado,listaId){const L=listaId&&(S.listas||[]).find(l=>l.id===listaId&&l.entorno===env); return ((L&&L.items)||S.plantillas[env]||[]).map(i=>{const d=subDefault(i); const o={...i,estado,nota:""}; if(d&&d.length) o.sub=d.map(t=>({t,estado,nota:""})); else delete o.sub; return o;});}
export function nextExecId(){let m=0; S.ejecuciones.forEach(e=>{const n=parseInt(String(e.id).replace(/^E/,""))||0; if(n>m)m=n;}); return "E"+(m+1)+"-"+Math.random().toString(36).slice(2,5);}
export function importCSV(){
  const out=document.getElementById("csv-msg");
  const lines=document.getElementById("csv-in").value.split(/\r?\n/).filter(l=>l.trim());
  if(lines.length<2){out.textContent="Pega una cabecera y al menos una fila."; return;}
  const d=lines[0].includes(";")?";":",";
  const hdr=lines[0].split(d).map(h=>h.trim().toLowerCase());
  const ix=k=>hdr.indexOf(k);
  if(["ensayo","fecha","criterio","valor"].some(k=>ix(k)<0)){out.textContent="Faltan columnas: se necesitan ensayo, fecha, criterio y valor."; return;}
  const groups=new Map(), errs=[];
  lines.slice(1).forEach((l,n)=>{
    const c=l.split(d).map(x=>x.trim()); const t=S.ensayos.find(x=>x.id===c[ix("ensayo")]);
    if(!t){errs.push(`fila ${n+2}: ensayo ${c[ix("ensayo")]} desconocido`); return;}
    const cv=c[ix("criterio")]||""; const cr=t.criterios.find(x=>x.id===cv||x.nombre.toLowerCase()===cv.toLowerCase());
    if(!cr){errs.push(`fila ${n+2}: criterio ${cv} no existe en ${t.id}`); return;}
    let v=c[ix("valor")]||""; if(d===";") v=v.replace(",","."); v=Number(v);
    if(isNaN(v)){errs.push(`fila ${n+2}: valor no numérico`); return;}
    const sw=ix("sw")>=0?c[ix("sw")]:"", hw=ix("hw")>=0?c[ix("hw")]:"";
    const key=[t.id,c[ix("fecha")],sw].join("|");
    if(!groups.has(key)) groups.set(key,{t,fecha:c[ix("fecha")],sw,hw,valores:{}});
    groups.get(key).valores[cr.id]=v;
  });
  const n0=S.ejecuciones.length;
  groups.forEach(g=>S.ejecuciones.push({id:nextExecId(),ensayo:g.t.id,fecha:g.fecha,hw:g.hw||"—",sw:g.sw||"—",operador:"Importación CSV",firmantes:{},asistentes:[],aeronave:"",configSnap:null,valores:g.valores,checklist:newChecklist(g.t.entorno,"pend",g.t.lista),bloqueado:false,motivo:"",importado:true,medidoEn:null,preCerradaEn:null}));
  S.ejecuciones.slice(n0).forEach(e=>{e.campana=defaultCamp(e);});
  persist(); renderAll();
  const o=document.getElementById("csv-msg");
  o.textContent=`${groups.size} ejecuciones importadas (${[...groups.values()].map(g=>g.t.id).join(", ")||"ninguna"}). Las medidas quedan sin confirmar: en la pestaña Ensayos cierra la preparación de cada ejecución y luego confirma sus medidas.`+(errs.length?` Avisos: ${errs.join("; ")}.`:"");
}
export function copyJSON(btn){
  const txt=JSON.stringify(S,null,1);
  navigator.clipboard.writeText(txt).then(()=>{btn.textContent="Copiado al portapapeles";},()=>{document.getElementById("json-msg").textContent="El navegador no permite copiar aquí.";});
}
export function loadJSON(inp){
  const f=inp.files&&inp.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{try{const j=JSON.parse(r.result); if(!j.requisitos||!j.ensayos||!j.ejecuciones||!j.subsistemas||!j.plantillas) throw new Error();
    backupProject(S,"Antes de cargar un JSON"); j.id=S.id; replaceS(j); if(migrate()<SCHEMA_VERSION) {} persist(); UI.sel=null; renderAll(); document.getElementById("json-msg").textContent="Datos cargados.";}
    catch(e){document.getElementById("json-msg").textContent="El fichero no tiene el formato de esta herramienta.";}};
  r.readAsText(f);
}
export async function resetDemo(){
  if(!await askConfirm({titulo:"Restaurar datos de ejemplo",texto:"Se sustituye el contenido de este proyecto por el ejemplo UAV-X1. Antes se guarda una copia de seguridad.",accion:"Restaurar"})) return;
  backupProject(S,"Antes de restaurar los datos de ejemplo"); {const d=demo(); d.id=S.id; replaceS(d);} migrate({fresh:true}); UI.sel=null; persist(); renderAll();
}

/* Documentación: en la copia del paquete enlaza a los PDF locales; en la versión publicada, a los documentos en línea. */
export const DOCS_VV=[["01-Guia-rapida","Guía rápida","S1UfvurtxNdD8uwFfAg3Hz"],["02-Manual-de-usuario","Manual de usuario","CD4UeGbVmx4QCiZMtUttzD"],["03-Diseno","Diseño","MwqNm2RidREKdfwj9o4FVs"],["04-Estructuras-de-datos","Estructuras de datos","JUX2Gqz6YJ89Rq98heBE1q"],["05-Arquitectura","Arquitectura","RwYuEqzh8fKkorcPmzsYiX"],["06-Mantenimiento","Mantenimiento","UR9NckiujvEzHwZa4prsdi"],["07-Validacion","Validación","Pv412MJX5dQTbuEzQxU2r1"]];
export function docsPanel(){const local=!!window.VERTICE_VENDOR;
  return `<div class="panel p stack"><h2 style="font-size:17px">Documentación</h2>
    <p class="muted" style="margin:0;font-size:13px">${local?"Documentos incluidos en el paquete (carpeta documentacion/).":"Documentos en línea; también se pueden descargar desde cada documento en Word o PDF."}</p>
    <div class="toolbar" style="flex-wrap:wrap">${DOCS_VV.map(([f,t,u])=>`<a class="btn sm" href="${local?`../documentacion/${f}.pdf`:`https://claude.ai/artifact/${u}`}" target="_blank" rel="noopener"${local?` download="${f}.pdf"`:""}>${t}</a>`).join("")}</div>
    <div class="toolbar" style="flex-wrap:wrap"><span class="muted" style="font-size:13px">Plantillas:</span><button class="btn sm" data-accion="templateReqCSV()">Requisitos (CSV)</button><button class="btn sm" data-accion="templateChkCSV()">Checklists (CSV)</button><button class="btn sm" data-accion="templateResultsCSV()">Resultados HIL o vuelo (CSV)</button><button class="btn sm" data-accion="exportConfigJSON()">Configuración del proyecto (JSON)</button></div></div>`;}
export function templateResultsCSV(){saveFile("Plantilla-resultados.csv","﻿"+String(CSV_SAMPLE).replace(/\r?\n/g,"\r\n"));}
