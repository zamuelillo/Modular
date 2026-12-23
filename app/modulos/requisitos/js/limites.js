/* Límites numéricos de los requisitos, para los módulos que los asumen (Configuración, Arquitectura). Sin dependencias del DOM. */
import * as M from './modelo.js';
import * as E from './ears.js';
import { aBase } from '../../../motor/unidades.js';

/* El criterio del requisito y sus márgenes SWaP: [{ magnitud, dir, valor, unidad, original: { nombre, obj, unidad }, swap }].
   magnitud, valor y unidad van en la base del motor; son null si la unidad no se conoce (nunca se supone una). */
export function limitesDe(r, cfg = E.REDACCION_DEF) {
  const x = E.completar(structuredClone(r)), uno = (c, nombre, swap) => {
    if (!c || !Number.isFinite(c.obj)) return [];
    const b = aBase(c.obj, c.unidad);
    return [{ magnitud: b?.magnitud ?? null, dir: c.dir, valor: b?.valor ?? null, unidad: b?.unidad ?? null, original: { nombre, obj: c.obj, unidad: c.unidad }, swap }];
  }, c = E.criterioDe(x, cfg);
  return [...uno(c, c?.nombre, false), ...Object.keys(E.DIMS).flatMap(d => uno(E.criterioSwap(x, d, cfg), E.DIMS[d].es, true))];
}

/* Lo último que se aprobó: { rev, datos } o null. Al editar un requisito aprobado su contenido queda en `revisiones`; si antes
   se reabrió, esa revisión se guardó como «En progreso» y la aprobación solo consta en `registro`. */
const VALE = new Set(['Aceptado', 'Aprobado']);
function aprobado(d, r) {
  if (VALE.has(r.estado)) return { rev: r.rev, datos: r };
  if (r.estado === 'Rechazado') return null;
  const revs = new Set((d.registro || []).filter(e => e.tipo === 'decision' && e.requisito === r.uid && VALE.has(e.estadoA)).map(e => e.rev));
  for (const v of Object.values(d.revisiones || {})) if (v.requisito === r.uid && VALE.has(v.estado)) revs.add(v.rev);
  for (const rev of [...revs].sort((a, b) => b - a)) { const datos = rev === r.rev ? r : d.revisiones[`${r.uid}@${rev}`]?.datos; if (datos) return { rev, datos }; }
  return null;
}

/* Map por referencia de los requisitos no eliminados. vigente: { rev, sistema, limites } de lo último aprobado, o null. */
export function limitesDeDocumento(d) {
  const cfg = M.redaccionDe(d), sis = u => d.sistemas?.[u]?.codigo || '';
  return new Map(Object.values(d.requisitos || {}).filter(r => r.estado !== 'Eliminado').map(r => {
    const v = aprobado(d, r), ref = 'req:' + r.id;
    return [ref, { ref, id: r.id, titulo: r.titulo || '(sin título)', texto: r.texto || '', estado: r.estado, rev: r.rev, tipo: r.tipo || '', sistema: sis(r.sistema), origen: r.fuenteExterna || '',
      limites: limitesDe(r, cfg), vigente: v && { rev: v.rev, sistema: sis(v.datos.sistema), limites: limitesDe(v.datos, cfg) }, crecimiento: cfg.crecimiento }];
  }));
}
