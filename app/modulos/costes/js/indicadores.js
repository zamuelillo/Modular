/* Indicadores del cuadro resumen de Costes: VP (valor planificado), VG (valor ganado), SV, SPI, earned schedule (ES,
   SPI(t), SV(t), fin previsto) y, con costes incurridos, CR, CV, CPI, EAC, VAC y TCPI.
   Coherencia con Planificación: los días hábiles son los de su calendario laboral (lunes a viernes con sus no laborables
   y laborables extra) y, si la actividad tiene tramos, solo los días de tramo.
   - Con línea base de coste (js/lineabase.js): BAC y fechas de cada actividad congelados en la línea base (que es una
     línea base de Planificación con el presupuesto de entonces); el avance es el actual. Lo que no está en la línea base
     (alcance nuevo) no suma al VP ni al VG hasta que se fije otra; lo que salió de Planificación sigue en el VP con VG 0.
   - Sin línea base: contra la planificación y el presupuesto actuales.
   - VP: el BAC de cada actividad repartido por igual en sus días hábiles hasta la fecha de corte incluida.
   - VG: BAC × % de avance de la actividad en Planificación.
   - CR: costes incurridos (js/reales.js) hasta la fecha de corte. EAC = BAC / CPI.
   Unidad de tiempo del earned schedule: días hábiles desde el inicio de la primera actividad con presupuesto.
   Sin dependencias del DOM. */
export const CR_PENDIENTE = 'Sin costes incurridos anotados: AC, CV, CPI, EAC, ETC, VAC y TCPI quedan pendientes';
const DIA = 864e5;
const t = f => Date.parse(f + 'T00:00:00Z');
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const cent = e => Math.round(e * 100), euros = c => c / 100;
const r3 = x => Math.round(x * 1000) / 1000, r2 = x => Math.round(x * 100) / 100;
const pct = (a, b) => b > 0 ? Math.round(100 * a / b) : null;

import { laborableEn, diasDe, LABORABLE as LAB } from './calendario.js';
import { pendientePorNodo } from './compromisos.js';
import { repartoActividad } from './reparto.js';
export { laborableEn, diasDe };
/* Días hábiles entre dos fechas, ambas incluidas (0 si hasta < desde). */
export function diasHabiles(desde, hasta, lab = LAB) {
  if (!desde || !hasta || hasta < desde) return 0;
  let n = 0; for (let d = t(desde), f = t(hasta); d <= f; d += DIA) if (lab(iso(d))) n++;
  return n;
}
const hechosHasta = (dias, corte) => { let n = 0; while (n < dias.length && dias[n] <= corte) n++; return n; };

/* comp (fase 3): compromisosA(...) de compromisos.js. Añade comprometido, facturadoSub, comprometidoPendiente y el coste
   atado (CR + pendiente); no cambia CR, CPI, EAC ni VP. */
export function indicadores(edt, totales, resumen, corte, reales = null, lb = null, comp = null) {
  const hayCr = !!reales?.hay, lab = laborableEn(resumen?.calendario);
  const avanceDe = id => Number((resumen?.actividades || []).find(x => x.id === id)?.avance) || 0;
  // Actividades que entran en el VP: las de la línea base o, sin ella, las de la EDT (con fechas), con su BAC
  const enArbol = []; const recorrer = n => { enArbol.push(...n.actividades); n.hijos.forEach(recorrer); }; edt.raices.forEach(recorrer);
  const base = lb ? Object.entries(lb.actividades || {}).map(([id, a]) => ({ id, a, c: cent(a.bac || 0) }))
    : enArbol.filter(a => (a.inicio && a.fin) || totales.porActividad.get(a.id)?.diario?.size).map(a => ({ id: a.id, a, c: cent(totales.porActividad.get(a.id)?.bac || 0) }));
  // Reparto diario de cada actividad: el de la línea base (sus líneas, tarifas, calendario y fechas), el uniforme de su BAC
  // (líneas base anteriores a la fase 2, sin líneas) o el del presupuesto actual
  const labLb = lb?.calendario ? laborableEn(lb.calendario) : lab;
  const uniformeDe = (c, a) => { const d = diasDe(a, labLb), m = new Map(); if (!d.length) return m; const base = Math.floor(c / d.length), r = c - base * d.length; d.forEach((f, k) => m.set(f, base + (k < r ? 1 : 0))); return m; };
  const diarioDe = x => lb ? (x.a.lineas ? repartoActividad(x.a.lineas, x.a, lb.tarifas || [], labLb).diario : uniformeDe(x.c, x.a)) : (totales.porActividad.get(x.id)?.diario || uniformeDe(x.c, x.a));
  const porAct = new Map();
  for (const x of base) {
    const diario = diarioDe(x), dias = [...diario.keys()].sort();
    const pv = dias.reduce((s, f) => f <= corte ? s + diario.get(f) : s, 0);
    porAct.set(x.id, { bac: x.c, pv, ev: edt.porActividad.has(x.id) ? Math.round(x.c * avanceDe(x.id) / 100) : 0, dias, diario });
  }
  const fin = (bac, pv, ev) => ({ bac: euros(bac), pv: euros(pv), ev: euros(ev), sv: euros(ev - pv), spi: pv > 0 ? r3(ev / pv) : null });
  const coste = (bac, ev, ac) => {   // céntimos → indicadores de coste (null sin reales)
    if (!hayCr) return { ac: null, cv: null, cpi: null, eac: null, etc: null, vac: null, tcpi: null };
    const cpi = ac > 0 ? ev / ac : null, eac = cpi > 0 ? Math.round(bac * ac / ev) : null;
    return { ac: euros(ac), cv: euros(ev - ac), cpi: cpi === null ? null : r3(cpi), eac: eac === null ? null : euros(eac), etc: eac === null ? null : euros(eac - ac), vac: eac === null ? null : euros(bac - eac),
      tcpi: bac - ac > 0 ? r3((bac - ev) / (bac - ac)) : null };
  };
  // Avance planificado por tiempo: días hábiles transcurridos al corte sobre los de cada actividad (con tramos y calendario),
  // agregado por duración; cuentan todas las actividades con fechas, tengan presupuesto o no (es tiempo, no dinero)
  const tiempo = new Map();
  for (const x of lb ? Object.entries(lb.actividades || {}).map(([id, a]) => ({ id, a })) : enArbol.map(a => ({ id: a.id, a }))) {
    if (!x.a.inicio || !x.a.fin) continue;
    const d = diasDe(x.a, labLb); if (d.length) tiempo.set(x.id, { d: d.length, t: d.filter(f => f <= corte).length });
  }
  const acNodo = id => cent(reales?.porNodo.get(id)?.ac || 0);
  const porNodo = new Map();
  const nodo = n => {
    let s = { bac: 0, pv: 0, ev: 0, dd: 0, dt: 0 };
    for (const a of n.actividades) { const x = porAct.get(a.id); if (x) { s.bac += x.bac; s.pv += x.pv; s.ev += x.ev; } const y = tiempo.get(a.id); if (y) { s.dd += y.d; s.dt += y.t; } }
    for (const h of n.hijos) { const x = nodo(h); s.bac += x.bac; s.pv += x.pv; s.ev += x.ev; s.dd += x.dd; s.dt += x.dt; }
    porNodo.set(n.id, { ...fin(s.bac, s.pv, s.ev), ...coste(s.bac, s.ev, acNodo(n.id)), id: n.id, nombre: n.nombre, tipo: n.tipo, edt: n.edt, incompleto: !!totales.porNodo.get(n.id)?.incompleto,
      avanceTecnico: (resumen?.nodos || []).find(x => x.id === n.id)?.avance ?? null, avancePlanificado: pct(s.dt, s.dd) });
    return s;
  };
  for (const n of edt.raices) nodo(n);
  const T = { bac: 0, pv: 0, ev: 0 }; for (const x of porAct.values()) { T.bac += x.bac; T.pv += x.pv; T.ev += x.ev; }
  const productos = [...porNodo.values()].filter(n => n.tipo === 'Producto');
  // Por categoría (presupuesto actual, solo lo que cuelga de la EDT)
  const cat = new Map();
  for (const id of edt.porActividad.keys()) for (const l of totales.porActividad.get(id)?.lineas || []) if (l.importe !== null) cat.set(l.categoria, (cat.get(l.categoria) || 0) + cent(l.importe));
  // Curva VP diaria (días hábiles del calendario) y earned schedule de un conjunto de actividades (el proyecto o la rama
  // de un nodo), con su VG en céntimos y su CR acumulado a una fecha
  const curvaYEs = (xs, ev, acEn) => {
    const curva = [], conBac = xs.filter(x => x.dias.length);
    if (conBac.length) {
      const ini = conBac.reduce((m, x) => x.dias[0] < m ? x.dias[0] : m, conBac[0].dias[0]), ult = conBac.reduce((m, x) => x.dias.at(-1) > m ? x.dias.at(-1) : m, conBac[0].dias.at(-1));
      const porDia = new Map(); for (const x of conBac) for (const [f, c] of x.diario) porDia.set(f, (porDia.get(f) || 0) + c);
      let acum = 0;
      for (let d = t(ini), f = t(ult); d <= f; d += DIA) {
        const fecha = iso(d); acum += porDia.get(fecha) || 0;
        if (!labLb(fecha) && !porDia.has(fecha)) continue;   // días hábiles del calendario y cualquier día con importe
        curva.push(hayCr ? { fecha, pv: euros(acum), ac: fecha <= corte ? acEn(fecha) : null } : { fecha, pv: euros(acum) });
      }
    }
    const es = { inicio: curva[0]?.fecha || null, finPlan: curva.at(-1)?.fecha || null, pd: curva.length, at: 0, es: 0, spit: null, svt: null, tspit: null, finPrevisto: null, p: null, adelantado: null };
    if (curva.length) {
      const PV = k => k ? cent(curva[k - 1].pv) : 0;
      let C = 0; while (C < es.pd && PV(C + 1) <= ev) C++;
      es.es = C >= es.pd ? es.pd : r2(C + (ev - PV(C)) / (PV(C + 1) - PV(C)));
      es.at = diasHabiles(es.inicio, corte, labLb);
      if (es.pd - es.at > 0) es.tspit = r3((es.pd - es.es) / (es.pd - es.at));   // eficiencia de plazo necesaria para acabar en fecha
      if (es.at > 0) {
        es.spit = r3(es.es / es.at); es.svt = r2(es.es - es.at);
        if (es.spit > 0) es.finPrevisto = enesimoHabil(es.inicio, Math.ceil(es.at + (es.pd - es.es) / es.spit - 1e-9), labLb);
      }
      // Factor P (Lipke): del VG, la parte ganada donde tocaba a la fecha del ES. P = Σ min(VG_i, VP_i(ES)) / Σ VP_i(ES);
      // lo ganado de más en cada actividad (fuera de orden) es el adelantado
      if (es.es > 0) {
        const k = Math.floor(es.es), fr = es.es - k, f1 = k ? curva[k - 1].fecha : null, f2 = curva[Math.min(k, es.pd - 1)].fecha;
        const pvA = (x, f) => { if (!f) return 0; let v = 0; for (const [d, c] of x.diario) if (d <= f) v += c; return v; };
        let pvEs = 0, dentro = 0, fuera = 0;
        for (const x of conBac) {
          const a = pvA(x, f1), v = a + (k < es.pd ? fr * (pvA(x, f2) - a) : 0);
          pvEs += v; dentro += Math.min(x.ev, v); fuera += Math.max(0, x.ev - v);
        }
        if (pvEs > 0) { es.p = r3(dentro / pvEs); es.adelantado = euros(Math.round(fuera)); }
      }
    }
    return { curva, es };
  };
  const { curva, es } = curvaYEs([...porAct.values()], T.ev, f => reales.acEn(f));
  const curvaDe = id => {
    const n = edt.porNodo.get(id); if (!n) return null;
    const ids = new Set(); const rama = m => { m.actividades.forEach(a => ids.add(a.id)); m.hijos.forEach(rama); }; rama(n);
    const xs = [...porAct].filter(([k]) => ids.has(k)).map(([, x]) => x);
    return { id, nombre: n.nombre, edt: n.edt, ...curvaYEs(xs, xs.reduce((s, x) => s + x.ev, 0), hayCr ? reales.acEnDe(ids) : null) };
  };
  // Cronograma ganado solo de las actividades de la ruta crítica de Planificación: el proyecto puede ir bien en conjunto
  // con la ruta crítica retrasada. Se mide por duración (cada día hábil de la actividad vale lo mismo; ganado = días ×
  // avance técnico), no por presupuesto: así cuenta también una actividad crítica sin presupuesto
  const xsCriticas = (resumen?.actividades || []).filter(a => a.critica && edt.porActividad.has(a.id)).map(r => {
    const a = (lb && lb.actividades?.[r.id]) || edt.porActividad.get(r.id), d = a.inicio && a.fin ? diasDe(a, labLb) : [];
    return d.length ? { dias: d, diario: new Map(d.map(f => [f, 100])), ev: Math.round(d.length * avanceDe(r.id)) } : null;
  }).filter(Boolean);
  const critica = xsCriticas.length ? { n: xsCriticas.length, ...curvaYEs(xsCriticas, xsCriticas.reduce((s, x) => s + x.ev, 0), () => null) } : null;
  // EAC alternativos: al ritmo de coste (BAC / CPI), el resto según el presupuesto (CR + BAC − VG) y con coste y plazo (CR + (BAC − VG) / (CPI × SPI(t)))
  const acT = cent(reales?.ac || 0), cpiT = hayCr && acT > 0 ? T.ev / acT : null;
  const eacs = cpiT ? { cpi: euros(Math.round(T.bac * acT / T.ev)), plan: euros(acT + T.bac - T.ev),
    cpiSpit: es.spit > 0 ? euros(Math.round(acT + (T.bac - T.ev) / (cpiT * es.spit))) : null } : null;
  // Por meses: VP del mes y acumulado (de la curva) y CR del mes y acumulado (hasta el corte)
  const meses = [], finMes = m => { const [a, b] = m.split('-').map(Number); return new Date(Date.UTC(a, b, 0)).toISOString().slice(0, 10); };
  if (curva.length) {
    const ini = hayCr ? [curva[0].fecha, ...(reales.lineas || []).filter(l => l.importe !== null && edt.porActividad.has(l.actividad)).map(l => l.fecha)].sort()[0] : curva[0].fecha;
    let m = ini.slice(0, 7), pvAnt = 0, acAnt = 0;
    const pvEn = f => { let v = 0; for (const p of curva) { if (p.fecha > f) break; v = p.pv; } return v; };
    while (m <= curva.at(-1).fecha.slice(0, 7)) {
      const fm = finMes(m), pvAcum = pvEn(fm), acAcum = hayCr ? reales.acEn(fm < corte ? fm : corte) : null;
      meses.push({ mes: m, pv: r2(pvAcum - pvAnt), pvAcum, ac: hayCr ? r2(acAcum - acAnt) : null, acAcum });
      pvAnt = pvAcum; acAnt = acAcum ?? 0;
      const [a, b] = m.split('-').map(Number); m = b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, '0')}`;
    }
  }
  const pendNodo = comp ? pendientePorNodo(comp.filas, edt) : new Map();
  for (const [id, n] of porNodo) n.comprometidoPendiente = pendNodo.get(id) || 0;
  const cp = cent(comp?.total.pendiente || 0), atado = euros(cent(reales?.ac || 0) + cp), eacC = coste(T.bac, T.ev, cent(reales?.ac || 0)).eac;
  return { corte, sinLineaBase: !lb, comprometido: comp?.total.comprometido || 0, facturadoSub: comp?.total.facturado || 0, comprometidoPendiente: euros(cp),
    atado, atadoSobreEac: !!comp && cp > 0 && eacC !== null && cent(atado) > cent(eacC), meses, lineaBase: lb ? { id: lb.id, nombre: lb.nombre, fechaPlan: lb.fechaPlan, fijada: lb.fijada } : null, bacActual: totales.total,
    pendiente: hayCr ? null : CR_PENDIENTE, ...fin(T.bac, T.pv, T.ev), ...coste(T.bac, T.ev, cent(reales?.ac || 0)),
    porCategoriaReal: reales?.porCategoria || [], huerfanoReal: reales?.huerfano || 0, realesIncompletos: reales?.incompletos || 0,
    planificado: pct(T.pv, T.bac), avanceEconomico: pct(T.ev, T.bac), avancePlanificado: (() => { let d = 0, k = 0; for (const y of tiempo.values()) { d += y.d; k += y.t; } return pct(k, d); })(), gastado: hayCr ? pct(cent(reales.ac), T.bac) : null, avanceTecnico: resumen?.avance ?? edt.raices.map(n => porNodo.get(n.id)?.avanceTecnico).find(x => x != null) ?? null,
    porNodo, productos: productos.length ? productos : edt.raices.map(n => porNodo.get(n.id)),
    porCategoria: [...cat].sort((a, b) => b[1] - a[1]).map(([categoria, c]) => ({ categoria, importe: euros(c) })),
    curva, es, curvaDe, critica, eacs, incompleto: totales.incompleto, huerfano: totales.huerfano,
    actividades: { total: edt.porActividad.size, conPresupuesto: [...edt.porActividad.keys()].filter(id => (totales.porActividad.get(id)?.lineas || []).length).length,
      sinPresupuesto: [...edt.porActividad.keys()].filter(id => !(totales.porActividad.get(id)?.lineas || []).length).length,
      incompletas: [...edt.porActividad.keys()].filter(id => totales.porActividad.get(id)?.incompleto).length } };
}
/* El n-ésimo día hábil desde «desde» (n = 1: el primer día hábil). */
function enesimoHabil(desde, n, lab = LAB) { let d = t(desde), k = 0; for (; ; d += DIA) if (lab(iso(d)) && ++k >= n) return iso(d); }

/* Cierre mensual: foto de los indicadores con el mes de la fecha de corte (uno por mes; el último sustituye). */
export const cierreDe = (ind, ident, ahora = new Date().toISOString()) => ({ mes: ind.corte.slice(0, 7), corte: ind.corte, fecha: ahora, por: ident.cuenta,
  lineaBase: ind.lineaBase?.id || null, lineaBaseNombre: ind.lineaBase?.nombre || null,
  bac: ind.bac, pv: ind.pv, ev: ind.ev, sv: ind.sv, spi: ind.spi, ac: ind.ac, cpi: ind.cpi, eac: ind.eac,
  comprometido: ind.comprometido || 0, facturado: ind.facturadoSub || 0, comprometidoPendiente: ind.comprometidoPendiente || 0, spit: ind.es.spit, svt: ind.es.svt, finPrevisto: ind.es.finPrevisto,
  avanceTecnico: ind.avanceTecnico, avanceEconomico: ind.avanceEconomico, productos: ind.productos.map(p => ({ id: p.id, nombre: p.nombre, bac: p.bac, pv: p.pv, ev: p.ev, ...(p.ac === null ? {} : { ac: p.ac }) })) });
