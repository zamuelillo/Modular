/* =====================================================================
   Roadmap por iteraciones (lógica pura, sin DOM): ventanas de oportunidad de las infraestructuras, ensayos que se
   hacen en ellas, hitos (incrementos y calificación) con su fecha posible y su estado, causas, novedades sin revisar,
   decisiones de iteración y movimientos de ventana. SinerMap la usa a través de window.ITERACIONES (js/app.js).
   Cadena: componente listo ─► ensayo en la primera ventana en la que cabe ─► hito (+ hitos requeridos y bloqueos).
   ===================================================================== */

export const TIPOS_HITO = ['demostrador', 'IOC', 'bloque', 'mejora', 'FOC', 'calificacion-componente', 'calificacion-sistema'];
export const ESTADOS_VENTANA = ['prevista', 'confirmada', 'cancelada'];
export const TIPOS_ENSAYO = ['desarrollo', 'calificacion', 'sistema'];
export const ACCIONES = ['pasar', 'mantener', 'sacar', 'replanificar'];
export const iteracionVacia = () => ({ decisiones: [], revisado: {}, movimientos: [] });

// ---------------------------------------------------------------- fechas (AAAA-MM-DD, UTC)
const RE = /^\d{4}-\d{2}-\d{2}$/;
const p = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const iso = dt => dt.toISOString().slice(0, 10);
export const fechaValida = s => typeof s === 'string' && RE.test(s) && iso(p(s)) === s;
/* Como D.add de SinerMap: mismo día del mes, ajustado al último día si no existe. */
export function sumarMeses(s, n) {
  const dt = p(s), dia = dt.getUTCDate(); dt.setUTCDate(1); dt.setUTCMonth(dt.getUTCMonth() + Math.round(n));
  const ult = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate(); dt.setUTCDate(Math.min(dia, ult)); return iso(dt);
}
export const sumarDias = (s, n) => { const dt = p(s); dt.setUTCDate(dt.getUTCDate() + n); return iso(dt); };
export const meses = (a, b) => (p(b) - p(a)) / 86400000 / 30.4375;
const max = (...fs) => fs.filter(Boolean).sort().at(-1) || null;

// ---------------------------------------------------------------- migración
/* Escenarios guardados antes de las ventanas: una ventana V1 por infraestructura (sin el retraso simulado, que entra
   en la evaluación por ctx.retrasoInfra) y la tabla de ensayos vacía. Devuelve true si cambió algo. */
export function migrarEscenario(ds) {
  let cambio = false;
  if (!Array.isArray(ds.ventanas)) {
    ds.ventanas = (ds.infraestructuras || []).filter(i => fechaValida(i.fechaDisponible)).map(i => {
      const fin = sumarMeses(i.fechaDisponible, +i.duracionMeses || 1);
      return { infra: i.id, id: 'V1', inicioPlan: i.fechaDisponible, finPlan: fin, inicio: i.fechaDisponible, fin, estado: 'confirmada', paralelos: 1 };
    });
    cambio = true;
  }
  if (!Array.isArray(ds.ensayos)) { ds.ensayos = []; cambio = true; }
  return cambio;
}

// ---------------------------------------------------------------- evaluación
const lista = v => Array.isArray(v) ? v : [];
/* Orden topológico de los hitos por «requiere» (los ciclos los rechaza la validación; aquí se cortan). */
function ordenHitos(hitos) {
  const por = new Map(hitos.map(h => [h.id, h])), out = [], marca = new Map();
  const visita = h => { if (marca.get(h.id)) return; marca.set(h.id, 1); for (const r of lista(h.requiere)) if (por.has(r)) visita(por.get(r)); out.push(h); };
  hitos.forEach(visita); return out;
}

/* ctx = { hoy, margenMeses, mesesPorTRL, retrasoNodo, retrasoInfra, bloqueosHito } */
export function evaluar(ds, ctx) {
  const { hoy, margenMeses = 1, mesesPorTRL = 18, retrasoNodo = {}, retrasoInfra = {}, bloqueosHito = {} } = ctx;
  const nodos = new Map(lista(ds.nodos).map(n => [n.id, n])), fams = new Map(lista(ds.familias).map(f => [f.id, f]));
  const hitos = lista(ds.incrementos), ensayos = lista(ds.ensayos);
  const trlEnsayo = nid => { const t = lista(ds.dependencias).filter(d => d.nodo === nid).map(d => +fams.get(d.familia)?.trlRequerido || 0); return t.length ? Math.max(...t) : 6; };
  /* Componente listo: { fecha, texto } o null si ya está listo (no condiciona). Nunca antes de hoy. */
  const listo = (nid, trlObj) => {
    const n = nodos.get(nid); if (!n) return null;
    const r = +retrasoNodo[nid] || 0; let f = null, como = '';
    if (n.fechaLista && n.fechaLista > hoy) { f = n.fechaLista; como = 'fecha estimada'; }
    else if (!n.fechaLista) { const gap = Math.max(0, (+trlObj || 0) - (+n.trl || 0)); if (gap > 0) { f = sumarMeses(hoy, gap * mesesPorTRL); como = `TRL ${n.trl}→${trlObj}, estimación`; } }
    if (r > 0) { f = sumarMeses(f || hoy, r); como += (como ? '; ' : '') + `+${r} m por fallo simulado`; }
    return f ? { fecha: f, texto: `${n.codigo || n.id} listo el ${f} (${como})` } : null;
  };

  // Ensayos: por inicio más temprano, luego por la fecha del primer hito que los usa, luego por id
  const fechaUso = id => hitos.filter(h => lista(h.ensayos).includes(id)).map(h => h.fecha).sort()[0] || '9999-12-31';
  const cola = ensayos.map(e => ({ e, temprano: (e.nodo && listo(e.nodo, trlEnsayo(e.nodo))?.fecha) || hoy, uso: fechaUso(e.id) }))
    .sort((a, b) => a.temprano.localeCompare(b.temprano) || a.uso.localeCompare(b.uso) || String(a.e.id).localeCompare(String(b.e.id)));
  const carriles = new Map(), resE = {};
  for (const { e, temprano } of cola) {
    // Sin datos reales aún: el ensayo de hitos que ya han pasado se da por hecho
    const usos = hitos.filter(h => lista(h.ensayos).includes(e.id));
    if (usos.length && usos.every(h => h.fecha <= hoy)) { resE[e.id] = { infra: e.infra, ventana: null, inicio: null, fin: null, perdidas: [], hecho: true }; continue; }
    const dur = Math.max(1, +e.duracionSemanas || 1) * 7, r = +retrasoInfra[e.infra] || 0;
    const vs = lista(ds.ventanas).filter(v => v.infra === e.infra && v.estado !== 'cancelada')
      .map(v => ({ ...v, inicio: sumarMeses(v.inicio, r), fin: sumarMeses(v.fin, r) })).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const out = { infra: e.infra, ventana: null, inicio: null, fin: null, perdidas: [] };
    for (const v of vs) {
      const k = v.infra + '/' + v.id; if (!carriles.has(k)) carriles.set(k, Array.from({ length: Math.max(1, +v.paralelos || 1) }, () => v.inicio));
      const cs = carriles.get(k), i = cs.indexOf([...cs].sort()[0]), ini = max(temprano, v.inicio, cs[i]), fin = sumarDias(ini, dur);
      if (fin <= v.fin) { cs[i] = fin; Object.assign(out, { ventana: v.id, inicio: ini, fin }); break; }
      if (v.fin < hoy) continue; // ventanas ya pasadas: no se cuentan como perdidas
      out.perdidas.push({ ventana: v.id, motivo: v.fin < sumarDias(temprano, dur) ? 'no-listo' : 'llena' });
    }
    resE[e.id] = out;
  }

  // Hitos en orden de requisitos
  const resH = {};
  for (const h of ordenHitos(hitos)) {
    const trl = +fams.get(h.familia)?.trlRequerido || 6, fac = [], bloq = [];
    for (const nid of [...new Set([...lista(h.nodos), h.nodo].filter(Boolean))]) { const l = listo(nid, trl); if (l) fac.push({ clave: 'nodo:' + nid, texto: l.texto, fecha: l.fecha }); }
    for (const eid of lista(h.ensayos)) {
      const e = resE[eid]; if (!e || e.hecho) continue;
      const perd = e.perdidas.map(x => `; pierde ${x.ventana} (${x.motivo === 'llena' ? 'llena' : 'no está listo'})`).join('');
      if (!e.ventana) bloq.push({ clave: 'sinventana:' + eid, texto: `${eid} no cabe en ninguna ventana de ${e.infra}${perd}`, fecha: null });
      else fac.push({ clave: 'ensayo:' + eid, texto: `${eid} en la ventana ${e.ventana} de ${e.infra}, fin ${e.fin}${perd}`, fecha: e.fin });
    }
    for (const rid of lista(h.requiere)) {
      const r = resH[rid]; if (!r || r.estado === 'cumplido') continue;
      if (r.bloqueante || r.estado === 'no-entra') (r.bloqueante ? bloq : fac).push({ clave: 'requiere:' + rid, texto: `Requiere ${rid} (no entra)`, fecha: r.bloqueante ? null : r.fechaPosible });
      else fac.push({ clave: 'requiere:' + rid, texto: `Requiere ${rid}, posible el ${r.fechaPosible}`, fecha: r.fechaPosible });
    }
    lista(bloqueosHito[h.id]).forEach((t, i) => bloq.push({ clave: 'bloqueo:' + i, texto: t, fecha: null }));
    const crudo = max(...fac.map(f => f.fecha)), fechaPosible = max(hoy, crudo), bloqueante = bloq.length > 0;
    const estado = h.fecha <= hoy && (!crudo || crudo <= h.fecha) && !bloqueante ? 'cumplido'
      : bloqueante || fechaPosible > h.fecha ? 'no-entra' : meses(fechaPosible, h.fecha) < margenMeses ? 'riesgo' : 'entra';
    const umbral = sumarMeses(h.fecha, -margenMeses);
    const causas = [...bloq, ...fac.filter(f => f.fecha > umbral).sort((a, b) => b.fecha.localeCompare(a.fecha))];
    resH[h.id] = { estado, fechaPosible, causas, origen: 'previsto', bloqueante };
  }
  return { hitos: resH, ensayos: resE };
}

export const huella = h => h.estado + '|' + h.causas.map(c => c.clave).sort().join(',');
/* Hitos con novedad: sin revisar y en riesgo o sin entrar, o con una huella distinta de la revisada. */
export function novedades(ev, revisado = {}) {
  return Object.entries(ev?.hitos || {}).filter(([id, h]) => revisado[id] === undefined ? (h.estado === 'riesgo' || h.estado === 'no-entra') : revisado[id] !== huella(h)).map(([id]) => id);
}

// ---------------------------------------------------------------- decisiones de iteración
const LISTA_DE = { capacidad: 'capacidades', nodo: 'nodos', ensayo: 'ensayos' };
/* Lo que se puede pasar a otra iteración o sacar de un hito. */
export const elementosDe = h => [...lista(h.capacidades).map(id => ({ tipo: 'capacidad', id })), ...lista(h.nodos).map(id => ({ tipo: 'nodo', id })), ...lista(h.ensayos).map(id => ({ tipo: 'ensayo', id }))];
/* dec = { hito, accion, elemento?, destino?, fecha?, motivo }: cambia ds.incrementos o lanza un error legible. */
export function aplicarDecision(ds, dec) {
  const hs = lista(ds.incrementos), h = hs.find(x => x.id === dec.hito);
  if (!h) throw new Error('El hito no existe');
  if (!String(dec.motivo || '').trim()) throw new Error('Indica el motivo de la decisión');
  if (!ACCIONES.includes(dec.accion)) throw new Error('Acción no válida');
  if (dec.accion === 'mantener') return;
  if (dec.accion === 'replanificar') {
    if (!fechaValida(dec.fecha)) throw new Error('Indica una fecha válida');
    if (dec.fecha === h.fecha) throw new Error('La fecha nueva es la misma que la actual');
    h.fecha = dec.fecha; return;
  }
  const k = LISTA_DE[dec.elemento?.tipo], id = dec.elemento?.id;
  if (!k || !lista(h[k]).includes(id)) throw new Error('Ese elemento no está en el hito');
  if (dec.accion === 'pasar') {
    const d = hs.find(x => x.id === dec.destino);
    if (!d || d === h || d.familia !== h.familia || !(d.fecha > h.fecha)) throw new Error('El destino tiene que ser un hito posterior de la misma familia');
    d[k] = lista(d[k]); if (!d[k].includes(id)) d[k].push(id);
  }
  h[k] = h[k].filter(x => x !== id);
}

// ---------------------------------------------------------------- ventanas
/* Cambia las fechas actuales y el estado de una ventana (el plan no cambia). → { de, a } */
export function moverVentana(ds, { infra, ventana, inicio, fin, estado }) {
  const v = lista(ds.ventanas).find(x => x.infra === infra && x.id === ventana);
  if (!v) throw new Error('La ventana no existe');
  if (!fechaValida(inicio) || !fechaValida(fin)) throw new Error('Indica fechas válidas');
  if (fin < inicio) throw new Error('El fin de la ventana no puede ser anterior al inicio');
  if (!ESTADOS_VENTANA.includes(estado)) throw new Error('El estado de la ventana no es válido');
  const de = { inicio: v.inicio, fin: v.fin, estado: v.estado }; Object.assign(v, { inicio, fin, estado });
  return { de, a: { inicio, fin, estado } };
}
