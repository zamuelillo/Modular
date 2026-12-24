/* =====================================================================
   Vértice · Arquitectura — notación UML, sin DOM: estereotipo de cada tipo y línea de cada relación, según
   UAFML 1.2 (OMG formal/22-07-05); y qué relaciones se quedan sin símbolo propio en cada notación.
   ===================================================================== */
import { relacionArchimate, especialidad, conSimboloArchimate } from './archimate.js';

const ESTEREOTIPO = {
  objetivo: 'EnterpriseGoal', capacidad: 'Capability', fase: 'ActualEnterprisePhase', servicio: 'Service', interfaz: 'ServiceInterface',
  nodo: 'OperationalPerformer', actividad: 'OperationalActivity', informacion: 'OperationalExchange', recurso: 'ResourceArtifact',
  plataforma: 'ResourceArtifact', software: 'Software', rol: 'Post', conexion: 'ResourceConnector', funcion: 'Function', interfazRecurso: 'ResourcePort', estandar: 'Standard',
};
export const estereotipo = e => e?.tipo === 'estandar' && e.atributos?.clase === 'Protocolo' ? 'Protocol' : ESTEREOTIPO[e?.tipo] || null;

/* { clase, etiqueta }; con `alReves` la punta va en `de`: en UAF es el recurso quien implementa al nodo. */
const LINEA = {
  descompone: ['composicion'], ofrece: ['composicion'], especializa: ['generalizacion'], implementa: ['realizacion'],
  depende: ['dependencia'], contribuye: ['dependencia', '«MapsToCapability»'], soporta: ['dependencia', '«Supports»'], ejecuta: ['dependencia', '«IsCapableToPerform»'],
  realiza: ['dependencia', '«Implements»'], asigna: ['dependencia', '«Implements»', true], cumple: ['dependencia', 'conformsTo'],
};
/* UAF solo deja que una función implemente una actividad, y no relaciona un objetivo con sus capacidades. */
const generica = (r, de, a) => r.tipo === 'realiza' && de?.tipo !== 'funcion' || r.tipo === 'descompone' && de?.tipo !== a?.tipo;

export function relacionUml(r, M) {
  const [clase, etiqueta = '', alReves = false] = generica(r, M.elementos.get(r.de), M.elementos.get(r.a)) ? ['dependencia'] : LINEA[r.tipo] || ['asociacion'];
  return { clase, etiqueta, alReves };
}

/* null si la relación tiene símbolo propio en la notación (o su forma normal ya es la genérica); si no, sus dos tipos en ella. */
export function sinSimbolo(r, M, notacion) {
  const de = M.elementos.get(r.de), a = M.elementos.get(r.a);
  if (notacion === 'uml') return generica(r, de, a) ? { de: `«${estereotipo(de)}»`, a: `«${estereotipo(a)}»` } : null;
  if (notacion === 'archimate') return conSimboloArchimate(r.tipo) && relacionArchimate(r, M) === 'Association' ? { de: especialidad(de), a: especialidad(a) } : null;
  return null;
}
