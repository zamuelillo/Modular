/* PBS del proyecto de presentación: pbs/pbs.json como lo guarda la herramienta de Planificación (CSV de la PBS con los
   nodos y sus tareas, y el plan de cada nodo). El resumen público (avance, EDT, líneas base) lo calcula y publica la
   propia herramienta al abrirse (fase de asentado). */
import * as PR from '../../../app/motor/proyecto.js';
import { carpetaDatos } from '../../../app/motor/modulos.js';
import { irA, dia } from '../reloj.mjs';

const CAB = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors;Active';
const celda = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const laborables = (a, b) => { let n = 0; for (let d = new Date(a + 'T12:00:00Z'); d <= new Date(b + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) if (d.getUTCDay() % 6) n++; return Math.max(1, n); };
const SUBC = 'Subcontratación';
export const LB_ID = 'lb-cdr';
/* Nº de pedido del subcontrato k de la historia. */
export const poDe = k => 'PO-ATA-' + String(k + 1).padStart(3, '0');
const TRL = { Product: 6, System: 6, Subsystem: 7 };

/* Presupuesto de una actividad: horas por tarifa más importes. */
export function presupuesto(H, t) { const tar = Object.fromEntries(H.costes.tarifas.map(x => [x.codigo, x.importe])); return t.partida.reduce((s, p) => s + (p.tipo === 'horas' ? p.horas * tar[p.tarifa] : p.importe), 0); }

export async function construir(io, P, H) {
  const ana = PR.DEMO_USUARIOS[0];
  irA(dia(H.fechaRef, -175));
  const hijos = id => H.pbs.filter(n => n.padre === id), tareas = id => H.edt.filter(t => t.nodo === id);
  const bajo = id => [id, ...hijos(id).flatMap(n => bajo(n.id))];
  const filas = [CAB];
  for (const n of H.pbs) {
    const ts = bajo(n.id).flatMap(tareas), ini = ts.map(t => t.inicio).sort()[0] || '', fin = ts.map(t => t.fin).sort().at(-1) || '';
    const budget = Math.round(ts.reduce((s, t) => s + presupuesto(H, t), 0)), avance = ts.length ? Math.round(ts.reduce((s, t) => s + t.avance * presupuesto(H, t), 0) / Math.max(1, budget)) : 0;
    const hitos = n.padre ? '' : H.roadmap.hitos.map(h => `${h.nombre}:${h.fecha}`).join('|');
    filas.push([n.id, n.padre || '', n.tipo, n.nombre, TRL[n.tipo] || '', budget, n.estado, avance, '', hitos, H.roadmap.familia.nombre, n.responsable, '', ini, fin, '', '', '', '', '', ''].map(celda).join(';'));
    const propias = tareas(n.id), pesoT = propias.reduce((s, t) => s + presupuesto(H, t), 0) || 1;
    for (const t of propias) filas.push([t.id, n.id, 'Task', t.nombre, '', Math.round(presupuesto(H, t)), '', t.avance, '', '', '', t.responsable, '', t.inicio, t.fin, '', '', +(presupuesto(H, t) / pesoT).toFixed(4), '', ''].map(celda).join(';'));
  }
  const subDe = id => H.costes.subcontratos.find(x => x.actividad === id), nodePlans = {};
  for (const n of H.pbs) {
    const propias = tareas(n.id), pesoT = propias.reduce((s, t) => s + presupuesto(H, t), 0) || 1;
    nodePlans[n.id] = propias.map(t => ({ id: t.id, pred: [], res: subDe(t.id) ? [SUBC] : t.avance >= 100 ? [] : [t.responsable], alloc: {}, nodeId: n.id, type: 'task', tk: true, name: t.nombre, pr: t.avance, w: +(presupuesto(H, t) / pesoT).toFixed(4), start: t.inicio, dur: laborables(t.inicio, t.fin) }));
    if (!n.padre) H.roadmap.hitos.forEach((h, k) => nodePlans[n.id].push({ id: 'H' + (k + 1), type: 'ms', start: h.fecha, dur: 0, pred: [], res: [], pr: h.fecha <= H.fechaRef ? 100 : 0, w: 1, mk: true, nodeId: n.id, name: h.nombre, msDate: h.fecha }));
  }
  // Subcontratos: el paquete es el nodo de la actividad subcontratada; su pedido (PO) es la traza con Costes.
  const subc = Object.fromEntries(H.costes.subcontratos.map((x, k) => [H.edt.find(t => t.id === x.actividad).nodo, { po: poDe(k), award: x.proveedor, st: 'En curso', offers: [{ prov: x.descartado, st: 'No adjudicada' }, { prov: x.proveedor, st: 'Adjudicada' }] }]));
  // Línea base del CDR: las fechas de la EDT tal y como se aprobaron (la propia herramienta la publica en su resumen).
  const lineasBase = [{ id: LB_ID, nombre: H.costes.lineaBase.nombre, fecha: H.costes.lineaBase.fecha, por: ana.nombre, items: Object.fromEntries(H.edt.map(t => [t.id, { s: t.inicio, e: t.fin }])) }];
  const personas = [...new Set(H.pbs.map(n => n.responsable))].sort();
  const t = new Date().toISOString();
  const doc = { formato: 'vertice-pbs', version: 1, revision: 1, actualizado: t, proyecto: { ...H.proyecto },
    publicadoPor: { cuenta: ana.cuenta, nombre: ana.nombre, equipo: 'NAVEGADOR', fecha: t },
    dash: { title: H.proyecto.nombre, csv: filas.join('\n'), families: [H.roadmap.familia.nombre], nodePlans, nombres: {}, perfiles: {}, seeded: {}, team: personas.map(name => ({ name, role: '' })), subc, lineasBase } };
  await io.escribir(carpetaDatos(P, 'planificacion') + '/pbs.json', JSON.stringify(doc, null, 1));
}
