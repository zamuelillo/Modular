/* Línea base de coste. Sin dependencias del DOM.
   Para que costes y planificación cuenten lo mismo, la línea base de coste no tiene fechas propias: se fija sobre una
   línea base de Planificación (mismo id y nombre; sus fechas y tramos) y le añade el BAC de cada actividad en ese momento.
   LineaBase = { id, nombre, fechaPlan, porPlan, fijada, por, bac,
                 actividades: { [id]: { inicio, fin, tramos?, bac } } }
   Solo entran las actividades con presupuesto. No se fija si alguna no está en la línea base de Planificación (habría que
   guardar allí una nueva) o tiene líneas sin importe (su BAC no está completo). */
import { repartoActividad } from './reparto.js';
import { laborableEn } from './calendario.js';
const cent = e => Math.round(e * 100), euros = c => c / 100;
const error = (code, msg, ids = []) => Object.assign(new Error(msg), { code, ids });

/* lbPlan: una de las lineasBase del resumen de Planificación; totales: bac() del presupuesto actual. */
/* extra = { partidas, tarifas, calendario } (fase 2): se congelan las líneas de cada actividad, las tarifas usadas (con
   todos sus tramos) y el calendario, y el BAC de cada actividad se calcula con las fechas de la línea base. Sin extra,
   como antes: el BAC actual de cada actividad. */
export function fijarLineaBase(lbPlan, edt, totales, ident, ahora = new Date().toISOString(), extra = null) {
  const conLineas = [...edt.porActividad.keys()].filter(id => (totales.porActividad.get(id)?.lineas || []).length);
  if (!conLineas.length) throw error('sin-presupuesto', 'No hay presupuesto que congelar: añade líneas a las actividades');
  const sinFechas0 = conLineas.filter(id => !lbPlan.actividades?.[id]?.inicio);
  const lab = laborableEn(extra?.calendario), conFechas = id => { const p = lbPlan.actividades[id]; return { inicio: p.inicio, fin: p.fin, ...(p.tramos?.length ? { tramos: p.tramos.map(x => [x[0], x[1]]) } : {}) }; };
  const enLb = extra ? new Map(conLineas.filter(id => !sinFechas0.includes(id)).map(id => [id, repartoActividad(extra.partidas[id], conFechas(id), extra.tarifas, lab)])) : null;
  const incompletas = conLineas.filter(id => enLb?.has(id) ? enLb.get(id).incompleto : totales.porActividad.get(id).incompleto);
  const soloLb = incompletas.filter(id => !totales.porActividad.get(id).incompleto);
  if (soloLb.length && soloLb.length === incompletas.length) {
    const det = soloLb.map(id => `${id}: ${enLb.get(id).lineas.find(l => l.importe === null)?.incidencia}`).join('; ');
    throw error('incompleto', `Con las fechas de la línea base «${lbPlan.nombre}» hay líneas sin importe (${det}). Revisa las vigencias de las tarifas en esas fechas.`, soloLb);
  }
  if (incompletas.length) throw error('incompleto', `Hay actividades con líneas sin importe (${incompletas.join(', ')}): complétalas antes de fijar la línea base`, incompletas);
  const sinFechas = sinFechas0;
  if (sinFechas.length) throw error('sin-fechas', `Estas actividades con presupuesto no están en la línea base «${lbPlan.nombre}» de Planificación: ${sinFechas.join(', ')}. Guarda allí una línea base nueva y fíjala aquí.`, sinFechas);
  const actividades = {}; let c = 0;
  for (const id of conLineas) {
    const bac = enLb ? euros(enLb.get(id).c) : totales.porActividad.get(id).bac;
    actividades[id] = { ...conFechas(id), bac, ...(extra ? { lineas: JSON.parse(JSON.stringify(extra.partidas[id])) } : {}) };
    c += cent(bac);
  }
  const lb = { id: lbPlan.id, nombre: lbPlan.nombre, fechaPlan: lbPlan.fecha, porPlan: lbPlan.por, fijada: ahora, por: ident.cuenta, bac: euros(c), actividades };
  if (extra) {
    const usadas = new Set(conLineas.flatMap(id => extra.partidas[id].filter(l => l.tipo === 'horas' && l.tarifa).map(l => l.tarifa)));
    lb.tarifas = (extra.tarifas || []).filter(t => usadas.has(t.codigo)).map(t => ({ ...t }));
    lb.calendario = { noLaborables: [...(extra.calendario?.noLaborables || [])], laborables: [...(extra.calendario?.laborables || [])] };
  }
  return lb;
}

/* Qué ha cambiado desde la línea base: presupuesto distinto (cambiadas), presupuesto en actividades que no estaban
   (nuevas: alcance sin línea base), actividades de la línea base que ya no están en Planificación (eliminadas) y si
   Planificación ha borrado su línea base (Costes conserva su copia de las fechas). */
/* partidas (opcional): las líneas actuales. Si la línea base congeló las líneas, «cambiada» es que cambien las líneas
   (horas, tarifa, importe o reparto), no el BAC: este también cambia si Planificación mueve las fechas sobre un cambio
   de tarifa, y eso no es un cambio de presupuesto. */
const firmaLineas = ls => (ls || []).map(l => JSON.stringify([l.tipo, l.tarifa ?? '', l.horas ?? '', l.importe ?? '', l.perfil || 'uniforme', l.perfil === 'fecha' ? l.fechaReparto || '' : ''])).sort().join('|');
export function coherencia(lb, edt, totales, resumenPlan, partidas = null) {
  const nuevas = [], eliminadas = [], cambiadas = [];
  for (const [id, a] of Object.entries(lb.actividades || {})) {
    if (!edt.porActividad.has(id)) { eliminadas.push({ id, bac: a.bac }); continue; }
    const bac = (totales.porActividad.get(id)?.lineas || []).length ? totales.porActividad.get(id).bac : 0;
    const distinta = a.lineas && partidas ? firmaLineas(a.lineas) !== firmaLineas(partidas[id]) : cent(bac) !== cent(a.bac);
    if (distinta) cambiadas.push({ id, bacLb: a.bac, bac });
  }
  for (const id of edt.porActividad.keys())
    if (!lb.actividades?.[id] && (totales.porActividad.get(id)?.lineas || []).length) nuevas.push({ id, bac: totales.porActividad.get(id).bac });
  const planBorrada = !(resumenPlan?.lineasBase || []).some(l => l.id === lb.id);
  const difBac = euros(cent(totales.total) - cent(lb.bac));
  return { planBorrada, nuevas, eliminadas, cambiadas, difBac, coherente: !planBorrada && !nuevas.length && !eliminadas.length && !cambiadas.length };
}
