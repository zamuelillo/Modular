import { exponer } from './global.js';
import * as __este from './35-exportacion.js';
import {
  S, UI, // 02-estado.js
  chip, esc, fdt, // 03-utilidades.js
  exById, // 17-detalle.js
  buildFinal, // 21-documentos.js
  fpGroups, fpShort, sha256, sha256Bytes, toast, unb64, verifyStr, // 30-cripto.js
  signerById, // 31-firmantes.js
  execContent, execHash, // 32-firmas.js
  docToPdf, // 36-informes.js
  DESK, deskSave, // 41-escritorio.js
  SYNC, stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- PDF, paquete de verificación y descargas ---------- */
export const CDN_JSPDF="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", CDN_AT="https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.28/jspdf.plugin.autotable.min.js";
export function loadScript1(src){return new Promise((res,rej)=>{const s=document.createElement("script"); s.src=src; s.onload=()=>res(); s.onerror=()=>{s.remove(); rej(new Error("No se pudo cargar una librería de exportación ("+src.split("/").pop()+")."));}; document.head.appendChild(s);});}
/* Copia local: si index.html define window.VERTICE_VENDOR (carpeta vendor/ del paquete), se intenta primero allí y, si falla, desde cdnjs. */
export async function loadScript(src){const v=window.VERTICE_VENDOR; if(v){try{return await loadScript1(v+src.split("/").pop());}catch(e){}} return loadScript1(src);}
export async function ensurePdf(){if(!(window.jspdf&&window.jspdf.jsPDF)) await loadScript(CDN_JSPDF); if(typeof window.jspdf.jsPDF.API.autoTable!=="function") await loadScript(CDN_AT); return window.jspdf.jsPDF;}
export function latin(x){return String(x??"").replace(/≤/g,"<=").replace(/≥/g,">=").replace(/→/g,"->").replace(/Ω/g,"Ohm").replace(/√/g,"raiz ").replace(/☐/g,"[ ]").replace(/[“”«»]/g,'"').replace(/[‘’]/g,"'").replace(/[–—]/g,"-").replace(/…/g,"...").replace(/[^\x00-\xFF]/g,"?");}
/* docToPdf está en 36-informes.js */
/* Descarga con el navegador cuando la plataforma no ofrece descargas (copia local abierta desde disco). */
export function browserDownload(name,data){
  try{const blob=data instanceof Blob?data:new Blob([data instanceof Uint8Array||data instanceof ArrayBuffer?data:String(data)],{type:/\.json$/i.test(name)?"application/json":/\.csv$/i.test(name)?"text/csv;charset=utf-8":"application/octet-stream"});
    const url=URL.createObjectURL(blob), a=document.createElement("a"); a.href=url; a.download=name; a.style.display="none"; document.body.appendChild(a); a.click();
    setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},4000); return true;}
  catch(err){toast("No se pudo descargar: "+(err.message||err)); return false;}}
export async function saveFile(name,data){
  if(typeof DESK!=="undefined"&&DESK.on){try{if(await deskSave(name,data)) return true;}catch(e){toast("No se pudo guardar: "+(e&&e.message||e)); return false;}}
  if(!SYNC.downloads) return browserDownload(name,data);
  try{await SYNC.downloads.save({filename:name,data}); return true;}catch(err){if(err&&err.code!=="declined") toast("No se pudo descargar: "+(err.code||err.message)); return false;}
}
export async function exportPDF(eid){
  const e=exById(eid), t=S.ensayos.find(x=>x.id===e.ensayo);
  try{const J=await ensurePdf(); const d=buildFinal(t,e); const v=(e.informe&&e.informe.v)||1; d.codigo=`INF-${t.id}-${e.id}-v${v}`; d.v=v; d.en=new Date().toISOString(); d.huella=execHash(t,e); await saveFile(d.codigo+".pdf",docToPdf(J,d));}
  catch(err){toast(err.message||"No se pudo generar el PDF.");}
}
export async function exportDocPdf(){const d=UI.doc&&UI.doc.d; if(!d) return; try{const J=await ensurePdf(); await saveFile((d.codigo||"documento")+".pdf",docToPdf(J,d));}catch(err){toast(err.message);}}
export async function downloadDeclaration(fid){
  const sg=signerById(fid);
  try{const J=await ensurePdf(); const d={codigo:`DECL-${sg.id}`,titulo:"Declaración de clave de firmante",v:1,en:new Date().toISOString(),huella:sg.fp,secciones:[
    {kv:[["Proyecto",`${S.proyecto.nombre} (${S.id})`],["Firmante",sg.nombre],["Identificador de la clave",sg.id],["Fecha de alta",fdt(sg.creado)],["Algoritmo","ECDSA P-256 con SHA-256"]]},
    {h:"Huella de la clave pública (SHA-256)",p:fpGroups(sg.fp)},{h:"Clave pública (SPKI, base64)",p:sg.spki},
    {h:"Declaración",p:`Yo, ${sg.nombre}, declaro que la clave pública identificada por la huella anterior es la que utilizo para firmar electrónicamente ejecuciones de ensayo en el proyecto ${S.proyecto.nombre}, y que su clave privada está bajo mi control exclusivo, protegida por una frase de paso que solo yo conozco. Firmo esta declaración con mi certificado reconocido.`}]};
    await saveFile(`Declaracion-clave-${sg.nombre.replace(/[^A-Za-z0-9]+/g,"_")}.pdf`,docToPdf(J,d));}catch(err){toast(err.message);}
}
export function exportPackage(eid){const e=exById(eid), t=S.ensayos.find(x=>x.id===e.ensayo); saveFile(`Paquete-${t.id}-${e.id}.json`,JSON.stringify(packageOf(t,e),null,1));}
export function packageOf(t,e){
  const ids=new Set([...(e.firmas||[]),...(e.reaperturas||[]).flatMap(r=>r.firmas)].map(f=>f.firmanteId));
  const pkg={formato:"vv-paquete-1",generado:new Date().toISOString(),proyecto:{id:S.id,nombre:S.proyecto.nombre},contenido:execContent(t,e),hash:execHash(t,e),firmas:e.firmas||[],reaperturas:e.reaperturas||[],cualificada:e.cualificada||null,
    firmantes:(S.firmantes||[]).filter(x=>ids.has(x.id)).map(x=>({id:x.id,nombre:x.nombre,fp:x.fp,spki:x.spki,acreditacion:x.acreditacion?{sha256:x.acreditacion.sha256,fecha:x.acreditacion.fecha,nombre:x.acreditacion.nombre}:null,revocada:x.revocada?{fecha:x.revocada.fecha,motivo:x.revocada.motivo}:null}))};
  return pkg;
}
export async function verifyPackage(inp){
  const out=document.getElementById("vp-msg"), f=inp.files&&inp.files[0]; if(!f) return;
  try{const pkg=JSON.parse(await f.text()); if(pkg.formato!=="vv-paquete-1") throw new Error("No es un paquete de verificación de esta herramienta.");
    const h=sha256(stable(pkg.contenido)), hashOk=h===pkg.hash, rows=[];
    for(const fr of pkg.firmas||[]){const sg=(pkg.firmantes||[]).find(x=>x.id===fr.firmanteId); const fpOk=!!sg&&sha256Bytes(unb64(sg.spki))===sg.fp&&sg.fp===fr.fp;
      const pay=stable({tipo:"firma-ejecucion",proyecto:pkg.proyecto.id,ejecucion:pkg.contenido.ejecucion.id,rol:fr.rol,hash:fr.hash,fecha:fr.fecha,firmante:fr.firmanteId});
      const sigOk=sg?await verifyStr(sg.spki,fr.sig,pay):false, asign=sg&&(pkg.contenido.ejecucion.firmantes||{})[fr.rol]===sg.nombre;
      const ok=sigOk&&fpOk&&fr.hash===h&&asign; rows.push(`<div class="row" style="cursor:default"><span class="rowname"><b>${esc(fr.rol)}</b><span>${esc(fr.nombre)} · ${fdt(fr.fecha)}<br><span class="fpc">${fpShort(fr.fp)} · ${sg&&sg.acreditacion?"acreditado":"no acreditado"}</span></span></span>${ok?chip("verde","Firma válida"):chip("rojo",!sigOk?"Firma no válida":!fpOk?"Clave no coincide":fr.hash!==h?"Contenido distinto":"No asignado al rol")}</div>`);}
    out.innerHTML=`<div class="note h-${hashOk?"verde":"rojo"}">${hashOk?"El contenido no ha sido alterado":"El contenido no coincide con su huella: ha sido alterado"}. Proyecto ${esc(pkg.proyecto.nombre)}, ensayo ${esc(pkg.contenido.ensayo.id)}, ejecución ${esc(pkg.contenido.ejecucion.id)}.${pkg.cualificada?` PDF con firma cualificada: SHA-256 ${fpShort(pkg.cualificada.sha256)}… (valídalo con VALIDe).`:""}</div><div class="panel list" style="margin-top:6px">${rows.join("")||'<div class="p muted">El paquete no tiene firmas.</div>'}</div>`;
  }catch(err){out.innerHTML=`<div class="werr">${esc(err.message||"No se pudo leer el paquete.")}</div>`;}
}


/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_saveFile(v) { saveFile = v; return v; }
