/* =====================================================================
   Matriz de trazabilidad de Requisitos (la piden los auditores) y resumen que Requisitos publica para los demás módulos.
   - Directa: una fila por requisito activo (o de la baseline elegida) con su jerarquía, relaciones, planes VV con las
     actividades de V&V asignadas, trazas con otros módulos, si está verificado y sus huecos.
   - Inversa: cada objeto de otro módulo enlazado, con los requisitos que cubre.
   El estado de verificación de cada plan es siempre el actual (estadoPlan: según V&V o declarado).
   Sin dependencias del DOM.
   ===================================================================== */
import * as M from './modelo.js';
import { ensayosDePlan, sugerenciaVV } from '../../vv/js/publico.js';

export const FORMATO_RESUMEN = 'vertice-requisitos-resumen';
export const HUECOS = {
  'sin-plan': 'Sin plan de verificación',
  'plan-vacio': 'Plan sin actividad de V&V ni estado declarado',
  'fallido': 'Verificación fallida',
  'sin-aprobar': 'Requisito sin aprobar',
  'sin-padre': 'Sin requisito padre',
  'hijos-sin-verificar': 'Hijos sin verificar',
  'actividad-retirado': 'Actividad de V&V asignada a un requisito retirado',
};
const MODULOS = { vv: 'V&V', plan: 'PBS', cal: 'Calificación', road: 'Roadmap', req: 'Requisitos' };
const inactivo = r => !r || r.estado === 'Eliminado' || r.estado === 'Rechazado';

/* Estado de verificación de un plan (el mismo que estadoPlan de la API pública). */
export function estadoPlan(plan, items = []) {
  if (!plan || plan.estadoVV === 'Eliminado') return null;
  const s = items.length ? sugerenciaVV(items) : null, estado = s ? s.estado : (plan.estadoVV || 'No probado');
  return { estado, origen: s ? 'vv' : 'declarado', confirmado: plan.estadoVV === estado };
}

/* Verificación actual de cada requisito del documento: { uid → { planes:[{ plan, estado, origen, actividades }], verificado, fallido } }. */
function verificacion(doc, enlaces, resumenVV) {
  const asign = enlaces.filter(e => e.ensayo && e.requisito), out = {};
  for (const r of Object.values(doc.requisitos)) {
    const planes = M.planesDe(doc, r.uid).filter(p => p.estadoVV !== 'Eliminado').map(p => {
      const it = ensayosDePlan(p, asign, resumenVV), e = estadoPlan(p, it);
      return { plan: p, estado: e.estado, origen: e.origen, actividades: it.map(x => ({ id: x.enlace.ensayo, nombre: x.ensayo?.nombre || '', st: x.ensayo?.st || 'NOEJEC' })) };
    });
    const vivos = planes.filter(p => p.estado !== 'Omitido');
    out[r.uid] = { planes, verificado: planes.length > 0 && vivos.every(p => p.estado === 'Aprobado'), fallido: vivos.some(p => p.estado === 'Fallido') };
  }
  return out;
}
const refsDe = (doc, r) => new Set(['req:' + r.id]);
const otro = (e, ref) => e.de === ref ? e.a : e.a === ref ? e.de : null;

/* doc: JSON de Requisitos; enlaces: trazas (las retiradas no cuentan); resumenVV: el que publica V&V;
   baseline: si se da, las filas son los requisitos de esa baseline con su texto y planes (verificación actual). */
export function matrizTrazabilidad(doc, { enlaces = [], resumenVV = null, baseline = null } = {}) {
  const act = enlaces.filter(e => e && e.activo !== false), V = verificacion(doc, act, resumenVV);
  const porId = Object.fromEntries(Object.values(doc.requisitos).map(r => [r.id, r]));
  const fotos = baseline ? baseline.requisitos.map(f => ({ f, r: doc.requisitos[f.uid] || porId[f.id] || null })) : Object.values(doc.requisitos).filter(r => !inactivo(r)).map(r => ({ f: null, r }));
  const directa = fotos.map(({ f, r }) => {
    const s = r ? doc.sistemas[r.sistema] : null, v = r ? V[r.uid] : { planes: [], verificado: false, fallido: false };
    const hijos = r ? M.hijosDe(doc, r.uid).filter(h => !inactivo(h)) : [];
    const relaciones = r ? M.relacionesDe(doc, r.uid).map(l => { const o = doc.requisitos[l.de === r.uid ? l.a : l.de]; return o ? { tipo: l.tipo, id: o.id, sentido: l.de === r.uid ? 'sale' : 'entra' } : null; }).filter(Boolean) : [];
    const ref = 'req:' + (f ? f.id : r.id), refs = r ? refsDe(doc, r) : new Set([ref]);
    const trazas = act.filter(e => refs.has(e.de) || refs.has(e.a) || (r && e.ensayo && e.requisito === r.uid))
      .map(e => { const o = otro(e, ref) || (e.ensayo ? 'vv:' + e.ensayo : null); return o ? { ref: o, modulo: MODULOS[o.split(':')[0]] || o.split(':')[0], uid: e.uid } : null; }).filter(Boolean);
    const unicas = [...new Map(trazas.map(t => [t.ref, t])).values()].sort((a, b) => M.natural(a.ref, b.ref));
    const planes = (f ? f.planes || [] : v.planes.map(p => p.plan)).map((p, i) => {
      const x = f ? v.planes.find(q => q.plan.metodo === p.metodo && q.plan.fase === p.fase && q.plan.moc === p.moc) || v.planes[i] : v.planes[i];
      return { uid: x?.plan.uid || null, metodo: p.metodo, fase: p.fase, moc: p.moc, estrategia: p.estrategia || '', estado: x ? x.estado : 'No probado', origen: x ? x.origen : 'declarado', actividades: x ? x.actividades : [] };
    });
    const vivos = planes.filter(p => p.estado !== 'Omitido'), verificado = planes.length > 0 && vivos.every(p => p.estado === 'Aprobado'), fallido = vivos.some(p => p.estado === 'Fallido');
    const nivel = f ? f.nivel : r.nivel, estado = f ? f.estado : r.estado, huecos = [];
    if (!planes.length) huecos.push('sin-plan');
    if (planes.some(p => p.origen === 'declarado' && !p.actividades.length && (!p.estado || p.estado === 'No probado'))) huecos.push('plan-vacio');
    if (fallido) huecos.push('fallido');
    if (estado !== 'Aprobado') huecos.push('sin-aprobar');
    if (nivel !== M.NIVELES[0] && !(f ? f.padre : doc.requisitos[r.padre])) huecos.push('sin-padre');
    if (hijos.some(h => !V[h.uid].verificado)) huecos.push('hijos-sin-verificar');
    const fila = { uid: f ? f.uid : r.uid, id: f ? f.id : r.id, ref, titulo: f ? f.titulo : r.titulo, texto: f ? f.texto || '' : r.texto, sistema: f ? f.sistema : (s ? s.codigo : ''), nivel, estado,
      rev: f ? f.rev : r.rev, padre: f ? f.padre : (doc.requisitos[r.padre]?.id || null), hijos: hijos.map(h => h.id), relaciones, planes, trazas: unicas, verificado, fallido, huecos };
    if (f) { fila.revActual = r ? r.rev : null; fila.cambiado = !r || r.rev !== f.rev || inactivo(r); }
    return fila;
  }).sort((a, b) => M.natural(a.id, b.id));

  // Inversa: por objeto de otro módulo
  const inv = new Map(), nombres = new Map((resumenVV?.ensayos || []).map(t => [t.id, t]));
  for (const e of act) {
    let o = null, r = null;
    if (e.ensayo && e.requisito) { o = 'vv:' + e.ensayo; r = doc.requisitos[e.requisito] || porId[e.requisitoId] || null; }
    else { const q = [e.de, e.a].find(x => String(x || '').startsWith('req:')); if (!q) continue; o = otro(e, q); r = porId[q.slice(4)] || null; if (!o || o.startsWith('req:')) continue; }
    const pre = o.split(':')[0], x = inv.get(o) || { ref: o, modulo: MODULOS[pre] || pre, nombre: pre === 'vv' ? nombres.get(o.slice(3))?.nombre || '' : '', estado: pre === 'vv' ? nombres.get(o.slice(3))?.st || '' : '', requisitos: [], huecos: [] };
    if (r && !inactivo(r)) { if (!x.requisitos.includes(r.id)) x.requisitos.push(r.id); }
    else if (pre === 'vv' && !x.huecos.includes('actividad-retirado')) x.huecos.push('actividad-retirado');
    inv.set(o, x);
  }
  const inversa = [...inv.values()].map(x => ({ ...x, requisitos: x.requisitos.sort(M.natural) })).sort((a, b) => M.natural(a.ref, b.ref));
  const huecos = directa.reduce((n, f) => n + f.huecos.length, 0) + inversa.reduce((n, o) => n + o.huecos.length, 0);
  return { base: baseline ? baseline.id : 'actual', baseline: baseline ? { id: baseline.id, nombre: baseline.nombre || baseline.id } : null, revision: doc.revision,
    proyecto: doc.proyecto ? { codigo: doc.proyecto.codigo, nombre: doc.proyecto.nombre } : null, directa, inversa,
    resumen: { requisitos: directa.length, verificados: directa.filter(f => f.verificado).length, fallidos: directa.filter(f => f.fallido).length, huecos } };
}

// ---------------------------------------------------------------- exportación
const celda = v => { const t = Array.isArray(v) ? v.join(', ') : String(v ?? ''); return /[;"\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
const METODO = M.METODOS;
/* CSV para Excel (UTF-8 con BOM, separador «;»). vista: 'directa' | 'inversa'. */
export function csvMatriz(m, vista = 'directa') {
  const filas = vista === 'inversa'
    ? [['Objeto', 'Módulo', 'Nombre', 'Estado', 'Requisitos', 'Huecos'], ...m.inversa.map(o => [o.ref, o.modulo, o.nombre, o.estado, o.requisitos, o.huecos.map(h => HUECOS[h])])]
    : [['ID', 'Título', 'Sistema', 'Nivel', 'Estado', 'Rev.', 'Padre', 'Hijos', 'Relaciones', 'Planes VV', 'Actividades V&V', 'Trazas', 'Verificado', 'Huecos'],
      ...m.directa.map(f => [f.id, f.titulo, f.sistema, f.nivel, f.estado, f.rev + (f.cambiado ? ` (actual ${f.revActual ?? '—'})` : ''), f.padre || '', f.hijos,
        f.relaciones.map(l => `${M.TIPOS_RELACION[l.tipo] || l.tipo} ${l.id}`),
        f.planes.map(p => `${METODO[p.metodo] || p.metodo} · ${p.fase} · MOC ${p.moc}: ${p.estado} (${p.origen === 'vv' ? 'según V&V' : 'declarado'})`),
        f.planes.flatMap(p => p.actividades.map(a => `${a.id} (${a.st})`)), f.trazas.map(t => t.ref), f.verificado ? 'Sí' : f.fallido ? 'Fallido' : 'No', f.huecos.map(h => HUECOS[h])])];
  return '﻿' + filas.map(r => r.map(celda).join(';')).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- resumen publicado
/* Todos los requisitos (también los retirados, para que quien lo lea los descarte) con su verificación actual. */
export function resumenRequisitos(doc, { enlaces = [], resumenVV = null, baseline = null } = {}) {
  const V = verificacion(doc, enlaces.filter(e => e && e.activo !== false), resumenVV);
  const bl = baseline && baseline.estado === 'cerrada' ? Object.fromEntries(baseline.requisitos.map(f => [f.uid, f.rev])) : null;
  const requisitos = Object.values(doc.requisitos).sort((a, b) => M.natural(a.id, b.id)).map(r => ({
    ref: 'req:' + r.id, uid: r.uid, id: r.id, titulo: r.titulo, estado: r.estado, rev: r.rev, padre: doc.requisitos[r.padre]?.id || null,
    revBaseline: bl ? bl[r.uid] ?? null : null, verificado: V[r.uid].verificado, fallido: V[r.uid].fallido,
    planes: V[r.uid].planes.map(p => ({ uid: p.plan.uid, estado: p.estado, origen: p.origen })) }));
  // fuentes: la versión del resumen de V&V con la que se calculó la verificación (el motor avisa si V&V publica otra después)
  return { formato: FORMATO_RESUMEN, revision: doc.revision, baseline: bl ? baseline.id : null, requisitos, fuentes: { vv: resumenVV?.generado || null } };
}
