// Cuadro resumen de Costes: VP, VG, SV, SPI y earned schedule (SPI(t), SV(t), fin previsto) contra la planificación actual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diasHabiles, laborableEn, indicadores, cierreDe, CR_PENDIENTE } from '../../app/modulos/costes/js/indicadores.js';
import { construirEdt } from '../../app/modulos/costes/js/edt.js';
import { bac } from '../../app/modulos/costes/js/presupuesto.js';
import { costesReales } from '../../app/modulos/costes/js/reales.js';

// A1: 4-15 ene 2027 (10 días hábiles), 1000 €, 50 %; A2: 11-22 ene (10 días), 2000 €, 0 %; A3 sin presupuesto
const RES = { formato: 'vertice-pbs-resumen', avance: 30,
  nodos: [{ id: 'P1', padre: null, tipo: 'Producto', nombre: 'Producto', edt: '1', avance: 30 }, { id: 'S1', padre: 'P1', tipo: 'Sistema', nombre: 'Sistema', edt: '1.1', avance: 10 }],
  actividades: [{ id: 'A1', nodo: 'P1', nombre: 'Uno', edt: '1.1', inicio: '2027-01-04', fin: '2027-01-15', dias: 10, avance: 50 },
    { id: 'A2', nodo: 'S1', nombre: 'Dos', edt: '1.1.1', inicio: '2027-01-11', fin: '2027-01-22', dias: 10, avance: 0 },
    { id: 'A3', nodo: 'S1', nombre: 'Tres', edt: '1.1.2', inicio: '2027-01-11', fin: '2027-01-22', dias: 10, avance: 100 }] };
const I = (importe, categoria = 'material') => ({ id: 'l' + importe, tipo: 'importe', categoria, concepto: '', importe });
const PART = { A1: [I(1000, 'mano de obra')], A2: [I(2000, 'material')] };
const ind = (corte, part = PART, res = RES) => { const e = construirEdt(res); return indicadores(e, bac(e, part, [], res.calendario), res, corte); };

test('indicadores: días hábiles (lunes a viernes, ambos incluidos)', () => {
  assert.equal(diasHabiles('2027-01-04', '2027-01-15'), 10);
  assert.equal(diasHabiles('2027-01-09', '2027-01-10'), 0);
  assert.equal(diasHabiles('2027-01-15', '2027-01-04'), 0);
});
test('indicadores: VP y VG a una fecha de corte', () => {
  const a = ind('2027-01-08');
  assert.equal(a.bac, 3000); assert.equal(a.pv, 500); assert.equal(a.ev, 500); assert.equal(a.sv, 0); assert.equal(a.spi, 1);
  const b = ind('2027-01-13');
  assert.equal(b.pv, 1400); assert.equal(b.ev, 500); assert.equal(b.sv, -900); assert.equal(b.spi, 0.357);
  assert.equal(b.avanceEconomico, 17, 'VG/BAC en %'); assert.equal(b.avanceTecnico, 30, 'el de Planificación');
  assert.equal(b.planificado, 47, 'VP/BAC en %');
});
test('indicadores: earned schedule en días hábiles', () => {
  const b = ind('2027-01-13');
  assert.deepEqual({ es: b.es.es, at: b.es.at, pd: b.es.pd, spit: b.es.spit, svt: b.es.svt }, { es: 5, at: 8, pd: 15, spit: 0.625, svt: -3 });
  assert.equal(b.es.inicio, '2027-01-04'); assert.equal(b.es.finPlan, '2027-01-22'); assert.equal(b.es.finPrevisto, '2027-02-04');
});
test('indicadores: lo que depende del coste real queda pendiente', () => {
  const b = ind('2027-01-13');
  for (const k of ['ac', 'cv', 'cpi', 'eac', 'vac', 'tcpi']) assert.equal(b[k], null, k);
  assert.equal(b.pendiente, CR_PENDIENTE);
  assert.equal(b.sinLineaBase, true);
});
test('indicadores: antes del inicio y después del fin', () => {
  const a = ind('2026-12-01');
  assert.equal(a.pv, 0); assert.equal(a.spi, null); assert.equal(a.es.spit, null); assert.equal(a.es.finPrevisto, null);
  const z = ind('2027-03-01', PART, { ...RES, actividades: RES.actividades.map(x => ({ ...x, avance: 100 })) });
  assert.equal(z.pv, 3000); assert.equal(z.ev, 3000); assert.equal(z.spi, 1); assert.equal(z.es.es, 15);
});
test('indicadores: por producto, por categoría, curva y alertas', () => {
  const b = ind('2027-01-13');
  const p = b.porNodo.get('P1'); assert.deepEqual([p.bac, p.pv, p.ev], [3000, 1400, 500]);
  const s = b.porNodo.get('S1'); assert.deepEqual([s.bac, s.pv, s.ev, s.spi], [2000, 600, 0, 0]);
  assert.deepEqual(b.productos.map(n => n.id), ['P1']);
  assert.deepEqual(b.porCategoria, [{ categoria: 'material', importe: 2000 }, { categoria: 'mano de obra', importe: 1000 }]);
  assert.equal(b.curva.length, 15); assert.deepEqual(b.curva[4], { fecha: '2027-01-08', pv: 500 }); assert.equal(b.curva.at(-1).pv, 3000);
  assert.deepEqual(b.actividades, { total: 3, conPresupuesto: 2, sinPresupuesto: 1, incompletas: 0 });
});
test('indicadores: sin presupuesto, todo a cero sin divisiones por cero', () => {
  const v = ind('2027-01-13', {});
  assert.equal(v.bac, 0); assert.equal(v.spi, null); assert.equal(v.avanceEconomico, null); assert.equal(v.es.pd, 0); assert.deepEqual(v.curva, []);
});
test('cierre mensual: foto de los indicadores con el mes de la fecha de corte', () => {
  const c = cierreDe(ind('2027-01-13'), { cuenta: 'DEMO\\ana' }, '2027-01-31T10:00:00Z');
  assert.equal(c.mes, '2027-01'); assert.equal(c.corte, '2027-01-13'); assert.equal(c.por, 'DEMO\\ana');
  assert.deepEqual({ bac: c.bac, pv: c.pv, ev: c.ev, spi: c.spi, spit: c.spit }, { bac: 3000, pv: 1400, ev: 500, spi: 0.357, spit: 0.625 });
  assert.deepEqual(c.productos, [{ id: 'P1', nombre: 'Producto', bac: 3000, pv: 1400, ev: 500 }]);
});

// Con costes incurridos: CR = 400 (A1, 5 ene) + 600 (A2, 12 ene) a 13 ene; 50 € de A2 el 20 ene (posterior al corte)
const REALES = [{ id: 'r1', fecha: '2027-01-05', actividad: 'A1', tipo: 'importe', categoria: 'mano de obra', concepto: '', importe: 400 },
  { id: 'r2', fecha: '2027-01-12', actividad: 'A2', tipo: 'importe', categoria: 'material', concepto: '', importe: 600 },
  { id: 'r3', fecha: '2027-01-20', actividad: 'A2', tipo: 'importe', categoria: 'material', concepto: '', importe: 50 }];
const conReales = corte => { const e = construirEdt(RES); return indicadores(e, bac(e, PART, []), RES, corte, costesReales(e, REALES, [], corte)); };
test('indicadores con reales: CR, CV, CPI, EAC, VAC y TCPI', () => {
  const b = conReales('2027-01-13');
  assert.deepEqual({ ac: b.ac, cv: b.cv, cpi: b.cpi, eac: b.eac, vac: b.vac, tcpi: b.tcpi }, { ac: 1000, cv: -500, cpi: 0.5, eac: 6000, vac: -3000, tcpi: 1.25 });
  assert.equal(b.etc, 5000, 'ETC = EAC − AC'); assert.equal(b.gastado, 33, 'porcentaje gastado = AC / BAC');
  assert.equal(b.pendiente, null);
  const s = b.porNodo.get('S1'); assert.deepEqual([s.ac, s.cv, s.cpi], [600, -600, 0]);
  assert.equal(b.curva[1].ac, 400); assert.equal(b.curva[7].ac, 1000); assert.equal(b.curva[8].ac, null, 'después del corte no se pinta');
  const c = cierreDe(b, { cuenta: 'x' }, 'ahora');
  assert.deepEqual({ ac: c.ac, cpi: c.cpi, eac: c.eac }, { ac: 1000, cpi: 0.5, eac: 6000 });
  assert.equal(c.productos[0].ac, 1000);
});
test('indicadores con reales: sin CR a la fecha, el CPI no se calcula', () => {
  const a = conReales('2027-01-04');
  assert.equal(a.ac, 0); assert.equal(a.cpi, null); assert.equal(a.eac, null); assert.equal(a.pendiente, null);
});

// Coherencia con Planificación: mismos días hábiles (calendario y tramos) y línea base
test('indicadores: el VP usa el calendario laboral de Planificación', () => {
  const lab = laborableEn({ noLaborables: ['2027-01-06'], laborables: ['2027-01-09'] });
  assert.equal(diasHabiles('2027-01-04', '2027-01-15', lab), 10, '−1 festivo, +1 sábado laborable');
  assert.equal(diasHabiles('2027-01-04', '2027-01-15'), 10);
  const res = { ...RES, calendario: { noLaborables: ['2027-01-06'], laborables: [] } };
  const a = ind('2027-01-08', PART, res);
  assert.equal(a.porNodo.get('P1').pv - a.porNodo.get('S1').pv, 444.45, 'A1: 4 de sus 9 días hábiles (el resto del redondeo, a los primeros días)');
  assert.equal(a.es.finPlan, '2027-01-22'); assert.equal(a.es.pd, 14, 'el festivo no cuenta');
});
test('indicadores: con tramos, el VP solo se reparte en los días de tramo', () => {
  const res = { ...RES, actividades: RES.actividades.map(x => x.id === 'A1' ? { ...x, tramos: [['2027-01-04', '2027-01-05'], ['2027-01-11', '2027-01-15']] } : x) };
  const a = ind('2027-01-08', PART, res);
  assert.equal(a.porNodo.get('P1').pv - a.porNodo.get('S1').pv, 285.72, 'A1: 2 de sus 7 días de tramo (el resto del redondeo, a los primeros días)');
});
const LB = { id: 'lb1', nombre: 'Aprobada CDR', fechaPlan: '2026-12-01', fijada: '2026-12-02T10:00:00Z', por: 'DEMO\\ana', bac: 3100,
  actividades: { A1: { inicio: '2027-01-11', fin: '2027-01-22', bac: 1000 }, A2: { inicio: '2027-01-11', fin: '2027-01-22', bac: 1500 }, AX: { inicio: '2027-01-11', fin: '2027-01-22', bac: 600 } } };
test('indicadores contra la línea base: BAC y fechas congelados, avance actual', () => {
  const e = construirEdt(RES), b = indicadores(e, bac(e, PART, []), RES, '2027-01-13', null, LB);
  assert.equal(b.bac, 3100, 'BAC de la línea base'); assert.equal(b.bacActual, 3000, 'presupuesto actual');
  assert.equal(b.pv, 930, '3 de 10 días de la línea base'); assert.equal(b.ev, 500, 'A1 al 50 % de su BAC de línea base; AX ya no está: 0');
  assert.equal(b.porNodo.get('P1').bac, 2500, 'los nodos suman lo que de la línea base sigue en la EDT');
  assert.deepEqual(b.lineaBase, { id: 'lb1', nombre: 'Aprobada CDR', fechaPlan: '2026-12-01', fijada: '2026-12-02T10:00:00Z' });
  assert.equal(b.sinLineaBase, false);
  assert.equal(b.es.inicio, '2027-01-11'); assert.equal(b.es.finPlan, '2027-01-22');
  assert.equal(cierreDe(b, { cuenta: 'x' }, 'ahora').lineaBase, 'lb1');
});

// Fase 2: el VP sale del reparto diario
test('indicadores: VP del reparto (perfil inicio)', () => {
  const part = { A1: [{ ...I(1000), perfil: 'inicio' }], A2: [I(2000)] };
  assert.equal(ind('2027-01-04', part).pv, 1000, 'todo el primer día');
});
test('indicadores: línea base antigua sin líneas reparte su BAC uniforme', () => {
  const e = construirEdt(RES);
  assert.equal(indicadores(e, bac(e, PART, []), RES, '2027-01-13', null, LB).pv, 930);
});
test('indicadores: al final del plan el VP es el BAC', () => {
  const part = { A1: [{ id: 'h', tipo: 'horas', categoria: 'mano de obra', concepto: '', tarifa: 'T', horas: 7 }], A2: [I(2000.01)] };
  const e = construirEdt(RES), t = bac(e, part, [{ codigo: 'T', unidad: 'hora', importe: 33.33, desde: '', hasta: '' }]);
  const z = indicadores(e, t, RES, '2027-03-01');
  assert.equal(z.pv, z.bac); assert.equal(z.curva.at(-1).pv, z.bac);
});
test('indicadores: tabla por meses', () => {
  const res = { ...RES, actividades: RES.actividades.map(x => x.id === 'A2' ? { ...x, inicio: '2027-01-25', fin: '2027-02-05' } : x) };
  const e = construirEdt(res), b = indicadores(e, bac(e, PART, []), res, '2027-02-28', costesReales(e, REALES, [], '2027-02-28'));
  assert.deepEqual(b.meses.map(m => m.mes), ['2027-01', '2027-02']);
  assert.equal(b.meses[0].pv, 2000, 'A1 entera y A2 una semana de dos'); assert.equal(b.meses[1].pv, 1000);
  assert.equal(b.meses.at(-1).pvAcum, b.bac); assert.equal(b.meses.at(-1).acAcum, b.ac); assert.equal(b.meses[0].ac, 1050); assert.equal(b.meses[1].ac, 0);
  assert.equal(ind('2027-01-13').meses[0].ac, null, 'sin costes incurridos');
});
test('indicadores: con línea base, la curva y el ES usan su calendario congelado', () => {
  const res = { ...RES, calendario: { noLaborables: [], laborables: [] } };
  const lb = { ...LB, actividades: { A1: { inicio: '2027-01-11', fin: '2027-01-22', bac: 1000 } }, bac: 1000, calendario: { noLaborables: ['2027-01-13'], laborables: [] }, tarifas: [] };
  const e = construirEdt(res), b = indicadores(e, bac(e, PART, [], res.calendario), res, '2027-01-15', null, lb);
  assert.ok(!b.curva.some(p => p.fecha === '2027-01-13'), 'el festivo de la línea base no es un punto de la curva');
  assert.equal(b.es.at, 4, '11, 12, 14 y 15 de enero');
});
test('indicadores: un importe «en una fecha» en una actividad sin fechas entra en el VP', () => {
  const res = { ...RES, actividades: [...RES.actividades, { id: 'A4', nodo: 'P1', nombre: 'Cuatro', edt: '1.2', inicio: '', fin: '', avance: 0 }] };
  const part = { ...PART, A4: [{ id: 'f', tipo: 'importe', categoria: 'material', concepto: '', importe: 500, perfil: 'fecha', fechaReparto: '2027-01-12' }] };
  const e = construirEdt(res), t = bac(e, part, [], res.calendario), b = indicadores(e, t, res, '2027-03-01');
  assert.equal(t.total, 3500); assert.equal(b.pv, 3500, 'al final, el VP es el BAC');
});
// Fase 3: comprometido pendiente y coste atado (no tocan CR, CPI ni EAC)
import { compromisosA } from '../../app/modulos/costes/js/compromisos.js';
test('indicadores: comprometido pendiente y coste atado; CPI y EAC no cambian', () => {
  const corte = '2027-01-13', e = construirEdt(RES), t = bac(e, PART, []), cr = costesReales(e, REALES, [], corte);
  const subs = [{ id: 'S1', po: 'PO-1', nombre: 'Sub', nodo: 'S1', actividades: ['A2'], proveedor: 'Acme', estado: 'En curso' }];
  const comp = compromisosA(subs, { S1: { po: 'PO-1', importe: 5000, fecha: '2027-01-02', por: 'x' } }, [{ id: 'f', fecha: '2027-01-05', actividad: 'A2', tipo: 'importe', categoria: 'subcontratación', concepto: '', importe: 500.5, po: 'PO-1' }], [], corte);
  const sin = indicadores(e, t, RES, corte, cr), con = indicadores(e, t, RES, corte, cr, null, comp);
  assert.equal(con.comprometido, 5000); assert.equal(con.facturadoSub, 500.5); assert.equal(con.comprometidoPendiente, 4499.5);
  assert.equal(con.atado, Math.round((con.ac + 4499.5) * 100) / 100);
  assert.equal(con.porNodo.get('S1').comprometidoPendiente, 4499.5); assert.equal(con.porNodo.get('P1').comprometidoPendiente, 4499.5);
  assert.deepEqual([con.ac, con.cpi, con.eac, con.vac], [sin.ac, sin.cpi, sin.eac, sin.vac]);
  assert.equal(con.atadoSobreEac, con.atado > con.eac);
  assert.deepEqual([sin.comprometidoPendiente, sin.atado, sin.atadoSobreEac], [0, sin.ac, false]);
  const c = cierreDe(con, { cuenta: 'x' }, 'ahora');
  assert.deepEqual([c.comprometido, c.facturado, c.comprometidoPendiente], [5000, 500.5, 4499.5]);
});
test('indicadores: con el coste atado por encima del EAC, se marca', () => {
  const corte = '2027-01-13', e = construirEdt(RES), t = bac(e, PART, []), cr = costesReales(e, REALES, [], corte);
  const subs = [{ id: 'S1', po: 'PO-1', nombre: 'Sub', nodo: 'S1', actividades: [], proveedor: '', estado: 'En curso' }];
  const comp = compromisosA(subs, { S1: { po: 'PO-1', importe: 1e6, fecha: '2027-01-02', por: 'x' } }, [], [], corte);
  assert.equal(indicadores(e, t, RES, corte, cr, null, comp).atadoSobreEac, true);
});

test('indicadores: EAC alternativos y TSPI(t)', () => {
  const b = conReales('2027-01-13');   // BAC 3000, VG 500, CR 1000, CPI 0,5, SPI(t) 0,625; ES 5, AT 8, PD 15
  assert.deepEqual(b.eacs, { cpi: 6000, plan: 3500, cpiSpit: 9000 });
  assert.equal(b.es.tspit, 1.429, '(PD − ES) / (PD − AT)');
  const s = ind('2027-01-13');
  assert.equal(s.eacs, null, 'sin costes incurridos no hay EAC');
  assert.equal(s.es.tspit, 1.429);
  assert.equal(ind('2027-02-10').es.tspit, null, 'pasado el fin planificado no se calcula');
});

test('indicadores: curva S y earned schedule de un nodo', () => {
  const b = conReales('2027-01-13'), s = b.curvaDe('S1');
  assert.equal(s.nombre, 'Sistema');
  assert.deepEqual({ inicio: s.es.inicio, pd: s.es.pd, at: s.es.at, es: s.es.es, spit: s.es.spit }, { inicio: '2027-01-11', pd: 10, at: 3, es: 0, spit: 0 });
  assert.equal(s.curva.at(-1).pv, 2000, 'solo el VP de su rama');
  assert.equal(s.curva.find(p => p.fecha === '2027-01-13').ac, 600, 'solo el CR de su rama');
  const p = b.curvaDe('P1');
  assert.deepEqual(p.es, b.es, 'el nodo raíz es todo el proyecto');
  assert.equal(b.curvaDe('NO-EXISTE'), null);
});

test('indicadores: avance planificado = PV / BAC (presupuesto previsto hasta la fecha de cálculo)', () => {
  // A2 con su importe al inicio (11 ene): a 13 ene el plan ya prevé gastado todo su presupuesto, aunque solo lleve 3 de 10 días
  const part = { A1: [I(1000)], A2: [{ ...I(2000), perfil: 'inicio' }] };
  const b = ind('2027-01-13', part);
  assert.equal(b.avancePlanificado, 93, '(800 + 2000) / 3000');
  assert.equal(b.porNodo.get('S1').avancePlanificado, 100, 'por dinero, no por tiempo (3/10 días)');
  assert.equal(ind('2027-01-01', part).avancePlanificado, 0);
  assert.equal(ind('2027-02-01', part).avancePlanificado, 100);
});

// A1 al 30 % y A2 al 10 %: VG 300 + 200 = 500, igual que con A1 al 50 %, pero ganado fuera de orden
const conAvances = (a1, a2, crit = {}) => ({ ...RES, actividades: RES.actividades.map(a => ({ ...a, avance: a.id === 'A1' ? a1 : a.id === 'A2' ? a2 : a.avance, critica: !!crit[a.id] })) });
test('indicadores: factor P, adherencia al plan del valor ganado', () => {
  const b = ind('2027-01-13', PART, conAvances(50, 0));   // ES 5 (8 ene): PV de A1 500 y de A2 0
  assert.equal(b.es.p, 1, 'ganado justo donde tocaba');
  assert.equal(b.es.adelantado, 0);
  const c = ind('2027-01-13', PART, conAvances(30, 10));
  assert.equal(c.es.es, 5);
  assert.equal(c.es.p, 0.6, '(min(500, 300) + min(0, 200)) / 500');
  assert.equal(c.es.adelantado, 200, 'ganado en A2 antes de tiempo');
  assert.equal(ind('2027-01-13', PART, conAvances(0, 0)).es.p, null, 'sin valor ganado no hay ES ni factor P');
});

test('indicadores: cronograma ganado de la ruta crítica (por duración)', () => {
  const c = ind('2027-01-13', PART, conAvances(50, 10, { A2: true }));
  assert.equal(c.critica.n, 1);
  assert.deepEqual({ inicio: c.critica.es.inicio, pd: c.critica.es.pd, es: c.critica.es.es, at: c.critica.es.at, spit: c.critica.es.spit, fin: c.critica.es.finPrevisto },
    { inicio: '2027-01-11', pd: 10, es: 1, at: 3, spit: 0.333, fin: '2027-02-22' });
  assert.equal(ind('2027-01-13').critica, null, 'sin ruta crítica publicada');
  // Una actividad crítica sin presupuesto también cuenta: el cronograma de la ruta crítica se mide por duración
  const d = ind('2027-01-13', PART, conAvances(50, 10, { A3: true }));   // A3: 11-22 ene, sin presupuesto, al 100 %
  assert.deepEqual({ n: d.critica.n, es: d.critica.es.es, at: d.critica.es.at, spit: d.critica.es.spit }, { n: 1, es: 10, at: 3, spit: 3.333 });
});
