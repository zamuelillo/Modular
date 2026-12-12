/* Cuadro de mando · cálculo de los bloques y de las alertas (sin DOM, para poder probarlo).
   Cada bloque: { titulo, mod, href?, kpis: [[etiqueta, valor, detalle, nivel]], alertas: [{ nivel, tipo, texto, href }] }.
   ctx: { ahora (ms), u: umbrales, href (Costes: enlace o null sin acceso) }.
   Los umbrales los fija el Administrador del cuadro en cuadro/cuadro.json ({ umbrales: { … } }). */
import { fechaDe, antiguo, textoAntiguo } from '../../../motor/frescura.js';

export const UMBRALES = { diasDatos: 3, diasFin: 30, diasPnr: 90, porGrupo: 5 };
/* Rango admitido de cada umbral (lo que se sale se ignora y vale el de partida). */
export const RANGOS = { diasDatos: [1, 60], diasFin: [1, 365], diasPnr: [1, 730], porGrupo: [1, 50] };
export const NOMBRES_UMBRAL = { diasDatos: 'Datos antiguos a partir de (días)', diasFin: 'Fin próximo en Planificación (días)', diasPnr: 'Punto de no retorno próximo en Roadmap (días)', porGrupo: 'Alertas visibles por grupo' };
export function umbrales(doc) {
  const out = { ...UMBRALES }, u = doc?.umbrales || {};
  for (const [k, [a, b]] of Object.entries(RANGOS)) { const v = Number(u[k]); if (Number.isInteger(v) && v >= a && v <= b) out[k] = v; }
  return out;
}

export const NIV = { rojo: 3, ambar: 2, azul: 1, verde: 0 };
const DIA = 864e5;
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const dia0 = ms => Date.parse(new Date(ms).toISOString().slice(0, 10));
const dias = (iso, ahora) => (Date.parse(String(iso).slice(0, 10)) - dia0(ahora)) / DIA;
/* aaaa-mm-dd (o ISO completo) → dd/mm/aaaa */
export const fd = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || ''); };
/* «1 producto», «2 productos»; con plural irregular, el tercer argumento. */
export const pl = (n, s, p = s + 's') => `${n} ${n === 1 ? s : p}`;
const ir = (mod, ref) => `../${mod}/index.html?ir=${encodeURIComponent(ref)}`;
const al = (nivel, tipo, texto, href) => ({ nivel, tipo, texto, href });

export function bloqueReq(d) {
  if (!d) return null;
  const rs = Object.values(d.requisitos || {}).filter(r => r.estado !== 'Eliminado'), por = e => rs.filter(r => r.estado === e).length;
  const aprob = por('Aprobado') + por('Aceptado'), rev = por('En revisión'), pend = rs.filter(r => r.pendienteRevision).length;
  const swapExc = rs.filter(r => r.swap?.on && ['size', 'weight', 'power'].some(k => { const x = r.swap[k]; return x?.on && +x.actual > +x.asignado && +x.asignado > 0; }));
  return { titulo: 'Requisitos', mod: 'requisitos', kpis: [['Requisitos', rs.length, pl(por('Propuesto'), 'propuesto'), 'azul'], ['Aprobados o aceptados', `${pct(aprob, rs.length)} %`, `${aprob} de ${rs.length}`, aprob === rs.length ? 'verde' : 'azul'],
      ['En revisión', rev, `${pl(pend, 'pendiente')} de revisar tras un cambio`, rev || pend ? 'ambar' : 'verde'], ['SWaP por encima de lo asignado', swapExc.length, 'tamaño, peso o potencia', swapExc.length ? 'rojo' : 'verde']],
    alertas: [...swapExc.map(r => al('rojo', 'SWaP por encima de lo asignado', `${r.id}: SWaP actual por encima de lo asignado`, ir('requisitos', 'req:' + r.id))),
      ...rs.filter(r => r.pendienteRevision).map(r => al('ambar', 'Pendientes de revisar', `${r.id}: pendiente de revisar tras un cambio`, ir('requisitos', 'req:' + r.id)))] };
}
export function bloqueVV(r) {
  if (!r) return null;
  const es = r.ensayos || [], st = k => es.filter(e => e.st === k).length, reqs = Object.values(r.reqs || {}), ver = reqs.filter(x => x.ef === 'verde').length;
  const fallos = es.filter(e => e.st === 'FALLO'), sosp = es.filter(e => (e.sospechas || []).length || e.st === 'SOSP'), ncs = (r.ncs || []).filter(n => !/cerrad/i.test(n.estado || ''));
  return { titulo: 'V&V', mod: 'vv', kpis: [['Requisitos verificados', `${pct(ver, reqs.length)} %`, `${ver} de ${reqs.length}`, ver === reqs.length ? 'verde' : 'azul'], ['Actividades', es.length, `${st('OK')} OK · ${pl(st('PEND'), 'pendiente')}`, 'azul'],
      ['Re-verificar', sosp.length, 'por cambios en requisitos o configuración', sosp.length ? 'ambar' : 'verde'], ['Fallos y NC abiertas', fallos.length + ncs.length, `${pl(fallos.length, 'fallo')} · ${ncs.length} NC`, fallos.length + ncs.length ? 'rojo' : 'verde']],
    alertas: [...fallos.map(e => al('rojo', 'Fallos', `${e.id} · ${e.nombre}: fallo`, ir('vv', 'vv:' + e.id))), ...ncs.map(n => al('rojo', 'No conformidades abiertas', `${n.id}: no conformidad abierta`, ir('vv', 'vv:' + n.id))),
      ...sosp.map(e => al('ambar', 'Re-verificar', `${e.id} · ${e.nombre}: re-verificar`, ir('vv', 'vv:' + e.id)))] };
}
export function bloquePBS(r, { ahora, u }) {
  if (!r) return null;
  const ns = r.nodos || [], abierto = n => (n.avance ?? 0) < 100;
  const prox = ns.filter(n => n.fin && dias(n.fin, ahora) >= 0 && dias(n.fin, ahora) <= u.diasFin && abierto(n));
  const venc = ns.filter(n => n.fin && dias(n.fin, ahora) < 0 && abierto(n)), riesgo = ns.filter(n => /risk|delay|riesgo|retras/i.test(n.estado || ''));
  return { titulo: 'Planificación', mod: 'planificacion', kpis: [['Avance', `${r.avance ?? 0} %`, pl(r.productos ?? 0, 'producto'), 'azul'], ['En riesgo o retrasados', riesgo.length, 'nodos de la PBS', riesgo.length ? 'ambar' : 'verde'],
      [`Fin en ${u.diasFin} días`, prox.length, 'sin terminar', prox.length ? 'azul' : 'verde'], ['Vencidos', venc.length, 'fecha de fin pasada sin terminar', venc.length ? 'rojo' : 'verde']],
    alertas: [...venc.map(n => al('rojo', 'Vencidos', `${n.nombre}: vencido el ${fd(n.fin)} (${n.avance ?? 0} %)`, ir('planificacion', 'plan:' + n.id))),
      ...riesgo.map(n => al('ambar', 'En riesgo o retrasados', `${n.nombre}: ${n.estado}`, ir('planificacion', 'plan:' + n.id)))] };
}
export function bloqueCal(r) {
  if (!r) return null;
  const ps = r.programas || [], tot = ps.reduce((a, p) => a + (p.requisitos || 0), 0), cer = ps.reduce((a, p) => a + (p.cerrados || 0), 0), pen = ps.reduce((a, p) => a + (p.pendientes || 0), 0);
  const sin = (r.items || []).filter(i => i.aplicabilidad !== 'no_aplica' && !(i.mocs || []).length);
  return { titulo: 'Calificación', mod: 'calificacion', kpis: [['Base cerrada', `${pct(cer, tot)} %`, `${cer} de ${pl(tot, 'requisito normativo', 'requisitos normativos')}`, cer === tot ? 'verde' : 'azul'], ['Pendientes', pen, 'por decidir', pen ? 'ambar' : 'verde'],
      ['Sin método de cumplimiento', sin.length, 'aplican y no tienen MC', sin.length ? 'ambar' : 'verde'], ['Programas', ps.length, ps.map(p => p.ultimaBaseline ? `${p.nombre}: ${p.ultimaBaseline.nombre}` : p.nombre).join(' · '), 'azul']],
    alertas: sin.map(i => al('ambar', 'Sin método de cumplimiento', `${i.norma} ${i.requisito || ''} (${i.elemento}): sin método de cumplimiento`, ir('calificacion', i.ref))) };
}
export function bloqueRoad(d, { ahora, u }) {
  const e = d?.escenario; if (!e) return null;
  const decs = e.decisiones || [], prox = decs.filter(x => x.pnr && dias(x.pnr, ahora) >= 0 && dias(x.pnr, ahora) <= u.diasPnr), pasadas = decs.filter(x => x.pnr && dias(x.pnr, ahora) < 0 && !x.seleccion);
  return { titulo: 'Roadmap', mod: 'roadmap', kpis: [['Familias', (e.familias || []).length, 'de producto', 'azul'], ['Nodos tecnológicos', (e.nodos || []).length, 'compartidos', 'azul'],
      [`Decisiones con PNR en ${u.diasPnr} días`, prox.length, prox.map(x => x.id).join(', ') || '—', prox.length ? 'ambar' : 'verde'], ['PNR vencido sin ruta', pasadas.length, 'decisiones comprometidas', pasadas.length ? 'rojo' : 'verde']],
    alertas: [...pasadas.map(x => al('rojo', 'PNR vencido sin ruta', `${x.id} · ${x.nombre}: punto de no retorno vencido el ${fd(x.pnr)} sin ruta elegida`, ir('roadmap', 'road:' + x.id))),
      ...prox.map(x => al('ambar', 'PNR próximo', `${x.id} · ${x.nombre}: punto de no retorno el ${fd(x.pnr)}`, ir('roadmap', 'road:' + x.id)))] };
}

/* Costes: solo para Dirección (el Revisor del cuadro) y su Administrador, y el superusuario; quien entra en el cuadro
   en «solo lectura» no ve el bloque. */
export const veCostes = ({ super: su, roles }) => !!su || (roles || []).some(r => r === 'rev' || r === 'admin');
export const COSTES_RESERVADO = 'Costes está cifrado y no publica cifras para Dirección (se activa en Costes › Ajustes)';
export function bloqueCostes(r, pbs, { href }) {
  if (!r) return null;
  const a = (nivel, tipo, texto) => al(nivel, tipo, texto, href);
  if (r.estado === 'reservado') return { titulo: 'Costes', mod: 'costes', href, kpis: [['Resumen', 'Reservado', COSTES_RESERVADO, 'azul']], alertas: [] };
  const eur = v => v == null ? '—' : new Intl.NumberFormat('es-ES', { style: 'currency', currency: r.moneda || 'EUR', maximumFractionDigits: 0 }).format(v);
  const i = r.indicadores || {}, bac = r.bac || 0, niv = x => x == null ? 'azul' : x < 0.9 ? 'rojo' : x < 1 ? 'ambar' : 'verde';
  const ix = v => v == null ? '—' : v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const spi = i.spit ?? i.spi, vacPct = bac && i.vac != null ? i.vac / bac : null, nSpi = i.spit != null ? 'SPI(t)' : 'SPI';
  const alertas = [];
  if (i.cpi != null && i.cpi < 1) alertas.push(a(niv(i.cpi), 'Coste', `Rendimiento de coste (CPI) ${ix(i.cpi)}: se gasta más de lo que se avanza`));
  if (spi != null && spi < 1) alertas.push(a(niv(spi), 'Plazo', `Rendimiento de plazo (${nSpi}) ${ix(spi)}${i.finPrevisto ? `: fin previsto ${fd(i.finPrevisto)}` : ''}`));
  if (i.atadoSobreEac) alertas.push(a('rojo', 'Coste', 'Lo gastado más lo comprometido en subcontratos supera la estimación al final (EAC)'));
  if (r.incompleto) alertas.push(a('ambar', 'Presupuesto', 'Presupuesto incompleto: hay partidas sin importe'));
  if (r.huerfano) alertas.push(a('ambar', 'Presupuesto', `${eur(r.huerfano)} presupuestados en actividades que ya no están en la planificación`));
  if (r.fuentes?.planificacion && pbs?.generado && r.fuentes.planificacion !== pbs.generado) alertas.push(a('ambar', 'Datos', 'Calculado con una versión anterior de la planificación: se actualiza al abrir Costes'));
  if (r.estado === 'sin-actividades') alertas.push(a('ambar', 'Datos', 'Planificación aún no publica actividades: no hay presupuesto por actividad'));
  // Los indicadores solo miden las actividades con presupuesto: si faltan, el plazo de las demás (p. ej. las vencidas) no cuenta
  const cob = r.cobertura, parcial = cob && cob.actividades > 0 && cob.conPresupuesto < cob.actividades, sobre = parcial ? ` · sobre ${cob.conPresupuesto} de ${cob.actividades} actividades` : '';
  if (parcial) alertas.push(a('ambar', 'Cobertura', `Los indicadores de Costes solo cubren ${cob.conPresupuesto} de ${cob.actividades} actividades (las que tienen presupuesto): el plazo de las demás no cuenta en el SPI`));
  return { titulo: 'Costes', mod: 'costes', href, kpis: [
      ['Presupuesto (BAC)', eur(bac), r.incompleto ? 'incompleto' : pl((r.nodos || []).length, 'partida') + ' de la EDT', r.incompleto ? 'ambar' : 'azul'],
      ['Rendimiento de coste (CPI)', ix(i.cpi), i.cpi == null ? 'sin costes reales' : `gastado ${eur(i.ac)} · ganado ${eur(i.ev)}`, niv(i.cpi)],
      ['Rendimiento de plazo', ix(spi), spi == null ? 'sin fecha de corte' : `${nSpi}${i.finPrevisto ? ` · fin previsto ${fd(i.finPrevisto)}` : ''}${sobre}`, niv(spi)],
      ['Estimación al final (EAC)', eur(i.eac), i.vac == null ? (i.corte ? `corte ${fd(i.corte)}` : '—') : `${i.vac < 0 ? 'desviación' : 'margen'} ${eur(Math.abs(i.vac))}`, vacPct == null ? 'azul' : vacPct < -0.1 ? 'rojo' : vacPct < 0 ? 'ambar' : 'verde']],
    alertas };
}

/* Todos los bloques, cada uno con la fecha de sus datos (y su alerta si pasan de diasDatos). */
export function bloques(D, { ahora = Date.now(), u = UMBRALES, verCostes = true, hrefCostes = '../costes/index.html' } = {}) {
  const ctx = { ahora, u };
  const conFecha = (b, d) => { if (!b) return null; b.fecha = fechaDe(d); b.antiguo = antiguo(b.fecha, ahora, u.diasDatos);
    if (b.antiguo) b.alertas.unshift(al('ambar', 'Datos antiguos', textoAntiguo(b.fecha, ahora), b.href === undefined ? `../${b.mod}/index.html` : b.href)); return b; };
  return [conFecha(bloqueReq(D.req), D.req), conFecha(bloqueVV(D.vv), D.vv), conFecha(bloquePBS(D.pbs, ctx), D.pbs), conFecha(bloqueCal(D.cal), D.cal),
    conFecha(bloqueRoad(D.road, ctx), D.road), verCostes ? conFecha(bloqueCostes(D.cos, D.pbs, { href: hrefCostes }), D.cos) : null].filter(Boolean);
}

/* Alertas agrupadas por módulo y tipo, de lo más grave a lo menos (y, a igual gravedad, las más numerosas primero);
   cada grupo enseña como mucho «max» y dice cuántas quedan. */
export function agrupar(alertas, max = UMBRALES.porGrupo) {
  const g = new Map();
  for (const a of alertas) { const k = a.mod + '\u0000' + a.tipo; if (!g.has(k)) g.set(k, { mod: a.mod, tipo: a.tipo, nivel: a.nivel, todas: [] });
    const x = g.get(k); x.todas.push(a); if (NIV[a.nivel] > NIV[x.nivel]) x.nivel = a.nivel; }
  return [...g.values()].map(x => ({ mod: x.mod, tipo: x.tipo, nivel: x.nivel, total: x.todas.length, items: x.todas.slice(0, max), resto: Math.max(0, x.todas.length - max) }))
    .sort((a, b) => NIV[b.nivel] - NIV[a.nivel] || b.total - a.total);
}
