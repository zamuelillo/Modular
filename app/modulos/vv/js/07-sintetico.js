import { exponer } from './global.js';
import * as __este from './07-sintetico.js';
import {
  demo, // 01-demo.js
  DB, S, persist, set_S, // 02-estado.js
  tutBlock, // 03-utilidades.js
  migrateProject, // 05-esquema.js
  askConfirm, openModal, // 09-gestion.js
  go, // 10-render.js
  switchProject, // 19-proyecto.js
  toast, // 30-cripto.js
  SYNC, listenProject, syncProject, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Proyecto sintético para pruebas de escala ---------- */
export function prng(seed){let s=seed>>>0||1; return ()=>{s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296;};}
/* Genera un proyecto con nReq requisitos repartidos en los 4 niveles de la V, ~0,8 ensayos por requisito
   y ejecuciones con resultados variados. Determinista para una misma semilla. */
export function synthProject(nReq=1000,seed=7){
  const rnd=prng(seed), pick=a=>a[Math.floor(rnd()*a.length)], base=demo();
  const subs=[{id:"SYS",nombre:"Sistema sintético",padre:null}], tops=[];
  for(let i=1;i<=8;i++){const id="SS"+i; tops.push(id); subs.push({id,nombre:"Subsistema "+i,padre:"SYS"}); for(let j=1;j<=6;j++) subs.push({id:`${id}-${j}`,nombre:`Elemento ${i}.${j}`,padre:id});}
  const leaves=subs.filter(x=>x.padre&&x.padre!=="SYS").map(x=>x.id);
  const dist=[["N",.03],["S",.12],["SS",.35],["C",.50]], reqs=[], byLvl={};
  dist.forEach(([lv,f],li)=>{const n=Math.max(1,Math.round(nReq*f)); byLvl[lv]=[];
    for(let i=1;i<=n;i++){const id=`${lv}-${String(i).padStart(4,"0")}`; const parent=li?pick(byLvl[dist[li-1][0]]):null;
      const ss=lv==="N"?"SYS":lv==="C"?pick(leaves):lv==="SS"?pick(tops):(rnd()<.5?"SYS":pick(tops));
      reqs.push({id,nivel:lv,texto:`Requisito sintético ${id} de nivel ${lv}`,ss,crit:pick(["Alta","Media","Media","Baja"]),metodo:rnd()<.85?"T":pick(["A","I","D"]),padre:parent?parent.id:null}); byLvl[lv].push(reqs[reqs.length-1]);}});
  const pair={N:"VAL",S:"SYS",SS:"I",C:"U"}, env={VAL:"Vuelo",SYS:pick(["Vuelo","HIL"]),I:"HIL",U:"Banco"}, tests=[];
  reqs.forEach(r=>{if(rnd()<.18) return; const lv=pair[r.nivel]; const id=`${lv}-${String(tests.filter(t=>t.nivel===lv).length+1).padStart(4,"0")}`;
    const ver=[r.id]; const same=byLvl[r.nivel]; if(rnd()<.25) ver.push(pick(same).id);
    const le=rnd()<.5; const obj=Math.round(rnd()*90+10);
    tests.push({id,nivel:lv,nombre:`Ensayo sintético ${id}`,entorno:lv==="SYS"?(rnd()<.5?"Vuelo":"HIL"):env[lv],verifica:[...new Set(ver)],subsistemas:[r.ss],
      criterios:[{id:"c1",nombre:"Magnitud",unidad:"u",dir:le?"<=":">=",obj,acc:le?obj*1.1:obj*.9,lim:le?obj*1.25:obj*.75}]});});
  const ejecuciones=[]; let n=0;
  tests.forEach(t=>{if(rnd()<.3) return; const runs=rnd()<.25?2:1;
    for(let k=0;k<runs;k++){const c=t.criterios[0], u=rnd(); const f=u<.6?1:u<.8?1.05:u<.92?1.15:1.4; const val=c.dir==="<="?c.obj*f:c.obj/f;
      const pend=rnd()<.08, cl=(base.plantillas[t.entorno]||[]).map(i=>({...i,estado:pend&&i.fase==="post"?"pend":"ok",nota:""}));
      ejecuciones.push({id:"E"+(++n),ensayo:t.id,fecha:`2026-${String(9+k).padStart(2,"0")}-${String(1+Math.floor(rnd()*27)).padStart(2,"0")}`,hw:"BANCO-"+(1+Math.floor(rnd()*3)),sw:"SW 1."+k,operador:"Equipo",valores:{c1:Math.round(val*100)/100},checklist:cl,bloqueado:false,motivo:""});}});
  return {proyecto:{nombre:`Sintético ${nReq} requisitos`,fase:"Prueba de escala"},subsistemas:subs,requisitos:reqs,ensayos:tests,plantillas:base.plantillas,ejecuciones};
}
export function addProject(P){if(tutBlock()) return;
  migrateProject(P,{fresh:true});
  if(SYNC.mode==="db"){syncProject(P); DB.proyectos.push(P); SYNC.empty=false; DB.activo=DB.proyectos.length-1; set_S(P); try{localStorage.setItem("vv-activo-pid",P.id);}catch(e){} listenProject(P); go("vista-v"); return;}
  persist(); DB.proyectos.push(P); switchProject(DB.proyectos.length-1); go("vista-v");
}
export async function createSynthetic(){
  if(!await askConfirm({titulo:"Crear proyecto sintético",texto:"Se crea un proyecto nuevo con 1.000 requisitos para pruebas de escala. En la carpeta del proyecto supone miles de ficheros.",accion:"Crear",peligro:false})) return;
  const t0=performance.now(); const P=synthProject(1000); P.id="p"+Math.random().toString(36).slice(2,9); addProject(P);
  toast(`Proyecto sintético creado en ${Math.round(performance.now()-t0)} ms: ${P.requisitos.length} requisitos, ${P.ensayos.length} ensayos, ${P.ejecuciones.length} ejecuciones.`);
}
/* Elimina el proyecto activo por completo (con copia previa). */
export function deleteProject(){openModal("proyectos");}
