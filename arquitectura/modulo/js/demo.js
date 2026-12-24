/* Datos de demostración de Arquitectura (sin DOM): la C1 de examples/C1-capability-taxonomy-c2-fuerza-desplegada.md,
   una L4, una S1 y una P1 que se trazan a ella. Los textos son los del ejemplo, en español. */
import { abrirModelo } from './almacen.js';
import { leerAjustes, guardarAjustes } from './ajustes.js';
import { crearFlujo, asignarConexiones } from './flujos.js';
import { acuerdoNuevo, editar, aRevision, aprobar, contenido, firma, crearInterfaz, usarInterfaz } from './acuerdos.js';
import * as DE from './decisiones.js';
import * as PT from './presupuestos.js';
import { leerRequisitos } from './trazas.js';
import { crearTraza } from '../../../motor/enlaces.js';
import * as MOD from '../../../motor/modulos.js';

const OC = 'Operational Capabilities';
/* [código, nombre, descripción, capa C3, padre] — C1-0 es el objetivo; el resto, capacidades. */
export const C1 = [
  ['C1-0', 'Misión: Respuesta a Crisis Conjunta', 'Ambición que justifica la taxonomía: desplegar y sostener una fuerza conjunta en un teatro de operaciones.', 'Operational Context', null],
  ['C1-1', 'Mando y Control', 'Ejercer la autoridad y dirección sobre las fuerzas asignadas.', OC, 'C1-0'],
  ['C1-1.1', 'Planeamiento Operativo', 'Elaborar, evaluar y difundir planes y órdenes de operaciones.', OC, 'C1-1'],
  ['C1-1.2', 'Mando y Control Conjunto', 'Dirigir y coordinar las operaciones de los componentes terrestre, marítimo y aéreo.', OC, 'C1-1'],
  ['C1-1.3', 'Conciencia Situacional', 'Mantener una imagen operativa común (COP) actualizada.', OC, 'C1-1'],
  ['C1-2', 'Inteligencia', 'Obtener, procesar y difundir inteligencia para la toma de decisiones.', OC, 'C1-0'],
  ['C1-2.1', 'Obtención ISR', 'Dirigir los medios de inteligencia, vigilancia y reconocimiento.', OC, 'C1-2'],
  ['C1-2.2', 'Análisis y Fusión', 'Correlacionar fuentes y elaborar productos de inteligencia.', OC, 'C1-2'],
  ['C1-3', 'Sostenimiento', 'Mantener la fuerza operativa durante todo el despliegue.', OC, 'C1-0'],
  ['C1-3.1', 'Apoyo Logístico', 'Abastecimiento, transporte y mantenimiento.', OC, 'C1-3'],
  ['C1-3.2', 'Apoyo Sanitario', 'Atención y evacuación sanitaria.', OC, 'C1-3'],
  ['C1-4', 'Consulta y Comunicaciones', 'Proporcionar los servicios CIS que habilitan las demás capacidades.', '', 'C1-0'],
  ['C1-4.1', 'Conectividad Desplegable', 'Enlaces SATCOM, radio táctica y red desplegada del JFHQ.', 'Communications Services', 'C1-4'],
  ['C1-4.2', 'Servicios Corporativos Comunes', 'Mensajería, colaboración, identidad y servicios geoespaciales.', 'Core Enterprise Services', 'C1-4'],
  ['C1-4.3', 'Seguridad CIS', 'Confidencialidad, integridad y disponibilidad de la información.', 'Information Assurance', 'C1-4'],
  ['C1-4.4', 'Gestión y Control de Servicios', 'Supervisar y gestionar los servicios CIS desplegados.', 'SMC', 'C1-4'],
];
const ACTIVIDADES = [['Elaborar y difundir órdenes de operaciones', 'Redactar, aprobar y distribuir las órdenes a los componentes.'],
  ['Mantener la imagen operativa común', 'Fusionar y publicar la situación de las fuerzas propias y del entorno.'],
  ['Coordinar los componentes', 'Sincronizar la acción de los componentes terrestre, marítimo y aéreo.']];
const SERVICIOS = [['Mensajería CES', 'Core Enterprise Services', 'Mensajería formal e informal entre puestos de mando.'],
  ['COP COI Service', 'COI Services', 'Servicio de imagen operativa común para la comunidad de interés.'],
  ['Colaboración CES', 'Core Enterprise Services', 'Salas de colaboración, chat y compartición de documentos.']];
const RECURSOS = [['recurso', 'Pasarela de mensajería desplegable', 'Core Enterprise Services', 'Pasarela de mensajes del JFHQ.'],
  ['software', 'Aplicación COP del JFHQ', 'COI Services', 'Aplicación que construye y publica la imagen operativa común.'],
  ['software', 'Suite de colaboración táctica', 'Core Enterprise Services', 'Chat, salas y documentos compartidos.']];

/* L3 y P3: cuatro nodos con seis flujos (uno sin asignar y uno duplicado, para ver Cobertura y Calidad) y una P3 con
   dos rutas para las órdenes al LCC y un enlace naval aún sin flujos (huérfano). */
const NODOS = [['L3-1', 'Cuartel General Conjunto (JFHQ)'], ['L3-2', 'Mando Componente Terrestre (LCC)'], ['L3-3', 'Mando Componente Marítimo (MCC)', { ambito: 'Externo' }], ['L3-4', 'Célula de Inteligencia (J2)']];
const ESC = 'Respuesta a crisis';
/* [código, nombre, origen, destino, atributos, conexiones (índices de CONEXIONES)] */
const FLUJOS = [
  ['IE-01', 'Órdenes de operaciones al LCC', 0, 1, { contenido: 'Órdenes de operaciones (OPORD/FRAGO)', criticidad: 'Crítica', clasificacion: 'RESERVADO', periodicidad: 'A demanda', latencia: '< 5 min', volumen: '1-5 MB' }, [0, 1]],
  ['IE-02', 'Informe de situación del LCC', 1, 0, { contenido: 'Informe de situación (SITREP)', criticidad: 'Alta', clasificacion: 'CONFIDENCIAL', periodicidad: 'Cada 6 h', latencia: '< 30 min', volumen: '< 1 MB' }, [0]],
  ['IE-03', 'Imagen operativa común', 1, 0, { contenido: 'Imagen operativa común (COP)', sentido: 'bidireccional', criticidad: 'Media', clasificacion: 'CONFIDENCIAL', periodicidad: 'Continua', latencia: '< 10 s', volumen: '50 kbit/s' }, [0]],
  ['IE-04', 'Órdenes de operaciones al MCC', 0, 2, { contenido: 'Órdenes de operaciones (OPORD/FRAGO)', criticidad: 'Crítica', clasificacion: 'RESERVADO', periodicidad: 'A demanda', latencia: '< 5 min', horizonte: 'Objetivo' }, []],
  ['IE-05', 'Productos de inteligencia', 3, 1, { contenido: 'Productos de inteligencia (INTSUM)', criticidad: 'Alta', clasificacion: 'SECRETO', periodicidad: 'Diaria', latencia: '< 1 h', volumen: '10-50 MB' }, [1]],
  ['IE-06', 'SITREP del LCC (copia)', 1, 0, { contenido: 'informe de situación (sitrep)', criticidad: 'Alta', clasificacion: 'CONFIDENCIAL', periodicidad: 'Cada 6 h' }, [1]],
];
const RECURSOS_P3 = [['recurso', 'P3-1', 'Terminal SATCOM del JFHQ'], ['recurso', 'P3-2', 'Nodo de red desplegable del LCC'], ['recurso', 'P3-3', 'Radio HF del JFHQ'], ['plataforma', 'P3-4', 'Buque de mando del MCC', { ambito: 'Externo' }]];
/* [nodo, recurso]: la Célula de Inteligencia (J2) queda sin recurso a propósito, para ver un hueco. */
const ASIGNA = [[0, 0], [0, 2], [1, 1], [2, 3]];
/* [código, nombre, de, a, atributos] — índices de RECURSOS_P3. */
const CONEXIONES = [['CNX-1', 'SATCOM JFHQ – LCC', 0, 1, { medio: 'SATCOM banda X', capacidad: '2 Mbit/s', horizonte: 'Actual y objetivo' }],
  ['CNX-2', 'HF JFHQ – LCC', 2, 1, { medio: 'HF', capacidad: '9,6 kbit/s', horizonte: 'Actual y objetivo' }],
  ['CNX-3', 'SATCOM naval JFHQ – MCC', 0, 3, { medio: 'SATCOM banda Ka', capacidad: '8 Mbit/s', horizonte: 'Objetivo' }]];

/* Interfaces del terminal SATCOM (P3-1): la primera la usa el enlace naval y cambia después de aprobarse. */
const INTERFACES = [['IFR-1', 'Puerto Ethernet', { naturaleza: 'Información', capaInterfaz: 'Tecnología', medio: 'RJ45, 1000BASE-T', capacidad: '8 Mbit/s', formato: 'IPv6' }],
  ['IFR-2', 'Alimentación 28 V', { naturaleza: 'Energía', capaInterfaz: 'Tecnología', medio: 'Conector militar de 2 contactos', capacidad: '28 V CC, 10 A' }]];

/* ICD y contratos: el del terminal y su contrato con el buque, aprobados y con un cambio posterior; el del buque, del
   proveedor; y un contrato en borrador con el nodo del LCC. La radio HF queda sin ICD y IE-04, sin definir. */
async function sembrarAcuerdos(A, { p3, cnx, cuenta, responsable }) {
  const M = A.modelo(), sin = () => [], ifs = [];
  for (const [codigo, nombre, atributos] of INTERFACES) ifs.push((await crearInterfaz(A, { componente: p3[0], datos: { codigo, nombre, atributos } })).interfaz.id);
  await usarInterfaz(A, { conexion: cnx[2], componente: p3[0], interfaz: ifs[0] });
  /* Lo aprobado es lo de antes del cambio; cada documento se escribe una sola vez. */
  const t = M.elementos.get(ifs[0]), antes = { ...M, elementos: new Map(M.elementos).set(t.id, { ...t, atributos: { ...t.atributos, capacidad: '4 Mbit/s' } }) };
  const nuevo = (extremos, datos) => editar(acuerdoNuevo(M, extremos, cuenta), datos, cuenta), guardar = (extremos, datos) => A.guardarAcuerdo(nuevo(extremos, datos));
  const aprobado = (extremos, datos) => A.guardarAcuerdo(aprobar(antes, aRevision(antes, nuevo(extremos, datos), { cuenta, requisitosDe: sin }),
    { cuenta: responsable, visto: firma(contenido(antes, extremos, sin)), requisitosDe: sin }));
  await guardar([p3[3]], { proveedor: { referencia: 'ICD-NAV-07', version: '3' }, notas: 'Lo publica la Marina; aquí solo se anota su referencia.' });
  await aprobado([p3[0]], { responsables: ['Oficina CIS del JFHQ'] });
  await aprobado([p3[0], p3[3]], { condiciones: 'Disponibilidad mensual del 99 %. Los cortes programados se avisan con 48 h.' });
  await guardar([p3[0], p3[1]], { condiciones: 'Pendiente de acordar la prioridad entre SATCOM y HF.' });
  return ifs;
}

/* ASR y ADR: un ASR confirmado que resuelve ADR-0002, otro confirmado con una revisión anterior (por revisar) y uno propuesto; ADR-0002
   sustituye a ADR-0001 y deja la radio HF por revisar; ADR-0003 está en revisión. Sin Requisitos, los ADR van sin ASR.
   Cada documento se escribe una sola vez. */
async function sembrarDecisiones(A, { requisitos, p3, cnx, cuenta, responsable }) {
  const M = A.modelo(), asr = async (cod, driver, motivo, leido) => {
    const requisito = requisitos?.get('req:' + cod); if (!requisito) return [];
    const a = DE.proponer(null, { requisito, driver, motivo }, cuenta), r = leido && { ...requisito, version: leido === true ? requisito.version : leido };
    await A.guardarDecision(r ? DE.confirmar(a, { requisito: r, visto: DE.firmaAsr(a, r), cuenta: responsable }) : a); return [requisito.ref];
  };
  const enRevision = d => DE.aRevisionAdr(d, cuenta), aceptado = d => DE.aceptar(M, enRevision(d), { cuenta: responsable, visto: DE.firmaAdr(d), requisitos });
  const enlace = await asr('COM-L0-001', 'Integración', 'El alcance exigido decide el medio del enlace principal.', true);
  await asr('PL-L0-001', 'Rendimiento', 'La latencia de vídeo limita el número de saltos por satélite.', 'rev 0');
  await asr('GNC-L0-002', 'Seguridad', 'Perder el enlace obliga a prever una segunda ruta.');
  const uno = await A.guardarDecision(aceptado(DE.adrNuevo({ titulo: 'HF como enlace principal con el LCC', contexto: 'El JFHQ necesita enlazar con el LCC desde el primer día.', alternativas: 'SATCOM: el terminal aún no estaba disponible.',
    decision: 'Usar la radio HF como enlace principal.', consecuencias: 'Capacidad de 9,6 kbit/s: la COP no se puede difundir.', elementos: [p3[2]] }, cuenta)));
  await A.guardarDecision({ ...aceptado({ ...DE.sustituir(M, uno, cuenta), titulo: 'SATCOM como enlace principal y HF de respaldo', contexto: 'La COP exige más capacidad de la que da la HF y ya hay terminal SATCOM.', alternativas: 'Seguir solo con HF: no cabe la COP. Red táctica terrestre: no alcanza la distancia.',
    decision: 'Llevar los flujos por SATCOM y dejar la HF como respaldo de las órdenes.', consecuencias: 'Hay que contratar capacidad de satélite y mantener las dos redes.', riesgos: 'Interferencia en banda X.', asrs: enlace, elementos: [p3[0], cnx[0]] }), revisados: [p3[0], cnx[0]] });
  await A.guardarDecision(enRevision(DE.adrNuevo({ titulo: 'Segundo terminal SATCOM en el JFHQ', contexto: 'Un solo terminal es un punto único de fallo.', alternativas: 'Terminal de reserva sin instalar: tarda horas en entrar en servicio.', decision: 'Instalar un segundo terminal en espera activa.', consecuencias: 'Más peso, consumo y mantenimiento.', elementos: [p3[0]] }, cuenta)));
}

/* Presupuestos: uno dentro, uno excedido, uno con el riesgo aceptado y uno por revisar (el requisito cambió). Sin Requisitos no hay ninguno. */
async function sembrarPresupuestos(A, { requisitos, p3, cnx, cuenta, responsable }) {
  const M = A.modelo(), [alcance, latencia, retorno] = ['COM-L0-001', 'PL-L0-001', 'GNC-L0-002'].map(c => requisitos?.get('req:' + c)); if (![alcance, latencia, retorno].every(r => r?.limite)) return;
  const x = (elemento, cuota, estimacion, madurez) => ({ elemento, cuota, estimacion, madurez }), nuevo = (r, datos, Q = requisitos) => PT.editar(M, PT.nuevo(M, r, Q, cuenta), { notas: '', regla: 'Suma', ...datos }, cuenta);
  await A.guardarPresupuesto(nuevo(alcance, { nombre: 'Alcance del enlace con el LCC', regla: 'Peor caso', partidas: [x(cnx[0], '', '200', 'Calculado'), x(cnx[1], '', '40', 'Estimado')] }));
  await A.guardarPresupuesto(nuevo(retorno, { nombre: 'Aviso de retorno por SATCOM', partidas: [x(p3[0], '1', '0,8', 'Medido'), x(cnx[0], '1,5', '1,6', 'Calculado'), x(p3[1], '0,5', '0,7', 'Estimado')] }));
  const hf = nuevo(retorno, { nombre: 'Aviso de retorno por HF', partidas: [x(p3[2], '1', '1,2', 'Calculado'), x(cnx[1], '1,5', '2', 'Estimado')], notas: 'Camino de respaldo.' });
  await A.guardarPresupuesto(PT.aceptarRiesgo(M, hf, { requisitos, visto: PT.firma(hf, requisitos), motivo: 'Solo se usa si cae el SATCOM', encargado: 'Responsable de enlaces', fecha: '2027-12-31', cuenta: responsable }));
  const antes = { ...latencia, version: 'rev 0', limite: { ...latencia.limite, obj: 300 } };
  await A.guardarPresupuesto(nuevo(antes, { nombre: 'Latencia de vídeo hasta el LCC', partidas: [x(p3[0], '60', '45', 'Calculado'), x(cnx[0], '150', '130', 'Estimado'), x(p3[1], '30', '20', 'Medido')] }, new Map([[antes.ref, antes]])));
}

export async function sembrarDemo(io, P, usuarios) {
  const cuenta = usuarios?.[0]?.cuenta || 'DEMO\\ana';
  const A = await abrirModelo(io, P, { quien: () => cuenta, cliente: 'NAVEGADOR', sondeoMs: 3600000 });
  let capacidad;
  try {
    if (A.modelo().vistas.size || A.modelo().elementos.size) return false;   // idempotente: ya hay datos (aunque sea una siembra a medias)
    const { notacion, ilegible } = await leerAjustes(io, P); if (!notacion && !ilegible) await guardarAjustes(io, P, { notacion: 'uml' }, { por: cuenta });
    const idDe = new Map();
    for (const [codigo, nombre, descripcion, capaC3, padre] of C1) {
      const e = await A.crearElemento({ tipo: padre ? 'capacidad' : 'objetivo', codigo, nombre, descripcion, capaC3 });
      idDe.set(codigo, e.id);
    }
    for (const [codigo, , , , padre] of C1) if (padre) await A.crearRelacion({ tipo: 'descompone', de: idDe.get(padre), a: idDe.get(codigo) });
    capacidad = idDe.get('C1-1.2');
    const acts = [], srvs = [], recs = [];
    for (const [nombre, descripcion] of ACTIVIDADES) acts.push((await A.crearElemento({ tipo: 'actividad', codigo: 'L4-' + (acts.length + 1), nombre, descripcion })).id);
    for (const [nombre, capaC3, descripcion] of SERVICIOS) srvs.push((await A.crearElemento({ tipo: 'servicio', codigo: 'S1-' + (srvs.length + 1), nombre, descripcion, capaC3 })).id);
    for (const [tipo, nombre, capaC3, descripcion] of RECURSOS) recs.push((await A.crearElemento({ tipo, codigo: 'P1-' + (recs.length + 1), nombre, descripcion, capaC3 })).id);
    for (const a of acts) await A.crearRelacion({ tipo: 'contribuye', de: a, a: capacidad });
    for (let i = 0; i < 3; i++) { await A.crearRelacion({ tipo: 'soporta', de: srvs[i], a: acts[i] }); await A.crearRelacion({ tipo: 'implementa', de: recs[i], a: srvs[i] }); }
    /* L4-1, por función de recurso; L4-2, directa; L4-3, solo a través de su servicio. */
    const fun = (await A.crearElemento({ tipo: 'funcion', codigo: 'P4-1', nombre: 'Encaminar y entregar mensajes', descripcion: 'Función que ejecuta la pasarela.', atributos: { capaFuncion: 'Tecnología' } })).id;
    await A.crearRelacion({ tipo: 'ejecuta', de: recs[0], a: fun }); await A.crearRelacion({ tipo: 'realiza', de: fun, a: acts[0] }); await A.crearRelacion({ tipo: 'realiza', de: recs[1], a: acts[1] });
    const vista = async (codigoNaf, elementos, proposito, supuestos) => {
      const v = await A.crearVista({ codigoNaf, proposito }); await A.guardarVista({ ...v, elementos, supuestos, porUltimo: cuenta });
    };
    await vista('C1', [...idDe.values()], '¿Qué capacidades necesita la Fuerza Conjunta Desplegada para cumplir su misión y cómo se descomponen? Es el punto de partida al que se trazan las actividades (L4), los servicios (S1) y los recursos (P1).',
      'El nivel de mando es un JFHQ de nivel operacional, no táctico. Se usan tres niveles de descomposición; Fuegos, Protección de la Fuerza y CIMIC quedan fuera para acotar el ejemplo. C1-4 es una capacidad habilitadora para poder trazar después los servicios CIS.');
    await vista('L4', [...acts, capacidad], '¿Qué actividades lógicas contribuyen a la capacidad Mando y Control Conjunto (C1-1.2)?',
      'Solo se modelan tres actividades de ejemplo; la lista completa saldría del análisis de procesos del JFHQ.');
    await vista('L4-P4', [...acts, fun, ...recs], '¿Qué recursos realizan cada actividad, y con qué función?',
      'L4-2 la realiza la aplicación COP directamente, sin función todavía. L4-3 solo está cubierta a través de su servicio, que se ve en la pantalla Asignación.');
    /* Un tipo general con dos particulares: «especializa». */
    const ces = (await A.crearElemento({ tipo: 'servicio', codigo: 'S1-4', nombre: 'Servicio corporativo común (CES)', descripcion: 'Tipo general: lo común a los servicios CES. No soporta actividades por sí mismo.', capaC3: 'Core Enterprise Services' })).id;
    for (const i of [0, 2]) await A.crearRelacion({ tipo: 'especializa', de: srvs[i], a: ces });
    await vista('S1', [...srvs, ces], '¿Qué servicios CIS soportan las actividades de Mando y Control Conjunto?',
      'Los servicios se clasifican según la capa C3 indicada en cada uno; cada servicio concreto soporta una de las actividades de la L4. S1-1 y S1-3 son tipos de S1-4.');
    await vista('P1', recs, '¿Qué recursos implementan esos servicios?', 'Los recursos son genéricos: aún no se ha elegido producto ni plataforma concretos.');
    const nodos = [];
    for (const [codigo, nombre, atributos = {}] of NODOS) nodos.push((await A.crearElemento({ tipo: 'nodo', codigo, nombre, atributos })).id);
    const p3 = [];
    for (const [tipo, codigo, nombre, atributos = {}] of RECURSOS_P3) p3.push((await A.crearElemento({ tipo, codigo, nombre, capaC3: 'Communications Services', atributos })).id);
    for (const [n, k] of ASIGNA) await A.crearRelacion({ tipo: 'asigna', de: nodos[n], a: p3[k] });
    const cnx = [];
    for (const [codigo, nombre, de, a, atributos] of CONEXIONES) {
      const k = (await A.crearElemento({ tipo: 'conexion', codigo, nombre, atributos })).id; cnx.push(k);
      await A.crearRelacion({ tipo: 'conecta', de: p3[de], a: k }); await A.crearRelacion({ tipo: 'conecta', de: k, a: p3[a] });
    }
    for (const [codigo, nombre, de, a, atributos, rutas] of FLUJOS) {
      const { flujo } = await crearFlujo(A, { datos: { codigo, nombre, atributos: { sentido: 'unidireccional', escenario: ESC, horizonte: 'Actual y objetivo', ...atributos } }, emisor: nodos[de], receptor: nodos[a] });
      if (rutas.length) await asignarConexiones(A, flujo.id, rutas.map(i => cnx[i]));
    }
    await vista('L3', nodos, '¿Qué información intercambian el JFHQ y sus componentes durante la respuesta a crisis?',
      'IE-04 (órdenes al MCC) aún no tiene enlace asignado: el enlace naval es objetivo. IE-06 repite IE-02 a propósito, para ver la pestaña Calidad de Flujos. El MCC es externo y la J2 aún no está asignada a ningún recurso.');
    const ifs = await sembrarAcuerdos(A, { p3, cnx, cuenta, responsable: usuarios?.[2]?.cuenta || 'DEMO\\eva' });
    await vista('P3', [...p3, ...cnx, ...ifs], '¿Por qué enlaces físicos viajan los flujos de la L3?',
      'Las órdenes al LCC tienen dos rutas (SATCOM y HF). El enlace naval CNX-3 está previsto pero aún no transporta ningún flujo. El terminal SATCOM declara dos interfaces; la pantalla ICD enseña su documento y los contratos.');
    const quien = { requisitos: await leerRequisitos(io, P), p3, cnx, cuenta, responsable: usuarios?.[2]?.cuenta || 'DEMO\\eva' };
    await sembrarDecisiones(A, quien); await sembrarPresupuestos(A, quien);
  } finally { A.parar(); }
  /* Traza de C1-1.2 al requisito EPS-L1-001, solo si Requisitos ya lo ha sembrado (con su versión actual). */
  try {
    const obj = (await MOD.llamar('objetosTrazables', io, P)).requisitos?.find(o => o.ref === 'req:EPS-L1-001');
    if (obj) await crearTraza(io, P, { de: 'arq:' + capacidad, a: obj.ref, por: usuarios?.[0]?.nombre || cuenta, cuenta, perfil: 'arquitectura', motivo: 'Demo', versiones: { [obj.ref]: obj.version } });
  } catch (e) { console.error('Traza de la demo de Arquitectura:', e); }
  return true;
}
