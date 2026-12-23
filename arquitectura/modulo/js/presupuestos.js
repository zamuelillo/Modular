/* =====================================================================
   Vértice · Arquitectura — presupuestos técnicos: el límite de un ASR repartido entre equipos y enlaces, sin DOM.
   Un documento por presupuesto en M.presupuestos. Total, margen, estado y «por revisar» se calculan, nunca se guardan.
   El límite se lee siempre del requisito; los SWaP no llegan aquí: los reparte Configuración (ver limitesDe en trazas.js).
   Las transiciones devuelven el documento nuevo o lanzan el motivo. Los roles los comprueba quien llama.
   `requisitos` es el Map de leerRequisitos (trazas.js), o null si no se han podido leer.
   ===================================================================== */
import { porCodigo, etiqueta } from './flujos.js';
import { listaAsr, codReq, NO_LEIDOS } from './decisiones.js';
import { num, MADUREZ, REDACCION_DEF } from '../../requisitos/js/publico.js';
import { ahora, igual } from '../../../motor/util.js';

export { MADUREZ };
export const REGLAS = ['Suma', 'Producto', 'Peor caso'];
export const TIPOS_PARTIDA = ['recurso', 'software', 'plataforma', 'conexion'];
const exigir = motivo => { if (motivo) throw new Error(motivo); };
/* Quita el error de coma flotante sin perder los nueves de una disponibilidad. */
const red = x => Number(x.toPrecision(12));
const resta = (a, b) => Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b)) ? 0 : red(a - b);
const FORMATO = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 9 });
export const cifra = x => Number.isFinite(x) ? FORMATO.format(Number(x.toPrecision(9))) : '—';
export const textoLimite = l => `${l.dir === '<=' ? '≤' : '≥'} ${cifra(l.obj)}${l.unidad ? ' ' + l.unidad : ''}`;
const hecho = (p, que, por, motivo = '') => [...(p?.historial || []), { ts: ahora(), por, que, ...(motivo ? { motivo } : {}) }];
const abiertos = M => [...(M.presupuestos?.values() || [])].filter(p => p.estado !== 'Retirado');

/* ---------- Cálculo ---------- */
export function calcular(p, limite, crecimiento = REDACCION_DEF.crecimiento) {
  const max = limite.dir === '<=', producto = p.regla === 'Producto', cien = producto && limite.unidad === '%' ? 100 : 1;
  const filas = p.partidas.map(x => {
    const cuota = num(x.cuota), est = num(x.estimacion), g = producto ? 0 : (crecimiento[x.madurez] ?? 0) / 100, previsto = red(isNaN(est) ? cuota : est * (max ? 1 + g : 1 - g));
    return { ...x, previsto, superaCuota: !isNaN(est) && !isNaN(cuota) && (max ? previsto > cuota : previsto < cuota) };
  });
  const v = filas.map(f => f.previsto).filter(x => !isNaN(x)), completo = !!v.length && v.length === filas.length;
  const total = !v.length ? NaN : red(p.regla === 'Suma' ? v.reduce((a, b) => a + b, 0) : producto ? v.reduce((a, b) => a * b / cien, cien) : v.reduce((a, b) => max ? Math.max(a, b) : Math.min(a, b)));
  const margen = max ? resta(limite.obj, total) : resta(total, limite.obj);
  return { filas, total, margen, pct: limite.obj ? margen / limite.obj * 100 : NaN, completo, cumple: completo && margen >= 0,
    sinRepartir: p.regla === 'Suma' && max ? resta(limite.obj, filas.reduce((a, f) => a + (num(f.cuota) || 0), 0)) : null };
}

/* La aceptación vale mientras no cambien el límite ni la regla y el total no empeore. */
const riesgoVigente = (p, l, c) => { const r = p.riesgo; return !!r && r.dir === l.dir && r.obj === l.obj && r.unidad === l.unidad && r.regla === p.regla && (l.dir === '<=' ? c.total <= r.total : c.total >= r.total); };
const estadoDe = (p, l, c) => !c.completo ? 'Incompleto' : c.cumple ? 'Dentro' : riesgoVigente(p, l, c) ? 'Riesgo aceptado' : 'Excedido';

function motivoRevision(p, requisitos, asrs) {
  if (!requisitos) return '';
  const r = requisitos.get(p.requisito), b = p.base;
  if (!r) return 'El requisito ya no existe';
  if (r.estado === 'Rechazado') return 'El requisito está rechazado';
  if (!r.limite) return r.enConfiguracion ? 'Ahora se reparte en Configuración' : 'El requisito ya no tiene un límite que se reparta aquí';
  if (textoLimite(r.limite) !== textoLimite(b)) return `El límite ha cambiado (${textoLimite(b)} → ${textoLimite(r.limite)})`;
  if (r.version !== b.version) return `El requisito ha cambiado (${b.version} → ${r.version})`;
  return ['Propuesto', 'Confirmado'].includes(asrs.get(p.requisito)?.estado) ? '' : `${codReq(p.requisito)} ya no es un ASR`;
}
const filaDe = (p, requisitos, asrs) => {
  const requisito = requisitos?.get(p.requisito) || null, limite = requisito?.limite || p.base, calculo = calcular(p, limite, requisito?.crecimiento);
  return { id: p.id, p, requisito, limite, calculo, estado: estadoDe(p, limite, calculo), porRevisar: motivoRevision(p, requisitos, asrs) };
};
const mapaAsr = (M, requisitos) => new Map(listaAsr(M, requisitos).map(a => [a.ref, a]));

export function listaPresupuestos(M, requisitos) {
  const asrs = mapaAsr(M, requisitos);
  return abiertos(M).map(p => filaDe(p, requisitos, asrs)).sort((a, b) => porCodigo({ codigo: a.id }, { codigo: b.id }));
}
export const estadoEscrito = (f, requisitos) => f.estado + (f.porRevisar ? ' · por revisar' : requisitos ? '' : ' · sin comprobar');
/* Presupuestos con partida de un elemento, con su partida ya calculada. */
export const presupuestosDe = (M, elementoId, requisitos) => abiertos(M).some(p => p.partidas.some(x => x.elemento === elementoId))
  ? listaPresupuestos(M, requisitos).flatMap(f => f.calculo.filas.filter(x => x.elemento === elementoId).map(partida => ({ ...f, partida }))) : [];
export const presupuestosDeAsr = (M, ref, requisitos) => listaPresupuestos(M, requisitos).filter(f => f.p.requisito === ref);

/* Resultado ya calculado de los que tocan esas vistas (null = todos): lo que congela una línea base y la única entrada de las salidas.
   El modelo de una línea base (modeloDe) trae sus fotos en `fotos`. */
export function fotoPresupuestos(M, vistaIds, requisitos) {
  const en = vistaIds && new Set(vistaIds.flatMap(id => M.vistas.get(id)?.elementos || [])), toca = f => !en || f.partidas.some(x => en.has(x.elemento)), n = x => Number.isFinite(x) ? x : null;
  if (M.fotos) return M.fotos.filter(toca);
  return listaPresupuestos(M, requisitos).map(f => ({ id: f.id, nombre: f.p.nombre, requisito: codReq(f.p.requisito), version: f.requisito?.version || f.p.base.version, limite: { dir: f.limite.dir, obj: f.limite.obj, unidad: f.limite.unidad }, regla: f.p.regla, notas: f.p.notas,
    partidas: f.calculo.filas.map(x => { const e = M.elementos.get(x.elemento); return { elemento: x.elemento, codigo: e?.codigo || x.elemento, nombre: e?.nombre || '(ya no está en el modelo)', cuota: x.cuota, estimacion: x.estimacion, madurez: x.madurez, previsto: n(x.previsto), superaCuota: x.superaCuota }; }),
    total: n(f.calculo.total), margen: n(f.calculo.margen), pct: n(f.calculo.pct), estado: estadoEscrito(f, requisitos), porRevisar: f.porRevisar,
    riesgo: f.estado === 'Riesgo aceptado' ? { por: f.p.riesgo.por, motivo: f.p.riesgo.motivo, encargado: f.p.riesgo.encargado, fecha: f.p.riesgo.fecha } : null })).filter(toca);
}

/* ---------- Transiciones ---------- */
/* Requisito y su ASR al día; lanza el motivo si no. */
function baseDe(M, ref, requisitos) {
  exigir(requisitos ? '' : NO_LEIDOS);
  const r = requisitos.get(ref), a = mapaAsr(M, requisitos).get(ref);
  exigir(!r ? 'El requisito ya no existe' : !['Propuesto', 'Confirmado'].includes(a?.estado) ? `${codReq(ref)} no es un ASR` : a.porRevisar ? `Primero hay que volver a confirmar el ASR ${codReq(ref)}` : !r.limite ? `${codReq(ref)} no tiene un límite numérico que se reparta aquí` : '');
  const { dir, obj, unidad } = r.limite; return { version: r.version, dir, obj, unidad };
}
export const nuevo = (M, requisito, requisitos, cuenta) => ({ nombre: requisito.limite?.nombre || requisito.titulo, requisito: requisito.ref, regla: REGLAS[0], notas: '', partidas: [], base: baseDe(M, requisito.ref, requisitos), riesgo: null, estado: 'Abierto', porUltimo: cuenta, historial: hecho(null, 'Creado', cuenta), rev: 0 });

function diferencias(M, a, b) {
  const nom = id => M.elementos.get(id) ? etiqueta(M.elementos.get(id)) : id, A = new Map(a.partidas.map(x => [x.elemento, x])), B = new Map(b.partidas.map(x => [x.elemento, x])), out = [];
  for (const [k, t] of [['nombre', 'nombre'], ['regla', 'regla']]) if (a[k] !== b[k]) out.push(`${t} ${a[k]} → ${b[k]}`);
  if (a.notas !== b.notas) out.push('notas');
  for (const [id, x] of B) {
    const y = A.get(id); if (!y) { out.push(`añade ${nom(id)}`); continue; }
    const c = [['cuota', 'cuota'], ['estimacion', 'estimación'], ['madurez', 'madurez']].filter(([k]) => x[k] !== y[k]).map(([k, t]) => `${t} ${y[k] || '—'} → ${x[k] || '—'}`);
    if (c.length) out.push(`${nom(id)}: ${c.join(', ')}`);
  }
  for (const id of A.keys()) if (!B.has(id)) out.push(`quita ${nom(id)}`);
  return out.join('; ') || 'orden de las partidas';
}
export function editar(M, p, { nombre, regla, notas = '', partidas }, cuenta) {
  exigir(p.estado === 'Retirado' ? 'El presupuesto está retirado' : !String(nombre || '').trim() ? 'Escribe el nombre' : !REGLAS.includes(regla) ? 'Elige la regla de cálculo' : '');
  const ps = partidas.map(x => ({ elemento: x.elemento, cuota: String(x.cuota ?? '').trim(), estimacion: String(x.estimacion ?? '').trim(), madurez: MADUREZ.includes(x.madurez) ? x.madurez : MADUREZ[0] })), vistos = new Set();
  for (const x of ps) {
    exigir(!x.elemento ? 'Elige el elemento de cada partida' : vistos.has(x.elemento) ? 'Hay un elemento repetido' : ''); vistos.add(x.elemento);
    for (const v of [x.cuota, x.estimacion]) exigir(v !== '' && !(Number.isFinite(num(v)) && num(v) >= 0) ? `«${v}» no es un número válido: escribe un número de cero en adelante` : '');
  }
  const q = { ...p, nombre: nombre.trim(), regla, notas: String(notas).trim(), partidas: ps };
  if (p.id && igual([p.nombre, p.regla, p.notas, p.partidas], [q.nombre, q.regla, q.notas, q.partidas])) return p;
  return { ...q, porUltimo: cuenta, historial: p.id ? hecho(p, 'Editado', cuenta, diferencias(M, p, q)) : p.historial };
}
export function retirar(p, cuenta) { exigir(p.estado === 'Retirado' ? 'Ya está retirado' : ''); return { ...p, estado: 'Retirado', historial: hecho(p, 'Retirado', cuenta) }; }
export function repasado(M, p, { requisitos, cuenta }) {
  exigir(requisitos ? '' : NO_LEIDOS); exigir(motivoRevision(p, requisitos, mapaAsr(M, requisitos)) ? '' : 'No está por revisar');
  const base = baseDe(M, p.requisito, requisitos); return { ...p, base, historial: hecho(p, 'Repasado', cuenta, `${textoLimite(p.base)} (${p.base.version}) → ${textoLimite(base)} (${base.version})`) };
}
/* Lo que el responsable tenía en pantalla: partidas, límite y crecimiento. */
export const firma = (p, requisitos) => { const r = requisitos?.get(p.requisito); return JSON.stringify([p.regla, p.partidas, r?.limite || p.base, r?.crecimiento]); };
/* Un riesgo aceptado cuya fecha de revisión ya pasó: hay que volver a decidir. */
export const riesgoVencido = (f, hoy = ahora().slice(0, 10)) => f.estado === 'Riesgo aceptado' && f.p.riesgo.fecha < hoy;
export function aceptarRiesgo(M, p, { requisitos, visto, motivo, encargado, fecha, cuenta, hoy }) {
  exigir(requisitos ? '' : NO_LEIDOS);
  const f = filaDe(p, requisitos, mapaAsr(M, requisitos)), { dir, obj, unidad } = f.limite;
  exigir(p.estado === 'Retirado' ? 'El presupuesto está retirado' : firma(p, requisitos) !== visto ? 'El presupuesto ha cambiado mientras lo leías: revísalo' : f.porRevisar ? `Primero hay que repasarlo. ${f.porRevisar}` : f.estado !== 'Excedido' && !riesgoVencido(f, hoy) ? 'Solo se acepta el riesgo de un presupuesto excedido' : p.porUltimo === cuenta ? 'No puedes aceptar el riesgo de un presupuesto que editaste por último' : '');
  exigir(!String(motivo || '').trim() ? 'Escribe el motivo' : !String(encargado || '').trim() ? 'Escribe quién se encarga' : !/^\d{4}-\d\d-\d\d$/.test(fecha || '') ? 'Pon la fecha de revisión' : '');
  return { ...p, riesgo: { por: cuenta, ts: ahora(), motivo: motivo.trim(), encargado: encargado.trim(), fecha, total: f.calculo.total, regla: p.regla, dir, obj, unidad }, historial: hecho(p, 'Riesgo aceptado', cuenta, `${cifra(f.calculo.total)} frente a ${textoLimite(f.limite)}. ${motivo.trim()}`) };
}

/* ---------- Avisos (ninguno bloquea) ---------- */
export function avisosPresupuestos(M, requisitos, hoy = ahora().slice(0, 10)) {
  const out = [];
  for (const f of listaPresupuestos(M, requisitos)) {
    const poner = (regla, texto) => out.push({ regla, elemento: f.id, texto: `${f.id} «${f.p.nombre}» ${texto}`.replace('» :', '»:'), nivel: 'aviso' }), c = f.calculo, u = f.limite.unidad ? ' ' + f.limite.unidad : '';
    if (f.porRevisar) poner('presupuesto-por-revisar', `está por revisar. ${f.porRevisar}.`);
    if (f.estado === 'Incompleto') poner('presupuesto-incompleto', f.p.partidas.length ? 'tiene partidas sin cuota ni estimación.' : 'no tiene partidas.');
    if (f.estado === 'Excedido') poner('presupuesto-excedido', `no cumple su límite: ${cifra(c.total)}${u} frente a ${textoLimite(f.limite)}.`);
    if (riesgoVencido(f, hoy)) poner('riesgo-vencido', `tiene un riesgo aceptado que había que revisar el ${f.p.riesgo.fecha} (${f.p.riesgo.encargado}).`);
    if (c.sinRepartir < 0) poner('presupuesto-repartido-de-mas', `reparte ${cifra(-c.sinRepartir)}${u} más de lo que hay.`);
    for (const x of c.filas) {
      const e = M.elementos.get(x.elemento);
      if (!e || e.estado === 'Retirado') poner('partida-sin-elemento', `tiene una partida de ${e ? etiqueta(e) + ', que está retirado' : x.elemento + ', que ya no existe'}.`);
      if (x.superaCuota) poner('partida-supera-cuota', `: ${e ? etiqueta(e) : x.elemento} no cumple su cuota (${cifra(x.previsto)} frente a ${x.cuota}${u}).`);
    }
  }
  return out;
}
