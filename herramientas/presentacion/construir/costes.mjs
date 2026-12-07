/* Costes del proyecto de presentación: tasas, una partida por actividad de la EDT, los subcontratos comprometidos con el
   pedido que tienen en Planificación, la línea base de coste fijada en el CDR sobre la línea base LB-CDR de Planificación
   y los costes reales de cada mes (la repetición del vuelo de autonomía, facturada con el pedido del subcontrato de vuelo).
   La línea base se fija con la misma función que la página (lineabase.js), sobre el resumen que Planificación publicará
   con estos datos: las fechas de la EDT y su línea base (la fase de asentado comprueba que cuadra con el publicado). */
import * as PR from '../../../app/motor/proyecto.js';
import { guardar } from '../../../app/modulos/costes/js/publico.js';
import { construirEdt } from '../../../app/modulos/costes/js/edt.js';
import { bac } from '../../../app/modulos/costes/js/presupuesto.js';
import { fijarLineaBase } from '../../../app/modulos/costes/js/lineabase.js';
import { irA, dia } from '../reloj.mjs';
import { LB_ID, poDe } from './planificacion.mjs';

const copia = o => JSON.parse(JSON.stringify(o));

/* El resumen de Planificación que publicará la herramienta con la PBS de la historia (lo que lee Costes). */
export function resumenPlan(H) {
  const lb = H.costes.lineaBase;
  return { nodos: H.pbs.map(n => ({ id: n.id, padre: n.padre || null, nombre: n.nombre, tipo: n.tipo })),
    actividades: H.edt.map(t => ({ id: t.id, nodo: t.nodo, nombre: t.nombre, inicio: t.inicio, fin: t.fin, avance: t.avance })),
    calendario: { noLaborables: [], laborables: [] },
    lineasBase: [{ id: LB_ID, nombre: lb.nombre, fecha: lb.fecha, por: PR.DEMO_USUARIOS[0].nombre, actividades: Object.fromEntries(H.edt.map(t => [t.id, { inicio: t.inicio, fin: t.fin }])) }] };
}

export async function construir(io, P, H) {
  const ana = PR.DEMO_USUARIOS[0], d = n => dia(H.fechaRef, n);
  const tarifas = H.costes.tarifas.map(t => ({ ...t, desde: d(-400), hasta: '' }));
  let n = 0;
  const partidas = Object.fromEntries(Object.entries(H.costes.partidas).map(([id, ls]) => [id, ls.map(l => ({ id: 'p' + ++n, ...copia(l) }))]));
  const nodoDe = id => H.edt.find(t => t.id === id).nodo;
  const subs = H.costes.subcontratos.map((s, k) => ({ ...s, nodo: nodoDe(s.actividad), po: poDe(k) }));
  // Presupuesto y subcontratos comprometidos, antes del CDR
  irA(d(-60));
  await guardar(io, P, ana, doc => {
    doc.tarifas = tarifas; doc.partidas = partidas;
    doc.compromisos = Object.fromEntries(subs.map(s => [s.nodo, { po: s.po, importe: s.importe, fecha: s.fecha, por: ana.cuenta }]));
  });
  // Línea base de coste en el CDR
  irA(H.costes.lineaBase.fecha);
  const res = resumenPlan(H), edt = construirEdt(res), totales = bac(edt, partidas, tarifas, res.calendario);
  const lb = fijarLineaBase(res.lineasBase[0], edt, totales, ana, new Date().toISOString(), { partidas, tarifas, calendario: res.calendario });
  await guardar(io, P, ana, doc => { doc.lineasBase = [lb]; doc.lineaBase = lb.id; });
  // Costes reales hasta hoy; las facturas de un subcontrato llevan su pedido
  irA(H.fechaRef);
  let r = 0;
  const poDeAct = Object.fromEntries(subs.map(s => [s.actividad, s.po]));
  const reales = H.costes.reales.map(x => ({ id: 'r' + ++r, ...copia(x), origen: 'csv', ...(x.categoria === 'subcontratación' && poDeAct[x.actividad] ? { po: poDeAct[x.actividad] } : {}) }));
  await guardar(io, P, ana, doc => { doc.reales = reales; });
  return { costes: { lineaBase: lb.id, bac: lb.bac } };
}
