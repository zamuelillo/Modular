import { exponer } from './global.js';
import * as __este from './43-tierra.js';
import {
  S, UI, persist, // 02-estado.js
  esc, pl, // 03-utilidades.js
  preClosed, set_syncPre, syncPre, // 04-motor.js
  askConfirm, // 09-gestion.js
  renderAll, // 10-render.js
  exById, // 17-detalle.js
  aircraftBlock, set_aircraftBlock, // 18-roles-aeronaves.js
  fileStamp, toCSV, // 24-matriz.js
  parseCsvText, // 26-importacion.js
  gv, toast, // 30-cripto.js
  lockGuard, // 32-firmas.js
  saveFile, // 35-exportacion.js
  projSlug, // 36-informes.js
  stable, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Segmento tierra ----------
   Catálogo configurable, como los sistemas de la aeronave:
   - Tipos de equipo con campos definidos por el usuario (texto, número con unidad, lista, ángulo). El rol
     «catapulta» o «booster» decide dónde se usa el tipo en las configuraciones de lanzamiento.
   - Equipos concretos (S/N) con sus valores.
   - Configuraciones de lanzamiento: catapulta + boosters con orden y retardo de encendido.
   Cada ejecución elige una configuración de lanzamiento; se copia en la ejecución (y en el informe) y se avisa si cambia. */
export const T_CAMPOS={texto:"Texto",numero:"Número",lista:"Lista",angulo:"Ángulo (°)"};
export const T_ROL={"":"Otro equipo",catapulta:"Catapulta",booster:"Booster"};
export const tc=(id,nombre,tipo,unidad,opciones)=>({id,nombre,tipo,unidad:unidad||"",opciones:opciones||[]});
export function tierraDefecto(){return {tipos:[
  {id:"CAT",nombre:"Catapulta",rol:"catapulta",sistema:"",campos:[tc("fab","Fabricante","texto"),tc("mod","Modelo","texto"),tc("acc","Accionamiento","lista","",["Neumática","Hidráulica","Elástica","Eléctrica"]),tc("pres","Presión de trabajo","numero","bar"),tc("car","Carrera","numero","m"),tc("vel","Velocidad de salida","numero","m/s"),tc("ang","Ángulo de rampa","angulo","°"),tc("mmax","Masa máxima","numero","kg")]},
  {id:"BST",nombre:"Booster",rol:"booster",sistema:"",campos:[tc("fab","Fabricante","texto"),tc("mod","Modelo","texto"),tc("tip","Tipología","lista","",["Axial","Lateral","Inferior"]),tc("ang","Ángulo de inclinación","angulo","°"),tc("imp","Impulso total","numero","N·s"),tc("tb","Tiempo de combustión","numero","s"),tc("emp","Empuje medio","numero","N")]},
  {id:"GCS",nombre:"Estación de control (GCS)",rol:"",sistema:"",campos:[tc("fab","Fabricante","texto"),tc("mod","Modelo","texto"),tc("sw","Versión de SW","texto")]},
  {id:"ANT",nombre:"Antena",rol:"",sistema:"",campos:[tc("fab","Fabricante","texto"),tc("mod","Modelo","texto"),tc("ban","Banda","lista","",["UHF","L","S","C"]),tc("gan","Ganancia","numero","dBi")]}],
  equipos:[],lanzamientos:[]};}
export function tierraEjemplo(){const T=tierraDefecto();
  T.equipos=[{sn:"CAT-01",tipo:"CAT",nombre:"Catapulta principal",estado:"Operativa",valores:{fab:"Robonic",mod:"MC2555LLR",acc:"Neumática",pres:22,car:6.5,vel:28,ang:12,mmax:75}},
    {sn:"BST-11",tipo:"BST",nombre:"Booster izquierdo",estado:"Operativo",valores:{fab:"Nammo",mod:"RATO-S",tip:"Lateral",ang:15,imp:2400,tb:1.2,emp:2000}},
    {sn:"BST-12",tipo:"BST",nombre:"Booster derecho",estado:"Operativo",valores:{fab:"Nammo",mod:"RATO-S",tip:"Lateral",ang:15,imp:2400,tb:1.2,emp:2000}},
    {sn:"BST-21",tipo:"BST",nombre:"Booster ventral",estado:"Operativo",valores:{fab:"Nammo",mod:"RATO-A",tip:"Inferior",ang:8,imp:3100,tb:1.5,emp:2070}},
    {sn:"GCS-01",tipo:"GCS",nombre:"GCS móvil",estado:"Operativa",valores:{fab:"Propia",mod:"GCS-M2",sw:"4.1.0"}}];
  T.lanzamientos=[{id:"LCH-A",nombre:"Catapulta sin boosters",catapulta:"CAT-01",boosters:[],notas:""},
    {id:"LCH-B",nombre:"Catapulta + 2 boosters laterales",catapulta:"CAT-01",boosters:[{sn:"BST-11",orden:1,retardo:0},{sn:"BST-12",orden:1,retardo:0}],notas:"Encendido simultáneo al salir de la rampa"},
    {id:"LCH-C",nombre:"Boosters escalonados (lateral + ventral)",catapulta:"CAT-01",boosters:[{sn:"BST-11",orden:1,retardo:0},{sn:"BST-21",orden:2,retardo:400}],notas:""}];
  return T;}
export const TT_=()=>{if(!S.tierra) S.tierra=tierraDefecto(); return S.tierra;};
export const tTipo=id=>TT_().tipos.find(x=>x.id===id), tEquipo=sn=>TT_().equipos.find(x=>x.sn===sn), tLanz=id=>TT_().lanzamientos.find(x=>x.id===id);
export const tPorRol=rol=>TT_().equipos.filter(q=>(tTipo(q.tipo)||{}).rol===rol);
export function tValor(q,c){const v=(q.valores||{})[c.id]; if(v===undefined||v==="") return "—"; return c.tipo==="numero"||c.tipo==="angulo"?`${v}${c.unidad?" "+c.unidad:c.tipo==="angulo"?" °":""}`:String(v);}
export function tResumen(q){const t=tTipo(q.tipo); if(!t) return q.sn; return t.campos.filter(c=>(q.valores||{})[c.id]!==undefined&&(q.valores||{})[c.id]!=="").slice(0,5).map(c=>`${c.nombre}: ${tValor(q,c)}`).join(" · ");}
/* Foto de una configuración de lanzamiento con los datos de sus equipos (lo que se guarda en la ejecución). */
export function tFoto(id){const L=tLanz(id); if(!L) return null; const eq=sn=>{const q=tEquipo(sn); const t=q&&tTipo(q.tipo); return q?{sn:q.sn,tipo:t?t.nombre:q.tipo,nombre:q.nombre||"",valores:t?t.campos.map(c=>[c.nombre,tValor(q,c)]):[]}:{sn,tipo:"",nombre:"(no existe)",valores:[]};};
  return {id:L.id,nombre:L.nombre,notas:L.notas||"",catapulta:L.catapulta?eq(L.catapulta):null,boosters:(L.boosters||[]).slice().sort((a,b)=>a.orden-b.orden||a.retardo-b.retardo).map(b=>Object.assign(eq(b.sn),{orden:b.orden,retardo:b.retardo}))};}
export function tCambio(e){if(!e.lanzamiento||!e.lanzSnap) return false; const f=tFoto(e.lanzamiento); return !f||stable(f)!==stable(e.lanzSnap);}

/* ---- Edición ---- */
export const tSet=fn=>{fn(TT_()); persist(); renderAll();};
export function tAddTipo(){const id=gv("tt-id").trim().toUpperCase(), nombre=gv("tt-n").trim(); if(!id||!nombre) return toast("Indica código y nombre del tipo."); if(tTipo(id)) return toast("Ese código ya existe.");
  tSet(T=>T.tipos.push({id,nombre,rol:gv("tt-r"),sistema:"",campos:[tc("fab","Fabricante","texto"),tc("mod","Modelo","texto")]}));}
export function tSetTipo(id,k,v){tSet(T=>{const t=T.tipos.find(x=>x.id===id); if(t) t[k]=v;});}
export async function tDelTipo(id){if(TT_().equipos.some(q=>q.tipo===id)) return toast("Hay equipos de ese tipo: quítalos antes.");
  if(!await askConfirm({titulo:"Quitar el tipo "+id,texto:"No tiene equipos."})) return; tSet(T=>{T.tipos=T.tipos.filter(x=>x.id!==id);});}
export function tAddCampo(id){const n=gv("tc-n-"+id).trim(); if(!n) return toast("Indica el nombre del campo."); const tipo=gv("tc-t-"+id);
  tSet(T=>{const t=T.tipos.find(x=>x.id===id); let cid=n.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"").slice(0,10)||"c"; while(t.campos.some(c=>c.id===cid)) cid+="x";
    t.campos.push(tc(cid,n,tipo,gv("tc-u-"+id).trim(),tipo==="lista"?gv("tc-o-"+id).split(",").map(x=>x.trim()).filter(Boolean):[]));});}
export function tSetCampo(id,cid,k,v){tSet(T=>{const c=T.tipos.find(x=>x.id===id).campos.find(x=>x.id===cid); if(k==="opciones") v=String(v).split(",").map(x=>x.trim()).filter(Boolean); c[k]=v;});}
export function tDelCampo(id,cid){tSet(T=>{const t=T.tipos.find(x=>x.id===id); t.campos=t.campos.filter(c=>c.id!==cid);});}
export function tAddEquipo(){const sn=gv("te-sn").trim(), tipo=gv("te-t"); if(!sn||!tipo) return toast("Indica tipo y número de serie."); if(tEquipo(sn)) return toast("Ese número de serie ya existe.");
  tSet(T=>T.equipos.push({sn,tipo,nombre:gv("te-n").trim(),estado:"Operativo",valores:{}}));}
export function tSetEquipo(sn,k,v){tSet(T=>{const q=T.equipos.find(x=>x.sn===sn); if(q) q[k]=v;});}
export function tSetValor(sn,cid,v,num){tSet(T=>{const q=T.equipos.find(x=>x.sn===sn); q.valores=q.valores||{}; q.valores[cid]=num&&v!==""&&isFinite(+String(v).replace(",","."))?+String(v).replace(",","."):v;});}
export async function tDelEquipo(sn){if(TT_().lanzamientos.some(L=>L.catapulta===sn||(L.boosters||[]).some(b=>b.sn===sn))) return toast("Está en una configuración de lanzamiento: quítalo de ella antes.");
  if(!await askConfirm({titulo:"Quitar "+sn,texto:"Las ejecuciones que lo usaron conservan su copia."})) return; tSet(T=>{T.equipos=T.equipos.filter(x=>x.sn!==sn);});}
export function tAddLanz(){const id=gv("tl-id").trim().toUpperCase(), nombre=gv("tl-n").trim(); if(!id||!nombre) return toast("Indica código y nombre."); if(tLanz(id)) return toast("Ese código ya existe.");
  tSet(T=>T.lanzamientos.push({id,nombre,catapulta:(tPorRol("catapulta")[0]||{}).sn||"",boosters:[],notas:""}));}
export function tSetLanz(id,k,v){tSet(T=>{const L=T.lanzamientos.find(x=>x.id===id); if(L) L[k]=v;});}
export function tAddBooster(id){const sn=gv("tb-"+id); if(!sn) return toast("Elige un booster."); tSet(T=>{const L=T.lanzamientos.find(x=>x.id===id); const n=(L.boosters||[]).length; L.boosters=(L.boosters||[]).concat([{sn,orden:n?Math.max(...L.boosters.map(b=>b.orden))+1:1,retardo:0}]);});}
export function tSetBooster(id,i,k,v){tSet(T=>{const b=T.lanzamientos.find(x=>x.id===id).boosters[i]; b[k]=k==="sn"?v:(+v||0);});}
export function tDelBooster(id,i){tSet(T=>{T.lanzamientos.find(x=>x.id===id).boosters.splice(i,1);});}
export async function tDelLanz(id){if(S.ejecuciones.some(e=>e.lanzamiento===id)&&!await askConfirm({titulo:"Quitar "+id,texto:"Hay ejecuciones que la usaron: conservan su copia."})) return; tSet(T=>{T.lanzamientos=T.lanzamientos.filter(x=>x.id!==id);});}
export async function tEjemplo(){if((TT_().equipos.length||TT_().lanzamientos.length)&&!await askConfirm({titulo:"Cargar el ejemplo",texto:"Sustituye los tipos, equipos y configuraciones de lanzamiento actuales."})) return; S.tierra=tierraEjemplo(); persist(); renderAll();}

/* ---- CSV de equipos: tipo; sn; nombre; estado; y una columna por campo (código del tipo.campo) ---- */
export function tExportCSV(){const T=TT_(), cols=T.tipos.flatMap(t=>t.campos.map(c=>t.id+"."+c.id));
  saveFile(`Segmento-tierra-${projSlug()}-${fileStamp()}.csv`,toCSV(["tipo","sn","nombre","estado",...cols],T.equipos.map(q=>[q.tipo,q.sn,q.nombre||"",q.estado||"",...cols.map(k=>{const [ti,ci]=k.split("."); return ti===q.tipo?((q.valores||{})[ci]??""):"";})])));}
export async function tImportCSV(inp){const f=inp.files&&inp.files[0]; inp.value=""; if(!f) return; const rows=parseCsvText(await f.text()); if(rows.length<2) return toast("El fichero está vacío.");
  const h=rows[0].map(x=>String(x).trim()), T=TT_(), err=[], out=[];
  rows.slice(1).forEach((r,n)=>{const g=k=>(r[h.indexOf(k)]||"").trim(), tipo=g("tipo"), sn=g("sn"); if(!sn) return; const t=T.tipos.find(x=>x.id===tipo); if(!t){err.push(`Línea ${n+2}: el tipo «${tipo}» no existe.`); return;}
    const valores={}; t.campos.forEach(c=>{const v=g(t.id+"."+c.id); if(v!=="") valores[c.id]=(c.tipo==="numero"||c.tipo==="angulo")&&isFinite(+v.replace(",","."))?+v.replace(",","."):v;}); out.push({sn,tipo,nombre:g("nombre"),estado:g("estado"),valores});});
  if(err.length){await askConfirm({titulo:"No se puede importar",html:`<ul style="margin:0;padding-left:18px">${err.slice(0,10).map(e=>`<li>${esc(e)}</li>`).join("")}</ul>`,accion:"Entendido",peligro:false}); return;}
  if(!await askConfirm({titulo:"Importar equipos del segmento tierra",texto:`${out.length} equipos: los que ya existen (mismo S/N) se actualizan y los demás se añaden.`,accion:"Importar",peligro:false})) return;
  out.forEach(q=>{const i=T.equipos.findIndex(x=>x.sn===q.sn); if(i>=0) T.equipos[i]=q; else T.equipos.push(q);}); persist(); renderAll(); toast(`${out.length} equipos importados.`);}

/* ---- Vista: Configuración › Segmento tierra ---- */
export function viewTierra(){
  const T=TT_(), ss=S.subsistemas||[];
  const tipos=T.tipos.map(t=>`<details class="panel tplcard" ${UI.tTipo===t.id?"open":""} data-plegar="tTipoAbierto('${esc(t.id)}',this.open)"><summary class="p" style="display:flex;gap:10px;align-items:baseline;cursor:pointer;list-style:none"><h3 style="font-size:16px">${esc(t.nombre)}</h3><span class="mono muted">${esc(t.id)}</span><span class="sub">${esc(T_ROL[t.rol||""])} · ${pl(t.campos.length,"campo")} · ${pl(T.equipos.filter(q=>q.tipo===t.id).length,"equipo")}</span></summary>
    <div class="p stack" style="padding-top:0"><div class="formgrid"><label class="f">Nombre<input class="inp" value="${esc(t.nombre)}" data-cambio="tSetTipo('${esc(t.id)}','nombre',this.value)"></label>
      <label class="f">Uso<select class="inp" data-cambio="tSetTipo('${esc(t.id)}','rol',this.value)">${Object.entries(T_ROL).map(([k,v])=>`<option value="${k}" ${k===(t.rol||"")?"selected":""}>${v}</option>`).join("")}</select></label>
      <label class="f">Sistema en Requisitos (opcional)<select class="inp" data-cambio="tSetTipo('${esc(t.id)}','sistema',this.value)"><option value="">—</option>${ss.map(s=>`<option value="${esc(s.id)}" ${s.id===t.sistema?"selected":""}>${esc(s.id)} · ${esc(s.nombre)}</option>`).join("")}</select></label>
      <div style="display:flex;align-items:end"><button class="btn sm" data-accion="tDelTipo('${esc(t.id)}')">Quitar tipo</button></div></div>
    <div class="tblwrap"><table class="ttab cfgt"><thead><tr><th>Campo</th><th>Tipo</th><th>Unidad</th><th>Opciones (lista)</th><th></th></tr></thead><tbody>
      ${t.campos.map(c=>`<tr><td><input class="inp" value="${esc(c.nombre)}" data-cambio="tSetCampo('${esc(t.id)}','${esc(c.id)}','nombre',this.value)"></td><td><select class="inp" data-cambio="tSetCampo('${esc(t.id)}','${esc(c.id)}','tipo',this.value)">${Object.entries(T_CAMPOS).map(([k,v])=>`<option value="${k}" ${k===c.tipo?"selected":""}>${v}</option>`).join("")}</select></td>
        <td><input class="inp" style="width:80px" value="${esc(c.unidad)}" data-cambio="tSetCampo('${esc(t.id)}','${esc(c.id)}','unidad',this.value)"></td><td>${c.tipo==="lista"?`<input class="inp" value="${esc(c.opciones.join(", "))}" data-cambio="tSetCampo('${esc(t.id)}','${esc(c.id)}','opciones',this.value)">`:'<span class="muted">—</span>'}</td><td><button class="btn sm" data-accion="tDelCampo('${esc(t.id)}','${esc(c.id)}')">Quitar</button></td></tr>`).join("")}
      <tr><td><input class="inp" id="tc-n-${esc(t.id)}" placeholder="Nuevo campo"></td><td><select class="inp" id="tc-t-${esc(t.id)}">${Object.entries(T_CAMPOS).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></td><td><input class="inp" style="width:80px" id="tc-u-${esc(t.id)}" placeholder="kg"></td><td><input class="inp" id="tc-o-${esc(t.id)}" placeholder="Si es lista: A, B, C"></td><td><button class="btn sm primary" data-accion="tAddCampo('${esc(t.id)}')">Añadir</button></td></tr></tbody></table></div></div></details>`).join("");
  const campoIn=(q,c)=>{const v=(q.valores||{})[c.id]??"", on=`tSetValor('${esc(q.sn)}','${esc(c.id)}',this.value,${c.tipo==="numero"||c.tipo==="angulo"})`;
    return c.tipo==="lista"?`<select class="inp" data-cambio="${on}"><option value="">—</option>${c.opciones.map(o=>`<option ${o===v?"selected":""}>${esc(o)}</option>`).join("")}</select>`:`<input class="inp" ${c.tipo==="texto"?"":'inputmode="decimal"'} value="${esc(v)}" data-cambio="${on}" placeholder="${esc(c.unidad||(c.tipo==="angulo"?"°":""))}">`;};
  const equipos=T.tipos.filter(t=>T.equipos.some(q=>q.tipo===t.id)).map(t=>`<div class="grouphd">${esc(t.nombre)}</div><div class="tblwrap"><table class="ttab cfgt"><thead><tr><th>S/N</th><th>Nombre</th><th>Estado</th>${t.campos.map(c=>`<th>${esc(c.nombre)}${c.unidad?` (${esc(c.unidad)})`:c.tipo==="angulo"?" (°)":""}</th>`).join("")}<th></th></tr></thead><tbody>
    ${T.equipos.filter(q=>q.tipo===t.id).map(q=>`<tr><td class="mono">${esc(q.sn)}</td><td><input class="inp" value="${esc(q.nombre||"")}" data-cambio="tSetEquipo('${esc(q.sn)}','nombre',this.value)"></td><td><input class="inp" style="width:110px" value="${esc(q.estado||"")}" data-cambio="tSetEquipo('${esc(q.sn)}','estado',this.value)"></td>${t.campos.map(c=>`<td>${campoIn(q,c)}</td>`).join("")}<td><button class="btn sm" data-accion="tDelEquipo('${esc(q.sn)}')">Quitar</button></td></tr>`).join("")}</tbody></table></div>`).join("");
  const cats=tPorRol("catapulta"), bsts=tPorRol("booster");
  const lanz=T.lanzamientos.map(L=>{const bs=L.boosters||[];
    return `<div class="panel p stack"><div class="formgrid"><label class="f">Código<input class="inp mono" value="${esc(L.id)}" disabled></label><label class="f" style="grid-column:span 2">Nombre<input class="inp" value="${esc(L.nombre)}" data-cambio="tSetLanz('${esc(L.id)}','nombre',this.value)"></label>
      <label class="f">Catapulta<select class="inp" data-cambio="tSetLanz('${esc(L.id)}','catapulta',this.value)"><option value="">Ninguna</option>${cats.map(q=>`<option value="${esc(q.sn)}" ${q.sn===L.catapulta?"selected":""}>${esc(q.sn)} · ${esc(q.nombre||"")}</option>`).join("")}</select></label></div>
      ${L.catapulta&&tEquipo(L.catapulta)?`<p class="sub" style="margin:0">${esc(tResumen(tEquipo(L.catapulta)))}</p>`:""}
      <div class="tblwrap"><table class="ttab cfgt"><thead><tr><th>Booster</th><th>Datos</th><th>Orden de encendido</th><th>Retardo (ms)</th><th></th></tr></thead><tbody>
        ${bs.map((b,i)=>`<tr><td><select class="inp" data-cambio="tSetBooster('${esc(L.id)}',${i},'sn',this.value)">${bsts.map(q=>`<option value="${esc(q.sn)}" ${q.sn===b.sn?"selected":""}>${esc(q.sn)}</option>`).join("")}</select></td><td class="sub">${tEquipo(b.sn)?esc(tResumen(tEquipo(b.sn))):"no existe"}</td><td><input class="inp" style="width:70px" type="number" min="1" value="${b.orden}" data-cambio="tSetBooster('${esc(L.id)}',${i},'orden',this.value)"></td><td><input class="inp" style="width:90px" type="number" min="0" value="${b.retardo}" data-cambio="tSetBooster('${esc(L.id)}',${i},'retardo',this.value)"></td><td><button class="btn sm" data-accion="tDelBooster('${esc(L.id)}',${i})">Quitar</button></td></tr>`).join("")||'<tr><td colspan="5" class="muted">Sin boosters.</td></tr>'}
        ${bsts.length?`<tr><td colspan="4"><select class="inp" id="tb-${esc(L.id)}"><option value="">Añadir booster…</option>${bsts.map(q=>`<option value="${esc(q.sn)}">${esc(q.sn)} · ${esc(q.nombre||"")}</option>`).join("")}</select></td><td><button class="btn sm primary" data-accion="tAddBooster('${esc(L.id)}')">Añadir</button></td></tr>`:""}</tbody></table></div>
      <label class="f">Notas (secuencia, condiciones…)<input class="inp" value="${esc(L.notas||"")}" data-cambio="tSetLanz('${esc(L.id)}','notas',this.value)"></label>
      <div class="toolbar"><span class="sub">${pl(S.ejecuciones.filter(e=>e.lanzamiento===L.id).length,"ejecución","ejecuciones")} la usan</span><button class="btn sm" data-accion="tDelLanz('${esc(L.id)}')">Quitar configuración</button></div></div>`;}).join("");
  return `<div class="stack">
    <div class="note h-azul">El segmento tierra se configura como los sistemas de la aeronave: defines los <b>tipos de equipo</b> y sus campos, das de alta los <b>equipos</b> con su número de serie, y compones <b>configuraciones de lanzamiento</b> (catapulta y boosters con su secuencia). Cada ejecución elige una configuración de lanzamiento; queda copiada en la ejecución y en el informe, y se avisa si cambia después. En Requisitos, el segmento tierra es un sistema L0 normal; cada tipo puede apuntar a él.</div>
    <div class="toolbar"><button class="btn" data-accion="tExportCSV()">Exportar equipos (CSV)</button><label class="btn" for="t-csv">Importar equipos (CSV)</label><input type="file" id="t-csv" accept=".csv,text/csv" hidden data-cambio="tImportCSV(this)"><button class="btn" data-accion="tEjemplo()">Cargar ejemplo</button></div>
    <div class="panel p stack"><h2 style="font-size:17px">Tipos de equipo</h2>${tipos}
      <div class="formgrid"><label class="f">Código<input class="inp mono" id="tt-id" placeholder="LNZ"></label><label class="f">Nombre<input class="inp" id="tt-n" placeholder="Lanzador neumático"></label><label class="f">Uso<select class="inp" id="tt-r">${Object.entries(T_ROL).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></label><div style="display:flex;align-items:end"><button class="btn primary" data-accion="tAddTipo()">Añadir tipo</button></div></div></div>
    <div class="panel p stack"><h2 style="font-size:17px">Equipos</h2>${equipos||'<p class="muted" style="margin:0">Todavía no hay equipos.</p>'}
      <div class="formgrid"><label class="f">Tipo<select class="inp" id="te-t">${T.tipos.map(t=>`<option value="${esc(t.id)}">${esc(t.nombre)}</option>`).join("")}</select></label><label class="f">Número de serie<input class="inp mono" id="te-sn"></label><label class="f">Nombre<input class="inp" id="te-n"></label><div style="display:flex;align-items:end"><button class="btn primary" data-accion="tAddEquipo()">Añadir equipo</button></div></div></div>
    <div class="panel p stack"><h2 style="font-size:17px">Configuraciones de lanzamiento</h2>${lanz||'<p class="muted" style="margin:0">Todavía no hay configuraciones.</p>'}
      <div class="formgrid"><label class="f">Código<input class="inp mono" id="tl-id" placeholder="LCH-D"></label><label class="f" style="grid-column:span 2">Nombre<input class="inp" id="tl-n" placeholder="Catapulta + booster axial"></label><div style="display:flex;align-items:end"><button class="btn primary" data-accion="tAddLanz()">Añadir configuración</button></div></div></div>
  </div>`;}

/* ---- En la ejecución ---- */
export function setLanzamiento(eid,id){if(lockGuard(eid)) return; const e=exById(eid); if(!e||preClosed(e)) return; e.lanzamiento=id||""; e.lanzSnap=id?tFoto(id):null; persist(); renderAll();}
export function lanzBlock(e){const T=S.tierra; if(!T||!(T.lanzamientos||[]).length&&!e.lanzamiento) return ""; const pc=preClosed(e), f=e.lanzSnap;
  return `<label class="f" style="margin-top:8px">Configuración de lanzamiento (segmento tierra)<select class="inp" ${pc?"disabled":""} data-cambio="setLanzamiento('${e.id}',this.value)"><option value="">Ninguna</option>${T.lanzamientos.map(L=>`<option value="${esc(L.id)}" ${L.id===e.lanzamiento?"selected":""}>${esc(L.id)} · ${esc(L.nombre)}</option>`).join("")}</select></label>
    ${f?`<details style="margin-top:6px"><summary style="cursor:pointer;font-size:13px">Lanzamiento ${esc(f.id)} en esta ejecución: ${f.catapulta?esc(f.catapulta.sn):"sin catapulta"}${f.boosters.length?` + ${pl(f.boosters.length,"booster")}`:""}</summary>${lanzTabla(f)}</details>`:""}
    ${tCambio(e)?`<div class="note h-ambar" style="margin-top:6px">La configuración de lanzamiento ${esc(e.lanzamiento)} ha cambiado desde esta ejecución${pc?"":" (se actualiza al volver a elegirla)"}. El resultado puede necesitar re-verificación.</div>`:""}`;}
export function lanzTabla(f){const fila=q=>`<tr><td class="mono">${esc(q.sn)}</td><td>${esc(q.tipo)}</td><td>${q.orden!=null?esc(q.orden):"—"}</td><td>${q.retardo!=null?esc(q.retardo)+" ms":"—"}</td><td class="sub">${q.valores.filter(v=>v[1]!=="—").map(v=>`${esc(v[0])}: ${esc(v[1])}`).join(" · ")}</td></tr>`;
  return `<div class="tblwrap"><table class="ct"><thead><tr><th>S/N</th><th>Tipo</th><th>Orden</th><th>Retardo</th><th>Datos</th></tr></thead><tbody>${f.catapulta?fila(f.catapulta):""}${f.boosters.map(fila).join("")}</tbody></table></div>${f.notas?`<p class="sub" style="margin:4px 0 0">${esc(f.notas)}</p>`:""}`;}
/* Sección del informe (Registro de configuración). */
export function lanzSeccion(e){const f=e.lanzSnap; if(!f) return []; const filas=[...(f.catapulta?[f.catapulta]:[]),...f.boosters].map(q=>[q.sn,q.tipo,q.orden!=null?String(q.orden):"—",q.retardo!=null?q.retardo+" ms":"—",q.valores.filter(v=>v[1]!=="—").map(v=>`${v[0]}: ${v[1]}`).join("; ")]);
  return [{h:`Configuración de lanzamiento ${f.id} · ${f.nombre}`,table:{cols:["S/N","Tipo","Orden","Retardo","Datos"],rows:filas}},...(f.notas?[{p:f.notas}]:[])];}
(function(){
  const _ab=aircraftBlock; set_aircraftBlock(function(e){return _ab.apply(this,arguments)+lanzBlock(e);});
  const _sp=syncPre; set_syncPre(function(e){const antes=!!e.preCerradaEn; const r=_sp.apply(this,arguments); if(!antes&&e.preCerradaEn&&e.lanzamiento) e.lanzSnap=tFoto(e.lanzamiento); return r;});
})();
