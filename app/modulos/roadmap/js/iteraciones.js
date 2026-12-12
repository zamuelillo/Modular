/* =====================================================================
   Roadmap por iteraciones (lógica pura, sin DOM): ventanas de oportunidad de las infraestructuras, ensayos que se
   hacen en ellas, hitos (incrementos y calificación) con su fecha posible y su estado, causas, novedades sin revisar,
   decisiones de iteración y movimientos de ventana. SinerMap la usa a través de window.ITERACIONES (js/app.js).
   Cadena: componente listo ─► ensayo en la primera ventana en la que cabe ─► hito (+ hitos requeridos y bloqueos).
   ===================================================================== */

/* Tipos de hito por categoría (2.0.33). Entrega: pone capacidades en servicio. Calificación: depende de ensayos y de un
   nodo. Proyecto: revisiones y hitos que vienen de Planificación (solo fecha; van en la familia que se elija).
   sinermap.js (script clásico) repite esta tabla en HITOS: si cambia aquí, cambia allí. */
export const CATEGORIAS_HITO = [{ id: 'entrega', nombre: 'Entrega de producto' }, { id: 'calificacion', nombre: 'Calificación' }, { id: 'proyecto', nombre: 'Proyecto' }];
export const HITOS = {
  demostrador: { nombre: 'Demostrador', cat: 'entrega' }, IOC: { nombre: 'IOC', cat: 'entrega' }, bloque: { nombre: 'Bloque', cat: 'entrega' },
  mejora: { nombre: 'Mejora', cat: 'entrega' }, FOC: { nombre: 'FOC', cat: 'entrega' },
  'calificacion-componente': { nombre: 'Componente calificado', cat: 'calificacion' }, 'calificacion-sistema': { nombre: 'Calificación del sistema', cat: 'calificacion' },
  revision: { nombre: 'Revisión del proyecto', cat: 'proyecto' }, 'hito-plan': { nombre: 'Hito de planificación', cat: 'proyecto' },
};
export const TIPOS_HITO = Object.keys(HITOS);
export const categoriaHito = t => HITOS[t]?.cat || 'entrega';
export const nombreHito = t => HITOS[t]?.nombre || String(t ?? '');
export const ESTADOS_VENTANA = ['prevista', 'confirmada', 'cancelada'];
export const TIPOS_ENSAYO = ['desarrollo', 'calificacion', 'sistema'];
export const ACCIONES = ['pasar', 'mantener', 'sacar', 'replanificar'];
export const iteracionVacia = () => ({ decisiones: [], revisado: {}, movimientos: [] });
/* Iteración guardada con partes que faltan o con otro tipo: se completa para que las acciones no fallen. */
export function normalizarIteracion(it) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x), arr = v => Array.isArray(v) ? v.filter(obj) : [];
  return obj(it) ? { ...it, decisiones: arr(it.decisiones), revisado: obj(it.revisado) ? it.revisado : {}, movimientos: arr(it.movimientos) } : iteracionVacia();
}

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
  const { hoy, margenMeses = 1, mesesPorTRL = 18, retrasoNodo = {}, retrasoInfra = {}, bloqueosHito = {}, reales = {} } = ctx;
  const RN = reales.nodos || {}, RE = reales.ensayos || {}, RH = reales.hitos || {}, RC = reales.capacidades || {};
  const nodos = new Map(lista(ds.nodos).map(n => [n.id, n])), fams = new Map(lista(ds.familias).map(f => [f.id, f]));
  const hitos = lista(ds.incrementos), ensayos = lista(ds.ensayos);
  const trlEnsayo = nid => { const t = lista(ds.dependencias).filter(d => d.nodo === nid).map(d => +fams.get(d.familia)?.trlRequerido || 0); return t.length ? Math.max(...t) : 6; };
  /* Componente listo: { fecha, texto } o null si ya está listo (no condiciona). Nunca antes de hoy. */
  /* Datos de la PBS del nodo (solo las entradas utilizables: terminadas o con fecha de fin válida). */
  const pbsDe = nid => lista(RN[nid]).filter(x => +x.avance >= 100 || fechaValida(x.fin));
  const listo = (nid, trlObj) => {
    const n = nodos.get(nid); if (!n) return null;
    const r = +retrasoNodo[nid] || 0; let f = null, como = '';
    const pb = pbsDe(nid);
    if (pb.length) {
      const pend = pb.filter(x => !(+x.avance >= 100)).sort((a, b) => a.fin.localeCompare(b.fin)), u = pend.at(-1), cod = n.codigo || n.id;
      let txt = '';
      if (u) { f = max(hoy, u.fin); txt = u.fin > hoy ? `${cod}: la PBS prevé el fin el ${u.fin} (avance ${+u.avance || 0} %)` : `${cod}: en la PBS estaba previsto el ${u.fin} y va con retraso (avance ${+u.avance || 0} %)`; }
      if (r > 0) { f = sumarMeses(f || hoy, r); txt = (txt || `${cod}: terminado en la PBS`) + `; +${r} m por fallo simulado`; }
      return f ? { fecha: f, texto: txt, real: true } : null;
    }
    if (n.fechaLista && n.fechaLista > hoy) { f = n.fechaLista; como = 'fecha estimada'; }
    else if (!n.fechaLista) { const gap = Math.max(0, (+trlObj || 0) - (+n.trl || 0)); if (gap > 0) { f = sumarMeses(hoy, gap * mesesPorTRL); como = `TRL ${n.trl}→${trlObj}, estimación`; } }
    if (r > 0) { f = sumarMeses(f || hoy, r); como += (como ? '; ' : '') + `+${r} m por fallo simulado`; }
    return f ? { fecha: f, texto: `${n.codigo || n.id} listo el ${f} (${como})` } : null;
  };

  // Ensayos: por inicio más temprano, luego por la fecha del primer hito que los usa, luego por id
  const fechaUso = id => hitos.filter(h => lista(h.ensayos).includes(id)).map(h => h.fecha).sort()[0] || '9999-12-31';
  /* Resultado en V&V de las actividades enlazadas: la peor manda (fallo > pendiente > hecho). */
  /* Actividades enlazadas con la infraestructura (o con una de sus ventanas) en vez de con el ensayo: valen para el
     ensayo de esa infraestructura que no tiene actividad propia, si es solo uno; si son varios, no se sabe cuál es. */
  const vvInfra = inf => Object.keys(RE).filter(k => k === inf || k.startsWith(inf + '/')).flatMap(k => lista(RE[k]));
  const sinPropia = inf => ensayos.filter(e => e.infra === inf && !lista(RE[e.id]).length);
  const actsDe = e => lista(RE[e.id]).length ? lista(RE[e.id]) : sinPropia(e.infra).length === 1 ? vvInfra(e.infra) : [];
  const vvDe = id => {
    const e = ensayos.find(x => x.id === id), xs = e ? actsDe(e) : []; if (!xs.length) return null;
    const ult = xs.map(x => x.ultima?.fecha).filter(fechaValida).sort().at(-1) || null;
    // El estado de la actividad (st) ya tiene en cuenta la validez y las concesiones; el nivel de la ejecución no
    // Degradado cuenta como fallo (como en la sugerencia de V&V)
    const fallo = xs.filter(x => x.st === 'FALLO' || x.st === 'DEG');
    if (fallo.length) return { tipo: 'fallo', fecha: fallo.map(x => x.ultima?.fecha).filter(fechaValida).sort().at(-1) || null, deg: fallo.every(x => x.st === 'DEG') };
    if (xs.every(x => ['OK', 'DESV', 'CONC'].includes(x.st))) return { tipo: 'hecho', fecha: ult };
    return { tipo: 'pendiente' };
  };
  const cola = ensayos.map(e => { const v = vvDe(e.id); let temprano = (e.nodo && listo(e.nodo, trlEnsayo(e.nodo))?.fecha) || hoy;
    if (v?.tipo === 'fallo' && v.fecha) temprano = max(temprano, sumarDias(v.fecha, 1));
    return { e, v, temprano, uso: fechaUso(e.id) }; })
    .sort((a, b) => a.temprano.localeCompare(b.temprano) || a.uso.localeCompare(b.uso) || String(a.e.id).localeCompare(String(b.e.id)));
  const carriles = new Map(), resE = {};
  for (const { e, v: vv, temprano } of cola) {
    if (vv?.tipo === 'hecho') { resE[e.id] = { infra: e.infra, ventana: null, inicio: null, fin: null, perdidas: [], hecho: true, real: true, fecha: vv.fecha }; continue; }
    // Sin datos de V&V: el ensayo de hitos que ya han pasado se da por hecho
    const usos = hitos.filter(h => lista(h.ensayos).includes(e.id));
    if (!vv && usos.length && usos.every(h => h.fecha <= hoy)) { resE[e.id] = { infra: e.infra, ventana: null, inicio: null, fin: null, perdidas: [], hecho: true }; continue; }
    const dur = Math.max(1, +e.duracionSemanas || 1) * 7, r = +retrasoInfra[e.infra] || 0;
    const vs = lista(ds.ventanas).filter(v => v.infra === e.infra && v.estado !== 'cancelada')
      .map(v => ({ ...v, inicio: sumarMeses(v.inicio, r), fin: sumarMeses(v.fin, r) })).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const out = { infra: e.infra, ventana: null, inicio: null, fin: null, perdidas: [], ...(vv ? { real: true, vv: vv.tipo, fallo: vv.fecha || null, ...(vv.deg ? { deg: true } : {}) } : {}) };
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
    const trl = +fams.get(h.familia)?.trlRequerido || 6, fac = [], bloq = [], info = [], fuentes = [];
    for (const nid of [...new Set([...lista(h.nodos), h.nodo].filter(Boolean))]) { if (!nodos.has(nid)) continue; fuentes.push(pbsDe(nid).length > 0); const l = listo(nid, trl); if (l) fac.push({ clave: 'nodo:' + nid, texto: l.texto, fecha: l.fecha }); }
    for (const eid of lista(h.ensayos)) {
      const e = resE[eid]; if (!e) continue;
      fuentes.push(!!e.real);
      if (e.hecho) { if (e.real) (e.fecha ? fac : info).push({ clave: 'ensayo:' + eid, texto: e.fecha ? `${eid} hecho en V&V el ${e.fecha}` : `${eid} hecho en V&V`, fecha: e.fecha || null }); continue; }
      const perd = e.perdidas.map(x => `; pierde ${x.ventana} (${x.motivo === 'llena' ? 'llena' : 'no está listo'})`).join('');
      const vvt = e.vv === 'fallo' ? (e.deg ? (e.fallo ? `; resultado degradado en V&V el ${e.fallo}` : '; resultado degradado en V&V') : e.fallo ? `; la última ejecución falló el ${e.fallo}` : '; falló en V&V') : e.vv === 'pendiente' ? '; sin resultado en V&V' : '';
      if (!e.ventana) bloq.push({ clave: 'sinventana:' + eid, texto: `${eid} no cabe en ninguna ventana de ${e.infra}${perd}${vvt}`, fecha: null });
      else fac.push({ clave: 'ensayo:' + eid, texto: `${eid} en la ventana ${e.ventana} de ${e.infra}, fin ${e.fin}${perd}${vvt}`, fecha: e.fin });
    }
    for (const inf of [...new Set(lista(h.ensayos).map(eid => ensayos.find(e => e.id === eid)?.infra).filter(Boolean))]) {
      const acts = vvInfra(inf); if (!acts.length || sinPropia(inf).length < 2) continue;
      info.push({ clave: 'vvinfra:' + inf, texto: `${acts.map(a => a.ref).join(', ')} está enlazada con ${inf}, que tiene varios ensayos: enlázala con el ensayo concreto para que cuente`, fecha: null });
    }
    const cal = lista(RH[h.id]), calCompleta = cal.length > 0 && cal.every(c => c.completo);
    for (const c of cal) { fuentes.push(true); info.push({ clave: 'cal:' + c.ref, texto: c.completo ? `Calificación cerrada (${c.cerrados} de ${c.total})` : `Calificación: ${c.cerrados} de ${c.total} requisitos cerrados`, fecha: null }); }
    for (const rid of lista(h.requiere)) {
      const r = resH[rid]; if (!r || r.estado === 'cumplido') continue;
      if (r.bloqueante || r.estado === 'no-entra') (r.bloqueante ? bloq : fac).push({ clave: 'requiere:' + rid, texto: `Requiere ${rid} (no entra)`, fecha: r.bloqueante ? null : r.fechaPosible });
      else fac.push({ clave: 'requiere:' + rid, texto: `Requiere ${rid}, posible el ${r.fechaPosible}`, fecha: r.fechaPosible });
    }
    lista(bloqueosHito[h.id]).forEach((t, i) => bloq.push({ clave: 'bloqueo:' + i, texto: t, fecha: null }));
    // Requisitos de las capacidades que pone en servicio (enlazadas por traza con Requisitos)
    const rq = { total: 0, verificados: 0, fallidos: [], sinAprobar: [] };
    for (const cid of lista(h.capacidades)) {
      const rs = lista(RC[cid]); if (!rs.length) continue;
      fuentes.push(true);
      const ok = rs.filter(r => r.verificado).length, fa = rs.filter(r => r.fallido);
      rq.total += rs.length; rq.verificados += ok;
      info.push({ clave: 'cap:' + cid, texto: `${cid}: verificados ${ok} de ${rs.length}${fa.length ? `, ${fa.length} fallidos` : ''}`, fecha: null });
      for (const r of fa) if (!rq.fallidos.includes(r.id)) { rq.fallidos.push(r.id); info.push({ clave: 'reqfallo:' + r.id, texto: `${r.id}: verificación fallida`, fecha: null }); }
      for (const r of rs.filter(r => !r.aprobado)) if (!rq.sinAprobar.includes(r.id)) rq.sinAprobar.push(r.id);
      for (const r of rs.filter(r => r.revBaseline != null && r.rev !== r.revBaseline)) info.push({ clave: `reqcambio:${r.id}:${r.rev}`, texto: `${r.id} ha cambiado desde la baseline (rev ${r.revBaseline} → ${r.rev})`, fecha: null, novedad: true });
    }
    const crudo = max(...fac.map(f => f.fecha)), fechaPosible = max(hoy, crudo), bloqueante = bloq.length > 0;
    const umbral = sumarMeses(h.fecha, -margenMeses), hecho = h.fecha <= hoy && !bloqueante && (!crudo || crudo <= hoy);
    // Cumplido con retraso: todo está hecho, pero terminó después de la fecha objetivo
    let estado = hecho ? (!crudo || crudo <= h.fecha ? 'cumplido' : 'cumplido-tarde')
      : bloqueante || fechaPosible > h.fecha ? 'no-entra' : fechaPosible > umbral ? 'riesgo' : 'entra';
    if (calCompleta) { if (estado !== 'cumplido-tarde') estado = 'cumplido'; } else if (cal.length && estado.startsWith('cumplido')) estado = 'no-entra';
    if (rq.total) {
      const enMargen = h.fecha > hoy && hoy >= umbral;
      if (h.fecha <= hoy && rq.verificados < rq.total) estado = 'no-entra';
      else if (estado === 'entra' && (rq.fallidos.length || (enMargen && rq.sinAprobar.length))) estado = 'riesgo';
      if (enMargen) rq.sinAprobar.forEach(id => info.push({ clave: 'reqsinaprobar:' + id, texto: `${id} sin aprobar`, fecha: null }));
    }
    const causas = [...bloq, ...fac.filter(f => f.fecha > umbral).sort((a, b) => b.fecha.localeCompare(a.fecha)), ...info];
    const origen = !fuentes.length || fuentes.every(x => !x) ? 'previsto' : fuentes.every(Boolean) ? 'real' : 'mixto';
    resH[h.id] = { estado, fechaPosible: estado === 'cumplido-tarde' ? crudo : fechaPosible, causas, origen, bloqueante };
  }
  return { hitos: resH, ensayos: resE };
}

// ---------------------------------------------------------------- datos reales de los demás módulos
/* Trazas activas road:<id> ↔ plan:/vv:/cal: (en cualquier sentido) y los resúmenes públicos → datos reales por id de Roadmap. */
export function construirReales({ enlaces = [], pbs = null, vv = null, cal = null, req = null } = {}) {
  const out = { nodos: {}, ensayos: {}, hitos: {} }, vistos = new Set(), add = (k, id, x) => { (out[k][id] ||= []).push(x); };
  // Revisiones del proyecto: los hitos de los nodos raíz de Planificación (SRR, PDR, CDR…), para la línea de tiempo
  if (pbs?.formato === 'vertice-pbs-resumen') {
    const raices = new Set(lista(pbs.nodos).filter(n => !n.padre).map(n => String(n.id)));
    const rv = lista(pbs.hitos).filter(h => raices.has(String(h.nodo)) && fechaValida(h.fecha)).map(h => ({ id: h.id, nombre: h.nombre || h.id, fecha: h.fecha })).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (rv.length) out.revisiones = rv;
  }
  // Requisitos: el enlazado y todo lo que cuelga de él; los rechazados y eliminados no cuentan
  const reqOk = req?.formato === 'vertice-requisitos-resumen', reqs = reqOk ? lista(req.requisitos) : [];
  if (reqOk) out.capacidades = {};
  const conHijos = id => { const ids = [id]; for (let i = 0; i < ids.length; i++) for (const r of reqs) if (r.padre === ids[i] && !ids.includes(r.id)) ids.push(r.id); return ids; };
  const pbsN = new Map((pbs?.formato === 'vertice-pbs-resumen' ? lista(pbs.nodos) : []).map(n => [String(n.id), n]));
  const vvE = new Map(lista(vv?.ensayos).map(t => [String(t.id), t]));
  const calOk = cal?.formato === 'vertice-calificacion-resumen', calEl = new Map((calOk ? lista(cal.elementos) : []).map(e => [e.ref, e]));
  for (const l of lista(enlaces)) {
    if (!l || l.activo === false) continue;
    const [r, o] = String(l.de || '').startsWith('road:') ? [l.de, String(l.a || '')] : String(l.a || '').startsWith('road:') ? [l.a, String(l.de || '')] : [null, ''];
    if (!r) continue; const id = r.slice(5);
    if (vistos.has(id + '|' + o)) continue; vistos.add(id + '|' + o); // la misma pareja enlazada dos veces (desde cada módulo) cuenta una
    if (o.startsWith('plan:')) { const n = pbsN.get(o.slice(5)); if (n) add('nodos', id, { ref: o, nombre: n.nombre || n.id, fin: n.fin || '', avance: +n.avance || 0, estado: n.estado || '' }); }
    else if (o.startsWith('vv:')) { const t = vvE.get(o.slice(3)); if (!t) continue;
      const u = lista(vv.ejecuciones).filter(x => x.ensayo === t.id && fechaValida(x.fecha)).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1);
      add('ensayos', id, { ref: o, nombre: t.nombre || t.id, st: t.st || '', ultima: u ? { fecha: u.fecha, lvl: u.lvl || null } : null }); }
    else if (o.startsWith('req:') && reqOk) {
      for (const rid of conHijos(o.slice(4))) { const r = reqs.find(x => x.id === rid); if (!r || r.estado === 'Eliminado' || r.estado === 'Rechazado') continue;
        if ((out.capacidades[id] ||= []).some(x => x.id === r.id)) continue;
        out.capacidades[id].push({ id: r.id, verificado: !!r.verificado, fallido: !!r.fallido, aprobado: r.estado === 'Aprobado', rev: r.rev, revBaseline: r.revBaseline ?? null }); } }
    else if (o.startsWith('cal:') && calOk) {
      // Un elemento (con lo que cuelga de él), un programa entero o un requisito suelto de la base
      const e = calEl.get(o), prog = lista(cal.programas).find(x => (x.ref || 'cal:' + x.id) === o), item = lista(cal.items).find(i => i.ref === o);
      if (!e && !prog && !item) continue;
      const refs = new Set([o]); let crece = !!e; while (crece) { crece = false; for (const x of calEl.values()) if (x.padreRef && refs.has(x.padreRef) && !refs.has(x.ref)) { refs.add(x.ref); crece = true; } }
      const its = lista(cal.items).filter(i => (e ? refs.has(i.elementoRef) : prog ? String(i.ref).startsWith(o + '/') : i === item) && i.aplicabilidad !== 'no_aplica'), cerrados = its.filter(i => cal.estadoFinal && i.estado === cal.estadoFinal).length;
      if (!its.length || !cal.estadoFinal) continue; // sin requisitos aplicables o resumen sin estado final: no hay dato real
      add('hitos', id, { ref: o, nombre: (e || prog)?.nombre || o, total: its.length, cerrados, completo: its.length > 0 && cerrados === its.length }); }
  }
  return out;
}

export const huella = h => h.estado + '|' + h.causas.map(c => c.clave).sort().join(',');
/* Hitos con novedad: sin revisar y en riesgo o sin entrar, o con una huella distinta de la revisada. */
export function novedades(ev, revisado = {}) {
  return Object.entries(ev?.hitos || {}).filter(([id, h]) => revisado[id] === undefined ? (h.estado === 'riesgo' || h.estado === 'no-entra' || h.causas.some(c => c.novedad)) : revisado[id] !== huella(h)).map(([id]) => id);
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
