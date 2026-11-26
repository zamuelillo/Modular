"use strict";
/* ---------- Estado ---------- */
const SKEY2="vv-trazabilidad-demo-v2";
let DB=null;
try{const j=localStorage.getItem(SKEY2); if(j){DB=JSON.parse(j); if(DB) DB._ls=true;}}catch(e){DB=null;}
if(!DB||!Array.isArray(DB.proyectos)||!DB.proyectos.length){let old=null; try{const j=localStorage.getItem(SKEY); if(j) old=JSON.parse(j);}catch(e){} DB={activo:0,proyectos:[old&&old.requisitos?old:demo()]};}
if(!DB.proyectos[DB.activo]) DB.activo=0;
let S=DB.proyectos[DB.activo];
function persist(){
  if(typeof markDirty==="function") markDirty();
  if(typeof TUT!=="undefined"&&TUT.on) return;
  if(typeof SYNC!=="undefined"&&SYNC.mode==="db"){ if(S.id==="__loading"||SYNC.loading) return; clearTimeout(SYNC.timer); SYNC.timer=setTimeout(()=>{SYNC.timer=null; syncProject(S);},250); if(typeof persHook==="function") persHook(); setSt(); return; }
  DB.proyectos[DB.activo]=S; if(typeof persHook==="function") persHook(); try{localStorage.setItem(SKEY2,JSON.stringify(DB));}catch(e){}}
const UI={modal:null,signForm:null,busy:"",audF:"",audBusy:false,wiz:null,kpi:null,acOpen:{},cmpOpen:false,subOpen:{},doc:null,tab:"vista-v",sel:null,fit:false,envF:"Todos",stF:"Todos",execSel:{},newExec:null,flash:"",resetArm:false};
let C=null;

