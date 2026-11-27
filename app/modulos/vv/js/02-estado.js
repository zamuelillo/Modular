import { exponer } from './global.js';
import * as __este from './02-estado.js';
import {
  SKEY, // 00-config.js
  demo, // 01-demo.js
  markDirty, // 08-indices.js
  persHook, // 38-persistencia.js
  TUT, // 29-tutorial.js
  SYNC, setSt, syncProject, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Estado ---------- */
export const SKEY2="vv-trazabilidad-demo-v2";
export let DB=null;
try{const j=localStorage.getItem(SKEY2); if(j){DB=JSON.parse(j); if(DB) DB._ls=true;}}catch(e){DB=null;}
if(!DB||!Array.isArray(DB.proyectos)||!DB.proyectos.length){let old=null; try{const j=localStorage.getItem(SKEY); if(j) old=JSON.parse(j);}catch(e){} DB={activo:0,proyectos:[old&&old.requisitos?old:demo()]};}
if(!DB.proyectos[DB.activo]) DB.activo=0;
export let S=DB.proyectos[DB.activo];
export function persist(){
  if(typeof markDirty==="function") markDirty();
  if(typeof TUT!=="undefined"&&TUT.on) return;
  if(typeof SYNC!=="undefined"&&SYNC.mode==="db"){ if(S.id==="__loading"||SYNC.loading) return; clearTimeout(SYNC.timer); SYNC.timer=setTimeout(()=>{SYNC.timer=null; syncProject(S);},250); if(typeof persHook==="function") persHook(); setSt(); return; }
  DB.proyectos[DB.activo]=S; if(typeof persHook==="function") persHook(); try{localStorage.setItem(SKEY2,JSON.stringify(DB));}catch(e){}}
export const UI={modal:null,signForm:null,busy:"",audF:"",audBusy:false,wiz:null,kpi:null,acOpen:{},cmpOpen:false,subOpen:{},doc:null,tab:"vista-v",sel:null,fit:false,envF:"Todos",stF:"Todos",execSel:{},newExec:null,flash:"",resetArm:false};
export let C=null;


/* Asignación desde otros módulos (ES: un módulo no reasigna lo que importa). */
export function set_S(v) { S = v; return v; }
export function set_C(v) { C = v; return v; }
export function set_DB(v) { DB = v; return v; }
export function set_persist(v) { persist = v; return v; }
