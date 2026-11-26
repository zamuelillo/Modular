/* =====================================================================
   Redacción EARS, criterio numérico (modelo de Vértice) y márgenes SWaP.
   Portado del Redactor de requisitos. Sin dependencias del DOM.
   ===================================================================== */

export const DIMS = {
  size: { lbl: 'Size', mag: 'Volume', es: 'Volumen' },
  weight: { lbl: 'Weight', mag: 'Mass', es: 'Masa' },
  power: { lbl: 'Power', mag: 'Power', es: 'Potencia' }
};
export const MADUREZ = ['Estimado', 'Calculado', 'Medido'];
/* Configuración del proyecto: tolerancias automáticas, crecimiento por madurez y unidades SWaP. */
export const REDACCION_DEF = { tol: { acc: 10, lim: 25 }, swapTol: { acc: 5, lim: 10 }, crecimiento: { Estimado: 20, Calculado: 10, Medido: 5 }, unidades: { size: 'L', weight: 'kg', power: 'W' } };

export const num = v => { v = String(v ?? '').trim().replace(',', '.'); return v === '' ? NaN : Number(v); };
export const rnd = x => isFinite(x) ? Number(Number(x).toPrecision(6)) : x;
export const fmt = x => isFinite(x) ? String(rnd(x)) : '';
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const stripThe = s => String(s || '').trim().replace(/^the\s+/i, '');
const t = s => String(s ?? '').trim();

export const earsVacio = () => ({ where: '', while: '', when: '', if: '', the: '', accion: '', conector: '', op: '', valor: '', unidad: '' });
export const criterioVacio = () => ({ nombre: '', dir: '', obj: '', unidad: '', acc: '', lim: '' });
export const dimVacia = () => ({ on: false, asignado: '', actual: '', madurez: 'Estimado', acc: '', lim: '' });
export const swapVacio = () => ({ on: false, size: dimVacia(), weight: dimVacia(), power: dimVacia() });

/* Completa los campos de redacción de un requisito (versiones anteriores o datos parciales). */
export function completar(r) {
  r.modo = r.modo === 'ears' ? 'ears' : r.modo === 'libre' ? 'libre' : (r.ears ? 'ears' : 'libre');
  r.ears = Object.assign(earsVacio(), r.ears || {});
  r.criterio = Object.assign(criterioVacio(), r.criterio || {});
  const s = r.swap || {}; r.swap = { on: !!s.on }; for (const d in DIMS) r.swap[d] = Object.assign(dimVacia(), s[d] || {});
  r.fuenteExterna = t(r.fuenteExterna);
  return r;
}

// ---------------------------------------------------------------- EARS
export function patron(e) {
  const k = ['where', 'while', 'when', 'if'].filter(x => t(e[x]));
  if (!k.length) return 'Ubiquitous';
  if (k.length > 1) return 'Complex';
  return { where: 'Optional feature', while: 'State-driven', when: 'Event-driven', if: 'Unwanted behaviour' }[k[0]];
}
export function restriccionTexto(e) { const op = e.op === '≤' || e.op === '≥' ? e.op : ''; return [e.conector, op, e.valor, e.unidad].map(t).filter(Boolean).join(' '); }
/* Frase EARS: (Where X, )(while X, )(when X, )(if X, then )the S shall A [conector op valor unidad]. */
export function earsTexto(e, sujeto = 'system') {
  const cl = [];
  if (t(e.where)) cl.push('where ' + t(e.where));
  if (t(e.while)) cl.push('while ' + t(e.while));
  if (t(e.when)) cl.push('when ' + t(e.when));
  if (t(e.if)) cl.push('if ' + t(e.if));
  const c = restriccionTexto(e);
  const main = `the ${stripThe(e.the) || sujeto} shall ${t(e.accion) || '…'}${c ? ' ' + c : ''}`;
  let s = cl.length ? cl.join(', ') + (t(e.if) ? ', then ' : ', ') + main : main;
  s = cap(s.trim()); if (!/[.!?]$/.test(s)) s += '.';
  return s;
}
export function parseEars(txt) {
  txt = t(txt).replace(/\.$/, '');
  const m = txt.match(/^(?:where (.+?),\s*)?(?:while (.+?),\s*)?(?:when (.+?),\s*)?(?:if (.+?),\s*then\s+)?the (.+?) shall (.+)$/i);
  if (!m) return null;
  const e = { where: m[1] || '', while: m[2] || '', when: m[3] || '', if: m[4] || '', the: m[5], accion: m[6], conector: '', op: '', valor: '', unidad: '' };
  const c = e.accion.match(/^(.*?)(?:\s+(within|in|of|at|by|for|to|with|under|over|from))?\s*(≤|≥|<=|>=)\s*([\d.,]+)\s*([^\s]*)$/i);
  if (c) { e.accion = c[1].trim(); e.conector = c[2] || ''; e.op = c[3].startsWith('<') || c[3] === '≤' ? '≤' : '≥'; e.valor = c[4]; e.unidad = c[5] || ''; }
  return e;
}
/* Texto del requisito según el modo. */
export const textoDe = (r, sujeto) => r.modo === 'ears' ? earsTexto(r.ears, sujeto) : t(r.texto);

// ---------------------------------------------------------------- criterios (modelo de Vértice: objetivo / aceptable / límite)
export function criterioDe(r, cfg = REDACCION_DEF) {
  const tol = cfg.tol; let dir, obj, unidad, fuente;
  if (r.modo === 'ears') { if (r.ears.op !== '≤' && r.ears.op !== '≥') return null; dir = r.ears.op === '≤' ? '<=' : '>='; obj = num(r.ears.valor); unidad = t(r.ears.unidad); fuente = 'EARS'; }
  else { if (r.criterio.dir !== '<=' && r.criterio.dir !== '>=') return null; dir = r.criterio.dir; obj = num(r.criterio.obj); unidad = t(r.criterio.unidad); fuente = 'Manual'; }
  const f = dir === '<=' ? 1 : -1, a = num(r.criterio.acc), l = num(r.criterio.lim);
  const nombre = t(r.criterio.nombre) || (r.modo === 'ears' ? cap(t(r.ears.accion)).slice(0, 48) : '') || 'Value';
  return { nombre, unidad, dir, obj, acc: isNaN(a) ? rnd(obj * (1 + f * tol.acc / 100)) : a, lim: isNaN(l) ? rnd(obj * (1 + f * tol.lim / 100)) : l, accAuto: isNaN(a), limAuto: isNaN(l), fuente };
}
export function criterioSwap(r, d, cfg = REDACCION_DEF) {
  const s = r.swap[d]; if (!r.swap.on || !s.on) return null;
  const tol = cfg.swapTol, A = num(s.asignado), a = num(s.acc), l = num(s.lim);
  return { nombre: DIMS[d].mag, unidad: cfg.unidades[d], dir: '<=', obj: A, acc: isNaN(a) ? rnd(A * (1 + tol.acc / 100)) : a, lim: isNaN(l) ? rnd(A * (1 + tol.lim / 100)) : l, accAuto: isNaN(a), limAuto: isNaN(l), fuente: 'SWaP-' + DIMS[d].lbl };
}
export const criteriosDe = (r, cfg) => [criterioDe(r, cfg), ...Object.keys(DIMS).map(d => criterioSwap(r, d, cfg))].filter(Boolean);
export const dimsActivas = r => r.swap?.on ? Object.keys(DIMS).filter(d => r.swap[d]?.on) : [];

/* Margen SWaP: previsto = actual × (1 + crecimiento por madurez); reparto entre los hijos. */
export function calculoSwap(r, d, hijos = [], cfg = REDACCION_DEF) {
  const s = r.swap[d], A = num(s.asignado), act = num(s.actual), g = cfg.crecimiento[s.madurez] ?? 0;
  const prev = isNaN(act) ? NaN : act * (1 + g / 100), margen = A - prev;
  const kids = hijos.filter(k => k.swap?.on && k.swap[d]?.on);
  const asignadoHijos = kids.reduce((x, k) => x + (num(k.swap[d].asignado) || 0), 0);
  return { A, act, g, prev, margen, pct: A ? margen / A * 100 : NaN, kids, hijos: asignadoHijos };
}

/* Comprobaciones de redacción, criterio y SWaP: { errs, avisos }. */
export function comprobar(r, { hijos = [], padre = null, cfg = REDACCION_DEF } = {}) {
  const out = { errs: [], avisos: [] }, add = (k, m) => out[k].push(m);
  const chk = (c, lbl) => {
    if (!isFinite(c.obj)) return add('errs', `${lbl}: el objetivo no es un número`);
    if (!isFinite(c.acc) || !isFinite(c.lim)) return add('errs', `${lbl}: aceptable y límite deben ser números`);
    const ok = c.dir === '<=' ? (c.obj <= c.acc && c.acc <= c.lim) : (c.obj >= c.acc && c.acc >= c.lim);
    if (!ok) add('errs', `${lbl}: con ${c.dir === '<=' ? '≤' : '≥'} debe cumplirse objetivo ${c.dir === '<=' ? '≤' : '≥'} aceptable ${c.dir === '<=' ? '≤' : '≥'} límite (${fmt(c.obj)} / ${fmt(c.acc)} / ${fmt(c.lim)})`);
  };
  if (r.modo === 'ears') {
    if (!t(r.ears.accion)) add('errs', 'EARS: falta la acción (qué debe hacer)');
    if ((r.ears.op === '≤' || r.ears.op === '≥') && !t(r.ears.valor)) add('errs', 'EARS: la restricción tiene operador pero no valor');
    if (t(r.ears.valor) && !(r.ears.op === '≤' || r.ears.op === '≥')) add('avisos', 'EARS: hay valor sin operador ≤/≥: no genera criterio para Vértice');
    if (/\b(and|or)\b/i.test(r.ears.accion || '')) add('avisos', 'La acción contiene «and/or»: puede que sean dos requisitos');
  } else if (!t(r.texto)) add('errs', 'Falta el texto del requisito');
  else if (!/\bshall\b/i.test(r.texto)) add('avisos', 'Sin «shall»: no es una obligación EARS');
  const c = criterioDe(r, cfg); if (c) chk(c, 'Criterio');
  if (r.swap?.on) {
    const dims = dimsActivas(r); if (!dims.length) add('avisos', 'SWaP activado sin ninguna dimensión marcada');
    dims.forEach(d => {
      const sc = criterioSwap(r, d, cfg), u = cfg.unidades[d];
      if (!isFinite(sc.obj) || sc.obj <= 0) return add('errs', `SWaP ${DIMS[d].lbl}: falta la asignación`);
      chk(sc, `SWaP ${DIMS[d].lbl}`);
      const k = calculoSwap(r, d, hijos, cfg);
      if (isFinite(k.margen) && k.margen < 0) add('avisos', `SWaP ${DIMS[d].lbl}: previsto ${fmt(k.prev)} ${u} (actual + ${k.g} % por madurez) supera la asignación de ${fmt(k.A)} ${u}`);
      if (k.kids.length && k.hijos > k.A) add('avisos', `SWaP ${DIMS[d].lbl}: los hijos tienen asignados ${fmt(k.hijos)} ${u}, más que los ${fmt(k.A)} ${u} de este requisito`);
      if (padre && padre.swap?.on && !padre.swap[d]?.on) add('avisos', `SWaP ${DIMS[d].lbl}: el padre ${padre.id} no reparte esta dimensión`);
    });
  }
  return out;
}
/* ¿Algún hijo recibe más de lo asignado? (punto ámbar en el diagrama) */
export const sobrerrepartido = (r, hijos, cfg) => dimsActivas(r).some(d => { const k = calculoSwap(r, d, hijos, cfg); return k.kids.length && k.hijos > k.A; });

/* Representación legible de los campos compuestos (conflictos, revisiones). */
export function resumenCampo(k, v) {
  if (v == null || v === '') return '—';
  if (k === 'ears' && typeof v === 'object') return earsTexto(Object.assign(earsVacio(), v), '…');
  if (k === 'criterio' && typeof v === 'object') { const c = v, x = [c.nombre, c.dir && c.obj !== '' ? `${c.dir === '<=' ? '≤' : '≥'} ${c.obj} ${c.unidad || ''}`.trim() : '', c.acc !== '' ? 'acept. ' + c.acc : '', c.lim !== '' ? 'lím. ' + c.lim : ''].filter(Boolean); return x.join(' · ') || '—'; }
  if (k === 'swap' && typeof v === 'object') { if (!v.on) return 'Sin SWaP'; const x = Object.keys(DIMS).filter(d => v[d]?.on).map(d => `${DIMS[d].lbl} ${v[d].asignado || '?'} (actual ${v[d].actual || '?'}, ${v[d].madurez})`); return x.join(' · ') || 'SWaP sin dimensiones'; }
  if (k === 'modo') return v === 'ears' ? 'EARS' : 'Texto libre';
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}
