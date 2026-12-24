/* =====================================================================
   Vértice · Arquitectura — perfiles de rigor, sin DOM: qué avisos bloquean con cada perfil, a qué vistas tocan y si se
   puede cerrar la línea base. Lo usan la aprobación de vistas, el cierre, la pantalla «¿Listo?» y el documento PDF.
   ===================================================================== */
import { PERFILES } from './ajustes.js';
import { idAsr, esAdr } from './decisiones.js';
import { idExcepcion, estadoExcepcion } from './excepciones.js';

export const BLOQUES = ['Modelo', 'Trazabilidad', 'Asignación', 'Contratos', 'Decisiones', 'Presupuestos'];
/* Desde qué perfil bloquea cada regla. Los errores («Siempre») y los presupuestos (tienen «Aceptar el riesgo») no se eximen. */
const FILAS = [
  ['Siempre', 'Modelo', 'relacion-no-permitida nodo-aislado flujo-sin-dueno flujo-duplicado flujo-contradictorio horizonte-incoherente conexion-mal-formada especializa-en-circulo'],
  ['Estándar', 'Trazabilidad', 'capacidad-sin-requisito servicio-sin-requisito'],
  ['Estándar', 'Asignación', 'actividad-sin-recurso nodo-sin-recurso'],
  ['Estándar', 'Contratos', 'frontera-sin-contrato'],
  ['Estándar', 'Presupuestos', 'presupuesto-excedido riesgo-vencido'],
  ['Estricto', 'Trazabilidad', 'actividad-sin-capacidad'],
  ['Estricto', 'Asignación', 'recurso-sin-servicio funcion-incompleta flujo-no-llega'],
  ['Estricto', 'Contratos', 'acuerdo-con-cambios acuerdo-suelto acuerdo-sin-aprobar frontera-sin-definir componente-sin-icd externo-sin-referencia'],
  ['Estricto', 'Decisiones', 'asr-sin-adr asr-por-revisar adr-por-revisar elemento-por-revisar'],
  ['Estricto', 'Presupuestos', 'presupuesto-por-revisar presupuesto-incompleto presupuesto-repartido-de-mas partida-sin-elemento partida-supera-cuota'],
  ['Nunca', 'Modelo', 'sin-capa-c3 codigo-duplicado enlace-directo relacion-sin-simbolo'],
  ['Nunca', 'Asignación', 'servicio-sin-actividad realizacion-directa'],
  ['Nunca', 'Contratos', 'conexion-sin-interfaz interfaz-sin-componente'],
];
export const REGLAS = Object.fromEntries(FILAS.flatMap(([desde, bloque, reglas]) => reglas.split(' ').map(r => [r, { desde, bloque, eximible: !['Siempre', 'Nunca'].includes(desde) && bloque !== 'Presupuestos' }])));
/* Una regla nueva sin clasificar bloquea: mejor que sobre a que falte. */
const reglaDe = r => REGLAS[r] || { desde: 'Siempre', bloque: 'Modelo', eximible: false };

export function bloquea(perfil, regla) {
  const { desde } = reglaDe(regla);
  return desde === 'Siempre' || desde !== 'Nunca' && PERFILES.indexOf(perfil) >= PERFILES.indexOf(desde);
}

/* Map<vista, Set<id>>: sus elementos, los flujos de sus nodos y las relaciones entre ellos (como al congelarla, ver foto en
   lineas-base.js), y los ASR, ADR y presupuestos de esos elementos. `reqs`: Map<elemento, { refs }>. */
export function ambitos(M, reqs) {
  const flujos = [], rels = [...M.relaciones.values()];
  for (const r of rels) if (r.tipo === 'emite') flujos.push([r.de, r.a]); else if (r.tipo === 'recibe') flujos.push([r.a, r.de]);
  const adrs = [...(M.decisiones?.values() || [])].filter(esAdr), ptos = [...(M.presupuestos?.values() || [])];
  return new Map([...M.vistas.values()].filter(v => v.estado !== 'Retirado').map(v => {
    const en = new Set((v.elementos || []).filter(id => M.elementos.has(id)));
    for (const [nodo, f] of flujos.filter(([nodo]) => en.has(nodo))) if (M.elementos.get(f)?.tipo === 'informacion') en.add(f);
    const suyas = rels.filter(r => en.has(r.de) && en.has(r.a)).map(r => r.id), asrs = [...en].flatMap(id => (reqs?.get(id)?.refs || []).map(idAsr));
    const docs = [...adrs.filter(d => d.elementos?.some(id => en.has(id))), ...ptos.filter(p => p.partidas?.some(x => en.has(x.elemento)))].map(d => d.id);
    return [v.id, new Set([...en, ...suyas, ...asrs, ...docs])];
  }));
}

/* `avisos`: los de validar(); `sinLeer`: lo que no se ha podido leer ('ajustes', 'requisitos', 'trazas'). */
export function informe(M, { avisos, perfil, reqs, hoy, sinLeer = [] }) {
  const A = ambitos(M, reqs), vivas = [...M.vistas.values()].filter(v => v.estado !== 'Retirado'), aprobadas = new Set(vivas.filter(v => v.estado === 'Aprobado').map(v => v.id));
  const grupos = new Map(); for (const a of avisos) { const k = idExcepcion(a.regla, a.elemento); grupos.set(k, [...(grupos.get(k) || []), a]); }
  const out = { perfil, sinLeer: sinLeer.filter(x => x === 'ajustes' || perfil !== PERFILES[0]), bloqueos: [], eximidos: [], avisos: [], fuera: [],
    vistas: { aprobadas: aprobadas.size, total: vivas.length, fuera: vivas.filter(v => !aprobadas.has(v.id)).map(v => ({ id: v.id, codigoNaf: v.codigoNaf, nombre: v.nombre || '', estado: v.estado || 'Propuesto' })) } };
  for (const a of avisos) {
    const { bloque, eximible } = reglaDe(a.regla), suyos = [a.elemento, ...(a.relacionados || [])], vistas = [...A].filter(([, en]) => suyos.some(id => en.has(id))).map(([id]) => id);
    const fila = { regla: a.regla, elemento: a.elemento, texto: a.texto, bloque, eximible, vistas };
    if (!bloquea(perfil, a.regla)) { out.avisos.push(fila); continue; }
    const k = idExcepcion(a.regla, a.elemento), x = eximible && M.excepciones?.get(k), estado = x && estadoExcepcion(x, grupos.get(k), hoy);
    if (estado === 'Vigente') { out.eximidos.push({ ...fila, excepcion: x }); continue; }
    if (x && estado !== 'Retirada') fila.caducada = estado;
    /* Sin vista: un ASR, ADR, presupuesto o acuerdo suelto es del proyecto y cuenta; un elemento sin dibujar, no. */
    const suelto = !vistas.length && (a.regla.startsWith('acuerdo-') || !M.elementos.has(a.elemento) && !M.relaciones.has(a.elemento));
    (suelto || vistas.some(id => aprobadas.has(id)) ? out.bloqueos : out.fuera).push(fila);
  }
  out.noPasarian = [...aprobadas].filter(id => bloqueosDeVista(out, id).length);
  out.estado = out.sinLeer.length ? 'SIN COMPROBAR' : out.bloqueos.length || !aprobadas.size ? 'NO LISTO' : 'LISTO';
  return out;
}
export const bloqueosDeVista = (inf, vista) => [...inf.bloqueos, ...inf.fuera].filter(f => f.vistas.includes(vista));

/* Por qué no se puede, en una frase, con los primeros motivos. */
export function porQueNo({ sinLeer = [], bloqueos = [] }, filas = bloqueos) {
  if (sinLeer.length) return `No se han podido leer: ${sinLeer.join(', ')}. Vuelve a intentarlo`;
  return `${filas.length} bloqueo${filas.length === 1 ? '' : 's'}. ${filas.slice(0, 3).map(f => f.texto).join(' ')}${filas.length > 3 ? ' (ver «¿Listo?»)' : ''}`;
}
