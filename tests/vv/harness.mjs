// Carga los módulos de la app en un contexto aislado de Node con un DOM mínimo simulado.
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { webcrypto } from "node:crypto";
const BASE=path.resolve(path.dirname(new URL(import.meta.url).pathname),"..","..");
// El módulo V&V vive en app/modulos/vv desde Modular (fase 1).
const ROOT=path.join(BASE,"app","modulos","vv");
export function loadApp(){
  const store=new Map();
  const el=()=>{const o={innerHTML:"",textContent:"",hidden:false,className:"",style:{},value:"",scrollTop:0,dataset:{},
    querySelector:()=>el(),querySelectorAll:()=>[],addEventListener(){},appendChild(){},focus(){},closest:()=>null,setAttribute(){},getAttribute:()=>null}; return o;};
  const ctx={console,setTimeout:(f,ms)=>setTimeout(f,Math.min(ms||0,5)),clearTimeout,setInterval,clearInterval,performance,TextEncoder,TextDecoder,btoa,atob,Blob,URL,crypto:webcrypto,structuredClone,
    localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k),clear:()=>store.clear()},
    location:{hash:""},history:{replaceState(){}},navigator:{clipboard:{writeText:async()=>{}}},
    document:{getElementById:()=>el(),querySelector:()=>el(),querySelectorAll:()=>[],createElement:()=>el(),addEventListener(){},head:el(),body:el(),activeElement:null}};
  ctx.window=ctx; ctx.self=ctx; ctx.addEventListener=()=>{}; ctx.scrollTo=()=>{};
  vm.createContext(ctx);
  // V&V son módulos ES (fase 6): el orden es el del módulo central js/vv.js, que los reexporta en el orden de evaluación.
  const files=[...fs.readFileSync(path.join(ROOT,"js","vv.js"),"utf8").matchAll(/export \* from '\.\/([^']+)'/g)].map(m=>"js/"+m[1]).filter(f=>!f.endsWith("99-arranque.js")&&!f.endsWith("enlace-motor.js"));
  // Sin motor en las pruebas de lógica: enlace-motor.js (registro, buzón, cabecera) no se carga.
  const sinMotor="const VINCULO=null, MOTOR={abrirBuscador(){},cerrarBuscador(){},crearTutorial:()=>null,acciones:{ponerBuzon(){}}};\n";
  // Cada contexto de prueba carga una copia nueva: se quitan la cabecera de importaciones y los «export», y se concatenan
  // (los módulos no repiten nombres, así que comparten un único ámbito igual que en la página).
  const comoScript=t=>{const i=t.indexOf("exponer(__este);\n"); if(i<0) throw new Error("cabecera de módulo no encontrada"); return t.slice(i+17).replace(/(^|[;{}\s])export (?=(?:async )?function|const |let |var |class )/g,"$1");};
  const code=sinMotor+files.map(f=>comoScript(fs.readFileSync(path.join(ROOT,f),"utf8"))).join("\n;\n");
  vm.runInContext('"use strict";\n'+code+`
  ;globalThis.__api={get S(){return S;},set S(v){set_S(v);},get DB(){return DB;},set DB(v){set_DB(v);},get C(){return C;},UI,SYNC,
    demo,migrate,migrateProject,compute,evalCrit,execEval,validity,validityInfo,preClosed,measured,stable,sha256,sha256Bytes,execHash,execContent,
    createKeyPair,unlockKey,signStr,verifyStr,firmaPayload,firmaState,isClosed,rolesNeeded,firmaIssues,suspectInfo,currentRevs,
    reqToCsv,testToCsv,parseReqs,parseTests,synthProject,lastExec,execsOf,renderAll,go,select,TABS,SCHEMA_VERSION,MIGRACIONES,
    analyzeChk,validateConfig,configOf,stateImpact,ncNew,ncFromExec,ncSet,ncAdvance,ncCloseIssues,ncRestringe,ncHash,ncPayload,ncById,ncCounts,ncCsvRows,ncVerifIssues,analyzeImport,applyImport,analyzeCritImport,applyCritImport,critsFromReqs,critReqRows,stubActivity,reqConfirmarRetirada,reqReincorporar,reqActivos,parseCsvText,reqCanonRows,viewV,viewMatriz,mxData,matrixRows,toCSV,searchResults,reqMatch,testMatch,setF,clearF,exIndex,markDirty,topOf,esVeredicto,tipoOf,viewV2:null,viewSalud,viewEnsayos,viewReqs,viewChecklists,viewRoles,viewFirmantes,viewAuditoria,viewProyecto,viewDatos,drawerTest,drawerReq,drawerSS,buildFinal,docHTML,docMD};`,ctx,{filename:"app.js"});
  const api=ctx.__api;
  api.lsGet=k=>ctx.localStorage.getItem(k);
  api.useProject=P=>{api.DB={activo:0,proyectos:[P]}; api.S=P; api.migrate({fresh:true}); return P;};
  return api;
}
