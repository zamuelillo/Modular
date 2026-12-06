/* Indicadores del cuadro resumen de Costes, contra la planificación actual (aún no hay línea base de coste):
   VP (valor planificado), VG (valor ganado), SV, SPI y earned schedule (ES, SPI(t), SV(t), fin previsto).
   - VP: el BAC de cada actividad repartido por igual en sus días hábiles (lunes a viernes, sin festivos ni huecos de
     tramos, que el resumen de Planificación no publica), hasta la fecha de corte incluida.
   - VG: BAC × % de avance de la actividad en Planificación.
   - CR (coste real) de los costes incurridos (js/reales.js) hasta la fecha de corte; con él, CV = VG − CR, CPI = VG / CR,
     EAC = BAC / CPI, VAC = BAC − EAC y TCPI = (BAC − VG) / (BAC − CR). Sin ningún coste incurrido anotado quedan pendientes.
   Unidad de tiempo del earned schedule: días hábiles desde el inicio de la primera actividad con presupuesto.
   Sin dependencias del DOM. */
export const CR_PENDIENTE = 'Sin costes incurridos anotados: CR, CV, CPI, EAC, VAC y TCPI quedan pendientes';
const DIA = 864e5;
const t = f => Date.parse(f + 'T00:00:00Z');
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const laborable = ms => { const d = new Date(ms).getUTCDay(); return d !== 0 && d !== 6; };
const cent = e => Math.round(e * 100), euros = c => c / 100;
const r3 = x => Math.round(x * 1000) / 1000, r2 = x => Math.round(x * 100) / 100;
const pct = (a, b) => b > 0 ? Math.round(100 * a / b) : null;

/* Días hábiles entre dos fechas, ambas incluidas (0 si hasta < desde). */
export function diasHabiles(desde, hasta) {
  if (!desde || !hasta || hasta < desde) return 0;
  let n = 0; for (let d = t(desde), f = t(hasta); d <= f; d += DIA) if (laborable(d)) n++;
  return n;
}
/* El n-ésimo día hábil desde «desde» (n = 1: el primer día hábil). */
function enesimoHabil(desde, n) { let d = t(desde), k = 0; for (; ; d += DIA) if (laborable(d) && ++k >= n) return iso(d); }

export function indicadores(edt, totales, resumen, corte, reales = null) {
  const hayCr = !!reales?.hay;
  const acts = [...edt.porActividad.values()].map(a => ({ a, bac: totales.porActividad.get(a.id)?.bac || 0 })).filter(x => x.a.inicio && x.a.fin);
  const conBac = acts.filter(x => x.bac > 0);
  const avanceDe = id => Number((resumen?.actividades || []).find(x => x.id === id)?.avance) || 0;
  // Por actividad, en céntimos
  const porAct = new Map();
  for (const { a, bac } of acts) {
    const n = diasHabiles(a.inicio, a.fin), hechos = Math.min(n, diasHabiles(a.inicio, corte));
    porAct.set(a.id, { bac: cent(bac), pv: n ? Math.round(cent(bac) * hechos / n) : 0, ev: Math.round(cent(bac) * avanceDe(a.id) / 100) });
  }
  const fin = (bac, pv, ev) => ({ bac: euros(bac), pv: euros(pv), ev: euros(ev), sv: euros(ev - pv), spi: pv > 0 ? r3(ev / pv) : null });
  const coste = (bac, ev, ac) => {   // céntimos → indicadores de coste (null sin reales)
    if (!hayCr) return { ac: null, cv: null, cpi: null, eac: null, vac: null, tcpi: null };
    const cpi = ac > 0 ? ev / ac : null, eac = cpi > 0 ? Math.round(bac * ac / ev) : null;
    return { ac: euros(ac), cv: euros(ev - ac), cpi: cpi === null ? null : r3(cpi), eac: eac === null ? null : euros(eac), vac: eac === null ? null : euros(bac - eac),
      tcpi: bac - ac > 0 ? r3((bac - ev) / (bac - ac)) : null };
  };
  const acNodo = id => cent(reales?.porNodo.get(id)?.ac || 0);
  const porNodo = new Map();
  const nodo = n => {
    let s = { bac: 0, pv: 0, ev: 0 };
    for (const a of n.actividades) { const x = porAct.get(a.id); if (x) { s.bac += x.bac; s.pv += x.pv; s.ev += x.ev; } }
    for (const h of n.hijos) { const x = nodo(h); s.bac += x.bac; s.pv += x.pv; s.ev += x.ev; }
    porNodo.set(n.id, { ...fin(s.bac, s.pv, s.ev), ...coste(s.bac, s.ev, acNodo(n.id)), id: n.id, nombre: n.nombre, tipo: n.tipo, edt: n.edt, incompleto: !!totales.porNodo.get(n.id)?.incompleto,
      avanceTecnico: (resumen?.nodos || []).find(x => x.id === n.id)?.avance ?? null });
    return s;
  };
  const T = { bac: 0, pv: 0, ev: 0 };
  for (const n of edt.raices) { const x = nodo(n); T.bac += x.bac; T.pv += x.pv; T.ev += x.ev; }
  const productos = [...porNodo.values()].filter(n => n.tipo === 'Producto');
  // Por categoría (solo lo que cuelga de la EDT)
  const cat = new Map();
  for (const id of edt.porActividad.keys()) for (const l of totales.porActividad.get(id)?.lineas || []) if (l.importe !== null) cat.set(l.categoria, (cat.get(l.categoria) || 0) + cent(l.importe));
  // Curva VP diaria (días hábiles) y earned schedule
  const curva = [];
  if (conBac.length) {
    const ini = conBac.reduce((m, x) => x.a.inicio < m ? x.a.inicio : m, conBac[0].a.inicio), ult = conBac.reduce((m, x) => x.a.fin > m ? x.a.fin : m, conBac[0].a.fin);
    const diario = conBac.map(x => ({ s: t(x.a.inicio), e: t(x.a.fin), c: cent(x.bac), n: diasHabiles(x.a.inicio, x.a.fin), h: 0 }));
    for (let d = t(ini), f = t(ult); d <= f; d += DIA) {
      if (!laborable(d)) continue;
      let acum = 0;   // cada actividad: días hábiles ya hechos (h) de sus n
      for (const x of diario) { if (x.n && d >= x.s && d <= x.e) x.h++; if (x.n) acum += Math.round(x.c * x.h / x.n); }
      const fecha = iso(d);
      curva.push(hayCr ? { fecha, pv: euros(acum), ac: fecha <= corte ? reales.acEn(fecha) : null } : { fecha, pv: euros(acum) });
    }
  }
  const es = { inicio: curva[0]?.fecha || null, finPlan: curva.at(-1)?.fecha || null, pd: curva.length, at: 0, es: 0, spit: null, svt: null, finPrevisto: null };
  if (curva.length) {
    const PV = k => k ? cent(curva[k - 1].pv) : 0, ev = T.ev;
    let C = 0; while (C < es.pd && PV(C + 1) <= ev) C++;
    es.es = C >= es.pd ? es.pd : r2(C + (ev - PV(C)) / (PV(C + 1) - PV(C)));
    es.at = diasHabiles(es.inicio, corte);
    if (es.at > 0) {
      es.spit = r3(es.es / es.at); es.svt = r2(es.es - es.at);
      if (es.spit > 0) es.finPrevisto = enesimoHabil(es.inicio, Math.ceil(es.at + (es.pd - es.es) / es.spit - 1e-9));
    }
  }
  return { corte, sinLineaBase: true, pendiente: hayCr ? null : CR_PENDIENTE, ...fin(T.bac, T.pv, T.ev), ...coste(T.bac, T.ev, cent(reales?.ac || 0)),
    porCategoriaReal: reales?.porCategoria || [], huerfanoReal: reales?.huerfano || 0, realesIncompletos: reales?.incompletos || 0,
    planificado: pct(T.pv, T.bac), avanceEconomico: pct(T.ev, T.bac), avanceTecnico: resumen?.avance ?? edt.raices.map(n => porNodo.get(n.id)?.avanceTecnico).find(x => x != null) ?? null,
    porNodo, productos: productos.length ? productos : edt.raices.map(n => porNodo.get(n.id)),
    porCategoria: [...cat].sort((a, b) => b[1] - a[1]).map(([categoria, c]) => ({ categoria, importe: euros(c) })),
    curva, es, incompleto: totales.incompleto, huerfano: totales.huerfano,
    actividades: { total: edt.porActividad.size, conPresupuesto: [...edt.porActividad.keys()].filter(id => (totales.porActividad.get(id)?.lineas || []).length).length,
      sinPresupuesto: [...edt.porActividad.keys()].filter(id => !(totales.porActividad.get(id)?.lineas || []).length).length,
      incompletas: [...edt.porActividad.keys()].filter(id => totales.porActividad.get(id)?.incompleto).length } };
}

/* Cierre mensual: foto de los indicadores con el mes de la fecha de corte (uno por mes; el último sustituye). */
export const cierreDe = (ind, ident, ahora = new Date().toISOString()) => ({ mes: ind.corte.slice(0, 7), corte: ind.corte, fecha: ahora, por: ident.cuenta,
  bac: ind.bac, pv: ind.pv, ev: ind.ev, sv: ind.sv, spi: ind.spi, ac: ind.ac, cpi: ind.cpi, eac: ind.eac, spit: ind.es.spit, svt: ind.es.svt, finPrevisto: ind.es.finPrevisto,
  avanceTecnico: ind.avanceTecnico, avanceEconomico: ind.avanceEconomico, productos: ind.productos.map(p => ({ id: p.id, nombre: p.nombre, bac: p.bac, pv: p.pv, ev: p.ev, ...(p.ac === null ? {} : { ac: p.ac }) })) });
