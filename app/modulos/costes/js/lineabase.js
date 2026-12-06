/* Línea base de coste. Sin dependencias del DOM.
   Para que costes y planificación cuenten lo mismo, la línea base de coste no tiene fechas propias: se fija sobre una
   línea base de Planificación (mismo id y nombre; sus fechas y tramos) y le añade el BAC de cada actividad en ese momento.
   LineaBase = { id, nombre, fechaPlan, porPlan, fijada, por, bac,
                 actividades: { [id]: { inicio, fin, tramos?, bac } } }
   Solo entran las actividades con presupuesto. No se fija si alguna no está en la línea base de Planificación (habría que
   guardar allí una nueva) o tiene líneas sin importe (su BAC no está completo). */
const cent = e => Math.round(e * 100), euros = c => c / 100;
const error = (code, msg, ids = []) => Object.assign(new Error(msg), { code, ids });

/* lbPlan: una de las lineasBase del resumen de Planificación; totales: bac() del presupuesto actual. */
export function fijarLineaBase(lbPlan, edt, totales, ident, ahora = new Date().toISOString()) {
  const conLineas = [...edt.porActividad.keys()].filter(id => (totales.porActividad.get(id)?.lineas || []).length);
  if (!conLineas.length) throw error('sin-presupuesto', 'No hay presupuesto que congelar: añade líneas a las actividades');
  const incompletas = conLineas.filter(id => totales.porActividad.get(id).incompleto);
  if (incompletas.length) throw error('incompleto', `Hay actividades con líneas sin importe (${incompletas.join(', ')}): complétalas antes de fijar la línea base`, incompletas);
  const sinFechas = conLineas.filter(id => !lbPlan.actividades?.[id]?.inicio);
  if (sinFechas.length) throw error('sin-fechas', `Estas actividades con presupuesto no están en la línea base «${lbPlan.nombre}» de Planificación: ${sinFechas.join(', ')}. Guarda allí una línea base nueva y fíjala aquí.`, sinFechas);
  const actividades = {}; let c = 0;
  for (const id of conLineas) {
    const p = lbPlan.actividades[id], bac = totales.porActividad.get(id).bac;
    actividades[id] = { inicio: p.inicio, fin: p.fin, ...(p.tramos?.length ? { tramos: p.tramos.map(x => [x[0], x[1]]) } : {}), bac };
    c += cent(bac);
  }
  return { id: lbPlan.id, nombre: lbPlan.nombre, fechaPlan: lbPlan.fecha, porPlan: lbPlan.por, fijada: ahora, por: ident.cuenta, bac: euros(c), actividades };
}

/* Qué ha cambiado desde la línea base: presupuesto distinto (cambiadas), presupuesto en actividades que no estaban
   (nuevas: alcance sin línea base), actividades de la línea base que ya no están en Planificación (eliminadas) y si
   Planificación ha borrado su línea base (Costes conserva su copia de las fechas). */
export function coherencia(lb, edt, totales, resumenPlan) {
  const nuevas = [], eliminadas = [], cambiadas = [];
  for (const [id, a] of Object.entries(lb.actividades || {})) {
    if (!edt.porActividad.has(id)) { eliminadas.push({ id, bac: a.bac }); continue; }
    const bac = (totales.porActividad.get(id)?.lineas || []).length ? totales.porActividad.get(id).bac : 0;
    if (cent(bac) !== cent(a.bac)) cambiadas.push({ id, bacLb: a.bac, bac });
  }
  for (const id of edt.porActividad.keys())
    if (!lb.actividades?.[id] && (totales.porActividad.get(id)?.lineas || []).length) nuevas.push({ id, bac: totales.porActividad.get(id).bac });
  const planBorrada = !(resumenPlan?.lineasBase || []).some(l => l.id === lb.id);
  const difBac = euros(cent(totales.total) - cent(lb.bac));
  return { planBorrada, nuevas, eliminadas, cambiadas, difBac, coherente: !planBorrada && !nuevas.length && !eliminadas.length && !cambiadas.length };
}
