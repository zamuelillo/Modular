import { exponer } from './global.js';
import * as __este from './29-tutorial.js';
import {
  MOTOR, // enlace-motor.js
  demo, // 01-demo.js
  C, S, UI, persist, set_S, // 02-estado.js
  execsOf, lastExec, measured, preClosed, validity, // 04-motor.js
  migrateProject, // 05-esquema.js
  clearF, closeSearch, markDirty, // 08-indices.js
  closeDrawer, go, renderAll, // 10-render.js
  markPhase, // 17-detalle.js
  closeDoc, // 21-documentos.js
  toCSV, // 24-matriz.js
  IMP_HEAD, esRevisar, reqCanonRows, // 26-importacion.js
  toast, // 30-cripto.js
  saveFile, set_saveFile, // 35-exportacion.js
} from './vv.js';
exponer(__este);
/* ---------- Tutorial interactivo ----------
   El motor del tutorial es común (motor/interfaz/tutorial.js); V&V aporta los itinerarios (datos: título, texto,
   elemento a resaltar y una comprobación de que se hizo) y el modo práctica: se practica sobre un proyecto de
   ejemplo local que nunca se guarda ni se sincroniza. TUT es el estado del modo práctica. */
export var TUT={on:false,realS:null,realSel:null,realTab:null,base:{},saved:[]};
export const TUT_KEY="vertice-tutorial";
export const tutProg=()=>{try{return JSON.parse(localStorage.getItem(TUT_KEY)||"{}");}catch(e){return {};}};
export const tutSaveProg=p=>{try{localStorage.setItem(TUT_KEY,JSON.stringify(p));}catch(e){}};
export const tsel=k=>UI.sel&&UI.sel.kind===k?UI.sel.id:null;
export const tlast=id=>lastExec(id);
/* target: selector CSS, opcionalmente con texto que debe contener el elemento */
export const TUT_ITIN=[
 {id:"basico",titulo:"Primeros pasos",min:3,desc:"Indicadores, Vista V, fichas, propagación y buscador.",pasos:[
  {t:"Bienvenido a Vértice",x:"Vas a practicar en un proyecto de ejemplo (un dron, UAV-X1). Nada de lo que hagas aquí se guarda ni afecta a tus proyectos. Sigue cada paso: cuando lo completes, se activará «Siguiente»."},
  {t:"Indicadores",x:"Arriba tienes el estado global del proyecto. Pulsa «Requisitos verificados» para desplegar su resumen.",sel:".kpi",txt:"Requisitos verificados",ok:()=>UI.kpi==="ver"},
  {t:"Vista V",x:"Cierra el resumen. En Trazabilidad › Vista V, a la izquierda están los requisitos por nivel y a la derecha las actividades que los verifican. Los colores muestran su estado.",sel:"#main svg.v",pre:()=>{UI.kpi=null; go("vista-v");},ok:()=>UI.tab==="vista-v"},
  {t:"Abre un requisito en rojo",x:"Pulsa en la V un requisito con borde rojo (por ejemplo C-04 o SS-03).",sel:"#main svg.v",ok:()=>{const r=tsel("req"); return !!r&&C.reqEff[r]==="rojo";}},
  {t:"La ficha explica el porqué",x:"La ficha indica la causa del rojo: qué actividad falló y cómo se propaga hacia los requisitos de nivel superior. Desplázate por ella y pulsa «Siguiente».",sel:"#drawerRoot aside"},
  {t:"Mapa de salud",x:"Cierra la ficha y abre Trazabilidad › Mapa de salud: el mismo estado, agrupado por subsistemas.",sel:"nav.tabs",txt:"Mapa de salud",ok:()=>UI.tab==="salud"},
  {t:"Un subsistema en rojo",x:"Pulsa un subsistema en rojo (por ejemplo Autopiloto). Un fallo en un requisito de criticidad alta lo pone en rojo y sube hasta el sistema completo.",sel:"#main",ok:()=>{const s=tsel("ss"); return !!s&&C.ssEff[s]==="rojo";}},
  {t:"Buscador",x:"Pulsa «Buscar» (o Ctrl K) y escribe «SYS»: encuentras requisitos, actividades, no conformidades, campañas y ejecuciones.",sel:"header .btn",txt:"Buscar",pre:()=>closeDrawer(),ok:()=>!!UI.search},
  {t:"¡Listo!",x:"Ya sabes leer el estado del proyecto. Sigue con «Ejecutar y firmar» para registrar evidencias."}]},
 {id:"ejecutar",titulo:"Ejecutar y firmar",min:5,desc:"Registrar una ejecución, checklist, medidas, documento final y firmas.",pasos:[
  {t:"Abre una actividad",x:"Ve a Ejecución › Actividades y abre U-06 «Impedancia de celdas», que aún no se ha ejecutado.",sel:"nav.tabs",txt:"Ejecución",pre:()=>{closeSearch&&UI.search&&closeSearch();},ok:()=>tsel("test")==="U-06"},
  {t:"Registra la ejecución",x:"Pulsa «Registrar nueva ejecución», revisa los datos (fecha, banco, versión, campaña) y guarda.",sel:"#drawerRoot aside",ok:()=>execsOf("U-06").length>0},
  {t:"1 · Preparación",x:"El checklist va por fases, y cada fase (y el checklist entero) se pliega pulsando su título. El estado de cada punto se elige en su desplegable (o con las teclas 1 a 4). Cierra la preparación: pulsa «Marcar pendientes como OK» en el paso 1. Hasta entonces no se pueden registrar medidas.",sel:"#drawerRoot .stepb",txt:"Preparación",ok:()=>{const e=tlast("U-06"); return !!e&&preClosed(e);}},
  {t:"2 · Medidas",x:"Introduce el valor medido de cada criterio (prueba con uno cercano al objetivo) y pulsa «Guardar medidas». El resultado se evalúa contra objetivo, aceptable y límite.",sel:"#drawerRoot .stepb",txt:"Ejecución y medidas",ok:()=>{const e=tlast("U-06"); return !!e&&measured(e);}},
  {t:"3 · Cierre",x:"Cierra los puntos del paso 3. Los que tienen sublista (▸) se despliegan y se verifican punto a punto; el punto se cierra solo al completar sus subpuntos. Con el checklist completo, la ejecución es una evidencia válida y el requisito cambia de color.",sel:"#drawerRoot .stepb",txt:"Cierre",act:["Completar los subpuntos por mí",()=>{const e=tlast("U-06"); if(!e) return; markPhase(e.id,"post"); e.checklist.filter(i=>i.fase==="post"&&i.sub&&i.sub.length).forEach(i=>{i.sub.forEach(x=>{if(x.estado==="pend") x.estado="ok";}); i.estado="ok";}); persist(); renderAll();}],ok:()=>{const e=tlast("U-06"); return !!e&&validity(e)==="OK";}},
  {t:"Añade un paso",x:"Si durante la ejecución hace falta comprobar algo más, pulsa «+ Añadir paso» en una fase (o «+ subtarea» en un punto). Queda solo en esta ejecución, salvo que marques «Añadir también a la checklist del entorno»: entonces pasa a la plantilla para las próximas.",sel:"#drawerRoot .addstep",ok:()=>{const e=tlast("U-06"); return !!e&&e.checklist.some(i=>i.extra||(i.sub||[]).some(x=>x.extra));}},
  {t:"Documento final",x:"Pulsa «Generar documento final»: un único informe con portada, índice, medidas, checklist y hoja de firmas. Puedes descargarlo en PDF o Word.",sel:"#drawerRoot .btn",txt:"documento final",ok:()=>{const e=tlast("U-06"); return !!e&&!!e.informe;}},
  {t:"Firmas electrónicas",x:"Cierra el documento. Al final de la ficha están los roles que deben firmar. Cada persona firma con su clave (pestaña Calidad › Firmantes) y, con todas las firmas, la ejecución queda cerrada y bloqueada. Solo el Chief Engineer puede reabrirla, con firma.",sel:"#drawerRoot .sec",txt:"Firmas",pre:()=>{if(UI.doc) closeDoc();}},
  {t:"¡Listo!",x:"Has registrado una evidencia completa. Sigue con «No conformidades» para gestionar un fallo."}]},
 {id:"nc",titulo:"No conformidades",min:4,desc:"Abrir una NC desde un fallo, ver su efecto y decidir la disposición.",pasos:[
  {t:"Una actividad con fallo",x:"Abre U-04 «Temporización del autopiloto» (Ejecución › Actividades): su última ejecución falló.",sel:"nav.tabs",txt:"Ejecución",ok:()=>tsel("test")==="U-04"},
  {t:"Abre la no conformidad",x:"Al final de la ficha, pulsa «Abrir no conformidad desde esta ejecución». Se rellena sola con los criterios incumplidos, los requisitos y los subsistemas.",sel:"#drawerRoot .btn",txt:"Abrir no conformidad",pre:()=>{TUT.base.nc=(S.ncs||[]).length;},ok:()=>(S.ncs||[]).length>TUT.base.nc},
  {t:"Nivel: cuánto restringe",x:"Como viene de un fallo, se propone «Bloqueante»: sus requisitos quedan en rojo hasta que se cierre con firma, aunque un re-ensayo salga bien. Rebajar el nivel exige firma.",sel:"#drawerRoot .sec",txt:"Descripción y nivel"},
  {t:"Causa y disposición",x:"Escribe una causa raíz y elige la disposición «Corregir y re-verificar».",sel:"#drawerRoot .sec",txt:"Análisis y disposición",ok:()=>{const n=(S.ncs||[])[(S.ncs||[]).length-1]; return !!n&&!!String(n.causa||"").trim()&&n.disposicion==="corregir";}},
  {t:"Efecto en los requisitos",x:"Cierra la ficha y ve a Trazabilidad › Requisitos: junto al estado verás «Bloqueado por NC-…».",sel:"nav.tabs",txt:"Trazabilidad",ok:()=>UI.tab==="requisitos"&&!UI.sel},
  {t:"Cierre con firma",x:"Para cerrar hace falta una ejecución posterior, válida, con resultado OK y firmada, enlazada en la NC. El cierre lo firma el Chief Engineer o Calidad. Una concesión («usar tal cual») solo es posible en NC degradantes y la firma siempre el Chief Engineer."},
  {t:"¡Listo!",x:"Todas las NC están en Calidad › No conformidades, con su informe en PDF o Word y exportación a CSV."}]},
 {id:"importar",titulo:"Importar requisitos",min:3,desc:"CSV propio, diferencias y requisitos retirados.",pasos:[
  {t:"Datos",x:"Ve a Configuración › Datos, a la sección «Importar requisitos (CSV)».",sel:"nav.tabs",txt:"Configuración",ok:()=>UI.tab==="datos"},
  {t:"Un CSV de ejemplo",x:"Pulsa «Rellenar CSV de ejemplo»: se carga la lista actual con un requisito modificado, uno nuevo y dos que ya no vienen.",sel:"#imp-in",act:["Rellenar CSV de ejemplo",()=>{const rows=reqCanonRows(); rows[0][1]+=" (actualizado)"; const keep=rows.slice(0,-2); keep.push(["S-99","El sistema debe registrar la telemetría completa de cada vuelo",rows.find(r=>r[2]==="S")?"S":rows[0][2],rows[0][3],"","Media","D","",""]); UI.impTxt=toCSV(IMP_HEAD,keep).replace(/^﻿/,""); renderAll();}],ok:()=>!!String(UI.impTxt||"").trim()},
  {t:"Valida y revisa",x:"Pulsa «Validar y ver diferencias». Nada se aplica hasta que lo confirmes: verás nuevos, modificados y ausentes.",sel:"#main .btn",txt:"Validar y ver diferencias",ok:()=>UI.modal==="importar"},
  {t:"Aplica",x:"Pulsa «Aplicar importación». Los modificados suben de revisión y sus evidencias quedan pendientes de re-verificación. Los ausentes pasan a «Retirado · revisar».",sel:"#modalRoot .btn",txt:"Aplicar",ok:()=>!!(UI.imp&&UI.imp.res)},
  {t:"Decide los retirados",x:"Cierra el diálogo y ve a Trazabilidad › Requisitos. En el aviso ámbar, reincorpora o confirma la retirada de alguno.",sel:"#main .note.h-ambar",pre:()=>{TUT.base.rev=S.requisitos.filter(esRevisar).length;},ok:()=>S.requisitos.filter(esRevisar).length<TUT.base.rev},
  {t:"¡Listo!",x:"Un requisito retirado sale de la cobertura pero conserva su historial y sus evidencias. Si vuelve en otro CSV, se reincorpora solo."}]},
 {id:"conectado",titulo:"Proyecto conectado",min:3,desc:"Vínculo con Requisitos, MoV y MOC, mensajes y usuarios y roles.",pasos:[
  {t:"Vínculo con Requisitos",x:"En un proyecto real, el chip «Vincular con Requisitos» de la cabecera conecta este proyecto de V&V con el del perfil Requisitos (la misma carpeta de proyecto). Los requisitos pasan a venir de allí y las asignaciones se comparten. En este modo práctica no se vincula nada.",sel:"#vincst"},
  {t:"MoV y MOC",x:"Ve a Trazabilidad › Requisitos. Con el proyecto vinculado, cada requisito muestra el MoV y el MOC de sus planes VV, y puedes filtrar por ellos con estos desplegables.",sel:"#f-mov",ok:()=>UI.tab==="requisitos"},
  {t:"Crear actividad desde un plan VV",x:"En la ficha de un requisito vinculado, cada plan VV tiene «Crear actividad»: rellena tipo, nombre, criterios y MOC, y al guardar queda asignada a ese plan.",sel:"nav.tabs"},
  {t:"Mensajes",x:"Con el proyecto vinculado, el sobre ✉ aparece a la izquierda de «Tutorial». Lo que escribe Requisitos es novedad para todos los usuarios de V&V (y al revés) hasta que alguien con rol lo marca como leído, responde o comenta. Las peticiones de verificación se atienden desde ahí o desde la bandeja.",sel:'header .btn[data-accion="openModal(\'tutorial\')"]'},
  {t:"Usuarios y roles",x:"Los usuarios y sus roles son los mismos en Requisitos y en V&V (página «Usuarios y roles»). Cada módulo tiene los mismos roles (Administrador, Responsable, Técnico y Revisor), que asigna su administrador desde la pantalla inicial; las funciones de ensayo (Chief Engineer, Piloto, Calidad…) indican quién firma cada paso. Un superusuario lo controla todo. Quien no tiene rol en V&V lo ve en solo lectura y puede comentar. En el escritorio, tu usuario es tu cuenta de Windows.",sel:"#vincst"},
  {t:"¡Listo!",x:"Para probarlo de verdad, sal del tutorial, pulsa «Vincular con Requisitos» y abre el perfil Requisitos en otra pestaña."}]},
 {id:"tierra",titulo:"Segmento tierra",min:3,desc:"Tipos de equipo, equipos, configuraciones de lanzamiento y su uso en una ejecución.",pasos:[
  {t:"Segmento tierra",x:"Ve a Configuración › Segmento tierra.",sel:"nav.tabs",txt:"Configuración",ok:()=>UI.tab==="tierra"},
  {t:"Carga el ejemplo",x:"Pulsa «Cargar ejemplo»: una catapulta neumática, boosters laterales y ventral, una GCS y tres configuraciones de lanzamiento.",sel:"#main .btn",txt:"Cargar ejemplo",ok:()=>!!(S.tierra&&S.tierra.lanzamientos.length)},
  {t:"Tipos y campos",x:"Cada tipo de equipo tiene los campos que definas (texto, número con unidad, lista o ángulo) y un uso: catapulta, booster u otro. Despliega «Booster»: su tipología (axial, lateral, inferior) y su ángulo de inclinación son campos configurables.",sel:"#main details.tplcard",txt:"Booster"},
  {t:"Configuraciones de lanzamiento",x:"Más abajo, cada configuración combina una catapulta con boosters, con su orden y retardo de encendido. LCH-C enciende primero el lateral y 400 ms después el ventral.",sel:"#main .panel",txt:"Configuraciones de lanzamiento"},
  {t:"Úsala en una ejecución",x:"Abre U-06 (Ejecución › Actividades), registra una ejecución si no la tiene y elige «LCH-B» en «Configuración de lanzamiento». Se copia en la ejecución y sale en el registro de configuración del informe.",sel:"nav.tabs",txt:"Ejecución",ok:()=>S.ejecuciones.some(e=>e.lanzamiento)},
  {t:"¡Listo!",x:"Si después cambias la configuración en Segmento tierra, la ejecución avisa de que puede necesitar re-verificación."}]},
 {id:"exportar",titulo:"Exportar evidencias",min:3,desc:"Excel de resultados, informe de una ejecución y ZIP de una campaña.",pasos:[
  {t:"Excel de resultados",x:"Ve a Trazabilidad › Matriz y pulsa «Excel de resultados completo»: matriz, requisitos, actividades, ejecuciones, medidas, firmas, campañas y NC.",sel:"#main .btn",txt:"Excel de resultados completo",pre:()=>{TUT.base.sv=TUT.saved.length;},ok:()=>TUT.saved.slice(TUT.base.sv).some(f=>/^Resultados-/.test(f))},
  {t:"Informe de una ejecución",x:"Abre SYS-05 (Ejecución › Actividades) y, en la sección de firmas, pulsa «Descargar informe en PDF» o «en Word».",sel:"nav.tabs",txt:"Ejecución",ok:()=>TUT.saved.some(f=>/^INF-SYS-05/.test(f))},
  {t:"Campañas",x:"Cierra la ficha y ve a Configuración › Proyecto, campañas y aeronaves. Despliega una campaña y pulsa «ZIP de evidencias».",sel:"nav.tabs",txt:"Configuración",ok:()=>UI.modal==="paquete"},
  {t:"Genera el paquete",x:"Revisa los filtros y lo que se incluye, y pulsa «Generar ZIP». Lleva informes, paquetes de verificación, Excel y un manifiesto con la huella SHA-256 de cada fichero.",sel:"#modalRoot .btn",txt:"Generar ZIP",ok:()=>TUT.saved.some(f=>/^Evidencias-/.test(f))},
  {t:"¡Listo!",x:"Ya conoces las exportaciones. Puedes repetir cualquier itinerario cuando quieras desde el botón «Tutorial»."}]}
];
export let TUTM=null;
export function tutMotor(){ if(TUTM) return TUTM;
  TUTM=MOTOR.crearTutorial({modulo:"V&V",intro:"Practica sobre un proyecto de ejemplo: nada de lo que hagas se guarda ni afecta a tus proyectos. Puedes salir en cualquier momento.",
    itinerarios:TUT_ITIN,clave:TUT_KEY,practica:{entrar:tutEntrar,salir:tutSalir},alEntrarPaso:()=>renderAll()});
  return TUTM; }
export function vvTutorial(){ const t=tutMotor(); if(t) t.abrirLista(); }
export function tutStart(id){ const t=tutMotor(); if(t) t.empezar(id); }
export function tutPaint(){ if(TUTM) TUTM.repintar(); }
/* Modo práctica: al empezar se sustituye el proyecto por uno de ejemplo; al salir se recupera el real. */
export function tutEntrar(){
  TUT.realS=S; TUT.realSel=UI.sel; TUT.realTab=UI.tab;
  const P=demo(); P.id="__tutorial"; P._tut=true; migrateProject(P,{fresh:true}); set_S(P); markDirty();
  Object.assign(TUT,{on:true,base:{},saved:[]}); document.body.classList.add("tutmode");
  UI.modal=null; UI.sel=null; UI.doc=null; UI.kpi=null; UI.f&&clearF&&Object.keys(UI.f).forEach(k=>UI.f[k]=""); go("vista-v");
}
export function tutSalir(fin,it){
  TUT.on=false; document.body.classList.remove("tutmode");
  if(TUT.realS){set_S(TUT.realS); TUT.realS=null; markDirty();} UI.sel=null; UI.doc=null; UI.modal=null; UI.imp=null; UI.impTxt="";
  if(UI.search) closeSearch(); go(TUT.realTab||"vista-v"); if(fin) toast(`Itinerario «${it.titulo}» completado.`);
}
/* Protecciones del modo práctica */
export const _tutSave=saveFile; set_saveFile(async function(name,data){if(TUT.on) TUT.saved.push(name); return _tutSave(name,data);});

