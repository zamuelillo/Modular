import { exponer } from './global.js';
import * as __este from './04-motor.js';
import {
  DEF_PARAMS, LV_ORDER, METODO_TIPOS, TEST_ST, VEREDICTO_LVL, esVeredicto, tipoOf, // 00-config.js
  C, S, UI, // 02-estado.js
  byId, worst, // 03-utilidades.js
  clone, // 05-esquema.js
  exIndex, // 08-indices.js
  suspectInfo, // 22-revisiones.js
  ncById, ncCerrada, ncRestringe, // 27-nc.js
} from './vv.js';
exponer(__este);
/* ---------- Motor de evaluación y propagación ---------- */
/* Criterio cualitativo (tipo «cual», p. ej. «El paracaídas se despliega correctamente»): cumple / con observaciones / no cumple. */
export const CUAL={cumple:"Cumple",obs:"Cumple con observaciones",no:"No cumple"};
export function evalCrit(c,m){
  if(c&&c.tipo==="cual") return {cumple:"OK",obs:"DESV",no:"FALLO"}[m]||null;
  if(m===null||m===undefined||m===""||isNaN(m)) return null;
  m=Number(m);
  const pass=(lim)=>c.dir==="<="?m<=lim:m>=lim;
  if(pass(c.obj)) return "OK";
  if(pass(c.acc)) return "DESV";
  if(pass(c.lim)) return "DEG";
  return "FALLO";
}
export function execEval(t,e){
  if(!e||e.bloqueado) return {lvl:null,score:null,per:{}};
  if(esVeredicto(t)){const lvl=VEREDICTO_LVL[e.veredicto]||null; return {lvl,score:lvl?TEST_ST[lvl].score:null,per:{},complete:!!lvl};}
  const per={}; let lvl=null, sum=0, k=0;
  t.criterios.forEach(c=>{const l=evalCrit(c,e.valores[c.id]); per[c.id]=l;
    if(l){ if(!lvl||LV_ORDER.indexOf(l)>LV_ORDER.indexOf(lvl)) lvl=l; sum+=TEST_ST[l].score; k++; }});
  const complete = t.criterios.every(c=>per[c.id]);
  return {lvl:complete?lvl:null,score:k?Math.round(sum/k):null,per,complete};
}
export function okItem(i){return i.estado==="ok"||(i.estado==="na"&&String(i.nota||"").trim());}
export function preClosed(e){return e.checklist.filter(i=>i.ob&&i.fase==="pre").every(okItem);}
export function measured(e){return !!(e.medidoEn&&e.preCerradaEn&&e.medidoEn>=e.preCerradaEn);}
export function syncPre(e){const c=preClosed(e); if(c&&!e.preCerradaEn){e.preCerradaEn=new Date().toISOString(); const a=(S.aeronaves||[]).find(x=>x.sn===e.aeronave); if(a) e.configSnap=clone(a.config);} if(!c) e.preCerradaEn=null;}
export function validityInfo(e){
  const ob=e.checklist.filter(i=>i.ob);
  if(ob.some(i=>i.estado==="ko")) return ["INVAL","Hay un punto obligatorio en KO: el ensayo es inválido, no propaga rojo y debe repetirse."];
  if(!preClosed(e)) return ["PEND","La preparación no está cerrada: aún no se pueden registrar medidas y el resultado no cuenta."];
  if(!e.bloqueado&&!measured(e)) return ["PEND",e.importado&&!e.medidoEn?"Hay medidas importadas sin confirmar. Confírmalas en el paso 2 para que cuenten.":e.medidoEn?"Las medidas se tomaron antes de cerrar la preparación: hay que volver a registrarlas.":"Preparación cerrada. Falta registrar las medidas en el paso 2."];
  if(ob.some(i=>!okItem(i))) return ["PEND","Faltan puntos obligatorios de ejecución o de cierre: el resultado no cuenta todavía."];
  return ["OK","Preparación cerrada antes de medir y checklist completo: el resultado cuenta como evidencia y propaga su estado."];
}
export function validity(e){return validityInfo(e)[0];}
export function progress(e){const tot=e.checklist.length; const done=e.checklist.filter(i=>i.estado!=="pend").length; return tot?done/tot:0;}
export function execsOf(tid){return (exIndex().get(tid)||[]).slice();}
export function lastExec(tid){const a=execsOf(tid); return a.length?a[a.length-1]:null;}

export function compute(){
  const R=byId(S.requisitos), SS=byId(S.subsistemas);
  const test={}, reqOwn={}, reqEff={}, reqCause={}, ssOwn={}, ssEff={}, ssCause={}, ssCrit={};
  /* No conformidades: las abiertas restringen; las cerradas con concesión aceptan su ejecución de origen. */
  const NCS=S.ncs||[], NCA=NCS.filter(n=>ncRestringe(n)), NCC=NCS.filter(n=>n.disposicion==="concesion"&&ncCerrada(n));
  const concEx={}; NCC.forEach(n=>{if(n.origen&&n.origen.ejecucion) concEx[n.origen.ejecucion]=n.id;});
  const reqNcOwn={}, reqNcH={}, reqNc={}, reqConc={}, ssNcOwn={}, ssNcH={}, ssNc={};
  S.ensayos.forEach(t=>{
    const e=lastExec(t.id); let st;
    const ev=execEval(t,e);
    if(!e) st="NOEJEC"; else if(e.bloqueado) st="BLOQ";
    else { const v=validity(e); st = v==="INVAL"?"INVAL": v==="PEND"?"PEND": (ev.lvl||"PEND"); }
    const CR=(S.params||DEF_PARAMS).critRojo; const crit=t.verifica.some(r=>R[r]&&R[r].estado!=="retirado"&&R[r].crit===CR);
    let conc=null; if(e&&concEx[e.id]&&["DEG","FALLO"].includes(st)){conc=concEx[e.id]; st="CONC";}
    const sus=suspectInfo(t,e,R); if(sus.length&&["OK","DESV","CONC"].includes(st)) st="SOSP";
    test[t.id]={st,h:TEST_ST[st].h,exec:e,ev,crit,valid:e?validity(e):null,sus,conc};
  });
  const testsOfReq={}; S.ensayos.forEach(t=>t.verifica.forEach(r=>(testsOfReq[r]=testsOfReq[r]||[]).push(t.id)));
  const kidsReq={}; S.requisitos.forEach(r=>{if(r.padre)(kidsReq[r.padre]=kidsReq[r.padre]||[]).push(r.id);});
  const TT=byId(S.ensayos), reqCov={};
  S.requisitos.forEach(r=>{
    if(r.estado==="retirado"){reqCov[r.id]=true; reqOwn[r.id]="retirado"; return;}
    const ts=testsOfReq[r.id]||[], need=METODO_TIPOS[r.metodo]||["ensayo"];
    reqCov[r.id]=ts.some(t=>need.includes(tipoOf(TT[t])));
    let h=ts.length? ts.reduce((h,t)=>worst(h,test[t].h),"verde") : "sincob";
    if(!reqCov[r.id]&&!["rojo","ambar"].includes(h)) h="sincob";
    reqOwn[r.id]=h;
    ts.forEach(t=>{if(test[t].conc&&test[t].st==="CONC") (reqConc[r.id]=reqConc[r.id]||[]).push(test[t].conc);});
  });
  const NCH={bloqueante:"rojo",degradante:"ambar"};
  NCA.forEach(n=>{const h=NCH[n.nivel]||null;
    (n.requisitos||[]).forEach(r=>{if(!R[r]||R[r].estado==="retirado") return; (reqNcOwn[r]=reqNcOwn[r]||[]).push(n.id); if(h){reqNcH[r]=worst(reqNcH[r]||"verde",h); reqOwn[r]=worst(reqOwn[r],h);}});
    (n.subsistemas||[]).forEach(s=>{if(!SS[s]) return; (ssNcOwn[s]=ssNcOwn[s]||[]).push(n.id); if(h) ssNcH[s]=worst(ssNcH[s]||"verde",h);});});
  NCC.forEach(n=>(n.requisitos||[]).forEach(r=>{if(!R[r]) return; const rv=(n.revsCierre||{})[r]; if(rv!==undefined&&rv!==(R[r].rev||1)) return; const a=reqConc[r]=reqConc[r]||[]; if(!a.includes(n.id)) a.push(n.id);}));
  const memo={};
  function eff(id){
    if(memo[id]) return memo[id];
    memo[id]={h:reqOwn[id],causes:new Set(),ncs:new Set()}; if(reqOwn[id]==="retirado") return memo[id];
    let h=reqOwn[id]; const causes=new Set((testsOfReq[id]||[]).filter(t=>["rojo","ambar"].includes(test[t].h)));
    const ncs=new Set(reqNcH[id]?reqNcOwn[id].filter(n=>NCH[ncById(n).nivel]):[]);
    (kidsReq[id]||[]).forEach(k=>{const ce=eff(k);
      if(ce.h==="rojo"){h=worst(h,R[k].crit===(S.params||DEF_PARAMS).critRojo?"rojo":"ambar"); ce.causes.forEach(x=>causes.add(x)); ce.ncs.forEach(x=>ncs.add(x));}
      else if(ce.h==="ambar"){h=worst(h,"ambar"); ce.causes.forEach(x=>causes.add(x)); ce.ncs.forEach(x=>ncs.add(x));}
    });
    memo[id]={h,causes,ncs}; return memo[id];
  }
  S.requisitos.forEach(r=>{const x=eff(r.id); reqEff[r.id]=x.h; reqCause[r.id]=[...x.causes]; reqNc[r.id]=[...x.ncs];});
  const kidsSS={}; S.subsistemas.forEach(s=>{if(s.padre)(kidsSS[s.padre]=kidsSS[s.padre]||[]).push(s.id);});
  S.subsistemas.forEach(s=>{
    const hs=[], causes=new Set();
    S.requisitos.filter(r=>r.ss===s.id&&r.estado!=="retirado").forEach(r=>{hs.push(reqOwn[r.id]==="sincob"?"gris":reqOwn[r.id]);
      (testsOfReq[r.id]||[]).forEach(t=>{if(["rojo","ambar"].includes(test[t].h)) causes.add(t);});});
    S.ensayos.filter(t=>t.subsistemas.includes(s.id)).forEach(t=>{hs.push(test[t.id].h); if(["rojo","ambar"].includes(test[t.id].h)) causes.add(t.id);});
    if(ssNcH[s.id]) hs.push(ssNcH[s.id]);
    ssOwn[s.id]=hs.length?hs.reduce(worst,"verde"):"gris";
    ssCause[s.id]=causes;
  });
  const sm={};
  function seff(id){
    if(sm[id]) return sm[id];
    let h=ssOwn[id]; const causes=new Set(ssCause[id]);
    const ncs=new Set((ssNcOwn[id]||[]).filter(n=>NCH[ncById(n).nivel]));
    Object.keys(reqNcH).forEach(rid=>{if(R[rid].ss===id) reqNcOwn[rid].forEach(n=>{if(NCH[ncById(n).nivel]) ncs.add(n);});});
    let crit=[...causes].some(t=>test[t].h==="rojo"&&test[t].crit)||[...ncs].some(n=>ncById(n).nivel==="bloqueante");
    (kidsSS[id]||[]).forEach(k=>{const ce=seff(k);
      if(ce.h==="rojo"){h=worst(h,ce.crit?"rojo":"ambar"); ce.causes.forEach(x=>causes.add(x)); ce.ncs.forEach(x=>ncs.add(x)); if(ce.crit) crit=true;}
      else if(ce.h==="ambar"){h=worst(h,"ambar"); ce.causes.forEach(x=>causes.add(x)); ce.ncs.forEach(x=>ncs.add(x));}
    });
    sm[id]={h,causes,crit,ncs}; return sm[id];
  }
  S.subsistemas.forEach(s=>{const x=seff(s.id); ssEff[s.id]=x.h; ssCrit[s.id]=x.crit; ssCause[s.id]=[...x.causes]; ssNc[s.id]=[...x.ncs];});
  return {TT,reqCov,R,SS,test,reqOwn,reqEff,reqCause,ssOwn,ssEff,ssCause,ssCrit,testsOfReq,kidsReq,kidsSS,reqNc,reqNcOwn,reqNcH,reqConc,ssNc,ssNcOwn};
}
export function ancestorsReq(id){const out=[]; let r=C.R[id]; while(r&&r.padre){out.push(r.padre); r=C.R[r.padre];} return out;}
export function descendantsReq(id){const out=[]; (C.kidsReq[id]||[]).forEach(k=>{out.push(k,...descendantsReq(k));}); return out;}
export function ancestorsSS(id){const out=[]; let s=C.SS[id]; while(s&&s.padre){out.push(s.padre); s=C.SS[s.padre];} return out;}
export function impactOfTest(tid){
  const t=S.ensayos.find(x=>x.id===tid); const reqs=new Set(), ss=new Set();
  t.verifica.forEach(r=>{reqs.add(r); ancestorsReq(r).forEach(a=>reqs.add(a));});
  const base=new Set(t.subsistemas); t.verifica.forEach(r=>C.R[r]&&base.add(C.R[r].ss));
  base.forEach(s=>{ss.add(s); ancestorsSS(s).forEach(a=>ss.add(a));});
  return {reqs,ss};
}
export function highlight(){
  if(!UI.sel) return null;
  const ids=new Set(), links=new Set(); const {kind,id}=UI.sel;
  if(kind==="test"){
    const t=S.ensayos.find(x=>x.id===id); if(!t) return null; ids.add(id);
    const imp=impactOfTest(id); imp.reqs.forEach(r=>ids.add(r));
    t.verifica.forEach(r=>links.add(r+">"+id));
    imp.reqs.forEach(r=>{if(C.R[r]?.padre&&imp.reqs.has(C.R[r].padre)) links.add("d:"+r);});
  } else if(kind==="req"){
    if(!C.R[id]) return null;   // seleccionado un requisito que ya no está (p. ej. tras sincronizar con Requisitos)
    const fam=[id,...ancestorsReq(id),...descendantsReq(id)]; fam.forEach(r=>ids.add(r));
    fam.forEach(r=>{if(C.R[r]?.padre&&ids.has(C.R[r].padre)) links.add("d:"+r);});
    [id,...descendantsReq(id)].forEach(r=>(C.testsOfReq[r]||[]).forEach(t=>{ids.add(t); links.add(r+">"+t);}));
  } else return null;
  return {ids,links};
}


/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_syncPre(v) { syncPre = v; return v; }
