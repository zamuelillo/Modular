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
  gv, // 30-cripto.js
} from './vv.js';
exponer(__este);
/* ---------- Checklists (plantillas) ---------- */
export function viewChecklists(){
  const cards=Object.keys(S.plantillas).map(env=>{
    const items=S.plantillas[env];
    const byF=Object.keys(FASES).map(f=>{const its=items.filter(i=>i.fase===f); if(!its.length) return "";
      const k=env+":"+f; return `<details class="fasechk" ${UI.tplOpen&&UI.tplOpen[k]===false?"":"open"} ontoggle="(UI.tplOpen=UI.tplOpen||{})['${k}']=this.open"><summary class="phase" style="padding:4px 12px">${FASES[f]} · ${its.length}</summary>`+its.map(i=>`<div class="item"><span>${esc(i.texto)}${i.ob?'<span class="ob">OBLIGATORIO</span>':""}${docOf(i)?`<br><span class="muted" style="font-size:12px">Sección del documento final: ${esc(DOC_TYPES[docOf(i)].lbl)}</span>`:""}${(subDefault(i)||[]).length?`<br><span class="muted" style="font-size:12px">Sublista (${subDefault(i).length}): ${esc(subDefault(i).join(" · "))}</span>`:""}</span><span class="toolbar"><button class="btn sm" onclick="tplAddSub('${env}','${i.id}')" aria-label="Añadir subtarea a ${esc(i.texto)}">+ subtarea</button><button class="btn sm" onclick="delItem('${env}','${i.id}')" aria-label="Quitar ${esc(i.texto)}">Quitar</button></span></div>${UI.tplSub===env+":"+i.id?`<div class="item"><input class="inp" id="tsub" placeholder="Nueva subtarea" style="flex:1"><button class="btn sm primary" onclick="tplSaveSub('${env}','${i.id}')">Añadir</button><button class="btn sm" onclick="UI.tplSub=null;renderAll()">Cancelar</button></div>`:""}`).join("")+"</details>";}).join("");
    const ab=!(UI.tplCard&&UI.tplCard[env]===false);
    return `<details class="panel tpl tplcard" ${ab?"open":""} ontoggle="(UI.tplCard=UI.tplCard||{})['${esc(env)}']=this.open"><summary class="p" style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;cursor:pointer;list-style:none"><h3 style="font-size:17px">Plantilla ${env}</h3><span class="muted" style="font-size:12px">${pl(items.length,"punto","puntos")} · ${items.filter(i=>i.ob).length} obligatorios</span></summary>${byF}
      <div class="p formgrid" style="border-top:1px solid var(--line)">
        <label class="f" for="ti-${env}">Nuevo punto<input class="inp" id="ti-${env}" placeholder="Ej.: Fusibles del banco revisados"></label>
        <label class="f" for="tf-${env}">Fase<select class="inp" id="tf-${env}">${Object.entries(FASES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></label>
        <label class="f" for="to-${env}">Tipo<select class="inp" id="to-${env}"><option value="1">Obligatorio</option><option value="0">Recomendado</option></select></label>
        <label class="f" for="td-${env}">Sección en el documento final<select class="inp" id="td-${env}"><option value="">Ninguno</option>${Object.entries(DOC_TYPES).map(([k,d])=>`<option value="${k}">${d.lbl}</option>`).join("")}</select></label>
        <label class="f" for="ts-${env}" style="grid-column:1/-1">Subpuntos que hay que verificar (uno por línea, opcional)<textarea class="inp" id="ts-${env}" rows="2" placeholder="Ej.: Tensión de alimentación&#10;Conectores asegurados"></textarea></label>
        <div style="display:flex;align-items:end"><button class="btn primary" onclick="addItem('${env}')">Añadir punto</button></div>
      </div></details>`;}).join("");
  return `<div class="note h-azul">Cada ejecución copia la plantilla de su entorno al registrarse, así que los cambios aquí solo afectan a ejecuciones nuevas. El orden es fijo: 1) preparación, 2) ejecución y medidas, que solo se pueden registrar con la preparación cerrada, y 3) cierre. Los puntos que implican documentación (procedimiento, criterios congelados, registros, actas, evaluación, revisión, no conformidad, debriefing) aportan cada uno una sección a un único documento final por ejecución. Un resultado cuenta como evidencia cuando las medidas son posteriores al cierre de la preparación y todos los puntos obligatorios están en OK, o en N/A justificado.</div><div class="toolbar"><button class="btn" onclick="tplTodas(false)">Plegar todas</button><button class="btn" onclick="tplTodas(true)">Desplegar todas</button><button class="btn" onclick="exportChkCSV()">Exportar CSV</button><button class="btn" onclick="go('parametros');setTimeout(()=>{const e=document.getElementById('chk-in'); if(e){e.scrollIntoView({block:'center'}); e.focus();}},60)">Importar CSV</button></div>${cards}`;
}
export function addItem(env){
  const t=document.getElementById("ti-"+env).value.trim(); if(!t) return;
  S.plantillas[env].push({id:"x"+Date.now().toString(36),fase:document.getElementById("tf-"+env).value,texto:t,ob:document.getElementById("to-"+env).value==="1",doc:document.getElementById("td-"+env).value||null,sub:document.getElementById("ts-"+env).value.split("\n").map(x=>x.trim()).filter(Boolean)});
  persist(); renderAll();
}
export function tplTodas(open){UI.tplCard={}; UI.tplOpen={}; Object.keys(S.plantillas).forEach(env=>{UI.tplCard[env]=open; Object.keys(FASES).forEach(f=>{UI.tplOpen[env+":"+f]=open;});}); renderAll();}
export function tplAddSub(env,id){UI.tplSub=env+":"+id; renderAll(); setTimeout(()=>{const x=document.getElementById("tsub"); if(x) x.focus();},30);}
export function tplSaveSub(env,id){const v=gv("tsub").trim(); if(!v) return; const it=(S.plantillas[env]||[]).find(i=>i.id===id); if(!it) return; it.sub=(subDefault(it)||[]).concat([v]); UI.tplSub=null; persist(); renderAll();}
export async function delItem(env,id){if(!await askConfirm({titulo:"Eliminar el punto del checklist",texto:"Se quita de la plantilla. Las ejecuciones ya registradas conservan su checklist."})) return; S.plantillas[env]=S.plantillas[env].filter(i=>i.id!==id); persist(); renderAll();}

