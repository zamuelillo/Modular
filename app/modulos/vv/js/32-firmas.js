import { exponer } from './global.js';
import * as __este from './32-firmas.js';
import {
  S, UI, persist, // 02-estado.js
  chip, esc, fdt, // 03-utilidades.js
  validity, // 04-motor.js
  renderAll, // 10-render.js
  exById, // 17-detalle.js
  firmaIssues, rolName, rolesNeeded, // 18-roles-aeronaves.js
  curAuthor, fpShort, gv, sha256, sha256Bytes, signStr, toast, unlockKey, vcheck, // 30-cripto.js
  rolePeople, signerById, // 31-firmantes.js
  SYNC, stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Firma de ejecuciones, cierre y reapertura ---------- */
export function execContent(t,e){const omit=["firmas","firmasAnteriores","reaperturas","reaperturaPendiente","cualificada","informe","campana"]; const ex={}; Object.keys(e).forEach(k=>{if(!omit.includes(k)) ex[k]=e[k];});
  return {formato:"vv-contenido-1",proyecto:S.id,ensayo:{id:t.id,rev:t.rev||1,nivel:t.nivel,entorno:t.entorno,nombre:t.nombre,criterios:t.criterios,verifica:t.verifica},
    requisitos:t.verifica.map(r=>{const q=S.requisitos.find(x=>x.id===r); return q?{id:q.id,rev:q.rev||1,texto:q.texto,crit:q.crit}:{id:r};}),ejecucion:ex};}
export const HCACHE=new Map(); export function execHash(t,e){const s=stable(execContent(t,e)); let h=HCACHE.get(s); if(!h){h=sha256(s); if(HCACHE.size>400) HCACHE.clear(); HCACHE.set(s,h);} return h;}
export function firmaPayload(e,f){return stable({tipo:"firma-ejecucion",proyecto:S.id,ejecucion:e.id,rol:f.rol,hash:f.hash,fecha:f.fecha,firmante:f.firmanteId});}
export function firmaState(t,e,f,hash){
  const sg=signerById(f.firmanteId); if(!sg) return ["rojo","Firmante desconocido"];
  if(f.hash!==hash) return ["ambar","Invalidada: el contenido cambió después de firmar"];
  if((e.firmantes||{})[f.rol]!==sg.nombre) return ["rojo","No autorizada: no es la persona asignada al rol"];
  if(sg.revocada&&sg.revocada.fecha<f.fecha) return ["rojo","Clave revocada antes de firmar"];
  const v=vcheck(sg.spki,f.sig,firmaPayload(e,f)); if(v===null) return ["azul","Comprobando firma…"]; if(!v) return ["rojo","Firma criptográfica no válida"];
  return ["verde","Válida"];
}
export function isClosed(t,e){
  if(!t||!e||!(e.firmas||[]).length||validity(e)!=="OK") return false; const hash=execHash(t,e);
  return rolesNeeded(e).every(r=>(e.firmas||[]).some(f=>f.rol===r&&["verde","azul"].includes(firmaState(t,e,f,hash)[0])));
}
export function lockGuard(eid){const e=exById(eid); const t=e&&S.ensayos.find(x=>x.id===e.ensayo); if(t&&isClosed(t,e)){toast("Ejecución cerrada y firmada: el Chief Engineer debe reabrirla para modificarla."); return true;} return false;}
export function requiresQualified(t){const pol=((S.params||{}).cualificada)||{}; return (pol.niveles||[]).includes(t.nivel)||(pol.entornos||[]).includes(t.entorno)||t.verifica.some(r=>(pol.crit||[]).includes((S.requisitos.find(x=>x.id===r)||{}).crit));}
export function qualState(t,e){if(!e.cualificada) return ["ambar","Pendiente de firma cualificada"]; if(e.cualificada.hashContenido!==execHash(t,e)) return ["rojo","El PDF firmado ya no corresponde al contenido"]; return ["verde","Firmada con certificado reconocido"];}
export function openSign(eid,rol){UI.signForm={eid,rol,err:"",busy:false}; renderAll();}
export async function doSign(eid,rol){
  const e=exById(eid), t=S.ensayos.find(x=>x.id===e.ensayo), sg=signerById(gv("sg-f")), pass=gv("sg-p"), F=UI.signForm;
  const fail=m=>{F.err=m; F.busy=false; renderAll();};
  if(validity(e)!=="OK") return fail("La ejecución todavía no es válida: cierra el checklist y registra las medidas.");
  if(firmaIssues(e).length) return fail("Asigna antes todos los roles de firma.");
  if(!sg) return fail("Elige tu clave de firmante."); if(sg.revocada) return fail("Esa clave está revocada.");
  if(sg.nombre!==(e.firmantes||{})[rol]) return fail("Solo puede firmar la persona asignada a este rol.");
  F.busy=true; F.err=""; renderAll();
  try{const key=await unlockKey(sg,pass); const f={rol,firmanteId:sg.id,nombre:sg.nombre,fp:sg.fp,hash:execHash(t,e),fecha:new Date().toISOString(),acreditado:!!sg.acreditacion};
    f.sig=await signStr(key,firmaPayload(e,f));
    const old=(e.firmas||[]).filter(x=>x.rol===rol); e.firmasAnteriores=(e.firmasAnteriores||[]).concat(old); e.firmas=(e.firmas||[]).filter(x=>x.rol!==rol).concat([f]);
    UI.signForm=null; persist(); renderAll(); toast(isClosed(t,e)?"Firmado. Todas las firmas están completas: la ejecución queda cerrada.":"Firmado.");}
  catch(err){fail(err.message||"No se pudo firmar.");}
}
export function reopenPayload(e,r){return stable({tipo:"reapertura",proyecto:S.id,ejecucion:e.id,hash:r.hash,motivo:r.motivo,rol:r.rol,fecha:r.fecha,firmante:r.firmanteId});}
export async function doReopen(eid){
  const e=exById(eid), t=S.ensayos.find(x=>x.id===e.ensayo), pend=e.reaperturaPendiente, step=pend?"cal":"chief";
  const motivo=pend?pend.motivo:gv("ro-m").trim(), sg=signerById(gv("ro-f")), pass=gv("ro-p");
  if(!motivo) return toast("Indica el motivo de la reapertura."); if(!sg) return toast("Elige la clave que firma.");
  if(!rolePeople(step).includes(sg.nombre)) return toast(step==="chief"?"Solo un Chief Engineer puede reabrir.":"La segunda firma debe ser de Calidad.");
  if(sg.revocada) return toast("Esa clave está revocada."); if(pend&&pend.firmas.some(f=>f.firmanteId===sg.id)) return toast("La segunda firma debe hacerla otra persona.");
  UI.busy="ro"; renderAll();
  try{const key=await unlockKey(sg,pass); const rec={rol:step,firmanteId:sg.id,nombre:sg.nombre,fecha:new Date().toISOString(),hash:pend?pend.hash:execHash(t,e),motivo}; rec.sig=await signStr(key,reopenPayload(e,rec));
    if(!pend&&S.params.reabrirRequiereCalidad){e.reaperturaPendiente={motivo,hash:rec.hash,fecha:rec.fecha,firmas:[rec]}; toast("Solicitud firmada. Falta la firma de Calidad.");}
    else {const firmas=pend?pend.firmas.concat([rec]):[rec]; e.reaperturas=(e.reaperturas||[]).concat([{fecha:rec.fecha,motivo,hash:rec.hash,firmas,firmasAnuladas:e.firmas||[]}]);
      e.firmasAnteriores=(e.firmasAnteriores||[]).concat(e.firmas||[]); e.firmas=[]; delete e.reaperturaPendiente; toast("Ejecución reabierta. Las firmas anteriores quedan anuladas.");}
    persist();}
  catch(err){toast(err.message);} UI.busy=""; renderAll();
}
export function cancelReopen(eid){const e=exById(eid); delete e.reaperturaPendiente; persist(); renderAll();}
export async function uploadQualified(eid,inp){
  const f=inp.files&&inp.files[0]; if(!f) return; const e=exById(eid), t=S.ensayos.find(x=>x.id===e.ensayo);
  if(!isClosed(t,e)) return toast("Primero deben estar completas las firmas internas.");
  if(!SYNC.assets) return toast("Subir ficheros no está disponible en esta vista (requiere permiso de colaborador o editor en el artefacto).");
  try{const buf=new Uint8Array(await f.arrayBuffer()); if(String.fromCharCode(...buf.slice(0,4))!=="%PDF") return toast("El fichero no es un PDF.");
    const sha=sha256Bytes(buf); const r=await SYNC.assets.upload(f,{type:"application/pdf"});
    e.cualificada={assetId:r.id,sha256:sha,nombre:f.name,fecha:new Date().toISOString(),hashContenido:execHash(t,e),subidoPor:curAuthor()}; persist(); renderAll(); toast("PDF con firma cualificada adjuntado.");}
  catch(err){toast("No se pudo subir: "+(err.code||err.message));}
}
export function signatureSection(t,e){
  const hash=execHash(t,e), need=rolesNeeded(e), v=validity(e), iss=firmaIssues(e), closed=isClosed(t,e), canSign=v==="OK"&&!iss.length&&!closed;
  const rows=need.map(r=>{const fs=(e.firmas||[]).filter(f=>f.rol===r), last=fs[fs.length-1], st=last?firmaState(t,e,last,hash):null, who=(e.firmantes||{})[r]||"";
    const keys=(S.firmantes||[]).filter(x=>x.nombre===who&&!x.revocada); const F=UI.signForm&&UI.signForm.eid===e.id&&UI.signForm.rol===r?UI.signForm:null;
    const form=F?`<div class="sigform stack" style="gap:6px;margin-top:4px">${keys.length?`<div class="formgrid"><label class="f" for="sg-f">Clave de ${esc(who)}<select class="inp" id="sg-f">${keys.map(x=>`<option value="${esc(x.id)}">${fpShort(x.fp)} · ${x.acreditacion?"acreditada":"no acreditada"}</option>`).join("")}</select></label><label class="f" for="sg-p">Frase de paso<input class="inp" type="password" id="sg-p" autocomplete="off"></label><div style="display:flex;align-items:end;gap:6px"><button class="btn sm primary" ${F.busy?"disabled":""} data-accion="doSign('${e.id}','${r}')">${F.busy?"Firmando…":"Firmar"}</button><button class="btn sm" data-accion="uiPon('signForm',null)">Cancelar</button></div></div>`:`<div class="note h-ambar">${esc(who||"La persona asignada")} no tiene clave de firmante. Debe darse de alta en la pestaña <a href="#firmantes" data-accion="event.preventDefault();closeDrawer();go('firmantes')">Firmantes</a>.</div>`}${F.err?`<div class="werr">${esc(F.err)}</div>`:""}</div>`:"";
    return `<div class="sigrow"><div><b style="font-size:13px">${esc(rolName(r))}</b><br><span class="muted" style="font-size:12.5px">${esc(who||"Sin asignar")}</span></div><div>${st?chip(st[0],st[1]):chip("gris","Sin firmar")}${last?`<br><span class="muted mono" style="font-size:11.5px">${fdt(last.fecha)} · ${fpShort(last.fp)} · ${last.acreditado?"acreditado":"no acreditado"}</span>`:""}</div><div>${canSign&&(!st||st[0]!=="verde")&&!F?`<button class="btn sm" data-accion="openSign('${e.id}','${r}')">Firmar</button>`:""}</div>${form}</div>`;}).join("");
  let html=`<div class="sec"><h3>Firmas electrónicas</h3><p class="muted" style="margin:0 0 6px;font-size:12px">Huella del contenido: <span class="fpc">${fpShort(hash)}…</span> Cualquier cambio en la ejecución, la actividad o sus requisitos la modifica e invalida las firmas.</p>
    ${!closed&&v!=="OK"?'<div class="note h-gris">Se podrá firmar cuando la ejecución sea válida: checklist cerrado y medidas registradas.</div>':""}${!closed&&v==="OK"&&iss.length?`<div class="note h-ambar">Antes de firmar: ${esc(iss.join("; "))}.</div>`:""}
    ${closed?'<div class="note h-verde"><b>Cerrada.</b> Todas las firmas requeridas son válidas.</div>':""}<div class="stack" style="gap:6px">${rows}</div>`;
  if(requiresQualified(t)){const q=qualState(t,e);
    html+=`<div class="note h-${q[0]}" style="margin-top:10px"><b>Firma cualificada requerida por la política del proyecto.</b> ${esc(q[1])}.${e.cualificada?` <a href="/_blob/${esc(e.cualificada.assetId)}" target="_blank" rel="noopener">${esc(e.cualificada.nombre)}</a> · <span class="fpc">SHA-256 ${fpShort(e.cualificada.sha256)}…</span>`:""}
      <ol style="margin:6px 0 0;padding-left:18px;font-size:12.5px"><li>Exporta el informe en PDF.</li><li>Fírmalo con tu certificado reconocido (AutoFirma, DNIe, FNMT).</li><li>Súbelo aquí. La validez legal de la firma se comprueba con VALIDe o Adobe.</li></ol>
      <div class="toolbar" style="margin-top:6px"><button class="btn sm" data-accion="exportPDF('${e.id}')">Exportar PDF para firmar</button>${closed?`<label class="btn sm" for="qf-${esc(e.id)}">Subir PDF firmado</label><input type="file" id="qf-${esc(e.id)}" accept="application/pdf" hidden data-cambio="uploadQualified('${e.id}',this)">`:'<span class="muted" style="font-size:12px">Podrás subirlo cuando la ejecución esté cerrada.</span>'}</div></div>`;}
  if(closed||e.reaperturaPendiente){const pend=e.reaperturaPendiente, step=pend?"cal":"chief", keys=(S.firmantes||[]).filter(x=>rolePeople(step).includes(x.nombre)&&!x.revocada&&!(pend&&pend.firmas.some(f=>f.firmanteId===x.id)));
    html+=`<details ${pend?"open":""} style="margin-top:10px"><summary style="cursor:pointer;font-size:13.5px;font-weight:600">Reabrir ejecución</summary><div class="stack" style="gap:6px;margin-top:6px">
      ${pend?`<div class="note h-ambar">Solicitud firmada por ${esc(pend.firmas[0].nombre)} (Chief Engineer) el ${fdt(pend.fecha)}: «${esc(pend.motivo)}». Falta la firma de Calidad. <button class="btn sm" data-accion="cancelReopen('${e.id}')">Cancelar solicitud</button></div>`:`<p class="muted" style="margin:0;font-size:12.5px">Solo el Chief Engineer puede reabrir${S.params.reabrirRequiereCalidad?" y este proyecto exige además la firma de Calidad":""}. Reabrir anula las firmas actuales.</p><label class="f" for="ro-m">Motivo<input class="inp" id="ro-m"></label>`}
      ${keys.length?`<div class="formgrid"><label class="f" for="ro-f">${pend?"Clave de Calidad":"Clave del Chief Engineer"}<select class="inp" id="ro-f">${keys.map(x=>`<option value="${esc(x.id)}">${esc(x.nombre)}</option>`).join("")}</select></label><label class="f" for="ro-p">Frase de paso<input class="inp" type="password" id="ro-p" autocomplete="off"></label><div style="display:flex;align-items:end"><button class="btn sm" ${UI.busy==="ro"?"disabled":""} data-accion="doReopen('${e.id}')">${pend?"Firmar como Calidad y reabrir":S.params.reabrirRequiereCalidad?"Firmar solicitud":"Firmar y reabrir"}</button></div></div>`:`<div class="note h-gris">${pend?"Nadie del rol Calidad":"Ningún Chief Engineer"} tiene clave de firmante disponible.</div>`}</div></details>`;}
  if((e.reaperturas||[]).length) html+=`<div style="margin-top:8px;font-size:12.5px" class="muted">Reaperturas: ${e.reaperturas.map(r=>`${fdt(r.fecha)} (${r.firmas.map(f=>esc(f.nombre)).join(" + ")}): ${esc(r.motivo)}`).join(" · ")}</div>`;
  html+=`<div class="toolbar" style="margin-top:10px"><button class="btn sm" data-accion="exportPDF('${e.id}')">Descargar informe en PDF</button><button class="btn sm" data-accion="exportWord('${e.id}')">Descargar informe en Word</button><button class="btn sm" data-accion="exportPackage('${e.id}')">Exportar paquete de verificación</button></div></div>`;
  return html;
}

