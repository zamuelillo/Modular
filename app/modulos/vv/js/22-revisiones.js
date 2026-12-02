import { exponer } from './global.js';
import * as __este from './22-revisiones.js';
import {
  S, persist, // 02-estado.js
  esc, fdate, fdt, // 03-utilidades.js
  preClosed, // 04-motor.js
  renderAll, // 10-render.js
  exById, // 17-detalle.js
  configDiff, // 18-roles-aeronaves.js
  authorLabel, curAuthor, // 30-cripto.js
  lockGuard, // 32-firmas.js
  stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Revisiones y enlaces sospechosos ---------- */
export function currentRevs(t){return {test:t.rev||1,reqs:Object.fromEntries(t.verifica.map(r=>{const q=S.requisitos.find(x=>x.id===r); return [r,q?q.rev||1:1];}))};}
export function suspectInfo(t,e,R){
  if(!e||!e.medidoEn||!e.revs) return [];
  R=R||Object.fromEntries(S.requisitos.map(r=>[r.id,r])); const out=[];
  if((e.revs.test||1)!==(t.rev||1)){const h=(t.hist||[]).slice(-1)[0]; out.push(`La actividad ha cambiado (rev ${e.revs.test||1} → ${t.rev||1})${h&&h.cambios?": "+h.cambios:""}`);}
  t.verifica.forEach(r=>{const q=R[r]; if(!q) return; const prev=(e.revs.reqs||{})[r];
    if(prev===undefined) out.push(`El requisito ${r} se vinculó después de esta ejecución`);
    else if(prev!==(q.rev||1)){const h=(q.hist||[]).slice(-1)[0]; out.push(`El requisito ${r} ha cambiado (rev ${prev} → ${q.rev||1})${h&&h.cambios?": "+h.cambios:""}`);}});
  const cf=typeof window!=="undefined"?window.__VV_CFG:null;   // resumen de Configuración (lo carga 45-adjuntos.js)
  if(cf&&(t.dependeDe||[]).length) (cf.cambios||[]).forEach(c=>{ if(!(c.fecha>e.medidoEn)) return;
    const els=(c.elementos||[]).filter(x=>t.dependeDe.includes(x)), sen=!(t.sensibleA||[]).length||(c.categorias||[]).some(k=>t.sensibleA.includes(k));
    if(els.length&&sen) out.push(`Configuración: ${c.eco} cambia ${els.join(", ")} (${(c.categorias||[]).join(", ").toLowerCase()})${c.nivel?" · decidido en "+c.nivel:""}`); });
  const d=preClosed(e)?configDiff(e):[];
  if(d.length){const a=(S.aeronaves||[]).find(x=>x.sn===e.aeronave); if(!(a&&e.cfgAceptada===stable(a.config))) out.push(`La configuración de ${e.aeronave} ha cambiado en ${d.join(", ")}`);}
  return out;
}
export function suspectBlock(t,ct){
  if(!ct.sus||!ct.sus.length) return "";
  const e=ct.exec, hidden=ct.st==="FALLO"||ct.st==="DEG";
  return `<div class="note h-ambar"><b>${hidden?(ct.st==="FALLO"?"Fallo":"Resultado degradado")+" con cambios posteriores":"Pendiente de re-verificación"}.</b> La evidencia vigente (${esc(e.id)}, ${fdate(e.fecha)}) se obtuvo antes de estos cambios:<ul style="margin:4px 0 0;padding-left:18px">${ct.sus.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
    <p style="margin:6px 0 0;font-size:12.5px">${hidden?"El resultado se mantiene visible: un cambio nunca oculta un fallo ni una degradación. ":""}Registra una nueva ejecución o, si el análisis de impacto muestra que el resultado sigue siendo válido, acéptalo sin re-verificar.</p>
    <label class="f" for="acc-${e.id}" style="margin-top:6px">Análisis de impacto (obligatorio para aceptar)<textarea class="inp" id="acc-${e.id}" rows="2" placeholder="Por qué el resultado sigue siendo válido con los cambios"></textarea></label>
    <div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="acceptChange('${t.id}','${e.id}')">Aceptar sin re-verificar</button><button class="btn sm primary" data-accion="nuevaEjec('${t.id}')">Registrar nueva ejecución</button></div></div>`;
}
export function acceptChange(tid,eid){if(lockGuard(eid)) return;
  const t=S.ensayos.find(x=>x.id===tid), e=exById(eid), el=document.getElementById("acc-"+eid); const txt=el?el.value.trim():"";
  if(!txt){if(el){el.focus(); el.placeholder="Escribe el análisis de impacto antes de aceptar";} return;}
  const reasons=suspectInfo(t,e); e.aceptaciones=e.aceptaciones||[];
  e.aceptaciones.push({fecha:new Date().toISOString(),autor:curAuthor(),motivo:txt,cambios:reasons});
  e.revs=currentRevs(t); const a=(S.aeronaves||[]).find(x=>x.sn===e.aeronave); if(a&&configDiff(e).length) e.cfgAceptada=stable(a.config);
  persist(); renderAll();
}
export function unlinkTest(rid,tid){const t=S.ensayos.find(x=>x.id===tid); if(!t) return; t.verifica=t.verifica.filter(x=>x!==rid); persist(); renderAll();}
export function linkTest(rid){const sel=document.getElementById("lk-"+rid); if(!sel||!sel.value) return; const t=S.ensayos.find(x=>x.id===sel.value); if(t&&!t.verifica.includes(rid)) t.verifica.push(rid); persist(); renderAll();}
export function linkBlock(rid){
  const opts=S.ensayos.filter(t=>!t.verifica.includes(rid));
  if(!opts.length) return "";
  return `<div class="toolbar" style="margin-top:8px"><label class="f" for="lk-${rid}" style="flex:1;min-width:200px">Vincular una actividad existente<select class="inp" id="lk-${rid}"><option value="">Elige una actividad…</option>${opts.map(t=>`<option value="${esc(t.id)}">${esc(t.id)} · ${esc(t.nombre)}</option>`).join("")}</select></label><button class="btn sm" style="align-self:end" data-accion="linkTest('${rid}')">Vincular</button></div><p class="muted" style="font-size:12px;margin:4px 0 0">Si la actividad ya tiene evidencias, pasarán a pendientes de re-verificación: no se evaluaron contra este requisito.</p>`;
}
export function histBlock(h){
  if(!h||!h.length) return "";
  return `<div class="sec"><h3>Historial de cambios</h3><div class="panel list">${h.slice().reverse().map(x=>`<div class="row" style="cursor:default"><span class="rowname"><span class="mono" style="font-weight:600">rev ${x.rev}</span><span>${esc(x.cambios||"")}${x.motivo?`<br><span class="muted" style="font-size:12px">${esc(x.motivo)}</span>`:""}</span></span><span class="muted" style="font-size:12px">${fdt(x.fecha)}${x.autor?" · "+esc(authorLabel(x.autor)):""}</span></div>`).join("")}</div></div>`;
}

