import { exponer } from './global.js';
import * as __este from './15-checklists.js';
import {
  FASES, // 00-config.js
  S, UI, persist, // 02-estado.js
  esc, pl, // 03-utilidades.js
  subDefault, // 05-esquema.js
  askConfirm, // 09-gestion.js
  renderAll, // 10-render.js
  DOC_TYPES, docOf, // 21-documentos.js
  gv, toast, // 30-cripto.js
  ensurePdf, latin, saveFile, // 35-exportacion.js
} from './vv.js';
exponer(__este);
/* ---------- Checklists (plantillas) ----------
   Cada entorno tiene su plantilla predeterminada (S.plantillas[entorno]) y puede tener otras con nombre (S.listas:
   {id, nombre, entorno, items}), p. ej. «SIL · ensayo #01». La actividad elige la suya (t.lista; vacía = la predeterminada)
   y cada ejecución copia la de su actividad al registrarse. Las claves de tplLista son el entorno o «L:<id>». */
const tplLista=id=>(S.listas||[]).find(l=>l.id===id);
export const itemsDe=k=>String(k).startsWith("L:")?((tplLista(k.slice(2))||{}).items||[]):(S.plantillas[k]||[]);
const tplTituloDe=k=>String(k).startsWith("L:")?(()=>{const l=tplLista(k.slice(2)); return l?`${l.nombre} (${l.entorno})`:"";})():`Plantilla ${k} (predeterminada)`;
export const listasDe=env=>(S.listas||[]).filter(l=>l.entorno===env);
const tplQ=v=>String(v).replace(/\\/g,"\\\\").replace(/'/g,"\\'");
function tplItemHTML(k,i,idx,n){
  const id=`${tplQ(k)}','${tplQ(i.id)}`, subs=subDefault(i)||[];
  if(UI.tplEdit===k+"|"+i.id) return `<div class="item stack" style="gap:6px;align-items:stretch">
    <label class="f" for="te-txt">Texto del punto<input class="inp" id="te-txt" value="${esc(i.texto)}"></label>
    <div class="formgrid"><label class="f" for="te-f">Fase<select class="inp" id="te-f">${Object.entries(FASES).map(([f,v])=>`<option value="${f}" ${i.fase===f?"selected":""}>${v}</option>`).join("")}</select></label>
      <label class="f" for="te-o">Tipo<select class="inp" id="te-o"><option value="1" ${i.ob?"selected":""}>Obligatorio</option><option value="0" ${i.ob?"":"selected"}>Recomendado</option></select></label>
      <label class="f" for="te-d">Sección en el documento final<select class="inp" id="te-d"><option value="">Ninguno</option>${Object.entries(DOC_TYPES).map(([d,x])=>`<option value="${d}" ${docOf(i)===d?"selected":""}>${x.lbl}</option>`).join("")}</select></label></div>
    <label class="f" for="te-s">Subpuntos (uno por línea)<textarea class="inp" id="te-s" rows="3">${esc(subs.join("\n"))}</textarea></label>
    <div class="toolbar"><button class="btn sm primary" data-accion="tplGuardarPunto('${id}')">Guardar</button><button class="btn sm" data-accion="uiPon('tplEdit',null)">Cancelar</button></div></div>`;
  return `<div class="item"><span>${esc(i.texto)}${i.ob?'<span class="ob">OBLIGATORIO</span>':""}${docOf(i)?`<br><span class="muted" style="font-size:12px">Sección del documento final: ${esc(DOC_TYPES[docOf(i)].lbl)}</span>`:""}${subs.length?`<br><span class="subs">${subs.map((x,j)=>`<span class="subchip">${esc(x)} <button class="lnk" data-accion="tplQuitarSub('${id}',${j})" aria-label="Quitar el subpunto ${esc(x)}" title="Quitar el subpunto">✕</button></span>`).join(" ")}</span>`:""}</span>
    <span class="toolbar"><button class="btn sm" data-accion="tplMover('${id}',-1)" ${idx?"":"disabled"} aria-label="Subir ${esc(i.texto)}" title="Subir">↑</button><button class="btn sm" data-accion="tplMover('${id}',1)" ${idx<n-1?"":"disabled"} aria-label="Bajar ${esc(i.texto)}" title="Bajar">↓</button><button class="btn sm" data-accion="tplEditar('${id}')" aria-label="Editar ${esc(i.texto)}">Editar</button><button class="btn sm" data-accion="tplAddSub('${id}')" aria-label="Añadir subtarea a ${esc(i.texto)}">+ subtarea</button><button class="btn sm" data-accion="delItem('${id}')" aria-label="Quitar ${esc(i.texto)}">Quitar</button></span></div>
    ${UI.tplSub===k+":"+i.id?`<div class="item"><input class="inp" id="tsub" aria-label="Nueva subtarea" placeholder="Nueva subtarea" style="flex:1"><button class="btn sm primary" data-accion="tplSaveSub('${id}')">Añadir</button><button class="btn sm" data-accion="uiPon('tplSub',null)">Cancelar</button></div>`:""}`;
}
function tplCardHTML(k){
  const items=itemsDe(k), L=String(k).startsWith("L:")?tplLista(k.slice(2)):null, env=L?L.entorno:k, kid=esc(String(k).replace(/[^\w-]/g,"_"));
  const byF=Object.keys(FASES).map(f=>{const its=items.filter(i=>i.fase===f); if(!its.length) return "";
    const ok=k+":"+f; return `<details class="fasechk" ${UI.tplOpen&&UI.tplOpen[ok]===false?"":"open"} data-plegar="uiPon(['tplOpen','${tplQ(ok)}'],this.open,'')"><summary class="phase" style="padding:4px 12px">${FASES[f]} · ${its.length}</summary>`+its.map(i=>tplItemHTML(k,i,items.indexOf(i),items.length)).join("")+"</details>";}).join("");
  const ab=!(UI.tplCard&&UI.tplCard[k]===false), usos=L?S.ensayos.filter(t=>t.lista===L.id).length:S.ensayos.filter(t=>t.entorno===env&&!t.lista).length;
  return `<details class="panel tpl tplcard" ${ab?"open":""} data-plegar="uiPon(['tplCard','${tplQ(k)}'],this.open,'')"><summary class="p" style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;cursor:pointer;list-style:none"><h3 style="font-size:17px">${esc(tplTituloDe(k))}</h3><span class="muted" style="font-size:12px">${pl(items.length,"punto","puntos")} · ${items.filter(i=>i.ob).length} obligatorios · ${pl(usos,"actividad","actividades")}</span></summary>
    <div class="p toolbar" style="border-top:1px solid var(--line);flex-wrap:wrap">${L?`<label class="f" for="ln-${kid}" style="flex:1;min-width:220px">Nombre<input class="inp" id="ln-${kid}" value="${esc(L.nombre)}" data-cambio="tplRenombrar('${tplQ(L.id)}',this.value)"></label>`:""}
      <button class="btn sm" data-accion="tplPdf('${tplQ(k)}')" title="Lista en PDF para imprimir y rellenar a mano">PDF</button>
      <button class="btn sm" data-accion="tplNueva('${tplQ(env)}','${tplQ(k)}')" title="Nueva plantilla de ${esc(env)} a partir de esta">Duplicar</button>
      ${L?`<button class="btn sm" data-accion="tplBorrarLista('${tplQ(L.id)}')">Eliminar plantilla</button>`:""}</div>
    ${byF}
    <div class="p formgrid" style="border-top:1px solid var(--line)">
      <label class="f" for="ti-${kid}">Nuevo punto<input class="inp" id="ti-${kid}" placeholder="Ej.: Fusibles del banco revisados"></label>
      <label class="f" for="tf-${kid}">Fase<select class="inp" id="tf-${kid}">${Object.entries(FASES).map(([f,v])=>`<option value="${f}">${v}</option>`).join("")}</select></label>
      <label class="f" for="to-${kid}">Tipo<select class="inp" id="to-${kid}"><option value="1">Obligatorio</option><option value="0">Recomendado</option></select></label>
      <label class="f" for="td-${kid}">Sección en el documento final<select class="inp" id="td-${kid}"><option value="">Ninguno</option>${Object.entries(DOC_TYPES).map(([d,x])=>`<option value="${d}">${x.lbl}</option>`).join("")}</select></label>
      <label class="f" for="ts-${kid}" style="grid-column:1/-1">Subpuntos que hay que verificar (uno por línea, opcional)<textarea class="inp" id="ts-${kid}" rows="2" placeholder="Ej.: Tensión de alimentación&#10;Conectores asegurados"></textarea></label>
      <div style="display:flex;align-items:end"><button class="btn primary" data-accion="addItem('${tplQ(k)}')">Añadir punto</button></div>
    </div></details>`;
}
export function viewChecklists(){
  const cards=Object.keys(S.plantillas).map(env=>tplCardHTML(env)+listasDe(env).map(l=>tplCardHTML("L:"+l.id)).join("")).join("");
  return `<div class="note h-azul">Cada entorno tiene su plantilla predeterminada y puede tener otras con nombre (p. ej. una para el ensayo #01 SIL y otra para el #02): en la ficha de la actividad se elige cuál usa. Cada ejecución copia la plantilla de su actividad al registrarse, así que los cambios aquí solo afectan a ejecuciones nuevas. El orden es fijo: 1) preparación, 2) ejecución y medidas, que solo se pueden registrar con la preparación cerrada, y 3) cierre. Los puntos que implican documentación (procedimiento, criterios congelados, registros, actas, evaluación, revisión, no conformidad, debriefing) aportan cada uno una sección a un único documento final por ejecución. Un resultado cuenta como evidencia cuando las medidas son posteriores al cierre de la preparación y todos los puntos obligatorios están en OK, o en N/A justificado.</div><div class="toolbar"><button class="btn primary" data-accion="uiPon('tplCrear',true)">Nueva plantilla</button><button class="btn" data-accion="tplTodas(false)">Plegar todas</button><button class="btn" data-accion="tplTodas(true)">Desplegar todas</button><button class="btn" data-accion="exportChkCSV()">Exportar CSV</button><button class="btn" data-accion="irPlantillaChecklist()">Importar CSV</button></div>${UI.tplCrear?tplFormNueva():""}${cards}`;
}
const tplKidDe=k=>String(k).replace(/[^\w-]/g,"_");
export function addItem(k){
  const kid=tplKidDe(k), t=document.getElementById("ti-"+kid).value.trim(); if(!t) return;
  itemsDe(k).push({id:"x"+Date.now().toString(36),fase:document.getElementById("tf-"+kid).value,texto:t,ob:document.getElementById("to-"+kid).value==="1",doc:document.getElementById("td-"+kid).value||null,sub:document.getElementById("ts-"+kid).value.split("\n").map(x=>x.trim()).filter(Boolean)});
  persist(); renderAll();
}
export function tplTodas(open){UI.tplCard={}; UI.tplOpen={}; const ks=[...Object.keys(S.plantillas),...(S.listas||[]).map(l=>"L:"+l.id)]; ks.forEach(k=>{UI.tplCard[k]=open; Object.keys(FASES).forEach(f=>{UI.tplOpen[k+":"+f]=open;});}); renderAll();}
export function tplAddSub(k,id){UI.tplSub=k+":"+id; UI.tplEdit=null; renderAll(); setTimeout(()=>{const x=document.getElementById("tsub"); if(x) x.focus();},30);}
export function tplSaveSub(k,id){const v=gv("tsub").trim(); if(!v) return; const it=itemsDe(k).find(i=>i.id===id); if(!it) return; it.sub=(subDefault(it)||[]).concat([v]); UI.tplSub=null; persist(); renderAll();}
export function tplQuitarSub(k,id,j){const it=itemsDe(k).find(i=>i.id===id); if(!it) return; it.sub=(subDefault(it)||[]).filter((_,x)=>x!==j); persist(); renderAll();}
export function tplEditar(k,id){UI.tplEdit=k+"|"+id; UI.tplSub=null; renderAll(); setTimeout(()=>{const x=document.getElementById("te-txt"); if(x) x.focus();},30);}
export function tplGuardarPunto(k,id){const it=itemsDe(k).find(i=>i.id===id); if(!it) return; const t=gv("te-txt").trim(); if(!t){toast("El punto necesita un texto."); return;}
  Object.assign(it,{texto:t,fase:gv("te-f"),ob:gv("te-o")==="1",doc:gv("te-d")||null,sub:gv("te-s").split("\n").map(x=>x.trim()).filter(Boolean)}); UI.tplEdit=null; persist(); renderAll();}
export function tplMover(k,id,d){const a=itemsDe(k), i=a.findIndex(x=>x.id===id), j=i+d; if(i<0||j<0||j>=a.length) return; [a[i],a[j]]=[a[j],a[i]]; persist(); renderAll();}
export async function delItem(k,id){if(!await askConfirm({titulo:"Eliminar el punto del checklist",texto:"Se quita de la plantilla. Las ejecuciones ya registradas conservan su checklist."})) return; const a=itemsDe(k), i=a.findIndex(x=>x.id===id); if(i>=0) a.splice(i,1); persist(); renderAll();}
/* Plantillas con nombre: crear desde cero (vacía) o a partir de la predeterminada del entorno */
function tplFormNueva(){const envs=Object.keys(S.plantillas);
  return `<div class="panel p stack" style="gap:8px"><h3 style="font-size:16px;margin:0">Nueva plantilla de checklist</h3><div class="formgrid">
    <label class="f" for="tn-nom">Nombre<input class="inp" id="tn-nom" placeholder="Ej.: SIL · ensayo #01"></label>
    <label class="f" for="tn-env">Entorno<select class="inp" id="tn-env">${envs.map(e=>`<option value="${esc(e)}">${esc(e)}</option>`).join("")}</select></label>
    <label class="f" for="tn-base">Contenido inicial<select class="inp" id="tn-base"><option value="vacia">Vacía (se añaden los puntos después)</option><option value="copia">Copia de la predeterminada del entorno</option></select></label></div>
    <p class="muted" style="margin:0;font-size:12.5px">Para un entorno nuevo, créalo antes en Configuración › Parámetros.</p>
    <div class="toolbar"><button class="btn primary" data-accion="tplCrear()">Crear</button><button class="btn" data-accion="uiPon('tplCrear',false)">Cancelar</button></div></div>`;}
export function tplCrear(){const env=gv("tn-env"), nombre=gv("tn-nom").trim(); if(!env) return; if(!nombre){toast("Indica un nombre para la plantilla."); return;}
  if(listasDe(env).some(l=>l.nombre.toLowerCase()===nombre.toLowerCase())){toast("Ya hay una plantilla con ese nombre en "+env+"."); return;}
  S.listas=S.listas||[]; const id="L"+Date.now().toString(36);
  S.listas.push({id,nombre,entorno:env,items:gv("tn-base")==="copia"?JSON.parse(JSON.stringify(S.plantillas[env]||[])):[]});
  UI.tplCrear=false; UI.tplCard=Object.assign(UI.tplCard||{},{["L:"+id]:true}); persist(); renderAll(); toast(`Plantilla «${nombre}» creada en ${env}.`);
  setTimeout(()=>{const x=document.getElementById("ti-L_"+id.replace(/[^\w-]/g,"_")); if(x){x.scrollIntoView({block:"center"}); x.focus();}},40);}
/* Plantillas con nombre */
export function tplNueva(env,desde){S.listas=S.listas||[]; const id="L"+Date.now().toString(36), base=JSON.parse(JSON.stringify(itemsDe(desde||env)));
  S.listas.push({id,nombre:`${env} · nueva ${listasDe(env).length+1}`,entorno:env,items:base}); UI.tplCard=Object.assign(UI.tplCard||{},{["L:"+id]:true}); persist(); renderAll();
  setTimeout(()=>{const x=document.getElementById("ln-L_"+id.replace(/[^\w-]/g,"_")); if(x){x.focus(); x.select();}},40);}
export function tplRenombrar(id,v){const l=tplLista(id), n=String(v||"").trim(); if(!l||!n) return; l.nombre=n; persist(); renderAll();}
export async function tplBorrarLista(id){const l=tplLista(id); if(!l) return; const us=S.ensayos.filter(t=>t.lista===id);
  if(!await askConfirm({titulo:"Eliminar la plantilla",texto:`«${l.nombre}» se elimina.${us.length?` ${pl(us.length,"actividad que la usa pasa","actividades que la usan pasan")} a la predeterminada de ${l.entorno}.`:""} Las ejecuciones ya registradas conservan su checklist.`})) return;
  us.forEach(t=>{delete t.lista;}); S.listas=S.listas.filter(x=>x.id!==id); persist(); renderAll();}
/* PDF de una plantilla para imprimir y rellenar a mano */
export async function tplPdf(k){
  try{const J=await ensurePdf(), doc=new J({orientation:"p",unit:"mm",format:"a4"}), items=itemsDe(k);
    doc.setFontSize(14); doc.text(latin("Lista de comprobacion · "+tplTituloDe(k)),14,16);
    doc.setFontSize(9); doc.text(latin("Actividad: ______________________   Fecha: ____________   Operador: ______________________   Firma: ______________"),14,24);
    const body=[]; Object.keys(FASES).forEach(f=>items.filter(i=>i.fase===f).forEach(i=>{body.push(["[ ]",latin(FASES[f]),latin(i.texto+(i.ob?"  (obligatorio)":"")),""]); (subDefault(i)||[]).forEach(x=>body.push(["[ ]","",latin("   - "+x),""]));}));
    doc.autoTable({startY:29,head:[["OK","Fase","Punto","Notas / N/A justificado"]],body,styles:{fontSize:9,cellPadding:1.6,valign:"top"},headStyles:{fillColor:[13,104,112]},columnStyles:{0:{cellWidth:10},1:{cellWidth:30},3:{cellWidth:55}}});
    await saveFile(`Checklist-${String(tplTituloDe(k)).replace(/[^\w-]+/g,"_")}.pdf`,doc.output("blob"));
  }catch(e){toast(e.message||"No se pudo generar el PDF.");}
}
