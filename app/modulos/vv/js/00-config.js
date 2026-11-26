"use strict";
const SKEY = "vv-trazabilidad-demo-v1";
const TAB_GROUPS = [
  ["traz","Trazabilidad",[["vista-v","Vista V"],["salud","Mapa de salud"],["requisitos","Requisitos"],["matriz","Matriz"],["tendencias","Tendencias"]]],
  ["ejec","Ejecución",[["ensayos","Actividades"],["checklists","Checklists"]]],
  ["cal","Calidad",[["nc","No conformidades"],["firmantes","Firmantes"],["auditoria","Auditoría"]]],
  ["conf","Configuración",[["proyecto","Proyecto, campañas y aeronaves"],["parametros","Parámetros"],["tierra","Segmento tierra"],["roles","Roles y responsables"],["datos","Datos"]]]];
const TABS = TAB_GROUPS.flatMap(g=>g[2]);
const groupOf=k=>(TAB_GROUPS.find(g=>g[2].some(t=>t[0]===k))||TAB_GROUPS[0]);
const DEF_NIVELES=[{req:"N",reqNombre:"Necesidad de usuario",test:"VAL",testNombre:"Validación"},{req:"S",reqNombre:"Sistema",test:"SYS",testNombre:"Sistema"},{req:"SS",reqNombre:"Subsistema",test:"I",testNombre:"Integración"},{req:"C",reqNombre:"Componente",test:"U",testNombre:"Unitario / componente"}];
const DEF_PARAMS={criticidades:["Alta","Media","Baja"],critRojo:"Alta",cualificada:{niveles:[],entornos:[],crit:[]},reabrirRequiereCalidad:false};
let LVL_REQ={}, LVL_TEST={};
function applyNiveles(){LVL_REQ={}; LVL_TEST={}; (S.niveles||DEF_NIVELES).forEach(n=>{LVL_REQ[n.req]=n.reqNombre; LVL_TEST[n.test]=n.testNombre;});}
const METODO = {T:"Ensayo",A:"Análisis",D:"Demostración",I:"Inspección"};
const TIPO_ACT={ensayo:"Ensayo",analisis:"Análisis",inspeccion:"Inspección",demostracion:"Demostración"};
const TIPO_ABBR={ensayo:"",analisis:"ANÁL",inspeccion:"INSP",demostracion:"DEM"};
const TIPO_PREFIJO={analisis:"AN",inspeccion:"IN",demostracion:"DE"};
const TIPO_PLANTILLA={analisis:"Análisis",inspeccion:"Inspección",demostracion:"Demostración"};
const VEREDICTO={cumple:"Cumple",observaciones:"Cumple con observaciones",no_cumple:"No cumple"};
const VEREDICTO_LVL={cumple:"OK",observaciones:"DESV",no_cumple:"FALLO"};
/* Tipos de actividad que satisfacen cada método de verificación del requisito. */
const METODO_TIPOS={T:["ensayo"],A:["analisis"],I:["inspeccion"],D:["demostracion","ensayo"]};
const tipoOf=t=>(t&&t.tipo)||"ensayo";
/* Una actividad se evalúa por veredicto cuando no es un ensayo y no tiene criterios numéricos. */
const esVeredicto=t=>tipoOf(t)!=="ensayo"&&!((t&&t.criterios)||[]).length;
const FASES = {pre:"Antes del ensayo",dur:"Durante el ensayo",post:"Después del ensayo"};
const TEST_ST = {
  OK:{lbl:"OK",h:"verde",score:100}, DESV:{lbl:"OK con desviación",h:"verde",score:75},
  DEG:{lbl:"Degradado",h:"ambar",score:40}, FALLO:{lbl:"Fallo",h:"rojo",score:0},
  PEND:{lbl:"Pendiente de validación",h:"azul"}, INVAL:{lbl:"Ensayo inválido",h:"azul"},
  BLOQ:{lbl:"Bloqueado",h:"azul"}, CONC:{lbl:"Aceptado con concesión",h:"verde",score:40}, SOSP:{lbl:"Pendiente de re-verificación",h:"azul"}, NOEJEC:{lbl:"No ejecutado",h:"gris"}
};
const HEALTH = {verde:{r:0,lbl:"Verificado"},sincob:{r:1,lbl:"Sin cobertura"},gris:{r:1,lbl:"Sin evidencia"},azul:{r:2,lbl:"Pendiente"},ambar:{r:3,lbl:"Degradado"},rojo:{r:4,lbl:"Fallo"},retirado:{r:0,lbl:"Retirado"}};
const LV_ORDER = ["OK","DESV","DEG","FALLO"];


/* Plantillas de checklist para actividades que no son ensayos. */
function plantillasActividad(){return {
  "Análisis":[
    {id:"cfg",fase:"pre",texto:"Datos de entrada y versión del modelo identificados",ob:true},
    {id:"proc",fase:"pre",texto:"Método de análisis acordado",ob:true},
    {id:"crit",fase:"pre",texto:"Criterio de aceptación definido antes del análisis",ob:true},
    {id:"desv",fase:"dur",texto:"Hipótesis y simplificaciones documentadas",ob:true},
    {id:"eval",fase:"post",texto:"Resultados contrastados con el criterio de aceptación",ob:true},
    {id:"rev",fase:"post",texto:"Revisión independiente realizada",ob:true}],
  "Inspección":[
    {id:"cfg",fase:"pre",texto:"Elemento, número de serie y configuración identificados",ob:true},
    {id:"proc",fase:"pre",texto:"Procedimiento de inspección aprobado",ob:true},
    {id:"cal",fase:"pre",texto:"Instrumentos de medida calibrados",ob:false},
    {id:"crit",fase:"pre",texto:"Criterio de aceptación definido antes de inspeccionar",ob:true},
    {id:"anom",fase:"dur",texto:"Hallazgos registrados con evidencia",ob:true},
    {id:"eval",fase:"post",texto:"Hallazgos evaluados contra el criterio",ob:true},
    {id:"rev",fase:"post",texto:"Revisión independiente realizada",ob:true}],
  "Demostración":[
    {id:"cfg",fase:"pre",texto:"Configuración del sistema demostrado registrada",ob:true},
    {id:"proc",fase:"pre",texto:"Guion de demostración aprobado",ob:true},
    {id:"crit",fase:"pre",texto:"Criterio de éxito definido antes de demostrar",ob:true},
    {id:"desv",fase:"dur",texto:"Desviaciones del guion registradas",ob:true},
    {id:"anom",fase:"dur",texto:"Anomalías registradas con marca de tiempo",ob:true},
    {id:"eval",fase:"post",texto:"Resultado evaluado contra el criterio",ob:true},
    {id:"rev",fase:"post",texto:"Revisión independiente realizada",ob:true},
    {id:"debr",fase:"post",texto:"Debriefing documentado",ob:false}]};}
