import { exponer } from './global.js';
import * as __este from './01-demo.js';
import {
  plantillasActividad, // 00-config.js
} from './vv.js';
exponer(__este);
/* ---------- Datos de ejemplo ---------- */
export function demo(){
  const plantillas = {
    SIL:[
      {id:"cfg",fase:"pre",texto:"Versión de SW y del entorno de simulación registrada",ob:true},
      {id:"mod",fase:"pre",texto:"Modelos de simulación en versión validada",ob:true},
      {id:"crit",fase:"pre",texto:"Criterios de éxito congelados antes del ensayo",ob:true},
      {id:"desv",fase:"dur",texto:"Desviaciones del procedimiento registradas",ob:true},
      {id:"reg",fase:"post",texto:"Registros completos y sin huecos",ob:true},
      {id:"eval",fase:"post",texto:"Evaluación contra umbrales documentada",ob:true},
      {id:"rev",fase:"post",texto:"Revisión independiente realizada",ob:true}],
    HIL:[
      {id:"cfg",fase:"pre",texto:"Configuración HW/SW del banco HIL registrada",ob:true},
      {id:"mod",fase:"pre",texto:"Modelo de planta HIL en versión validada",ob:true},
      {id:"proc",fase:"pre",texto:"Procedimiento de ensayo aprobado",ob:true},
      {id:"crit",fase:"pre",texto:"Criterios de éxito congelados antes del ensayo",ob:true},
      {id:"io",fase:"pre",texto:"Interfaces I/O verificadas (loopback)",ob:false},
      {id:"desv",fase:"dur",texto:"Desviaciones del procedimiento registradas",ob:true},
      {id:"anom",fase:"dur",texto:"Anomalías registradas con marca de tiempo",ob:true},
      {id:"reg",fase:"post",texto:"Registros completos y sin huecos",ob:true},
      {id:"eval",fase:"post",texto:"Evaluación contra umbrales documentada",ob:true},
      {id:"rev",fase:"post",texto:"Revisión independiente realizada",ob:true},
      {id:"nc",fase:"post",texto:"No conformidades dadas de alta",ob:false}],
    Banco:[
      {id:"cfg",fase:"pre",texto:"Configuración del elemento bajo ensayo registrada",ob:true},
      {id:"cal",fase:"pre",texto:"Calibración de la instrumentación vigente",ob:true},
      {id:"proc",fase:"pre",texto:"Procedimiento de ensayo aprobado",ob:true},
      {id:"crit",fase:"pre",texto:"Criterios de éxito congelados antes del ensayo",ob:true},
      {id:"amb",fase:"pre",texto:"Condiciones ambientales dentro de rango",ob:false},
      {id:"desv",fase:"dur",texto:"Desviaciones del procedimiento registradas",ob:true},
      {id:"anom",fase:"dur",texto:"Anomalías registradas con marca de tiempo",ob:true},
      {id:"reg",fase:"post",texto:"Registros completos y sin huecos",ob:true},
      {id:"eval",fase:"post",texto:"Evaluación contra umbrales documentada",ob:true},
      {id:"rev",fase:"post",texto:"Revisión independiente realizada",ob:true}],
    Vuelo:[
      {id:"cfg",fase:"pre",texto:"Configuración del prototipo y versión de SW registradas",ob:true},
      {id:"perm",fase:"pre",texto:"Permiso de vuelo y NOTAM vigentes",ob:true},
      {id:"brief",fase:"pre",texto:"Briefing de seguridad realizado",ob:true},
      {id:"prev",fase:"pre",texto:"Inspección prevuelo firmada",ob:true},
      {id:"met",fase:"pre",texto:"Meteorología dentro de la envolvente",ob:true},
      {id:"proc",fase:"pre",texto:"Tarjetas de ensayo aprobadas",ob:true},
      {id:"crit",fase:"pre",texto:"Criterios de éxito congelados antes del vuelo",ob:true},
      {id:"desv",fase:"dur",texto:"Desviaciones de las tarjetas registradas",ob:true},
      {id:"anom",fase:"dur",texto:"Anomalías registradas con marca de tiempo",ob:true},
      {id:"tlm",fase:"dur",texto:"Telemetría grabada a bordo y en tierra",ob:true},
      {id:"reg",fase:"post",texto:"Registros completos y sin huecos",ob:true},
      {id:"eval",fase:"post",texto:"Evaluación contra umbrales documentada",ob:true},
      {id:"rev",fase:"post",texto:"Revisión independiente realizada",ob:true},
      {id:"debr",fase:"post",texto:"Debriefing documentado",ob:false}]
  };
  const subsistemas = [
    ["UAV","UAV-X1 (sistema completo)",null],
    ["PROP","Propulsión","UAV"],["PROP-MOT","Motores","PROP"],["PROP-ESC","Variadores (ESC)","PROP"],
    ["GNC","Guiado, navegación y control","UAV"],["GNC-IMU","IMU","GNC"],["GNC-GNSS","Receptor GNSS","GNC"],["GNC-AP","Autopiloto (SW)","GNC"],
    ["EPS","Potencia eléctrica","UAV"],["EPS-BAT","Batería","EPS"],["EPS-PDU","Distribución (PDU)","EPS"],
    ["COM","Comunicaciones","UAV"],["COM-DL","Datalink C2","COM"],
    ["EST","Estructura","UAV"],["EST-FUS","Fuselaje y ala","EST"],
    ["PL","Carga útil","UAV"],["PL-EO","Cámara EO/IR","PL"]
  ].map(([id,nombre,padre])=>({id,nombre,padre}));
  const requisitos = [
    ["N-01","N","Realizar misiones de inspección de 45 min","UAV","Alta","T",null],
    ["N-02","N","Operar con seguridad y volver de forma autónoma si se pierde el enlace","UAV","Alta","D",null],
    ["N-03","N","Transmitir vídeo en tiempo real a la estación de tierra","UAV","Media","D",null],
    ["S-01","S","Autonomía ≥ 45 min con 2 kg de carga útil","UAV","Alta","T","N-01"],
    ["S-02","S","Error de seguimiento de trayectoria ≤ 2 m (CEP95)","GNC","Alta","T","N-01"],
    ["S-03","S","Retorno a casa en ≤ 3 s tras pérdida del enlace C2","GNC","Alta","T","N-02"],
    ["S-04","S","Alcance del enlace C2 ≥ 10 km con visión directa","COM","Alta","T","N-02"],
    ["S-05","S","Latencia de vídeo extremo a extremo ≤ 250 ms","PL","Media","T","N-03"],
    ["SS-01","SS","Relación empuje/peso al despegue ≥ 2,2","PROP","Alta","T","S-01"],
    ["SS-02","SS","Energía útil de la batería ≥ 900 Wh","EPS","Alta","T","S-01"],
    ["SS-03","SS","Lazo de actitud estable con margen de fase ≥ 45°","GNC","Alta","A","S-02"],
    ["SS-04","SS","Detección de pérdida de enlace en ≤ 1 s","COM","Alta","T","S-03"],
    ["SS-05","SS","Deriva de navegación sin GNSS ≤ 1 m/min","GNC","Media","T","S-02"],
    ["SS-06","SS","Codificación de vídeo 1080p a 30 fps","PL","Media","T","S-05"],
    ["C-01","C","Temperatura de bobinado del motor ≤ 120 °C en continuo","PROP-MOT","Alta","T","SS-01"],
    ["C-02","C","Respuesta del ESC a la consigna ≤ 5 ms","PROP-ESC","Media","T","SS-01"],
    ["C-03","C","Ruido del giróscopo ≤ 0,01 °/s/√Hz","GNC-IMU","Media","T","SS-03"],
    ["C-04","C","Ciclo del autopiloto a 400 Hz sin overruns","GNC-AP","Alta","T","SS-03"],
    ["C-05","C","Potencia de salida de radio ≥ 30 dBm","COM-DL","Media","T","SS-04"],
    ["C-06","C","Resistencia interna de celda ≤ 3 mΩ","EPS-BAT","Media","T","SS-02"],
    ["C-07","C","Masa estructural del fuselaje ≤ 3,2 kg","EST-FUS","Media","I","S-01"]
  ].map(([id,nivel,texto,ss,crit,metodo,padre])=>({id,nivel,texto,ss,crit,metodo,padre}));
  const c=(id,nombre,unidad,dir,obj,acc,lim)=>({id,nombre,unidad,dir,obj,acc,lim});
  const ensayos = [
    ["U-01","U","Ensayo térmico del motor","Banco",["C-01"],["PROP-MOT"],[c("c1","Temperatura de bobinado","°C","<=",110,120,130)]],
    ["U-02","U","Respuesta dinámica del ESC","Banco",["C-02"],["PROP-ESC"],[c("c1","Tiempo de respuesta","ms","<=",4,5,7)]],
    ["U-03","U","Caracterización Allan de la IMU","Banco",["C-03"],["GNC-IMU"],[c("c1","Densidad de ruido","°/s/√Hz","<=",0.008,0.01,0.012)]],
    ["U-04","U","Temporización del autopiloto","SIL",["C-04"],["GNC-AP"],[c("c1","Overruns en 10 min","n","<=",0,0,5),c("c2","Carga de CPU","%","<=",70,80,90)]],
    ["U-05","U","Potencia RF en cámara anecoica","Banco",["C-05"],["COM-DL"],[c("c1","Potencia de salida","dBm",">=",31,30,28)]],
    ["U-06","U","Impedancia de celdas","Banco",["C-06"],["EPS-BAT"],[c("c1","Resistencia interna","mΩ","<=",2.5,3,3.5)]],
    ["I-01","I","Empuje del grupo propulsor","Banco",["SS-01"],["PROP"],[c("c1","Relación empuje/peso","—",">=",2.4,2.2,2.0)]],
    ["I-02","I","Descarga con perfil de misión","Banco",["SS-02"],["EPS"],[c("c1","Energía útil","Wh",">=",950,900,850)]],
    ["I-03","I","Respuesta en frecuencia del lazo de actitud","HIL",["SS-03"],["GNC","GNC-AP"],[c("c1","Margen de fase","°",">=",50,45,40),c("c2","Margen de ganancia","dB",">=",8,6,4)]],
    ["I-04","I","Inyección de pérdida de enlace","HIL",["SS-04"],["COM","GNC-AP"],[c("c1","Tiempo de detección","s","<=",0.8,1.0,1.5)]],
    ["I-05","I","Navegación con GNSS denegado","HIL",["SS-05"],["GNC-IMU","GNC-GNSS"],[c("c1","Deriva horizontal","m/min","<=",0.8,1,1.5)]],
    ["I-06","I","Codificador de vídeo","Banco",["SS-06"],["PL-EO"],[c("c1","Tasa de imagen","fps",">=",30,29,25)]],
    ["SYS-01","SYS","Vuelo de resistencia con 2 kg","Vuelo",["S-01"],["UAV","EPS","PROP"],[c("c1","Autonomía","min",">=",48,45,42)]],
    ["SYS-02","SYS","Seguimiento de trayectoria en HIL completo","HIL",["S-02"],["GNC"],[c("c1","Error CEP95","m","<=",1.5,2,3)]],
    ["SYS-03","SYS","Retorno a casa tras corte de C2 en vuelo","Vuelo",["S-03"],["GNC","COM"],[c("c1","Tiempo hasta iniciar el retorno","s","<=",2.5,3,4)]],
    ["SYS-04","SYS","Alcance del enlace en vuelo","Vuelo",["S-04"],["COM-DL"],[c("c1","Alcance","km",">=",11,10,8)]],
    ["SYS-05","SYS","Latencia de vídeo extremo a extremo","HIL",["S-05"],["PL","COM"],[c("c1","Latencia","ms","<=",200,250,300)]],
    ["VAL-01","VAL","Misión representativa de inspección","Vuelo",["N-01","N-03"],["UAV"],[c("c1","Duración de misión","min",">=",45,45,40),c("c2","Vídeo útil recibido","%",">=",95,90,80)]],
    ["VAL-02","VAL","Demostración de seguridad operacional","Vuelo",["N-02"],["UAV"],[c("c1","Retornos correctos","%",">=",100,100,90)]]
  ].map(([id,nivel,nombre,entorno,verifica,subsistemas,criterios])=>({id,nivel,nombre,entorno,verifica,subsistemas,criterios}));
  ensayos.push({id:"AN-01",nivel:"I",nombre:"Análisis de estabilidad del lazo de actitud",entorno:"Análisis",tipo:"analisis",verifica:["SS-03"],subsistemas:["GNC","GNC-AP"],criterios:[]});
  Object.assign(plantillas,plantillasActividad());
  const tById = Object.fromEntries(ensayos.map(t=>[t.id,t]));
  let n=0;
  const E=(ensayo,fecha,hw,sw,operador,valores,over={},bloqueado=false,motivo="")=>{
    const t=tById[ensayo];
    const checklist = plantillas[t.entorno].map(it=>{
      const o=over[it.id]; return {...it,estado:o?o[0]:"ok",nota:o?o[1]:""};
    });
    return {id:"E"+(++n),ensayo,fecha,hw,sw,operador,valores,checklist,bloqueado,motivo};
  };
  const ejecuciones = [
    E("U-01","2026-10-14","MOT-B rev2","—","L. Prieto",{c1:104}),
    E("U-02","2026-10-15","ESC v3","FW 2.0","L. Prieto",{c1:3.6}),
    E("U-03","2026-10-16","IMU-A","FW 1.1","M. Ortega",{c1:0.0094}),
    E("U-04","2026-10-20","—","AP 1.3.0","M. Ortega",{c1:0,c2:68}),
    E("U-04","2026-11-10","—","AP 1.4.0","M. Ortega",{c1:12,c2:87}),
    E("U-05","2026-11-06","DL-900","FW 4.2","R. Gil",{c1:31.4},{rev:["pend",""]}),
    E("I-01","2026-10-22","PROP-ASSY 2","ESC FW 2.0","L. Prieto",{c1:2.45}),
    E("I-02","2026-10-28","PACK 6S4P","BMS 1.2","A. Vidal",{c1:872}),
    E("I-03","2026-11-04","HIL-RIG 1","AP 1.4.0","M. Ortega",{c1:38,c2:5.1},{mod:["ko","Modelo de planta v2.1 sin validar tras el cambio de inercias"]}),
    E("I-04","2026-11-05","HIL-RIG 1","AP 1.4.0","M. Ortega",{c1:0.62}),
    E("I-05","2026-11-07","HIL-RIG 1","AP 1.4.0","M. Ortega",{},{reg:["pend",""],eval:["pend",""],rev:["pend",""]},true,"Simulador GNSS fuera de servicio"),
    E("I-06","2026-10-30","EO-200","ENC 3.1","R. Gil",{c1:30}),
    E("SYS-02","2026-11-08","HIL-RIG 1","AP 1.4.0","M. Ortega",{c1:1.8}),
    E("SYS-03","2026-11-11","P2-01","AP 1.4.0","Equipo de vuelo",{c1:2.1}),
    E("SYS-04","2026-10-24","P2-01","AP 1.3.0","Equipo de vuelo",{c1:10.6}),
    E("SYS-04","2026-11-11","P2-01","AP 1.4.0","Equipo de vuelo",{c1:8.6}),
    E("SYS-05","2026-11-09","HIL-RIG 1","ENC 3.1","R. Gil",{c1:215}),
    Object.assign(E("AN-01","2026-11-02","Modelo 6DOF v3.2","AP 1.4.0","A. Vidal",{}),{veredicto:"cumple",conclusion:"Margen de fase de 52° y de ganancia de 8,4 dB en el caso más desfavorable de masa e inercia."})
  ];
  const campanas=[
    {id:"CAM-01",nombre:"Campaña HIL de noviembre",objetivo:"Cerrar la verificación de integración y sistema en banco HIL con AP 1.4.0.",desde:"2026-11-01",hasta:"2026-11-15",aeronaves:[],entornos:["HIL"],estado:"abierta",creada:"2026-10-30T09:00:00Z"},
    {id:"CAM-02",nombre:"Vuelos de validación P2-01",objetivo:"Validar autonomía, retorno y alcance en vuelo real.",desde:"2026-10-20",hasta:"2026-11-30",aeronaves:["P2-01"],entornos:["Vuelo"],estado:"abierta",creada:"2026-10-18T09:00:00Z"}];
  ejecuciones.forEach(e=>{e.campana=e.hw==="P2-01"?"CAM-02":(e.hw==="HIL-RIG 1"&&e.fecha>="2026-11-01")?"CAM-01":"";});
  return {proyecto:{nombre:"UAV-X1",fase:"Prototipo P2"},subsistemas,requisitos,ensayos,plantillas,ejecuciones,campanas};
}

