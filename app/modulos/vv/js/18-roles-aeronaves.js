import { exponer } from './global.js';
import * as __este from './18-roles-aeronaves.js';
import {
  S, persist, // 02-estado.js
  esc, fdt, pl, // 03-utilidades.js
  preClosed, // 04-motor.js
  clone, // 05-esquema.js
  renderAll, // 10-render.js
  exById, // 17-detalle.js
  docOf, // 21-documentos.js
  campSelect, // 25-campanas.js
  lockGuard, // 32-firmas.js
} from './vv.js';
exponer(__este);
/* ---------- Roles, firmas y aeronaves ---------- */
export const FIRMA_ROL={"Registrado por":"resp","Elaborado por":"ing","Aprobado por":"vv","Congelado por":"ing","Director de ensayo":"dir","Inspector":"insp","Piloto":"pil","Responsable del ensayo":"resp","Evaluado por":"ing","Revisor independiente (distinto del responsable)":"rev","Emitido por":"cal","Responsable de la acción":"ing"};
export const DOC_FIRMAS={cfg:["Registrado por"],proc:["Elaborado por","Aprobado por"],crit:["Congelado por","Aprobado por"],brief:["Director de ensayo"],prev:["Inspector","Piloto"],desv:["Responsable del ensayo"],anom:["Responsable del ensayo"],eval:["Evaluado por"],rev:["Revisor independiente (distinto del responsable)"],nc:["Emitido por","Responsable de la acción"],debr:["Director de ensayo"]};
export const rolName=id=>{const r=(S.roles||[]).find(x=>x.id===id); return r?r.nombre:id;};
export function rolesNeeded(e){const set=new Set(["resp"]); e.checklist.forEach(i=>{const k=docOf(i); (DOC_FIRMAS[k]||[]).forEach(f=>set.add(FIRMA_ROL[f]));}); set.add("rev");
  const order=(S.roles||[]).map(r=>r.id); return [...set].sort((a,b)=>(order.indexOf(a)+99*(order.indexOf(a)<0))-(order.indexOf(b)+99*(order.indexOf(b)<0)));}
export function firmaIssues(e){const out=[], f=e.firmantes||{}; rolesNeeded(e).forEach(r=>{if(!f[r]) out.push(`falta asignar: ${rolName(r).toLowerCase()}`);}); if(f.rev&&f.resp&&f.rev===f.resp) out.push("el revisor independiente coincide con el responsable del ensayo"); return out;}
export function allPeople(){const m=new Map(); (S.roles||[]).forEach(r=>r.personas.forEach(p=>{if(!m.has(p)) m.set(p,[]); m.get(p).push(r.nombre);})); return [...m.entries()].map(([nombre,roles])=>({nombre,roles}));}
export function setFirmante(eid,rid,v){if(lockGuard(eid)) return;const e=exById(eid); e.firmantes=e.firmantes||{}; if(v) e.firmantes[rid]=v; else delete e.firmantes[rid]; if(rid==="resp"&&v) e.operador=v; persist(); renderAll();}
export function toggleAsist(eid,n,on){if(lockGuard(eid)) return;const e=exById(eid); e.asistentes=(e.asistentes||[]).filter(x=>x!==n); if(on) e.asistentes.push(n); persist(); renderAll();}
export function setAeronave(eid,sn){if(lockGuard(eid)) return;const e=exById(eid); if(preClosed(e)) return; const a=S.aeronaves.find(x=>x.sn===sn); e.aeronave=a?a.sn:""; e.configSnap=a?clone(a.config):null; if(a&&(!e.hw||e.hw==="—")) e.hw=a.sn; persist(); renderAll();}
export function configDiff(e){const a=(S.aeronaves||[]).find(x=>x.sn===e.aeronave); if(!a||!e.configSnap) return [];
  const key=c=>[c.pn,c.ns,c.ver].join("|"); const m=Object.fromEntries(e.configSnap.map(c=>[c.ss,key(c)])); const n=Object.fromEntries(a.config.map(c=>[c.ss,key(c)]));
  return [...new Set([...Object.keys(m),...Object.keys(n)])].filter(k=>m[k]!==n[k]);}
export function teamSection(e){
  const need=rolesNeeded(e), f=e.firmantes||{}, iss=firmaIssues(e);
  const sel=need.map(rid=>{const r=S.roles.find(x=>x.id===rid); const ps=r?r.personas:[];
    return `<label class="f" for="fr-${e.id}-${rid}">${esc(rolName(rid))}<select class="inp" id="fr-${e.id}-${rid}" data-cambio="setFirmante('${e.id}','${rid}',this.value)"><option value="">Sin asignar</option>${ps.map(pn=>`<option value="${esc(pn)}" ${pn===f[rid]?"selected":""}>${esc(pn)}</option>`).join("")}</select></label>`;}).join("");
  const hasBrief=e.checklist.some(i=>docOf(i)==="brief");
  const asis=hasBrief?`<div class="stack" style="gap:4px;margin-top:10px"><b style="font-size:13px">Asistentes al briefing</b><div class="asis">${allPeople().map((pp,k)=>`<label for="as-${e.id}-${k}"><input type="checkbox" id="as-${e.id}-${k}" value="${esc(pp.nombre)}" ${(e.asistentes||[]).includes(pp.nombre)?"checked":""} data-cambio="toggleAsist('${e.id}',this.value,this.checked)"><span>${esc(pp.nombre)}<br><span class="muted" style="font-size:12px">${esc(pp.roles.join(", "))}</span></span></label>`).join("")||'<span class="muted">No hay personas en los roles del proyecto.</span>'}</div></div>`:"";
  return `<div class="sec"><h3>Equipo y firmas</h3><p class="muted" style="margin:0 0 8px;font-size:12px">Roles que firman el documento final de esta ejecución. Las personas salen de la pestaña <a href="#roles" data-accion="event.preventDefault();go('roles')">Roles y responsables</a>.</p><div class="formgrid">${sel}</div>
    ${iss.length?`<div class="note h-ambar" style="margin-top:8px">Mientras no se resuelva, el documento final sale como borrador: ${esc(iss.join("; "))}.</div>`:`<div class="note h-verde" style="margin-top:8px">Todos los firmantes asignados.</div>`}${asis}</div>`;
}
export function aircraftBlock(e){
  const pc=preClosed(e), diff=configDiff(e);
  const opts=`<option value="">Ninguna (banco o componente suelto)</option>${(S.aeronaves||[]).map(a=>`<option value="${esc(a.sn)}" ${a.sn===e.aeronave?"selected":""}>${esc(a.sn)} · ${esc(a.modelo)}</option>`).join("")}`;
  return `<label class="f" for="ac-${e.id}" style="margin-top:8px">Aeronave (número de serie)<select class="inp" id="ac-${e.id}" ${pc?"disabled":""} data-cambio="setAeronave('${e.id}',this.value)">${opts}</select></label>${campSelect(e)}
   ${pc&&e.aeronave?`<p class="muted" style="margin:4px 0 0;font-size:12px">Configuración fijada al cerrar la preparación (${fdt(e.preCerradaEn)}).</p>`:""}
   ${e.configSnap?`<details style="margin-top:6px"><summary style="cursor:pointer;font-size:13px">Configuración de ${esc(e.aeronave)} en esta ejecución (${pl(e.configSnap.length,"elemento","elementos")})</summary><div class="tblwrap"><table class="ct"><thead><tr><th>Elemento</th><th>P/N</th><th>S/N</th><th>Versión</th></tr></thead><tbody>${e.configSnap.map(c=>`<tr><td>${esc(c.ss)}</td><td>${esc(c.pn)}</td><td>${esc(c.ns)}</td><td>${esc(c.ver)}</td></tr>`).join("")}</tbody></table></div></details>`:""}
   ${diff.length?`<div class="note h-ambar" style="margin-top:6px">La configuración actual de ${esc(e.aeronave)} ha cambiado desde esta ejecución en: ${esc(diff.join(", "))}. El resultado puede necesitar re-verificación.</div>`:""}`;
}

/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_aircraftBlock(v) { aircraftBlock = v; return v; }
