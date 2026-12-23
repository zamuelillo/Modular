/* =====================================================================
   Vértice · Arquitectura — ASR (requisitos que condicionan la arquitectura) y ADR (decisiones), sin DOM.
   Son dos clases de documento de M.decisiones. «Por revisar» y «Sustituido» se calculan, nunca se guardan.
   - listaAsr, candidatos, listaAdr, adrsDe: lo que enseña la pantalla.
   - proponer, confirmar, descartar, aRevisionAdr, aceptar…: transiciones; devuelven el documento nuevo o lanzan el motivo.
     Los roles los comprueba quien llama.
   `requisitos` es Map<ref, { ref, titulo, texto, version, estado, tipoReq }>, o null si no se han podido leer.
   ===================================================================== */
import { porCodigo, etiqueta } from './flujos.js';
import { ahora, clone } from '../../../motor/util.js';

export const DRIVERS = ['Rendimiento', 'Fiabilidad', 'Seguridad', 'Cumplimiento', 'SWaP', 'Integración', 'Coste'];
/* Tipos de requisito que suelen condicionar la arquitectura. */
export const TIPOS_ASR = ['PRE', 'INT', 'SEG', 'NOR', 'RES', 'EYM'];
const PROPIO = 'No puedes decidir sobre un ASR que propusiste tú';
export const NO_LEIDOS = 'No se han podido leer los requisitos; vuelve a intentarlo';

export const codReq = ref => ref.slice(4);
/* Es también el nombre del fichero: sin «/» ni caracteres que Windows no admite. */
export const idAsr = ref => 'ASR.' + encodeURIComponent(codReq(ref)).replace(/\*/g, '%2A');
export const esAdr = d => d.clase === 'adr';
export const cerrado = d => esAdr(d) && ['Aceptado', 'Rechazado'].includes(d.estado);
const docs = M => [...(M.decisiones?.values() || [])];
const adrs = M => docs(M).filter(esAdr).sort((a, b) => porCodigo({ codigo: a.id }, { codigo: b.id }));
const exigir = motivo => { if (motivo) throw new Error(motivo); };
const conMotivo = m => exigir(String(m || '').trim() ? '' : 'Escribe el motivo');
const hecho = (d, que, por, motivo = '') => [...(d?.historial || []), { ts: ahora(), por, que, ...(motivo ? { motivo } : {}) }];

/* ---------- ASR ---------- */
const problemaReq = r => !r ? 'El requisito ya no existe' : r.estado === 'Rechazado' ? 'El requisito está rechazado' : '';
const revisarAsr = (a, requisitos) => {
  if (!requisitos || a.estado !== 'Confirmado') return '';
  const r = requisitos.get(a.requisito);
  return problemaReq(r) || (r.version !== a.version ? `El requisito ha cambiado (${a.version} → ${r.version})` : '');
};
/* Un «No es ASR» cuyo requisito ha cambiado se vuelve a valorar. */
const revalorar = (a, r) => a?.estado === 'No es ASR' && !problemaReq(r) && r.version !== a.version;

export function listaAsr(M, requisitos) {
  const vig = vigentes(M);
  return docs(M).filter(a => !esAdr(a) && a.estado !== 'Retirado' && !revalorar(a, requisitos?.get(a.requisito)))
    .map(asr => ({ id: asr.id, ref: asr.requisito, requisito: requisitos?.get(asr.requisito) || null, asr, estado: asr.estado, porRevisar: revisarAsr(asr, requisitos), adrs: vig.filter(d => d.asrs.includes(asr.requisito)).map(d => d.id) }))
    .sort((a, b) => porCodigo({ codigo: a.ref }, { codigo: b.ref }));
}
/* Requisitos vivos que conviene valorar; `trazados`: refs que ya trazan con algún elemento. */
export function candidatos(M, requisitos, trazados) {
  return [...(requisitos?.values() || [])].filter(r => !problemaReq(r)).flatMap(requisito => {
    const a = M.decisiones?.get(idAsr(requisito.ref));
    if (revalorar(a, requisito)) return [{ requisito, motivo: `No era ASR en la ${a.version} y ha cambiado` }];
    if (a && a.estado !== 'Retirado') return [];
    const motivo = trazados.has(requisito.ref) ? 'Traza con la arquitectura' : TIPOS_ASR.includes(requisito.tipoReq) ? `Tipo ${requisito.tipoReq}` : '';
    return motivo ? [{ requisito, motivo }] : [];
  }).sort((a, b) => porCodigo({ codigo: a.requisito.ref }, { codigo: b.requisito.ref }));
}

const asrBase = (previo, requisito) => previo || { id: idAsr(requisito.ref), clase: 'asr', requisito: requisito.ref, driver: '', motivo: '', historial: [], rev: 0 };
export function proponer(previo, { requisito, driver, motivo }, cuenta) {
  exigir(problemaReq(requisito) || (!DRIVERS.includes(driver) ? 'Elige el driver' : !String(motivo || '').trim() ? 'Escribe por qué condiciona la arquitectura' : ''));
  return { ...asrBase(previo, requisito), driver, motivo, estado: 'Propuesto', version: null, propuestoPor: cuenta, historial: hecho(previo, 'Propuesto', cuenta) };
}
/* Lo que se confirma: se compara con lo que había en pantalla. */
export const firmaAsr = (a, r) => JSON.stringify([a.driver, a.motivo, a.estado, r?.version]);
export function confirmar(a, { requisito, visto, cuenta }) {
  exigir(a.estado === 'Confirmado' ? (a.version === requisito?.version ? 'Ese ASR ya está confirmado' : '') : a.estado !== 'Propuesto' ? 'Primero hay que proponerlo' : '');
  exigir(problemaReq(requisito) || (firmaAsr(a, requisito) !== visto ? 'El requisito o la propuesta ha cambiado mientras lo leías: revísalo y vuelve a confirmar' : ''));
  exigir(a.propuestoPor === cuenta ? PROPIO : '');
  return { ...a, estado: 'Confirmado', version: requisito.version, historial: hecho(a, 'Confirmado', cuenta, requisito.version) };
}
export function descartar(previo, { requisito, motivo, cuenta }) {
  conMotivo(motivo); exigir(previo?.estado === 'Propuesto' && previo.propuestoPor === cuenta ? PROPIO : '');
  return { ...asrBase(previo, requisito), estado: 'No es ASR', version: requisito?.version || null, historial: hecho(previo, 'No es ASR', cuenta, motivo) };
}
export function retirarAsr(a, cuenta) {
  exigir(a.estado === 'Propuesto' ? '' : 'Solo se retira una propuesta sin decidir');
  return { ...a, estado: 'Retirado', historial: hecho(a, 'Retirado', cuenta) };
}

/* ---------- ADR ---------- */
const CAMPOS = ['titulo', 'contexto', 'alternativas', 'decision', 'consecuencias', 'riesgos', 'asrs', 'elementos'];
const OBLIGATORIOS = { titulo: 'el título', contexto: 'el contexto', alternativas: 'las alternativas descartadas', decision: 'la decisión', consecuencias: 'las consecuencias' };
const datosDe = d => clone(Object.fromEntries(CAMPOS.filter(k => d[k] !== undefined).map(k => [k, d[k]])));
/* El contenido que se acepta y que ya no cambia. */
export const firmaAdr = d => JSON.stringify([...CAMPOS.map(k => d[k]), d.sustituye]);

/* Map<id sustituido, id del ADR aceptado que lo sustituye>. */
const sustituciones = M => new Map(adrs(M).filter(d => d.estado === 'Aceptado' && d.sustituye).map(d => [d.sustituye, d.id]).reverse());
function vigentes(M) { const S = sustituciones(M); return adrs(M).filter(d => d.estado === 'Aceptado' && !S.has(d.id)); }
/* Recursos que un ADR vigente justifica aunque no tengan asignación lógica. */
export const gobernados = M => new Set(vigentes(M).flatMap(d => d.elementos));

/* Motivo por el que un ASR no respalda un ADR, o ''. */
function problemaAsr(M, ref, requisitos) {
  const a = M.decisiones.get(idAsr(ref)), cod = codReq(ref);
  if (a?.estado !== 'Confirmado') return `${cod} no es un ASR confirmado`;
  const r = revisarAsr(a, requisitos); return r && `${cod}: ${r}`;
}
const revisarAdr = (M, d, requisitos) => !requisitos ? [] : d.asrs.map(ref => problemaAsr(M, ref, requisitos)
  || (M.decisiones.get(idAsr(ref)).version !== d.base[ref] ? `${codReq(ref)} ha cambiado desde que se aceptó (${d.base[ref]} → ${M.decisiones.get(idAsr(ref)).version})` : '')).filter(Boolean);

/* Al sustituir: los elementos del nuevo, los del antiguo y los que el antiguo dejó sin revisar. */
function pendientes(M, adr) {
  const cadena = []; for (let d = adr; d?.sustituye && !cadena.includes(d); d = M.decisiones.get(d.sustituye)) cadena.unshift(d);
  let quedan = new Set();
  for (const d of cadena) quedan = new Set([...quedan, ...(M.decisiones.get(d.sustituye)?.elementos || []), ...d.elementos].filter(id => !d.revisados.includes(id)));
  return [...quedan].filter(id => M.elementos.has(id) && M.elementos.get(id).estado !== 'Retirado').sort((a, b) => porCodigo(M.elementos.get(a), M.elementos.get(b)));
}

export function listaAdr(M, requisitos) {
  const S = sustituciones(M);
  return adrs(M).map(adr => {
    const sustituidoPor = S.get(adr.id) || null, vigente = adr.estado === 'Aceptado' && !sustituidoPor;
    return { id: adr.id, adr, estado: sustituidoPor ? 'Sustituido' : adr.estado, sustituidoPor, porRevisar: vigente ? revisarAdr(M, adr, requisitos) : [], elementosPorRevisar: vigente ? pendientes(M, adr) : [] };
  });
}
/* Los que salen con unas vistas: los que gobiernan algo de ellas y los que no gobiernan nada; sin rechazados. */
export function adrsDeVistas(M, vistaIds) {
  const en = new Set(vistaIds.flatMap(id => M.vistas.get(id)?.elementos || []));
  return adrs(M).filter(d => d.estado !== 'Rechazado' && (d.elementos.some(id => en.has(id)) || !d.elementos.some(id => M.elementos.has(id)))).map(d => d.id);
}
/* Estado de una fila de listaAsr o listaAdr para un documento: sin requisitos leídos no se sabe si lo confirmado sigue al día. */
export const estadoEscrito = (f, requisitos) => f.estado + (f.porRevisar.length || f.elementosPorRevisar?.length ? ' · por revisar'
  : !requisitos && (f.estado === 'Confirmado' || (f.estado === 'Aceptado' && f.adr.asrs.length)) ? ' · sin comprobar' : '');
/* ADR vigentes que gobiernan un elemento, y los que obligan a revisarlo aunque ya no lo gobiernen. */
export const adrsDe = (M, elementoId) => vigentes(M).map(d => ({ id: d.id, titulo: d.titulo, gobierna: d.elementos.includes(elementoId), porRevisar: pendientes(M, d).includes(elementoId) })).filter(d => d.gobierna || d.porRevisar);

export const adrNuevo = (datos, cuenta) => ({ clase: 'adr', titulo: '', contexto: '', alternativas: '', decision: '', consecuencias: '', riesgos: '', asrs: [], elementos: [], ...datosDe(datos), sustituye: null, estado: 'Propuesto', vistoBueno: null, porUltimo: cuenta, base: {}, revisados: [], historial: hecho(null, 'Creado', cuenta) });
const abierto = d => exigir(d.estado === 'Aceptado' ? 'Un ADR aceptado no se edita: sustitúyelo por otro' : d.estado === 'Rechazado' ? 'Un ADR rechazado no se edita' : '');
export function editarAdr(d, datos, cuenta) { abierto(d); return { ...d, ...datosDe(datos), estado: 'Propuesto', vistoBueno: null, porUltimo: cuenta }; }
const completo = d => { const falta = Object.keys(OBLIGATORIOS).filter(k => !String(d[k] || '').trim()).map(k => OBLIGATORIOS[k]); exigir(falta.length ? `Falta ${falta.join(', ')}` : ''); };
export function aRevisionAdr(d, cuenta) {
  abierto(d); exigir(d.estado === 'En revisión' ? 'Ya está en revisión' : ''); completo(d);
  return { ...d, estado: 'En revisión', vistoBueno: null, porUltimo: cuenta, historial: hecho(d, 'En revisión', cuenta) };
}
const enRevision = d => exigir(d.estado === 'En revisión' ? '' : 'Primero debe estar en revisión');
export function vistoBuenoAdr(d, cuenta) { enRevision(d); return { ...d, vistoBueno: { por: cuenta, ts: ahora() }, historial: hecho(d, 'Visto bueno', cuenta) }; }

/* Revisión de cada ASR sobre la que se decide; lanza si alguno no está al día. */
function baseAsrs(M, d, requisitos) {
  if (!d.asrs.length) return {};
  exigir(requisitos ? '' : NO_LEIDOS); d.asrs.forEach(ref => exigir(problemaAsr(M, ref, requisitos)));
  return Object.fromEntries(d.asrs.map(ref => [ref, M.decisiones.get(idAsr(ref)).version]));
}
const sinSustituto = (M, id) => { const otro = sustituciones(M).get(id); exigir(otro ? `${id} ya no está vigente: ya lo sustituye ${otro}` : ''); };
/* `visto`: firma del texto que el responsable tenía en pantalla. */
export function aceptar(M, d, { cuenta, visto, requisitos }) {
  enRevision(d); completo(d);
  exigir(d.porUltimo === cuenta ? 'No puedes aceptar un ADR que editaste por último' : firmaAdr(d) !== visto ? 'El ADR ha cambiado mientras lo leías: revísalo y vuelve a aceptarlo' : '');
  if (d.sustituye) sinSustituto(M, d.sustituye);
  return { ...d, estado: 'Aceptado', base: baseAsrs(M, d, requisitos), historial: hecho(d, 'Aceptado', cuenta) };
}
export function rechazar(d, { motivo, cuenta }) {
  exigir(cerrado(d) ? 'Solo se rechaza un ADR sin decidir' : ''); conMotivo(motivo);
  return { ...d, estado: 'Rechazado', historial: hecho(d, 'Rechazado', cuenta, motivo) };
}
export function sustituir(M, d, cuenta) {
  exigir(d.estado === 'Aceptado' ? '' : 'Solo se sustituye un ADR aceptado'); sinSustituto(M, d.id);
  return { ...adrNuevo(d, cuenta), sustituye: d.id };
}
export function sigueValiendo(M, d, { motivo, cuenta, requisitos }) {
  exigir(requisitos ? '' : NO_LEIDOS); exigir(d.estado === 'Aceptado' && revisarAdr(M, d, requisitos).length ? '' : 'No está por revisar'); sinSustituto(M, d.id);
  const base = baseAsrs(M, d, requisitos); conMotivo(motivo);
  return { ...d, base, historial: hecho(d, 'Sigue valiendo', cuenta, motivo) };
}
export function elementoRevisado(M, d, id, cuenta) {
  exigir(d.estado === 'Aceptado' && pendientes(M, d).includes(id) ? '' : 'Ese elemento ya está revisado');
  return { ...d, revisados: [...d.revisados, id], historial: hecho(d, 'Elemento revisado', cuenta, etiqueta(M.elementos.get(id))) };
}

/* ---------- Avisos (ninguno bloquea) ---------- */
export function avisosDecisiones(M, requisitos) {
  const out = [], poner = (regla, elemento, texto) => out.push({ regla, elemento, texto, nivel: 'aviso' });
  const repartidos = new Set([...(M.presupuestos?.values() || [])].filter(p => p.estado !== 'Retirado' && p.partidas.length).map(p => p.requisito));
  for (const f of listaAsr(M, requisitos)) {
    if (f.porRevisar) poner('asr-por-revisar', f.id, `El ASR ${codReq(f.ref)} está por revisar. ${f.porRevisar}.`);
    if (f.estado === 'Confirmado' && !f.adrs.length && !repartidos.has(f.ref)) poner('asr-sin-adr', f.id, `El ASR ${codReq(f.ref)} no tiene ningún ADR aceptado ni presupuesto que lo resuelva.`);
  }
  for (const f of listaAdr(M, requisitos)) {
    if (f.porRevisar.length) poner('adr-por-revisar', f.id, `${f.id} «${f.adr.titulo}» está por revisar. ${f.porRevisar.join('. ')}.`);
    for (const id of f.elementosPorRevisar) poner('elemento-por-revisar', id, `${etiqueta(M.elementos.get(id))} está por revisar: ${f.id} sustituye a ${f.adr.sustituye}.`);
  }
  return out;
}
