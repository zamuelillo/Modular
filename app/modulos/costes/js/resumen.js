/* Resumen agregado de Costes (costes/resumen.json) para un módulo de Dirección con un cuadro de mando. Solo agregados:
   nunca tarifas, importes unitarios ni líneas de presupuesto. Con el fichero cifrado se publica «reservado» (sin
   cifras), salvo que el Administrador active en Ajustes «Publicar el resumen para Dirección aunque esté cifrado».
     { formato: 'vertice-costes-resumen', version: 1, moneda, cierre, estado: 'ok' | 'sin-actividades' | 'sin-resumen' | 'reservado',
       bac, incompleto, huerfano, nodos: [{ id, edt, nombre, tipo, bac, incompleto }], cobertura: { conPresupuesto, actividades }, indicadores,
       conCoste: [ids] }
   conCoste: las actividades con presupuesto, costes reales o compromiso de subcontrato (solo sus ids, también «reservado»): Planificación no deja
   convertirlas en hito.
   nodos: las raíces de la EDT y su primer nivel. indicadores: los totales del proyecto a la fecha de corte
   { corte, pv, ev, ac, cpi, spi, eac, vac, spit, finPrevisto, comprometido, atadoSobreEac, lineaBase } o null.
   Sin dependencias del DOM. */
export const FORMATO_RESUMEN = 'vertice-costes-resumen';

/* Solo los totales del proyecto de indicadores() (indicadores.js): nada por actividad, línea ni tarifa. */
const totalesInd = i => !i ? null : { corte: i.corte, pv: i.pv, ev: i.ev, ac: i.ac ?? null, cpi: i.cpi ?? null, spi: i.spi ?? null, eac: i.eac ?? null, vac: i.vac ?? null,
  spit: i.es?.spit ?? null, finPrevisto: i.es?.finPrevisto ?? null, comprometido: i.comprometido || 0, atadoSobreEac: !!i.atadoSobreEac, lineaBase: i.lineaBase?.nombre || null };
/* Ids de las actividades con líneas de presupuesto, con costes reales (horas o gastos) o de un subcontrato con compromiso
   (subs: los subcontratos de Planificación, { id, actividades }), ordenados y sin repetir. */
export function actividadesConCoste(doc = {}, subs = []) {
  const ids = new Set(Object.entries(doc.partidas || {}).filter(([, ls]) => (ls || []).length).map(([id]) => id));
  for (const r of doc.reales || []) if (r && r.actividad) ids.add(String(r.actividad));
  for (const s of subs || []) if (s && doc.compromisos?.[s.id]) for (const a of s.actividades || []) ids.add(String(a));
  return [...ids].sort();
}
export function resumenCostes(edt, totales, ajustes = {}, { fuentePlan = null, indicadores = null, conCoste = [] } = {}) {
  // fuentes: la versión del resumen de Planificación sobre la que se calculó (el motor avisa si Planificación publica otra después)
  const base = { formato: FORMATO_RESUMEN, version: 1, moneda: ajustes.moneda || 'EUR', cierre: ajustes.cierre || 'mensual', fuentes: { planificacion: fuentePlan || null }, conCoste: [...conCoste] };
  if (ajustes.cifrado && !ajustes.resumenDireccion) return { ...base, estado: 'reservado', indicadores: null };
  const nodo = n => { const t = totales.porNodo.get(n.id) || { bac: 0, incompleto: false }; return { id: n.id, edt: n.edt, nombre: n.nombre, tipo: n.tipo, bac: t.bac, incompleto: t.incompleto }; };
  // cobertura: de las actividades de la planificación, cuántas tienen presupuesto (los indicadores solo miden esas)
  const ids = [...edt.porActividad.keys()], conPresupuesto = ids.filter(id => (totales.porActividad.get(id)?.bac || 0) > 0).length;
  return { ...base, estado: edt.estado, bac: totales.total, incompleto: totales.incompleto, huerfano: totales.huerfano,
    nodos: edt.raices.flatMap(n => [nodo(n), ...n.hijos.map(nodo)]), cobertura: { conPresupuesto, actividades: ids.length }, indicadores: totalesInd(indicadores) };
}
