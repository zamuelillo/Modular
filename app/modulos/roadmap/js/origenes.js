/* =====================================================================
   Roadmap · crear elementos desde los otros módulos (sin DOM)
   ---------------------------------------------------------------------
   Nodos desde la PBS, ensayos desde V&V, capacidades desde Requisitos e hitos desde Planificación o Calificación.
   Se crean como copia (se editan luego en Roadmap) enlazada por traza; de cada uno se guarda la «foto» de los campos
   copiados (roadmap.json → origenes) para avisar cuando cambian en su origen. sinermap.js (script clásico) lo usa
   como window.ORIGENES; app.js lee los módulos con cargarOrigen().
   ===================================================================== */

/* Tablas que se pueden crear desde otro módulo. */
export const TABLAS = {
  nodos: { modulo: 'Planificación', boton: 'Añadir desde la PBS…' },
  ensayos: { modulo: 'V&V', boton: 'Añadir desde V&V…' },
  capacidades: { modulo: 'Requisitos', boton: 'Añadir desde Requisitos…' },
  incrementos: { modulo: 'Planificación y Calificación', boton: 'Añadir desde Planificación o Calificación…' },
};
/* Campos copiados que, si cambian en el origen, provocan el aviso. */
export const VIGILADOS = { nodos: ['nombre', 'codigo', 'trl', 'fechaLista'], ensayos: ['nombre'], capacidades: ['nombre', 'corto'], incrementos: ['nombre', 'fecha'] };
/* Módulo de origen de una ref (para los textos). */
export const moduloDeRef = ref => ({ plan: 'Planificación', vv: 'V&V', req: 'Requisitos', cal: 'Calificación' })[String(ref).split(':')[0]] || 'otro módulo';

const TIPO_VV = { ensayo: 'Ensayo', analisis: 'Análisis', inspeccion: 'Inspección', demostracion: 'Demostración' };
const TIPO_CAL = { sistema: 'Sistema', subsistema: 'Subsistema', equipo: 'Equipo' };
const sub = (...xs) => xs.filter(x => x != null && x !== '').join(' · ');

/* Objetos del origen que pueden crear filas de esa tabla: [{ ref, idBase, titulo, sub, campos }].
   fuentes: { pbs: [{ id, nombre, tipo, trl, fin }], vv: resumen de V&V, req: documento de Requisitos, planHitos: [{ id, nodo, nombre, fecha, raiz? }] (raiz: hito de un nodo raíz = revisión del proyecto), cal: resumen de Calificación } */
export function candidatos(tabla, fuentes = {}) {
  const f = fuentes || {};
  if (tabla === 'nodos') return (f.pbs || []).map(n => ({ ref: 'plan:' + n.id, idBase: n.id, titulo: n.nombre || n.id, sub: sub(n.tipo, n.trl ? 'TRL ' + n.trl : '', n.fin ? 'fin ' + n.fin : ''),
    campos: { nombre: n.nombre || n.id, codigo: n.id, trl: n.trl || 1, fechaLista: n.fin || '' } }));
  if (tabla === 'ensayos') return (f.vv?.ensayos || []).map(t => ({ ref: 'vv:' + t.id, idBase: t.id, titulo: t.nombre || t.id, sub: sub(t.id, TIPO_VV[t.tipo] || t.tipo, t.entorno),
    campos: { nombre: t.nombre || t.id, tipo: 'desarrollo' } }));
  if (tabla === 'capacidades') return Object.values(f.req?.requisitos || {}).filter(r => r && r.id && !['Eliminado', 'Rechazado'].includes(r.estado))
    .sort((a, b) => String(a.id).localeCompare(String(b.id), 'es', { numeric: true }))
    .map(r => ({ ref: 'req:' + r.id, idBase: r.id, titulo: r.titulo || r.id, sub: sub(r.id, r.nivel, r.estado), campos: { nombre: r.titulo || r.id, corto: r.id },
      ...(r.rev != null ? { version: 'rev ' + r.rev } : {}) }));
  if (tabla === 'incrementos') return [
    ...(f.planHitos || []).map(h => ({ ref: 'plan:hito/' + h.id, idBase: h.id, titulo: h.nombre || h.id, sub: sub(h.raiz ? 'Revisión del proyecto' : 'Hito de planificación', h.fecha), campos: { nombre: h.nombre || h.id, fecha: h.fecha || '', tipo: h.raiz ? 'revision' : 'hito-plan' } })),
    ...(f.cal?.elementos || []).map(e => ({ ref: e.ref, idBase: e.nombre || String(e.ref).split('/').pop(), titulo: e.nombre || e.ref, sub: sub('Calificación', TIPO_CAL[e.tipo] || e.tipo, e.programa),
      campos: { nombre: e.nombre || e.ref, tipo: e.tipo === 'sistema' ? 'calificacion-sistema' : 'calificacion-componente' } }))];
  return [];
}

/* Versiones de la traza road:<id> ↔ origen (como las del panel de trazas: la revisión del requisito), o null. */
export const versionesTraza = (de, cand) => cand?.version != null ? { [cand.ref]: cand.version } : null;

/* Id legible y libre en la tabla: mayúsculas, sin acentos, espacios → «-»; si está usado, -2, -3… */
export function idLibre(base, usados) {
  const b = String(base ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9_.-]/g, '') || 'ELEMENTO';
  if (!usados.has(b)) return b;
  for (let i = 2; ; i++) if (!usados.has(b + '-' + i)) return b + '-' + i;
}
/* Fila nueva del borrador: la fila por defecto de la tabla con los campos copiados y un id libre (queda en «usados»). */
export function filaNueva(tabla, cand, usados, base = {}) {
  const fila = { ...base, ...cand.campos, id: idLibre(cand.idBase, usados) };
  usados.add(fila.id); return fila;
}
/* Id de Roadmap del elemento ya creado desde ese objeto (por su foto o por una traza activa con un id de la tabla), o null. */
export function enRoadmap(cand, tabla, { fotos = {}, enlaces = [], ids = new Set() } = {}) {
  for (const [k, f] of Object.entries(fotos || {})) { const [t, ...r] = k.split('/'); if (t === tabla && f?.ref === cand.ref && ids.has(r.join('/'))) return r.join('/'); }
  for (const e of enlaces || []) {
    if (e.activo === false) continue;
    const otro = e.de === cand.ref ? e.a : e.a === cand.ref ? e.de : null;
    if (otro && String(otro).startsWith('road:') && ids.has(String(otro).slice(5))) return String(otro).slice(5);
  }
  return null;
}
/* Elementos cuyo origen cambió desde la foto: [{ clave, tabla, id, ref, antes, ahora, campos, falta }].
   Solo cuentan los campos vigilados que tiene la foto; falta: el objeto ya no está en su módulo. */
export function cambios(fotos, actuales, ids = null) {
  const out = [];
  for (const [clave, f] of Object.entries(fotos || {})) {
    const [tabla, ...r] = clave.split('/'), id = r.join('/'), ahora = actuales.get(f?.ref);
    if (!f || !VIGILADOS[tabla] || (ids && !(ids[tabla] || new Set()).has(id))) continue;  // ids: { tabla: Set } de lo que hay en Roadmap
    if (!ahora) { out.push({ clave, tabla, id, ref: f.ref, antes: f.campos, ahora: null, campos: [], falta: true }); continue; }
    const campos = VIGILADOS[tabla].filter(k => k in (f.campos || {}) && String(f.campos[k] ?? '') !== String(ahora[k] ?? ''));
    if (campos.length) out.push({ clave, tabla, id, ref: f.ref, antes: f.campos, ahora, campos, falta: false });
  }
  return out;
}

/* Lee lo que necesita cada tabla de los módulos de origen (su API pública): { fuentes, falta: [textos] }.
   m: { io, P, PL, VV, RQ, CAL } (los publico.js de Planificación, V&V, Requisitos y Calificación). */
const FALTA = mod => mod + ': sin resumen publicado (se publica al abrir ese módulo con permiso de edición)';
export async function cargarOrigen(tabla, { io, P, PL, VV, RQ, CAL }) {
  const leer = f => Promise.resolve().then(f).catch(() => null), falta = [], fuentes = {};
  if (tabla === 'nodos') {
    const [res, pbs] = await Promise.all([leer(() => PL.leerResumen(io, P)), leer(() => PL.leerPBS(io, P))]);
    const dePbs = pbs ? PL.nodos(pbs) : [], trl = new Map(dePbs.map(n => [n.id, n.trl ?? null]));
    const base = res?.nodos?.length ? res.nodos : dePbs;
    if (!base.length) falta.push(FALTA('Planificación'));
    fuentes.pbs = base.map(n => ({ id: n.id, nombre: n.nombre, tipo: n.tipo, fin: n.fin || '', trl: trl.get(n.id) ?? n.trl ?? null }));
  } else if (tabla === 'ensayos') {
    fuentes.vv = await leer(() => VV.leerResumen(io, P)); if (!fuentes.vv) falta.push(FALTA('V&V'));
  } else if (tabla === 'capacidades') {
    fuentes.req = await leer(() => RQ.leerOficial(io, P)); if (!fuentes.req) falta.push(FALTA('Requisitos'));
  } else if (tabla === 'incrementos') {
    const [res, cal] = await Promise.all([leer(() => PL.leerResumen(io, P)), leer(() => CAL.leerResumen(io, P))]);
    if (!res) falta.push(FALTA('Planificación')); if (!cal) falta.push(FALTA('Calificación'));
    const raices = new Set((res?.nodos || []).filter(n => !n.padre).map(n => String(n.id)));
    fuentes.planHitos = res ? PL.hitos(res).map(h => raices.has(String(h.nodo)) ? { ...h, raiz: true } : h) : []; fuentes.cal = cal;
  }
  return { fuentes, falta };
}

if (typeof window !== 'undefined') window.ORIGENES = { versionesTraza, TABLAS, VIGILADOS, moduloDeRef, candidatos, idLibre, filaNueva, enRoadmap, cambios };
