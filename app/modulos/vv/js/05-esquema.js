import { exponer } from './global.js';
import * as __este from './05-esquema.js';
import {
  DEF_NIVELES, DEF_PARAMS, plantillasActividad, // 00-config.js
  S, // 02-estado.js
  preClosed, // 04-motor.js
  backupBeforeMigration, // 06-copias.js
} from './vv.js';
exponer(__este);
export const SUB_DEFAULT={
  prev:["Estructura y uniones","Hélices y fijaciones","Motores y variadores","Batería: carga, estado y fijación","Enlace C2 y telemetría","GNSS y brújula","Failsafe de pérdida de enlace configurado","Carga útil fijada"],
  brief:["Objetivo del vuelo y criterios de éxito","Zona de vuelo, altitudes y límites de la envolvente","Meteorología y condiciones límite","Emergencias: pérdida de enlace, fallo de propulsión, batería baja","Roles: piloto, director de ensayo, seguridad y telemetría","Criterios para abortar el ensayo"],
  rev:["Trazabilidad entre requisitos, criterios y medidas","Configuración registrada y coherente con la ejecución","Medidas posteriores al cierre de la preparación","Evaluación contra umbrales correcta","Desviaciones y anomalías justificadas"]
};
export const ESTL={pend:"Pendiente",ok:"OK",ko:"KO",na:"N/A"};
export function subDefault(i){return Array.isArray(i.sub)?i.sub:(SUB_DEFAULT[i.id]||null);}
export function syncSub(i){if(!i.sub||!i.sub.length) return; if(i.sub.some(x=>x.estado==="ko")) i.estado="ko"; else if(i.sub.every(x=>x.estado==="ok"||(x.estado==="na"&&String(x.nota||"").trim()))) i.estado="ok"; else i.estado="pend";}
export function demoRoles(){return [
  {id:"chief",nombre:"Chief Engineer",personas:["M. Castillo"]},
  {id:"resp",nombre:"Responsable del ensayo",personas:["L. Prieto","M. Ortega","R. Gil","A. Vidal"]},
  {id:"ing",nombre:"Ingeniería de ensayos",personas:["M. Ortega","L. Prieto","A. Vidal"]},
  {id:"vv",nombre:"Jefatura de V&V (aprobación)",personas:["C. Navarro"]},
  {id:"dir",nombre:"Director de ensayo en vuelo",personas:["J. Herrera"]},
  {id:"pil",nombre:"Piloto",personas:["P. Soler","I. Ramos"]},
  {id:"insp",nombre:"Inspección de mantenimiento",personas:["D. Molina"]},
  {id:"seg",nombre:"Seguridad de vuelo",personas:["E. Castro"]},
  {id:"tlm",nombre:"Telemetría",personas:["R. Gil","F. Lozano"]},
  {id:"rev",nombre:"Revisión independiente",personas:["T. Benítez","C. Navarro"]},
  {id:"cal",nombre:"Calidad",personas:["N. Ferrer"]},
  {id:"claves",nombre:"Gestor de claves",personas:["N. Ferrer"]}];}
export function demoAeronaves(){
  const cfg=(sw,s)=>[["PROP-MOT","MOT-B","M-01"+s+"0","rev2"],["PROP-ESC","ESC v3","E-22"+s+"1","FW 2.0"],["GNC-IMU","IMU-A","I-04"+s+"7","FW 1.1"],["GNC-GNSS","GNSS-RTK2","G-11"+s+"0","FW 3.4"],["GNC-AP","AP-FMU","F-00"+s+"1",sw],["EPS-BAT","PACK 6S4P","B-07"+s+"3","BMS 1.2"],["EPS-PDU","PDU-12","P-00"+s+"2","rev B"],["COM-DL","DL-900","D-55"+s+"0","FW 4.2"],["EST-FUS","FUS-P2","S-000"+s,"rev C"],["PL-EO","EO-200","C-33"+s+"7","ENC 3.1"]].map(([ss,pn,ns,ver])=>({ss,pn,ns,ver}));
  return [{sn:"P2-01",modelo:"UAV-X1 · Prototipo P2",estado:"En ensayos en vuelo",config:cfg("AP 1.4.0","1")},{sn:"P2-02",modelo:"UAV-X1 · Prototipo P2",estado:"En integración",config:cfg("AP 1.3.0","2")}];
}
export const clone=x=>JSON.parse(JSON.stringify(x));
/* ---------- Esquema de datos y migraciones numeradas ---------- */
export const SCHEMA_VERSION=9;
export const MIGRACIONES=[
  {v:1,nombre:"Identificador de proyecto y revisiones de requisitos y ensayos",up(P){
    if(!P.id) P.id="p"+Math.random().toString(36).slice(2,9);
    P.requisitos.forEach(r=>{if(!r.rev) r.rev=1; if(!r.hist) r.hist=[];}); P.ensayos.forEach(t=>{if(!t.rev) t.rev=1; if(!t.hist) t.hist=[];});}},
  {v:2,nombre:"Niveles de la V, parámetros, roles, aeronaves y firmantes",up(P){
    if(!P.niveles) P.niveles=clone(DEF_NIVELES);
    if(!P.params) P.params=clone(DEF_PARAMS);
    if(!P.params.cualificada) P.params.cualificada={niveles:[],entornos:[],crit:[]};
    if(P.params.reabrirRequiereCalidad===undefined) P.params.reabrirRequiereCalidad=false;
    if(!P.firmantes) P.firmantes=[];
    if(!P.roles) P.roles=P.proyecto.nombre==="UAV-X1"?demoRoles():demoRoles().map(r=>({...r,personas:[]}));
    if(!P.roles.some(r=>r.id==="chief")) P.roles.unshift({id:"chief",nombre:"Chief Engineer",personas:P.proyecto.nombre==="UAV-X1"?["M. Castillo"]:[]});
    if(!P.aeronaves) P.aeronaves=P.proyecto.nombre==="UAV-X1"?demoAeronaves():[];}},
  {v:3,nombre:"Ejecuciones: sublistas, equipo, aeronave y momento de las medidas",up(P){
    P.ejecuciones.forEach(e=>{
      if(!e.firmantes){e.firmantes={}; const r=P.roles.find(r=>r.id==="resp"); if(r&&r.personas.includes(e.operador)) e.firmantes.resp=e.operador;}
      if(!e.asistentes) e.asistentes=[];
      if(!e.aceptaciones) e.aceptaciones=[];
      if(!("aeronave" in e)){const a=P.aeronaves.find(a=>a.sn===e.hw); e.aeronave=a?a.sn:""; e.configSnap=a?clone(a.config).map(c=>c.ss==="GNC-AP"&&/^AP /.test(e.sw)?{...c,ver:e.sw}:c):null;}
      e.checklist.forEach(i=>{if(i.sub&&i.sub.length&&typeof i.sub[0]==="object") return; const d=subDefault(i); if(d&&d.length){i.sub=d.map(t=>({t,estado:i.estado==="ok"?"ok":"pend",nota:""}));}});
      if(!("medidoEn" in e)){const pc=preClosed(e), hasV=Object.keys(e.valores||{}).length>0||!!e.veredicto;
        e.preCerradaEn=pc?e.fecha+"T08:00":null; e.medidoEn=(pc&&hasV)?e.fecha+"T10:00":null; e.importado=!pc&&hasV;}});}},
  {v:4,nombre:"Revisiones vigentes al medir cada ejecución",up(P){
    P.ejecuciones.forEach(e=>{if(!e.revs&&e.medidoEn){const t=P.ensayos.find(x=>x.id===e.ensayo); if(t) e.revs={test:t.rev||1,reqs:Object.fromEntries(t.verifica.map(r=>{const q=P.requisitos.find(x=>x.id===r); return [r,q?q.rev||1:1];}))};}});}},
  {v:5,nombre:"Actividades de verificación: tipo y plantillas de análisis, inspección y demostración",up(P){
    P.ensayos.forEach(t=>{if(!t.tipo) t.tipo="ensayo"; if(!t.criterios) t.criterios=[];});
    P.plantillas=P.plantillas||{}; const def=plantillasActividad(); Object.keys(def).forEach(k=>{if(!P.plantillas[k]) P.plantillas[k]=def[k];});}},
  {v:6,nombre:"Campañas de ensayo",up(P){
    if(!Array.isArray(P.campanas)) P.campanas=[];}},
  {v:7,nombre:"No conformidades",up(P){
    if(!Array.isArray(P.ncs)) P.ncs=[];}},
  {v:8,nombre:"Rol Gestor de claves",up(P){
    P.roles=P.roles||[]; if(!P.roles.some(r=>r.id==="claves")) P.roles.push({id:"claves",nombre:"Gestor de claves",personas:[]});}},
  {v:9,nombre:"Plantillas de checklist con nombre, criterios cualitativos y adjuntos",up(P){
    P.listas=P.listas||[]; (P.ensayos||[]).forEach(t=>{if(!t.adjuntos) t.adjuntos=[];}); (P.ejecuciones||[]).forEach(e=>{if(!e.adjuntos) e.adjuntos=[];});}}
];
/* Aplica a P las migraciones pendientes. Devuelve la versión de partida.
   opts.fresh: proyecto recién creado (no se hace copia de seguridad). */
export function migrateProject(P,opts){
  opts=opts||{};
  const from=typeof P.schema==="number"?P.schema:0;
  if(from>=SCHEMA_VERSION) return from;
  if(!opts.fresh&&(P.requisitos||[]).length+(P.ejecuciones||[]).length>0&&typeof backupBeforeMigration==="function") backupBeforeMigration(P,from);
  P.requisitos=P.requisitos||[]; P.ensayos=P.ensayos||[]; P.ejecuciones=P.ejecuciones||[];
  MIGRACIONES.filter(m=>m.v>from).forEach(m=>m.up(P));
  P.schema=SCHEMA_VERSION;
  return from;
}
export function migrate(opts){return migrateProject(S,opts);}
