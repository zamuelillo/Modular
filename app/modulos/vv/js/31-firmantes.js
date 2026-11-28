import { exponer } from './global.js';
import * as __este from './31-firmantes.js';
import {
  S, UI, persist, // 02-estado.js
  chip, esc, fdt, // 03-utilidades.js
  renderAll, // 10-render.js
  allPeople, // 18-roles-aeronaves.js
  createKeyPair, decryptPk8, encryptPk8, fpGroups, fpShort, gv, sha256Bytes, signStr, toast, unlockKey, vcheck, // 30-cripto.js
  SYNC, stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Firmantes ---------- */
export const signerById=id=>(S.firmantes||[]).find(x=>x.id===id);
export function rolePeople(rid){return ((S.roles||[]).find(r=>r.id===rid)||{personas:[]}).personas;}
export function accState(s){
  if(!s.acreditacion) return ["gris","No acreditado"];
  const ok=(s.acreditacion.verificaciones||[]).filter(v=>{const vs=signerById(v.verificador); return vs&&vcheck(vs.spki,v.sig,verifPayload(v))===true;});
  return ok.length?["verde",`Acreditado · declaración verificada por ${ok.map(v=>signerById(v.verificador).nombre).join(", ")}`]:["azul","Acreditado · declaración firmada adjunta, sin verificar"];
}
export const accLabel=s=>accState(s)[1];
export function verifPayload(v){return stable({tipo:"verificacion-acreditacion",proyecto:S.id,firmante:v.firmante,sha256:v.sha256,fecha:v.fecha,verificador:v.verificador});}
export function revokePayload(r){return stable({tipo:"revocacion",proyecto:S.id,revocado:r.revocado,motivo:r.motivo,fecha:r.fecha,firmante:r.por});}
export async function createSigner(){
  const nombre=gv("fa-n").trim(), p1=gv("fa-p1"), p2=gv("fa-p2");
  if(!nombre) return toast("Indica tu nombre tal y como aparece en los roles del proyecto.");
  if(p1.length<10) return toast("La frase de paso debe tener al menos 10 caracteres.");
  if(p1!==p2) return toast("Las dos frases de paso no coinciden.");
  if((S.firmantes||[]).some(x=>x.nombre===nombre&&!x.revocada)) return toast(`Ya hay una clave activa para ${nombre}. Revócala antes de crear otra.`);
  UI.busy="alta"; renderAll();
  try{const k=await createKeyPair(p1); S.firmantes=S.firmantes||[]; S.firmantes.push({id:"f"+k.fp.slice(0,12),nombre,fp:k.fp,spki:k.spki,enc:k.enc,creado:new Date().toISOString(),acreditacion:null,revocada:null});
    persist(); toast("Clave creada. Ahora puedes acreditarla con tu certificado reconocido.");}
  catch(e){toast("No se pudo crear la clave: "+e.message);} UI.busy=""; renderAll();
}
export async function changePass(fid,k){
  const s=signerById(fid), old=gv("cp-o-"+k), n1=gv("cp-1-"+k), n2=gv("cp-2-"+k);
  if(n1.length<10) return toast("La nueva frase de paso debe tener al menos 10 caracteres."); if(n1!==n2) return toast("Las nuevas frases de paso no coinciden.");
  UI.busy="cp"+k; renderAll();
  try{const pk8=await decryptPk8(s,old); s.enc=await encryptPk8(pk8,n1); persist(); toast("Frase de paso cambiada.");}catch(e){toast(e.message);} UI.busy=""; renderAll();
}
export async function revokeSigner(fid,k){
  const target=signerById(fid), actor=signerById(gv("rv-f-"+k)), pass=gv("rv-p-"+k), motivo=gv("rv-m-"+k).trim();
  if(!motivo) return toast("Indica el motivo de la revocación."); if(!actor) return toast("Elige quién firma la revocación.");
  if(actor.id!==fid&&!rolePeople("chief").includes(actor.nombre)&&!rolePeople("claves").includes(actor.nombre)) return toast("Solo el propio firmante, un Chief Engineer o un Gestor de claves pueden revocar una clave.");
  UI.busy="rv"+k; renderAll();
  try{const key=await unlockKey(actor,pass); const r={revocado:fid,motivo,fecha:new Date().toISOString(),por:actor.id}; r.sig=await signStr(key,revokePayload(r)); target.revocada=r; UI.faName=target.nombre; persist(); toast(`Clave revocada; las firmas anteriores siguen siendo válidas. ${target.nombre} puede crear una clave nueva abajo.`);}
  catch(e){toast(e.message);} UI.busy=""; renderAll();
}
export async function uploadDeclaration(fid,inp){
  const f=inp.files&&inp.files[0]; if(!f) return; const s=signerById(fid);
  if(!SYNC.assets) return toast("Subir ficheros no está disponible en esta vista (requiere permiso de colaborador o editor en el artefacto).");
  try{const buf=new Uint8Array(await f.arrayBuffer()); if(String.fromCharCode(...buf.slice(0,4))!=="%PDF") return toast("El fichero no es un PDF.");
    const sha=sha256Bytes(buf); const r=await SYNC.assets.upload(f,{type:"application/pdf"});
    s.acreditacion={assetId:r.id,sha256:sha,nombre:f.name,fecha:new Date().toISOString(),verificaciones:[]}; persist(); renderAll(); toast("Declaración firmada adjuntada.");}
  catch(e){toast("No se pudo subir: "+(e.code||e.message));}
}
export async function verifyAccreditation(fid,k){
  const s=signerById(fid), v=signerById(gv("va-f-"+k)), pass=gv("va-p-"+k);
  if(!v) return toast("Elige tu clave."); if(v.id===fid) return toast("La verificación debe hacerla otra persona.");
  UI.busy="va"+k; renderAll();
  try{const key=await unlockKey(v,pass); const rec={firmante:fid,sha256:s.acreditacion.sha256,fecha:new Date().toISOString(),verificador:v.id}; rec.sig=await signStr(key,verifPayload(rec)); s.acreditacion.verificaciones=(s.acreditacion.verificaciones||[]).concat([rec]); persist(); toast("Verificación registrada.");}
  catch(e){toast(e.message);} UI.busy=""; renderAll();
}
export async function unlockSession(){
  const s=signerById(gv("us-f")), pass=gv("us-p"); if(!s) return toast("Elige tu clave."); UI.busy="us"; renderAll();
  try{const key=await unlockKey(s,pass); SYNC.sessKey={firmanteId:s.id,nombre:s.nombre,key}; toast(`Tus cambios se registrarán firmados como ${s.nombre}.`);}catch(e){toast(e.message);} UI.busy=""; renderAll();
}
export function lockSession(){SYNC.sessKey=null; renderAll();}
export function sessionBox(){
  const act=(S.firmantes||[]).filter(x=>!x.revocada);
  if(SYNC.sessKey) return `<div class="note h-verde">Tus cambios en este proyecto se registran firmados como <b>${esc(SYNC.sessKey.nombre)}</b>. La clave desbloqueada solo existe en esta pestaña. <button class="btn sm" data-accion="lockSession()">Bloquear</button></div>`;
  if(!act.length) return "";
  return `<div class="panel p stack"><b style="font-size:14px">Firmar mis cambios en esta sesión</b><p class="muted" style="margin:0;font-size:12.5px">Desbloquea tu clave para que cada cambio que hagas quede firmado en el registro de auditoría. Sin desbloquear, tus cambios constan como «sin identificar».</p>
    <div class="formgrid"><label class="f" for="us-f">Mi clave<select class="inp" id="us-f">${act.map(x=>`<option value="${esc(x.id)}">${esc(x.nombre)} · ${fpShort(x.fp)}</option>`).join("")}</select></label><label class="f" for="us-p">Frase de paso<input class="inp" type="password" id="us-p" autocomplete="off"></label><div style="display:flex;align-items:end"><button class="btn" ${UI.busy==="us"?"disabled":""} data-accion="unlockSession()">${UI.busy==="us"?"Desbloqueando…":"Desbloquear"}</button></div></div></div>`;
}
export function viewFirmantes(){
  const people=allPeople().map(x=>x.nombre), act=(S.firmantes||[]).filter(x=>!x.revocada), chiefKeys=act.filter(x=>rolePeople("chief").includes(x.nombre)||rolePeople("claves").includes(x.nombre));
  const cards=(S.firmantes||[]).map((x,k)=>{const a=accState(x);
    const revSt=x.revocada?(()=>{const by=signerById(x.revocada.por); const ok=by?vcheck(by.spki,x.revocada.sig,revokePayload(x.revocada)):false; return `<div class="note h-rojo">Revocada el ${fdt(x.revocada.fecha)} por ${esc(by?by.nombre:"?")}: ${esc(x.revocada.motivo)} ${ok===false?"· <b>firma de revocación no válida</b>":""}</div>`;})():"";
    const actors=[x,...chiefKeys.filter(c=>c.id!==x.id)].filter(c=>!c.revocada);
    return `<div class="panel p stack" style="gap:8px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><h3 style="font-size:16px">${esc(x.nombre)}</h3>${x.revocada?chip("rojo","Revocada"):chip(a[0],a[1])}</div>
      <dl class="meta"><dt>Clave</dt><dd class="mono">${esc(x.id)}</dd><dt>Huella</dt><dd class="fpc">${fpGroups(x.fp)}</dd><dt>Alta</dt><dd>${fdt(x.creado)}</dd>${x.acreditacion?`<dt>Declaración</dt><dd><a href="/_blob/${esc(x.acreditacion.assetId)}" target="_blank" rel="noopener">${esc(x.acreditacion.nombre)}</a><br><span class="fpc">SHA-256 ${fpShort(x.acreditacion.sha256)}…</span></dd>`:""}</dl>${revSt}
      ${x.revocada?"":`<div class="toolbar"><button class="btn sm" data-accion="downloadDeclaration('${esc(x.id)}')">Descargar declaración para firmar</button><label class="btn sm" for="ud-${k}">${x.acreditacion?"Sustituir declaración firmada":"Subir declaración firmada (PDF)"}</label><input type="file" id="ud-${k}" accept="application/pdf" hidden data-cambio="uploadDeclaration('${esc(x.id)}',this)"></div>
      ${x.acreditacion&&act.some(v=>v.id!==x.id)?`<details><summary style="cursor:pointer;font-size:13px">Verificar la declaración (otra persona, tras comprobarla con VALIDe o Adobe)</summary><div class="formgrid" style="margin-top:6px"><label class="f" for="va-f-${k}">Mi clave<select class="inp" id="va-f-${k}">${act.filter(v=>v.id!==x.id).map(v=>`<option value="${esc(v.id)}">${esc(v.nombre)}</option>`).join("")}</select></label><label class="f" for="va-p-${k}">Frase de paso<input class="inp" type="password" id="va-p-${k}" autocomplete="off"></label><div style="display:flex;align-items:end"><button class="btn sm" ${UI.busy==="va"+k?"disabled":""} data-accion="verifyAccreditation('${esc(x.id)}',${k})">Firmar verificación</button></div></div></details>`:""}
      <details><summary style="cursor:pointer;font-size:13px">Cambiar frase de paso</summary><div class="formgrid" style="margin-top:6px"><label class="f" for="cp-o-${k}">Actual<input class="inp" type="password" id="cp-o-${k}" autocomplete="off"></label><label class="f" for="cp-1-${k}">Nueva<input class="inp" type="password" id="cp-1-${k}" autocomplete="off"></label><label class="f" for="cp-2-${k}">Repite la nueva<input class="inp" type="password" id="cp-2-${k}" autocomplete="off"></label><div style="display:flex;align-items:end"><button class="btn sm" ${UI.busy==="cp"+k?"disabled":""} data-accion="changePass('${esc(x.id)}',${k})">Cambiar</button></div></div></details>
      <details><summary style="cursor:pointer;font-size:13px">Revocar esta clave</summary><div class="formgrid" style="margin-top:6px"><label class="f" for="rv-f-${k}">Firma la revocación<select class="inp" id="rv-f-${k}">${actors.map(c=>`<option value="${esc(c.id)}">${esc(c.nombre)}${c.id===x.id?" (propia)":rolePeople("claves").includes(c.nombre)?" (Gestor de claves)":" (Chief Engineer)"}</option>`).join("")}</select></label><label class="f" for="rv-p-${k}">Frase de paso<input class="inp" type="password" id="rv-p-${k}" autocomplete="off"></label><label class="f" for="rv-m-${k}">Motivo<input class="inp" id="rv-m-${k}"></label><div style="display:flex;align-items:end"><button class="btn sm" ${UI.busy==="rv"+k?"disabled":""} data-accion="revokeSigner('${esc(x.id)}',${k})">Revocar</button></div></div></details>`}
    </div>`;}).join("");
  return `<div class="stack">
    <div class="note h-azul">Cada firmante tiene su propio par de claves. La clave privada se guarda cifrada con su frase de paso: nadie más puede usarla, tampoco quien administra el artefacto. Las firmas no dependen de ninguna cuenta ni organización. La identidad legal de cada clave se acredita firmando su declaración con un certificado reconocido (AutoFirma, DNIe, FNMT); quien no la acredite firma como <b>no acreditado</b>.</div>
    ${sessionBox()}
    <div class="panel p stack"><h2 style="font-size:17px">Darme de alta como firmante</h2>
      <div class="formgrid"><label class="f" for="fa-n">Nombre (como figura en los roles)<input class="inp" id="fa-n" list="fa-people" autocomplete="off" value="${esc(UI.faName||"")}"><datalist id="fa-people">${people.map(n=>`<option value="${esc(n)}"></option>`).join("")}</datalist></label>
      <label class="f" for="fa-p1">Frase de paso (mínimo 10 caracteres)<input class="inp" type="password" id="fa-p1" autocomplete="new-password"></label><label class="f" for="fa-p2">Repite la frase de paso<input class="inp" type="password" id="fa-p2" autocomplete="new-password"></label>
      <div style="display:flex;align-items:end"><button class="btn primary" ${UI.busy==="alta"?"disabled":""} data-accion="createSigner()">${UI.busy==="alta"?"Generando clave…":"Crear mi clave"}</button></div></div>
      <p class="muted" style="margin:0;font-size:12px">Si olvidas la frase de paso no hay forma de recuperarla: revoca la clave y crea otra.</p></div>
    ${cards||'<p class="muted">Todavía no hay firmantes en este proyecto.</p>'}
  </div>`;
}

