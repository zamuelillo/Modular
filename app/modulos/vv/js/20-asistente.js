import { exponer } from './global.js';
import * as __este from './20-asistente.js';
import {
  DEF_NIVELES, DEF_PARAMS, METODO, // 00-config.js
  demo, // 01-demo.js
  DB, S, UI, persist, set_S, // 02-estado.js
  esc, pl, tutBlock, // 03-utilidades.js
  clone, demoRoles, // 05-esquema.js
  go, renderAll, // 10-render.js
  switchProject, // 19-proyecto.js
  SYNC, listenProject, loadFull, migrateP, syncProject, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Asistente de proyecto ---------- */
export const WSTEPS=["Origen","V y parámetros","Subsistemas","Entornos y checklists","Requisitos y ensayos","Roles","Aeronaves","Resumen"];
export function wizOpen(origen){UI.sel=null; UI.doc=null; UI.wiz={step:0,max:0,origen,src:DB.activo,nombre:origen==="dup"?S.proyecto.nombre+" (copia)":"",fase:origen==="dup"?S.proyecto.fase:"",copy:{ss:true,req:true,tpl:true,roles:true,ac:true},P:null,errs:[],reqCsv:"",testCsv:""}; renderAll();}
export function wizClose(){UI.wiz=null; renderAll();}
export const csvCell=x=>String(x??"").replace(/[;\n\r]/g,",");
export function reqToCsv(P){return ["id;nivel;texto;subsistema;criticidad;metodo;padre",...P.requisitos.map(r=>[r.id,r.nivel,r.texto,r.ss,r.crit,r.metodo,r.padre||""].map(csvCell).join(";"))].join("\n");}
export function testToCsv(P){const rows=["id;nivel;nombre;entorno;verifica;subsistemas;criterio;unidad;sentido;objetivo;aceptable;limite"];
  P.ensayos.forEach(t=>{const base=[t.id,t.nivel,t.nombre,t.entorno,t.verifica.join(","),t.subsistemas.join(",")].map(csvCell);
    if(!t.criterios.length) rows.push(base.concat(["","","","","",""]).join(";"));
    t.criterios.forEach(c=>rows.push(base.concat([csvCell(c.nombre),csvCell(c.unidad),c.dir,c.obj,c.acc,c.lim]).join(";")));});
  return rows.join("\n");}
export function leafConfig(P){const par=new Set(P.subsistemas.map(x=>x.padre).filter(Boolean)); return P.subsistemas.filter(x=>x.padre&&!par.has(x.id)).map(x=>({ss:x.id,pn:"",ns:"",ver:""}));}
export function wizBuild(){
  const w=UI.wiz, src=w.origen==="dup"?DB.proyectos[w.src]:null, c=w.copy;
  const P={proyecto:{nombre:w.nombre.trim(),fase:w.fase.trim()||"Prototipo"},
    niveles:clone(src&&src.niveles||DEF_NIVELES), params:clone(src&&src.params||DEF_PARAMS),
    subsistemas:src&&c.ss?clone(src.subsistemas):[{id:"SYS",nombre:w.nombre.trim()+" (sistema completo)",padre:null}],
    requisitos:src&&c.ss&&c.req?clone(src.requisitos):[], ensayos:src&&c.ss&&c.req?clone(src.ensayos):[],
    plantillas:src&&c.tpl?clone(src.plantillas):demo().plantillas, ejecuciones:[],
    roles:src&&c.roles?clone(src.roles||[]):demoRoles().map(r=>({...r,personas:[]})),
    aeronaves:src&&c.ac?clone(src.aeronaves||[]):[]};
  delete P._partial; P.id="p"+Math.random().toString(36).slice(2,9);
  if(src&&c.ac&&!c.ss){const ids=new Set(P.subsistemas.map(x=>x.id)); P.aeronaves.forEach(a=>a.config=a.config.filter(x=>ids.has(x.ss)));}
  w.P=P; w.reqCsv=reqToCsv(P); w.testCsv=testToCsv(P);
}
export function parseNum(v){v=String(v??"").trim().replace(",","."); return v===""?NaN:Number(v);}
export function parseReqs(txt,P){
  const errs=[], out=[], lines=txt.split(/\r?\n/).filter(l=>l.trim()); if(!lines.length) return {out,errs};
  const start=/^id;/i.test(lines[0])?1:0; const lv=new Set(P.niveles.map(n=>n.req)), ss=new Set(P.subsistemas.map(x=>x.id)), cr=P.params.criticidades;
  lines.slice(start).forEach((l,i)=>{const c=l.split(";").map(x=>x.trim()); const [id,nivel,texto,s1,crit,metodo,padre]=c; const n=i+start+1;
    if(!id){errs.push(`Requisitos, línea ${n}: falta el ID`); return;}
    if(out.some(r=>r.id===id)) errs.push(`Requisitos, línea ${n}: ID ${id} repetido`);
    if(!lv.has(nivel)) errs.push(`Requisitos, línea ${n}: nivel «${nivel||""}» no existe en la V`);
    if(!ss.has(s1)) errs.push(`Requisitos, línea ${n}: subsistema «${s1||""}» no existe`);
    if(!cr.includes(crit)) errs.push(`Requisitos, línea ${n}: criticidad «${crit||""}» no definida`);
    if(!METODO[metodo]) errs.push(`Requisitos, línea ${n}: método «${metodo||""}» (usa T, A, D o I)`);
    out.push({id,nivel,texto:texto||"",ss:s1,crit,metodo,padre:padre||null});});
  out.forEach(r=>{if(r.padre&&!out.some(x=>x.id===r.padre)) errs.push(`Requisito ${r.id}: el padre ${r.padre} no existe`);});
  return {out,errs};
}
export function parseTests(txt,P,reqs){
  const errs=[], map=new Map(), lines=txt.split(/\r?\n/).filter(l=>l.trim()); if(!lines.length) return {out:[],errs};
  const start=/^id;/i.test(lines[0])?1:0; const lv=new Set(P.niveles.map(n=>n.test)), ss=new Set(P.subsistemas.map(x=>x.id)), rq=new Set(reqs.map(r=>r.id)), env=new Set(Object.keys(P.plantillas));
  lines.slice(start).forEach((l,i)=>{const c=l.split(";").map(x=>x.trim()); const [id,nivel,nombre,entorno,ver,sub,crit,unidad,dir,o,a,li]=c; const n=i+start+1;
    if(!id){errs.push(`Ensayos, línea ${n}: falta el ID`); return;}
    if(!map.has(id)){
      if(!lv.has(nivel)) errs.push(`Ensayos, línea ${n}: nivel «${nivel||""}» no existe en la V`);
      if(!env.has(entorno)) errs.push(`Ensayos, línea ${n}: entorno «${entorno||""}» no tiene plantilla de checklist`);
      const verifica=(ver||"").split(",").map(x=>x.trim()).filter(Boolean), subs=(sub||"").split(",").map(x=>x.trim()).filter(Boolean);
      verifica.filter(x=>!rq.has(x)).forEach(x=>errs.push(`Ensayo ${id}: el requisito ${x} no existe`));
      subs.filter(x=>!ss.has(x)).forEach(x=>errs.push(`Ensayo ${id}: el subsistema ${x} no existe`));
      map.set(id,{id,nivel,nombre:nombre||"",entorno,verifica,subsistemas:subs,criterios:[]});
    }
    if(crit){const t=map.get(id); const [ob,ac,lm]=[parseNum(o),parseNum(a),parseNum(li)];
      if(dir!=="<="&&dir!==">=") errs.push(`Ensayo ${id}, criterio «${crit}»: sentido debe ser <= o >=`);
      if([ob,ac,lm].some(isNaN)) errs.push(`Ensayo ${id}, criterio «${crit}»: objetivo, aceptable y límite deben ser números`);
      t.criterios.push({id:"c"+(t.criterios.length+1),nombre:crit,unidad:unidad||"",dir,obj:ob,acc:ac,lim:lm});}
  });
  return {out:[...map.values()],errs};
}
export function wizValidate(step){
  const w=UI.wiz, P=w.P, e=[];
  if(step===0){ if(!w.nombre.trim()) e.push("Indica el nombre del proyecto."); if(DB.proyectos.some(x=>x.proyecto.nombre.trim().toLowerCase()===w.nombre.trim().toLowerCase())) e.push("Ya existe un proyecto con ese nombre."); }
  if(step===1&&P){ if(!P.niveles.length) e.push("Define al menos un nivel de la V.");
    const rc=P.niveles.map(n=>n.req.trim()), tc=P.niveles.map(n=>n.test.trim());
    if(rc.some(x=>!x)||tc.some(x=>!x)) e.push("Todos los niveles necesitan código de definición y de verificación.");
    if(new Set(rc).size!==rc.length||new Set(tc).size!==tc.length) e.push("Los códigos de nivel no se pueden repetir.");
    const usedR=new Set(P.requisitos.map(r=>r.nivel)), usedT=new Set(P.ensayos.map(t=>t.nivel));
    [...usedR].filter(x=>!rc.includes(x)).forEach(x=>e.push(`Hay requisitos copiados en el nivel ${x}, que ya no existe.`));
    [...usedT].filter(x=>!tc.includes(x)).forEach(x=>e.push(`Hay ensayos copiados en el nivel ${x}, que ya no existe.`));
    if(!P.params.criticidades.length) e.push("Define al menos una criticidad.");
    if(!P.params.criticidades.includes(P.params.critRojo)) e.push("Elige qué criticidad propaga el rojo.");
    P.requisitos.filter(r=>!P.params.criticidades.includes(r.crit)).slice(0,3).forEach(r=>e.push(`El requisito ${r.id} usa la criticidad «${r.crit}», que ya no existe.`)); }
  if(step===2&&P){ const ids=P.subsistemas.map(x=>x.id.trim());
    if(ids.some(x=>!x)) e.push("Todos los subsistemas necesitan código.");
    if(new Set(ids).size!==ids.length) e.push("Hay códigos de subsistema repetidos.");
    const roots=P.subsistemas.filter(x=>!x.padre); if(roots.length!==1) e.push("Debe haber exactamente un elemento raíz (sin padre): el sistema completo.");
    P.subsistemas.forEach(x=>{if(x.padre&&!ids.includes(x.padre)) e.push(`${x.id}: el padre ${x.padre} no existe.`); let k=0,cur=x; while(cur&&cur.padre&&k<=ids.length){cur=P.subsistemas.find(y=>y.id===cur.padre); k++;} if(k>ids.length) e.push(`${x.id}: la jerarquía tiene un ciclo.`);});
    const used=new Set([...P.requisitos.map(r=>r.ss),...P.ensayos.flatMap(t=>t.subsistemas),...P.aeronaves.flatMap(a=>a.config.map(c=>c.ss))]);
    [...used].filter(x=>!ids.includes(x)).forEach(x=>e.push(`El subsistema ${x} se usa en requisitos, ensayos o aeronaves y no se puede quitar.`)); }
  if(step===3&&P){ const envs=Object.keys(P.plantillas); if(!envs.length) e.push("Define al menos un entorno de ensayo.");
    [...new Set(P.ensayos.map(t=>t.entorno))].filter(x=>!envs.includes(x)).forEach(x=>e.push(`Hay ensayos en el entorno ${x}, que ya no tiene plantilla.`)); }
  if(step===4&&P){ const r=parseReqs(w.reqCsv,P); const t=parseTests(w.testCsv,P,r.out); e.push(...r.errs,...t.errs); if(!e.length){P.requisitos=r.out; P.ensayos=t.out;} }
  if(step===5&&P){ if(P.roles.some(r=>!r.nombre.trim())) e.push("Todos los roles necesitan nombre."); }
  if(step===6&&P){ const sns=P.aeronaves.map(a=>a.sn.trim()); if(sns.some(x=>!x)) e.push("Todas las aeronaves necesitan número de serie."); if(new Set(sns).size!==sns.length) e.push("Hay números de serie repetidos."); }
  return e;
}
export function wizGo(n){const w=UI.wiz;
  if(n>w.step){ for(let k=w.step;k<n;k++){ if(k===0&&(!w.P||w.dirty0)){ const e0=wizValidate(0); if(e0.length){w.errs=e0; renderAll(); return;} wizBuild(); w.dirty0=false; }
      const e=wizValidate(k); if(e.length){w.step=k; w.errs=e; renderAll(); return;} } }
  w.errs=[]; w.step=n; w.max=Math.max(w.max,n); renderAll(); const b=document.querySelector(".wbody"); if(b) b.scrollTop=0;
}
export function wizCreate(){if(tutBlock()) return;const w=UI.wiz; for(let k=0;k<7;k++){const e=wizValidate(k); if(e.length){w.step=k; w.errs=e; renderAll(); return;}}
  const P=w.P; P.roles.forEach(r=>{r.nombre=r.nombre.trim(); if(!r.id) r.id="r"+Math.random().toString(36).slice(2,8);});
  migrateP(P,{fresh:true});
  if(SYNC.mode==="db"){ syncProject(P); DB.proyectos.push(P); UI.wiz=null; SYNC.empty=false; DB.activo=DB.proyectos.length-1; set_S(P); try{localStorage.setItem("vv-activo-pid",P.id);}catch(e){} listenProject(P); go("vista-v"); return; }
  persist(); DB.proyectos.push(P); UI.wiz=null; switchProject(DB.proyectos.length-1); go("vista-v");}
/* mutadores del borrador */
export function wf(k,v){UI.wiz[k]=v; if(["origen","src","nombre"].includes(k)) UI.wiz.dirty0=true; renderAll();}
export function wcopy(k,v){UI.wiz.copy[k]=v; if(k==="ss"&&!v) UI.wiz.copy.req=false; if(k==="req"&&v) UI.wiz.copy.ss=true; UI.wiz.dirty0=true; renderAll();}
export function wset(list,i,k,v){const P=UI.wiz.P; P[list][i][k]=typeof v==="string"?v.trim():v; renderAll();}
export function wadd(list,obj){UI.wiz.P[list].push(obj); renderAll();}
export function wdel(list,i){UI.wiz.P[list].splice(i,1); renderAll();}
export function wmove(i,d){const L=UI.wiz.P.niveles; const j=i+d; if(j<0||j>=L.length) return; [L[i],L[j]]=[L[j],L[i]]; renderAll();}
export function wparam(k,v){const P=UI.wiz.P; if(k==="criticidades"){P.params.criticidades=v.split(",").map(x=>x.trim()).filter(Boolean); if(!P.params.criticidades.includes(P.params.critRojo)) P.params.critRojo=P.params.criticidades[0]||"";} else P.params[k]=v; renderAll();}
export function wenvAdd(){const n=document.getElementById("wz-env").value.trim(), base=document.getElementById("wz-envb").value; const P=UI.wiz.P; if(!n||P.plantillas[n]) return; P.plantillas[n]=base?clone(P.plantillas[base]):[]; renderAll();}
export function wenvDel(k){delete UI.wiz.P.plantillas[k]; renderAll();}
export function wrol(i,k,v){const r=UI.wiz.P.roles[i]; if(k==="personas") r.personas=v.split(",").map(x=>x.trim()).filter(Boolean); else r.nombre=v; renderAll();}
export function wacCfg(i){const P=UI.wiz.P; P.aeronaves[i].config=leafConfig(P); renderAll();}
export function wizView(){
  const w=UI.wiz, P=w.P; let body="";
  const opt=(v,cur,l)=>`<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(l??v)}</option>`;
  if(w.step===0){
    body=`<div class="stack"><h3 style="font-size:16px">¿De dónde parte el proyecto?</h3>
      <div class="toolbar"><label style="display:flex;gap:6px;align-items:center"><input type="radio" name="wz-o" ${w.origen==="nuevo"?"checked":""} onchange="wf('origen','nuevo')"> Proyecto nuevo, desde valores por defecto</label>
      <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="wz-o" ${w.origen==="dup"?"checked":""} onchange="wf('origen','dup')"> Duplicar un proyecto existente</label></div>
      ${w.origen==="dup"&&DB.proyectos[w.src]&&DB.proyectos[w.src]._partial?(loadFull(DB.proyectos[w.src]),'<div class="note h-azul">Cargando los datos del proyecto de origen…</div>'):""}
      ${w.origen==="dup"?`<label class="f" for="wz-src">Proyecto de origen<select class="inp" id="wz-src" onchange="wf('src',+this.value)">${DB.proyectos.map((x,i)=>`<option value="${i}" ${i===w.src?"selected":""}>${esc(x.proyecto.nombre)} · ${esc(x.proyecto.fase)}</option>`).join("")}</select></label>
      <fieldset style="border:1px solid var(--line);border-radius:8px;padding:8px 12px"><legend class="muted" style="font-size:12px">Qué copiar (las ejecuciones no se copian)</legend><div class="asis">
        ${[["ss","Subsistemas"],["req","Requisitos y ensayos"],["tpl","Plantillas de checklist"],["roles","Roles con sus personas"],["ac","Aeronaves y su configuración"]].map(([k,l])=>`<label for="wz-c-${k}"><input type="checkbox" id="wz-c-${k}" ${w.copy[k]?"checked":""} onchange="wcopy('${k}',this.checked)"><span>${l}</span></label>`).join("")}</div>
        <p class="muted" style="font-size:12px;margin:6px 0 0">Los niveles de la V y los parámetros siempre se copian y se pueden cambiar en el paso siguiente.</p></fieldset>`:""}
      <div class="formgrid"><label class="f" for="wz-n">Nombre del proyecto<input class="inp" id="wz-n" value="${esc(w.nombre)}" onchange="wf('nombre',this.value)"></label><label class="f" for="wz-f">Fase<input class="inp" id="wz-f" value="${esc(w.fase)}" placeholder="Ej.: Prototipo P1" onchange="wf('fase',this.value)"></label></div>
      ${w.P&&w.dirty0?'<div class="note h-ambar">Has cambiado el origen o el nombre: al continuar se regenera el borrador y se pierden los cambios de los pasos siguientes.</div>':""}</div>`;
  } else if(w.step===1){
    body=`<div class="stack"><h3 style="font-size:16px">Niveles de la V</h3><p class="muted" style="margin:0;font-size:13px">Cada fila es un nivel: a la izquierda, la definición (requisitos); a la derecha, el ensayo que la verifica o valida. El primero es el nivel más alto.</p>
      <div class="tblwrap"><table class="wtbl"><thead><tr><th>Código req.</th><th>Nombre del nivel de definición</th><th>Código ensayo</th><th>Nombre del nivel de verificación</th><th></th></tr></thead><tbody>
      ${P.niveles.map((n,i)=>`<tr><td><input class="inp mono" aria-label="Código de definición" value="${esc(n.req)}" onchange="wset('niveles',${i},'req',this.value)"></td><td><input class="inp" aria-label="Nombre de definición" value="${esc(n.reqNombre)}" onchange="wset('niveles',${i},'reqNombre',this.value)"></td><td><input class="inp mono" aria-label="Código de verificación" value="${esc(n.test)}" onchange="wset('niveles',${i},'test',this.value)"></td><td><input class="inp" aria-label="Nombre de verificación" value="${esc(n.testNombre)}" onchange="wset('niveles',${i},'testNombre',this.value)"></td><td style="white-space:nowrap"><button class="btn sm" onclick="wmove(${i},-1)" aria-label="Subir">↑</button> <button class="btn sm" onclick="wmove(${i},1)" aria-label="Bajar">↓</button> <button class="btn sm" onclick="wdel('niveles',${i})">Quitar</button></td></tr>`).join("")}
      </tbody></table></div><div><button class="btn sm" onclick="wadd('niveles',{req:'',reqNombre:'',test:'',testNombre:''})">Añadir nivel</button></div>
      <h3 style="font-size:16px;margin-top:8px">Parámetros de propagación</h3>
      <div class="formgrid"><label class="f" for="wz-cr">Criticidades (separadas por comas)<input class="inp" id="wz-cr" value="${esc(P.params.criticidades.join(", "))}" onchange="wparam('criticidades',this.value)"></label>
      <label class="f" for="wz-cro">Criticidad cuyo fallo sube en rojo<select class="inp" id="wz-cro" onchange="wparam('critRojo',this.value)">${P.params.criticidades.map(c=>opt(c,P.params.critRojo)).join("")}</select></label></div>
      <p class="muted" style="margin:0;font-size:12px">Un fallo en un requisito con esa criticidad marca en rojo su cadena y sus subsistemas; con cualquier otra criticidad sube en ámbar.</p></div>`;
  } else if(w.step===2){
    const ids=P.subsistemas.map(x=>x.id);
    body=`<div class="stack"><h3 style="font-size:16px">Árbol de subsistemas</h3><p class="muted" style="margin:0;font-size:13px">Un único elemento raíz, sin padre, representa el sistema completo. Los elementos sin hijos son los que aparecen en la configuración de cada aeronave.</p>
      <div class="tblwrap"><table class="wtbl"><thead><tr><th>Código</th><th>Nombre</th><th>Padre</th><th></th></tr></thead><tbody>
      ${P.subsistemas.map((x,i)=>`<tr><td><input class="inp mono" aria-label="Código" value="${esc(x.id)}" onchange="wset('subsistemas',${i},'id',this.value)"></td><td><input class="inp" aria-label="Nombre" value="${esc(x.nombre)}" onchange="wset('subsistemas',${i},'nombre',this.value)"></td><td><select class="inp" aria-label="Padre" onchange="wset('subsistemas',${i},'padre',this.value||null)"><option value="">Ninguno (raíz)</option>${ids.filter(y=>y!==x.id).map(y=>opt(y,x.padre)).join("")}</select></td><td><button class="btn sm" onclick="wdel('subsistemas',${i})">Quitar</button></td></tr>`).join("")}
      </tbody></table></div><div><button class="btn sm" onclick="wadd('subsistemas',{id:'',nombre:'',padre:(UI.wiz.P.subsistemas.find(x=>!x.padre)||{}).id||null})">Añadir subsistema</button></div></div>`;
  } else if(w.step===3){
    const envs=Object.keys(P.plantillas);
    body=`<div class="stack"><h3 style="font-size:16px">Entornos de ensayo y sus checklists</h3><p class="muted" style="margin:0;font-size:13px">Cada entorno tiene su plantilla de checklist. Los puntos se editan después en la pestaña Checklists.</p>
      <div class="panel list">${envs.map(k=>`<div class="row" style="cursor:default"><span class="rowname"><b>${esc(k)}</b><span class="muted" style="font-size:12px">${pl(P.plantillas[k].length,"punto","puntos")} · ${P.plantillas[k].filter(i=>i.ob).length} obligatorios</span></span><button class="btn sm" onclick="wenvDel('${esc(k)}')">Quitar</button></div>`).join("")||'<div class="p muted">Sin entornos.</div>'}</div>
      <div class="formgrid"><label class="f" for="wz-env">Nuevo entorno<input class="inp" id="wz-env" placeholder="Ej.: Cámara climática"></label><label class="f" for="wz-envb">Copiar checklist de<select class="inp" id="wz-envb"><option value="">Empezar vacía</option>${envs.map(k=>opt(k,"")).join("")}</select></label><div style="display:flex;align-items:end"><button class="btn" onclick="wenvAdd()">Añadir entorno</button></div></div></div>`;
  } else if(w.step===4){
    body=`<div class="stack"><h3 style="font-size:16px">Requisitos y ensayos</h3><p class="muted" style="margin:0;font-size:13px">Pega o edita las tablas separadas por punto y coma. Se validan al pasar al siguiente paso. Puedes dejarlas vacías y cargarlas después en la pestaña Datos.</p>
      <div class="note h-azul" style="font-size:12.5px">Niveles de requisito: <span class="mono">${esc(P.niveles.map(n=>n.req).join(", "))}</span> · niveles de ensayo: <span class="mono">${esc(P.niveles.map(n=>n.test).join(", "))}</span> · subsistemas: <span class="mono">${esc(P.subsistemas.map(x=>x.id).join(", "))}</span> · criticidades: ${esc(P.params.criticidades.join(", "))} · métodos: T, A, D, I · entornos: ${esc(Object.keys(P.plantillas).join(", "))}</div>
      <label class="f" for="wz-req">Requisitos (una fila por requisito)<textarea class="inp" id="wz-req" rows="9" onchange="UI.wiz.reqCsv=this.value">${esc(w.reqCsv)}</textarea></label>
      <label class="f" for="wz-tst">Ensayos (una fila por criterio de éxito; verifica y subsistemas separados por comas; sentido &lt;= o &gt;=)<textarea class="inp" id="wz-tst" rows="9" onchange="UI.wiz.testCsv=this.value">${esc(w.testCsv)}</textarea></label></div>`;
  } else if(w.step===5){
    body=`<div class="stack"><h3 style="font-size:16px">Roles y responsables</h3><p class="muted" style="margin:0;font-size:13px">Las firmas del documento final se asignan a estos roles. Mantén los roles por defecto para que cada firma encuentre su rol.</p>
      <div class="tblwrap"><table class="wtbl"><thead><tr><th>Rol</th><th>Responsables (separados por comas)</th><th></th></tr></thead><tbody>
      ${P.roles.map((r,i)=>`<tr><td><input class="inp" aria-label="Rol" value="${esc(r.nombre)}" onchange="wrol(${i},'nombre',this.value)"></td><td><input class="inp" aria-label="Responsables" value="${esc(r.personas.join(", "))}" onchange="wrol(${i},'personas',this.value)"></td><td><button class="btn sm" onclick="wdel('roles',${i})">Quitar</button></td></tr>`).join("")}
      </tbody></table></div><div><button class="btn sm" onclick="wadd('roles',{id:'r'+Date.now().toString(36),nombre:'',personas:[]})">Añadir rol</button></div></div>`;
  } else if(w.step===6){
    body=`<div class="stack"><h3 style="font-size:16px">Aeronaves</h3><p class="muted" style="margin:0;font-size:13px">Da de alta los números de serie. «Generar configuración» crea una fila por cada subsistema sin hijos para rellenar P/N, S/N y versión después.</p>
      <div class="tblwrap"><table class="wtbl"><thead><tr><th>Número de serie</th><th>Modelo</th><th>Estado</th><th>Configuración</th><th></th></tr></thead><tbody>
      ${P.aeronaves.map((a,i)=>`<tr><td><input class="inp mono" aria-label="Número de serie" value="${esc(a.sn)}" onchange="wset('aeronaves',${i},'sn',this.value)"></td><td><input class="inp" aria-label="Modelo" value="${esc(a.modelo)}" onchange="wset('aeronaves',${i},'modelo',this.value)"></td><td><input class="inp" aria-label="Estado" value="${esc(a.estado)}" onchange="wset('aeronaves',${i},'estado',this.value)"></td><td style="white-space:nowrap"><span class="muted" style="font-size:12px">${pl(a.config.length,"elemento","elementos")}</span> <button class="btn sm" onclick="wacCfg(${i})">Generar configuración</button></td><td><button class="btn sm" onclick="wdel('aeronaves',${i})">Quitar</button></td></tr>`).join("")}
      </tbody></table></div><div><button class="btn sm" onclick="wadd('aeronaves',{sn:'',modelo:UI.wiz.P.proyecto.nombre,estado:'En integración',config:leafConfig(UI.wiz.P)})">Añadir aeronave</button></div></div>`;
  } else {
    const leaves=leafConfig(P).length;
    body=`<div class="stack"><h3 style="font-size:16px">Resumen</h3><dl class="meta">
      <dt>Proyecto</dt><dd>${esc(P.proyecto.nombre)} · ${esc(P.proyecto.fase)}${w.origen==="dup"?` <span class="muted">(duplicado de ${esc(DB.proyectos[w.src].proyecto.nombre)})</span>`:""}</dd>
      <dt>Niveles de la V</dt><dd>${P.niveles.map(n=>`${esc(n.reqNombre)} ↔ ${esc(n.testNombre)}`).join(" · ")}</dd>
      <dt>Propagación</dt><dd>Rojo si falla un requisito de criticidad ${esc(P.params.critRojo)} (criticidades: ${esc(P.params.criticidades.join(", "))})</dd>
      <dt>Subsistemas</dt><dd>${P.subsistemas.length} (${leaves} sin hijos)</dd>
      <dt>Entornos</dt><dd>${esc(Object.keys(P.plantillas).join(", "))}</dd>
      <dt>Requisitos</dt><dd>${P.requisitos.length}</dd><dt>Ensayos</dt><dd>${P.ensayos.length} · ${P.ensayos.reduce((n,t)=>n+t.criterios.length,0)} criterios</dd>
      <dt>Roles</dt><dd>${P.roles.length} · ${new Set(P.roles.flatMap(r=>r.personas)).size} personas</dd>
      <dt>Aeronaves</dt><dd>${esc(P.aeronaves.map(a=>a.sn).join(", ")||"Ninguna")}</dd></dl>
      ${P.requisitos.length?"":'<div class="note h-ambar">El proyecto no tiene requisitos todavía. Podrás cargarlos después en la pestaña Datos.</div>'}</div>`;
  }
  const last=w.step===WSTEPS.length-1;
  return `<div class="docscrim"></div><div class="wiz" role="dialog" aria-label="Asistente de proyecto">
    <div class="dvbar"><b>${w.origen==="dup"?"Duplicar proyecto":"Nuevo proyecto"} · paso ${w.step+1} de ${WSTEPS.length}</b><button class="btn sm" onclick="wizClose()">Cancelar</button></div>
    <nav class="wsteps" aria-label="Pasos">${WSTEPS.map((n,i)=>`<button ${i===w.step?'aria-current="step"':""} ${i>w.max?"disabled":""} onclick="wizGo(${i})">${i+1}. ${n}</button>`).join("")}</nav>
    <div class="wbody">${w.errs.length?`<div class="werr"><b>Revisa antes de continuar:</b><ul>${w.errs.slice(0,12).map(x=>`<li>${esc(x)}</li>`).join("")}${w.errs.length>12?`<li>y ${w.errs.length-12} más</li>`:""}</ul></div>`:""}${body}</div>
    <div class="wfoot"><button class="btn" ${w.step===0?"disabled":""} onclick="wizGo(${w.step-1})">Anterior</button>${last?`<button class="btn primary" onclick="wizCreate()">Crear proyecto</button>`:`<button class="btn primary" ${w.step===0&&w.origen==="dup"&&DB.proyectos[w.src]&&DB.proyectos[w.src]._partial?"disabled":""} onclick="wizGo(${w.step+1})">Siguiente</button>`}</div></div>`;
}

