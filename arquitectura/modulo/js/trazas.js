/* Vértice · Arquitectura — trazas a requisitos (sin DOM): objetos que se ofrecen al motor y requisitos por elemento. */
import { TIPOS } from './catalogo.js';
import { leerOficial } from '../../requisitos/js/publico.js';
import { redaccionDe } from '../../requisitos/js/modelo.js';
import { completar, criterioDe, criterioSwap, DIMS, fmt } from '../../requisitos/js/ears.js';
import { trazasDe, trazaCambiada } from '../../../motor/enlaces.js';

/* Objetos trazables del modelo: solo tipos con `trazable`; ref con el id estable, versión 'r'+rev. */
export function objetosDeModelo(M) {
  return [...M.elementos.values()].filter(e => TIPOS[e.tipo]?.trazable)
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .map(e => ({ ref: 'arq:' + e.id, tipo: TIPOS[e.tipo].trazable, etiqueta: e.codigo || e.id, titulo: e.nombre || e.id,
      sub: TIPOS[e.tipo].nombreNaf + ' · ' + (e.estado || ''), version: 'r' + (e.rev || 1), estado: e.estado }));
}

/* Magnitudes que reparte el Trader de Configuración: masa, volumen, potencia y energía. */
const UNIDAD_SWAP = /^([mkµ]?g|t|[mc]?l|[mcd]?m[³3]|[mk]?wh?)$/i;
/* Lo que limita un requisito: { limite: el que se puede repartir en Arquitectura o null, swap: textos de los que no }. */
export function limitesDe(r, cfg) {
  const x = completar(structuredClone(r)), c = criterioDe(x, cfg), op = l => l.dir === '<=' ? '≤' : '≥', esSwap = !!c && UNIDAD_SWAP.test(c.unidad);
  const swap = Object.keys(DIMS).map(d => [DIMS[d].es, criterioSwap(x, d, cfg)]).filter(([, l]) => l && Number.isFinite(l.obj)).map(([n, l]) => `${n} ${op(l)} ${fmt(l.obj)} ${l.unidad}`);
  if (esSwap && Number.isFinite(c.obj)) swap.push(`${c.nombre} ${op(c)} ${fmt(c.obj)} ${c.unidad}`);
  return { limite: c && !esSwap && Number.isFinite(c.obj) ? { nombre: c.nombre, dir: c.dir, obj: c.obj, unidad: c.unidad } : null, swap };
}
/* Requisitos con su tipo, su texto y sus límites para ASR, ADR y presupuestos; null si no se han podido leer (entonces no se decide nada). */
export async function leerRequisitos(io, P) {
  const d = await leerOficial(io, P).catch(() => null);
  if (!d) return null;
  const cfg = redaccionDe(d);
  return new Map(Object.values(d.requisitos || {}).filter(r => r.estado !== 'Eliminado').map(r => ['req:' + r.id, { ref: 'req:' + r.id, titulo: r.titulo || '(sin título)', texto: r.texto || '', version: 'rev ' + r.rev, estado: r.estado, tipoReq: r.tipo || '', ...limitesDe(r, cfg), crecimiento: cfg.crecimiento }]));
}

/* Map<id, { refs, cambiado }>: trazas activas con requisitos (no Rechazados); cambiado si alguno cambió tras enlazarse.
   Solo cuentan los objetos de tipo «requisito»: los sistemas de Requisitos (req:sis/…) no dan cobertura. */
const esRequisito = (ref, o) => ref.startsWith('req:') && (o?.tipo ? o.tipo === 'requisito' : !ref.startsWith('req:sis/'));
export function requisitosPorElemento(enlaces, objetos) {
  const ids = new Set();
  for (const e of enlaces || []) if (e.activo) for (const r of [e.de, e.a]) if (String(r).startsWith('arq:')) ids.add(r.slice(4));
  const out = new Map();
  for (const id of ids) {
    const ts = trazasDe(enlaces, 'arq:' + id, ['requisitos']).filter(t => esRequisito(t.otro, objetos?.get(t.otro)) && objetos?.get(t.otro)?.estado !== 'Rechazado');
    if (ts.length) out.set(id, { refs: ts.map(t => t.otro), cambiado: ts.some(t => trazaCambiada(t, objetos?.get(t.otro)?.version)) });
  }
  return out;
}
