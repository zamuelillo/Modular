/* Vértice · Arquitectura — trazas a requisitos (sin DOM): objetos que se ofrecen al motor y requisitos por elemento. */
import { TIPOS } from './catalogo.js';
import { leerLimites, limitesDe as limites } from '../../requisitos/js/publico.js';
import { trazasDe, trazaCambiada } from '../../../motor/enlaces.js';
import { ids as modulos } from '../../../motor/modulos.js';

/* Objetos trazables del modelo: solo tipos con `trazable`; ref con el id estable, versión 'r'+rev. */
export function objetosDeModelo(M) {
  return [...M.elementos.values()].filter(e => TIPOS[e.tipo]?.trazable)
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .map(e => ({ ref: 'arq:' + e.id, tipo: TIPOS[e.tipo].trazable, etiqueta: e.codigo || e.id, titulo: e.nombre || e.id,
      sub: TIPOS[e.tipo].nombreNaf + ' · ' + (e.estado || ''), version: 'r' + (e.rev || 1), estado: e.estado }));
}

/* Magnitudes que reparte el Trader de Configuración. */
const SWAP = new Set(['masa', 'volumen', 'potencia', 'energia']);
const corto = x => String(Number(x.toPrecision(6)));
/* De los límites de un requisito: { limite: el que se puede repartir en Arquitectura o null, swap: textos de los que no }. */
function repartir(ls, esAutonomia = false) {
  const op = l => l.dir === '<=' ? '≤' : '≥', c = ls.find(l => !l.swap), propio = c && !SWAP.has(c.magnitud) && !(esAutonomia && c.magnitud === 'tiempo') ? c : null;
  return { limite: propio && { nombre: c.original.nombre, dir: c.dir, obj: c.original.obj, unidad: c.original.unidad },
    swap: [...ls.filter(l => l.swap), ...(c && !propio ? [c] : [])].map(l => `${l.original.nombre} ${op(l)} ${corto(l.original.obj)} ${l.original.unidad}`) };
}
export const limitesDe = (r, cfg) => repartir(limites(r, cfg));
/* Requisitos con su tipo, su texto y sus límites para ASR, ADR y presupuestos; null si no se han podido leer (entonces no se decide nada). */
/* asignado: lo que da Configuración a ese requisito, en textos; enConfiguracion: su criterio se reparte allí. enlaces: las trazas (o su promesa). */
export async function leerRequisitos(io, P, enlaces = []) {
  const L = await leerLimites(io, P); if (!L) return null;
  let C = null, asignadoA = () => [];
  if (modulos().includes('configuracion')) try {
    const K = await import('../../configuracion/js/publico.js'); asignadoA = K.asignadoA;
    C = { resumen: await K.leerResumen(io, P).catch(() => null), vinculos: await K.leerVinculos(io, P), enlaces: await enlaces };
  } catch { /* sin Configuración, todo como sin ella */ }
  return new Map([...L].map(([ref, r]) => {
    const x = repartir(r.limites, C?.vinculos.autonomia_min === ref);
    return [ref, { ref, titulo: r.titulo, texto: r.texto, version: 'rev ' + r.rev, estado: r.estado, tipoReq: r.tipo, ...x, asignado: asignadoA(C, r), enConfiguracion: !x.limite && r.limites.some(l => !l.swap), crecimiento: r.crecimiento }];
  }));
}

/* Map<id de ADR, [{ fecha, por, nivel, nota }]>: disposiciones del CCB de Configuración que lo citan. */
export async function leerCitas(io, P) {
  const out = new Map(); if (!modulos().includes('configuracion')) return out;
  try { for (const d of (await (await import('../../configuracion/js/publico.js')).leerResumen(io, P))?.disposiciones || []) if (d.adr) out.set(d.adr, [...(out.get(d.adr) || []), d]); } catch { /* sin Configuración */ }
  return out;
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
