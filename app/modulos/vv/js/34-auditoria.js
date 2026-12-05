import { exponer } from './global.js';
import * as __este from './34-auditoria.js';
import {
  UI, // 02-estado.js
  chip, esc, fdt, // 03-utilidades.js
  renderAll, // 10-render.js
  sha256, signStr, verifyStr, // 30-cripto.js
  sessionBox, signerById, // 31-firmantes.js
  SYNC, drain, stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Registro de auditoría encadenado ---------- */
export function allEvents(){return Object.entries(SYNC.events||{}).flatMap(([id,d])=>(d.eventos||[]).map(ev=>Object.assign({bucket:id},ev))).sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:0);}
export function auditFromChanges(P,base,evs){
  if(SYNC.mode!=="db"||!evs.length) return;
  const items=[];
  evs.forEach(c=>{const rel=c.p===base?"proyecto":c.p.slice(base.length+1); const o=c.old?JSON.parse(c.old):null, nn=c.neu?JSON.parse(c.neu):null;
    let campos=[]; if(o&&nn){campos=[...new Set([...Object.keys(o),...Object.keys(nn)])].filter(k=>k!=="orden"&&stable(o[k])!==stable(nn[k])); if(!campos.length) return;}
    items.push({doc:rel,accion:o?(nn?"cambio":"baja"):"alta",campos,antes:c.old?sha256(c.old):null,despues:c.neu?sha256(c.neu):null});});
  if(!items.length) return;
  recordEvents(P,base,items.length>25?[{doc:"(varios)",accion:"carga",campos:[],cantidad:items.length,docs:items.slice(0,12).map(x=>x.doc)}]:items);
}
export async function recordEvents(P,base,items){
  if(P&&P._tut) return;
  for(const it of items){
    if(!SYNC.evBucket||SYNC.evBucket.pid!==P.id||SYNC.evBucket.eventos.length>=150){SYNC.evN=(SYNC.evN||0)+1; SYNC.evBucket={pid:P.id,id:new Date().toISOString().slice(0,10)+"-"+SYNC.sess+"-"+SYNC.evN,eventos:[]};}
    const bk=SYNC.evBucket, prev=bk.eventos.length?bk.eventos[bk.eventos.length-1].h:(SYNC.lastEvH||"genesis");
    const ev=Object.assign({n:bk.eventos.length+1,t:new Date().toISOString()},it,{autor:SYNC.sessKey?{firmanteId:SYNC.sessKey.firmanteId,nombre:SYNC.sessKey.nombre}:null,prev});
    ev.h=sha256(stable(ev)); if(SYNC.sessKey){try{ev.sig=await signStr(SYNC.sessKey.key,ev.h);}catch(e){}}
    bk.eventos.push(ev); SYNC.lastEvH=ev.h;
  }
  const bk=SYNC.evBucket, path=base+"/eventos/"+bk.id, body={id:bk.id,sesion:SYNC.sess,eventos:bk.eventos};
  if(SYNC.cola){SYNC.cola.poner(path,body,stable(body)); drain();}
}
export async function verifyAudit(){
  UI.audBusy=true; renderAll();
  const res={total:0,firmados:0,validos:0,sinFirma:0,problemas:[],estado:{}}; const allH=new Set(allEvents().map(x=>x.h)); allH.add("genesis");
  for(const [id,d] of Object.entries(SYNC.events||{})){const evs=d.eventos||[];
    for(let i=0;i<evs.length;i++){const ev=evs[i], key=id+"#"+ev.n, why=[]; res.total++; const rest=Object.assign({},ev); delete rest.h; delete rest.sig; let ok=true;
      if(sha256(stable(rest))!==ev.h){ok=false; why.push("contenido alterado");}
      if(ev.n!==i+1){ok=false; why.push("numeración alterada");}
      if(i>0&&ev.prev!==evs[i-1].h){ok=false; why.push("cadena rota");}
      if(i===0&&!allH.has(ev.prev)) why.push("enlace con un evento que ya no existe");
      if(ev.sig){res.firmados++; const sg=signerById(ev.autor&&ev.autor.firmanteId); const v=sg?await verifyStr(sg.spki,ev.sig,ev.h):false; if(v) res.validos++; else {ok=false; why.push("firma no válida");}} else res.sinFirma++;
      res.estado[key]=!ok?"mal":ev.sig?"ok":"sinfirma"; if(why.length) res.problemas.push({key,t:ev.t,doc:ev.doc,why});}}
  res.fecha=new Date().toISOString(); SYNC.auditRes=res; UI.audBusy=false; renderAll();
}
export function viewAuditoria(){
  if(SYNC.mode!=="db") return `<div class="note h-gris">El registro de auditoría necesita la carpeta del proyecto. Sin proyecto activo, los datos solo se guardan en este navegador.</div>`;
  const all=allEvents().slice().reverse(), f=UI.audF.trim().toLowerCase(), res=SYNC.auditRes;
  const list=all.filter(ev=>!f||[ev.doc,ev.accion,(ev.campos||[]).join(" "),ev.autor&&ev.autor.nombre].join(" ").toLowerCase().includes(f)).slice(0,300);
  const stc=ev=>{const st=res&&res.estado[ev.bucket+"#"+ev.n]; if(st==="mal") return chip("rojo","Alterado"); if(st==="ok") return chip("verde","Firma verificada"); if(st==="sinfirma") return chip("gris","Sin firmar"); return ev.sig?chip("azul","Firmado"):chip("gris","Sin firmar");};
  const acc={alta:"Alta",cambio:"Cambio",baja:"Baja",carga:"Carga"};
  return `<div class="stack">${sessionBox()}
    <div class="panel p stack"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="font-size:17px">Registro de auditoría</h2><button class="btn primary" ${UI.audBusy?"disabled":""} data-accion="verifyAudit()">${UI.audBusy?"Verificando…":"Verificar integridad"}</button></div>
      <p class="muted" style="margin:0;font-size:13px">Cada cambio queda como un evento encadenado con la huella del anterior y, si su autor tenía la clave desbloqueada, firmado por él. Editar o borrar un evento rompe la cadena.</p>
      ${res?`<div class="note h-${res.problemas.some(p=>p.why.some(w=>w!=="enlace con un evento que ya no existe"))?"rojo":"verde"}">Verificado ${fdt(res.fecha)}: ${res.total} eventos, ${res.validos} con firma válida, ${res.sinFirma} sin firmar${res.problemas.length?`, ${res.problemas.length} con incidencias: ${esc(res.problemas.slice(0,5).map(p=>`${p.doc} (${p.why.join(", ")})`).join("; "))}`:", sin alteraciones"}.</div>`:""}
      <label class="f" for="au-f">Filtrar<input class="inp" id="au-f" value="${esc(UI.audF)}" placeholder="Documento, campo o autor" data-cambio="uiPon('audF',this.value)"></label></div>
    <div class="panel list">${list.map(ev=>`<div class="row" style="cursor:default"><span class="rowname"><span class="mono muted" style="font-size:11.5px;white-space:nowrap">${fdt(ev.t)}</span><span><b>${acc[ev.accion]||esc(ev.accion)}</b> <span class="mono">${esc(ev.doc)}</span>${ev.accion==="carga"?` · ${ev.cantidad||0} documentos`:""}${(ev.campos||[]).length?` · ${esc(ev.campos.join(", "))}`:""}<br><span class="muted" style="font-size:12px">${esc(ev.autor?ev.autor.nombre:"Sin identificar")}</span></span></span>${stc(ev)}</div>`).join("")||'<div class="p muted">Todavía no hay eventos registrados en este proyecto.</div>'}</div></div>`;
}

