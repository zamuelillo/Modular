import { exponer } from './global.js';
import * as __este from './33-roles-firma.js';
import {
  DEF_NIVELES, // 00-config.js
  S, UI, persist, // 02-estado.js
  esc, fdt, // 03-utilidades.js
  renderAll, // 10-render.js
  gv, sha256, signStr, toast, unlockKey, vcheck, // 30-cripto.js
  rolePeople, signerById, // 31-firmantes.js
  encId, stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Asignación de roles firmada ---------- */
export function rolesPayload(rf){return stable({tipo:"asignacion-roles",proyecto:S.id,hash:rf.hash,fecha:rf.fecha,firmante:rf.firmanteId});}
export function rolesState(){const rf=S.rolesFirma; if(!rf) return ["gris","Asignación de roles sin firmar"];
  if(rf.hash!==sha256(stable(S.roles))) return ["ambar","La asignación de roles ha cambiado desde la última firma"];
  const sg=signerById(rf.firmanteId); if(!sg) return ["rojo","Firmada por una clave desconocida"]; if(!rolePeople("chief").includes(sg.nombre)) return ["rojo","Firmada por alguien que no es Chief Engineer"];
  const v=vcheck(sg.spki,rf.sig,rolesPayload(rf)); if(v===null) return ["azul","Comprobando firma…"]; if(!v) return ["rojo","Firma de la asignación no válida"];
  return ["verde",`Asignación de roles firmada por ${sg.nombre} (Chief Engineer) el ${fdt(rf.fecha)}`];}
export async function signRoles(){const sg=signerById(gv("rs-f")), pass=gv("rs-p"); if(!sg) return toast("Elige la clave del Chief Engineer."); UI.busy="rs"; renderAll();
  try{const key=await unlockKey(sg,pass); const rf={hash:sha256(stable(S.roles)),fecha:new Date().toISOString(),firmanteId:sg.id}; rf.sig=await signStr(key,rolesPayload(rf)); S.rolesFirma=rf; persist(); toast("Asignación de roles firmada.");}catch(e){toast(e.message);} UI.busy=""; renderAll();}
export function rolesSigBox(){const st=rolesState(), cp=rolePeople("chief"), keys=(S.firmantes||[]).filter(x=>cp.includes(x.nombre)&&!x.revocada);
  return `<div class="note h-${st[0]}"><b>${esc(st[1])}.</b> <span style="font-size:12.5px">La asignación decide quién firma cada documento y quién puede reabrir. Cada cambio debe firmarlo un Chief Engineer; si no, las firmas muestran el aviso.</span>
    ${st[0]==="verde"||st[0]==="azul"?"":keys.length?`<div class="formgrid" style="margin-top:8px"><label class="f" for="rs-f">Clave del Chief Engineer<select class="inp" id="rs-f">${keys.map(x=>`<option value="${esc(x.id)}">${esc(x.nombre)}</option>`).join("")}</select></label><label class="f" for="rs-p">Frase de paso<input class="inp" type="password" id="rs-p" autocomplete="off"></label><div style="display:flex;align-items:end"><button class="btn sm primary" ${UI.busy==="rs"?"disabled":""} data-accion="signRoles()">Firmar asignación</button></div></div>`:`<p style="margin:6px 0 0;font-size:12.5px">${cp.length?"Ningún Chief Engineer tiene todavía clave de firmante (pestaña Firmantes).":"Asigna primero al menos una persona al rol Chief Engineer."}</p>`}</div>`;}
export function policyPanel(){const P=S.params, pol=P.cualificada||{}, lv=S.niveles||DEF_NIVELES, envs=Object.keys(S.plantillas||{});
  const cb=(k,v,l)=>{const id=`pol-${k}-${encId(v)}`; return `<label for="${id}"><input type="checkbox" id="${id}" ${(pol[k]||[]).includes(v)?"checked":""} data-cambio="setPol('${k}','${esc(v)}',this.checked)"><span>${esc(l)}</span></label>`;};
  return `<div class="panel p stack"><h2 style="font-size:17px">Política de firmas</h2><p class="muted" style="margin:0;font-size:13px">Las ejecuciones que cumplan alguna condición exigen, además de las firmas internas, un PDF firmado con certificado reconocido.</p>
    <b style="font-size:13px">Por nivel de la V</b><div class="asis">${lv.map(n=>cb("niveles",n.test,n.testNombre)).join("")}</div>
    <b style="font-size:13px">Por entorno</b><div class="asis">${envs.map(x=>cb("entornos",x,x)).join("")}</div>
    <b style="font-size:13px">Por criticidad de los requisitos verificados</b><div class="asis">${P.criticidades.map(c=>cb("crit",c,c)).join("")}</div>
    <label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="pol-cal" ${P.reabrirRequiereCalidad?"checked":""} data-cambio="proyPon(['params','reabrirRequiereCalidad'],this.checked)"> Reabrir una ejecución cerrada requiere también la firma de Calidad</label>
    <p class="muted" style="margin:0;font-size:12px">Reabrir está reservado al rol Chief Engineer, que se gestiona en Roles y responsables.</p></div>`;}
export function setPol(k,v,on){const pol=S.params.cualificada; pol[k]=(pol[k]||[]).filter(x=>x!==v); if(on) pol[k].push(v); persist(); renderAll();}

