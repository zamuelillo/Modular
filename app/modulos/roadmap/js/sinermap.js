/* SinerMap (zamuelillo/sinermap) como módulo Roadmap de Vértice: sin costes ni exportación para IA; guarda en la carpeta
   del proyecto con el puente window.ROADMAP (js/app.js). */
'use strict';
/* ==========================================================================
   SinerMap — consolida "Simulador de Sinergia" y "Motor de Estrategia Convergente".
   Cadena única:  Nodo core (ensayo/TRL) ─┐
                  Infraestructura (retraso) ─► Decisión (ruta vs PNR) ─► Sinergia/COTS
                                                     └──────────────► Capacidades · IOC · Coste
   Puente: una ruta puede USAR un nodo compartido (se bloquea si el nodo falla) o
   DESACOPLARLO a COTS (rompe la sinergia y sube la cuota del resto de familias).
   ========================================================================== */

/* ---------- utilidades ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const clone=o=>JSON.parse(JSON.stringify(o));
const fmtNum=(v,d=0)=>Number(v).toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d});
const fmtSign=(v,d=0)=>(v>0.0001?'+':v<-0.0001?'−':'±')+fmtNum(Math.abs(v),d);
const fmtM=v=>fmtNum(v,1)+' M€';
const worse=(c,p)=>c.mayorEsMejor?p<-1e-4:p>1e-4;
const pill=(t,tone)=>`<span class="pill ${tone}">${esc(t)}</span>`;
const D={
  RE:/^\d{4}-\d{2}-\d{2}$/,
  p(s){const[y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d));},
  iso(dt){return dt.toISOString().slice(0,10);},
  add(s,n){const dt=this.p(s),day=dt.getUTCDate();dt.setUTCDate(1);dt.setUTCMonth(dt.getUTCMonth()+n);
    const last=new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+1,0)).getUTCDate();dt.setUTCDate(Math.min(day,last));return this.iso(dt);},
  diff(a,b){return(this.p(b)-this.p(a))/86400000/30.4375;},
  fmt(s){const[y,m,d]=s.split('-');return`${d}/${m}/${y}`;},
  valid(s){return typeof s==='string'&&this.RE.test(s)&&this.iso(this.p(s))===s;}
};

/* ---------- escenario de demostración (ficticio) ---------- */
const SEED={
  meta:{nombre:'Cartera de sistemas no tripulados (escenario ficticio)',fechaSituacion:'2026-11-07',factorIntegracion:0.12,umbralRiesgo:45,margenRiesgo:1,mesesPorTRL:18},
  familias:[
    {id:'F-SQUALL',alias:'SQUALL',nombre:'Familia UAV SQUALL',clase:'UAS táctico MALE',costePlataforma:120,iocBase:'2029-06-30',trlRequerido:6},
    {id:'F-LANZA',alias:'LANZA',nombre:'Familia misil de crucero LANZA',clase:'Misil de crucero stand-off',costePlataforma:180,iocBase:'2030-12-31',trlRequerido:6},
    {id:'F-AVISPA',alias:'AVISPA',nombre:'Familia munición merodeadora AVISPA',clase:'Loitering munition',costePlataforma:60,iocBase:'2028-09-30',trlRequerido:6},
    {id:'F-TEJON',alias:'TEJÓN',nombre:'Familia UGV TEJÓN',clase:'Vehículo terrestre no tripulado',costePlataforma:75,iocBase:'2029-03-31',trlRequerido:6},
    {id:'F-HALCON',alias:'HALCÓN',nombre:'Familia blanco aéreo HALCÓN',clase:'Blanco aéreo de alta velocidad',costePlataforma:45,iocBase:'2028-12-31',trlRequerido:5},
    {id:'F-HALCONX',alias:'HALCÓN-X',nombre:'Programa UCAV HALCÓN-X',clase:'Plataforma de combate no tripulada',costePlataforma:220,iocBase:'2030-06-30',trlRequerido:6}
  ],
  nodos:[
    {id:'N-INS',codigo:'CN-01',nombre:'Core de navegación inercial',dominio:'PNT',descripcion:'IMU FOG + fusión GNSS-denied',trl:6,riesgo:25,costeBase:42,cotsCoste:18,cotsProveedor:'INS táctica COTS (export control)'},
    {id:'N-RDL',codigo:'CN-02',nombre:'Radioenlace táctico',dominio:'C2/COMMS',descripcion:'Datalink SDR LPI/LPD bidireccional',trl:7,riesgo:15,costeBase:35,cotsCoste:14,cotsProveedor:'Datalink COTS comercial'},
    {id:'N-EOIR',codigo:'CN-03',nombre:'Buscador EO/IR multiespectral',dominio:'SENSORES',descripcion:'Seeker IIR + canal visible, ATR embarcado',trl:5,riesgo:40,costeBase:58,cotsCoste:26,cotsProveedor:'Gimbal EO/IR COTS'},
    {id:'N-MC',codigo:'CN-04',nombre:'Computador de misión seguro',dominio:'AVIÓNICA',descripcion:'Arquitectura MILS, particionado DO-178C',trl:6,riesgo:20,costeBase:28,cotsCoste:10,cotsProveedor:'SBC rugerizada COTS'},
    {id:'N-PROP',codigo:'CN-05',nombre:'Turborreactor compacto',dominio:'PROPULSIÓN',descripcion:'Microturbina 1,5 kN, arranque en vuelo',trl:4,riesgo:55,costeBase:64,cotsCoste:31,cotsProveedor:'Microturbina COTS importada'},
    {id:'N-CEW',codigo:'CN-06',nombre:'Suite anti-jamming / C-EW',dominio:'GUERRA ELECTR.',descripcion:'Antena CRPA + detección de spoofing',trl:5,riesgo:35,costeBase:30,cotsCoste:13,cotsProveedor:'CRPA COTS'}
  ],
  dependencias:[
    ['F-SQUALL','N-INS','crítica'],['F-SQUALL','N-RDL','crítica'],['F-SQUALL','N-EOIR','alta'],['F-SQUALL','N-MC','crítica'],['F-SQUALL','N-CEW','media'],
    ['F-LANZA','N-INS','crítica'],['F-LANZA','N-EOIR','crítica'],['F-LANZA','N-MC','crítica'],['F-LANZA','N-PROP','crítica'],['F-LANZA','N-CEW','alta'],
    ['F-AVISPA','N-INS','alta'],['F-AVISPA','N-RDL','crítica'],['F-AVISPA','N-EOIR','crítica'],['F-AVISPA','N-MC','alta'],
    ['F-TEJON','N-INS','alta'],['F-TEJON','N-RDL','crítica'],['F-TEJON','N-MC','crítica'],['F-TEJON','N-CEW','media'],
    ['F-HALCON','N-INS','media'],['F-HALCON','N-RDL','alta'],['F-HALCON','N-PROP','crítica'],
    ['F-HALCONX','N-INS','crítica'],['F-HALCONX','N-RDL','alta'],['F-HALCONX','N-MC','crítica'],['F-HALCONX','N-CEW','alta']
  ].map(([familia,nodo,criticidad])=>({familia,nodo,criticidad})),
  infraestructuras:[
    {id:'INF-SIL',nombre:'Laboratorio SIL/HIL de integración aviónica',ubicacion:'Getafe',fechaDisponible:'2027-01-15',duracionMeses:3,retrasoMeses:0,iocFamilias:[]},
    {id:'INF-BAN',nombre:'Banco de ensayos de motor (altitud simulada)',ubicacion:'Torrejón de Ardoz',fechaDisponible:'2027-01-01',duracionMeses:5,retrasoMeses:0,iocFamilias:['F-HALCONX']},
    {id:'INF-TUN',nombre:'Túnel de viento transónico',ubicacion:'Torrejón de Ardoz',fechaDisponible:'2027-03-01',duracionMeses:3,retrasoMeses:0,iocFamilias:[]},
    {id:'INF-EMC',nombre:'Cámara anecoica · medición RCS',ubicacion:'Instalación compartida',fechaDisponible:'2027-05-01',duracionMeses:2,retrasoMeses:0,iocFamilias:[]},
    {id:'INF-SJV',nombre:'Campaña de ensayos en vuelo',ubicacion:'San Javier',fechaDisponible:'2027-09-01',duracionMeses:4,retrasoMeses:0,iocFamilias:['F-HALCONX']}
  ],
  decisiones:[
    {id:'DEC-PROP',familia:'F-HALCONX',nombre:'Planta propulsora',pnr:'2027-07-15',seleccion:'A',descripcion:'Congelación de la arquitectura de turbina.'},
    {id:'DEC-AVI',familia:'F-HALCONX',nombre:'Arquitectura de aviónica de misión',pnr:'2027-04-30',seleccion:'A',descripcion:'Núcleo de misión antes del CDR. Enlaza con el nodo compartido CN-04.'},
    {id:'DEC-SIG',familia:'F-HALCONX',nombre:'Tratamiento de firma (baja observabilidad)',pnr:'2027-10-01',seleccion:'A',descripcion:'Paquete de baja observabilidad (RAM + escape).'},
    {id:'DEC-INT',familia:'F-HALCONX',nombre:'Integración de carga de pago',pnr:'2028-02-01',seleccion:'A',descripcion:'Transporte de armamento tras validar separación en vuelo.'}
  ],
  rutas:[
    {decisionId:'DEC-PROP',rutaId:'A',nombre:'Desarrollo interno de turbina',referencia:true,plazo:'',requiereInfra:['INF-TUN','INF-BAN'],requiereRutas:[],usaNodos:[],cotsNodos:[],iocMeses:0,descripcion:'Turbina soberana optimizada para baja firma y alcance.'},
    {decisionId:'DEC-PROP',rutaId:'B',nombre:'Integración de turbina COTS',referencia:false,plazo:'2028-03-01',requiereInfra:['INF-SJV'],requiereRutas:[],usaNodos:[],cotsNodos:[],iocMeses:-6,descripcion:'Motor comercial derivado: menos riesgo de calendario, peor consumo y más firma térmica.'},
    {decisionId:'DEC-AVI',rutaId:'A',nombre:'Arquitectura abierta soberana',referencia:true,plazo:'',requiereInfra:['INF-SIL'],requiereRutas:[],usaNodos:['N-MC'],cotsNodos:[],iocMeses:0,descripcion:'Núcleo abierto modular sobre el computador de misión compartido.'},
    {decisionId:'DEC-AVI',rutaId:'B',nombre:'Suite aviónica legacy adaptada',referencia:false,plazo:'',requiereInfra:[],requiereRutas:[],usaNodos:[],cotsNodos:['N-MC'],iocMeses:-3,descripcion:'Reutiliza una suite existente: rápida pero cerrada. Abandona el nodo compartido.'},
    {decisionId:'DEC-SIG',rutaId:'A',nombre:'RAM + tobera 2D integrada',referencia:true,plazo:'',requiereInfra:['INF-EMC','INF-TUN'],requiereRutas:[{decision:'DEC-PROP',ruta:'A'}],usaNodos:[],cotsNodos:[],iocMeses:0,descripcion:'Tobera co-diseñada con el motor; incompatible con turbina COTS.'},
    {decisionId:'DEC-SIG',rutaId:'B',nombre:'Reducción de firma pasiva básica',referencia:false,plazo:'',requiereInfra:[],requiereRutas:[],usaNodos:[],cotsNodos:[],iocMeses:-2,descripcion:'Tratamientos superficiales y apantallamiento de escape convencional.'},
    {decisionId:'DEC-INT',rutaId:'A',nombre:'Bahía interna de armamento',referencia:true,plazo:'',requiereInfra:['INF-SJV'],requiereRutas:[],usaNodos:[],cotsNodos:[],iocMeses:0,descripcion:'Carga interna con firma preservada; exige ensayos de separación.'},
    {decisionId:'DEC-INT',rutaId:'B',nombre:'Pilones externos',referencia:false,plazo:'',requiereInfra:[],requiereRutas:[],usaNodos:[],cotsNodos:[],iocMeses:-2,descripcion:'Más carga bruta a costa de resistencia y firma radar.'}
  ],
  capacidades:[
    {id:'CAP-SRV',familia:'F-HALCONX',nombre:'Supervivencia en entorno A2/AD',corto:'SUPERV.',unidad:'índice',base:82,objetivo:75,umbral:62,mayorEsMejor:true,peso:3},
    {id:'CAP-RNG',familia:'F-HALCONX',nombre:'Radio de combate',corto:'ALCANCE',unidad:'km',base:1100,objetivo:1000,umbral:900,mayorEsMejor:true,peso:2},
    {id:'CAP-PAY',familia:'F-HALCONX',nombre:'Carga de pago útil',corto:'CARGA',unidad:'kg',base:2200,objetivo:2000,umbral:1750,mayorEsMejor:true,peso:2},
    {id:'CAP-IR',familia:'F-HALCONX',nombre:'Firma térmica IR',corto:'FIRMA IR',unidad:'índ. rel.',base:100,objetivo:110,umbral:125,mayorEsMejor:false,peso:2},
    {id:'CAP-RCS',familia:'F-HALCONX',nombre:'Firma radar (RCS)',corto:'RCS',unidad:'índ. rel.',base:100,objetivo:115,umbral:140,mayorEsMejor:false,peso:2},
    {id:'CAP-INT',familia:'F-HALCONX',nombre:'Interoperabilidad OTAN / evolución',corto:'INTEROP.',unidad:'%',base:90,objetivo:80,umbral:65,mayorEsMejor:true,peso:1},
    {id:'CAP-SOV',familia:'F-HALCONX',nombre:'Soberanía tecnológica (sin ITAR)',corto:'SOBERANÍA',unidad:'%',base:85,objetivo:70,umbral:50,mayorEsMejor:true,peso:1},
    ...[
      ['CAP-SQ-END','F-SQUALL','Autonomía de vuelo','AUTONOMÍA','h',24,20,16,true,2],['CAP-SQ-ISR','F-SQUALL','Cobertura ISR','ISR','km²/h',900,800,600,true,2],['CAP-SQ-EW','F-SQUALL','Resiliencia a perturbación','ANTI-JAM','índice',70,65,50,true,1],
      ['CAP-LA-RNG','F-LANZA','Alcance stand-off','ALCANCE','km',1000,900,750,true,2],['CAP-LA-CEP','F-LANZA','Precisión (CEP)','CEP','m',3,5,10,false,2],['CAP-LA-ASM','F-LANZA','Capacidad antibuque','ANTIBUQUE','índice',80,70,55,true,1],
      ['CAP-AV-LOI','F-AVISPA','Tiempo de merodeo','MERODEO','min',60,50,40,true,2],['CAP-AV-SWM','F-AVISPA','Unidades en enjambre','ENJAMBRE','nº',8,6,4,true,1],
      ['CAP-TE-PAY','F-TEJON','Carga útil','CARGA','kg',500,450,350,true,2],['CAP-TE-REC','F-TEJON','Alcance de reconocimiento','RECON.','km',15,12,8,true,1],
      ['CAP-HA-SPD','F-HALCON','Velocidad subsónica','MACH SUB','Mach',0.9,0.85,0.75,true,2],['CAP-HA-SUP','F-HALCON','Velocidad supersónica','MACH SUP','Mach',1.6,1.5,1.2,true,1]
    ].map(([id,familia,nombre,corto,unidad,base,objetivo,umbral,mayorEsMejor,peso])=>({id,familia,nombre,corto,unidad,base,objetivo,umbral,mayorEsMejor,peso}))
  ],
  efectos:[
    ['DEC-PROP','B','CAP-RNG',-15],['DEC-PROP','B','CAP-IR',18],['DEC-PROP','B','CAP-PAY',-5],['DEC-PROP','B','CAP-SOV',-35],['DEC-PROP','B','CAP-SRV',-8],
    ['DEC-AVI','B','CAP-INT',-30],['DEC-AVI','B','CAP-SRV',-6],['DEC-AVI','B','CAP-SOV',-15],
    ['DEC-SIG','B','CAP-RCS',45],['DEC-SIG','B','CAP-IR',12],['DEC-SIG','B','CAP-SRV',-20],
    ['DEC-INT','B','CAP-RCS',35],['DEC-INT','B','CAP-RNG',-10],['DEC-INT','B','CAP-SRV',-10],['DEC-INT','B','CAP-PAY',15]
  ].map(([decisionId,rutaId,capacidadId,pct])=>({decisionId,rutaId,capacidadId,pct})),
  incrementos:[
    ['INC-SQ-0','F-SQUALL','Demostrador de vuelo','demostrador','2027-10-01',['CAP-SQ-END'],['N-INS','N-RDL'],'Primer vuelo con navegación y enlace compartidos.'],
    ['Q-INS','F-SQUALL','INS calificada','calificacion-componente','2028-04-30',[],[],'Calificación ambiental del core de navegación en el laboratorio SIL/HIL.',{nodo:'N-INS',ensayos:['E-INS-Q']}],
    ['Q-SQ','F-SQUALL','SQUALL calificado','calificacion-sistema','2029-03-31',[],[],'Calificación del sistema en la campaña de vuelo.',{requiere:['Q-INS'],ensayos:['E-SQ-VUELO']}],
    ['INC-SQ-1','F-SQUALL','Bloque 1 · ISR','IOC','2029-06-30',['CAP-SQ-ISR'],['N-MC','N-EOIR'],'Capacidad operativa inicial de vigilancia y reconocimiento.',{requiere:['Q-SQ'],ensayos:['E-EOIR']}],
    ['INC-SQ-2','F-SQUALL','Bloque 2 · guerra electrónica','bloque','2031-03-01',['CAP-SQ-EW'],['N-CEW'],'Resiliencia frente a perturbación y spoofing.'],
    ['INC-LA-0','F-LANZA','Ensayo de vuelo cautivo','demostrador','2028-06-01',[],['N-INS','N-MC'],'Validación de guiado y computador en vuelo cautivo.'],
    ['INC-LA-1','F-LANZA','Bloque 1 · ataque a tierra','IOC','2030-12-31',['CAP-LA-RNG','CAP-LA-CEP'],['N-PROP','N-EOIR'],'Misil operativo contra blancos fijos.'],
    ['INC-LA-2','F-LANZA','Bloque 2 · antibuque','bloque','2032-09-01',['CAP-LA-ASM'],['N-CEW'],'Buscador antibuque y protección C-EW.'],
    ['INC-AV-1','F-AVISPA','Bloque 1 · merodeo','IOC','2028-09-30',['CAP-AV-LOI'],['N-RDL','N-EOIR'],'Munición merodeadora con designación por operador.'],
    ['INC-AV-2','F-AVISPA','Enjambre cooperativo','mejora','2030-03-01',['CAP-AV-SWM'],['N-MC','N-INS'],'Ataque coordinado de varias unidades.'],
    ['INC-TE-1','F-TEJON','Bloque 1 · logística','IOC','2029-03-31',['CAP-TE-PAY'],['N-INS','N-RDL','N-MC'],'Transporte autónomo de carga en primera línea.'],
    ['INC-TE-2','F-TEJON','Bloque 2 · reconocimiento','bloque','2030-11-01',['CAP-TE-REC'],['N-CEW'],'Reconocimiento avanzado con protección C-EW.'],
    ['INC-HA-1','F-HALCON','Blanco subsónico','IOC','2028-12-31',['CAP-HA-SPD'],['N-RDL','N-INS'],'Blanco aéreo reutilizable de alta velocidad.'],
    ['INC-HA-2','F-HALCON','Variante supersónica','mejora','2030-06-01',['CAP-HA-SUP'],['N-PROP'],'Emulación de amenazas supersónicas con microturbina.'],
    ['INC-HX-0','F-HALCONX','Demostrador tecnológico','demostrador','2028-06-01',['CAP-INT'],['N-MC'],'Demostrador de arquitectura de misión abierta.'],
    ['INC-HX-1','F-HALCONX','Bloque 1 · penetración','IOC','2030-06-30',['CAP-SRV','CAP-RNG','CAP-RCS','CAP-IR'],['N-INS','N-RDL'],'Penetración en entorno A2/AD con baja observabilidad.'],
    ['INC-HX-2','F-HALCONX','Bloque 2 · ataque','FOC','2032-06-30',['CAP-PAY','CAP-SOV'],['N-CEW'],'Capacidad operativa plena con carga interna y suite C-EW.']
  ].map(([id,familia,nombre,tipo,fecha,capacidades,nodos,descripcion,x])=>({id,familia,nombre,tipo,fecha,capacidades,nodos,descripcion,nodo:'',requiere:[],ensayos:[],...(x||{})})),
  ensayos:[
    {id:'E-INS-Q',nombre:'Calificación ambiental INS',infra:'INF-SIL',nodo:'N-INS',duracionSemanas:8,tipo:'calificacion'},
    {id:'E-EOIR',nombre:'Ensayo en vuelo del buscador EO/IR',infra:'INF-SJV',nodo:'N-EOIR',duracionSemanas:6,tipo:'desarrollo'},
    {id:'E-SQ-VUELO',nombre:'Campaña de calificación SQUALL',infra:'INF-SJV',nodo:'',duracionSemanas:10,tipo:'sistema'}
  ]
};
/* Ventanas de oportunidad: V1 sale de cada infraestructura (fecha disponible + duración); V2 de la campaña de vuelo, prevista. */
SEED.ventanas=[...SEED.infraestructuras.map(i=>({infra:i.id,id:'V1',inicioPlan:i.fechaDisponible,finPlan:D.add(i.fechaDisponible,i.duracionMeses),inicio:i.fechaDisponible,fin:D.add(i.fechaDisponible,i.duracionMeses),estado:'confirmada',paralelos:1})),
  {infra:'INF-SJV',id:'V2',inicioPlan:'2028-04-01',finPlan:'2028-08-01',inicio:'2028-04-01',fin:'2028-08-01',estado:'prevista',paralelos:1}];

/* ---------- esquema único: editor, CSV, validación ---------- */
const col=(k,t,req,ref,d)=>({k,t,req:!!req,ref,d});
const SCHEMA={
  familias:{t:'Familias',pk:['id'],cols:[col('id','text',1),col('alias','text',1),col('nombre','text',1),col('clase','text'),col('iocBase','date',1),col('trlRequerido','int',1)]},
  nodos:{t:'Nodos core',pk:['id'],cols:[col('id','text',1),col('codigo','text'),col('nombre','text',1),col('dominio','text'),col('descripcion','text'),col('trl','int',1,null,'1–9'),col('riesgo','num',1,null,'0–100'),col('cotsProveedor','text')]},
  dependencias:{t:'Dependencias',pk:['familia','nodo'],cols:[col('familia','ref',1,'familias'),col('nodo','ref',1,'nodos'),col('criticidad','enum',1,['crítica','alta','media'])]},
  infraestructuras:{t:'Infraestructuras',pk:['id'],cols:[col('id','text',1),col('nombre','text',1),col('ubicacion','text'),col('fechaDisponible','date',1),col('duracionMeses','int',1),col('retrasoMeses','int'),col('iocFamilias','list',0,'familias','familias cuyo IOC desplaza')]},
  decisiones:{t:'Decisiones',pk:['id'],cols:[col('id','text',1),col('familia','ref',1,'familias'),col('nombre','text',1),col('pnr','date',1),col('seleccion','text',1,null,'ruta activa'),col('descripcion','text')]},
  rutas:{t:'Rutas',pk:['decisionId','rutaId'],cols:[col('decisionId','ref',1,'decisiones'),col('rutaId','text',1),col('nombre','text',1),col('referencia','bool'),col('plazo','date',0,null,'vacío = PNR'),col('requiereInfra','list',0,'infraestructuras'),col('requiereRutas','deps',0,null,'DEC=RUTA|…'),col('usaNodos','list',0,'nodos','se bloquea si fallan'),col('cotsNodos','list',0,'nodos','pasa a COTS'),col('iocMeses','int'),col('descripcion','text')]},
  capacidades:{t:'Capacidades',pk:['id'],cols:[col('id','text',1),col('familia','ref',1,'familias'),col('nombre','text',1),col('corto','text',1),col('unidad','text'),col('base','num',1),col('objetivo','num',1),col('umbral','num',1),col('mayorEsMejor','bool'),col('peso','num')]},
  efectos:{t:'Efectos',pk:['decisionId','rutaId','capacidadId'],cols:[col('decisionId','ref',1,'decisiones'),col('rutaId','text',1),col('capacidadId','ref',1,'capacidades'),col('pct','num',1,null,'% (−15 reduce)')]}
};
SCHEMA.nodos.cols.push(col('evolucionaDe','ref',0,'nodos','evolución de otro nodo'),col('fechaLista','date',0,null,'estimación; vacío = por TRL'));
/* Tipos de hito, de ventana y de ensayo: los mismos que js/iteraciones.js (SinerMap es un script clásico y no importa). */
/* Tipos de hito por categoría (igual que js/iteraciones.js › HITOS). */
const CAT_HITO=[['entrega','Entrega de producto'],['calificacion','Calificación'],['proyecto','Proyecto']];
const HITOS={demostrador:['Demostrador','entrega'],IOC:['IOC','entrega'],bloque:['Bloque','entrega'],mejora:['Mejora','entrega'],FOC:['FOC','entrega'],
  'calificacion-componente':['Componente calificado','calificacion'],'calificacion-sistema':['Calificación del sistema','calificacion'],
  revision:['Revisión del proyecto','proyecto'],'hito-plan':['Hito de planificación','proyecto']};
const catHito=t=>(HITOS[t]||[0,'entrega'])[1],nomHito=t=>(HITOS[t]||[t])[0];
const TIPOS_HITO=Object.keys(HITOS),ESTADOS_VENTANA=['prevista','confirmada','cancelada'],TIPOS_ENSAYO=['desarrollo','calificacion','sistema'];
SCHEMA.ventanas={t:'Ventanas',pk:['infra','id'],cols:[col('infra','ref',1,'infraestructuras'),col('id','text',1),col('inicioPlan','date',1),col('finPlan','date',1),col('inicio','date',1,null,'actual'),col('fin','date',1,null,'actual'),col('estado','enum',1,ESTADOS_VENTANA),col('paralelos','int',0,null,'ensayos a la vez')]};
SCHEMA.ensayos={t:'Ensayos previstos',pk:['id'],cols:[col('id','text',1),col('nombre','text',1),col('infra','ref',1,'infraestructuras'),col('nodo','ref',0,'nodos'),col('duracionSemanas','int',1),col('tipo','enum',1,TIPOS_ENSAYO)]};
SCHEMA.incrementos={t:'Hitos (incrementos)',pk:['id'],cols:[col('id','text',1),col('familia','ref',1,'familias'),col('nombre','text',1),col('tipo','enum',1,TIPOS_HITO),col('fecha','date',1,null,'fecha objetivo'),col('capacidades','list',0,'capacidades','que entran en servicio'),col('nodos','list',0,'nodos','que integra'),col('nodo','ref',0,'nodos','componente que se califica'),col('requiere','list',0,'incrementos','hitos que tienen que cumplirse antes'),col('ensayos','list',0,'ensayos','ensayos necesarios'),col('descripcion','text')]};
const TABLES=Object.keys(SCHEMA);
const TL={text:'texto',num:'número',int:'entero',date:'AAAA-MM-DD',bool:'SI/NO',ref:'id',enum:'opción',list:'ids con |',deps:'DEC=RUTA'};
const normKey=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const Codec={
  parse(c,raw){
    if(typeof raw==='boolean')return raw;
    const s=String(raw??'').trim();
    switch(c.t){
      case'date':{if(!s||D.RE.test(s))return s;const m=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:s;}
      case'int':case'num':{if(!s)return'';let t=s.replace(/\s/g,'').replace(/^\+/,'');if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t))t=t.replace(/\./g,'');const n=Number(t.replace(',','.').replace('−','-'));return Number.isFinite(n)?n:s;}
      case'bool':{const k=normKey(s);return['si','s','true','1','x','yes','y'].includes(k)?true:['no','n','false','0',''].includes(k)?false:s;}
      case'list':return s?s.split(/[|,]/).map(x=>x.trim()).filter(Boolean):[];
      case'deps':return s?s.split('|').map(x=>x.trim()).filter(Boolean).map(x=>{const m=x.match(/^([^=\s]+)\s*=\s*([^=\s]+)$/);return m?{decision:m[1],ruta:m[2]}:x;}):[];
      default:return s;
    }
  },
  check(c,v){
    switch(c.t){
      case'date':return D.valid(v)?null:`fecha inválida «${v}»`;
      case'int':return Number.isInteger(v)?null:`entero inválido «${v}»`;
      case'num':return typeof v==='number'&&Number.isFinite(v)?null:`número inválido «${v}»`;
      case'bool':return typeof v==='boolean'?null:`use SI o NO («${v}»)`;
      case'list':return Array.isArray(v)?null:'lista inválida';
      case'deps':return Array.isArray(v)&&v.every(x=>x&&typeof x==='object')?null:'formato DEC=RUTA|DEC=RUTA';
      case'enum':return c.ref.includes(v)?null:`use ${c.ref.join(' / ')}`;
    }return null;
  },
  fmt(c,v,csv){
    if(v===undefined||v===null)return'';
    if(c.t==='bool')return v===true?'SI':v===false?'NO':String(v);
    if(c.t==='list')return Array.isArray(v)?v.join('|'):String(v);
    if(c.t==='deps')return Array.isArray(v)?v.map(x=>typeof x==='object'?`${x.decision}=${x.ruta}`:x).join('|'):String(v);
    if(csv&&typeof v==='number')return String(v).replace('.',',');
    return String(v);
  },
  def(c){return c.t==='bool'?false:c.t==='list'||c.t==='deps'?[]:c.t==='int'?0:'';}
};
const CSV={
  delim(text){const line=text.split(/\r?\n/).find(l=>l.trim())||'';const n={';':0,',':0,'\t':0};let q=false;for(const ch of line){if(ch==='"')q=!q;else if(!q&&ch in n)n[ch]++;}const b=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];return b[1]?b[0]:';';},
  parse(text){text=text.replace(/^﻿/,'');const d=this.delim(text);const rows=[];let row=[],f='',q=false;
    for(let i=0;i<text.length;i++){const ch=text[i];
      if(q){if(ch==='"'){if(text[i+1]==='"'){f+='"';i++;}else q=false;}else f+=ch;}
      else if(ch==='"')q=true;else if(ch===d){row.push(f);f='';}
      else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f='';}else f+=ch;}
    if(f!==''||row.length){row.push(f);rows.push(row);}
    const clean=rows.filter(r=>r.some(c=>c.trim()));if(!clean.length)return{header:[],records:[]};
    const header=clean[0].map(h=>h.trim());return{header,records:clean.slice(1).map(r=>Object.fromEntries(header.map((h,i)=>{const x=(r[i]??'').trim();return[h,(/^'[=+\-@\t\r]/.test(x)?x.slice(1):x)];})))};},
  cell(v){let s=String(v??'');if(typeof v!=='number'){if(/^[=+\-@\t\r]/.test(s)&&!/^-?\d+([.,]\d+)?$/.test(s))s="'"+s;}return/[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;},
  table(name,rows){const cols=SCHEMA[name].cols;return[cols.map(c=>c.k).join(';'),...rows.map(r=>cols.map(c=>this.cell(Codec.fmt(c,r[c.k],true))).join(';'))].join('\r\n');}
};
function detectTable(fileName,header){
  const stem=normKey((fileName||'').replace(/\.[^.]+$/,''));
  for(const t of TABLES)if(stem&&stem.includes(normKey(t)))return t;
  const hk=new Set(header.map(normKey));let best=null,score=0;
  for(const t of TABLES){const cols=SCHEMA[t].cols;if(!cols.filter(c=>c.req).every(c=>hk.has(normKey(c.k))))continue;
    const s=cols.filter(c=>hk.has(normKey(c.k))).length/cols.length;if(s>score){score=s;best=t;}}
  return best;
}
function topo(ds){
  const deps=new Map(ds.decisiones.map(d=>[d.id,new Set(ds.rutas.filter(r=>r.decisionId===d.id).flatMap(r=>(r.requiereRutas||[]).map(q=>q.decision)))]));
  const out=[],mark=new Map();
  const visit=(id,path)=>{if(mark.get(id)===2)return;if(mark.get(id)===1)throw new Error('Dependencia circular entre decisiones: '+[...path,id].join(' → '));
    mark.set(id,1);for(const x of deps.get(id)||[])if(deps.has(x))visit(x,[...path,id]);mark.set(id,2);out.push(id);};
  ds.decisiones.forEach(d=>visit(d.id,[]));return out;
}
function validate(ds,out){
  const E=[];const add=(t,i,m)=>{E.push(`${SCHEMA[t]?SCHEMA[t].t:t}${i!=null?` · fila ${i+1}`:''}: ${m}`);if(out)out.push({t,i,m});};
  if(!ds||typeof ds!=='object')return['Escenario vacío'];
  const M=ds.meta||{};
  if(!D.valid(M.fechaSituacion))add('Escenario',null,'fecha de situación inválida');
  if(!(M.factorIntegracion>=0&&M.factorIntegracion<=1))add('Escenario',null,'factor de integración entre 0 y 1');
  if(!(M.umbralRiesgo>=0&&M.umbralRiesgo<=100))add('Escenario',null,'umbral de riesgo entre 0 y 100');
  if(!(M.margenRiesgo>=0))add('Escenario',null,'margen de riesgo de PNR inválido');
  for(const t of TABLES){const sch=SCHEMA[t],rows=ds[t];if(!Array.isArray(rows)){add(t,null,'falta la tabla');continue;}
    const seen=new Set();
    rows.forEach((r,i)=>{for(const c of sch.cols){const v=r[c.k];const empty=v===''||v==null||(Array.isArray(v)&&!v.length);
        if(empty){if(c.req)add(t,i,`${c.k} es obligatorio`);continue;}
        const e=Codec.check(c,v);if(e){add(t,i,`${c.k}: ${e}`);continue;}
        if(c.ref&&(c.t==='ref'||c.t==='list')){const ids=new Set((ds[c.ref]||[]).map(x=>x.id));(c.t==='list'?v:[v]).forEach(x=>{if(!ids.has(x))add(t,i,`${c.k}: «${x}» no existe en ${SCHEMA[c.ref].t}`);});}}
      const key=sch.pk.map(k=>r[k]).join(' / ');if(seen.has(key))add(t,i,`clave duplicada ${key}`);seen.add(key);});}
  if(E.length)return E;
  ds.decisiones.forEach((d,i)=>{const rs=ds.rutas.filter(r=>r.decisionId===d.id);
    if(rs.length<2)add('decisiones',i,`${d.id} necesita al menos 2 rutas`);
    else if(!rs.some(r=>r.rutaId===d.seleccion))add('decisiones',i,`${d.id}: la ruta activa «${d.seleccion}» no existe`);});
  ds.rutas.forEach((r,i)=>(r.requiereRutas||[]).forEach(q=>{if(q.decision===r.decisionId)add('rutas',i,'dependencia consigo misma');
    else if(!ds.rutas.some(x=>x.decisionId===q.decision&&x.rutaId===q.ruta))add('rutas',i,`dependencia inválida ${q.decision}=${q.ruta}`);}));
  ds.efectos.forEach((e,i)=>{if(!ds.rutas.some(r=>r.decisionId===e.decisionId&&r.rutaId===e.rutaId))add('efectos',i,`la ruta ${e.decisionId}/${e.rutaId} no existe`);});
  ds.capacidades.forEach((c,i)=>{if(!(c.base>0))add('capacidades',i,'base debe ser > 0');
    if(c.mayorEsMejor?c.objetivo<c.umbral:c.objetivo>c.umbral)add('capacidades',i,`${c.id}: objetivo y umbral invertidos para el sentido de la métrica`);});
  ds.nodos.forEach((n,i)=>{if(n.trl<1||n.trl>9)add('nodos',i,'TRL entre 1 y 9');if(n.riesgo<0||n.riesgo>100)add('nodos',i,'riesgo entre 0 y 100');});
  ds.infraestructuras.forEach((x,i)=>{if(!(x.duracionMeses>=1))add('infraestructuras',i,'duración ≥ 1 mes');});
  ds.ventanas.forEach((v,i)=>{if(v.fin<v.inicio)add('ventanas',i,`${v.infra}/${v.id}: el fin no puede ser anterior al inicio`);if(v.finPlan<v.inicioPlan)add('ventanas',i,`${v.infra}/${v.id}: el fin planificado no puede ser anterior al inicio planificado`);
    if(v.paralelos<0)add('ventanas',i,'paralelos no puede ser negativo (vacío o 0 = 1)');});
  ds.ensayos.forEach((x,i)=>{if(!(x.duracionSemanas>=1))add('ensayos',i,'duración ≥ 1 semana');});
  ds.incrementos.forEach((x,i)=>{if((x.requiere||[]).includes(x.id))add('incrementos',i,`${x.id} no puede requerirse a sí mismo`);});
  {const req=new Map(ds.incrementos.map(x=>[x.id,x.requiere||[]])),mk=new Map();let ciclo=null;
    const vis=(id,path)=>{if(ciclo||mk.get(id)===2)return;if(mk.get(id)===1){if(path[path.length-1]!==id)ciclo=[...path.slice(path.indexOf(id)),id];return;}mk.set(id,1);for(const r of req.get(id)||[])if(req.has(r))vis(r,[...path,id]);mk.set(id,2);};
    for(const id of req.keys())vis(id,[]);if(ciclo)add('incrementos',null,'Ciclo en los hitos requeridos: '+ciclo.join(' → '));}
  ds.incrementos.forEach((x,i)=>(x.capacidades||[]).forEach(cid=>{const c=ds.capacidades.find(y=>y.id===cid);if(c&&c.familia!==x.familia)add('incrementos',i,`${cid} pertenece a otra familia (${c.familia})`);}));
  if(!E.length)try{topo(ds);}catch(err){E.push(err.message);if(out)out.push({t:'decisiones',i:null,m:err.message});}
  return E;
}

/* ---------- motor unificado ---------- */
const KEY='sinermap.v1';
class Store{
  constructor(boot){
    const saved=boot&&boot.rec,rejSaved=boot&&boot.rej;
    this.alerts=new Set();this.prevCaps=null;this.log=[];
    if(saved&&saved.data&&!Array.isArray(saved.data.incrementos)){const d=saved.data;d.incrementos=[];
      if(SEED.familias.every(f=>(d.familias||[]).some(x=>x.id===f.id))){const capIds=new Set((d.capacidades||[]).map(c=>c.id));
        SEED.capacidades.filter(c=>!capIds.has(c.id)).forEach(c=>d.capacidades.push(clone(c)));
        const nIds=new Set((d.nodos||[]).map(n=>n.id)),cIds=new Set(d.capacidades.map(c=>c.id));
        d.incrementos=clone(SEED.incrementos).map(x=>({...x,nodos:x.nodos.filter(n=>nIds.has(n)),capacidades:x.capacidades.filter(c=>cIds.has(c))}));
        this.log=saved.log||[];this.push('info','Añadida la tabla Incrementos con el plan de ejemplo para la pestaña Roadmap.');}}
    let migr=false;
    if(saved&&saved.data&&window.ITERACIONES&&window.ITERACIONES.migrarEscenario(saved.data)){migr=true;if(!this.log.length)this.log=saved.log||[];this.push('info','Añadidas las ventanas de las infraestructuras (V1) y la tabla de ensayos.');}
    this.it=window.ITERACIONES?window.ITERACIONES.normalizarIteracion(boot&&boot.rec&&boot.rec.it):{decisiones:[],revisado:{},movimientos:[]};
    if(saved&&saved.v===1&&saved.data&&!validate(saved.data).length){this.data=saved.data;if(!this.log.length)this.log=saved.log||[];
      if(rejSaved)this.rejected={data:rejSaved,errs:validate(rejSaved)};}
    else{if(saved&&saved.data){const errs=validate(saved.data);this.rejected={data:saved.data,errs};if(Persist.idb)DB.put('rechazado',saved.data).catch(()=>{});
        this.push('warn',`Los datos guardados tenían ${errs.length} error(es) y se ha cargado la demostración. Pulsa Ctrl+Mayús+D para abrir el modo debug y recuperarlos.`);}
      else if(rejSaved)this.rejected={data:rejSaved,errs:validate(rejSaved)};
      this.data=clone(SEED);this.push('info','Escenario de demostración cargado: 6 familias, 6 nodos core y 4 decisiones del programa HALCÓN-X.');}
    this.migrado=migr&&this.data===saved.data;
    this.compute(true);
  }
  push(level,msg){this.log.unshift({t:Date.now(),level,msg});if(this.log.length>120)this.log.length=120;}
  save(){Persist.save({v:1,data:this.data,log:this.log.slice(0,60)});}
  commit(){this.compute();this.save();render();}

  compute(silent){const _t0=(typeof performance!=='undefined'?performance.now():Date.now());try{return this._compute(silent);}finally{this.lastMs=(typeof performance!=='undefined'?performance.now():Date.now())-_t0;}}
  _compute(silent){
    const ds=this.data,M=ds.meta,hoy=M.fechaSituacion,fi=+M.factorIntegracion||0,U=+M.umbralRiesgo,MR=+M.margenRiesgo||0;
    const N=new Map(ds.nodos.map(n=>{const f=!!n.fallo;return[n.id,{...n,fallo:f,trlEf:f?Math.max(1,n.trl-2):n.trl,riesgoEf:f?Math.min(95,n.riesgo+30):n.riesgo,retraso:f?Math.round(6+n.riesgo*0.35):0}];}));
    const I=new Map(ds.infraestructuras.map(i=>{const r=i.retrasoMeses||0,ini=D.add(i.fechaDisponible,r);
      return[i.id,{...i,retrasoMeses:r,inicio:ini,fin:D.add(ini,i.duracionMeses),finBase:D.add(i.fechaDisponible,i.duracionMeses),dep:[]}];}));
    const capById=new Map(ds.capacidades.map(c=>[c.id,c]));
    const rutasDe=id=>ds.rutas.filter(r=>r.decisionId===id);
    const efDe=(d,r)=>ds.efectos.filter(e=>e.decisionId===d&&e.rutaId===r);
    const pen=(d,r)=>efDe(d,r).reduce((p,e)=>{const c=capById.get(e.capacidadId);return p+(c&&worse(c,e.pct)?Math.abs(e.pct)*(c.peso??1):0);},0);

    /* 1. decisiones en orden topológico, con bloqueo y cambio forzado */
    const res=new Map(),now=new Set();
    for(const id of topo(ds)){
      const dec=ds.decisiones.find(d=>d.id===id),committed=hoy>dec.pnr;
      const evals=rutasDe(id).map(r=>{
        const plazo=r.plazo||dec.pnr,mot=[];let riesgo=false;
        const ri=(r.requiereInfra||[]).map(iid=>{const inf=I.get(iid),mg=D.diff(inf.fin,plazo);
          if(mg<0)mot.push(`${iid} termina el ${D.fmt(inf.fin)}, después del ${r.plazo?'plazo':'PNR'} (${fmtSign(mg,1)} m)`);else if(mg<MR)riesgo=true;
          return{iid,fin:inf.fin,plazo,mg,ok:mg>=0};});
        const rr=(r.requiereRutas||[]).map(q=>{const o=res.get(q.decision),ok=!!o&&o.sel===q.ruta;
          if(!ok)mot.push(`requiere ${q.decision} en ruta ${q.ruta}${o?` (activa: ${o.sel})`:''}`);return{...q,ok};});
        const rn=(r.usaNodos||[]).map(nid=>{const n=N.get(nid),ok=!n.fallo;
          if(!ok)mot.push(`nodo ${n.codigo||n.id} en fallo de ensayo (TRL ${n.trlEf})`);return{nid,ok};});
        return{r,plazo,viable:!mot.length,riesgo,mot,ri,rr,rn,pen:pen(id,r.rutaId),ef:efDe(id,r.rutaId)};});
      let sel=evals.find(e=>e.r.rutaId===dec.seleccion),estado;
      if(sel.viable)estado=committed?'COMPROMETIDA':dec.forzada?'FORZADA':sel.riesgo?'EN_RIESGO':'NOMINAL';
      else if(committed){estado='CRITICA';const k=`CRIT:${id}:${dec.seleccion}`;now.add(k);
        if(!this.alerts.has(k))this.push('crit',`${id}: compromiso roto. La ruta ${dec.seleccion} ya está comprometida y no es viable: ${sel.mot.join('; ')}.`);}
      else{const alt=evals.filter(e=>e.viable).sort((a,b)=>a.pen-b.pen)[0];
        if(alt){const from=sel.r;dec.seleccion=alt.r.rutaId;dec.forzada=true;
          dec.causa={desde:from.rutaId,mot:sel.mot,nodos:sel.rn.filter(x=>!x.ok).map(x=>x.nid),infra:sel.ri.filter(x=>!x.ok).map(x=>x.iid),rutas:sel.rr.filter(x=>!x.ok).map(x=>x.decision)};
          this.push('crit',`${id} · ruta ${from.rutaId} (${from.nombre}) bloqueada: ${sel.mot.join('; ')}. Se fuerza la ruta ${alt.r.rutaId} (${alt.r.nombre}).`);
          sel=alt;estado='FORZADA';}
        else{estado='INVIABLE';const k=`INV:${id}`;now.add(k);
          if(!this.alerts.has(k))this.push('crit',`${id}: sin ruta viable. ${evals.map(e=>`Ruta ${e.r.rutaId}: ${e.mot.join('; ')}`).join(' | ')}`);}}
      res.set(id,{dec,sel:dec.seleccion,ruta:sel.r,estado,committed,evals,meses:D.diff(hoy,dec.pnr)});
      for(const e of evals)for(const c of e.ri)I.get(c.iid).dep.push({decId:id,rutaId:e.r.rutaId,rutaNombre:e.r.nombre,plazo:c.plazo,esPNR:!e.r.plazo,mg:c.mg,activa:e.r.rutaId===dec.seleccion});
    }
    for(const k of this.alerts)if(!now.has(k))this.push('ok',`Alerta resuelta: ${k.split(':')[1]}.`);
    this.alerts=now;

    /* 2. sinergia efectiva: las rutas activas gobiernan dependencias (nodo compartido o COTS) */
    const gov=new Map();
    for(const o of res.values()){const fam=o.dec.familia;
      for(const r of rutasDe(o.dec.id))for(const nid of[...(r.usaNodos||[]),...(r.cotsNodos||[])]){const k=fam+'|'+nid;if(!gov.has(k))gov.set(k,{decId:o.dec.id,cots:false});}
      for(const nid of o.ruta.cotsNodos||[])gov.get(fam+'|'+nid).cots=true;}
    const deps=ds.dependencias.map(d=>{const g=gov.get(d.familia+'|'+d.nodo);return{...d,gob:g?g.decId:null,cotsEf:g?g.cots:!!d.cots};});

    /* 3. amortización de nodos */
    const econ=new Map();
    for(const n of N.values()){const all=deps.filter(d=>d.nodo===n.id),k=all.filter(d=>!d.cotsEf).length,integ=n.costeBase*fi;
      econ.set(n.id,{k,kAll:all.length,integ,cuota:k?n.costeBase/k+integ:0,ahorro:Math.max(0,k*n.costeBase-(k?n.costeBase+k*integ:0))});}

    /* 4. capacidades */
    const caps=ds.capacidades.map(c=>{let v=c.base;const contrib=[];
      for(const o of res.values()){const e=ds.efectos.find(x=>x.decisionId===o.dec.id&&x.rutaId===o.sel&&x.capacidadId===c.id);const p=e?e.pct:0;v*=1+p/100;if(p)contrib.push({decId:o.dec.id,rutaId:o.sel,pct:p});}
      const s=c.mayorEsMejor?1:-1,x=s*v,ob=s*c.objetivo,u=s*c.umbral,estado=x>=ob?'OK':x>=u?'DEGRADADA':'CRITICA',suelo=u-(ob-u);
      const score=ob===suelo?(x>=ob?1:0):clamp((x-suelo)/(ob-suelo),0,1);
      return{...c,valor:v,dPct:(v/c.base-1)*100,estado,score,contrib};});

    /* 5. familias */
    const fams=ds.familias.map(f=>{
      const lines=deps.filter(d=>d.familia===f.id).map(d=>{const n=N.get(d.nodo),e=econ.get(d.nodo),nominal=n.costeBase/e.kAll+n.costeBase*fi;
        if(d.cotsEf)return{d,n,coste:+n.cotsCoste||0,nominal,ahorro:0,bloquea:false,riesgo:false,aviso:false};
        const gap=f.trlRequerido-n.trlEf,mIOC=D.diff(hoy,f.iocBase),aTiempo=gap>0&&gap*(+M.mesesPorTRL||18)<=mIOC;
        return{d,n,coste:e.cuota,nominal,ahorro:Math.max(0,n.costeBase-e.cuota),bloquea:n.fallo,gap,mIOC,trlRiesgo:gap>0&&!aTiempo,riesgo:(gap>0&&!aTiempo)||n.riesgoEf>=U,aviso:aTiempo&&n.riesgoEf<U};});
      const bloq=lines.filter(l=>l.bloquea),rsg=lines.filter(l=>l.riesgo&&!l.bloquea);
      const decs=[...res.values()].filter(o=>o.dec.familia===f.id),fc=caps.filter(c=>c.familia===f.id);
      const iocShift=decs.reduce((a,o)=>a+(o.ruta.iocMeses||0),0);
      let infraSlip=0,infraId=null;for(const i of I.values())if((i.iocFamilias||[]).includes(f.id)&&i.retrasoMeses>infraSlip){infraSlip=i.retrasoMeses;infraId=i.id;}
      const nodeSlip=bloq.reduce((m,l)=>Math.max(m,l.n.retraso),0),iocD=iocShift+infraSlip+nodeSlip;
      const tp=fc.reduce((a,c)=>a+(c.peso??1),0),efect=fc.length&&tp?fc.reduce((a,c)=>a+c.score*(c.peso??1),0)/tp*100:null;
      const mot=[];
      bloq.forEach(l=>mot.push(['crit',`${l.n.codigo||l.n.id} en fallo`]));
      decs.filter(o=>o.estado==='INVIABLE'||o.estado==='CRITICA').forEach(o=>mot.push(['crit',`${o.dec.id} sin ruta`]));
      decs.filter(o=>o.estado==='FORZADA').forEach(o=>mot.push(['warn',`${o.dec.id} forzada`]));

      fc.filter(c=>c.estado==='CRITICA').forEach(c=>mot.push(['crit',`${c.corto} crítica`]));
      rsg.forEach(l=>mot.push(['warn',`${l.n.codigo||l.n.id} ${l.trlRiesgo?`TRL ${l.n.trlEf}/${f.trlRequerido} no llega al IOC`:'riesgo '+Math.round(l.n.riesgoEf)}`]));
      if(infraSlip)mot.push(['warn',`${infraId} +${infraSlip} m`]);
      /* avisos: se muestran pero no cambian el estado */
      decs.filter(o=>o.estado==='EN_RIESGO').forEach(o=>mot.push(['info',`${o.dec.id} margen PNR ajustado`]));
      lines.filter(l=>l.aviso).forEach(l=>mot.push(['info',`${l.n.codigo||l.n.id} TRL ${l.n.trlEf}→${f.trlRequerido} a tiempo`]));
      fc.filter(c=>c.estado==='DEGRADADA').forEach(c=>mot.push(['info',`${c.corto} degradada`]));
      const blocked=bloq.length||decs.some(o=>o.estado==='INVIABLE'||o.estado==='CRITICA');
      const risky=rsg.length||infraSlip>0||decs.some(o=>o.estado==='FORZADA')||fc.some(c=>c.estado==='CRITICA');
      const coste=f.costePlataforma+lines.reduce((a,l)=>a+l.coste,0),baseline=f.costePlataforma+lines.reduce((a,l)=>a+l.nominal,0);
      return{f,lines,bloq,rsg,decs,caps:fc,coste,baseline,delta:coste-baseline,ahorro:lines.reduce((a,l)=>a+l.ahorro,0),
        cots:lines.filter(l=>l.d.cotsEf).length,iocShift,infraSlip,infraId,nodeSlip,iocD,ioc:D.add(f.iocBase,iocD),efect,mot,
        estado:blocked?'BLOQUEADA':risky?'EN RIESGO':'VIABLE'};});

    /* 6. trazado de capacidades */
    if(this.prevCaps&&!silent)for(const c of caps){const p=this.prevCaps.get(c.id);if(p===undefined||Math.abs(p-c.valor)<1e-6)continue;
      const w=worse(c,c.valor-p);this.push(w?(c.estado==='CRITICA'?'crit':'warn'):'ok',
        `${c.nombre}: ${fmtNum(p,Math.abs(p)<200?1:0)} → ${fmtNum(c.valor,Math.abs(c.valor)<200?1:0)} ${c.unidad||''} (${fmtSign(c.dPct,1)} % vs ref.) · ${CAPST[c.estado][0]}`);}
    this.prevCaps=new Map(caps.map(c=>[c.id,c.valor]));

    /* 7. incrementos del roadmap */
    const incs=(ds.incrementos||[]).map(inc=>{const fx=fams.find(x=>x.f.id===inc.familia);if(!fx)return null;
      const ls=(inc.nodos||[]).map(nid=>({nid,n:N.get(nid),l:fx.lines.find(z=>z.d.nodo===nid)})).filter(z=>z.n);
      const blk=ls.filter(z=>z.l&&z.l.bloquea),rsk=ls.filter(z=>z.l&&z.l.riesgo&&!z.l.bloquea);
      const cps=(inc.capacidades||[]).map(id=>caps.find(c=>c.id===id)).filter(Boolean);
      const shift=inc.fecha>=fx.f.iocBase?fx.iocD:blk.reduce((mx,z)=>Math.max(mx,z.n.retraso),0),proj=D.add(inc.fecha,shift);
      const mot=[];blk.forEach(z=>mot.push(['crit',`${z.n.codigo||z.n.id} en fallo`]));
      cps.filter(c=>c.estado==='CRITICA').forEach(c=>mot.push(['crit',`${c.corto} bajo umbral`]));
      rsk.forEach(z=>mot.push(['warn',`${z.n.codigo||z.n.id} ${z.l.trlRiesgo?'TRL no llega':'riesgo '+Math.round(z.n.riesgoEf)}`]));
      if(shift>0)mot.push(['warn',`desplazado +${shift} m`]);
      cps.filter(c=>c.estado==='DEGRADADA').forEach(c=>mot.push(['info',`${c.corto} degradada`]));
      ls.filter(z=>z.l&&z.l.d.cotsEf).forEach(z=>mot.push(['cots',`${z.n.codigo||z.n.id} en COTS`]));
      ls.filter(z=>!z.l).forEach(z=>mot.push(['mutec',`${z.n.codigo||z.n.id} no está en dependencias`]));
      const estado=blk.length?'BLOQUEADO':(cps.some(c=>c.estado==='CRITICA')||rsk.length)?'EN RIESGO':shift>0?'RETRASADO':proj<=hoy?'ENTREGADO':'PLANIFICADO';
      return{...inc,fx,ls,cps,shift,proj,estado,mot};}).filter(Boolean).sort((a,b)=>a.proj.localeCompare(b.proj));
    /* 8. iteraciones: fecha posible y estado de cada hito por ventanas, ensayos y nodos (js/iteraciones.js) */
    let it=null;
    if(window.ITERACIONES){const bloqueosHito={},retrasoNodo={},retrasoInfra={};
      for(const inc of ds.incrementos||[]){const fx=fams.find(x=>x.f.id===inc.familia),b=[];
        (inc.capacidades||[]).map(id=>caps.find(c=>c.id===id)).filter(c=>c&&c.estado==='CRITICA').forEach(c=>b.push(`${c.corto} bajo umbral`));
        if(fx)fx.decs.filter(o=>o.estado==='INVIABLE'||o.estado==='CRITICA').forEach(o=>b.push(`${o.dec.id}: sin ruta viable`));
        if(b.length)bloqueosHito[inc.id]=b;}
      for(const n of N.values())if(n.retraso)retrasoNodo[n.id]=n.retraso;
      for(const i of ds.infraestructuras)if(i.retrasoMeses)retrasoInfra[i.id]=i.retrasoMeses;
      it=window.ITERACIONES.evaluar(ds,{hoy,margenMeses:MR,mesesPorTRL:+M.mesesPorTRL||18,retrasoNodo,retrasoInfra,bloqueosHito,reales:window.ROADMAP&&window.ROADMAP.reales});}
    const vals=[...res.values()];
    this.m={hoy,N,I,res,deps,econ,caps,fams,incs,it,tot:{
      ahorro:[...econ.values()].reduce((a,e)=>a+e.ahorro,0),
      coste:fams.reduce((a,x)=>a+x.coste,0),baseline:fams.reduce((a,x)=>a+x.baseline,0),
      viable:fams.filter(x=>x.estado==='VIABLE').length,riesgo:fams.filter(x=>x.estado==='EN RIESGO').length,bloq:fams.filter(x=>x.estado==='BLOQUEADA').length,
      forz:vals.filter(o=>o.estado==='FORZADA').length,inv:vals.filter(o=>o.estado==='INVIABLE'||o.estado==='CRITICA').length,pnrR:vals.filter(o=>o.estado==='EN_RIESGO').length,
      slip:fams.reduce((a,x)=>a+Math.max(0,x.iocD),0),cots:deps.filter(d=>d.cotsEf).length,nDeps:deps.length,nDec:vals.length}};
  }

  /* --- acciones --- */
  node(id){return this.data.nodos.find(n=>n.id===id);}
  failNode(id){const n=this.node(id);if(!n||n.fallo)return;
    const af=this.m.deps.filter(d=>d.nodo===id&&!d.cotsEf).map(d=>this.m.fams.find(x=>x.f.id===d.familia).f.alias);
    this.push('crit',`Fallo de ensayo en ${n.codigo} ${n.nombre}: TRL ${n.trl}→${Math.max(1,n.trl-2)}, +${Math.round(6+n.riesgo*0.35)} meses. Contagio a ${af.length} familia(s): ${af.join(', ')||'ninguna'}.`);
    n.fallo=true;ui.flash=id;this.commit();}
  recoverNode(id){const n=this.node(id);if(!n||!n.fallo)return;n.fallo=false;
    const forced=this.data.decisiones.filter(d=>d.forzada&&d.causa&&(d.causa.nodos||[]).includes(id));
    this.push('ok',`Re-ensayo superado en ${n.codigo} ${n.nombre}: TRL ${n.trl} restaurado.`+(forced.length?` ${forced.map(d=>d.id).join(', ')} sigue en la ruta forzada; puedes volver a la ruta ${forced.map(d=>d.causa.desde).join('/')} en Decisiones.`:''));
    this.commit();}
  toggleCots(fid,nid){const d=this.data.dependencias.find(x=>x.familia===fid&&x.nodo===nid);if(!d)return;
    const md=this.m.deps.find(x=>x.familia===fid&&x.nodo===nid),fam=this.m.fams.find(x=>x.f.id===fid),n=this.node(nid);
    if(md.gob){this.push('warn',`${fam.f.alias} ↔ ${n.codigo}: la gobierna la decisión ${md.gob}. Cambia la ruta en Decisiones.`);this.save();render();toast(`La gobierna ${md.gob}`);return;}
    const before=fam.coste,nb=this.m.econ.get(nid).ahorro;d.cots=!d.cots;this.compute();
    const fa=this.m.fams.find(x=>x.f.id===fid),na=this.m.econ.get(nid).ahorro,resto=this.m.econ.get(nid).k;
    this.push(d.cots?'warn':'ok',d.cots
      ?`${fa.f.alias} rompe la sinergia con ${n.nombre} y monta COTS (${n.cotsProveedor||'proveedor externo'}).${resto?` Quedan ${resto} familia(s) en sinergia con el nodo.`:' El nodo queda sin consumidores.'}`
      :`${fa.f.alias} reintegra la sinergia con ${n.nombre}${n.fallo?': el nodo sigue en fallo y la familia queda bloqueada.':'.'}`);
    this.save();render();}
  setDelay(id,v){const i=this.data.infraestructuras.find(x=>x.id===id);if(!i)return;v=clamp(Math.round(+v||0),-3,12);if(v===(i.retrasoMeses||0))return;
    const prev=i.retrasoMeses||0;i.retrasoMeses=v;
    this.push(v>prev?'warn':'info',`${i.id} · ${i.nombre}: retraso ${fmtSign(prev)} → ${fmtSign(v)} m (fin efectivo ${D.fmt(D.add(D.add(i.fechaDisponible,v),i.duracionMeses))}).`);this.commit();}
  selectRoute(did,rid){const o=this.m.res.get(did);if(!o||o.sel===rid)return;
    if(o.committed){this.push('warn',`${did}: PNR vencido (${D.fmt(o.dec.pnr)}). La decisión está comprometida.`);this.save();render();return;}
    const ev=o.evals.find(e=>e.r.rutaId===rid);if(!ev)return;
    if(!ev.viable){this.push('crit',`${did}: ruta ${rid} bloqueada → ${ev.mot.join('; ')}.`);this.save();render();return;}
    const dec=this.data.decisiones.find(d=>d.id===did),prev=dec.seleccion;dec.seleccion=rid;dec.forzada=false;delete dec.causa;
    this.push('info',`Selección de mando ${did}: ruta ${prev} → ruta ${rid} (${ev.r.nombre}).`);this.commit();}
  setFecha(iso){if(!D.valid(iso)||iso===this.data.meta.fechaSituacion)return;this.data.meta.fechaSituacion=iso;this.push('info',`Fecha de situación → ${D.fmt(iso)}.`);this.commit();}
  resetSim(){const ds=this.data;ds.nodos.forEach(n=>n.fallo=false);ds.dependencias.forEach(d=>d.cots=false);ds.infraestructuras.forEach(i=>i.retrasoMeses=0);
    ds.decisiones.forEach(d=>{const rs=ds.rutas.filter(r=>r.decisionId===d.id);d.seleccion=(rs.find(r=>r.referencia)||rs[0]).rutaId;d.forzada=false;delete d.causa;});
    this.alerts.clear();this.log=[];this.prevCaps=null;this.push('info','Simulación reiniciada: sin fallos, sin COTS manuales, sin retrasos y rutas de referencia. Registro de impacto vaciado.');this.commit();}
  loadDataset(ds,label){this.data=clone(ds);this.alerts.clear();this.prevCaps=null;
    this.push('info',`Datos ${label}: ${ds.familias.length} familias, ${ds.nodos.length} nodos, ${ds.dependencias.length} dependencias, ${ds.infraestructuras.length} infraestructuras, ${ds.decisiones.length} decisiones, ${ds.capacidades.length} capacidades.`);
    this.compute(true);this.save();render();}

  /* --- iteraciones: ventanas movidas, decisiones y revisado (se guardan fuera del escenario) --- */
  puedeEditar(){return !window.ROADMAP||window.ROADMAP.puedeEditar();}
  puedeDecidir(){return !window.ROADMAP||!!(window.ROADMAP.puedeDecidir&&window.ROADMAP.puedeDecidir());}
  por(){return(window.ROADMAP&&window.ROADMAP.nombre&&window.ROADMAP.nombre())||'';}
  novedades(){return window.ITERACIONES&&this.m.it?window.ITERACIONES.novedades(this.m.it,this.it.revisado):[];}
  guardarIteracion(){const B=window.ROADMAP;if(!B||!B.puedeEditar()||!B.guardarIteracion)return;Persist.pend=(Persist.pend||0)+1;
    B.guardarIteracion(this.it).catch(e=>toast('No se pudo guardar: '+e.message)).finally(()=>{Persist.pend--;});}
  moverVentana(infra,vid,{inicio,fin,estado,motivo}){
    if(!this.puedeEditar())throw new Error('Solo el Técnico, el Responsable o el Administrador mueven ventanas');
    if(!String(motivo||'').trim())throw new Error('Indica el motivo del movimiento');
    const mv=window.ITERACIONES.moverVentana(this.data,{infra,ventana:vid,inicio,fin,estado});
    this.it.movimientos.push({ts:new Date().toISOString(),por:this.por(),infra,ventana:vid,de:mv.de,a:mv.a,motivo:motivo.trim()});
    this.push('warn',`${infra} · ${vid} movida: ${D.fmt(mv.de.inicio)}–${D.fmt(mv.de.fin)} → ${D.fmt(inicio)}–${D.fmt(fin)}${mv.a.estado!==mv.de.estado?` (${mv.a.estado})`:''} · ${motivo.trim()}`);
    this.commit();this.guardarIteracion();}
  decidir(dec){
    if(!this.puedeDecidir())throw new Error('Las decisiones de iteración las toma el Responsable');
    const I=window.ITERACIONES;I.aplicarDecision(this.data,dec);this.compute();
    const h=this.m.it&&this.m.it.hitos[dec.hito],hu=h?I.huella(h):'';
    this.it.decisiones.push({id:'DI-'+Date.now().toString(36),...dec,motivo:String(dec.motivo).trim(),por:this.por(),ts:new Date().toISOString(),huella:hu});
    this.it.revisado[dec.hito]=hu;
    const ACC={pasar:'pasa a '+dec.destino,mantener:'se mantiene con riesgo',sacar:'sale del plan',replanificar:'se replanifica al '+(dec.fecha?D.fmt(dec.fecha):'')};
    this.push('info',`Decisión de iteración en ${dec.hito}: ${dec.elemento?dec.elemento.id+' ':''}${ACC[dec.accion]} · ${String(dec.motivo).trim()}`);
    this.save();render();this.guardarIteracion();}
  marcarRevisado(id){if(!this.puedeDecidir())return;const h=this.m.it&&this.m.it.hitos[id];if(!h)return;
    this.it.revisado[id]=window.ITERACIONES.huella(h);this.push('info',`${id} revisado.`);render();this.guardarIteracion();}
}
const DECST={NOMINAL:['Nominal','ok'],EN_RIESGO:['PNR en riesgo','warn'],FORZADA:['Ruta forzada','crit'],COMPROMETIDA:['Comprometida','info'],CRITICA:['Compromiso roto','crit'],INVIABLE:['Sin ruta viable','crit']};
const CAPST={OK:['Operativa','ok'],DEGRADADA:['Degradada','warn'],CRITICA:['Crítica','crit']};
const FAMST={'VIABLE':'ok','EN RIESGO':'warn','BLOQUEADA':'crit'};

/* ---------- interfaz ---------- */
const VIEWS=['cartera','sinergias','calendario','decisiones','capacidades','roadmap','iteraciones','grafos','datos'];
const ui={rcat:{entrega:true,calificacion:true,proyecto:true},view:'cartera',fam:null,gmode:'traza',gfam:'*',gonly:false,gfocus:null,sfocus:null,dtab:'familias',draft:null,dirty:false,errs:[],exp:'json',confirm:null,flash:null,impName:'',modal:null,htab:'inicio',open:new Set(),kpi:null,rfam:'*',rinc:null,rbase:true,rder:true,debug:false,dsev:'*',hlRow:null};
try{ui.debug=localStorage.getItem('sinermap.debug')==='1';}catch(e){}
let S;
const $=id=>document.getElementById(id);
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>t.hidden=true,2600);}

function render(){if(!S)return;
  const m=S.m,t=m.tot;
  $('scen').textContent=S.data.meta.nombre;
  $('fecha').value=S.data.meta.fechaSituacion;
  $('resetBtn').textContent=ui.confirm==='reset'?'Pulsa otra vez para confirmar':'Reiniciar simulación';
  $('resetBtn').classList.toggle('danger',ui.confirm==='reset');
  let dt=document.querySelector('#tabs a[data-v="debug"]');
  if(ui.debug&&!dt){dt=document.createElement('a');dt.href='#debug';dt.dataset.v='debug';dt.textContent='Debug';dt.className='cots';$('tabs').appendChild(dt);}else if(!ui.debug&&dt)dt.remove();
  document.querySelectorAll('#tabs a').forEach(a=>a.classList.toggle('on',a.dataset.v===ui.view));
  const dc=t.coste-t.baseline;
  $('kpis').innerHTML=`
    <div class="kpi" role="button" tabindex="0" data-act="kpi" data-k="familias" title="Ver detalle"><span class="row between"><span class="lbl">Familias</span></span><span class="v"><span class="ok">${t.viable}</span> · <span class="warn">${t.riesgo}</span> · <span class="crit">${t.bloq}</span></span><span class="s">viables · en riesgo · bloqueadas</span></div>
    <div class="kpi" role="button" tabindex="0" data-act="kpi" data-k="decisiones" title="Ver detalle"><span class="row between"><span class="lbl">Decisiones</span></span><span class="v"><span class="${t.forz?'crit':''}">${t.forz}</span> · <span class="${t.inv?'crit':''}">${t.inv}</span> · <span class="${t.pnrR?'warn':''}">${t.pnrR}</span></span><span class="s">forzadas · sin ruta · PNR ajustado (de ${t.nDec})</span></div>
    <div class="kpi" role="button" tabindex="0" data-act="kpi" data-k="ioc" title="Ver detalle"><span class="row between"><span class="lbl">Retraso IOC acumulado</span></span><span class="v ${t.slip?'warn':''}">${fmtNum(t.slip)} m</span><span class="s">suma de desplazamientos positivos</span></div>
    <div class="kpi" role="button" tabindex="0" data-act="kpi" data-k="cots" title="Ver detalle"><span class="row between"><span class="lbl">Dependencias COTS</span></span><span class="v ${t.cots?'cots':''}">${t.cots} / ${t.nDeps}</span><span class="s">desacopladas del núcleo compartido</span></div>`;
  ui._hl=null;
  $('view').innerHTML=({cartera:vCartera,sinergias:vSinergias,calendario:vCalendario,decisiones:vDecisiones,capacidades:vCapacidades,roadmap:vRoadmap,iteraciones:vIteraciones,grafos:vGrafos,datos:vDatos,debug:vDebug})[ui.view]();
  $('logn').textContent=S.log.length+' eventos';
  $('log').innerHTML=S.log.slice(0,80).map(e=>`<div class="ev ${e.level==='info'?'info':e.level}"><i></i><div><time>${new Date(e.t).toLocaleTimeString('es-ES')}</time><span style="color:var(--fg)">${esc(e.msg)}</span></div></div>`).join('')||'<p class="mute small">Sin eventos.</p>';
  if(ui.flash){const el=document.querySelector(`[data-node="${CSS.escape(ui.flash)}"]`);if(el)el.classList.add('flash');ui.flash=null;}
  if(ui.modal)renderOv();
  if(ui.hlRow&&ui.view==='datos'){const r=$(`r-${ui.hlRow.t}-${ui.hlRow.i}`);if(r){r.classList.add('hlrow');r.scrollIntoView({block:'center'});}ui.hlRow=null;}
}

/* Vista 1 · Cartera */
function vCartera(){
  const m=S.m;
  const rows=m.fams.map(x=>`<tr class="click" data-act="gofam" data-f="${esc(x.f.id)}">
    <td><b>${esc(x.f.alias)}</b><div class="mute small">${esc(x.f.clase||x.f.nombre)}</div></td>
    <td>${pill(x.estado,FAMST[x.estado])}<div class="chips" style="margin-top:4px">${x.mot.slice(0,4).map(([t,s])=>`<span class="chip ${t}">${esc(s)}</span>`).join('')}</div></td>
    <td class="num">${D.fmt(x.ioc)}<div class="small ${x.iocD>0?'warn':x.iocD<0?'ok':'mute'}">${fmtSign(x.iocD)} m</div></td>
    <td class="num r">${x.lines.length-x.cots}<span class="mute"> / </span><span class="${x.cots?'cots':'mute'}">${x.cots}</span></td>
    <td class="num r">${x.efect==null?'<span class="mute">—</span>':`<span class="${x.efect>=80?'ok':x.efect>=50?'warn':'crit'}">${fmtNum(x.efect)} %</span>`}</td></tr>`).join('');
  return `<section class="panel">
    <div class="row between"><h2>Estado de la cartera</h2><span class="mute small">Pulsa una familia para ver sus decisiones y capacidades</span></div>
    <div class="scroll"><table><thead><tr><th>Familia</th><th>Estado</th><th>IOC proyectado</th><th class="r">Núcleo / COTS</th><th class="r">Efectividad</th></tr></thead><tbody>${rows}</tbody></table></div>
  </section>
  <section class="panel">
    <h2>Cadena de impacto</h2>
    <div class="chain">
      <div class="link"><span class="src info">Sinergias</span><b>Nodo core</b><span class="small mute">Un fallo de ensayo baja el TRL, retrasa y bloquea a cada familia que lo consume.</span></div>
      <div class="link"><span class="src info">Roadmap</span><b>Infraestructura</b><span class="small mute">El retraso mueve la ventana de ensayo frente al PNR de cada ruta.</span></div>
      <div class="link"><span class="src cots">Puente</span><b>Decisión y ruta</b><span class="small mute">Si la ruta activa deja de ser viable se fuerza la alternativa; puede pasar el nodo a COTS.</span></div>
      <div class="link"><span class="src cots">Puente</span><b>Sinergia o COTS</b><span class="small mute">Menos consumidores del nodo suben la cuota del resto de familias.</span></div>
      <div class="link"><span class="src info">Resultado</span><b>Capacidad · IOC</b><span class="small mute">Se recalculan las capacidades del programa y el IOC proyectado.</span></div>
    </div>
    <p class="small mute" style="margin:0">Prueba rápida: en <a href="#sinergias" style="color:var(--accent)">Sinergias</a> simula el fallo del CN-04 Computador de misión. Cuatro familias quedan bloqueadas y HALCÓN-X fuerza su aviónica a la ruta legacy, que desacopla el nodo y degrada la interoperabilidad.</p>
  </section>`;
}

/* Vista 2 · Sinergias */
function vSinergias(){
  const m=S.m,F=m.fams,fi=S.data.meta.factorIntegracion;
  const head=F.map(x=>`<th title="${esc(x.f.nombre)}"><span class="${FAMST[x.estado]}">●</span> ${esc(x.f.alias)}</th>`).join('');
  const body=[...m.N.values()].map(n=>{
    const e=m.econ.get(n.id);
    const trl=Array.from({length:9},(_,i)=>`<i class="${i<n.trlEf?'on':i<n.trl?'lost':''}"></i>`).join('');
    const cells=F.map(x=>{const d=m.deps.find(y=>y.familia===x.f.id&&y.nodo===n.id);
      if(!d)return`<td><span class="cell none">·</span></td>`;
      const l=x.lines.find(y=>y.d.nodo===n.id);
      const cls=d.cotsEf?'cotsc':l.bloquea?'blk':l.riesgo?'rsk syn':'syn';
      const st=d.cotsEf?'COTS':l.bloquea?'bloqueada':l.riesgo?'en riesgo':'sinergia';
      const tip=`${x.f.alias} → ${n.nombre} · ${d.criticidad} · ${st}${d.gob?` · gobernada por ${d.gob}`:' · pulsa para alternar COTS'}`;
      return`<td><button class="cell ${cls}${d.gob?' gov':''}" data-act="cots" data-f="${esc(x.f.id)}" data-n="${esc(n.id)}" title="${esc(tip)}" aria-label="${esc(tip)}">${d.criticidad[0].toUpperCase()}</button></td>`;}).join('');
    return`<tr data-node="${esc(n.id)}"><td class="n">
      <div class="row between" style="gap:6px"><span><span class="mono mute small">${esc(n.codigo||n.id)}</span> <b>${esc(n.nombre)}</b></span>${n.fallo?pill('Fallo','crit'):''}</div>
      <div class="row small" style="gap:10px;margin-top:4px"><span class="trl" title="TRL ${n.trlEf} de 9">${trl}</span><span class="mono">TRL ${n.trlEf}</span><span class="mono ${n.riesgoEf>=S.data.meta.umbralRiesgo?'warn':'mute'}">riesgo ${Math.round(n.riesgoEf)}</span>${n.retraso?`<span class="mono crit">+${n.retraso} m</span>`:''}</div>
      <div style="margin-top:6px">${n.fallo?`<button class="btn sm" data-act="recover" data-id="${esc(n.id)}">Re-ensayo superado</button>`:`<button class="btn sm danger" data-act="fail" data-id="${esc(n.id)}">Simular fallo de ensayo</button>`}</div></td>
      ${cells}
      <td class="num r">${e.k}<span class="mute">/${e.kAll}</span></td></tr>`;}).join('');
  return`<section class="panel">
    <div class="row between"><h2>Matriz de sinergia</h2><span class="small mute">Qué familias comparten cada nodo tecnológico y con qué criticidad</span></div>
    <div class="legend">
      <span><span class="cell syn">C</span> sinergia</span><span><span class="cell rsk syn">A</span> en riesgo</span><span><span class="cell blk">C</span> bloqueada</span><span><span class="cell cotsc">M</span> COTS</span><span><span class="cell syn gov">C</span> gobernada por una decisión</span><span>C/A/M = criticidad crítica, alta, media</span>
    </div>
    <div class="scroll"><table class="mx"><thead><tr><th class="n">Nodo core</th>${head}<th class="r">Consum.</th></tr></thead><tbody>${body}</tbody></table></div>
  </section>${synDetail()}`;
}
function synDetail(){
  const m=S.m,F=m.fams,N=[...m.N.values()],t=m.tot;
  const standalone=F.reduce((a,x)=>a+x.f.costePlataforma,0)+m.deps.reduce((a,d)=>a+m.N.get(d.nodo).costeBase,0);
  const top=N.slice().sort((a,b)=>m.econ.get(b.id).k-m.econ.get(a.id).k)[0],fallos=N.filter(n=>n.fallo).length;
  return`<section class="mini">
    <div role="button" tabindex="0" data-act="kpi" data-k="radio" title="Ver detalle"><span class="row between"><span class="lbl">Mayor radio de impacto</span></span><span class="v warn">${top?m.econ.get(top.id).k:0} familias</span><span class="small mute">${esc(top?top.nombre:'Sin nodos')}</span></div>
    <div role="button" tabindex="0" data-act="kpi" data-k="cots" title="Ver detalle"><span class="row between"><span class="lbl">Enlaces en COTS</span></span><span class="v ${t.cots?'cots':''}">${t.cots} / ${t.nDeps}</span><span class="small mute">desacoplados del núcleo compartido</span></div>
    <div role="button" tabindex="0" data-act="kpi" data-k="fallos" title="Ver detalle"><span class="row between"><span class="lbl">Nodos en fallo</span></span><span class="v ${fallos?'crit':'ok'}">${fallos}</span><span class="small mute">${t.bloq} familia(s) bloqueada(s)</span></div></section>
  <div class="syncols" id="syncards">
    <section class="stack"><div class="row between"><h2>Nodos core</h2><div class="row"><button class="btn sm" data-act="tglall" data-p="n" data-v="1">Expandir todo</button><button class="btn sm" data-act="tglall" data-p="n" data-v="0">Contraer todo</button></div></div><div class="ncards">${N.map(nodeCard).join('')}</div></section>
    <section class="stack"><div class="row between"><h2>Familias de producto</h2><div class="row"><button class="btn sm" data-act="tglall" data-p="f" data-v="1">Expandir todo</button><button class="btn sm" data-act="tglall" data-p="f" data-v="0">Contraer todo</button></div></div>${F.map(famCard).join('')}</section></div>`;
}
function nodeCard(n){
  const m=S.m,e=m.econ.get(n.id),deps=m.deps.filter(d=>d.nodo===n.id),U=S.data.meta.umbralRiesgo;
  const blk=m.fams.filter(x=>x.bloq.some(l=>l.n.id===n.id)).length;
  const trl=Array.from({length:9},(_,i)=>`<i class="${i<n.trlEf?(n.fallo?'down':'on'):i<n.trl?'lost':''}"></i>`).join('');
  const rc=n.riesgoEf>=70?'crit':n.riesgoEf>=U?'warn':'ok';
  const chips=deps.map(d=>{const a=m.fams.find(x=>x.f.id===d.familia).f.alias;
    return`<span class="chip ${d.cotsEf?'cots strike':n.fallo?'crit':'info'}" title="${d.cotsEf?'Desacoplada (COTS)':'En sinergia · criticidad '+esc(d.criticidad)}${d.gob?' · gobernada por '+esc(d.gob):''}">${esc(a)}</span>`;}).join('');
  const op=ui.open.has('n:'+n.id),btn=n.fallo?`<button class="btn sm okb" data-act="recover" data-id="${esc(n.id)}">✓ Re-ensayo superado · restaurar TRL</button>`:`<button class="btn sm danger" data-act="fail" data-id="${esc(n.id)}">⚠ Simular fallo crítico de ensayo</button>`;
  const head=`<header class="row between" style="align-items:flex-start;flex-wrap:nowrap"><div style="min-width:0"><span class="lbl">${esc(n.codigo||n.id)} · ${esc(n.dominio||'')}</span><button class="tgl" data-act="tgl" data-k="n:${esc(n.id)}" aria-expanded="${op}"><span class="car">${op?'▼':'▶'}</span><span>${esc(n.nombre)}</span></button>${op?`<span class="small mute">${esc(n.descripcion||'')}</span>`:''}</div>${n.fallo?pill('Fallo crítico','crit'):pill('Nominal','ok')}</header>`;
  if(!op)return`<article class="card${n.fallo?' bad':''}" data-hn="${esc(n.id)}">${head}
    <div class="sumline"><span>TRL <b class="${n.fallo?'crit':''}">${n.trlEf}</b>/9</span><span>riesgo <b class="${rc}">${Math.round(n.riesgoEf)} %</b></span><span><b>${e.k}</b>/${e.kAll} familias</span>${n.fallo?`<span class="crit">+${n.retraso} m · bloquea ${blk}</span>`:''}</div>${btn}</article>`;
  return`<article class="card${n.fallo?' bad':''}" data-hn="${esc(n.id)}">${head}
    <div class="kv2">
      <div><div class="row between small mute"><span>TRL</span><span class="num ${n.fallo?'crit':''}">${n.trlEf}${n.fallo?` <span class="mute">(era ${n.trl})</span>`:''}</span></div><div class="trlb" title="TRL ${n.trlEf} de 9">${trl}</div></div>
      <div><div class="row between small mute"><span>Riesgo de desarrollo</span><span class="num">${Math.round(n.riesgoEf)} %</span></div><div class="rbar ${rc}"><i style="width:${n.riesgoEf}%"></i></div></div>
      
      
    </div>
    <div class="saving"><span class="small mute" style="text-align:right">${e.k} de ${e.kAll} familias<br>en sinergia</span></div>
    <div class="chips">${chips||'<span class="small mute">Sin consumidores</span>'}</div>
    ${n.fallo?`<div class="small crit mono">Retraso inducido: +${n.retraso} meses · bloquea ${blk} familia(s)</div>`:''}${btn}
  </article>`;
}
function famCard(x){
  const f=x.f,gobT=d=>`<span class="small mute">gobernada por ${esc(d.gob)} · cámbiala en Decisiones</span>`;
  const rows=x.lines.map(l=>{const{d,n}=l,a=`data-f="${esc(f.id)}" data-n="${esc(n.id)}"`;let mode,act;
    if(d.cotsEf){mode=pill('COTS','cots');act=d.gob?gobT(d):`<button class="btn sm" data-act="cots" ${a}>Reintegrar sinergia</button>`;}
    else if(l.bloquea){mode=pill('Bloqueo','crit');act=d.gob?gobT(d):`<button class="btn sm warnb cotsb" data-act="cots" ${a}>⇄ Romper sinergia y montar COTS</button>`;}
    else{mode=pill('Sinergia','info')+(l.riesgo?' <span class="small warn">▲ riesgo</span>':l.aviso?' <span class="small info" title="TRL por debajo del requerido; llega a tiempo al IOC">aviso TRL</span>':'');
      act=d.gob?gobT(d):`<button class="btn sm" data-act="cots" ${a} title="Sustituir el nodo por un producto comercial (COTS)">Pasar a COTS</button>`;}
    return`<li><div style="min-width:0;flex:1 1 220px"><div class="row" style="gap:6px">${mode}<span>${esc(n.nombre)}</span></div><div class="small mute mono">crit. ${esc(d.criticidad)} · TRL ${n.trlEf}${d.cotsEf?' · '+esc(n.cotsProveedor||''):''}</div></div>${act}</li>`;}).join('');
  const op=ui.open.has('f:'+f.id);
  return`<article class="card ${x.estado==='BLOQUEADA'?'bad':x.estado==='EN RIESGO'?'warnc':''}" data-hf="${esc(f.id)}">
    <header class="row between" style="align-items:flex-start;flex-wrap:nowrap"><div style="min-width:0"><span class="lbl">${esc((f.clase||'').toUpperCase())} · IOC ${D.fmt(f.iocBase)}${x.iocD>0?` <span class="crit">→ +${x.iocD} m</span>`:''}</span><button class="tgl" data-act="tgl" data-k="f:${esc(f.id)}" aria-expanded="${op}"><span class="car">${op?'▼':'▶'}</span><span>${esc(f.nombre)}</span></button></div>${pill(x.estado,FAMST[x.estado])}</header>
    <div class="mini4"><div><span class="lbl">Retraso IOC</span><b class="num ${x.iocD>0?'crit':x.iocD<0?'ok':''}">${x.iocD>0?'+'+x.iocD+' m':x.iocD<0?fmtSign(x.iocD)+' m':'En plazo'}</b></div></div>
    ${x.bloq.length?`<div class="banner"><b>Viabilidad bloqueada</b> por contagio desde: ${x.bloq.map(l=>esc(l.n.nombre)).join(', ')}. IOC desplazado <b class="num">+${x.nodeSlip} meses</b>.</div>`:''}
    ${op?`${x.cots?`<p class="small cots" style="margin:0">◆ ${x.cots} módulo(s) en COTS: menor soberanía tecnológica y dependencia de licencias de exportación.</p>`:''}
    <ul class="flines">${rows||'<li class="small mute">No consume nodos core.</li>'}</ul>`:`<div class="sumline"><span><b>${x.lines.length-x.cots}</b> nodos en sinergia</span><span><b class="${x.cots?'cots':''}">${x.cots}</b> en COTS</span>${x.mot.length?`<span>${x.mot.slice(0,3).map(([t,s])=>`<span class="${t}">${esc(s)}</span>`).join(' · ')}</span>`:''}</div>`}</article>`;
}

/* Vista 3 · Calendario */
function vCalendario(){
  const m=S.m,infra=[...m.I.values()],decs=[...m.res.values()],F=m.fams,MR=S.data.meta.margenRiesgo;
  const all=[m.hoy,...infra.flatMap(i=>[i.inicio,i.fin,i.fechaDisponible,i.finBase]),...decs.map(o=>o.dec.pnr),...decs.flatMap(o=>o.evals.map(e=>e.plazo)),...F.flatMap(x=>[x.f.iocBase,x.ioc])].sort();
  const a=D.add(all[0].slice(0,8)+'01',-1),b=D.add(all[all.length-1].slice(0,8)+'01',2);
  const L=210,W=1000,R=14,span=D.diff(a,b),X=d=>L+D.diff(a,d)/span*(W-L-R);
  const RH=24;let y=34;const g=[];
  const sec=t=>{g.push(`<text x="4" y="${y+14}" class="t-f" style="font-family:var(--f-disp);letter-spacing:.1em;font-size:11px">${esc(t)}</text>`);y+=22;};
  const tone=t=>({ok:'var(--ok)',warn:'var(--warn)',crit:'var(--crit)',info:'var(--accent)',mute:'var(--mute)'}[t]);
  sec('INFRAESTRUCTURAS');
  for(const i of infra){const act=i.dep.filter(d=>d.activa),mn=act.length?Math.min(...act.map(d=>d.mg)):null;
    const t=mn==null?'mute':mn<0?'crit':mn<MR?'warn':'ok';
    g.push(`<text x="4" y="${y+15}" class="t-f">${esc(i.id)}</text><text x="70" y="${y+15}" class="t-m">${esc(i.nombre.length>18?i.nombre.slice(0,17)+'…':i.nombre)}</text>`);
    g.push(`<rect x="${X(i.fechaDisponible)}" y="${y+5}" width="${Math.max(2,X(i.finBase)-X(i.fechaDisponible))}" height="14" rx="2" fill="none" stroke="var(--mute)" stroke-dasharray="3 2"/>`);
    g.push(`<rect x="${X(i.inicio)}" y="${y+5}" width="${Math.max(2,X(i.fin)-X(i.inicio))}" height="14" rx="2" fill="${tone(t)}" fill-opacity=".55" stroke="${tone(t)}"><title>${esc(i.nombre)}: ${D.fmt(i.inicio)} → ${D.fmt(i.fin)}</title></rect>`);
    if(i.retrasoMeses)g.push(`<text x="${X(i.fin)+5}" y="${y+16}" class="t-m">${fmtSign(i.retrasoMeses)} m</text>`);
    y+=RH;}
  y+=6;sec('PUNTOS DE NO RETORNO');
  for(const o of decs){const[lab,t]=DECST[o.estado],x=X(o.dec.pnr);
    g.push(`<text x="4" y="${y+15}" class="t-f">${esc(o.dec.id)}</text><text x="70" y="${y+15}" class="t-m">${esc(lab)}</text>`);
    g.push(`<line x1="${L}" x2="${W-R}" y1="${y+12}" y2="${y+12}" stroke="var(--line)"/>`);
    if(o.ruta.plazo){const px=X(o.ruta.plazo);g.push(`<line x1="${px}" x2="${px}" y1="${y+5}" y2="${y+19}" stroke="${tone(t)}" stroke-width="2"><title>Plazo propio ruta ${o.sel}: ${D.fmt(o.ruta.plazo)}</title></line>`);}
    g.push(`<path d="M${x} ${y+4}l8 8-8 8-8-8z" fill="${tone(t)}"><title>${esc(o.dec.nombre)} · PNR ${D.fmt(o.dec.pnr)}</title></path>`);
    g.push(`<text x="${x+11}" y="${y+16}" class="t-m">ruta ${esc(o.sel)}</text>`);y+=RH;}
  y+=6;sec('IOC POR FAMILIA');
  for(const x of F){const t=FAMST[x.estado],x0=X(x.f.iocBase),x1=X(x.ioc);
    g.push(`<text x="4" y="${y+15}" class="t-f">${esc(x.f.alias)}</text>`);
    if(Math.abs(x1-x0)>1)g.push(`<line x1="${x0}" x2="${x1}" y1="${y+12}" y2="${y+12}" stroke="${tone(t)}" stroke-width="2"/>`);
    g.push(`<circle cx="${x0}" cy="${y+12}" r="5" fill="var(--panel)" stroke="var(--mute)" stroke-width="1.5"><title>IOC base ${D.fmt(x.f.iocBase)}</title></circle>`);
    g.push(`<circle cx="${x1}" cy="${y+12}" r="5" fill="${tone(t)}"><title>IOC proyectado ${D.fmt(x.ioc)}</title></circle>`);
    if(x.iocD)g.push(`<text x="${Math.max(x0,x1)+9}" y="${y+16}" class="t-m">${fmtSign(x.iocD)} m</text>`);y+=RH;}
  const H=y+8;const grid=[];
  for(let d=D.add(a,0);d<=b;d=D.add(d,1)){const mo=+d.slice(5,7),xx=X(d.slice(0,8)+'01');
    if(mo===1){grid.push(`<line x1="${xx}" x2="${xx}" y1="22" y2="${H}" stroke="var(--line)"/><text x="${xx+3}" y="14" class="t-f">${d.slice(0,4)}</text>`);}
    else if(mo%3===1)grid.push(`<line x1="${xx}" x2="${xx}" y1="22" y2="${H}" stroke="var(--line)" stroke-dasharray="1 4"/><text x="${xx+3}" y="14" class="t-m">T${(mo+2)/3}</text>`);}
  const hx=X(m.hoy);grid.push(`<line x1="${hx}" x2="${hx}" y1="18" y2="${H}" stroke="var(--accent)" stroke-width="1.5"/><text x="${hx+3}" y="28" fill="var(--accent)">hoy</text>`);
  const svg=`<svg class="gantt" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Ventanas de oportunidad: infraestructuras, PNR e IOC">${grid.join('')}${g.join('')}</svg>`;
  const cards=infra.slice().sort((a,b)=>a.fin.localeCompare(b.fin)).map(infraCard).join('');
  const dl=[].map(i=>`<div class="dl">
    <div><b class="mono">${esc(i.id)}</b> ${esc(i.nombre)}<div class="small mute">${esc(i.ubicacion||'')} · base ${D.fmt(i.fechaDisponible)} + ${i.duracionMeses} m${(i.iocFamilias||[]).length?` · crítica para IOC de ${i.iocFamilias.map(id=>esc((S.m.fams.find(x=>x.f.id===id)||{f:{alias:id}}).f.alias)).join(', ')}`:''}</div>
      <div class="chips" style="margin-top:4px">${i.dep.map(d=>`<span class="chip ${d.mg<0?'crit':d.mg<MR?'warn':'ok'}" title="${d.activa?'ruta activa':'ruta alternativa'}">${esc(d.decId)}/${esc(d.rutaId)}${d.activa?'●':''} ${fmtSign(d.mg,1)} m</span>`).join('')||'<span class="small mute">sin rutas dependientes</span>'}</div></div>
    <div><label class="lbl" for="dly-${esc(i.id)}">Retraso</label><input type="range" id="dly-${esc(i.id)}" min="-3" max="12" step="1" value="${i.retrasoMeses}" data-delay="${esc(i.id)}"></div>
    <div class="num" style="text-align:right"><span id="dv-${esc(i.id)}" class="${i.retrasoMeses>0?'warn':''}">${fmtSign(i.retrasoMeses)} m</span><div class="small mute">fin ${D.fmt(i.fin)}</div></div></div>`).join('');
  return`<section class="panel"><div class="row between"><h2>Ventanas de oportunidad</h2><span class="small mute">Barra discontinua = ventana planificada · ◆ = PNR · ○ IOC base → ● IOC proyectado</span></div>
    <div class="scroll">${svg}</div></section>
    <section class="stack"><div class="row between"><h2>Cuellos de botella de infraestructura</h2><div class="row">${pill('Nominal','ok')}${pill('Margen < '+fmtNum(MR,1)+' m','warn')}${pill('PNR cruzado','crit')}</div></div>
    <p class="small mute" style="margin:0">Ordenadas por fin efectivo. Usa los botones o el deslizador para simular retrasos: el motor reevalúa los PNR al momento.</p>
    <div class="icards">${cards}</div></section>`;
}
function infraCard(i){
  const MR=S.data.meta.margenRiesgo,mn=i.dep.length?Math.min(...i.dep.map(d=>d.mg)):null;
  const[lab,t]=mn==null?['Sin dependencias','mutec']:mn<0?['Bloquea ruta','crit']:mn<MR?['En riesgo','warn']:['Nominal','ok'];
  const col={crit:'var(--crit)',warn:'var(--warn)',ok:'var(--ok)',mutec:'var(--line)'}[t];
  const ioc=(i.iocFamilias||[]).map(id=>(S.m.fams.find(x=>x.f.id===id)||{f:{alias:id}}).f.alias);
  const deps=i.dep.slice().sort((a,b)=>a.mg-b.mg).map(d=>`<li>${pill(fmtSign(d.mg,1)+' m',d.mg<0?'crit':d.mg<MR?'warn':'ok')}<b class="mono small">${esc(d.decId)} / Ruta ${esc(d.rutaId)}</b><span class="small mute" style="flex:1 1 140px">${esc(d.rutaNombre||'')}</span><span class="small ${d.activa?'info':'mute'}">${d.esPNR?'PNR':'Plazo'} ${D.fmt(d.plazo)}${d.activa?' · ruta activa':''}</span></li>`).join('');
  const b=(dd,txt,cls)=>`<button class="btn sm ${cls}" data-act="dly" data-id="${esc(i.id)}" data-d="${dd}">${txt}</button>`;
  return`<article class="card icard" style="--c:${col}">
    <header class="row between" style="align-items:flex-start;flex-wrap:nowrap"><div style="min-width:0"><div class="row" style="gap:6px"><span class="mono small info">${esc(i.id)}</span>${ioc.length?pill('Camino crítico IOC · '+ioc.join(', '),'info'):''}</div><h3>${esc(i.nombre)}</h3><span class="small mute">${esc(i.ubicacion||'')}${i.ubicacion?' · ':''}${i.duracionMeses} m de campaña</span></div>${pill(lab,t)}</header>
    <dl class="dl3"><div><dt>Inicio (base → efectivo)</dt><dd>${i.retrasoMeses?`${D.fmt(i.fechaDisponible)} → ${D.fmt(i.inicio)}`:D.fmt(i.inicio)}</dd></div><div><dt>Fin efectivo</dt><dd><b>${D.fmt(i.fin)}</b></dd></div><div><dt>Retraso</dt><dd id="dv-${esc(i.id)}" class="${i.retrasoMeses>0?'crit':i.retrasoMeses<0?'ok':''}">${fmtSign(i.retrasoMeses)} m</dd></div></dl>
    <div class="ctrls">${b(-1,'−1 m','')}${b(1,'+1 m','warnb')}${b(3,'+3 m','danger')}<button class="btn sm" data-act="dly0" data-id="${esc(i.id)}">Reset</button>
      <label><span>−3</span><input type="range" id="dly-${esc(i.id)}" min="-3" max="12" step="1" value="${i.retrasoMeses}" data-delay="${esc(i.id)}" aria-label="Retraso en meses de ${esc(i.nombre)}"><span>+12</span></label></div>
    <div><span class="lbl">Rutas dependientes · margen frente a PNR o plazo</span><ul class="flines">${deps||'<li class="small mute">Ninguna ruta depende de esta infraestructura.</li>'}</ul></div>${ventanasInfra(i)}</article>`;
}

/* Fecha legible de datos guardados que no se validan (iteracion): nunca HTML sin escapar ni excepción. */
const fF=s=>D.valid(s)?D.fmt(s):esc(String(s??'—'));
const fT=s=>D.valid(s)?D.fmt(s):String(s??'—');
/* Ventanas de una infraestructura en su tarjeta: mover con motivo (Técnico, Responsable, Administrador) e historial. */
function ventanasInfra(i){
  const vs=(S.data.ventanas||[]).filter(v=>v.infra===i.id),ed=S.puedeEditar(),mov=(S.it.movimientos||[]).filter(x=>x.infra===i.id);
  const tono=e=>e==='cancelada'?'crit':e==='prevista'?'mutec':'ok';
  const form=v=>`<div class="vmov row" style="flex-basis:100%;gap:6px;align-items:flex-end">
    <label class="small">Inicio <input type="date" id="vm-ini" value="${esc(v.inicio)}"></label><label class="small">Fin <input type="date" id="vm-fin" value="${esc(v.fin)}"></label>
    <label class="small">Estado <select id="vm-est">${ESTADOS_VENTANA.map(e=>`<option ${e===v.estado?'selected':''}>${e}</option>`).join('')}</select></label>
    <label class="small" style="flex:1 1 180px">Motivo <input id="vm-mot" style="width:100%" placeholder="Por qué cambia la disponibilidad"></label>
    <button class="btn sm" data-act="vmov">Guardar</button></div>`;
  const filas=vs.map(v=>{const ab=ui.vmov&&ui.vmov.i===i.id&&ui.vmov.v===v.id,movida=v.inicio!==v.inicioPlan||v.fin!==v.finPlan;
    return`<li><b class="mono small">${esc(v.id)}</b><span class="small" style="flex:1 1 160px">${D.fmt(v.inicio)} → ${D.fmt(v.fin)}${movida?` <span class="mute">(plan ${D.fmt(v.inicioPlan)} → ${D.fmt(v.finPlan)})</span>`:''}</span>${pill(v.estado,tono(v.estado))}
      ${ed?`<button class="btn sm" data-act="vmovabrir" data-i="${esc(i.id)}" data-v="${esc(v.id)}">${ab?'Cerrar':'Mover'}</button>`:''}${ab?form(v):''}</li>`;}).join('');
  const de=x=>x.de||{},aa=x=>x.a||{};
  const hist=mov.slice().reverse().map(x=>`<li>${esc(new Date(x.ts).toLocaleDateString('es-ES'))} · ${esc(x.ventana)}: ${fF(de(x).inicio)}–${fF(de(x).fin)} → ${fF(aa(x).inicio)}–${fF(aa(x).fin)}${aa(x).estado!==de(x).estado?' ('+esc(aa(x).estado)+')':''} · ${esc(x.motivo)}${x.por?' · '+esc(x.por):''}</li>`).join('');
  return`<div><span class="lbl">Ventanas de oportunidad</span><ul class="flines">${filas||'<li class="small mute">Sin ventanas.</li>'}</ul>${hist?`<span class="lbl">Movimientos</span><ul class="vhist small" style="margin:4px 0 0;padding-left:18px">${hist}</ul>`:''}</div>`;
}

/* De cuándo son los datos reales de cada módulo enlazado (o que falta su resumen). */
function fuentesReales(){const f=(window.ROADMAP&&window.ROADMAP.reales&&window.ROADMAP.reales.fuentes)||[];if(!f.length)return'';
  return`<p class="small mute fuentes" style="margin:0">Datos reales: ${f.map(x=>x.falta?`<b class="warn">${esc(x.nombre)}: sin resumen publicado</b> (se publica al abrir ese módulo con permiso de edición)`:`${esc(x.nombre)} ${x.generado&&!isNaN(new Date(x.generado))?'actualizado el '+esc(new Date(x.generado).toLocaleString('es-ES')):'(sin fecha)'}`).join(' · ')}</p>`;}
/* Vista · Iteraciones: si cada hito entra en su fecha por ventanas, ensayos, nodos y hitos requeridos; decisiones. */
const ORIG={real:'Reales',previsto:'Previstos',mixto:'Mixtos'};
const ITST={cumplido:['Cumplido','ok'],'cumplido-tarde':['Cumplido con retraso','warn'],entra:['Entra','ok'],riesgo:['En riesgo','warn'],'no-entra':['No entra','crit']};
const ACC_IT=[['pasar','Pasar a otro hito'],['mantener','Mantener con riesgo'],['sacar','Sacar del plan'],['replanificar','Replanificar']];
function decForm(h){
  ui.itacc=ui.itacc||{};const id=esc(h.id),acc=ui.itacc[h.id]||'pasar',els=window.ITERACIONES.elementosDe(h),oc=c=>c?'':' hidden';
  const dest=S.data.incrementos.filter(x=>x.familia===h.familia&&x.fecha>h.fecha&&x.id!==h.id).sort((a,b)=>a.fecha.localeCompare(b.fecha));
  return`<div class="itdec row" style="gap:6px;align-items:flex-end;margin-top:8px">
    <label class="small">Acción <select id="itd-acc-${id}" data-itacc="${id}">${ACC_IT.map(([k,t])=>`<option value="${k}" ${k===acc?'selected':''}>${t}</option>`).join('')}</select></label>
    <label class="small"${oc(acc==='pasar'||acc==='sacar')}>Elemento <select id="itd-elem-${id}">${els.map(e=>`<option value="${e.tipo}:${esc(e.id)}">${e.tipo} ${esc(e.id)}</option>`).join('')||'<option value="">(sin elementos)</option>'}</select></label>
    <label class="small"${oc(acc==='pasar')}>Destino <select id="itd-dest-${id}">${dest.map(x=>`<option value="${esc(x.id)}">${esc(x.id)} · ${esc(x.nombre)} (${D.fmt(x.fecha)})</option>`).join('')||'<option value="">(no hay hitos posteriores)</option>'}</select></label>
    <label class="small"${oc(acc==='replanificar')}>Fecha nueva <input type="date" id="itd-fecha-${id}" data-itfecha="${id}" value="${esc(ui.itfecha&&ui.itfecha[h.id]||h.fecha)}"></label>
    <label class="small" style="flex:1 1 200px">Motivo <input id="itd-mot-${id}" data-itmot="${id}" value="${esc(ui.itmot&&ui.itmot[h.id]||'')}" style="width:100%"></label>
    <button class="btn sm" data-act="itdec" data-id="${id}">Registrar decisión</button></div>`;
}
function hitoCard(h,nov){
  const e=S.m.it.hitos[h.id];if(!e)return'';const[l,t]=ITST[e.estado],esN=nov.has(h.id),dec=S.puedeDecidir();
  const decs=(S.it.decisiones||[]).filter(d=>d.hito===h.id).slice().reverse();
  const ACCT={pasar:d=>`${d.elemento?d.elemento.id:''} pasa a ${d.destino}`,mantener:()=>'Se mantiene con riesgo',sacar:d=>`${d.elemento?d.elemento.id:''} sale del plan`,replanificar:d=>`Replanificado al ${fT(d.fecha)}`};
  return`<article class="card icard hito" data-id="${esc(h.id)}" style="--c:${TV[t==='ok'?'ok':t]}">
    <header class="row between" style="align-items:flex-start"><div style="min-width:0"><div class="row" style="gap:6px"><span class="mono small info">${esc(h.id)}</span><span class="small mute">${esc(famAlias(h.familia))} · ${esc(h.tipo)}</span></div><h3>${esc(h.nombre)}</h3></div>
      <div class="row" style="gap:6px">${esN?'<span class="pill warn novedad">Novedad</span>':''}<span class="pill ${t} estado">${l}</span></div></header>
    <dl class="dl3"><div><dt>Objetivo</dt><dd>${D.fmt(h.fecha)}</dd></div><div><dt>${e.estado==='cumplido-tarde'?'Terminado':'Posible'}</dt><dd><b class="${t}">${D.fmt(e.fechaPosible)}</b></dd></div><div><dt>Datos</dt><dd class="origen">${ORIG[e.origen]||'Previstos'}</dd></div></dl>
    <ul class="causas small" style="margin:0;padding-left:18px">${e.causas.map(c=>`<li>${esc(c.texto)}</li>`).join('')||'<li class="mute">Nada lo retrasa.</li>'}</ul>
    ${window.ROADMAP&&window.ROADMAP.abrirTrazas?`<div class="row" style="justify-content:flex-end"><button class="btn sm ghost" data-act="ittrz" data-id="${esc(h.id)}" title="Enlazar el hito, sus ensayos, nodos y capacidades con la PBS, V&V, Calificación y Requisitos">Datos reales…</button></div>`:''}
    ${dec&&(e.estado==='riesgo'||e.estado==='no-entra')?decForm(h):''}
    ${dec&&esN?`<div><button class="btn sm" data-act="itrev" data-id="${esc(h.id)}">Marcar revisado</button></div>`:''}
    ${decs.length?`<ul class="decisiones small" style="margin:0;padding-left:18px">${decs.map(d=>`<li><b>${esc((ACCT[d.accion]||(()=>String(d.accion)))(d))}</b> · ${esc(d.motivo)}${d.por?' · '+esc(d.por):''} · ${esc(new Date(d.ts).toLocaleDateString('es-ES'))}</li>`).join('')}</ul>`:''}
  </article>`;
}
function vIteraciones(){
  const it=S.m.it;if(!it)return`<section class="panel"><p class="mute">Las iteraciones solo están disponibles dentro de Vértice.</p></section>`;
  const ds=S.data,hs=ds.incrementos.slice().sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.id.localeCompare(b.id)),nov=new Set(S.novedades());
  const vs=ds.ventanas||[],infras=ds.infraestructuras.filter(i=>vs.some(v=>v.infra===i.id));
  const all=[S.m.hoy,...vs.flatMap(v=>[v.inicio,v.fin,v.inicioPlan,v.finPlan]),...hs.flatMap(h=>[h.fecha,it.hitos[h.id]&&it.hitos[h.id].fechaPosible]).filter(Boolean),...Object.values(it.ensayos).map(e=>e.fin).filter(Boolean)].sort();
  const a=D.add(all[0].slice(0,8)+'01',-1),b=D.add(all[all.length-1].slice(0,8)+'01',2);
  const L=210,W=1000,R=14,span=D.diff(a,b),X=d=>L+D.diff(a,d)/span*(W-L-R),RH=24;let y=34;const g=[];
  const sec=t=>{g.push(`<text x="4" y="${y+14}" class="t-f" style="font-family:var(--f-disp);letter-spacing:.1em;font-size:11px">${esc(t)}</text>`);y+=22;};
  sec('VENTANAS Y ENSAYOS');
  for(const i of infras){
    g.push(`<text x="4" y="${y+15}" class="t-f">${esc(i.id)}</text><text x="70" y="${y+15}" class="t-m">${esc(trunc(i.nombre,18))}</text>`);
    for(const v of vs.filter(v=>v.infra===i.id)){
      g.push(`<rect x="${X(v.inicioPlan)}" y="${y+5}" width="${Math.max(2,X(v.finPlan)-X(v.inicioPlan))}" height="14" rx="2" fill="none" stroke="var(--mute)" stroke-dasharray="3 2"/>`);
      const st=v.estado==='cancelada'?'fill="none" stroke="var(--crit)"':v.estado==='prevista'?'fill="url(#it-rayas)" stroke="var(--accent)"':'fill="var(--accent)" fill-opacity=".45" stroke="var(--accent)"';
      g.push(`<rect x="${X(v.inicio)}" y="${y+5}" width="${Math.max(2,X(v.fin)-X(v.inicio))}" height="14" rx="2" ${st}><title>${esc(i.id)} · ${esc(v.id)}: ${D.fmt(v.inicio)} → ${D.fmt(v.fin)} (${v.estado})</title></rect>`);
      if(v.inicio!==v.inicioPlan)g.push(`<line x1="${X(v.inicioPlan)}" x2="${X(v.inicio)}" y1="${y+2}" y2="${y+2}" style="stroke:var(--warn)" stroke-width="1.5" marker-end="url(#mk-warn)"/>`);
      g.push(`<text x="${X(v.inicio)+3}" y="${y+16}" class="t-m">${esc(v.id)}</text>`);}
    for(const[eid,e]of Object.entries(it.ensayos))if(e.infra===i.id&&e.ventana)g.push(`<rect x="${X(e.inicio)}" y="${y+20}" width="${Math.max(2,X(e.fin)-X(e.inicio))}" height="3" style="fill:var(--fg)"><title>${esc(eid)}: ${D.fmt(e.inicio)} → ${D.fmt(e.fin)}</title></rect>`);
    y+=RH+4;}
  y+=6;sec('HITOS');
  for(const h of hs){const e=it.hitos[h.id];if(!e)continue;const t=ITST[e.estado][1],x0=X(h.fecha),x1=X(e.fechaPosible);
    g.push(`<text x="4" y="${y+15}" class="t-f">${esc(h.id)}</text><text x="70" y="${y+15}" class="t-m">${esc(trunc(h.nombre,18))}</text>`);
    if(Math.abs(x1-x0)>1)g.push(`<line x1="${x0}" x2="${x1}" y1="${y+12}" y2="${y+12}" stroke="${TV[t]}" stroke-width="2"${e.origen==='real'?'':' stroke-dasharray="5 3"'}/>`);
    g.push(`<path d="M${x0} ${y+5}l7 7-7 7-7-7z" style="fill:var(--panel);stroke:var(--mute)" stroke-width="1.5"><title>Objetivo ${D.fmt(h.fecha)}</title></path>`);
    g.push(`<path d="M${x1} ${y+5}l7 7-7 7-7-7z" fill="${TV[t]}"><title>Posible ${D.fmt(e.fechaPosible)} · ${ITST[e.estado][0]}</title></path>`);y+=RH;}
  const H=y+8,grid=[];
  for(let d=a;d<=b;d=D.add(d,1)){const mo=+d.slice(5,7),xx=X(d.slice(0,8)+'01');
    if(mo===1)grid.push(`<line x1="${xx}" x2="${xx}" y1="22" y2="${H}" stroke="var(--line)"/><text x="${xx+3}" y="14" class="t-f">${d.slice(0,4)}</text>`);
    else if(mo%3===1)grid.push(`<line x1="${xx}" x2="${xx}" y1="22" y2="${H}" stroke="var(--line)" stroke-dasharray="1 4"/>`);}
  const hx=X(S.m.hoy);grid.push(`<line x1="${hx}" x2="${hx}" y1="18" y2="${H}" stroke="var(--accent)" stroke-width="1.5"/><text x="${hx+3}" y="28" fill="var(--accent)">hoy</text>`);
  const svg=`<svg class="gantt" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Ventanas, ensayos e hitos">${markers()}<defs><pattern id="it-rayas" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" style="fill:var(--accent)" fill-opacity=".5"/></pattern></defs>${grid.join('')}${g.join('')}</svg>`;
  const vis=ui.itnov?hs.filter(h=>nov.has(h.id)):hs;
  return`<section class="panel"><div class="row between"><h2>Iteraciones</h2><span class="small mute">Contorno discontinuo = ventana planificada · rayada = prevista · ◇ objetivo → ◆ fecha posible · línea continua = datos reales, discontinua = previstos</span></div>
    <div class="scroll">${svg}</div></section>
    <section class="stack"><div class="row between"><h2>Hitos</h2><button class="btn sm ${nov.size?'warnb':''}" data-act="itnov" aria-pressed="${!!ui.itnov}">${ui.itnov?'Ver todos':'Novedades · '+nov.size}</button></div>
    <p class="small mute" style="margin:0">Un hito entra si sus ensayos caben en una ventana, sus nodos están listos y los hitos que requiere se cumplen a tiempo. Si no entra, el Responsable decide: pasar un elemento al siguiente hito, mantenerlo con riesgo, sacarlo del plan o replanificar. Lo enlazado por traza con la PBS (fecha de fin y avance), con V&amp;V (resultado del ensayo) y con Calificación (requisitos cerrados) sustituye a lo previsto; «Datos» indica si el hito se evalúa con datos reales, previstos o mixtos.</p>
    ${fuentesReales()}
    <div class="icards" id="it-lista">${vis.map(h=>hitoCard(h,nov)).join('')||'<p class="small mute">Sin novedades.</p>'}</div></section>`;
}

/* Vista 4 · Decisiones */
function vDecisiones(){
  const m=S.m;
  if(!ui.fam||!m.fams.some(x=>x.f.id===ui.fam)){const w=m.fams.find(x=>x.decs.length)||m.fams[0];ui.fam=w&&w.f.id;}
  const fam=m.fams.find(x=>x.f.id===ui.fam);
  const chips=m.fams.map(x=>`<button class="${x.f.id===ui.fam?'on':''}" data-act="fam" data-f="${esc(x.f.id)}"><span class="${FAMST[x.estado]}">●</span> ${esc(x.f.alias)}${x.decs.length?` <span class="mute">${x.decs.length}</span>`:''}</button>`).join('');
  if(!fam)return`<section class="panel"><p class="mute">No hay familias. Añádelas en Datos.</p></section>`;
  const capName=id=>{const c=S.data.capacidades.find(x=>x.id===id);return c?c.corto:id;};
  const decHTML=fam.decs.slice().sort((a,b)=>a.dec.pnr.localeCompare(b.dec.pnr)).map(o=>{
    const[lab,t]=DECST[o.estado];
    const routes=o.evals.map(e=>{const isSel=e.r.rutaId===o.sel,dis=o.committed||(!e.viable&&!isSel);
      const st=e.viable?(e.riesgo?pill('Viable · margen ajustado','warn'):pill('Viable','ok')):pill('Bloqueada','crit');
      const efs=e.ef.map(x=>{const c=S.data.capacidades.find(y=>y.id===x.capacidadId);const w=c&&worse(c,x.pct);return`<span class="chip ${w?'crit':'ok'}">${esc(capName(x.capacidadId))} ${fmtSign(x.pct)} %</span>`;}).join('');
      const nodes=[...(e.r.usaNodos||[]).map(id=>`<span class="chip ${e.rn.find(z=>z.nid===id&&!z.ok)?'crit':'info'}">usa ${esc((S.data.nodos.find(n=>n.id===id)||{}).codigo||id)}</span>`),...(e.r.cotsNodos||[]).map(id=>`<span class="chip cots">COTS ${esc((S.data.nodos.find(n=>n.id===id)||{}).codigo||id)}</span>`)].join('');
      return`<button class="route${isSel?' sel':''}${!e.viable?' blocked':''}" data-act="route" data-d="${esc(o.dec.id)}" data-r="${esc(e.r.rutaId)}" ${dis?'disabled':''} aria-pressed="${isSel}">
        <div class="row between"><span class="t">Ruta ${esc(e.r.rutaId)} · ${esc(e.r.nombre)}</span>${st}</div>
        <span class="small mute">${esc(e.r.descripcion||'')}</span>
        <div class="chips">${e.r.referencia?'<span class="chip">referencia</span>':''}${e.r.plazo?`<span class="chip">plazo ${D.fmt(e.r.plazo)}</span>`:''}${e.ri.map(c=>`<span class="chip ${c.ok?(c.mg<S.data.meta.margenRiesgo?'warn':'ok'):'crit'}">${esc(c.iid)} ${fmtSign(c.mg,1)} m</span>`).join('')}${(e.r.requiereRutas||[]).map(q=>`<span class="chip ${e.rr.find(z=>z.decision===q.decision&&z.ruta===q.ruta&&z.ok)?'ok':'crit'}">req. ${esc(q.decision)}=${esc(q.ruta)}</span>`).join('')}${nodes}${e.r.iocMeses?`<span class="chip">IOC ${fmtSign(e.r.iocMeses)} m</span>`:''}</div>
        ${efs?`<div class="chips">${efs}</div>`:''}
        ${e.mot.length?`<div class="small crit">${e.mot.map(esc).join('<br>')}</div>`:''}
      </button>`;}).join('');
    return`<article class="dec">
      <div class="row between"><div><span class="mono mute small">${esc(o.dec.id)}</span> <h3 style="display:inline">${esc(o.dec.nombre)}</h3></div>${pill(lab,t)}</div>
      <div class="small mute">PNR ${D.fmt(o.dec.pnr)} · ${o.committed?'vencido: decisión comprometida':`faltan ${fmtNum(o.meses,1)} meses`}${o.dec.descripcion?' · '+esc(o.dec.descripcion):''}</div>
      ${o.dec.forzada&&o.dec.causa?`<div class="banner">Cambio forzado desde la ruta ${esc(o.dec.causa.desde)}: ${esc((o.dec.causa.mot||[]).join('; '))}</div>`:''}
      <div class="fork"><div class="dia ${t}" title="Nodo de decisión ${esc(o.dec.id)}"><i></i></div>
        <div class="br"><svg viewBox="0 0 44 100" preserveAspectRatio="none" aria-hidden="true">${forkPaths(o)}</svg></div>
        <div class="rs">${routes}</div></div></article>`;}).join('');
  const caps=fam.caps.map(c=>{const[l,t]=CAPST[c.estado];const d=Math.abs(c.valor)<200?1:0;
    return`<tr><td><b>${esc(c.corto)}</b><div class="small mute">${esc(c.nombre)}</div></td>
      <td class="num r">${fmtNum(c.valor,d)} <span class="mute small">${esc(c.unidad||'')}</span></td>
      <td class="num r ${Math.abs(c.dPct)<.05?'mute':worse(c,c.dPct)?'crit':'ok'}">${fmtSign(c.dPct,1)} %</td>
      <td class="num r mute">${fmtNum(c.objetivo,d)} / ${fmtNum(c.umbral,d)}</td>
      <td><div class="bar"><i style="width:${(c.score*100).toFixed(0)}%;background:var(--${t==='ok'?'ok':t==='warn'?'warn':'crit'})"></i></div></td>
      <td>${pill(l,t)}</td></tr>`;}).join('');
  return`<section class="panel"><div class="tchips">${chips}</div>
    <div class="row between"><div><h2>${esc(fam.f.alias)}</h2><span class="small mute">${esc(fam.f.nombre)} · IOC ${D.fmt(fam.ioc)} (${fmtSign(fam.iocD)} m: rutas ${fmtSign(fam.iocShift)}, infraestructura ${fmtSign(fam.infraSlip)}, nodos ${fmtSign(fam.nodeSlip)})</span></div>${pill(fam.estado,FAMST[fam.estado])}</div>
    <div class="chips">${fam.mot.map(([t,s])=>`<span class="chip ${t}" title="${t==='info'?'Aviso: no cambia el estado':'Causa del estado'}">${t==='info'?'aviso · ':''}${esc(s)}</span>`).join('')||'<span class="small mute">Sin incidencias ni avisos.</span>'}</div></section>
    ${fam.decs.length?`<section class="stack">${decHTML}</section>`:`<section class="panel"><p class="mute" style="margin:0">Esta familia no tiene decisiones modeladas. Añádelas en Datos (tablas Decisiones, Rutas y Efectos).</p></section>`}
    ${fam.caps.length?`<section class="panel"><div class="row between"><div><h2>Capacidades</h2><span class="small mute">${fam.caps.filter(c=>c.estado==='OK').length} operativas · ${fam.caps.filter(c=>c.estado==='DEGRADADA').length} degradadas · ${fam.caps.filter(c=>c.estado==='CRITICA').length} críticas${fam.efect==null?'':` · efectividad ${fmtNum(fam.efect)} %`}</span></div><a class="btn" href="#capacidades" style="text-decoration:none">Ver matriz de capacidades</a></div></section>`:''}`;
}

/* Vista · Roadmap */
const INCST={PLANIFICADO:['Planificado','info'],ENTREGADO:['Entregado','ok'],RETRASADO:['Retrasado','warn'],'EN RIESGO':['En riesgo','warn'],BLOQUEADO:['Bloqueado','crit']};
function incMarker(tipo,x,y,tone,ghost){const c=TV[tone],hueco=tipo==='demostrador'||tipo==='calificacion-componente'||tipo==='hito-plan',st=ghost?`style="fill:var(--panel);stroke:var(--mute)" stroke-dasharray="2 2"`:`style="fill:${hueco?'var(--panel)':c};stroke:${c}"`;
  if(catHito(tipo)==='calificacion'){const r=tipo==='calificacion-sistema'?7:6,ck=ghost?'var(--mute)':tipo==='calificacion-sistema'?'var(--panel)':c;
    return`<rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" rx="1.5" ${st} stroke-width="2"/><path d="M${x-r/2} ${y}l${r/3} ${r/2.5} ${r*.6}-${r}" fill="none" style="stroke:${ck}" stroke-width="1.8"/>`;}
  if(tipo==='revision')return`<path d="M${x-4} ${y+8}V${y-8}h10l-3 4 3 4h-10" ${st} stroke-width="2" stroke-linejoin="round"/>`;
  if(tipo==='hito-plan')return`<path d="M${x-3} ${y+7}V${y-7}l9 4-9 4" ${st} stroke-width="2" stroke-linejoin="round"/>`;
  if(tipo==='IOC'||tipo==='FOC'){const r=tipo==='FOC'?9:8;return`<path d="M${x} ${y-r}l${r} ${r}-${r} ${r}-${r}-${r}z" ${st} stroke-width="2"/>`;}
  return`<circle cx="${x}" cy="${y}" r="${tipo==='demostrador'?5.5:tipo==='mejora'?4.5:6.5}" ${st} stroke-width="2"/>`;}
function vRoadmap(){
  const m=S.m,MPT=+S.data.meta.mesesPorTRL||18,fsel=ui.rfam,F=m.fams.filter(x=>fsel==='*'||x.f.id===fsel);
  const chips=`<div class="tchips"><button class="${fsel==='*'?'on':''}" data-act="rfam" data-f="*">Todas</button>${m.fams.map(x=>`<button class="${fsel===x.f.id?'on':''}" data-act="rfam" data-f="${esc(x.f.id)}"><span class="${FAMST[x.estado]}">●</span> ${esc(x.f.alias)}</button>`).join('')}</div>`;
  const top=`<section class="panel"><div class="row between"><div><h2>Roadmap de producto</h2><span class="small mute">Evolución de cada familia en el tiempo: cada hito incorpora capacidades y nodos core. El grosor de la banda crece con las capacidades en servicio.</span></div>
    <div class="row small"><label class="row mute" style="gap:5px"><input type="checkbox" id="rbase" ${ui.rbase?'checked':''}> Comparar con el plan</label><label class="row mute" style="gap:5px"><input type="checkbox" id="rder" ${ui.rder?'checked':''}> Hitos del motor</label></div></div>${chips}</section>`;
  if(!m.incs.length&&!F.length)return top+`<section class="panel"><p class="mute" style="margin:0">No hay familias. Añádelas en Datos.</p></section>`;
  const incOf=id=>m.incs.filter(z=>z.familia===id);
  const der=x=>{if(!ui.rder)return[];const o=[];
    x.lines.filter(l=>l.gap>0&&!l.d.cotsEf).forEach(l=>{const d=D.add(m.hoy,Math.ceil(l.gap*MPT));o.push({d,k:'trl',tone:l.trlRiesgo?'warn':'info',t:`${l.n.codigo||l.n.id} alcanza TRL ${x.f.trlRequerido} (${D.fmt(d)})${l.trlRiesgo?': después del IOC':''}`});});
    x.decs.forEach(o2=>o.push({d:o2.dec.pnr,k:'pnr',tone:DECST[o2.estado][1],t:`PNR ${o2.dec.id} ${o2.dec.nombre} (${D.fmt(o2.dec.pnr)}) · ${DECST[o2.estado][0]}`}));
    [...m.I.values()].filter(i=>(i.iocFamilias||[]).includes(x.f.id)).forEach(i=>o.push({d:i.fin,k:'inf',tone:i.retrasoMeses>0?'warn':'mute',t:`Fin ${i.id} ${i.nombre} (${D.fmt(i.fin)})`}));
    // revisiones del proyecto (hitos de los nodos raíz de Planificación, en Vértice)
    // (sugerencias en gris: dejan de verse en la familia donde se añaden como hito, con «Añadir desde Planificación»)
    if(ui.rcat.proyecto){const ya=revAnadidas(x.f.id);(((window.ROADMAP||{}).reales||{}).revisiones||[]).filter(h=>!ya.has(String(h.id))).forEach(h=>o.push({d:h.fecha,k:'rev',tone:'mute',n:h.nombre,h:h.id,f:x.f.id,t:`Revisión ${h.nombre} (${D.fmt(h.fecha)}) · Planificación · pulsa para añadirla a ${x.f.alias}`}));}return o;};
  const dates=[m.hoy,...F.flatMap(x=>[x.f.iocBase,x.ioc,...incOf(x.f.id).flatMap(z=>[z.fecha,z.proj]),...der(x).map(z=>z.d)])].sort();
  const a=D.add(dates[0].slice(0,5)+'01-01',0),b=D.add(dates[dates.length-1].slice(0,8)+'01',8);
  const L=178,W=1000,R=16,span=D.diff(a,b),X=d=>L+D.diff(a,d)/span*(W-L-R),LH=92,T=30,H=T+F.length*LH+8;
  const maxC=Math.max(1,...F.map(x=>incOf(x.f.id).reduce((s2,z)=>s2+z.cps.length,0)));
  const g=[];
  for(let y=+a.slice(0,4);y<=+b.slice(0,4);y++){const xx=X(`${y}-01-01`);if(xx<L||xx>W-R)continue;
    g.push(`<line x1="${xx}" x2="${xx}" y1="${T-8}" y2="${H}" style="stroke:var(--line)"/><text x="${xx+4}" y="${T-12}" font-size="11" style="fill:var(--fg)">${y}</text>`);
    [4,7,10].forEach(q=>{const qx=X(`${y}-${String(q).padStart(2,'0')}-01`);if(qx>L&&qx<W-R)g.push(`<line x1="${qx}" x2="${qx}" y1="${T-4}" y2="${H}" style="stroke:var(--line)" stroke-dasharray="1 4"/>`);});}
  F.forEach((x,j)=>{const y0=T+j*LH,mid=y0+44,f=x.f,t=FAMST[x.estado],list=incOf(f.id),hasIOC=list.some(z=>z.tipo==='IOC');
    if(j)g.push(`<line x1="0" x2="${W}" y1="${y0}" y2="${y0}" style="stroke:var(--line)"/>`);
    g.push(`<g data-act="rgo" data-f="${esc(f.id)}" style="cursor:pointer"><text x="6" y="${mid-8}" font-size="12.5" style="fill:var(--fg);font-family:var(--f-disp);font-weight:600">${esc(trunc(f.alias,18))}</text>
      <text x="6" y="${mid+7}" font-size="10" style="fill:${TV[t]}">${x.estado}</text><text x="6" y="${mid+20}" font-size="9.5" style="fill:var(--mute)">${list.length} hitos · ${list.reduce((s2,z)=>s2+z.cps.length,0)} capacidades</text></g>`);
    // banda escalonada
    if(list.length){let cum=0;const pts=list.map(z=>({x:X(z.proj),c:(cum+=z.cps.length)}));
      pts.forEach((p,i)=>{const x2=i<pts.length-1?pts[i+1].x:W-R,h=6+22*p.c/maxC;
        g.push(`<rect x="${p.x}" y="${mid-h/2}" width="${Math.max(0,x2-p.x)}" height="${h}" style="fill:color-mix(in srgb,${TV[t]} 22%,transparent);stroke:${TV[t]}" stroke-opacity=".5"/>`);});
      g.push(`<line x1="${Math.max(L,X(m.hoy))}" x2="${pts[0].x}" y1="${mid}" y2="${mid}" style="stroke:var(--mute)" stroke-dasharray="3 3"/>`);}
    else g.push(`<line x1="${Math.max(L,X(m.hoy))}" x2="${X(x.ioc)}" y1="${mid}" y2="${mid}" style="stroke:var(--mute)" stroke-dasharray="3 3"/>`);
    // IOC de la familia (si no hay incremento IOC)
    if(!hasIOC){if(ui.rbase&&x.iocD){g.push(`<path d="M${X(f.iocBase)} ${mid-7}l7 7-7 7-7-7z" style="fill:var(--panel);stroke:var(--mute)" stroke-dasharray="2 2"/>`);}
      g.push(`<g><path d="M${X(x.ioc)} ${mid-7}l7 7-7 7-7-7z" style="fill:${TV[t]};stroke:${TV[t]}"/><text x="${X(x.ioc)}" y="${mid-12}" font-size="9.5" text-anchor="middle" style="fill:var(--fg)">IOC</text><title>IOC ${D.fmt(x.ioc)}${x.iocD?` (${fmtSign(x.iocD)} m)`:''}</title></g>`);}
    // derivados
    der(x).forEach(z=>{const xx=X(z.d),yy=y0+LH-12,c=TV[z.tone];
      if(z.k==='rev'){g.push(`<g data-act="revadd" data-f="${esc(z.f)}" data-h="${esc(z.h)}" data-n="${esc(z.n)}" tabindex="0" role="button" aria-label="Añadir la revisión ${esc(z.n)}" style="cursor:pointer"><path d="M${xx} ${yy+6}V${yy-7}h8l-2.5 3 2.5 3h-8" style="fill:var(--panel);stroke:${c}" stroke-width="1.5" stroke-dasharray="2 1.5"/><text x="${xx+10}" y="${yy-1}" font-size="9.5" style="fill:var(--mute)">${esc(trunc(z.n,10))}</text><title>${esc(z.t)}</title></g>`);return;}
      const shp=z.k==='rev'?'':z.k==='trl'?`<path d="M${xx} ${yy-5}l5 9h-10z" style="fill:${c}"/>`:z.k==='pnr'?`<path d="M${xx} ${yy-5}l5 5-5 5-5-5z" style="fill:var(--panel);stroke:${c}" stroke-width="1.5"/>`:`<rect x="${xx-4}" y="${yy-4}" width="8" height="8" style="fill:var(--panel);stroke:${c}" stroke-width="1.5"/>`;
      g.push(`<g>${shp}<title>${esc(z.t)}</title></g>`);});
    // hitos
    list.forEach((z,i)=>{if(!ui.rcat[catHito(z.tipo)])return;const[,tn]=INCST[z.estado],xp=X(z.proj),sel=ui.rinc===z.id,up=i%2===0;
      if(ui.rbase&&z.shift){const xb=X(z.fecha);g.push(`<line x1="${xb}" x2="${xp}" y1="${mid}" y2="${mid}" style="stroke:${TV.warn}" stroke-width="1.5" stroke-dasharray="3 2" marker-end="url(#mk-warn)"/>${incMarker(z.tipo,xb,mid,'mute',true)}`);}
      const ly=up?mid-18:mid+27,nm=trunc(z.nombre,22);
      g.push(`<g data-act="rinc" data-id="${esc(z.id)}" data-tipo="${esc(z.tipo)}" tabindex="0" role="button" aria-label="${esc(z.nombre)} · ${esc(nomHito(z.tipo))} · ${D.fmt(z.proj)}" style="cursor:pointer">
        ${sel?`<circle cx="${xp}" cy="${mid}" r="13" style="fill:none;stroke:var(--fg)" stroke-width="1.5"/>`:''}${incMarker(z.tipo,xp,mid,tn,false)}
        <text x="${xp}" y="${ly}" font-size="10" text-anchor="middle" style="fill:var(--fg);stroke:var(--panel);stroke-width:3;paint-order:stroke">${esc(nm)}</text>
        <text x="${xp}" y="${ly+(up?-11:11)}" font-size="9" text-anchor="middle" style="fill:${TV[tn]};stroke:var(--panel);stroke-width:3;paint-order:stroke">${D.fmt(z.proj).slice(3)}${z.cps.length?` · +${z.cps.length} cap.`:''}${z.shift?` · ${fmtSign(z.shift)} m`:''}</text>
        <title>${esc(z.nombre)} · ${esc(nomHito(z.tipo))} · ${D.fmt(z.proj)} · ${INCST[z.estado][0]}${z.cps.length?' · '+esc(z.cps.map(c=>c.corto).join(', ')):''}</title></g>`);});
  });
  const hx=X(m.hoy);g.push(`<line x1="${hx}" x2="${hx}" y1="${T-8}" y2="${H}" style="stroke:var(--accent)" stroke-width="1.5"/><text x="${hx+4}" y="${T}" font-size="10" style="fill:var(--accent)">hoy</text>`);
  const svg=`<svg class="gr" viewBox="0 0 ${W} ${H}" width="100%" style="min-width:900px" role="img" aria-label="Roadmap de evolución de producto">${markers()}${g.join('')}</svg>`;
  const ico=t=>`<svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true">${incMarker(t,0,0,'info')}</svg>`,todos=m.incs.filter(z=>F.some(x=>x.f.id===z.familia));
  const leg=`<div class="legend" style="flex-direction:column;align-items:flex-start;gap:6px">
    ${CAT_HITO.map(([k,n])=>`<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn sm ${ui.rcat[k]?'on':''}" data-act="rcat" data-c="${k}" aria-pressed="${ui.rcat[k]?'true':'false'}" title="${ui.rcat[k]?'Ocultar':'Mostrar'} los hitos de esta categoría">${esc(n)} <span class="mute">${todos.filter(z=>catHito(z.tipo)===k).length}</span></button>${TIPOS_HITO.filter(t=>catHito(t)===k).map(t=>`<span>${ico(t)} ${esc(nomHito(t))}</span>`).join('')}</div>`).join('')}
    <div class="row" style="gap:10px;flex-wrap:wrap"><span><svg width="18" height="18" viewBox="-9 -9 18 18">${incMarker('bloque',0,0,'mute',true)}</svg> fecha del plan</span>
    ${Object.values(INCST).map(([l,t])=>`<span class="${t}">● ${l}</span>`).join('')}
    ${ui.rder?'<span>Calculados: ▲ nodo alcanza el TRL requerido · ◇ PNR de decisión · □ fin de infraestructura crítica</span>':''}${ui.rder&&ui.rcat.proyecto&&(((window.ROADMAP||{}).reales||{}).revisiones||[]).length?'<span class="mute">⚑ en gris: revisión de la PBS sin añadir a esa familia (púlsala para añadirla)</span>':''}</div></div>`;
  return top+`<section class="panel"><div class="scroll">${svg}</div>${leg}</section>`+roadDetail(F);
}
function roadDetail(F){
  const m=S.m,ids=new Set(F.map(x=>x.f.id)),list=m.incs.filter(z=>ids.has(z.familia)),z=list.find(q=>q.id===ui.rinc);
  if(!list.length)return`<section class="panel"><p class="mute" style="margin:0">No hay incrementos definidos${ui.rfam==='*'?'':' para esta familia'}. Añádelos en Datos › Incrementos (familia, fecha, capacidades y nodos).</p></section>`;
  if(z){const[l,t]=INCST[z.estado];
    const capRows=z.cps.map(c=>{const d=Math.abs(c.valor)<200?1:0,[cl,ct]=CAPST[c.estado];return[`<b>${esc(c.corto)}</b> <span class="small mute">${esc(c.nombre)}</span>`,`${fmtNum(c.valor,d)} ${esc(c.unidad||'')}`,`${fmtNum(c.objetivo,d)} / ${fmtNum(c.umbral,d)}`,pill(cl,ct)];});
    const nodeRows=z.ls.map(q=>{const st=!q.l?['No consumido','mutec']:q.l.d.cotsEf?['COTS','cots']:q.l.bloquea?['Fallo','crit']:q.l.riesgo?['En riesgo','warn']:q.l.aviso?['TRL a tiempo','info']:['Sinergia','ok'];
      return[`<b>${esc(q.n.codigo||q.n.id)}</b> ${esc(q.n.nombre)}`,`TRL ${q.n.trlEf}`,`${Math.round(q.n.riesgoEf)}`,pill(st[0],st[1])];});
    return`<section class="panel"><div class="row between"><div><span class="lbl">${esc(z.fx.f.alias)} · ${esc(nomHito(z.tipo))}</span><h2 style="text-transform:none;letter-spacing:.02em">${esc(z.nombre)}</h2><span class="small mute">${esc(z.descripcion||'')}</span></div><div class="row">${pill(l,t)}<button class="btn sm" data-act="rinc" data-id="${esc(z.id)}">Ver plan completo</button></div></div>
      <dl class="dl3"><div><dt>Fecha del plan</dt><dd>${D.fmt(z.fecha)}</dd></div><div><dt>Fecha proyectada</dt><dd><b>${D.fmt(z.proj)}</b></dd></div><div><dt>Desplazamiento</dt><dd class="${z.shift>0?'crit':z.shift<0?'ok':''}">${fmtSign(z.shift)} m <span class="small mute">${z.fecha>=z.fx.f.iocBase?'arrastre del IOC de la familia':'retraso de sus nodos'}</span></dd></div></dl>
      ${z.mot.length?`<div class="chips">${z.mot.map(([tt,s2])=>`<span class="chip ${tt}">${esc(s2)}</span>`).join('')}</div>`:''}
      <div class="two"><div><span class="lbl">Capacidades que entran en servicio</span>${capRows.length?tbl(['Capacidad','Valor actual','Objetivo / umbral','Estado'],capRows,[1,2]):'<p class="small mute">Ninguna.</p>'}</div>
      <div><span class="lbl">Nodos core que integra</span>${nodeRows.length?tbl(['Nodo','TRL','Riesgo','Estado'],nodeRows,[2]):'<p class="small mute">Ninguno.</p>'}</div></div></section>`;}
  const rows=list.map(q=>{const[l,t]=INCST[q.estado];return`<tr class="click" data-act="rinc" data-id="${esc(q.id)}"><td class="num">${D.fmt(q.proj)}${q.shift?`<div class="small ${q.shift>0?'crit':'ok'}">${fmtSign(q.shift)} m vs ${D.fmt(q.fecha)}</div>`:''}</td><td><b>${esc(q.fx.f.alias)}</b></td><td>${esc(q.nombre)}<div class="small mute">${esc(nomHito(q.tipo))}</div></td>
    <td><div class="chips">${q.cps.map(c=>`<span class="chip ${CAPST[c.estado][1]}">${esc(c.corto)}</span>`).join('')||'<span class="small mute">—</span>'}</div></td><td>${pill(l,t)}${q.mot.filter(x2=>x2[0]==='crit'||x2[0]==='warn').length?`<div class="small mute">${esc(q.mot.filter(x2=>x2[0]==='crit'||x2[0]==='warn').map(x2=>x2[1]).join(' · '))}</div>`:''}</td></tr>`;}).join('');
  return`<section class="panel"><div class="row between"><h2>Plan de incrementos</h2><span class="small mute">Ordenado por fecha proyectada · pulsa un hito para ver su detalle</span></div>
    <div class="scroll"><table><thead><tr><th>Fecha proyectada</th><th>Familia</th><th>Incremento</th><th>Capacidades nuevas</th><th>Estado</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

/* Vista · Capacidades */
function causal(fam){
  const m=S.m,items=fam.decs.filter(o=>o.dec.forzada||o.estado==='INVIABLE'||o.estado==='CRITICA');
  if(!items.length)return`<section class="panel"><span class="small ok">● Sin rutas impuestas: todas las decisiones de ${esc(fam.f.alias)} siguen la configuración elegida.</span></section>`;
  const ar='<span class="mute">⟶</span>';
  return`<section class="panel" style="border-color:color-mix(in srgb,var(--crit) 50%,var(--line))"><span class="lbl crit">Cadena causal de degradación</span>${items.map(o=>{const c=o.dec.causa||{};
    if(o.estado==='INVIABLE'||o.estado==='CRITICA')return`<div class="causal">${pill(o.dec.id,'crit')}<span class="crit">${DECST[o.estado][0]}: ninguna ruta cumple sus restricciones. Requiere replanificar infraestructura o una excepción de programa.</span></div>`;
    const src=[...(c.infra||[]).map(id=>pill(`${id} ${fmtSign(m.I.get(id)?m.I.get(id).retrasoMeses:0)} m`,'crit')),...(c.nodos||[]).map(id=>pill(`${(m.N.get(id)||{}).codigo||id} en fallo`,'crit')),...(c.rutas||[]).map(id=>pill(`${id} cambió de ruta`,'warn'))].join(' ')||pill('Causa no registrada','mutec');
    const efs=S.data.efectos.filter(e=>e.decisionId===o.dec.id&&e.rutaId===o.sel).map(e=>{const cp=m.caps.find(x=>x.id===e.capacidadId);return cp&&worse(cp,e.pct)?pill(`${cp.corto} ${fmtSign(e.pct)} %`,'crit'):'';}).join(' ');
    return`<div class="causal">${src} ${ar} ${pill(`${o.dec.id}: ruta ${c.desde||'?'} bloqueada`,'crit')} ${ar} ${pill(`Ruta ${o.sel} · ${o.ruta.nombre}`,'warn')} ${ar} ${efs.trim()||pill('sin degradación','ok')}</div>`;}).join('')}</section>`;
}
function vCapacidades(){
  const m=S.m,withCaps=m.fams.filter(x=>x.caps.length);
  if(!ui.fam||!withCaps.some(x=>x.f.id===ui.fam)){if(withCaps[0])ui.fam=withCaps[0].f.id;}
  const fam=m.fams.find(x=>x.f.id===ui.fam);
  const chips=`<div class="tchips">${m.fams.map(x=>`<button class="${x.f.id===ui.fam?'on':''}" data-act="fam" data-f="${esc(x.f.id)}"><span class="${FAMST[x.estado]}">●</span> ${esc(x.f.alias)}${x.caps.length?` <span class="mute">${x.caps.length}</span>`:''}</button>`).join('')}</div>`;
  if(!fam||!fam.caps.length)return`<section class="panel">${chips}<p class="mute" style="margin:0">${fam?esc(fam.f.alias)+' no tiene':'No hay'} capacidades definidas. Añádelas en Datos (tablas Capacidades y Efectos).</p></section>`;
  const n=k=>fam.caps.filter(c=>c.estado===k).length,forz=fam.decs.filter(o=>o.estado==='FORZADA').length,inv=fam.decs.filter(o=>o.estado==='INVIABLE'||o.estado==='CRITICA').length;
  const eT=fam.efect>=90?'ok':fam.efect>=70?'warn':'crit',iT=fam.iocD>0?'crit':fam.iocD<0?'ok':'info';
  const decs=fam.decs.slice().sort((a,b)=>a.dec.pnr.localeCompare(b.dec.pnr));
  const row=c=>{const[l,t]=CAPST[c.estado],d=Math.abs(c.valor)<200?1:0,mx=Math.max(c.base,c.valor,c.objetivo,c.umbral)*1.15,p=v=>clamp(v/mx*100,0,100).toFixed(1);
    const lamps=['crit','warn','ok'].map(k=>`<span class="lamp ${k}${k===t?' on':''}"></span>`).join('');
    const cells=decs.map(o=>{const e=S.data.efectos.find(x=>x.decisionId===o.dec.id&&x.rutaId===o.sel&&x.capacidadId===c.id),pct=e?e.pct:0;
      return`<td style="text-align:center">${pct?`<span class="chip ${worse(c,pct)?'crit':'ok'}">${o.dec.forzada?'⚠ ':''}${esc(o.sel)} · ${fmtSign(pct)} %</span>`:`<span class="mute small">${esc(o.sel)} · —</span>`}</td>`;}).join('');
    return`<tr${t==='crit'?' style="background:color-mix(in srgb,var(--crit) 6%,transparent)"':''}><td><div>${esc(c.nombre)}</div><div class="small mute">${(()=>{const z=m.incs.find(q=>q.cps.some(y=>y.id===c.id));return z?`<span class="info">entra con ${esc(z.nombre)} (${D.fmt(z.proj)})</span> · `:''})()}${esc(c.id)} · ${esc(c.unidad||'')} · ${c.mayorEsMejor?'↑ mayor es mejor':'↓ menor es mejor'} · peso ${c.peso??1}</div></td>
      <td class="num r mute">${fmtNum(c.base,d)}</td><td class="num r ${t}"><b>${fmtNum(c.valor,d)}</b></td><td class="num r ${Math.abs(c.dPct)<.05?'mute':worse(c,c.dPct)?'crit':'ok'}">${fmtSign(c.dPct,1)} %</td>
      <td><div class="lvl"><div class="f" style="width:${p(c.valor)}%;background:var(--${t})"></div><div class="mk" style="left:${p(c.umbral)}%;background:var(--crit)" title="Umbral ${fmtNum(c.umbral,d)}"></div><div class="mk" style="left:${p(c.objetivo)}%;background:var(--ok)" title="Objetivo ${fmtNum(c.objetivo,d)}"></div><div class="rf" style="left:${p(c.base)}%" title="Referencia ${fmtNum(c.base,d)}"></div></div></td>
      <td><div class="lamps">${lamps}<span class="small ${t}">${l}</span></div></td>${cells}</tr>`;};
  return`<section class="panel">${chips}<div class="row between"><div><h2>${esc(fam.f.alias)} · capacidades operativas</h2><span class="small mute">Valor = línea base × efectos de las rutas activas. Δ en rojo = degradación táctica.</span></div>${pill(fam.estado,FAMST[fam.estado])}</div></section>
    <section class="mini">
      <div><span class="lbl">Efectividad operativa</span><span class="v ${eT}">${fmtNum(fam.efect,1)} %</span><span class="small mute">ponderada por el peso de cada capacidad</span></div>
      <div><span class="lbl">IOC proyectado</span><span class="v ${iT}">${D.fmt(fam.ioc)}</span><span class="small mute">${fmtSign(fam.iocD)} m vs base ${D.fmt(fam.f.iocBase)}${fam.infraSlip?' · arrastre '+esc(fam.infraId):''}</span></div>
      <div><span class="lbl">Estado de capacidades</span><span class="v"><span class="ok">${n('OK')}</span> / <span class="warn">${n('DEGRADADA')}</span> / <span class="crit">${n('CRITICA')}</span></span><span class="small mute">operativas / degradadas / críticas</span></div>
      <div><span class="lbl">Decisiones forzadas</span><span class="v ${inv?'crit':forz?'warn':'ok'}">${forz+inv}</span><span class="small mute">${forz} forzadas · ${inv} sin ruta viable</span></div></section>
    ${causal(fam)}
    <section class="panel"><div class="scroll"><table style="min-width:860px"><thead><tr><th>Capacidad</th><th class="r">Ref.</th><th class="r">Actual</th><th class="r">Δ</th><th>Nivel · <span class="crit">┃</span> umbral <span class="ok">┃</span> objetivo ╎ ref.</th><th>Semáforo</th>${decs.map(o=>`<th title="${esc(o.dec.nombre)}" style="text-align:center">${esc(o.dec.id)}</th>`).join('')}</tr></thead><tbody>${fam.caps.map(row).join('')}</tbody></table></div>
    <p class="small mute" style="margin:0">Columnas de decisión: % que aporta la ruta activa a cada capacidad (⚠ = ruta impuesta por el motor). En firmas, menor es mejor.</p></section>`;
}

function forkPaths(o){
  const n=o.evals.length;
  return o.evals.map((e,i)=>{const y=((i+.5)/n*100).toFixed(1),isSel=e.r.rutaId===o.sel;
    const c=!e.viable?'var(--crit)':isSel?'var(--accent)':'var(--mute)';
    return`<path d="M0 50 C 24 50, 16 ${y}, 44 ${y}" fill="none" style="stroke:${c}" stroke-width="${isSel?2.6:1.2}" ${e.viable?'':'stroke-dasharray="4 3"'} vector-effect="non-scaling-stroke"/>`;}).join('');
}

/* Vista 5 · Grafos */
const TV={ok:'var(--ok)',warn:'var(--warn)',crit:'var(--crit)',info:'var(--accent)',mute:'var(--mute)',cots:'var(--cots)'};
const trunc=(s,n)=>{s=String(s??'');return s.length>n?s.slice(0,Math.max(1,n-1))+'…':s;};
const markers=()=>`<defs>${Object.entries(TV).map(([k,c])=>`<marker id="mk-${k}" viewBox="0 0 8 8" refX="7.5" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" style="fill:${c}"/></marker>`).join('')}</defs>`;
function closure(start,edges){
  const res=new Set([start]);
  for(const[a,b]of[['from','to'],['to','from']]){const seen=new Set([start]),st=[start];
    while(st.length){const n=st.pop();for(const e of edges)if(e[a]===n&&!seen.has(e[b])){seen.add(e[b]);res.add(e[b]);st.push(e[b]);}}}
  return res;
}
function gBox(n,p,NH,dim,sel){
  const chars=Math.floor((p.w-14)/6.4),rx=n.kind==='nodo'?11:n.kind==='infra'?2:5,dash=n.kind==='ruta'&&!n.e.viable;
  return`<g data-act="gnode" data-id="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.l1+' · '+n.l2)}" opacity="${dim?.16:1}">
    <rect x="${p.x}" y="${p.y}" width="${p.w}" height="${NH}" rx="${rx}" style="fill:color-mix(in srgb,${TV[n.tone]} 13%,var(--panel));stroke:${sel?'var(--fg)':TV[n.tone]}" stroke-width="${sel?2.2:1}" ${dash?'stroke-dasharray="4 3"':''}/>
    <text x="${p.x+7}" y="${p.y+13}" font-size="9.5" style="fill:${TV[n.tone]}">${esc(trunc(n.l1,chars+5))}</text>
    <text x="${p.x+7}" y="${p.y+26}" font-size="11" style="fill:var(--fg)">${esc(trunc(n.l2,chars))}</text>
    <text x="${p.x+7}" y="${p.y+37}" font-size="9.5" style="fill:var(--mute)">${esc(trunc(n.l3,chars+5))}</text></g>`;
}
function gLabel(x,y,txt,tone){return`<text x="${x}" y="${y}" font-size="9.5" text-anchor="middle" style="fill:${TV[tone]};stroke:var(--panel);stroke-width:3;paint-order:stroke">${esc(txt)}</text>`;}

function buildTrace(){
  const m=S.m,MR=S.data.meta.margenRiesgo,fam=ui.gfam;
  const decs=[...m.res.values()].filter(o=>fam==='*'||o.dec.familia===fam).sort((a,b)=>a.dec.pnr.localeCompare(b.dec.pnr));
  const nodes=new Map(),edges=[],rid=(d,r)=>`R:${d}:${r}`;
  for(const o of decs)for(const e of o.evals){const act=e.r.rutaId===o.sel;if(ui.gonly&&!act)continue;
    nodes.set(rid(o.dec.id,e.r.rutaId),{id:rid(o.dec.id,e.r.rutaId),col:1,kind:'ruta',o,e,act,group:o.dec.id,tone:!e.viable?'crit':act?'info':'mute',
      l1:`RUTA ${e.r.rutaId}${act?' ● ACTIVA':''}${act&&o.dec.forzada?' (FORZADA)':''}`,l2:e.r.nombre,
      l3:!e.viable?'BLOQUEADA · '+(e.mot[0]||''):`${e.r.plazo?'plazo '+D.fmt(e.r.plazo):'PNR '+D.fmt(o.dec.pnr)}${e.riesgo?' · margen ajustado':''}`});}
  const rutas=[...nodes.values()],usedI=new Set(),usedN=new Set(),usedC=new Set();
  rutas.forEach(n=>{(n.e.r.requiereInfra||[]).forEach(x=>usedI.add(x));[...(n.e.r.usaNodos||[]),...(n.e.r.cotsNodos||[])].forEach(x=>usedN.add(x));n.e.ef.forEach(x=>usedC.add(x.capacidadId));});
  for(const id of usedN){const n=m.N.get(id);if(!n)continue;const ec=m.econ.get(id);
    nodes.set('N:'+id,{id:'N:'+id,col:0,kind:'nodo',ref:n,tone:n.fallo?'crit':'info',l1:`${n.codigo||n.id} · NODO CORE${n.fallo?' · FALLO':''}`,l2:n.nombre,l3:`TRL ${n.trlEf} · ${ec.k} familia(s) en sinergia`});}
  for(const i of[...m.I.values()].filter(i=>usedI.has(i.id)).sort((a,b)=>a.fin.localeCompare(b.fin))){
    const act=i.dep.filter(d=>d.activa),mn=act.length?Math.min(...act.map(d=>d.mg)):null;
    nodes.set('I:'+i.id,{id:'I:'+i.id,col:0,kind:'infra',ref:i,tone:mn==null?'mute':mn<0?'crit':mn<MR?'warn':'ok',
      l1:`${i.id}${(i.iocFamilias||[]).length?' · CRÍTICA IOC':''}`,l2:i.nombre,l3:`fin ${D.fmt(i.fin)} · ret. ${fmtSign(i.retrasoMeses)} m`});}
  const famIds=new Set(decs.map(o=>o.dec.familia));
  for(const c of m.caps.filter(c=>usedC.has(c.id)||famIds.has(c.familia))){const[l,t]=CAPST[c.estado];
    nodes.set('C:'+c.id,{id:'C:'+c.id,col:2,kind:'cap',ref:c,tone:t,l1:`${c.corto} · ${l}`,l2:c.nombre,l3:`${fmtNum(c.valor,Math.abs(c.valor)<200?1:0)} ${c.unidad||''} · ${fmtSign(c.dPct,1)} % vs ref.`});}
  for(const n of rutas){const to=n.id,e=n.e;
    e.ri.forEach(c=>edges.push({from:'I:'+c.iid,to,kind:'req',tone:c.mg<0?'crit':c.mg<MR?'warn':'ok',act:n.act,label:`${fmtSign(c.mg,1)} m`}));
    e.rn.forEach(c=>edges.push({from:'N:'+c.nid,to,kind:'usa',tone:c.ok?'info':'crit',act:n.act,label:c.ok?'usa el nodo':'nodo en fallo'}));
    (e.r.cotsNodos||[]).forEach(nid=>edges.push({from:to,to:'N:'+nid,kind:'cots',tone:'cots',act:n.act,label:'lo pasa a COTS'}));
    e.rr.forEach(q=>{const from=rid(q.decision,q.ruta);if(nodes.has(from))edges.push({from,to,kind:'dep',tone:q.ok?'info':'crit',act:n.act,label:q.ok?'requiere ✓':'requiere ✕'});});
    e.ef.forEach(x=>{const c=m.caps.find(y=>y.id===x.capacidadId);if(c&&nodes.has('C:'+c.id))edges.push({from:to,to:'C:'+c.id,kind:'eff',tone:worse(c,x.pct)?'crit':'ok',act:n.act,pct:x.pct,label:`${fmtSign(x.pct)} %`});});}
  return{nodes,edges:edges.filter(e=>nodes.has(e.from)&&nodes.has(e.to)),decs};
}

function vTrace(seg){
  const m=S.m,g=buildTrace();if(ui.gfocus&&!g.nodes.has(ui.gfocus))ui.gfocus=null;
  const famsWithDec=m.fams.filter(x=>x.decs.length);
  const chips=`<div class="tchips"><button class="${ui.gfam==='*'?'on':''}" data-act="gfam" data-f="*">Todas</button>${famsWithDec.map(x=>`<button class="${ui.gfam===x.f.id?'on':''}" data-act="gfam" data-f="${esc(x.f.id)}"><span class="${FAMST[x.estado]}">●</span> ${esc(x.f.alias)}</button>`).join('')}</div>`;
  const top=`<section class="panel"><div class="row between">${seg}<label class="row small mute" style="gap:6px"><input type="checkbox" id="gonly" ${ui.gonly?'checked':''}> Solo rutas activas</label></div>${chips}</section>`;
  const all=[...g.nodes.values()];
  const groups=g.decs.map(o=>({o,items:all.filter(n=>n.col===1&&n.group===o.dec.id)})).filter(x=>x.items.length);
  if(!groups.length)return top+`<section class="panel"><p class="mute" style="margin:0">No hay decisiones para mostrar. Añádelas en Datos.</p></section>`;
  const W=1000,X=[10,380,780],NW=[215,270,210],NH=42,GAP=8,HDR=22,TOP=34;
  const col0=all.filter(n=>n.col===0),col2=all.filter(n=>n.col===2);
  const h0=col0.length*(NH+GAP)+(col0.some(n=>n.kind==='nodo')&&col0.some(n=>n.kind==='infra')?14:0),h2=col2.length*(NH+GAP);
  const h1=groups.reduce((a,x)=>a+HDR+x.items.length*(NH+GAP)+6,0),H=Math.max(h0,h1,h2)+TOP+10;
  const pos=new Map(),heads=[];
  let y=TOP+(H-TOP-10-h0)/2,prev=null;
  col0.forEach(n=>{if(prev&&prev!==n.kind)y+=14;prev=n.kind;pos.set(n.id,{x:X[0],y,w:NW[0]});y+=NH+GAP;});
  y=TOP+(H-TOP-10-h2)/2;col2.forEach(n=>{pos.set(n.id,{x:X[2],y,w:NW[2]});y+=NH+GAP;});
  y=TOP+(H-TOP-10-h1)/2;groups.forEach(({o,items})=>{heads.push({o,y});y+=HDR;items.forEach(n=>{pos.set(n.id,{x:X[1],y,w:NW[1]});y+=NH+GAP;});y+=6;});
  const F=ui.gfocus?closure(ui.gfocus,g.edges):null;
  const eSvg=g.edges.map(e=>{const a=pos.get(e.from),b=pos.get(e.to);if(!a||!b)return'';
    const inF=!F||(F.has(e.from)&&F.has(e.to));let p0,p1,p2,p3;
    if(e.kind==='dep'){const x=a.x;p0=[x,a.y+NH/2];p1=[x-70,a.y+NH/2];p2=[x-70,b.y+NH/2];p3=[x,b.y+NH/2];}
    else if(e.kind==='cots'){const x1=a.x,x2=b.x+b.w,dx=(x1-x2)*.45;p0=[x1,a.y+NH/2+8];p1=[x1-dx,a.y+NH/2+8];p2=[x2+dx,b.y+NH/2+8];p3=[x2,b.y+NH/2+8];}
    else{const x1=a.x+a.w,x2=b.x,dx=(x2-x1)*.45;p0=[x1,a.y+NH/2];p1=[x1+dx,a.y+NH/2];p2=[x2-dx,b.y+NH/2];p3=[x2,b.y+NH/2];}
    const op=F?(inF?.95:.05):(e.act?.75:.18),w=e.kind==='eff'?1+Math.min(Math.abs(e.pct||0),50)/10:e.kind==='usa'||e.kind==='cots'?2.2:1.6;
    let lab='';if((F&&inF)||(!F&&e.act&&(e.kind==='usa'||e.kind==='cots'||e.tone==='crit'))){
      const mx=.125*p0[0]+.375*p1[0]+.375*p2[0]+.125*p3[0],my=.125*p0[1]+.375*p1[1]+.375*p2[1]+.125*p3[1];lab=gLabel(mx,my-3,e.label,e.tone);}
    return`<path class="e" d="M${p0} C${p1} ${p2} ${p3}" fill="none" style="stroke:${TV[e.tone]}" stroke-width="${w}" opacity="${op}" ${e.kind==='dep'||e.kind==='cots'?'stroke-dasharray="5 3"':''} marker-end="url(#mk-${e.tone})"/>${lab}`;}).join('');
  const hSvg=heads.map(({o,y:hy})=>{const dim=F&&![...F].some(id=>id.startsWith(`R:${o.dec.id}:`));const t=DECST[o.estado][1];
    return`<text x="${X[1]}" y="${hy+14}" font-size="10.5" opacity="${dim?.25:1}" style="fill:${TV[t]}">◆ ${esc(o.dec.id)} · ${esc(trunc(o.dec.nombre,22))} · PNR ${D.fmt(o.dec.pnr)}</text>`;}).join('');
  const nSvg=all.map(n=>{const p=pos.get(n.id);return p?gBox(n,p,NH,F&&!F.has(n.id),ui.gfocus===n.id):'';}).join('');
  const svg=`<svg class="gr" viewBox="0 0 ${W} ${H}" width="100%" style="min-width:900px" role="img" aria-label="Grafo de trazabilidad de rutas">${markers()}
    <text x="${X[0]}" y="14" font-size="10.5" letter-spacing="2" style="fill:var(--accent)">NODOS CORE · INFRAESTRUCTURAS</text>
    <text x="${X[1]}" y="14" font-size="10.5" letter-spacing="2" style="fill:var(--accent)">DECISIONES · RUTAS</text>
    <text x="${X[2]}" y="14" font-size="10.5" letter-spacing="2" style="fill:var(--accent)">CAPACIDADES</text>${eSvg}${hSvg}${nSvg}</svg>`;
  return top+`<section class="panel"><div class="row between"><h2>Trazabilidad de rutas</h2>${ui.gfocus?'<button class="btn sm" data-act="gclear">Quitar foco</button>':'<span class="small mute">Pulsa un elemento para aislar su cadena completa</span>'}</div>
    <div class="scroll">${svg}</div></section>${traceDetail(g)}`;
}
function traceDetail(g){
  const leg=`<section class="panel"><div class="leg">
    <div><b class="ok">━━▶</b> Infraestructura → ruta: debe terminar antes del PNR o plazo (color = margen)</div>
    <div><b class="info">━━▶</b> Nodo core → ruta: la ruta usa el nodo compartido; si falla, la ruta se bloquea</div>
    <div><b class="cots">╍╍▶</b> Ruta → nodo core: activarla desacopla el nodo a COTS para esa familia</div>
    <div><b class="info">╍╍▶</b> Ruta → ruta: dependencia; la destino exige que la origen esté activa</div>
    <div><b class="crit">━━▶</b> Ruta → capacidad: efecto que degrada (grosor ∝ |%|)</div>
    <div><b class="ok">━━▶</b> Ruta → capacidad: efecto que mejora · aristas tenues = ruta no activa</div></div></section>`;
  if(!ui.gfocus)return leg;
  const n=g.nodes.get(ui.gfocus),inc=g.edges.filter(e=>e.to===n.id),out=g.edges.filter(e=>e.from===n.id);
  const name=id=>{const x=g.nodes.get(id);return x?`${x.kind==='ruta'?x.group+' / ':''}${x.l1.split(' ·')[0].replace(' ● ACTIVA','')} · ${x.l2}`:id;};
  const K={req:'debe terminar antes del PNR/plazo',usa:'uso del nodo compartido',cots:'desacople a COTS',dep:'dependencia de ruta',eff:'efecto sobre capacidad'};
  const row=(e,o)=>`<li>${pill(e.label,e.tone==='mute'?'mutec':e.tone)}<span>${esc(name(o))}</span><span class="small mute">${K[e.kind]}${e.act?'':' · ruta no activa'}</span></li>`;
  let intro='';
  if(n.kind==='infra')intro=`Termina el ${D.fmt(n.ref.fin)}. Se compara con el PNR o plazo de ${out.length} ruta(s); si una ruta activa se queda sin margen, el motor la bloquea y fuerza la alternativa.`;
  if(n.kind==='nodo'){const ec=S.m.econ.get(n.ref.id);intro=`Nodo compartido por ${ec.k} familia(s) en sinergia. ${n.ref.fallo?'Está en fallo: bloquea las rutas que lo usan y a las familias que lo consumen.':'Si falla, se bloquean las rutas que lo usan.'}`;}
  if(n.kind==='ruta')intro=n.e.viable?`Ruta viable${n.act?' y activa: sus efectos cuentan':', no activa: sus efectos no cuentan'}.${n.e.r.iocMeses?` Desplaza el IOC ${fmtSign(n.e.r.iocMeses)} m.`:''}`:`Ruta bloqueada: ${n.e.mot.join('; ')}.`;
  if(n.kind==='cap'){const c=n.ref,d=Math.abs(c.valor)<200?1:0;intro=`Valor = base ${fmtNum(c.base,d)} × Π(1 + efecto %) de las rutas activas = ${fmtNum(c.valor,d)} ${c.unidad||''}. Objetivo ${fmtNum(c.objetivo,d)} · umbral ${fmtNum(c.umbral,d)}.`;}
  return`<section class="panel"><div class="row"><span class="mono small ${n.tone==='mute'?'mutec':n.tone}">${esc(n.kind==='ruta'?n.group+' / ':'')}${esc(n.l1)}</span><b>${esc(n.l2)}</b></div>
    <p class="small mute" style="margin:0">${esc(intro)}</p>
    <div class="rel"><div><span class="lbl">Lo condiciona (${inc.length})</span><ul>${inc.map(e=>row(e,e.from)).join('')||'<li class="mute">Nada</li>'}</ul></div>
    <div><span class="lbl">Impacta a (${out.length})</span><ul>${out.map(e=>row(e,e.to)).join('')||'<li class="mute">Nada</li>'}</ul></div></div></section>`+leg;
}

function vSyn(seg){
  const m=S.m,N=[...m.N.values()],F=m.fams;
  const top=`<section class="panel"><div class="row between">${seg}<span class="small mute">Grosor = criticidad · pulsa un nodo o familia para aislar sus conexiones</span></div></section>`;
  if(!N.length||!F.length)return top+`<section class="panel"><p class="mute" style="margin:0">Sin datos suficientes para dibujar la red.</p></section>`;
  const W=820,T=26,rowH=54,H=T+12+Math.max(N.length,F.length)*rowH,xL=250,xR=570;
  const yN=i=>T+(i+.5)*(H-T-12)/N.length,yF=j=>T+(j+.5)*(H-T-12)/F.length;
  const fc=ui.sfocus,wd={'crítica':3.4,'alta':2.1,'media':1.2};
  const mode=(fam,nid)=>{const l=fam.lines.find(x=>x.d.nodo===nid);return l.d.cotsEf?['COTS','cots']:l.bloquea?['bloqueada','crit']:l.riesgo?['en riesgo','warn']:['sinergia','info'];};
  const hit=(d)=>!fc||fc==='N:'+d.nodo||fc==='F:'+d.familia;
  const edges=m.deps.map(d=>{const i=N.findIndex(n=>n.id===d.nodo),j=F.findIndex(x=>x.f.id===d.familia);if(i<0||j<0)return'';
    const[ms,t]=mode(F[j],d.nodo),y1=yN(i),y2=yF(j);
    return`<path class="e" d="M${xL},${y1} C${xL+150},${y1} ${xR-150},${y2} ${xR},${y2}" fill="none" style="stroke:${TV[t]}" stroke-width="${wd[d.criticidad]||1.5}" opacity="${hit(d)?.8:.06}" ${d.cotsEf?'stroke-dasharray="6 4"':''}><title>${esc(F[j].f.alias)} → ${esc(N[i].nombre)} · ${esc(d.criticidad)} · ${ms}${d.gob?' · gobernada por '+esc(d.gob):''}</title></path>`;}).join('');
  const dimN=n=>fc&&fc!=='N:'+n.id&&!(fc.startsWith('F:')&&m.deps.some(d=>d.nodo===n.id&&'F:'+d.familia===fc));
  const dimF=x=>fc&&fc!=='F:'+x.f.id&&!(fc.startsWith('N:')&&m.deps.some(d=>d.familia===x.f.id&&'N:'+d.nodo===fc));
  const nodes=N.map((n,i)=>{const y=yN(i),k=m.econ.get(n.id).k,t=n.fallo?'crit':'info',sel=fc==='N:'+n.id;
    return`<g data-act="snode" data-id="N:${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.nombre)}" opacity="${dimN(n)?.2:1}">
      <rect x="10" y="${y-20}" width="${xL-10}" height="40" rx="11" style="fill:color-mix(in srgb,${TV[t]} 13%,var(--panel));stroke:${sel?'var(--fg)':TV[t]}" stroke-width="${sel?2.2:1}"/>
      <text x="22" y="${y-3}" font-size="11.5" style="fill:var(--fg)">${esc(trunc(n.nombre,30))}</text>
      <text x="22" y="${y+12}" font-size="9.5" style="fill:${n.fallo?'var(--crit)':'var(--mute)'}">${esc(n.codigo||n.id)} · TRL ${n.trlEf} · k=${k}${n.fallo?' · FALLO':''}</text></g>`;}).join('');
  const fams=F.map((x,j)=>{const y=yF(j),t=FAMST[x.estado],sel=fc==='F:'+x.f.id;
    return`<g data-act="snode" data-id="F:${esc(x.f.id)}" tabindex="0" role="button" aria-label="${esc(x.f.alias)}" opacity="${dimF(x)?.2:1}">
      <rect x="${xR}" y="${y-20}" width="${W-xR-10}" height="40" rx="5" style="fill:color-mix(in srgb,${TV[t]} 13%,var(--panel));stroke:${sel?'var(--fg)':TV[t]}" stroke-width="${sel?2.2:1}"/>
      <text x="${xR+12}" y="${y-3}" font-size="11.5" style="fill:var(--fg)">${esc(trunc(x.f.alias+' · '+(x.f.clase||''),34))}</text>
      <text x="${xR+12}" y="${y+12}" font-size="9.5" style="fill:${TV[t]}">${x.estado}${x.cots?` · ${x.cots} COTS`:''}</text></g>`;}).join('');
  const svg=`<svg class="gr" viewBox="0 0 ${W} ${H}" width="100%" style="min-width:640px" role="img" aria-label="Red de sinergia entre nodos core y familias">
    <text x="10" y="14" font-size="10.5" letter-spacing="2" style="fill:var(--accent)">NODOS CORE</text>
    <text x="${xR}" y="14" font-size="10.5" letter-spacing="2" style="fill:var(--accent)">FAMILIAS</text>${edges}${nodes}${fams}</svg>`;
  let det='';
  if(fc){const id=fc.slice(2);
    if(fc[0]==='N'){const n=m.N.get(id),ec=m.econ.get(id);
      const li=m.deps.filter(d=>d.nodo===id).map(d=>{const x=F.find(y=>y.f.id===d.familia),l=x.lines.find(z=>z.d.nodo===id),[ms,t]=mode(x,id);
        return`<li>${pill(ms,t)}<b>${esc(x.f.alias)}</b><span class="small mute">${esc(d.criticidad)}${d.gob?` · gobernada por ${esc(d.gob)}`:''}</span></li>`;}).join('');
      det=`<section class="panel"><div class="row"><span class="mono small ${n.fallo?'crit':'info'}">${esc(n.codigo||n.id)}</span><b>${esc(n.nombre)}</b>${n.fallo?pill('Fallo','crit'):''}</div>
        <p class="small mute" style="margin:0">${ec.k} de ${ec.kAll} familias en sinergia · COTS (${esc(n.cotsProveedor||'sin proveedor')})</p>
        <div class="rel"><div><span class="lbl">Familias que lo consumen</span><ul>${li}</ul></div></div>
        <div class="row">${n.fallo?`<button class="btn sm" data-act="recover" data-id="${esc(n.id)}">Re-ensayo superado</button>`:`<button class="btn sm danger" data-act="fail" data-id="${esc(n.id)}">Simular fallo de ensayo</button>`}</div></section>`;}
    else{const x=F.find(y=>y.f.id===id);
      const li=x.lines.map(l=>{const[ms,t]=mode(x,l.d.nodo);return`<li>${pill(ms,t)}<b>${esc(l.n.codigo||l.n.id)}</b><span>${esc(l.n.nombre)}</span><span class="small mute">${esc(l.d.criticidad)}${l.d.gob?` · gobernada por ${esc(l.d.gob)}`:''}</span></li>`;}).join('');
      det=`<section class="panel"><div class="row"><b>${esc(x.f.alias)}</b><span class="small mute">${esc(x.f.nombre)}</span>${pill(x.estado,FAMST[x.estado])}</div>
        <p class="small mute" style="margin:0">IOC ${D.fmt(x.ioc)} (${fmtSign(x.iocD)} m)</p>
        <div class="rel"><div><span class="lbl">Nodos core que consume</span><ul>${li||'<li class="mute">Ninguno</li>'}</ul></div></div>
        ${x.decs.length?`<div class="row"><button class="btn sm" data-act="gofam" data-f="${esc(x.f.id)}">Ver sus rutas</button></div>`:''}</section>`;}}
  return top+`<section class="panel"><div class="row between"><h2>Red de sinergia</h2>${fc?'<button class="btn sm" data-act="sclear">Quitar foco</button>':''}</div>
    <div class="scroll">${svg}</div>
    <div class="legend"><span><b class="info">━━</b> sinergia</span><span><b class="warn">━━</b> en riesgo (TRL o riesgo)</span><span><b class="crit">━━</b> bloqueo por fallo</span><span><b class="cots">╍╍</b> COTS</span></div></section>${det}`;
}
function vGrafos(){
  const seg=`<div class="seg" role="group" aria-label="Tipo de grafo"><button class="${ui.gmode==='traza'?'on':''}" data-act="gmode" data-m="traza">Trazabilidad de rutas</button><button class="${ui.gmode==='red'?'on':''}" data-act="gmode" data-m="red">Red de sinergia</button></div>`;
  return ui.gmode==='red'?vSyn(seg):vTrace(seg);
}

/* ---------- diccionario de datos (fuente de la ayuda y de las plantillas) ---------- */
const DOC={
  familias:{f:'familias.csv',o:1,desc:'Plataformas o programas de la cartera. Cada decisión y cada capacidad pertenece a una familia.',c:{
    id:['Identificador único. Lo usan Dependencias, Decisiones, Capacidades e Infraestructuras.','F-SQUALL'],alias:['Nombre corto para tablas y grafos.','SQUALL'],
    nombre:['Nombre completo.','Familia UAV SQUALL'],clase:['Tipo de sistema.','UAS táctico MALE'],costePlataforma:['Coste propio de la plataforma sin nodos core, en M€.','120'],
    iocBase:['IOC planificado con la configuración de referencia.','2029-06-30'],trlRequerido:['TRL mínimo que deben alcanzar sus nodos core antes del IOC. Si no da tiempo a madurarlos, la familia entra en riesgo.','6']}},
  nodos:{f:'nodos.csv',o:2,desc:'Módulos tecnológicos transversales: se desarrollan una vez y los comparten varias familias.',c:{
    id:['Identificador único. Lo usan Dependencias y las rutas (usaNodos, cotsNodos).','N-INS'],codigo:['Código visible.','CN-01'],nombre:['Nombre del nodo.','Core de navegación inercial'],
    dominio:['Área técnica.','PNT'],descripcion:['Descripción técnica.','IMU FOG + fusión GNSS-denied'],trl:['Madurez tecnológica actual (1–9).','6'],
    riesgo:['Riesgo técnico 0–100. Igual o mayor que el umbral marca riesgo.','25'],costeBase:['Coste de desarrollo (NRE) en M€, se reparte entre consumidores.','42'],
    cotsCoste:['Coste por familia si compra la alternativa COTS, en M€.','18'],cotsProveedor:['Proveedor o producto COTS alternativo.','INS táctica COTS'],
    evolucionaDe:['Nodo del que es evolución futura (vacío si no lo es).','N-EOIR'],fechaLista:['Fecha estimada en que está listo para ensayar; vacío = se estima por TRL.','2028-11-30']}},
  dependencias:{f:'dependencias.csv',o:3,desc:'Tabla puente N:M. Una fila por cada familia que consume un nodo core.',c:{
    familia:['Familia consumidora (id de Familias).','F-SQUALL'],nodo:['Nodo consumido (id de Nodos core).','N-INS'],criticidad:['crítica, alta o media. Fija el grosor en la red de sinergia.','crítica']}},
  infraestructuras:{f:'infraestructuras.csv',o:4,desc:'Cuellos de botella: instalaciones o campañas de ensayo con una ventana de uso.',c:{
    id:['Identificador único. Lo usan las rutas (requiereInfra).','INF-TUN'],nombre:['Instalación o campaña.','Túnel de viento transónico'],ubicacion:['Emplazamiento.','Torrejón de Ardoz'],
    fechaDisponible:['Inicio planificado de la ventana.','2027-03-01'],duracionMeses:['Duración de la campaña en meses (≥ 1).','3'],
    retrasoMeses:['Retraso actual en meses; negativo = adelanto. También se ajusta en la pestaña Infraestructura.','0'],iocFamilias:['Familias cuyo IOC se desplaza con este retraso, separadas por |.','F-HALCONX']}},
  decisiones:{f:'decisiones.csv',o:5,desc:'Bifurcaciones tecnológicas con su Point of No Return. Cada una necesita al menos 2 rutas.',c:{
    id:['Identificador único. Lo usan Rutas, Efectos y requiereRutas.','DEC-PROP'],familia:['Familia a la que pertenece.','F-HALCONX'],nombre:['Nombre de la decisión.','Planta propulsora'],
    pnr:['Point of No Return: fecha límite para decidir.','2027-07-15'],seleccion:['rutaId activa ahora.','A'],descripcion:['Contexto.','Congelación de la turbina']}},
  rutas:{f:'rutas.csv',o:6,desc:'Caminos alternativos de cada decisión: qué necesitan, de qué dependen y cómo afectan a la sinergia y al IOC.',c:{
    decisionId:['Decisión a la que pertenece.','DEC-PROP'],rutaId:['Identificador dentro de la decisión.','A'],nombre:['Camino tecnológico.','Desarrollo interno de turbina'],
    referencia:['SI si es la línea base (normalmente sin efectos).','SI'],plazo:['Fecha límite propia; vacío = PNR de la decisión.',''],
    requiereInfra:['Infraestructuras que deben terminar antes del plazo/PNR, separadas por |.','INF-TUN|INF-BAN'],
    requiereRutas:['Rutas de otras decisiones que deben estar activas.','DEC-PROP=A'],
    usaNodos:['Nodos core compartidos que usa; si uno falla, la ruta se bloquea.','N-MC'],
    cotsNodos:['Nodos que esta ruta sustituye por COTS en su familia (rompe la sinergia).',''],
    iocMeses:['Desplazamiento del IOC si está activa; negativo adelanta.','0'],descripcion:['Descripción técnica.','Turbina soberana']}},
  capacidades:{f:'capacidades.csv',o:7,desc:'Métricas operativas de una familia, con objetivo y umbral mínimo.',c:{
    id:['Identificador único. Lo usa Efectos.','CAP-RNG'],familia:['Familia a la que pertenece.','F-HALCONX'],nombre:['Nombre completo.','Radio de combate'],
    corto:['Etiqueta corta.','ALCANCE'],unidad:['Unidad.','km'],base:['Valor con la configuración de referencia (> 0).','1100'],
    objetivo:['Valor objetivo: verde si se alcanza.','1000'],umbral:['Mínimo aceptable: ámbar entre umbral y objetivo, rojo por debajo.','900'],
    mayorEsMejor:['SI si más es mejor (alcance); NO si menos es mejor (firma).','SI'],peso:['Peso en la efectividad operativa de la familia.','2']}},
  efectos:{f:'efectos.csv',o:8,desc:'Impacto porcentual de cada ruta sobre cada capacidad. Solo cuentan las rutas activas.',c:{
    decisionId:['Decisión de la ruta.','DEC-PROP'],rutaId:['Ruta que produce el efecto.','B'],capacidadId:['Capacidad afectada.','CAP-RNG'],pct:['Variación en %: −15 reduce un 15 %.','-15']}},
  incrementos:{f:'incrementos.csv',o:9,desc:'Hitos de cada producto en el tiempo, en tres categorías: entrega de producto (demostrador, IOC, bloques, mejoras, FOC), calificación (componente calificado, calificación del sistema) y proyecto (revisión, hito de planificación): qué capacidades entran en servicio y qué nodos core integra cada uno. Alimenta la pestaña Roadmap.',c:{
    id:['Identificador único.','INC-HX-1'],familia:['Familia que evoluciona.','F-HALCONX'],nombre:['Nombre del incremento.','Bloque 1 · penetración'],
    tipo:['Entrega: demostrador, IOC, bloque, mejora o FOC · Calificación: calificacion-componente o calificacion-sistema (con su nodo) · Proyecto: revision o hito-plan (no ponen capacidades en servicio). Fija la categoría y la forma del hito en el gráfico.','IOC'],fecha:['Fecha planificada. Se desplaza con el IOC de la familia si es posterior al iocBase, o con el retraso de sus nodos en fallo si es anterior.','2030-06-30'],
    capacidades:['Capacidades de la misma familia que entran en servicio con este incremento, separadas por |.','CAP-SRV|CAP-RNG'],
    nodos:['Nodos core que integra; si uno falla, el incremento queda bloqueado.','N-INS|N-RDL'],
    nodo:['Solo en la calificación de un componente: el nodo que se califica.','N-INS'],requiere:['Hitos que tienen que cumplirse antes, separados por |.','Q-SQ'],
    ensayos:['Ensayos previstos que necesita, separados por |. Se colocan en la primera ventana de su infraestructura en la que caben.','E-EOIR'],descripcion:['Qué aporta.','Penetración en entorno A2/AD']}},
  ventanas:{f:'ventanas.csv',o:10,desc:'Ventanas de oportunidad de cada infraestructura: cuándo se puede ensayar en ella. Se mueven cuando cambia la disponibilidad.',c:{
    infra:['Infraestructura (id de Infraestructuras).','INF-SJV'],id:['Identificador dentro de la infraestructura.','V1'],inicioPlan:['Inicio planificado.','2027-09-01'],finPlan:['Fin planificado.','2028-01-01'],
    inicio:['Inicio actual (cambia al mover la ventana).','2027-09-01'],fin:['Fin actual.','2028-01-01'],estado:['prevista, confirmada o cancelada.','confirmada'],paralelos:['Ensayos que caben a la vez (vacío = 1).','1']}},
  ensayos:{f:'ensayos.csv',o:11,desc:'Ensayos de V&V o de calificación que necesitan una ventana de una infraestructura. Mientras no hay actividad de V&V enlazada, son previstos.',c:{
    id:['Identificador único. Lo usan los hitos.','E-EOIR'],nombre:['Nombre del ensayo.','Ensayo en vuelo del buscador'],infra:['Infraestructura que necesita.','INF-SJV'],
    nodo:['Componente que se ensaya; el ensayo empieza cuando está listo.','N-EOIR'],duracionSemanas:['Duración en semanas (≥ 1).','6'],tipo:['desarrollo, calificacion o sistema.','desarrollo']}}
};
const tplCSV=t=>{const cols=SCHEMA[t].cols;return cols.map(c=>c.k).join(';')+'\r\n'+cols.map(c=>CSV.cell(DOC[t].c[c.k][1])).join(';');};
const tagOf=(t,c)=>SCHEMA[t].pk.includes(c.k)&&!c.ref?['PK','warn']:c.t==='ref'?['FK','info']:c.t==='list'&&c.ref?['FK*','cots']:c.t==='deps'?['FK*','cots']:null;

function erSVG(){
  const BW=250,GX=70,GY=50,L=46,T=26,RH=14,HH=26;
  const grid={familias:[0,0],dependencias:[1,0],nodos:[2,0],decisiones:[0,1],rutas:[1,1],infraestructuras:[2,1],capacidades:[0,2],efectos:[1,2],incrementos:[2,2]};
  const h=t=>HH+SCHEMA[t].cols.length*RH+8;
  const rowH=[0,1,2].map(r=>Math.max(...Object.entries(grid).filter(([,g])=>g[1]===r).map(([t])=>h(t))));
  const rowY=[T,T+rowH[0]+GY,T+rowH[0]+GY+rowH[1]+GY];
  const B={};for(const[t,[c,r]]of Object.entries(grid))B[t]={x:L+c*(BW+GX),y:rowY[r],w:BW,h:h(t)};
  const W=L+3*BW+2*GX+50,H=rowY[2]+rowH[2]+34;
  const box=t=>{const b=B[t];return`<g><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="6" style="fill:var(--panel);stroke:var(--line)"/>
    <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${HH-4}" rx="6" style="fill:color-mix(in srgb,var(--accent) 16%,var(--panel))"/>
    <text x="${b.x+10}" y="${b.y+16}" font-size="12" style="fill:var(--fg);font-family:var(--f-disp);font-weight:600;letter-spacing:.05em">${SCHEMA[t].t.toUpperCase()}</text>
    <text x="${b.x+b.w-10}" y="${b.y+16}" font-size="10" text-anchor="end" style="fill:var(--mute)">${DOC[t].f}</text>
    ${SCHEMA[t].cols.map((c,i)=>{const tg=tagOf(t,c),yy=b.y+HH+10+i*RH;return`${tg?`<text x="${b.x+10}" y="${yy}" font-size="9" style="fill:${TV[tg[1]]}">${tg[0]}</text>`:''}<text x="${b.x+40}" y="${yy}" font-size="10.5" style="fill:var(--fg)">${c.k}${c.req?'*':''}</text><text x="${b.x+b.w-10}" y="${yy}" font-size="9.5" text-anchor="end" style="fill:var(--mute)">${c.ref&&c.t!=='enum'?'→ '+SCHEMA[c.ref].t.toLowerCase():TL[c.t]}</text>`;}).join('')}</g>`;};
  const P=(pts)=>'M'+pts.map(p=>p.join(',')).join(' L');
  const f=B.familias,dp=B.dependencias,n=B.nodos,dc=B.decisiones,r=B.rutas,inf=B.infraestructuras,cp=B.capacidades,ef=B.efectos,ic=B.incrementos;
  const gapY0=r.y-GY/2,gx=r.x+r.w+GX/2,gapY1=ic.y-GY/2+10,RX1=n.x+n.w+16,RX2=n.x+n.w+34,yB=H-12;
  const E=[
    [[[dp.x,dp.y+40],[f.x+f.w,dp.y+40]],'N:1',(dp.x+f.x+f.w)/2,dp.y+34,'info'],
    [[[dp.x+dp.w,dp.y+54],[n.x,dp.y+54]],'N:1',(dp.x+dp.w+n.x)/2,dp.y+48,'info'],
    [[[dc.x+dc.w/2,dc.y],[f.x+f.w/2,f.y+f.h]],'N:1',dc.x+dc.w/2+18,(dc.y+f.y+f.h)/2+4,'info'],
    [[[r.x,r.y+40],[dc.x+dc.w,r.y+40]],'N:1',(r.x+dc.x+dc.w)/2,r.y+34,'info'],
    [[[r.x+r.w,r.y+110],[inf.x,r.y+110]],'N:M',(r.x+r.w+inf.x)/2,r.y+104,'cots'],
    [[[r.x+r.w,r.y+150],[gx,r.y+150],[gx,gapY0],[n.x+n.w/2,gapY0],[n.x+n.w/2,n.y+n.h]],'N:M',gx+40,gapY0-5,'cots'],
    [[[ef.x+ef.w/2,ef.y],[r.x+r.w/2,r.y+r.h]],'N:1',ef.x+ef.w/2+18,(ef.y+r.y+r.h)/2+4,'info'],
    [[[ef.x,ef.y+54],[cp.x+cp.w,ef.y+54]],'N:1',(ef.x+cp.x+cp.w)/2,ef.y+48,'info'],
    [[[cp.x,cp.y+30],[L-16,cp.y+30],[L-16,f.y+60],[f.x,f.y+60]],'N:1',L-16,(cp.y+f.y)/2,'info'],
    [[[inf.x+inf.w/2,inf.y+inf.h],[inf.x+inf.w/2,gapY1],[L-32,gapY1],[L-32,f.y+84],[f.x,f.y+84]],'N:M',inf.x+inf.w/2-60,gapY1-4,'cots'],
    [[[ic.x+ic.w,ic.y+40],[RX1,ic.y+40],[RX1,n.y+40],[n.x+n.w,n.y+40]],'N:M',RX1,(ic.y+n.y)/2+40,'cots'],
    [[[ic.x+ic.w/2,ic.y+ic.h],[ic.x+ic.w/2,yB],[cp.x+cp.w/2,yB],[cp.x+cp.w/2,cp.y+cp.h]],'N:M',(ic.x+cp.x+cp.w)/2,yB-4,'cots'],
    [[[ic.x+ic.w,ic.y+70],[RX2,ic.y+70],[RX2,10],[f.x+f.w/2,10],[f.x+f.w/2,f.y]],'N:1',(f.x+n.x)/2+BW/2,8,'info']
  ];
  const lines=E.map(([pts,lab,lx,ly,t])=>`<path d="${P(pts)}" fill="none" style="stroke:${TV[t]}" stroke-width="1.4" ${t==='cots'?'stroke-dasharray="5 3"':''} marker-end="url(#mk-${t})"/><text x="${lx}" y="${ly}" font-size="10" text-anchor="middle" style="fill:${TV[t]};stroke:var(--panel2);stroke-width:3;paint-order:stroke">${lab}</text>`).join('');
  const self=`<path d="M${r.x+r.w},${r.y+r.h-30} h22 v18 h-22" fill="none" style="stroke:var(--cots)" stroke-width="1.4" stroke-dasharray="5 3" marker-end="url(#mk-cots)"/><text x="${r.x+r.w+26}" y="${r.y+r.h-17}" font-size="9.5" style="fill:var(--cots)">requiereRutas</text>`;
  return`<svg class="gr" viewBox="0 0 ${W} ${H}" width="100%" style="min-width:820px" role="img" aria-label="Diagrama de relaciones entre las 9 tablas">${markers()}${lines}${self}${Object.keys(grid).map(box).join('')}</svg>`;
}

const REL=[
  ['Dependencias','Familias · Nodos core','familia, nodo','N:M (tabla puente)','Qué familia consume qué nodo. Define la sinergia y reparte el coste del nodo.'],
  ['Decisiones','Familias','familia','N:1','Cada decisión pertenece a una familia; sus rutas mueven el IOC y las capacidades de esa familia.'],
  ['Rutas','Decisiones','decisionId','N:1','Cada decisión tiene 2 o más rutas; la activa es la indicada en seleccion.'],
  ['Rutas','Infraestructuras','requiereInfra','N:M (lista)','La infraestructura debe terminar antes del PNR o plazo; si no, la ruta se bloquea.'],
  ['Rutas','Rutas','requiereRutas','N:M (lista DEC=RUTA)','La ruta solo es viable si las rutas indicadas de otras decisiones están activas.'],
  ['Rutas','Nodos core','usaNodos','N:M (lista)','Puente con Sinergias: si el nodo falla en ensayo, la ruta se bloquea.'],
  ['Rutas','Nodos core','cotsNodos','N:M (lista)','Puente con Sinergias: activar la ruta pasa el nodo a COTS para esa familia y sube la cuota del resto.'],
  ['Infraestructuras','Familias','iocFamilias','N:M (lista)','El retraso de la infraestructura desplaza el IOC de esas familias.'],
  ['Capacidades','Familias','familia','N:1','Métricas que se agregan en la efectividad operativa de la familia.'],
  ['Incrementos','Familias','familia','N:1','Cada incremento es un hito de evolución de una familia en el roadmap.'],
  ['Incrementos','Capacidades','capacidades','N:M (lista)','Capacidades que entran en servicio con el incremento. Su estado actual colorea el hito.'],
  ['Incrementos','Nodos core','nodos','N:M (lista)','Nodos que integra. Un fallo de ensayo bloquea el incremento y lo retrasa.'],
  ['Efectos','Rutas · Capacidades','decisionId+rutaId, capacidadId','N:1 · N:1','Cuánto cambia cada capacidad (en %) cuando la ruta está activa.'],
  ['Ventanas','Infraestructuras','infra','N:1','Cuándo se puede ensayar en cada infraestructura. Se mueven con motivo en la pestaña Infraestructura.'],
  ['Ensayos previstos','Infraestructuras · Nodos core','infra, nodo','N:1 · N:1','El ensayo empieza cuando el nodo está listo y ocupa la primera ventana de la infraestructura en la que cabe.'],
  ['Hitos','Ensayos previstos','ensayos','N:M (lista)','Ensayos que necesita el hito; su fin fija la fecha posible.'],
  ['Hitos','Hitos','requiere','N:M (lista)','Hitos que tienen que cumplirse antes (p. ej. el Bloque 1 requiere el sistema calificado).']
];

function helpBody(){
  const t=ui.htab;
  if(t==='ia')return`<p>Copia este texto y pégalo en otra IA junto con la información de tus programas (documentos, hojas, notas). Contiene el modelo completo, las 9 tablas con sus columnas, las relaciones, las reglas de validación y el formato exacto de salida, para que te devuelva los 9 CSV listos para importar en Datos.</p>
    <div class="row"><button class="btn pri" data-act="aicopy">Copiar instrucciones para IA</button><span class="small mute">${fmtNum(aiPrompt().length)} caracteres</span></div>
    <textarea id="aitxt" readonly aria-label="Instrucciones para IA" style="min-height:340px">${esc(aiPrompt())}</textarea>
    <p class="small mute">Después, en Datos, pega la respuesta completa de la IA en la caja de importación (reconoce los 9 bloques CSV de una vez, o puedes pegar o subir cada CSV por separado) y pulsa Cargar en borrador; revisa los errores y pulsa Aplicar.</p>`;
  const M=S.data.meta,MPT=fmtNum(+M.mesesPorTRL||18),UR=fmtNum(M.umbralRiesgo),MR=fmtNum(M.margenRiesgo,1),FI=fmtNum(M.factorIntegracion*100);
  if(t==='inicio')return`<p>SinerMap une dos modelos en una sola cadena de impacto: la <b>sinergia</b> de nodos core compartidos entre familias de producto (de Sinergias) y el <b>roadmap</b> de decisiones tecnológicas con su punto de no retorno, infraestructuras de ensayo y capacidades (de Roadmap). Un fallo de ensayo o un retraso de infraestructura se propaga a rutas, sinergia, coste, capacidades e IOC, y todo se recalcula al momento.</p>
    <h3 class="sec">Primeros pasos</h3>
    <div class="steps">
      <div class="step"><b>Explora el ejemplo</b><span class="small mute">Arranca con un escenario ficticio de 6 familias y 6 nodos core. En Cartera ves el estado de cada familia y sus causas.</span></div>
      <div class="step"><b>Simula perturbaciones</b><span class="small mute">Sinergias: fallo de ensayo o paso a COTS. Infraestructura: retrasos de infraestructura. Decisiones: cambio de ruta. Fecha de situación: avanzar el tiempo y vencer PNR.</span></div>
      <div class="step"><b>Entiende las causas</b><span class="small mute">Capacidades: cadena causal de degradación. Grafos: pulsa cualquier elemento para aislar lo que lo condiciona y lo que impacta.</span></div>
      <div class="step"><b>Prepara tus datos con IA</b><span class="small mute">Instrucciones › Exportar para IA: copia el texto, pégalo en otra IA con la información de tus programas y te devolverá los 9 CSV.</span></div>
      <div class="step"><b>Carga y valida</b><span class="small mute">Datos: pega la respuesta de la IA, un CSV por tabla o un JSON, o edita a mano. Revisa los errores y pulsa Aplicar.</span></div>
      <div class="step"><b>Informa a dirección</b><span class="small mute">Vista ejecutiva: veredicto, semáforos, decisiones pendientes, riesgos y recomendaciones, con texto listo para copiar.</span></div>
    </div>
    <h3 class="sec">Pestañas</h3>
    <div class="scroll"><table><thead><tr><th>Pestaña</th><th>Qué muestra</th><th>Qué puedes hacer</th></tr></thead><tbody>
      <tr><td><b>Cartera</b></td><td class="small">Estado, causas y avisos, IOC proyectado, coste, ahorro y efectividad de cada familia; cadena de impacto del modelo.</td><td class="small">Pulsar una familia para ver sus rutas.</td></tr>
      <tr><td><b>Sinergias</b></td><td class="small">Matriz nodos × familias; ahorro NRE global y radio de impacto; tarjeta por nodo core (TRL, riesgo, coste, cuota, ahorro, familias) y por familia (coste, Δ, ahorro, retraso y modo de cada nodo).</td><td class="small">Simular fallo o re-ensayo; romper, pasar a COTS o reintegrar la sinergia; pasar el cursor para ver qué se relaciona con qué.</td></tr>
      <tr><td><b>Infraestructura</b></td><td class="small">Ventanas de oportunidad: diagrama temporal con las ventanas de infraestructura (planificada y efectiva), PNR e IOC; tarjeta por infraestructura con estado, fechas y margen de cada ruta dependiente.</td><td class="small">Retrasar o adelantar con −1/+1/+3 m, Reset o el deslizador.</td></tr>
      <tr><td><b>Decisiones</b></td><td class="small">Cada decisión como bifurcación: ruta activa, alternativas, bloqueos y motivos, requisitos (infraestructuras, nodos, otras rutas) y efectos.</td><td class="small">Pulsar una ruta viable para activarla.</td></tr>
      <tr><td><b>Capacidades</b></td><td class="small">Por familia: efectividad, IOC, cadena causal de degradación y matriz con valor, nivel frente a umbral y objetivo, semáforo y aporte de cada decisión.</td><td class="small">Elegir la familia.</td></tr>
      <tr><td><b>Roadmap</b></td><td class="small">Evolución de cada familia en el tiempo: hitos de entrega (demostrador, IOC, bloques, mejoras, FOC), de calificación y de proyecto (revisiones, hitos de planificación), filtrables por categoría en la leyenda, con las capacidades que entran en servicio, banda que crece con las capacidades, fecha del plan frente a la proyectada e hitos del motor (TRL, PNR, infraestructuras).</td><td class="small">Filtrar por familia; pulsar un hito para ver sus capacidades y nodos; comparar con el plan.</td></tr>
      <tr><td><b>Grafos</b></td><td class="small">Trazabilidad de rutas (nodos e infraestructuras → rutas → capacidades) y red de sinergia (nodos ↔ familias).</td><td class="small">Pulsar un elemento para aislar su cadena; filtrar por familia o solo rutas activas.</td></tr>
      <tr><td><b>Datos</b></td><td class="small">Las 9 tablas y los parámetros del escenario.</td><td class="small">Editar, importar, validar, aplicar, exportar JSON o CSV y restaurar la demostración.</td></tr>
    </tbody></table></div>
    <h3 class="sec">Cabecera y registro</h3>
    <ul class="ul">
      <li><b>Fecha de situación</b>: el «hoy» de la simulación. Las decisiones con PNR anterior quedan comprometidas y ya no se pueden cambiar.</li>
      <li><b>Reiniciar simulación</b>: quita fallos, COTS manuales y retrasos y vuelve a las rutas de referencia, conservando tus datos. Pide una segunda pulsación para confirmar.</li>
      <li><b>Almacenamiento</b>: estado del guardado (verde = escrito en la carpeta), carpeta de datos, versiones e importación o exportación del JSON.</li>
      <li><b>Vista ejecutiva</b>: resumen para dirección generado con el estado actual.</li>
      <li><b>Registro de impacto</b> (columna derecha): cada acción y todo lo que provoca en cadena, del más reciente al más antiguo.</li>
    </ul>
    <h3 class="sec">Dónde se guardan los datos</h3>
    <ul class="ul">
      <li><b>Base de datos local</b> (IndexedDB) del navegador: guarda cada cambio al momento. No es la caché: no se borra al limpiar el historial de navegación, solo si borras los datos del sitio.</li>
      <li><b>Carpeta de datos</b> en tu disco (versión local <i>SinerMap.html</i> en Chrome o Edge): botón <b>Almacenamiento</b> › Vincular carpeta. Cada cambio se escribe en <span class="mono">sinermap-datos.json</span> y cada versión en <span class="mono">historico/</span>. Al abrir la app, si el JSON de la carpeta es más reciente, se cargan esos datos.</li>
      <li><b>Versiones</b>: guarda una con nombre antes de cada comité. Se crea además una copia automática al empezar cada día y antes de restaurar o importar.</li>
      <li>El navegador pide permiso para la carpeta cada vez que abres la app: si el botón de la cabecera dice «Carpeta desconectada», púlsalo y elige Reconectar.</li>
    </ul>
    <h3 class="sec">Código de colores</h3>
    <div class="row">${pill('Verde · viable / nominal','ok')}${pill('Ámbar · en riesgo','warn')}${pill('Rojo · bloqueado / crítico','crit')}${pill('Azul · aviso o ruta activa','info')}${pill('Violeta · COTS','cots')}</div>
    <p class="small mute">Los cambios se guardan en este navegador. Exporta el JSON desde Datos para conservar o compartir un escenario.</p>`;
  if(t==='datos')return`<p>El escenario se compone de <b>9 tablas</b> y unos pocos <b>parámetros</b>. Hay tres formas de cargarlo, siempre en la pestaña Datos:</p>
    <p>También puedes crear nodos, ensayos, capacidades e hitos desde la PBS, V&amp;V, Requisitos o Calificación con <b>Añadir desde…</b>: quedan enlazados y Roadmap avisa si cambian en su origen.</p>
    <ul class="ul">
      <li><b>Con IA</b>: copia las instrucciones de la pestaña «Exportar para IA», pégalas en otra IA con tu información y pega su respuesta completa en la caja de importación. Se reconocen los 9 bloques CSV de una vez.</li>
      <li><b>Por CSV</b>: sube o pega un CSV por tabla (separador ; , o tabulador). La tabla se reconoce por el nombre del archivo o por las cabeceras. Usa las plantillas de abajo.</li>
      <li><b>A mano o JSON</b>: edita las celdas directamente, añade o borra filas, o importa un JSON exportado antes. Para restaurar un escenario completo guardado (incluido <span class="mono">sinermap-datos.json</span> o un archivo de <span class="mono">historico/</span>), usa Almacenamiento › Importar JSON.</li>
    </ul>
    <p class="small mute">Todo entra primero en un <b>borrador</b>: Aplicar lo valida y, si no hay errores, recalcula el escenario. Descartar borrador lo deshace. Columnas con * obligatorias; listas separadas con |; fechas AAAA-MM-DD o DD/MM/AAAA; números con coma o punto decimal. Orden recomendado, porque cada tabla referencia a las anteriores: ${TABLES.map(k=>SCHEMA[k].t).join(' → ')}.</p>
    <h3 class="sec">Parámetros del escenario</h3>
    <div class="scroll"><table><thead><tr><th>Parámetro</th><th>Valor actual</th><th>Para qué sirve</th></tr></thead><tbody>
      <tr><td>Nombre del escenario</td><td class="small">${esc(M.nombre)}</td><td class="small">Título en cabecera y vista ejecutiva.</td></tr>
      <tr><td>Fecha de situación</td><td class="mono small">${D.fmt(M.fechaSituacion)}</td><td class="small">«Hoy» de la simulación (se cambia en la cabecera). Los PNR anteriores quedan comprometidos.</td></tr>
      <tr><td>Factor de integración</td><td class="mono small">${FI} %</td><td class="small">Coste de integrar un nodo compartido en cada familia, como % de su coste base.</td></tr>
      <tr><td>Umbral de riesgo de nodo</td><td class="mono small">${UR}</td><td class="small">Un nodo con riesgo igual o mayor pone en riesgo a sus familias.</td></tr>
      <tr><td>Margen de aviso PNR</td><td class="mono small">${MR} m</td><td class="small">Con menos margen que este, una ruta viable genera un aviso de PNR ajustado.</td></tr>
      <tr><td>Meses por nivel de TRL</td><td class="mono small">${MPT} m</td><td class="small">Tiempo supuesto para madurar un nivel de TRL. Decide si un TRL bajo llega a tiempo al IOC (aviso) o no (riesgo).</td></tr>
    </tbody></table></div>
    <h3 class="sec">Las 9 tablas</h3>
    ${TABLES.map(k=>`<div class="tdoc">
      <div class="row between"><div><b>${DOC[k].o}. ${SCHEMA[k].t}</b> <span class="mono small mute">${DOC[k].f}</span></div><button class="btn sm" data-act="tpl" data-t="${k}">Copiar plantilla CSV</button></div>
      <span class="small mute">${esc(DOC[k].desc)}</span>
      <div class="scroll"><table><thead><tr><th>Columna</th><th>Tipo</th><th>Oblig.</th><th>Descripción</th><th>Ejemplo</th></tr></thead><tbody>
      ${SCHEMA[k].cols.map(c=>{const tg=tagOf(k,c);return`<tr><td class="mono">${tg?`<span class="tag ${tg[1]}">${tg[0]}</span> `:''}${c.k}</td><td class="small">${c.t==='enum'?c.ref.join(' / '):c.ref?`${TL[c.t]} de ${SCHEMA[c.ref].t}`:TL[c.t]}</td><td>${c.req?'Sí':''}</td><td class="small">${esc(DOC[k].c[c.k][0])}</td><td class="mono small">${esc(DOC[k].c[c.k][1])}</td></tr>`;}).join('')}
      </tbody></table></div>
      <pre id="tpl-${k}">${esc(tplCSV(k))}</pre></div>`).join('')}
    <p class="small mute"><span class="tag warn">PK</span> clave única · <span class="tag info">FK</span> referencia a otra tabla · <span class="tag cots">FK*</span> lista de referencias. Lo que genera la simulación (fallos de ensayo, COTS manuales, rutas forzadas) no se carga: lo producen los botones.</p>`;
  if(t==='relaciones')return`<p>Así se conectan las 9 tablas. Las líneas continuas son referencias simples; las discontinuas, listas de referencias (relación N:M). <b>Familias</b> es el centro: todo acaba afectando a su coste, IOC, capacidades o estado. El puente entre los dos modelos está en <b>Rutas</b>: <i>usaNodos</i> y <i>cotsNodos</i> conectan las decisiones del roadmap con los nodos core de la sinergia.</p>
    <div class="scroll">${erSVG()}</div>
    <div class="scroll"><table><thead><tr><th>Desde</th><th>Hacia</th><th>Campo</th><th>Tipo</th><th>Qué significa</th></tr></thead><tbody>
      ${REL.map(r=>`<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td class="mono small">${r[2]}</td><td class="small">${r[3]}</td><td class="small">${r[4]}</td></tr>`).join('')}</tbody></table></div>
    <p class="small mute">Para ver estas relaciones con tus datos reales, usa la pestaña Grafos.</p>`;
  if(t==='glosario')return`<div class="scroll"><table><tbody>
      ${[['Nodo core','Módulo tecnológico transversal (navegación, enlace, sensor, computador, propulsión…) que se desarrolla una vez y comparten varias familias.'],
        ['Familia','Plataforma o programa de producto que integra nodos core más su coste propio de plataforma.'],
        ['Sinergia','Compartir un nodo core entre familias para repartir su coste de desarrollo.'],
        ['k','Número de familias que comparten un nodo en sinergia (sin COTS).'],
        ['Cuota','Lo que paga cada familia por un nodo compartido: coste base ÷ k + integración.'],
        ['NRE','Non-Recurring Engineering: coste de desarrollo que se paga una sola vez.'],
        ['Ahorro NRE','Diferencia entre desarrollar el nodo en cada familia por separado y compartirlo.'],
        ['COTS','Commercial Off-The-Shelf: producto comercial que sustituye al nodo propio. Rompe la sinergia, resta soberanía y puede tener restricciones de exportación.'],
        ['Radio de impacto','Número de familias que se ven afectadas si un nodo falla.'],
        ['TRL','Technology Readiness Level, madurez tecnológica de 1 a 9.'],
        ['Fallo de ensayo','Ensayo fallido de un nodo: baja su TRL, sube su riesgo, retrasa y bloquea a sus familias.'],
        ['Decisión','Bifurcación tecnológica con varias rutas alternativas y una fecha límite.'],
        ['Ruta','Camino alternativo de una decisión, con requisitos y efectos propios. La de referencia es la línea base.'],
        ['PNR','Point of No Return: fecha a partir de la cual la decisión queda congelada.'],
        ['Plazo','Fecha límite propia de una ruta; si está vacía se usa el PNR.'],
        ['Margen','Meses entre el fin de una infraestructura y el PNR o plazo de la ruta que la necesita.'],
        ['Ruta forzada','Cambio de ruta que hace el motor cuando la activa deja de ser viable antes del PNR.'],
        ['Compromiso roto','La ruta de una decisión con PNR vencido ha dejado de ser viable.'],
        ['Infraestructura','Laboratorio, banco, túnel o campaña de ensayo con ventana de uso; cuello de botella del calendario.'],
        ['Camino crítico IOC','Infraestructura cuyo retraso desplaza directamente el IOC de una familia.'],
        ['IOC','Initial Operational Capability: fecha de capacidad operativa inicial.'],
        ['Capacidad','Métrica operativa (alcance, carga, firma…) con valor de referencia, objetivo y umbral mínimo.'],
        ['Efectividad operativa','Media ponderada de lo cerca que está cada capacidad de su objetivo (0–100 %).'],
        ['Incremento','Hito de un producto. De entrega (demostrador, IOC, bloque, mejora, FOC), pone en servicio capacidades nuevas; de calificación, marca un componente o el sistema calificados; de proyecto, una revisión o un hito de planificación de esa familia.'],
        ['FOC','Full Operational Capability: capacidad operativa plena.'],
        ['Bloque','Versión del producto que añade un paquete de capacidades sobre la anterior.'],
        ['Aviso','Señal que conviene vigilar pero no cambia el estado de la familia.']]
        .map(([a,b])=>`<tr><td style="white-space:nowrap"><b>${a}</b></td><td class="small">${b}</td></tr>`).join('')}
    </tbody></table></div>`;
  return`<h3 class="sec">Cadena de cálculo</h3>
    <p>Cada acción recalcula todo en este orden: infraestructuras → decisiones (en orden de dependencias entre ellas) → sinergia efectiva → coste por nodo y familia → capacidades → IOC, avisos y estado de cada familia → registro de impacto.</p>
    <h3 class="sec">Nodos core y sinergia</h3>
    <ul class="ul">
      <li><b>Fallo de ensayo</b>: TRL −2, riesgo +30 y retraso de 6 + 0,35 × riesgo meses. Bloquea a las familias que lo consumen en sinergia y a las rutas que lo usan (usaNodos). El re-ensayo restaura los valores.</li>
      <li><b>Cuota</b> de una familia por un nodo = coste base ÷ k + ${FI} % del coste base (integración). <b>Ahorro NRE</b> del nodo = k × coste base − (coste base + k × integración).</li>
      <li><b>COTS</b>: la familia paga el coste COTS y sale de k, así que sube la cuota de las demás y baja el ahorro. Romper la sinergia desbloquea a una familia afectada por un fallo.</li>
      <li><b>Dependencia gobernada</b>: si una ruta la declara en usaNodos o cotsNodos, solo cambia al cambiar de ruta en la pestaña Decisiones.</li>
    </ul>
    <h3 class="sec">Infraestructuras</h3>
    <ul class="ul">
      <li>Fin efectivo = fecha disponible + retraso + duración. Margen de una ruta = su plazo (o el PNR) − fin efectivo.</li>
      <li>Estado: <b>bloquea ruta</b> si algún margen es negativo; <b>en riesgo</b> si es menor que ${MR} m; <b>nominal</b> en otro caso; <b>sin dependencias</b> si ninguna ruta la necesita.</li>
      <li>Si tiene familias en <i>iocFamilias</i>, su retraso se suma al IOC de esas familias.</li>
    </ul>
    <h3 class="sec">Decisiones y rutas</h3>
    <ul class="ul">
      <li><b>Ruta viable</b>: sus infraestructuras terminan a tiempo, sus requiereRutas están activas y ningún nodo de usaNodos está en fallo.</li>
      <li><b>Cambio forzado</b>: si la ruta activa deja de ser viable antes del PNR, el motor activa la alternativa viable que menos degrada capacidades (suma de |%| × peso) y lo registra con su causa. No vuelve sola: cuando desaparece la causa debes reactivarla en Decisiones.</li>
      <li>Estados: ${pill('Nominal','ok')} ${pill('PNR en riesgo','warn')} (viable, margen menor de ${MR} m) ${pill('Ruta forzada','crit')} ${pill('Sin ruta viable','crit')} ${pill('Comprometida','info')} (PNR vencido) ${pill('Compromiso roto','crit')} (PNR vencido y ruta no viable).</li>
    </ul>
    <h3 class="sec">Capacidades</h3>
    <ul class="ul">
      <li>Valor = base × Π(1 + efecto % de cada ruta activa). Semáforo: operativa si alcanza el objetivo, degradada entre umbral y objetivo, crítica por debajo del umbral.</li>
      <li>Efectividad operativa de la familia = media ponderada por peso de lo cerca que está cada capacidad de su objetivo (0 % a dos bandas umbral-objetivo por debajo, 100 % en el objetivo).</li>
    </ul>
    <h3 class="sec">IOC y estado de la familia</h3>
    <ul class="ul">
      <li><b>IOC proyectado</b> = IOC base + Σ iocMeses de las rutas activas + mayor retraso de infraestructura crítica + mayor retraso de nodo bloqueante.</li>
      <li>${pill('Bloqueada','crit')} si consume en sinergia un nodo en fallo o tiene una decisión sin ruta viable o con compromiso roto.</li>
      <li>${pill('En riesgo','warn')} si un nodo supera el umbral de riesgo (${UR}), si un nodo está por debajo del TRL requerido y no le da tiempo a madurar antes del IOC (a ${MPT} meses por nivel), si tiene una decisión forzada, si se retrasa una infraestructura crítica para su IOC o si una capacidad está por debajo del umbral.</li>
      <li>${pill('Viable','ok')} en otro caso, con posibles <b>avisos</b> en azul que no cambian el estado: TRL bajo que llega a tiempo, margen de PNR ajustado o capacidad degradada.</li>
    </ul>
    <h3 class="sec">Roadmap de producto</h3>
    <ul class="ul">
      <li><b>Fecha proyectada</b> de un incremento: si su fecha del plan es igual o posterior al IOC base de la familia, se desplaza lo mismo que el IOC proyectado; si es anterior, se desplaza el mayor retraso de sus nodos en fallo.</li>
      <li>Estado: ${pill('Bloqueado','crit')} si integra un nodo en fallo que la familia consume en sinergia; ${pill('En riesgo','warn')} si alguna de sus capacidades está bajo umbral o un nodo está en riesgo; ${pill('Retrasado','warn')} si se desplaza; ${pill('Entregado','ok')} si su fecha proyectada ya pasó; ${pill('Planificado','info')} en otro caso.</li>
      <li>La banda de cada familia empieza en su primer hito y su grosor crece con las capacidades acumuladas en servicio.</li>
      <li>Hitos del motor: fecha estimada en que cada nodo alcanza el TRL requerido (hoy + niveles que faltan × ${MPT} meses), PNR de sus decisiones, fin de sus infraestructuras críticas y, en Vértice, las revisiones del proyecto (hitos de los nodos raíz de Planificación) como sugerencia en gris en cada familia: al pulsarla se añade como hito de tipo revisión con «Añadir desde Planificación…».</li>
    </ul>
    <h3 class="sec">Vista ejecutiva</h3>
    <ul class="ul">
      <li>Las recomendaciones se generan con reglas: re-ensayo de nodos en fallo (con el coste de pasar a COTS), escalar decisiones sin ruta, ratificar cambios forzados, proteger infraestructuras con poco margen, recuperar retrasos que mueven el IOC, revisar capacidades bajo umbral, madurar nodos en riesgo y revisar nodos con poca sinergia. Se muestran hasta 8.</li>
      <li>Las decisiones a atender son las que no están nominales o vencen en los próximos 6 meses.</li>
    </ul>`;
}
function aiPrompt(){
  const M=S.data.meta,typeTxt=(k,c)=>c.t==='enum'?`una de: ${c.ref.join(' | ')}`:c.t==='ref'?`id existente en ${DOC[c.ref].f}`:c.t==='list'?`lista de ids de ${DOC[c.ref].f} separados por | (puede ir vacía)`:c.t==='deps'?'lista DECISION_ID=RUTA_ID separada por | (puede ir vacía)':{text:'texto',num:'número (coma o punto decimal)',int:'entero',date:'fecha AAAA-MM-DD',bool:'SI o NO'}[c.t];
  const L=[];
  L.push('# TAREA','Eres un analista de programas de defensa. Con la información que te doy (documentos, tablas, notas), genera los 9 archivos CSV que alimentan la herramienta SinerMap, un simulador de cartera que combina la sinergia de módulos tecnológicos compartidos (nodos core) entre familias de sistemas con el roadmap de decisiones tecnológicas, sus puntos de no retorno (PNR), infraestructuras de ensayo y capacidades operativas.','');
  L.push('# REGLAS GENERALES',
    '1. No inventes datos. Usa solo lo que aparece en la información aportada. Si un dato obligatorio no está, propón una estimación razonable y márcala en la lista de supuestos del final; si es opcional, déjalo vacío.',
    '2. Mantén la integridad referencial: todo id que uses en una referencia debe existir en la tabla correspondiente, escrito exactamente igual.',
    '3. Usa ids cortos, estables y sin espacios ni tildes (ejemplos: F-SQUALL, N-INS, INF-TUN, DEC-PROP, CAP-RNG). Las rutas se identifican con A, B, C… dentro de cada decisión.',
    '4. Formato CSV: UTF-8, separador punto y coma (;), primera fila con las cabeceras exactas indicadas y en ese orden, una fila por registro, sin filas de totales. Entrecomilla con " los campos que contengan ; o saltos de línea.',
    '5. Fechas en AAAA-MM-DD. Booleanos SI/NO. Listas separadas por | sin espacios.',
    '6. Devuelve cada archivo en un bloque de código separado, precedido de su nombre de archivo, en este orden: '+TABLES.map(k=>DOC[k].f).join(', ')+'.',
    '7. Al final añade dos listas: SUPUESTOS (cada valor estimado y por qué) y HUECOS (información que falta y que conviene pedir).','');
  L.push('# MODELO DE DATOS (9 tablas)');
  TABLES.forEach(k=>{const sch=SCHEMA[k];L.push('',`## ${DOC[k].o}. ${DOC[k].f} — ${sch.t}`,DOC[k].desc,`Clave única: ${sch.pk.join(' + ')}`,'Columnas (* = obligatoria):');
    sch.cols.forEach(c=>L.push(`- ${c.k}${c.req?' *':''} [${typeTxt(k,c)}]: ${DOC[k].c[c.k][0]} Ejemplo: ${DOC[k].c[c.k][1]||'(vacío)'}`));
    L.push('Plantilla:',tplCSV(k).replace(/\r/g,''));});
  L.push('','# RELACIONES');REL.forEach(r=>L.push(`- ${r[0]} → ${r[1]} (campo ${r[2]}, ${r[3]}): ${r[4]}`));
  L.push('','# REGLAS DE VALIDACIÓN (la herramienta rechaza el archivo si no se cumplen)',
    '- Cada decisión tiene al menos 2 rutas en rutas.csv y su columna seleccion coincide con un rutaId de esa decisión. Normalmente una ruta es la de referencia (referencia=SI), sin efectos.',
    '- requiereRutas no puede apuntar a la propia decisión ni formar ciclos entre decisiones.',
    '- Cada fila de efectos.csv corresponde a una pareja decisionId + rutaId existente en rutas.csv.',
    '- TRL entre 1 y 9; riesgo entre 0 y 100; costeBase > 0; duracionMeses ≥ 1; base de capacidad > 0.',
    '- Capacidades: si mayorEsMejor=SI, objetivo ≥ umbral; si mayorEsMejor=NO, objetivo ≤ umbral.',
    '- No repitas claves (por ejemplo, la misma familia y nodo dos veces en dependencias.csv).','');
  L.push('# CÓMO USA LA HERRAMIENTA ESTOS DATOS (para que elijas bien los valores)',
    `- Cuota de una familia por un nodo = costeBase ÷ nº de familias que lo comparten + ${fmtNum(M.factorIntegracion*100)} % del costeBase. Pasar a COTS cuesta cotsCoste.`,
    `- Un nodo con riesgo ≥ ${fmtNum(M.umbralRiesgo)}, o con TRL menor que el trlRequerido de la familia sin tiempo para madurar antes del iocBase (${fmtNum(+M.mesesPorTRL||18)} meses por nivel), pone a la familia en riesgo. Si da tiempo, solo es un aviso.`,
    '- Una ruta es viable si sus infraestructuras (requiereInfra) terminan antes del plazo de la ruta o, si está vacío, del PNR de la decisión; si sus requiereRutas están activas, y si ningún nodo de usaNodos falla en ensayo.',
    '- cotsNodos: al activar la ruta, la familia de la decisión deja de compartir ese nodo y compra el COTS.',
    '- Capacidad = base × producto de (1 + pct/100) de las rutas activas. pct negativo reduce el valor.',
    '- IOC proyectado = iocBase + iocMeses de las rutas activas + retraso de infraestructuras con esa familia en iocFamilias.',
    '- Incrementos: los posteriores al iocBase se desplazan con el IOC de la familia; los anteriores, con el retraso de sus nodos en fallo. Las capacidades de un incremento deben ser de la misma familia.',
    `- Parámetros que se fijan dentro de la herramienta, no en los CSV: factor de integración ${fmtNum(M.factorIntegracion*100)} %, umbral de riesgo de nodo ${fmtNum(M.umbralRiesgo)}, margen de aviso de PNR ${fmtNum(M.margenRiesgo,1)} meses, ${fmtNum(+M.mesesPorTRL||18)} meses por nivel de TRL. Si la información aportada sugiere otros valores, indícalos en SUPUESTOS.`,'');
  L.push('# CÓMO EXTRAER CADA TABLA DE LA INFORMACIÓN DISPONIBLE',
    '- familias: programas o líneas de producto con su coste de plataforma, fecha de IOC y TRL exigido.',
    '- nodos: subsistemas o tecnologías reutilizables (navegación, enlaces, sensores, computadores, propulsión, guerra electrónica…), con su TRL, riesgo, coste de desarrollo y alternativa comercial.',
    '- dependencias: qué familia usa qué nodo y lo crítico que es para ella.',
    '- infraestructuras: laboratorios, bancos, túneles, cámaras o campañas de ensayo con fecha y duración.',
    '- decisiones y rutas: alternativas tecnológicas abiertas (desarrollo propio vs COTS, arquitecturas…) con su fecha límite y lo que necesita cada una.',
    '- capacidades y efectos: requisitos operativos (alcance, carga, firma, autonomía…) y cuánto los mejora o empeora cada ruta.',
    '- incrementos: hitos del roadmap de cada producto (entrega: demostrador, IOC, bloques, mejoras, FOC; calificación: calificacion-componente, calificacion-sistema; proyecto: revision, hito-plan) con su fecha, las capacidades de esa familia que entran en servicio y los nodos que integran. Cada capacidad debería aparecer en algún incremento de su familia.','');
  L.push('# INFORMACIÓN DISPONIBLE','[Pega aquí debajo los documentos o datos de tus programas]');
  return L.join('\n');
}
function helpSheet(){
  const tabs=[['inicio','Inicio rápido'],['datos','Datos a cargar'],['relaciones','Relaciones'],['motor','Lógica del motor'],['glosario','Glosario']];
  return`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="hlp-t">
    <div class="sheet-h"><h2 id="hlp-t">Instrucciones</h2><div class="row"><button class="btn pri" data-act="aicopy">Copiar instrucciones para IA</button><button class="btn" data-act="close">Cerrar</button></div></div>
    <div class="tchips">${tabs.map(([k,l])=>`<button class="${ui.htab===k?'on':''}" data-act="htab" data-t="${k}">${l}</button>`).join('')}</div>
    ${helpBody()}</div>`;
}

/* ---------- vista ejecutiva ---------- */
function execModel(){
  const m=S.m,t=m.tot,M=S.data.meta,U=+M.umbralRiesgo,famA=id=>(m.fams.find(x=>x.f.id===id)||{f:{alias:id}}).f.alias;
  const atten=[...m.res.values()].filter(o=>(o.estado!=='NOMINAL'&&o.estado!=='COMPROMETIDA')||(!o.committed&&o.meses<6)).sort((a,b)=>a.dec.pnr.localeCompare(b.dec.pnr));
  const risks=[...m.N.values()].map(n=>{const cons=m.deps.filter(d=>d.nodo===n.id&&!d.cotsEf).map(d=>m.fams.find(x=>x.f.id===d.familia));
    const low=cons.filter(x=>{const l=x.lines.find(z=>z.n.id===n.id);return l&&l.trlRiesgo;});const lvl=n.fallo?3:n.riesgoEf>=U?2:low.length?1:0;return{n,cons,low,lvl};}).filter(r=>r.lvl&&r.cons.length).sort((a,b)=>b.lvl-a.lvl||b.cons.length-a.cons.length);
  const caps=m.caps.filter(c=>c.estado!=='OK');
  const recs=[];
  risks.filter(r=>r.n.fallo).forEach(r=>{const blk=m.fams.filter(x=>x.bloq.some(l=>l.n.id===r.n.id));
    const extra=blk.reduce((a,x)=>{const l=x.lines.find(z=>z.n.id===r.n.id);return a+((+r.n.cotsCoste||0)-l.coste);},0);
    recs.push(`Priorizar el re-ensayo de ${r.n.codigo} ${r.n.nombre}: bloquea a ${blk.map(x=>x.f.alias).join(', ')} y retrasa su IOC ${r.n.retraso} meses. Alternativa para desbloquear: pasar esas familias a COTS.`);});
  [...m.res.values()].filter(o=>o.estado==='INVIABLE'||o.estado==='CRITICA').forEach(o=>recs.push(`Escalar ${o.dec.id} ${o.dec.nombre} (${famA(o.dec.familia)}): ${o.estado==='CRITICA'?'compromiso roto tras el PNR':'ninguna ruta es viable'}. ${o.evals.map(e=>e.mot[0]).filter(Boolean).slice(0,2).join('; ')}.`));
  [...m.res.values()].filter(o=>o.estado==='FORZADA').forEach(o=>recs.push(`Ratificar en comité el cambio forzado de ${o.dec.id} ${o.dec.nombre} a la ruta ${o.sel} (${o.ruta.nombre})${o.dec.causa?`, causado por: ${(o.dec.causa.mot||[]).join('; ')}`:''}; o reactivar la ruta ${o.dec.causa?o.dec.causa.desde:'original'} cuando desaparezca la causa.`));
  [...m.res.values()].filter(o=>o.estado==='EN_RIESGO').forEach(o=>{const sel=o.evals.find(e=>e.r.rutaId===o.sel),c=sel.ri.slice().sort((a,b)=>a.mg-b.mg)[0];
    if(c)recs.push(`Proteger el calendario de ${c.iid}: solo ${fmtNum(c.mg,1)} meses de margen frente al ${o.ruta.plazo?'plazo':'PNR'} de ${o.dec.id} (${D.fmt(c.plazo)}).`);});
  [...m.I.values()].filter(i=>i.retrasoMeses>0&&(i.iocFamilias||[]).length).forEach(i=>recs.push(`Recuperar el retraso de ${i.id} ${i.nombre} (+${i.retrasoMeses} m): desplaza el IOC de ${i.iocFamilias.map(famA).join(', ')}.`));
  const crit=caps.filter(c=>c.estado==='CRITICA');
  [...new Set(crit.map(c=>c.familia))].forEach(fid=>{const cs=crit.filter(c=>c.familia===fid),src=[...new Set(cs.flatMap(c=>c.contrib.filter(x=>worse(c,x.pct)).map(x=>`${x.decId} ruta ${x.rutaId}`)))];
    recs.push(`Revisar las capacidades bajo umbral de ${famA(fid)} (${cs.map(c=>{const d=Math.abs(c.valor)<200?1:0;return`${c.corto} ${fmtNum(c.valor,d)} vs ${fmtNum(c.umbral,d)}`;}).join('; ')}), causadas por ${src.join(', ')}.`);});
  risks.filter(r=>!r.n.fallo).slice(0,3).forEach(r=>recs.push(`Plan de maduración para ${r.n.codigo} ${r.n.nombre} (TRL ${r.n.trlEf}, riesgo ${Math.round(r.n.riesgoEf)}): lo consumen ${r.cons.map(x=>x.f.alias).join(', ')}${r.low.length?`; por debajo del TRL requerido por ${r.low.map(x=>x.f.alias).join(', ')}`:''}.`));
  [...m.N.values()].filter(n=>m.econ.get(n.id).kAll>0&&m.econ.get(n.id).k<=1).forEach(n=>recs.push(`Revisar el caso de negocio de ${n.codigo} ${n.nombre}: solo ${m.econ.get(n.id).k} familia(s) lo comparten, la sinergia apenas amortiza su desarrollo.`));
  m.incs.filter(z=>z.estado==='BLOQUEADO').forEach(z=>recs.push(`Desbloquear ${z.nombre} de ${z.fx.f.alias} (${D.fmt(z.proj)}): depende de ${z.ls.filter(q=>q.l&&q.l.bloquea).map(q=>q.n.codigo||q.n.id).join(', ')} en fallo${z.cps.length?` y retrasa la entrada en servicio de ${z.cps.map(c=>c.corto).join(', ')}`:''}.`));
  if(!recs.length)recs.push('Mantener la configuración actual: no hay bloqueos, decisiones forzadas ni capacidades críticas.');
  const tone=t.bloq||t.inv?'crit':t.riesgo||t.forz?'warn':'ok';
  const dc=t.coste-t.baseline;
  const verdict=`${t.viable} de ${m.fams.length} familias viables, ${t.riesgo} en riesgo y ${t.bloq} bloqueadas.${t.forz?` ${t.forz} decisión(es) forzada(s) por el motor.`:''}${t.inv?` ${t.inv} decisión(es) sin ruta viable.`:''}`;
  return{m,t,atten,risks,caps,recs:recs.slice(0,8),tone,verdict,dc,famA};
}
function execSheet(){
  const X=execModel(),{m,t}=X,M=S.data.meta;
  const fams=m.fams.slice().sort((a,b)=>({'BLOQUEADA':0,'EN RIESGO':1,'VIABLE':2}[a.estado]-{'BLOQUEADA':0,'EN RIESGO':1,'VIABLE':2}[b.estado]));
  return`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="ex-t">
    <div class="sheet-h"><div><span class="lbl">Vista ejecutiva para dirección</span><h2 id="ex-t" style="text-transform:none;letter-spacing:.02em;font-size:20px">${esc(M.nombre)}</h2>
      <span class="small mute">Situación a ${D.fmt(M.fechaSituacion)} · generada ${new Date().toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})}</span></div>
      <div class="row"><button class="btn" data-act="exccopy">Copiar resumen</button><button class="btn" data-act="close">Cerrar</button></div></div>
    <div class="ex-verdict ${X.tone}"><span>${esc(X.verdict)}</span></div>
    <div class="ex-kpi">
      <div><span class="lbl">Familias</span><span class="v"><span class="ok">${t.viable}</span> · <span class="warn">${t.riesgo}</span> · <span class="crit">${t.bloq}</span></span><span class="small mute">viables · riesgo · bloqueadas</span></div>
      <div><span class="lbl">Decisiones a atender</span><span class="v ${X.atten.length?'warn':''}">${X.atten.length}</span><span class="small mute">de ${t.nDec}</span></div>
      <div><span class="lbl">Retraso IOC acumulado</span><span class="v ${t.slip?'warn':''}">${fmtNum(t.slip)} m</span></div>
      <div><span class="lbl">Dependencias COTS</span><span class="v">${t.cots} / ${t.nDeps}</span></div>
    </div>
    <h3 class="sec">Recomendaciones</h3>
    <ol class="recs">${X.recs.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>
    <h3 class="sec">Estado por familia</h3>
    <div class="scroll"><table><thead><tr><th></th><th>Familia</th><th>Estado</th><th>IOC base → proyectado</th><th class="r">Efectividad</th><th>Motivo principal</th></tr></thead><tbody>
      ${fams.map(x=>`<tr><td><span class="dot ${FAMST[x.estado]}"></span></td><td><b>${esc(x.f.alias)}</b><div class="small mute">${esc(x.f.clase||'')}</div></td><td>${pill(x.estado,FAMST[x.estado])}</td>
        <td class="num">${D.fmt(x.f.iocBase)} → ${D.fmt(x.ioc)} <span class="small ${x.iocD>0?'warn':x.iocD<0?'ok':'mute'}">${fmtSign(x.iocD)} m</span></td>
        <td class="num r">${x.efect==null?'<span class="mute">—</span>':fmtNum(x.efect)+' %'}</td>
        <td class="small">${x.mot.length?esc(x.mot.slice(0,2).map(z=>z[1]).join(' · ')):'<span class="mute">Sin incidencias</span>'}</td></tr>`).join('')}</tbody></table></div>
    <div class="two">
      <div><h3 class="sec">Decisiones que requieren atención</h3>
        ${X.atten.length?`<div class="scroll"><table><thead><tr><th>Decisión</th><th>PNR</th><th>Estado</th><th>Ruta activa</th></tr></thead><tbody>${X.atten.map(o=>{const[l,tn]=DECST[o.estado];return`<tr><td><b>${esc(o.dec.id)}</b> ${esc(o.dec.nombre)}<div class="small mute">${esc(X.famA(o.dec.familia))}</div></td><td class="num">${D.fmt(o.dec.pnr)}<div class="small mute">${o.committed?'vencido':'T−'+fmtNum(o.meses,1)+' m'}</div></td><td>${pill(l,tn)}</td><td class="small">${esc(o.sel)} · ${esc(o.ruta.nombre)}</td></tr>`;}).join('')}</tbody></table></div>`:'<p class="small mute">Ninguna decisión requiere atención en los próximos 6 meses.</p>'}</div>
      <div><h3 class="sec">Riesgos tecnológicos</h3>
        ${X.risks.length?`<div class="scroll"><table><thead><tr><th>Nodo core</th><th>TRL · riesgo</th><th>Familias expuestas</th></tr></thead><tbody>${X.risks.slice(0,6).map(r=>`<tr><td><b>${esc(r.n.codigo)}</b> ${esc(r.n.nombre)}${r.n.fallo?' '+pill('Fallo','crit'):''}</td><td class="num">${r.n.trlEf} · ${Math.round(r.n.riesgoEf)}</td><td class="small">${esc(r.cons.map(x=>x.f.alias).join(', '))}</td></tr>`).join('')}</tbody></table></div>`:'<p class="small mute">Sin nodos en fallo ni por debajo del TRL requerido.</p>'}</div>
    </div>
    ${X.caps.length?`<h3 class="sec">Capacidades fuera de objetivo</h3><div class="scroll"><table><thead><tr><th>Capacidad</th><th>Familia</th><th class="r">Valor</th><th class="r">Objetivo / umbral</th><th>Estado</th></tr></thead><tbody>${X.caps.map(c=>{const d=Math.abs(c.valor)<200?1:0,[l,tn]=CAPST[c.estado];return`<tr><td>${esc(c.nombre)}</td><td>${esc(X.famA(c.familia))}</td><td class="num r">${fmtNum(c.valor,d)} ${esc(c.unidad||'')}</td><td class="num r mute">${fmtNum(c.objetivo,d)} / ${fmtNum(c.umbral,d)}</td><td>${pill(l,tn)}</td></tr>`;}).join('')}</tbody></table></div>`:''}
    <textarea id="extxt" readonly aria-label="Texto del resumen ejecutivo" style="min-height:90px">${esc(execText(X))}</textarea>
    <p class="small mute">El botón Copiar resumen copia este texto para pegarlo en un correo o un documento.</p>
  </div>`;
}
function execText(X){const{m,t}=X,M=S.data.meta;
  return[`RESUMEN EJECUTIVO · ${M.nombre}`,`Situación a ${D.fmt(M.fechaSituacion)}`,'',X.verdict,'','RECOMENDACIONES',...X.recs.map((r,i)=>`${i+1}. ${r}`),'',
    'ESTADO POR FAMILIA',...m.fams.map(x=>`- ${x.f.alias}: ${x.estado} · IOC ${D.fmt(x.ioc)} (${fmtSign(x.iocD)} m)${x.mot.length?' · '+x.mot.slice(0,2).map(z=>z[1]).join(', '):''}`),
    ...(X.atten.length?['','DECISIONES A ATENDER',...X.atten.map(o=>`- ${o.dec.id} ${o.dec.nombre}: ${DECST[o.estado][0]} · PNR ${D.fmt(o.dec.pnr)} · ruta ${o.sel} (${o.ruta.nombre})`)]:[])].join('\n');}

/* ---------- detalle de cada indicador ---------- */
function tbl(head,rows,num=[],foot){const c=i=>num.includes(i)?' class="num r"':'';
  return`<div class="scroll"><table><thead><tr>${head.map((h,i)=>`<th${num.includes(i)?' class="r"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>`<td${c(i)}>${v}</td>`).join('')}</tr>`).join('')}${foot?`<tr>${foot.map((v,i)=>`<td${c(i)}>${v}</td>`).join('')}</tr>`:''}</tbody></table></div>`;}
const famAlias=id=>(S.m.fams.find(x=>x.f.id===id)||{f:{alias:id}}).f.alias;
const nodeLbl=n=>`<b>${esc(n.codigo||n.id)}</b> ${esc(n.nombre)}`;
const KPI={
  familias:{t:'Estado de las familias',d:'Bloqueada: consume en sinergia un nodo en fallo o tiene una decisión sin ruta viable. En riesgo: nodo sobre el umbral de riesgo o sin tiempo para madurar su TRL, decisión forzada, retraso de infraestructura crítica o capacidad bajo umbral. Los avisos (azul) no cambian el estado.',
    b(){const m=S.m,o={'BLOQUEADA':0,'EN RIESGO':1,'VIABLE':2};return tbl(['Familia','Estado','IOC proyectado','Causas y avisos'],m.fams.slice().sort((a,b)=>o[a.estado]-o[b.estado]).map(x=>[`<b>${esc(x.f.alias)}</b><div class="small mute">${esc(x.f.clase||'')}</div>`,pill(x.estado,FAMST[x.estado]),`${D.fmt(x.ioc)} <span class="small mute">${fmtSign(x.iocD)} m</span>`,`<div class="chips">${x.mot.map(([t,s])=>`<span class="chip ${t}">${t==='info'?'aviso · ':''}${esc(s)}</span>`).join('')||'<span class="small mute">Sin incidencias</span>'}</div>`]));}},
  decisiones:{t:'Decisiones',d:'Forzadas: el motor cambió la ruta porque la activa dejó de ser viable. Sin ruta: ninguna alternativa cumple sus requisitos o la ruta comprometida tras el PNR ya no es viable. PNR ajustado: viable pero con poco margen.',
    b(){const m=S.m;return tbl(['Decisión','Familia','PNR','Estado','Ruta activa','Motivo'],[...m.res.values()].sort((a,b)=>a.dec.pnr.localeCompare(b.dec.pnr)).map(o=>{const[l,t]=DECST[o.estado],ev=o.evals.find(e=>e.r.rutaId===o.sel);
      const why=o.dec.forzada&&o.dec.causa?`Desde ruta ${esc(o.dec.causa.desde)}: ${esc((o.dec.causa.mot||[]).join('; '))}`:ev&&ev.mot.length?esc(ev.mot.join('; ')):o.estado==='EN_RIESGO'?`Margen: ${ev.ri.map(c=>`${esc(c.iid)} ${fmtSign(c.mg,1)} m`).join(', ')}`:'—';
      return[`<b>${esc(o.dec.id)}</b> ${esc(o.dec.nombre)}`,esc(famAlias(o.dec.familia)),`${D.fmt(o.dec.pnr)}<div class="small mute">${o.committed?'vencido':'T−'+fmtNum(o.meses,1)+' m'}</div>`,pill(l,t),`${esc(o.sel)} · ${esc(o.ruta.nombre)}`,`<span class="small">${why}</span>`];}));}},
  ioc:{t:'Retraso IOC acumulado',d:'Suma de los desplazamientos positivos del IOC de cada familia. IOC proyectado = IOC base + meses de las rutas activas + mayor retraso de infraestructura crítica + mayor retraso de un nodo que la bloquea. Los adelantos (negativos) no restan del acumulado.',
    b(){const m=S.m;return tbl(['Familia','IOC base','Rutas','Infraestructura','Nodos','Δ total','IOC proyectado'],m.fams.map(x=>[`<b>${esc(x.f.alias)}</b>`,D.fmt(x.f.iocBase),fmtSign(x.iocShift)+' m',`${fmtSign(x.infraSlip)} m${x.infraSlip?' <span class="small mute">'+esc(x.infraId)+'</span>':''}`,fmtSign(x.nodeSlip)+' m',`<b class="${x.iocD>0?'crit':x.iocD<0?'ok':'mute'}">${fmtSign(x.iocD)} m</b>`,D.fmt(x.ioc)]),[2,3,4,5],['<b>Acumulado</b>','','','','',`<b>${fmtNum(m.tot.slip)} m</b>`,'']);}},
  cots:{t:'Dependencias en COTS',d:'Enlaces familia–nodo que han dejado el núcleo compartido y compran la alternativa comercial. Pueden pasar a COTS a mano (matriz o tarjeta de familia) o porque lo impone la ruta activa de una decisión (cotsNodos). Cada enlace en COTS sube la cuota de las demás familias del nodo.',
    b(){const m=S.m,fi=+S.data.meta.factorIntegracion||0,rows=m.deps.filter(d=>d.cotsEf).map(d=>{const n=m.N.get(d.nodo),e=m.econ.get(d.nodo),share=n.costeBase/(e.k+1)+n.costeBase*fi;
        return[`<b>${esc(famAlias(d.familia))}</b>`,nodeLbl(n),d.gob?`Decisión ${esc(d.gob)}`:'Manual',esc(n.cotsProveedor||'—')];});
      return`<p>${m.tot.cots} de ${m.tot.nDeps} enlaces están en COTS.</p>`+(rows.length?tbl(['Familia','Nodo core','Origen','Proveedor'],rows,[]):'<p class="small mute">Ningún enlace está en COTS. Pulsa una celda de la matriz o «Pasar a COTS» en una familia para desacoplar uno.</p>');}},
  fallos:{t:'Nodos en fallo',d:'Nodos con un fallo de ensayo simulado: pierden 2 niveles de TRL, suben 30 puntos de riesgo, retrasan 6 + 0,35 × riesgo meses y bloquean a las familias que los consumen en sinergia y a las rutas que los usan.',
    b(){const m=S.m,N=[...m.N.values()].filter(n=>n.fallo);
      return N.length?tbl(['Nodo core','TRL','Retraso inducido','Familias bloqueadas','Rutas bloqueadas'],N.map(n=>[nodeLbl(n),`${n.trl} → <b class="crit">${n.trlEf}</b>`,`+${n.retraso} m`,esc(m.fams.filter(x=>x.bloq.some(l=>l.n.id===n.id)).map(x=>x.f.alias).join(', ')||'ninguna'),esc([...m.res.values()].flatMap(o=>o.evals.filter(e=>e.rn.some(z=>z.nid===n.id&&!z.ok)).map(e=>`${o.dec.id}/${e.r.rutaId}`)).join(', ')||'ninguna')]),[2])
        :'<p class="small mute">Ningún nodo está en fallo. Usa «Simular fallo crítico de ensayo» en la tarjeta de un nodo para ver el contagio.</p>';}},
  radio:{t:'Radio de impacto',d:'Número de familias que consumen cada nodo core en sinergia: son las que quedarían bloqueadas si el nodo fallara en ensayo. Cuanto mayor es, más ahorro genera el nodo y más concentra el riesgo.',
    b(){const m=S.m;return tbl(['Nodo core','Radio','Familias expuestas','Críticas para','TRL · riesgo'],[...m.N.values()].sort((a,b)=>m.econ.get(b.id).k-m.econ.get(a.id).k).map(n=>{const ds=m.deps.filter(d=>d.nodo===n.id&&!d.cotsEf);
      return[nodeLbl(n),`<b>${ds.length}</b>`,esc(ds.map(d=>famAlias(d.familia)).join(', ')||'—'),esc(ds.filter(d=>d.criticidad==='crítica').map(d=>famAlias(d.familia)).join(', ')||'—'),`${n.trlEf} · ${Math.round(n.riesgoEf)}`];}),[1]);}}
};
function kpiSheet(){const K=KPI[ui.kpi]||KPI.familias;
  return`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="kp-t"><div class="sheet-h"><h2 id="kp-t">${K.t}</h2><button class="btn" data-act="close">Cerrar</button></div>
    <p class="small mute">${K.d}</p>${K.b()}</div>`;}

function renderOv(){
  const ov=$('ov');if(!ov)return;
  if(!ui.modal){ov.hidden=true;ov.innerHTML='';document.body.style.overflow='';return;}
  const keep=ov.scrollTop;ov.innerHTML=ui.modal==='help'?helpSheet():ui.modal==='kpi'?kpiSheet():ui.modal==='storage'?storageSheet():execSheet();ov.hidden=false;document.body.style.overflow='hidden';ov.scrollTop=keep;
}
function openModal(k,tab){const was=ui.modal;ui.modal=k;if(tab)ui.htab=tab;renderOv();if(was!==k)$('ov').scrollTop=0;const b=document.querySelector('#ov [data-act="close"]');if(b&&was!==k)b.focus();}
function closeModal(){ui.modal=null;renderOv();if(ui.view==='datos'||ui.view==='grafos')render();}
function copyText(text,ta){const sel=()=>{if(ta){ta.focus();ta.select();}toast('Texto seleccionado: cópialo con el menú');};
  try{navigator.clipboard.writeText(text).then(()=>toast('Copiado al portapapeles'),sel);}catch(err){sel();}}

/* ==========================================================================
   PERSISTENCIA LOCAL
   1) Base de datos local del navegador (IndexedDB «sinermap»): estado actual,
      versiones e identificador de la carpeta vinculada. No depende de la caché.
   2) Carpeta de datos en el disco (File System Access API, Chrome/Edge):
      sinermap-datos.json (siempre al día) + historico/sinermap-AAAAMMDD-HHMMSS.json.
   Al abrir, si el JSON de la carpeta es más reciente que la base local, manda el JSON.
   ========================================================================== */
const DATA_FILE='sinermap-datos.json',HIST_DIR='historico',FORMATO=1;
const DB={db:null,
  open(){return new Promise(res=>{try{const r=indexedDB.open('sinermap',1);
    r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');if(!d.objectStoreNames.contains('versiones'))d.createObjectStore('versiones',{keyPath:'id',autoIncrement:true});};
    r.onsuccess=()=>{this.db=r.result;res(true);};r.onerror=()=>res(false);r.onblocked=()=>res(false);}catch(e){res(false);}});},
  tx(store,mode,fn){return new Promise((res,rej)=>{if(!this.db)return res(undefined);try{const t=this.db.transaction(store,mode),s=t.objectStore(store),q=fn(s);t.oncomplete=()=>res(q&&'result'in q?q.result:undefined);t.onerror=()=>rej(t.error);}catch(e){rej(e);}});},
  get(k){return this.tx('kv','readonly',s=>s.get(k));},put(k,v){return this.tx('kv','readwrite',s=>s.put(v,k));},del(k){return this.tx('kv','readwrite',s=>s.delete(k));},
  addVersion(v){return this.tx('versiones','readwrite',s=>s.add(v));},versions(){return this.tx('versiones','readonly',s=>s.getAll());},
  getVersion(id){return this.tx('versiones','readonly',s=>s.get(id));},delVersion(id){return this.tx('versiones','readwrite',s=>s.delete(id));}
};
const Persist={vertice:false,idb:false,cur:null,dir:null,dirName:'',perm:'none',lastWrite:null,lastErr:'',writing:false,versions:[],hist:[],persisted:false,_t:null,
  get fsSupported(){try{return 'showDirectoryPicker' in window&&window.self===window.top;}catch(e){return false;}},
  stamp(){return new Date().toISOString();},
  fileName(ts){const d=new Date(ts),z=n=>String(n).padStart(2,'0');return `sinermap-${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.json`;},
  pack(rec,extra){return{app:'SinerMap',formato:FORMATO,guardado:rec.guardado,escenario:rec.data,registro:rec.log||[],...(extra||{})};},
  unpack(o){if(!o||typeof o!=='object')throw new Error('El archivo no es un JSON de SinerMap.');
    const data=o.escenario||o.data||(o.familias?o:null);if(!data)throw new Error('El JSON no contiene un escenario (falta «escenario»).');
    if(window.ITERACIONES)window.ITERACIONES.migrarEscenario(data);for(const t of TABLES)if(!Array.isArray(data[t]))data[t]=[];data.meta={...SEED.meta,...(data.meta||{})};
    return{v:1,data,log:o.registro||o.log||[],guardado:o.guardado||null};},
  /* arranque: devuelve el registro guardado más reciente (base local o carpeta) */
  async boot(){this.idb=await DB.open();let rec=null,rej=null;
    if(this.idb){try{rec=await DB.get('estado');rej=await DB.get('rechazado');}catch(e){}}
    if(!rec){try{const ls=JSON.parse(localStorage.getItem(KEY));if(ls&&ls.data){rec={...ls,guardado:null,migrado:true};}}catch(e){}}
    if(!rej){try{rej=JSON.parse(localStorage.getItem(REJ_KEY));}catch(e){}}
    try{if(navigator.storage&&navigator.storage.persist)this.persisted=await navigator.storage.persist();}catch(e){}
    this.boot_note='';
    if(this.idb&&this.fsSupported){try{const d=await DB.get('carpeta');if(d){this.dir=d;this.dirName=d.name;this.perm=await d.queryPermission({mode:'readwrite'});
      if(this.perm==='granted'){const f=await this.readFile();if(f&&(!rec||!rec.guardado||(f.guardado&&f.guardado>rec.guardado))){rec=f;this.boot_note=`Cargados los datos de la carpeta «${this.dirName}» (guardados el ${new Date(f.guardado).toLocaleString('es-ES')}).`;}}}}catch(e){this.perm='none';}}
    await this.loadVersions();this.cur=rec;return{rec,rej};},
  /* guardado: base local inmediata + archivo JSON con retardo */
  save(rec){const prev=this.cur;rec.guardado=this.stamp();this.cur=rec;
    const day=rec.guardado.slice(0,10);
    if(prev&&prev.data&&prev.guardado&&prev.guardado.slice(0,10)!==day)this.snapshot(prev,'Copia diaria automática','auto');
    if(this.idb)DB.put('estado',rec).catch(e=>{this.lastErr='No se pudo guardar en la base local: '+e.message;});
    else{try{localStorage.setItem(KEY,JSON.stringify(rec));}catch(e){this.lastErr='Sin espacio en el navegador: vincula una carpeta de datos.';}}
    clearTimeout(this._t);if(this.dir&&this.perm==='granted')this._t=setTimeout(()=>this.writeFile(),700);
    updStorage();},
  async snapshot(rec,label,tipo){const v={fecha:this.stamp(),etiqueta:label,tipo:tipo||'manual',datos:rec.guardado||null,nombre:rec.data.meta.nombre,rec:clone(rec)};
    if(this.idb){try{await DB.addVersion(v);}catch(e){}
      const all=(await DB.versions())||[],autos=all.filter(x=>x.tipo==='auto').sort((a,b)=>a.fecha.localeCompare(b.fecha));for(const x of autos.slice(0,Math.max(0,autos.length-30)))await DB.delVersion(x.id);}
    if(this.dir&&this.perm==='granted'){try{const h=await this.dir.getDirectoryHandle(HIST_DIR,{create:true});const fh=await h.getFileHandle(this.fileName(v.fecha),{create:true});const w=await fh.createWritable();await w.write(JSON.stringify(this.pack(rec,{version:{fecha:v.fecha,etiqueta:label,tipo:v.tipo}}),null,2));await w.close();}catch(e){this.lastErr='No se pudo escribir en historico/: '+e.message;}}
    await this.loadVersions();updStorage();},
  async loadVersions(){this.versions=this.idb?((await DB.versions())||[]).sort((a,b)=>b.fecha.localeCompare(a.fecha)):[];
    this.hist=[];if(this.dir&&this.perm==='granted'){try{const h=await this.dir.getDirectoryHandle(HIST_DIR,{create:true});for await(const [n,fh] of h.entries())if(fh.kind==='file'&&n.endsWith('.json'))this.hist.push(n);this.hist.sort().reverse();}catch(e){}}},
  async writeFile(){if(!this.dir||this.perm!=='granted'||!this.cur)return;this.writing=true;updStorage();
    try{const fh=await this.dir.getFileHandle(DATA_FILE,{create:true}),w=await fh.createWritable();await w.write(JSON.stringify(this.pack(this.cur),null,2));await w.close();this.lastWrite=new Date();this.lastErr='';}
    catch(e){this.lastErr='No se pudo escribir '+DATA_FILE+': '+e.message;if(e.name==='NotAllowedError')this.perm='prompt';}
    this.writing=false;updStorage();},
  async readFile(name){const dir=name?await this.dir.getDirectoryHandle(HIST_DIR):this.dir;try{const fh=await dir.getFileHandle(name||DATA_FILE),f=await fh.getFile();return this.unpack(JSON.parse(await f.text()));}catch(e){if(e.name==='NotFoundError')return null;throw e;}},
  async link(){const d=await window.showDirectoryPicker({id:'sinermap-datos',mode:'readwrite',startIn:'documents'});this.dir=d;this.dirName=d.name;this.perm='granted';
    if(this.idb)await DB.put('carpeta',d);let f=null;try{f=await this.readFile();}catch(e){}await this.loadVersions();return f;},
  async reconnect(){if(!this.dir)return null;this.perm=await this.dir.requestPermission({mode:'readwrite'});if(this.perm!=='granted')return null;await this.loadVersions();return await this.readFile();},
  async unlink(){this.dir=null;this.dirName='';this.perm='none';this.hist=[];if(this.idb)await DB.del('carpeta');updStorage();},
  status(){if(!this.fsSupported)return this.idb?['Base local del navegador','info']:['Solo caché del navegador','warn'];
    if(!this.dir)return['Sin carpeta de datos','warn'];if(this.perm!=='granted')return['Carpeta desconectada','crit'];
    if(this.lastErr)return['Error al guardar','crit'];if(this.writing)return['Guardando…','info'];
    return[`Guardado${this.lastWrite?' '+this.lastWrite.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):''}`,'ok'];}
};
function updStorage(){const b=$('stBtn');if(!b)return;const[l,t]=Persist.status();b.innerHTML=`<span class="dot ${t}"></span> ${esc(l)}`;b.title='Almacenamiento de datos';if(ui.modal==='storage')renderOv();}
async function restoreRec(rec,why){if(S.data)await Persist.snapshot({v:1,data:S.data,log:S.log,guardado:Persist.cur&&Persist.cur.guardado},`Antes de ${why}`,'auto');
  const errs=validate(rec.data);if(errs.length){S.rejected={data:rec.data,errs};if(Persist.idb)DB.put('rechazado',rec.data);toast(`Los datos tienen ${errs.length} error(es): ábrelos en el modo debug (Ctrl+Mayús+D)`);render();return false;}
  S.data=clone(rec.data);S.log=(rec.log||[]).slice(0,120);S.alerts.clear();S.prevCaps=null;S.push('info',`Datos restaurados: ${why}.`);S.compute(true);S.save();ui.draft=null;ui.dirty=false;render();toast('Datos restaurados');return true;}
function storageSheet(){const P=Persist,[sl,st]=P.status(),fs=P.fsSupported;
  const vrows=P.versions.slice(0,40).map(v=>`<tr><td class="num">${new Date(v.fecha).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})}</td><td>${esc(v.etiqueta)}<div class="small mute">${v.tipo==='auto'?'automática':'manual'} · ${esc(v.nombre||'')}</div></td><td><div class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm" data-act="stvres" data-id="${v.id}">${ui.confirm==='v'+v.id?'Confirmar':'Restaurar'}</button><button class="btn sm" data-act="stvdel" data-id="${v.id}" aria-label="Borrar versión">✕</button></div></td></tr>`).join('');
  const hrows=P.hist.slice(0,40).map(n=>`<tr><td class="mono small">${esc(n)}</td><td><button class="btn sm" data-act="sthres" data-n="${esc(n)}">${ui.confirm==='h'+n?'Confirmar':'Restaurar'}</button></td></tr>`).join('');
  return`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="st-t"><div class="sheet-h"><h2 id="st-t">Almacenamiento de datos</h2><button class="btn" data-act="close">Cerrar</button></div>
    <div class="row">${pill(sl,st)}<span class="small mute">${P.idb?'Base de datos local IndexedDB activa':'IndexedDB no disponible: se usa la caché del navegador'}${P.persisted?' · almacenamiento persistente concedido':''}</span></div>
    ${P.lastErr?`<div class="banner">${esc(P.lastErr)}</div>`:''}
    <h3 class="sec">Carpeta de datos en el disco</h3>
    ${!fs?`<p class="small">Esta copia de SinerMap se está viendo dentro de una página web, donde el navegador no permite escribir en tu disco. Los datos se guardan en la base local del navegador. Para guardarlos en una carpeta con archivos JSON, abre la versión local <b>SinerMap.html</b> en Chrome o Edge.</p>`
    :P.dir?`<p class="small">Carpeta vinculada: <b class="mono">${esc(P.dirName)}</b>. Cada cambio se escribe en <span class="mono">${DATA_FILE}</span>; las versiones se guardan en <span class="mono">${HIST_DIR}/</span>.${P.lastWrite?` Última escritura: ${P.lastWrite.toLocaleString('es-ES')}.`:''}</p>
      <div class="row">${P.perm!=='granted'?'<button class="btn pri" data-act="streconnect">Reconectar carpeta</button>':'<button class="btn" data-act="stwrite">Guardar ahora</button>'}<button class="btn" data-act="stlink">Cambiar carpeta</button><button class="btn" data-act="stunlink">Desvincular</button></div>`
    :`<p class="small">Elige una carpeta de tu equipo (por ejemplo <b>Documentos/SinerMap/datos</b>). SinerMap escribirá en ella <span class="mono">${DATA_FILE}</span> con cada cambio y una copia por versión en <span class="mono">${HIST_DIR}/</span>. Si la carpeta ya tiene datos, podrás cargarlos.</p><div class="row"><button class="btn pri" data-act="stlink">Vincular carpeta de datos</button></div>`}
    ${ui.stConflict?`<div class="banner" style="border-color:var(--warn);background:color-mix(in srgb,var(--warn) 10%,transparent)">La carpeta ya contiene datos guardados el <b>${new Date(ui.stConflict.guardado||Date.now()).toLocaleString('es-ES')}</b> (${esc(ui.stConflict.data.meta.nombre)}). ¿Qué quieres hacer?
      <div class="row" style="margin-top:6px"><button class="btn sm pri" data-act="stcload">Cargar los de la carpeta</button><button class="btn sm" data-act="stckeep">Sobrescribir con los actuales</button></div></div>`:''}
    <h3 class="sec">Versiones</h3>
    <div class="row"><input type="text" id="stlabel" placeholder="Nombre de la versión (p. ej. «Comité de noviembre»)" style="flex:1;min-width:220px"><button class="btn pri" data-act="stsnap">Guardar versión</button></div>
    <p class="small mute" style="margin:0">Además se guarda una copia automática al empezar cada día y antes de cada restauración o importación. Restaurar crea antes una copia del estado actual.</p>
    <div class="two"><div><span class="lbl">En la base local</span>${vrows?`<div class="scroll"><table><tbody>${vrows}</tbody></table></div>`:'<p class="small mute">Aún no hay versiones.</p>'}</div>
      ${P.dir&&P.perm==='granted'?`<div><span class="lbl">En la carpeta ${esc(HIST_DIR)}/</span>${hrows?`<div class="scroll"><table><tbody>${hrows}</tbody></table></div>`:'<p class="small mute">Aún no hay archivos.</p>'}</div>`:''}</div>
    <h3 class="sec">Importar y exportar JSON</h3>
    <div class="row"><button class="btn" data-act="stexport">Descargar JSON</button><label class="btn" for="stimport" style="cursor:pointer">Importar JSON…</label><input type="file" id="stimport" accept=".json,application/json" hidden></div>
    <p class="small mute" style="margin:0">El JSON incluye el escenario completo (las 9 tablas, parámetros y estado de la simulación) y el registro de impacto. Es el mismo formato que <span class="mono">${DATA_FILE}</span>.${ui.stJson?' La descarga no está disponible aquí: copia el texto y guárdalo como archivo .json.':''}</p>
    ${ui.stJson?`<textarea id="stjson" readonly aria-label="JSON del escenario" style="min-height:160px">${esc(ui.stJson)}</textarea>`:''}
  </div>`;}
function downloadJSON(){const txt=JSON.stringify(Persist.pack({data:S.data,log:S.log,guardado:Persist.stamp()}),null,2),name=Persist.fileName(Persist.stamp());
  if(!Persist.fsSupported){(async()=>{let dl=null;try{dl=window.claude&&window.claude.use?await window.claude.use('downloads'):null;}catch(e){dl=null;}
    const fallback=()=>{ui.stJson=txt;renderOv();const ta=$('stjson');if(ta)copyText(txt,ta);};
    if(!dl)return fallback();
    try{await dl.save({filename:name,data:txt});toast('JSON descargado: '+name);}catch(e){if(e&&e.code==='declined')return;if(e&&e.code==='rate_limited'){toast('Hay otra descarga pendiente; inténtalo en unos segundos');return;}fallback();}})();return;}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1500);toast('JSON descargado: '+name);}
  catch(e){copyText(txt,null);}}

/* ---------- modo debug (oculto) ---------- */
const DBG_KEY='sinermap.debug',REJ_KEY='sinermap.rechazado';
const SEVT={error:['Error','crit'],aviso:['Aviso','warn'],info:['Info','info']};
const rowId=(t,r)=>!r?'':SCHEMA[t].pk.map(k=>r[k]).join(' / ');
/* Revisiones de la PBS ya añadidas como hito de una familia (por su enlace con Planificación). */
function revAnadidas(fid){const fo=(window.ROADMAP||{}).fotos||{},ids=new Set((S.data.incrementos||[]).filter(z=>z.familia===fid).map(z=>'incrementos/'+z.id)),o=new Set();
  for(const[k,v]of Object.entries(fo))if(ids.has(k)&&String(v?.ref||'').startsWith('plan:hito/'))o.add(String(v.ref).slice(10));return o;}
function coherence(ds){
  const out=[],add=(sev,t,i,msg,fix)=>out.push({sev,t,i,id:i==null?'':rowId(t,ds[t][i]),msg,fix});
  const fv=[];validate(ds,fv);fv.forEach(e=>out.push({sev:'error',t:SCHEMA[e.t]?e.t:null,i:e.i,id:SCHEMA[e.t]&&e.i!=null?rowId(e.t,ds[e.t][e.i]):'',msg:e.m}));
  if(fv.length)return out; // con errores estructurales el resto de comprobaciones no es fiable
  const dep=new Set(ds.dependencias.map(d=>d.familia+'|'+d.nodo)),decOf=id=>ds.decisiones.find(d=>d.id===id),fam=id=>ds.familias.find(f=>f.id===id)||{alias:id};
  const addDep=(f,n)=>({label:`Añadir dependencia ${fam(f).alias} → ${n}`,fn:d=>{if(!d.dependencias.some(x=>x.familia===f&&x.nodo===n))d.dependencias.push({familia:f,nodo:n,criticidad:'media'});}});
  const hoy=ds.meta.fechaSituacion;
  ds.nodos.forEach((n,i)=>{const cons=ds.dependencias.filter(d=>d.nodo===n.id);
    if(!cons.length)add('aviso','nodos',i,'Ninguna familia lo consume en Dependencias: no aporta sinergia ni puede bloquear nada.');});
  ds.familias.forEach((f,i)=>{if(!ds.dependencias.some(d=>d.familia===f.id))add('info','familias',i,'No consume ningún nodo core: queda fuera del análisis de sinergia.');
    if(f.iocBase<hoy)add('info','familias',i,`Su IOC base (${D.fmt(f.iocBase)}) es anterior a la fecha de situación.`);
    const incs=ds.incrementos.filter(x=>x.familia===f.id);if(incs.length&&!incs.some(x=>x.tipo==='IOC'))add('info','familias',i,'Tiene incrementos pero ninguno de tipo IOC: el Roadmap dibuja el IOC aparte.');});
  ds.decisiones.forEach((d,i)=>{const rs=ds.rutas.filter(r=>r.decisionId===d.id),refs=rs.filter(r=>r.referencia),f=fam(d.familia);
    if(!refs.length){const cand=rs.find(r=>!ds.efectos.some(e=>e.decisionId===d.id&&e.rutaId===r.rutaId))||rs.find(r=>r.rutaId===d.seleccion)||rs[0];
      add('aviso','decisiones',i,'Ninguna ruta está marcada como referencia: «Reiniciar simulación» no sabe a qué ruta volver.',cand&&{label:`Marcar ruta ${cand.rutaId} como referencia`,fn:x=>{x.rutas.find(r=>r.decisionId===d.id&&r.rutaId===cand.rutaId).referencia=true;}});}
    if(refs.length>1)add('aviso','decisiones',i,`Hay ${refs.length} rutas de referencia (${refs.map(r=>r.rutaId).join(', ')}); debe haber una.`,{label:`Dejar solo ${refs[0].rutaId} como referencia`,fn:x=>{x.rutas.filter(r=>r.decisionId===d.id).forEach((r,k)=>{if(r.referencia&&r.rutaId!==refs[0].rutaId)r.referencia=false;});}});
    if(refs.length===1&&d.seleccion!==refs[0].rutaId&&!d.forzada)add('info','decisiones',i,`La ruta activa (${d.seleccion}) no es la de referencia (${refs[0].rutaId}).`);
    if(f.iocBase&&d.pnr>f.iocBase)add('aviso','decisiones',i,`El PNR (${D.fmt(d.pnr)}) es posterior al IOC base de ${f.alias} (${D.fmt(f.iocBase)}): se decide después de entrar en servicio.`);
    if(d.pnr<hoy)add('info','decisiones',i,`PNR vencido (${D.fmt(d.pnr)}): la decisión está comprometida y no admite cambios.`);});
  ds.rutas.forEach((r,i)=>{const d=decOf(r.decisionId);if(!d)return;const f=d.familia,plazo=r.plazo||d.pnr;
    (r.usaNodos||[]).filter(n=>(r.cotsNodos||[]).includes(n)).forEach(n=>add('aviso','rutas',i,`${n} está a la vez en usaNodos y cotsNodos.`,{label:`Quitar ${n} de usaNodos`,fn:x=>{const rr=x.rutas[i];rr.usaNodos=rr.usaNodos.filter(y=>y!==n);}}));
    [...(r.usaNodos||[]),...(r.cotsNodos||[])].filter((n,k,a)=>a.indexOf(n)===k&&!dep.has(f+'|'+n)).forEach(n=>add('aviso','rutas',i,`${fam(f).alias} no consume ${n} en Dependencias: el vínculo de la ruta con ese nodo no tiene efecto en la sinergia.`,addDep(f,n)));
    (r.requiereInfra||[]).forEach(id=>{const inf=ds.infraestructuras.find(x=>x.id===id);if(!inf)return;const fin=D.add(inf.fechaDisponible,inf.duracionMeses);
      if(fin>plazo)add('aviso','rutas',i,`${id} termina el ${D.fmt(fin)} sin retrasos, después del ${r.plazo?'plazo':'PNR'} (${D.fmt(plazo)}): la ruta nace inviable.`);});
    if(r.referencia&&ds.efectos.some(e=>e.decisionId===r.decisionId&&e.rutaId===r.rutaId))add('info','rutas',i,'Es la ruta de referencia pero tiene efectos: la línea base de las capacidades ya no es su valor base.');});
  ds.efectos.forEach((e,i)=>{const d=decOf(e.decisionId),c=ds.capacidades.find(x=>x.id===e.capacidadId);
    if(!(+e.pct))add('info','efectos',i,'Efecto del 0 %: no cambia nada.',{label:'Eliminar fila',fn:x=>{x.efectos.splice(i,1);}});
    if(d&&c&&c.familia!==d.familia)add('aviso','efectos',i,`${c.id} es de ${fam(c.familia).alias}, pero la decisión ${d.id} es de ${fam(d.familia).alias}.`);});
  ds.infraestructuras.forEach((x,i)=>{if(!ds.rutas.some(r=>(r.requiereInfra||[]).includes(x.id))&&!(x.iocFamilias||[]).length)add('info','infraestructuras',i,'Ninguna ruta la requiere ni desplaza ningún IOC: no influye en la simulación.');});
  ds.capacidades.forEach((c,i)=>{const s=c.mayorEsMejor?1:-1;
    if(s*c.base<s*c.umbral)add('aviso','capacidades',i,`Su valor base (${c.base}) ya está por debajo del umbral (${c.umbral}): arranca crítica.`);
    else if(s*c.base<s*c.objetivo)add('info','capacidades',i,`Su valor base (${c.base}) no alcanza el objetivo (${c.objetivo}): arranca degradada.`);
    if(!(+(c.peso??1)>0))add('info','capacidades',i,'Peso 0: no cuenta en la efectividad operativa.');
    const incs=ds.incrementos.filter(x=>x.familia===c.familia);
    if(incs.length&&!incs.some(x=>(x.capacidades||[]).includes(c.id))){const ioc=incs.find(x=>x.tipo==='IOC');
      add('info','capacidades',i,'No entra en servicio en ningún incremento de su familia: no aparece en el Roadmap.',ioc&&{label:`Añadir a ${ioc.nombre}`,fn:x=>{const z=x.incrementos.find(y=>y.id===ioc.id);z.capacidades=[...(z.capacidades||[]),c.id];}});}});
  const seenCap=new Map();
  ds.incrementos.slice().map((x,i)=>[x,i]).sort((a,b)=>a[0].fecha.localeCompare(b[0].fecha)).forEach(([x,i])=>{const f=fam(x.familia);
    if(x.tipo==='IOC'&&f.iocBase&&x.fecha!==f.iocBase)add('aviso','incrementos',i,`Es de tipo IOC pero su fecha (${D.fmt(x.fecha)}) no coincide con el IOC base de ${f.alias} (${D.fmt(f.iocBase)}).`,{label:'Igualar al IOC base',fn:d=>{d.incrementos[i].fecha=f.iocBase;}});
    const cat=catHito(x.tipo);
    if(cat==='proyecto'&&(x.capacidades||[]).length)add('aviso','incrementos',i,`Es un hito de proyecto (${nomHito(x.tipo)}): un hito de proyecto no pone capacidades en servicio.`,{label:'Quitar sus capacidades',fn:d=>{d.incrementos[i].capacidades=[];}});
    if(cat==='calificacion'&&!x.nodo&&!(x.nodos||[]).length)add('aviso','incrementos',i,`Es un hito de calificación (${nomHito(x.tipo)}) sin nodo: indica qué nodo se califica.`);
    const fo=((window.ROADMAP||{}).fotos||{})['incrementos/'+x.id];
    if(x.tipo==='bloque'&&fo&&String(fo.ref||'').startsWith('plan:hito/'))add('info','incrementos',i,'Viene de un hito de Planificación pero es de tipo Bloque: ¿pasar a Hito de planificación?',{label:'Pasar a Hito de planificación',fn:d=>{d.incrementos[i].tipo='hito-plan';}});
    (x.nodos||[]).filter(n=>!dep.has(x.familia+'|'+n)).forEach(n=>add('aviso','incrementos',i,`Integra ${n}, pero ${f.alias} no lo consume en Dependencias: su estado no se puede evaluar.`,addDep(x.familia,n)));
    (x.capacidades||[]).forEach(cid=>{if(seenCap.has(cid)){const prev=seenCap.get(cid);add('aviso','incrementos',i,`${cid} ya entra en servicio con ${prev.nombre}.`,{label:`Quitar ${cid} de este incremento`,fn:d=>{const z=d.incrementos[i];z.capacidades=z.capacidades.filter(y=>y!==cid);}});}else seenCap.set(cid,x);
      ds.efectos.filter(e=>e.capacidadId===cid).map(e=>decOf(e.decisionId)).filter((d,k,a)=>d&&a.indexOf(d)===k&&x.fecha<d.pnr).forEach(d=>add('aviso','incrementos',i,`Pone en servicio ${cid} (${D.fmt(x.fecha)}) antes del PNR de ${d.id} (${D.fmt(d.pnr)}), que modifica esa capacidad.`));});});
  const ord={error:0,aviso:1,info:2};return out.sort((a,b)=>ord[a.sev]-ord[b.sev]||TABLES.indexOf(a.t)-TABLES.indexOf(b.t)||(a.i??-1)-(b.i??-1));
}
function dbgTarget(){return ui.dirty&&ui.draft?{ds:ui.draft,draft:true}:{ds:S.data,draft:false};}
function dbgFix(list){const tg=dbgTarget();
  if(tg.draft){list.forEach(x=>x.fix.fn(ui.draft));markDirty();ui.errs=validate(ui.draft);render();toast(`${list.length} corrección(es) aplicada(s) al borrador`);return;}
  const ds=clone(S.data);list.forEach(x=>x.fix.fn(ds));const errs=validate(ds);if(errs.length){toast('La corrección produce errores: no se ha aplicado');return;}
  S.data=ds;S.push('info',`Debug: ${list.length===1?list[0].fix.label:list.length+' correcciones automáticas'}.`);S.compute(true);S.save();ui.draft=null;render();toast(`${list.length} corrección(es) aplicada(s)`);}
function dbgReport(list){const tg=dbgTarget(),c=k=>list.filter(x=>x.sev===k).length;
  return[`DIAGNÓSTICO SINERMAP · ${S.data.meta.nombre}`,`Revisado: ${tg.draft?'borrador sin aplicar':'datos activos'} · ${new Date().toLocaleString('es-ES')}`,`${c('error')} errores · ${c('aviso')} avisos · ${c('info')} informativos`,'',
    ...list.map(x=>`[${SEVT[x.sev][0].toUpperCase()}] ${x.t?SCHEMA[x.t].t:'Modelo'}${x.id?' · '+x.id:''}${x.i!=null?` (fila ${x.i+1})`:''}: ${x.msg}${x.fix?` → corrección propuesta: ${x.fix.label}`:''}`),'',
    'Recuento por tabla: '+TABLES.map(t=>`${SCHEMA[t].t} ${tg.ds[t].length}`).join(' · ')].join('\n');}
function vDebug(){
  const tg=dbgTarget(),list=coherence(tg.ds),fixable=list.filter(x=>x.fix),c=k=>list.filter(x=>x.sev===k).length,flt=ui.dsev;
  const shown=list.filter(x=>flt==='*'||x.sev===flt);ui._dbg=list;
  const bytes=JSON.stringify(Persist.cur||{}).length;
  const rej=S.rejected;
  const rows=shown.map(x=>{const k=list.indexOf(x);return`<tr><td>${pill(SEVT[x.sev][0],SEVT[x.sev][1])}</td><td class="small">${x.t?SCHEMA[x.t].t:'Modelo'}</td><td class="mono small">${esc(x.id)}${x.i!=null?`<div class="mute">fila ${x.i+1}</div>`:''}</td><td class="small">${esc(x.msg)}</td>
    <td><div class="row" style="gap:4px;flex-wrap:nowrap">${x.t&&x.i!=null?`<button class="btn sm" data-act="dgo" data-k="${k}">Ir a la fila</button>`:''}${x.fix?`<button class="btn sm pri" data-act="dfix" data-k="${k}" title="${esc(x.fix.label)}">Corregir</button>`:''}</div>${x.fix?`<div class="small mute" style="margin-top:3px">${esc(x.fix.label)}</div>`:''}</td></tr>`;}).join('');
  return`<section class="panel" style="border-color:var(--cots)"><div class="row between"><div><span class="lbl cots">Modo debug · oculto</span><h2>Validación y coherencia de datos</h2>
      <span class="small mute">Revisando: <b>${tg.draft?'el borrador sin aplicar de la pestaña Datos':'los datos activos'}</b>. Las correcciones se aplican ${tg.draft?'al borrador (luego pulsa Aplicar en Datos)':'directamente y recalculan la simulación'}.</span></div>
      <div class="row"><button class="btn" data-act="drun">Revalidar</button><button class="btn pri" data-act="dfixall" ${fixable.length?'':'disabled'}>Corregir automáticamente (${fixable.length})</button><button class="btn" data-act="dcopy">Copiar diagnóstico</button><button class="btn" data-act="doff">Salir del modo debug</button></div></div>
    <div class="row"><div class="tchips">${[['*','Todo',list.length],['error','Errores',c('error')],['aviso','Avisos',c('aviso')],['info','Informativos',c('info')]].map(([k,l,n])=>`<button class="${flt===k?'on':''}" data-act="dsev" data-s="${k}">${l} <span class="mute">${n}</span></button>`).join('')}</div></div>
    ${c('error')?`<div class="banner">Hay <b>${c('error')} error(es) estructurales</b>: la app no puede aplicar estos datos hasta corregirlos. Las comprobaciones de coherencia se ejecutan cuando no quedan errores.</div>`:''}
    ${rej?`<div class="banner" style="border-color:var(--warn);background:color-mix(in srgb,var(--warn) 10%,transparent)"><b>Datos guardados rechazados al abrir la app</b> (${rej.errs.length} error(es)). Se cargó el escenario de demostración en su lugar. <div class="row" style="margin-top:6px"><button class="btn sm" data-act="drej">Cargarlos en el borrador para corregirlos</button><button class="btn sm ${ui.confirm==='rejdel'?'danger':''}" data-act="drejdel">${ui.confirm==='rejdel'?'Pulsa otra vez para descartarlos':'Descartarlos'}</button></div></div>`:''}
    ${shown.length?`<div class="scroll"><table><thead><tr><th>Nivel</th><th>Tabla</th><th>Registro</th><th>Problema</th><th>Acción</th></tr></thead><tbody>${rows}</tbody></table></div>`:`<p class="ok" style="margin:0">● Sin incidencias${flt==='*'?'':' de este nivel'}. Los datos son válidos y coherentes.</p>`}
    <textarea id="dbgtxt" readonly aria-label="Diagnóstico" style="min-height:70px">${esc(dbgReport(list))}</textarea>
    <p class="small mute" style="margin:0">«Copiar diagnóstico» genera un informe de texto que puedes pegar en otra IA junto con tus CSV para que los corrija.</p></section>
  <section class="panel"><details><summary>Estado interno</summary><div class="scroll" style="margin-top:10px">${tbl(['Elemento','Valor'],[
      ['Registros por tabla',TABLES.map(t=>`${SCHEMA[t].t} ${tg.ds[t].length}`).join(' · ')],
      ['Último cálculo del motor',`${fmtNum(S.lastMs||0,1)} ms`],
      ['Tamaño del escenario guardado',`${fmtNum(bytes/1024,1)} KB`],
      ['Almacenamiento',`${esc(Persist.status()[0])} · ${Persist.idb?'IndexedDB':'caché del navegador'}${Persist.dirName?' · carpeta '+esc(Persist.dirName):''}`],
      ['Versiones guardadas',`${Persist.versions.length} en la base local${Persist.hist.length?` · ${Persist.hist.length} en ${HIST_DIR}/`:''}`],
      ['Decisiones forzadas',esc(S.data.decisiones.filter(d=>d.forzada).map(d=>`${d.id} (desde ${d.causa?d.causa.desde:'?'})`).join(', ')||'ninguna')],
      ['Nodos en fallo',esc(S.data.nodos.filter(n=>n.fallo).map(n=>n.codigo||n.id).join(', ')||'ninguno')],
      ['COTS manuales',esc(S.data.dependencias.filter(d=>d.cots).map(d=>`${d.familia}→${d.nodo}`).join(', ')||'ninguno')],
      ['Alertas activas del motor',esc([...S.alerts].join(', ')||'ninguna')],
      ['Borrador en Datos',ui.draft?(ui.dirty?'con cambios sin aplicar':'igual a los datos activos'):'no abierto']])}</div>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="drecalc">Recalcular ahora</button><button class="btn ${ui.confirm==='wipe'?'danger':''}" data-act="dwipe">${ui.confirm==='wipe'?'Pulsa otra vez: se borra el estado guardado y vuelve la demostración (las versiones se conservan)':'Borrar el estado guardado en la base local'}</button></div></details></section>`;
}
function setDebug(on){ui.debug=on;try{on?localStorage.setItem(DBG_KEY,'1'):localStorage.removeItem(DBG_KEY);}catch(e){}
  if(on){location.hash='debug';toast('Modo debug activado');}else{if(ui.view==='debug')location.hash='cartera';toast('Modo debug desactivado');render();}}

/* Vista 6 · Datos */
function markDirty(){ui.dirty=true;const d=$('dirty');if(d){d.textContent='Cambios sin aplicar';d.className='small warn';}}
const keyOf=x=>typeof x==='object'?`${x.decision}=${x.ruta}`:x;
function listPicker(t,c,v,i){
  const row=ui.draft[t][i],cur=(Array.isArray(v)?v:[]).map(keyOf);
  const opts=c.t==='deps'?ui.draft.rutas.filter(r=>r.decisionId&&r.decisionId!==row.decisionId).map(r=>({v:`${r.decisionId}=${r.rutaId}`,l:`${r.decisionId}=${r.rutaId} · ${r.nombre||''}`}))
    :(ui.draft[c.ref]||[]).filter(x=>!(t==='incrementos'&&c.k==='capacidades'&&row.familia&&x.familia!==row.familia)).map(x=>({v:x.id,l:`${x.id}${x.alias&&x.alias!==x.id?' · '+x.alias:x.nombre?' · '+x.nombre:''}`}));
  const avail=opts.filter(o=>!cur.includes(o.v)),bad=k=>!opts.some(o=>o.v===k);
  return`<div class="picker" id="w-${t}-${i}-${c.k}">${cur.map(k=>`<span class="pk ${bad(k)?'crit':''}" title="${bad(k)?'No existe':''}">${esc(k)}<button type="button" data-act="lrm" data-t="${t}" data-i="${i}" data-k="${c.k}" data-v="${esc(k)}" aria-label="Quitar ${esc(k)}">×</button></span>`).join('')}
    <select id="c-${t}-${i}-${c.k}" data-ladd="${t}" data-i="${i}" data-k="${c.k}" aria-label="Añadir a ${c.k}"><option value="">${avail.length?'+ añadir…':'(sin más opciones)'}</option>${avail.map(o=>`<option value="${esc(o.v)}">${esc(o.l)}</option>`).join('')}</select></div>`;
}
function setList(t,i,k,keys){const c=SCHEMA[t].cols.find(x=>x.k===k);
  ui.draft[t][i][k]=c.t==='deps'?keys.map(s=>{const[a,b]=s.split('=');return{decision:a,ruta:b};}):keys;
  const w=$(`w-${t}-${i}-${k}`);if(w)w.outerHTML=listPicker(t,c,ui.draft[t][i][k],i);markDirty();const n=$(`c-${t}-${i}-${k}`);if(n)n.focus();}
const selHTML=(a,opts,v)=>`<select ${a}><option value=""></option>${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}${v&&!opts.includes(v)?`<option selected>${esc(v)}</option>`:''}</select>`;
/* Tipo de hito: agrupado por categoría y con su nombre (el valor sigue siendo el id). */
const selTipoHito=(a,v,vacio=true)=>`<select ${a}>${vacio?'<option value=""></option>':''}${CAT_HITO.map(([k,n])=>`<optgroup label="${esc(n)}">${TIPOS_HITO.filter(x=>catHito(x)===k).map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(nomHito(x))}</option>`).join('')}</optgroup>`).join('')}${v&&!HITOS[v]?`<option selected>${esc(v)}</option>`:''}</select>`;
function cellInput(t,c,v,i){
  const id=`c-${t}-${i}-${c.k}`,a=`id="${id}" data-cell="${t}" data-i="${i}" data-k="${c.k}"`;
  if((c.t==='list'&&c.ref)||c.t==='deps')return listPicker(t,c,v,i);
  if((t==='decisiones'&&c.k==='seleccion')||(t==='efectos'&&c.k==='rutaId')){const row=ui.draft[t][i],did=t==='decisiones'?row.id:row.decisionId;
    return selHTML(a,ui.draft.rutas.filter(r=>r.decisionId===did).map(r=>r.rutaId),v);}
  if(c.t==='bool')return`<input type="checkbox" ${a} ${v===true?'checked':''}>`;
  if(t==='incrementos'&&c.k==='tipo')return selTipoHito(a,v);
  if(c.t==='ref'||c.t==='enum'){const opts=c.t==='enum'?c.ref:(ui.draft[c.ref]||[]).map(x=>x.id);
    return`<select ${a}><option value=""></option>${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}${v&&!opts.includes(v)?`<option selected>${esc(v)}</option>`:''}</select>`;}
  if(c.t==='date')return`<input type="date" ${a} value="${esc(D.valid(v)?v:'')}">`;
  return`<input type="text" ${a} value="${esc(Codec.fmt(c,v))}" ${c.t==='num'||c.t==='int'?'inputmode="decimal" style="text-align:right"':''}>`;
}
/* ---- Crear desde otros módulos (js/origenes.js como window.ORIGENES; lecturas y guardado en js/app.js, window.ROADMAP) ---- */
ui.origenDe=new WeakMap();  // fila del borrador → { ref, campos } (se mantiene aunque cambie su id o su posición)
ui.fotoPend={};  // «Actualizar» pendiente de aplicar: clave → foto nueva (se guarda al aplicar; se pierde si se descarta el borrador)
const puedeOrigen=()=>!!(window.ORIGENES&&window.ROADMAP&&window.ROADMAP.origenes&&window.ROADMAP.puedeEditar&&window.ROADMAP.puedeEditar());
const puedeDesde=t=>puedeOrigen()&&!!window.ORIGENES.TABLAS[t];
const filaVacia=t=>Object.fromEntries(SCHEMA[t].cols.map(c=>[c.k,Codec.def(c)]));
/* Avisos de cambio en el origen: se recalculan al pintar Datos como mucho cada 8 s (las lecturas van en app.js). */
function refrescarAvisos(forzar){if(!puedeOrigen()||ui.oriCargando||(!forzar&&ui.oriT&&Date.now()-ui.oriT<8000))return;ui.oriCargando=true;ui.oriT=Date.now();
  window.ROADMAP.actuales().then(m=>{const base=ui.draft||S.data,ids=Object.fromEntries(Object.keys(window.ORIGENES.TABLAS).map(t=>[t,new Set((base[t]||[]).map(x=>x.id))]));
    const av=window.ORIGENES.cambios(window.ROADMAP.fotos||{},m,ids),antes=JSON.stringify(ui.oriAv||[]);ui.oriAv=av;
    // No se repinta mientras se escribe en un campo (se perdería el foco): sale en el siguiente repintado
    const foco=document.activeElement;if(JSON.stringify(av)!==antes&&ui.draft&&!(foco&&foco.matches&&foco.matches('input,textarea,select')))render();})
    .catch(e=>console.warn('Orígenes de Roadmap:',e)).finally(()=>{ui.oriCargando=false;});}
function avisosOrigen(t){refrescarAvisos();const av=(ui.oriAv||[]).filter(a=>a.tabla===t&&!ui.fotoPend[a.clave]);if(!av.length||!puedeOrigen())return'';
  const val=v=>v==null||v===''?'(vacío)':String(v);
  return`<div class="banner rm-oriav" style="border-color:var(--warn)"><b>Cambiaron en su origen (${av.length})</b>
    <ul style="margin:6px 0 0;padding-left:18px">${av.map(a=>`<li><b>${esc(a.id)}</b> · ${a.falta?`ya no está en ${esc(window.ORIGENES.moduloDeRef(a.ref))}`:`${esc(window.ORIGENES.moduloDeRef(a.ref))}: ${a.campos.map(k=>`${esc(k)} «${esc(val(a.antes[k]))}» → «${esc(val(a.ahora[k]))}»`).join(', ')}
      <button class="btn sm" data-act="oriact" data-k="${esc(a.clave)}">Actualizar</button><button class="btn sm ghost" data-act="orimant" data-k="${esc(a.clave)}">Mantener</button>`}</li>`).join('')}</ul></div>`;}
/* Foto nueva de un elemento con lo que hay ahora en su origen (solo los campos que tenía la foto). */
function fotoNueva(a){const f=(window.ROADMAP.fotos||{})[a.clave];if(!f||!a.ahora)return null;
  const campos={...f.campos};for(const k of Object.keys(campos))if(k in a.ahora)campos[k]=a.ahora[k];
  return{...f,campos,fecha:new Date().toISOString()};}
async function fotoAlDia(a){const fn=fotoNueva(a);if(!fn)return;await window.ROADMAP.guardarFotos({...(window.ROADMAP.fotos||{}),[a.clave]:fn});ui.oriAv=(ui.oriAv||[]).filter(x=>x.clave!==a.clave);}
/* Panel «Añadir desde…»: lista del origen con casillas; lo marcado entra en el borrador. */
async function abrirDesde(t,q0,fam0){if(!puedeDesde(t))return;document.querySelector('.rm-desde')?.remove();
  const ov=document.createElement('div');ov.className='rm-trz rm-desde';
  ov.innerHTML=`<div class="rm-trz-caja" role="dialog" aria-modal="true" aria-label="${esc(window.ORIGENES.TABLAS[t].boton)}"><div class="row between"><h2 style="margin:0">${esc(SCHEMA[t].t)} · ${esc(window.ORIGENES.TABLAS[t].boton.replace(/…$/,''))}</h2><button class="btn sm" data-desde-cerrar>Cerrar</button></div><p class="small mute">Cargando…</p></div>`;
  document.body.append(ov);
  const cerrar=()=>{ov.remove();document.removeEventListener('keydown',tecla,true);};
  const tecla=e=>{if(e.key==='Escape'){e.stopPropagation();cerrar();}};
  document.addEventListener('keydown',tecla,true);
  ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('[data-desde-cerrar]'))cerrar();});
  let r;try{r=await window.ROADMAP.origenes(t,(ui.draft[t]||[]).map(x=>x.id));}catch(e){ov.querySelector('p').textContent='No se pudo leer: '+e.message;return;}
  if(!ov.isConnected)return;
  const enBorrador=new Map((ui.draft[t]||[]).filter(x=>ui.origenDe.has(x)).map(x=>[ui.origenDe.get(x).ref,x.id]));
  const caja=ov.querySelector('.rm-trz-caja');
  const hitos=t==='incrementos'; // un hito de Planificación puede añadirse a varias familias; se elige su tipo al añadirlo
  caja.querySelector('p').outerHTML=`<p class="small mute" style="margin:0">Se añaden al borrador con lo que traen de su módulo; completa lo que falte y pulsa <b>Aplicar cambios</b>: entonces quedan enlazados por traza y Roadmap avisa si cambian en su origen.</p>
    ${r.falta.map(f=>`<p class="small warn" style="margin:0">${esc(f)}</p>`).join('')}
    <input type="search" data-desde-buscar placeholder="Buscar…" aria-label="Buscar en la lista">
    <div class="rm-desde-lista" style="display:grid;gap:4px;max-height:55vh;overflow:auto">${r.lista.length?r.lista.map((c,i)=>{const ya=!hitos&&(c.enRoadmap||enBorrador.get(c.ref)),nota=hitos&&(c.enRoadmap||enBorrador.get(c.ref));
      return`<label class="card" data-txt="${esc((c.titulo+' '+c.sub+' '+c.ref).toLowerCase())}" style="padding:6px 10px;display:flex;gap:8px;align-items:baseline">${ya?'<span style="width:16px"></span>':`<input type="checkbox" data-i="${i}" data-ref="${esc(c.ref)}">`}
        <span><b>${esc(c.titulo)}</b> <span class="small mute">${esc(c.sub)}</span>${ya||nota?` <span class="small mute">· ${c.enRoadmap?`ya en Roadmap (${esc(c.enRoadmap)})`:`ya en el borrador (${esc(enBorrador.get(c.ref))})`}</span>`:''}</span>${hitos?`<span style="margin-left:auto">${selTipoHito(`data-tipo-ref="${esc(c.ref)}" aria-label="Tipo de hito de ${esc(c.titulo)}"`,c.campos?.tipo||'hito-plan',false)}</span>`:''}</label>`;}).join(''):'<p class="small mute">No hay nada que añadir.</p>'}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn pri" data-desde-add disabled>Añadir 0 al borrador</button></div>`;
  const add=caja.querySelector('[data-desde-add]'),marcados=()=>[...caja.querySelectorAll('input[type=checkbox]:checked')];
  caja.addEventListener('change',()=>{const n=marcados().length;add.textContent=`Añadir ${n} al borrador`;add.disabled=!n;});
  const bus=caja.querySelector('[data-desde-buscar]'),filtra=()=>{const q=bus.value.trim().toLowerCase();caja.querySelectorAll('.rm-desde-lista label').forEach(l=>{l.style.display=q&&!l.dataset.txt.includes(q)?'none':'flex';});};
  bus.addEventListener('input',filtra);if(q0){bus.value=String(q0).toLowerCase();filtra();}
  add.addEventListener('click',()=>{const sel=marcados().map(x=>r.lista[+x.dataset.i]);if(!sel.length)return;
    const usados=new Set((ui.draft[t]||[]).map(x=>x.id));
    for(const c of sel){const fila=window.ORIGENES.filaNueva(t,c,usados,filaVacia(t));if(hitos){const st=[...caja.querySelectorAll('select[data-tipo-ref]')].find(x=>x.dataset.tipoRef===c.ref);if(st)fila.tipo=st.value;if(fam0)fila.familia=fam0;}ui.draft[t].push(fila);ui.origenDe.set(fila,{ref:c.ref,campos:c.campos,version:c.version});}
    ui.dirty=true;ui.errs=validate(ui.draft);cerrar();render();toast(`${sel.length} añadido(s) al borrador: completa lo que falte y aplica`);});
  caja.querySelector('[data-desde-buscar]').focus();}
/* Tras Aplicar: fotos y trazas de lo creado desde otros módulos; fuera las fotos de filas que ya no existen. */
function aplicarOrigenes(dr){if(!puedeOrigen())return;const nuevos=[],vivos=new Set();
  for(const t of Object.keys(window.ORIGENES.TABLAS))for(const f of dr[t]||[]){vivos.add(t+'/'+f.id);const o=ui.origenDe.get(f);if(o)nuevos.push({tabla:t,id:f.id,ref:o.ref,campos:o.campos,version:o.version});}
  const pend=ui.fotoPend;ui.origenDe=new WeakMap();ui.fotoPend={};
  const sobran=Object.keys(window.ROADMAP.fotos||{}).some(k=>!vivos.has(k));if(!nuevos.length&&!sobran&&!Object.keys(pend).length)return;
  window.ROADMAP.aplicarOrigenes(nuevos,vivos,pend).then(()=>{ui.oriT=0;if(nuevos.length)toast(`${nuevos.length} elemento(s) enlazado(s) con su origen`);}).catch(e=>toast('No se guardó el enlace con el origen: '+e.message));}
function vDatos(){
  if(!ui.draft)ui.draft=clone(S.data);
  const dr=ui.draft,t=ui.dtab,sch=SCHEMA[t],M=dr.meta;
  const chips=TABLES.map(k=>`<button class="${k===t?'on':''}" data-act="dtab" data-t="${k}">${SCHEMA[k].t} <span class="mute">${(dr[k]||[]).length}</span></button>`).join('');
  const head=sch.cols.map(c=>`<th title="${esc((DOC[t].c[c.k]||[''])[0])}">${c.k}${c.req?' *':''}<small class="mute">${c.d||TL[c.t]}</small></th>`).join('');
  const rows=(dr[t]||[]).map((r,i)=>`<tr id="r-${t}-${i}">${sch.cols.map(c=>`<td>${cellInput(t,c,r[c.k],i)}</td>`).join('')}<td><button class="btn sm" data-act="delrow" data-i="${i}" aria-label="Eliminar fila ${i+1}">✕</button></td></tr>`).join('');
  const exp=ui.exp==='json'?JSON.stringify(dr,null,2):CSV.table(t,dr[t]||[]);
  return`<section class="panel">
    <div class="row between"><h2>Datos del escenario</h2><span class="small ${ui.dirty?'warn':'mute'}" id="dirty">${ui.dirty?'Cambios sin aplicar':'Borrador igual a los datos activos'}</span></div>
    <div class="row small mute">Qué columnas lleva cada tabla y cómo se relacionan:
      <button class="btn sm" data-act="help" data-tab="datos">Diccionario de datos</button><button class="btn sm" data-act="help" data-tab="relaciones">Relaciones</button></div>
    <div class="meta">
      <label><span class="lbl">Nombre del escenario</span><input type="text" id="m-nombre" data-meta="nombre" value="${esc(M.nombre)}"></label>
      <label><span class="lbl">Factor de integración (0–1)</span><input type="text" id="m-fi" data-meta="factorIntegracion" value="${esc(String(M.factorIntegracion).replace('.',','))}"></label>
      <label><span class="lbl">Umbral de riesgo de nodo</span><input type="text" id="m-ur" data-meta="umbralRiesgo" value="${esc(M.umbralRiesgo)}"></label>
      <label><span class="lbl">Margen de aviso PNR (meses)</span><input type="text" id="m-mr" data-meta="margenRiesgo" value="${esc(String(M.margenRiesgo).replace('.',','))}"></label>
      <label><span class="lbl">Meses por nivel de TRL</span><input type="text" id="m-mpt" data-meta="mesesPorTRL" value="${esc(String(M.mesesPorTRL??18).replace('.',','))}"></label>
    </div>
    <div class="tchips">${chips}</div>
    ${avisosOrigen(t)}
    <div class="scroll"><table class="edit"><thead><tr>${head}<th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row"><button class="btn" data-act="addrow">Añadir fila</button>${puedeDesde(t)?`<button class="btn" data-act="desde">${esc(window.ORIGENES.TABLAS[t].boton)}</button>`:''}</div>
    ${ui.errs.length?`<div class="errs"><b>${ui.errs.length} error(es); corrígelos antes de aplicar:</b><ul>${ui.errs.slice(0,40).map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
    <div class="row between"><div class="row"><button class="btn pri" data-act="apply">Aplicar cambios</button><button class="btn" data-act="discard">Descartar borrador</button></div>
      <button class="btn ${ui.confirm==='demo'?'danger':''}" data-act="demo">${ui.confirm==='demo'?'Pulsa otra vez para confirmar':'Restaurar datos de demostración'}</button></div>
  </section>
  <section class="panel">
    <h2>Exportar e importar</h2>
    <div class="row"><label class="lbl" for="expfmt">Formato</label><select id="expfmt"><option value="json" ${ui.exp==='json'?'selected':''}>JSON · escenario completo</option><option value="csv" ${ui.exp==='csv'?'selected':''}>CSV · tabla ${esc(sch.t)}</option></select>
      <button class="btn" data-act="copy">Copiar</button></div>
    <textarea id="exptxt" readonly aria-label="Contenido exportado">${esc(exp)}</textarea>
    <p class="small mute" style="margin:0">Importa un JSON completo o un CSV de una tabla (se detecta por nombre de archivo o cabeceras; separador ; , o tabulador). Se carga en el borrador para revisarlo antes de aplicar. Admite los CSV de las apps Sinergia y Roadmap si usan las mismas columnas.</p>
    <div class="row"><input type="file" id="impfile" accept=".json,.csv,.txt,.tsv"><span class="small mute">${esc(ui.impName)}</span></div>
    <textarea id="imptxt" placeholder="…o pega aquí JSON, un CSV o la respuesta completa de la IA con varios bloques CSV" aria-label="Contenido a importar"></textarea>
    <div class="row"><button class="btn" data-act="import">Cargar en borrador</button></div>
  </section>`;
}

/* Respuesta de IA con varios bloques ```…``` (uno por CSV): se cargan todos de una vez */
function importBlocks(text){
  const re=/```[^\n]*\n([\s\S]*?)```/g;let m,last=0,done=[],skip=0;
  while((m=re.exec(text))){const before=text.slice(last,m.index);last=re.lastIndex;
    const fn=(before.match(/([a-zA-Záéíóú]+)\.csv/g)||[]).pop()||'';
    const{header,records}=CSV.parse(m[1]);const t=detectTable(fn,header);
    if(!t||!records.length){skip++;continue;}
    const cols=SCHEMA[t].cols,hk=new Map(header.map(h=>[normKey(h),h]));
    ui.draft[t]=records.map(r=>Object.fromEntries(cols.map(c=>{const h=hk.get(normKey(c.k));const raw=h!=null?r[h]:'';return[c.k,raw===''?Codec.def(c):Codec.parse(c,raw)];})));
    done.push(`${SCHEMA[t].t} (${records.length})`);}
  if(!done.length)return false;
  if(done.length<TABLES.length)TABLES.forEach(t=>{if(!done.some(d=>d.startsWith(SCHEMA[t].t+' ')))0;});
  ui.dirty=true;ui.errs=validate(ui.draft);ui.dtab=TABLES.find(t=>done.some(d=>d.startsWith(SCHEMA[t].t+' ')))||ui.dtab;render();
  toast(`Cargadas ${done.length} tablas en el borrador${skip?` (${skip} bloque(s) no reconocidos)`:''}${ui.errs.length?'; revisa los errores':''}`);
  return true;
}
function importText(text,name){
  text=String(text||'').trim();if(!text){toast('No hay nada que importar');return;}
  if(text.includes('```')&&importBlocks(text))return;
  if(text[0]==='{'){let o;try{o=JSON.parse(text);}catch(e){toast('JSON no válido: '+e.message);return;}
    const base=clone(SEED);const ds={meta:{...base.meta,...(o.meta||{})}};for(const t of TABLES)ds[t]=Array.isArray(o[t])?o[t]:[];
    ui.draft=ds;ui.dirty=true;ui.errs=validate(ds);render();toast(ui.errs.length?'Cargado con errores: revísalos':'Escenario cargado en el borrador');return;}
  const{header,records}=CSV.parse(text);const t=detectTable(name,header);
  if(!t){toast('No reconozco la tabla: revisa nombre de archivo o cabeceras');return;}
  const cols=SCHEMA[t].cols,hk=new Map(header.map(h=>[normKey(h),h]));
  ui.draft[t]=records.map(r=>Object.fromEntries(cols.map(c=>{const h=hk.get(normKey(c.k));const raw=h!=null?r[h]:'';return[c.k,raw===''?Codec.def(c):Codec.parse(c,raw)];})));
  ui.dtab=t;ui.dirty=true;ui.errs=validate(ui.draft);render();toast(`${records.length} filas cargadas en ${SCHEMA[t].t}`);
}

/* ---------- eventos ---------- */
function setView(){const h=location.hash.slice(1);if(h==='debug'&&!ui.debug){ui.debug=true;try{localStorage.setItem('sinermap.debug','1');}catch(e){}}
  ui.view=VIEWS.includes(h)||(h==='debug'&&ui.debug)?h:'cartera';render();}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act;
  if(a!=='reset'&&a!=='demo'&&a!=='dwipe'&&a!=='drejdel'&&a!=='stvres'&&a!=='sthres'&&ui.confirm){ui.confirm=null;}
  switch(a){
    case'fail':S.failNode(b.dataset.id);break;
    case'recover':S.recoverNode(b.dataset.id);break;
    case'cots':S.toggleCots(b.dataset.f,b.dataset.n);break;
    case'route':S.selectRoute(b.dataset.d,b.dataset.r);break;
    case'gofam':ui.fam=b.dataset.f;location.hash='decisiones';break;
    case'fam':ui.fam=b.dataset.f;render();break;
    case'kpi':ui.kpi=b.dataset.k;openModal('kpi');break;
    case'storage':openModal('storage');break;
    case'stlink':(async()=>{try{const f=await Persist.link();if(f&&f.data){ui.stConflict=f;renderOv();}else{await Persist.writeFile();toast(`Carpeta «${Persist.dirName}» vinculada`);}updStorage();}catch(e){if(e.name!=='AbortError')toast('No se pudo vincular la carpeta: '+e.message);}})();break;
    case'stcload':{const f=ui.stConflict;ui.stConflict=null;restoreRec(f,`carga desde la carpeta «${Persist.dirName}»`).then(ok=>{if(ok)Persist.writeFile();});break;}
    case'stckeep':ui.stConflict=null;Persist.writeFile().then(()=>toast('Datos actuales escritos en la carpeta'));break;
    case'streconnect':(async()=>{try{const f=await Persist.reconnect();if(Persist.perm!=='granted'){toast('Permiso denegado');updStorage();return;}
      const cur=Persist.cur;if(f&&f.guardado&&(!cur||!cur.guardado||f.guardado>cur.guardado))await restoreRec(f,'datos más recientes de la carpeta');else await Persist.writeFile();updStorage();toast('Carpeta reconectada');}catch(e){toast('No se pudo reconectar: '+e.message);}})();break;
    case'stunlink':Persist.unlink();toast('Carpeta desvinculada; los datos siguen en la base local');break;
    case'stwrite':Persist.writeFile().then(()=>toast(Persist.lastErr||'Guardado en la carpeta'));break;
    case'stsnap':{const l=($('stlabel')||{}).value||'';Persist.snapshot({v:1,data:S.data,log:S.log,guardado:Persist.cur&&Persist.cur.guardado},l.trim()||'Versión manual','manual').then(()=>toast('Versión guardada'));break;}
    case'stvres':{const id=+b.dataset.id;if(ui.confirm!=='v'+id){ui.confirm='v'+id;renderOv();break;}ui.confirm=null;DB.getVersion(id).then(v=>v&&restoreRec(v.rec,`versión «${v.etiqueta}» del ${new Date(v.fecha).toLocaleString('es-ES')}`));break;}
    case'stvdel':DB.delVersion(+b.dataset.id).then(()=>Persist.loadVersions()).then(()=>renderOv());break;
    case'sthres':{const n=b.dataset.n;if(ui.confirm!=='h'+n){ui.confirm='h'+n;renderOv();break;}ui.confirm=null;Persist.readFile(n).then(r=>r&&restoreRec(r,`archivo ${n}`)).catch(e=>toast('No se pudo leer: '+e.message));break;}
    case'stexport':downloadJSON();break;
    case'drun':render();toast('Validación repetida');break;
    case'dsev':ui.dsev=b.dataset.s;render();break;
    case'dgo':{const x=ui._dbg[+b.dataset.k];if(!x)break;if(!dbgTarget().draft)ui.draft=null;ui.dtab=x.t;ui.hlRow={t:x.t,i:x.i};location.hash='datos';break;}
    case'dfix':{const x=ui._dbg[+b.dataset.k];if(x&&x.fix)dbgFix([x]);break;}
    case'dfixall':{const l=(ui._dbg||[]).filter(x=>x.fix);if(l.length)dbgFix(l);break;}
    case'dcopy':{const ta=$('dbgtxt');copyText(ta.value,ta);break;}
    case'doff':setDebug(false);break;
    case'drecalc':S.compute(true);render();toast(`Recalculado en ${fmtNum(S.lastMs,1)} ms`);break;
    case'drej':if(S.rejected){ui.draft=clone(S.rejected.data);if(window.ITERACIONES)window.ITERACIONES.migrarEscenario(ui.draft);for(const t of TABLES)if(!Array.isArray(ui.draft[t]))ui.draft[t]=[];ui.draft.meta={...SEED.meta,...(ui.draft.meta||{})};ui.dirty=true;ui.errs=validate(ui.draft);render();toast('Cargados en el borrador: corrige y pulsa Aplicar en Datos');}break;
    case'drejdel':if(ui.confirm==='rejdel'){ui.confirm=null;S.rejected=null;try{localStorage.removeItem(REJ_KEY);}catch(e){}if(Persist.idb)DB.del('rechazado');render();toast('Datos rechazados descartados');}else{ui.confirm='rejdel';render();}break;
    case'dwipe':if(ui.confirm==='wipe'){ui.confirm=null;try{localStorage.removeItem(KEY);localStorage.removeItem(REJ_KEY);}catch(e){}if(Persist.idb){DB.del('estado');DB.del('rechazado');}S.rejected=null;S.log=[];S.loadDataset(SEED,'de demostración restaurados tras borrar el almacenamiento');ui.draft=null;ui.dirty=false;render();toast('Almacenamiento borrado');}else{ui.confirm='wipe';render();}break;
    case'rfam':ui.rfam=b.dataset.f;ui.rinc=null;render();break;
    case'rgo':ui.rfam=ui.rfam===b.dataset.f?'*':b.dataset.f;ui.rinc=null;render();break;
    case'rinc':ui.rinc=ui.rinc===b.dataset.id?null:b.dataset.id;render();break;
    case'rcat':ui.rcat[b.dataset.c]=!ui.rcat[b.dataset.c];render();break;
    case'revadd':if(!puedeDesde('incrementos')){toast('Añadir hitos desde Planificación es de quien edita el Roadmap.');break;}
      ui.dtab='incrementos';ui.view='datos';try{history.replaceState(null,'','#datos');}catch(e2){}render();abrirDesde('incrementos',b.dataset.n,b.dataset.f);break;
    case'tgl':{const k=b.dataset.k;ui.open.has(k)?ui.open.delete(k):ui.open.add(k);render();const n=document.querySelector(`[data-act="tgl"][data-k="${CSS.escape(k)}"]`);if(n)n.focus();break;}
    case'tglall':{const ids=b.dataset.p==='n'?S.data.nodos.map(n=>'n:'+n.id):S.data.familias.map(f=>'f:'+f.id);ids.forEach(k=>b.dataset.v==='1'?ui.open.add(k):ui.open.delete(k));render();break;}
    case'lrm':{const t=b.dataset.t,i=+b.dataset.i,k=b.dataset.k;setList(t,i,k,(ui.draft[t][i][k]||[]).map(keyOf).filter(x=>x!==b.dataset.v));break;}
    case'dly':{const i=S.data.infraestructuras.find(x=>x.id===b.dataset.id);if(i)S.setDelay(i.id,(i.retrasoMeses||0)+(+b.dataset.d));break;}
    case'dly0':S.setDelay(b.dataset.id,0);break;
    case'itnov':ui.itnov=!ui.itnov;render();break;
    case'itrev':S.marcarRevisado(b.dataset.id);break;
    case'vmovabrir':{const k={i:b.dataset.i,v:b.dataset.v};ui.vmov=ui.vmov&&ui.vmov.i===k.i&&ui.vmov.v===k.v?null:k;render();break;}
    case'vmov':{const k=ui.vmov;if(!k)break;try{S.moverVentana(k.i,k.v,{inicio:$('vm-ini').value,fin:$('vm-fin').value,estado:$('vm-est').value,motivo:$('vm-mot').value});ui.vmov=null;render();toast('Ventana movida');}catch(err){toast(err.message);}break;}
    case'ittrz':{const h=S.data.incrementos.find(x=>x.id===b.dataset.id);if(!h)break;const nom=(k,id)=>{const o=(S.data[k]||[]).find(x=>x.id===id);return id+(o&&o.nombre?' · '+o.nombre:'');};
      const nodos=[...new Set([...(h.nodos||[]),h.nodo].filter(Boolean))];
      window.ROADMAP.abrirTrazas(`Datos reales de ${h.id} · ${h.nombre}`,[
        {titulo:'Hito ↔ Calificación',con:['calificacion'],ayuda:'Elemento, programa o requisito normativo: el hito se cumple cuando están cerrados sus requisitos.',refs:[{ref:'road:'+h.id,nombre:h.id+' · '+h.nombre}]},
        {titulo:'Ensayos ↔ V&V',con:['vv'],ayuda:'Actividad de V&V del ensayo: su resultado decide si el ensayo está hecho, falló o sigue pendiente.',refs:(h.ensayos||[]).map(id=>({ref:'road:'+id,nombre:nom('ensayos',id)}))},
        {titulo:'Nodos tecnológicos ↔ Planificación (PBS)',con:['planificacion'],ayuda:'Nodo de la PBS que lo desarrolla: toma su fecha de fin y su avance.',refs:nodos.map(id=>({ref:'road:'+id,nombre:nom('nodos',id)}))},
        {titulo:'Capacidades ↔ Requisitos',con:['requisitos:requisito'],ayuda:'Requisitos que definen la capacidad: cuentan ellos y los que cuelgan de ellos.',refs:(h.capacidades||[]).map(id=>({ref:'road:'+id,nombre:nom('capacidades',id)}))}]);
      break;}
    case'itdec':{const id=b.dataset.id,acc=$('itd-acc-'+id).value,[tipo,...r]=(($('itd-elem-'+id)||{}).value||'').split(':'),dec={hito:id,accion:acc,motivo:$('itd-mot-'+id).value};
      if(acc==='pasar'||acc==='sacar')dec.elemento={tipo,id:r.join(':')};if(acc==='pasar')dec.destino=$('itd-dest-'+id).value;if(acc==='replanificar')dec.fecha=$('itd-fecha-'+id).value;
      try{S.decidir(dec);for(const k of['itacc','itmot','itfecha'])if(ui[k])delete ui[k][id];toast('Decisión registrada');}catch(err){toast(err.message);}break;}
    case'gmode':ui.gmode=b.dataset.m;render();break;
    case'gfam':ui.gfam=b.dataset.f;ui.gfocus=null;render();break;
    case'gnode':ui.gfocus=ui.gfocus===b.dataset.id?null:b.dataset.id;render();break;
    case'snode':ui.sfocus=ui.sfocus===b.dataset.id?null:b.dataset.id;render();break;
    case'gclear':ui.gfocus=null;render();break;
    case'sclear':ui.sfocus=null;render();break;
    case'reset':if(ui.confirm==='reset'){ui.confirm=null;S.resetSim();toast('Simulación reiniciada');}else{ui.confirm='reset';render();clearTimeout(ui._ct);ui._ct=setTimeout(()=>{if(ui.confirm==='reset'){ui.confirm=null;render();}},4000);}break;
    case'demo':if(ui.confirm==='demo'){ui.confirm=null;S.loadDataset(SEED,'de demostración restaurados');ui.draft=null;ui.dirty=false;ui.errs=[];render();toast('Datos de demostración restaurados');}else{ui.confirm='demo';render();clearTimeout(ui._ct);ui._ct=setTimeout(()=>{if(ui.confirm==='demo'){ui.confirm=null;render();}},4000);}break;
    case'dtab':ui.dtab=b.dataset.t;render();break;
    case'addrow':{const t=ui.dtab;ui.draft[t].push(Object.fromEntries(SCHEMA[t].cols.map(c=>[c.k,Codec.def(c)])));ui.dirty=true;render();break;}
    case'delrow':ui.draft[ui.dtab].splice(+b.dataset.i,1);ui.dirty=true;render();break;
    case'apply':{const errs=validate(ui.draft);ui.errs=errs;if(errs.length){render();toast('Hay errores en los datos');break;}
      {const dr=ui.draft;S.loadDataset(dr,'aplicados');ui.draft=null;ui.dirty=false;render();toast('Datos aplicados y recalculados');aplicarOrigenes(dr);}break;}
    case'desde':abrirDesde(ui.dtab);break;
    case'oriact':case'orimant':{const a2=b.dataset.act,a=(ui.oriAv||[]).find(x=>x.clave===b.dataset.k);if(!a||a.falta)break;
      if(a2==='oriact'){const fila=(ui.draft[a.tabla]||[]).find(x=>x.id===a.id);if(!fila){toast('Esa fila ya no está en el borrador');break;}
        // Al borrador; la foto nueva se guarda al aplicar (si se descarta el borrador, el aviso vuelve)
        for(const k of a.campos)fila[k]=a.ahora[k];const fn=fotoNueva(a);if(fn)ui.fotoPend[a.clave]=fn;ui.dirty=true;ui.errs=validate(ui.draft);render();toast('Actualizado en el borrador: aplica para guardarlo');break;}
      fotoAlDia(a).then(()=>{render();toast('Se mantiene como está');}).catch(e=>toast(e.message));break;}
    case'discard':ui.draft=null;ui.fotoPend={};ui.oriT=0;ui.dirty=false;ui.errs=[];render();toast('Borrador descartado');break;
    case'copy':{const ta=$('exptxt');const sel=()=>{ta.focus();ta.select();toast('Texto seleccionado: cópialo con el menú');};
      try{navigator.clipboard.writeText(ta.value).then(()=>toast('Copiado al portapapeles'),sel);}catch(err){sel();}break;}
    case'import':importText($('imptxt').value,ui.impName);break;
    case'help':openModal('help',b.dataset.tab||null);break;
    case'htab':ui.htab=b.dataset.t;renderOv();$('ov').scrollTop=0;break;
    case'exec':openModal('exec');break;
    case'close':closeModal();break;
    case'tpl':copyText(tplCSV(b.dataset.t),null);{const p=$('tpl-'+b.dataset.t);if(p){const r=document.createRange();r.selectNodeContents(p);const s=getSelection();s.removeAllRanges();s.addRange(r);}}break;
    case'exccopy':{const ta=$('extxt');copyText(ta.value,ta);break;}
    case'aicopy':{const txt=aiPrompt();let ta=$('aitxt');copyText(txt,null);if(!ta){ui.htab='ia';renderOv();ta=$('aitxt');}break;}
  }
});
document.addEventListener('click',e=>{if(e.target.id==='ov')closeModal();});
{let n=0,tm=null;document.querySelector('header.top h1')?.addEventListener('click',()=>{n++;clearTimeout(tm);tm=setTimeout(()=>n=0,1500);if(n>=5){n=0;setDebug(!ui.debug);}});}
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='fecha')S.setFecha(t.value);
  else if(t.dataset.itacc){ui.itacc=ui.itacc||{};ui.itacc[t.dataset.itacc]=t.value;render();}
  else if(t.dataset.itfecha){ui.itfecha=ui.itfecha||{};ui.itfecha[t.dataset.itfecha]=t.value;}
  else if(t.id==='gonly'){ui.gonly=t.checked;ui.gfocus=null;render();}
  else if(t.id==='rbase'){ui.rbase=t.checked;render();}
  else if(t.id==='rder'){ui.rder=t.checked;render();}
  else if(t.dataset.delay)S.setDelay(t.dataset.delay,t.value);
  else if(t.dataset.ladd){if(t.value){const tab=t.dataset.ladd,i=+t.dataset.i,k=t.dataset.k;setList(tab,i,k,[...(ui.draft[tab][i][k]||[]).map(keyOf),t.value]);}}
  else if(t.dataset.cell){const tab=t.dataset.cell,i=+t.dataset.i,c=SCHEMA[tab].cols.find(x=>x.k===t.dataset.k);
    ui.draft[tab][i][c.k]=t.type==='checkbox'?t.checked:Codec.parse(c,t.value);ui.dirty=true;const d=$('dirty');if(d){d.textContent='Cambios sin aplicar';d.className='small warn';}}
  else if(t.dataset.meta){const k=t.dataset.meta;ui.draft.meta[k]=k==='nombre'?t.value.trim():Codec.parse({t:'num'},t.value);ui.dirty=true;const d=$('dirty');if(d){d.textContent='Cambios sin aplicar';d.className='small warn';}}
  else if(t.id==='expfmt'){ui.exp=t.value;render();}
  else if(t.id==='stimport'&&t.files[0]){const f=t.files[0];f.text().then(x=>{let r;try{r=Persist.unpack(JSON.parse(x));}catch(e){toast('No es un JSON válido de SinerMap: '+e.message);return;}restoreRec(r,`importación de ${f.name}`);});t.value='';}
  else if(t.id==='impfile'&&t.files[0]){const f=t.files[0];ui.impName=f.name;
    const rd=(enc)=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsText(f,enc);});
    rd('utf-8').then(x=>x.includes(String.fromCharCode(0xFFFD))?rd('windows-1252'):x).then(x=>importText(x,f.name)).catch(()=>toast('No se pudo leer el archivo'));}
});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.itmot){ui.itmot=ui.itmot||{};ui.itmot[t.dataset.itmot]=t.value;}if(t.dataset.delay){const o=$('dv-'+t.dataset.delay);if(o){o.textContent=fmtSign(+t.value)+' m';o.className=+t.value>0?'warn':'';}}});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='D'||e.key==='d')){e.preventDefault();setDebug(!ui.debug);return;}
  if(e.key==='Escape'&&ui.modal)closeModal();
  const el=e.target;if((e.key==='Enter'||e.key===' ')&&el.matches&&el.matches('div[role=button][data-act]')){e.preventDefault();el.click();}});
document.addEventListener('keydown',e=>{const g=e.target.closest&&e.target.closest('g[data-act]');
  if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const id=g.dataset.id;
    if(g.dataset.act==='rinc'||g.dataset.act==='rgo'){g.dispatchEvent(new MouseEvent('click',{bubbles:true}));return;}
    if(g.dataset.act==='gnode')ui.gfocus=ui.gfocus===id?null:id;else ui.sfocus=ui.sfocus===id?null:id;render();
    const n=document.querySelector(`g[data-id="${CSS.escape(id)}"]`);if(n)n.focus();}});
document.addEventListener('mouseover',e=>{const box=e.target.closest&&e.target.closest('#syncards [data-hn],#syncards [data-hf]');
  const key=box?(box.dataset.hn?'N:'+box.dataset.hn:'F:'+box.dataset.hf):null;if(key===ui._hl)return;ui._hl=key;
  document.querySelectorAll('#syncards .card.hl').forEach(c=>c.classList.remove('hl'));if(!key)return;const id=key.slice(2);
  S.m.deps.forEach(d=>{const q=key[0]==='N'&&d.nodo===id?`[data-hf="${CSS.escape(d.familia)}"]`:key[0]==='F'&&d.familia===id?`[data-hn="${CSS.escape(d.nodo)}"]`:null;
    if(q){const c=document.querySelector('#syncards '+q);if(c)c.classList.add('hl');}});});
window.addEventListener('hashchange',setView);

/* Dentro de Vértice el escenario se guarda en la carpeta del proyecto (roadmap/roadmap.json, documento con bloqueo del
   motor) a través del puente window.ROADMAP; sin rol de edición se ve en solo lectura y no se guarda nada. */
function puenteVertice(){const B=window.ROADMAP;if(!B)return;Persist.vertice=true;Persist.idb=false;
  /* Hay escritura en curso mientras quede un guardado pendiente o en marcha (del escenario o de la iteración): el
     sondeo de app.js no recarga entonces la página. */
  Persist.pend=0;Persist._tPend=false;Object.defineProperty(Persist,'writing',{configurable:true,get(){return this.pend>0||this._tPend;},set(){}});
  Persist.boot=async function(){const rec=await B.leer();this.cur=rec;this.boot_note='';this.versions=[];return{rec,rej:null};};
  Persist.save=function(rec){rec.guardado=this.stamp();this.cur=rec;if(!B.puedeEditar())return;clearTimeout(this._t);
    this._tPend=true;this._t=setTimeout(()=>{this.pend++;this._tPend=false;B.guardar(rec).then(()=>{this.lastWrite=this.stamp();this.lastErr='';}).catch(e=>{this.lastErr=e.message;toast('No se pudo guardar: '+e.message);}).finally(()=>{this.pend--;});},700);};
  Persist.snapshot=async function(){};Persist.loadVersions=async function(){this.versions=[];};}
window.arrancarSinerMap=async()=>{
  puenteVertice();
  let boot={rec:null,rej:null};try{boot=await Persist.boot();}catch(e){console.error(e);}
  S=new Store(boot);
  if(Persist.boot_note)S.push('info',Persist.boot_note);
  if(boot.rec&&boot.rec.migrado)S.push('info','Datos trasladados de la caché del navegador a la base de datos local.');
  if(Persist.dir&&Persist.perm!=='granted')S.push('warn',`La carpeta de datos «${Persist.dirName}» está desconectada. Pulsa «Carpeta desconectada» en la cabecera y luego Reconectar.`);
  if(!Persist.cur||boot.rec&&boot.rec.migrado||S.migrado)S.save();
  setView();updStorage();
  if(!Persist.vertice)try{if(localStorage.getItem('sinermap.ayuda')!=='1'){localStorage.setItem('sinermap.ayuda','1');openModal('help','inicio');}}catch(e){}
};
if(!window.ROADMAP_ESPERA)window.arrancarSinerMap();
/* Acceso para el módulo de Vértice (js/app.js): escenario y estado del guardado. */
/* Datos reales releídos (app.js): se recalcula y se anota qué hitos cambian de estado o de fecha posible. No se repinta
   mientras se escribe en un campo o hay un panel abierto, para no perder lo escrito: se repinta en cuanto se deja. */
const editando=()=>{const a=document.activeElement;return!!ui.modal||!!(a&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName));};
let pintarPend=null;
function pintarCuandoSePueda(){if(pintarPend)return;pintarPend=setInterval(()=>{if(editando())return;clearInterval(pintarPend);pintarPend=null;render();},1000);}
function actualizarReales(){if(!S)return;const antes=S.m&&S.m.it?S.m.it.hitos:{};S.compute();const ahora=S.m.it?S.m.it.hitos:{},ord={cumplido:0,'cumplido-tarde':1,entra:1,riesgo:2,'no-entra':3};
  const cam=Object.keys(ahora).filter(id=>antes[id]&&(antes[id].estado!==ahora[id].estado||antes[id].fechaPosible!==ahora[id].fechaPosible));
  const peor=cam.filter(id=>ord[ahora[id].estado]>ord[antes[id].estado]||(ahora[id].estado===antes[id].estado&&ahora[id].fechaPosible>antes[id].fechaPosible));
  if(cam.length)S.push(peor.length?'warn':'info',`Datos reales actualizados: ${cam.map(id=>`${id} ${ITST[ahora[id].estado][0].toLowerCase()} (${D.fmt(ahora[id].fechaPosible)})`).join(', ')}${peor.length?'. Empeoran: '+peor.join(', '):''}.`);
  if(editando())pintarCuandoSePueda();else render();}
window.SINERMAP={get S(){return S;},get Persist(){return Persist;},render,actualizarReales};
