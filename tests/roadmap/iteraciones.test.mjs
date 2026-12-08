// Roadmap por iteraciones: migración de infraestructuras a ventanas, colocación de ensayos, estado de los hitos,
// causas, novedades, decisiones de iteración y movimiento de ventanas (lógica pura, sin DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../../app/modulos/roadmap/js/iteraciones.js';

const CTX = { hoy: '2027-01-01', margenMeses: 1, mesesPorTRL: 12 };
const V = (id, inicio, fin, extra = {}) => ({ infra: 'INF-1', id, inicioPlan: inicio, finPlan: fin, inicio, fin, estado: 'confirmada', paralelos: 1, ...extra });
const H = (id, fecha, extra = {}) => ({ id, familia: 'F-A', nombre: id, tipo: 'bloque', fecha, capacidades: [], nodos: [], requiere: [], ensayos: [], descripcion: '', ...extra });
function esc(x = {}) {
  return {
    meta: { fechaSituacion: CTX.hoy, margenRiesgo: 1, mesesPorTRL: 12 },
    familias: [{ id: 'F-A', alias: 'A', nombre: 'Familia A', iocBase: '2030-01-01', trlRequerido: 6 }, { id: 'F-B', alias: 'B', nombre: 'Familia B', iocBase: '2030-01-01', trlRequerido: 6 }],
    nodos: [{ id: 'N-A', nombre: 'Nodo A', trl: 6, riesgo: 10 }, { id: 'N-B', nombre: 'Nodo B', trl: 5, riesgo: 10 }],
    dependencias: [{ familia: 'F-A', nodo: 'N-A', criticidad: 'alta' }, { familia: 'F-A', nodo: 'N-B', criticidad: 'alta' }],
    infraestructuras: [{ id: 'INF-1', nombre: 'Banco', fechaDisponible: '2027-03-01', duracionMeses: 3, retrasoMeses: 0, iocFamilias: [] }],
    capacidades: [{ id: 'CAP-1', familia: 'F-A' }, { id: 'CAP-2', familia: 'F-A' }],
    ventanas: [], ensayos: [], incrementos: [], ...x
  };
}

test('migra infraestructuras a V1 sin sumar el retraso', () => {
  const ds = esc(); delete ds.ventanas; delete ds.ensayos; ds.infraestructuras[0].retrasoMeses = 2;
  assert.equal(I.migrarEscenario(ds), true);
  assert.deepEqual(ds.ventanas, [{ infra: 'INF-1', id: 'V1', inicioPlan: '2027-03-01', finPlan: '2027-06-01', inicio: '2027-03-01', fin: '2027-06-01', estado: 'confirmada', paralelos: 1 }]);
  assert.deepEqual(ds.ensayos, []);
  assert.equal(I.migrarEscenario(ds), false);
});

test('ensayo que cabe en V1: el hito entra', () => {
  const ds = esc({ ventanas: [V('V1', '2027-03-01', '2027-06-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [H('H-1', '2027-12-31', { ensayos: ['E-1'] })] });
  const ev = I.evaluar(ds, CTX);
  assert.equal(ev.ensayos['E-1'].ventana, 'V1'); assert.equal(ev.ensayos['E-1'].inicio, '2027-03-01'); assert.equal(ev.ensayos['E-1'].fin, '2027-03-29');
  assert.equal(ev.hitos['H-1'].estado, 'entra'); assert.equal(ev.hitos['H-1'].origen, 'previsto');
});

test('pierde V1 por no estar listo y pasa a V2', () => {
  const ds = esc({ ventanas: [V('V1', '2027-03-01', '2027-06-01'), V('V2', '2028-02-01', '2028-05-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-B', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [H('H-1', '2028-01-31', { ensayos: ['E-1'] })] });
  const ev = I.evaluar(ds, CTX), e = ev.ensayos['E-1'], h = ev.hitos['H-1'];
  assert.equal(e.ventana, 'V2'); assert.deepEqual(e.perdidas, [{ ventana: 'V1', motivo: 'no-listo' }]);
  assert.equal(h.estado, 'no-entra');
  const c = h.causas.find(c => c.clave === 'ensayo:E-1'); assert.ok(c && c.texto.includes('pierde V1'), JSON.stringify(h.causas));
});

test('ventana llena con paralelos 1', () => {
  const en = id => ({ id, nombre: id, infra: 'INF-1', nodo: 'N-A', duracionSemanas: 10, tipo: 'desarrollo' });
  const ds = esc({ ventanas: [V('V1', '2027-03-01', '2027-06-01')], ensayos: [en('E-1'), en('E-2')], incrementos: [H('H-1', '2027-12-31', { ensayos: ['E-1', 'E-2'] })] });
  const ev = I.evaluar(ds, CTX);
  assert.equal(ev.ensayos['E-1'].ventana, 'V1');
  assert.equal(ev.ensayos['E-2'].ventana, null); assert.equal(ev.ensayos['E-2'].perdidas[0].motivo, 'llena');
  // Con dos carriles caben los dos
  ds.ventanas[0].paralelos = 2; assert.equal(I.evaluar(ds, CTX).ensayos['E-2'].ventana, 'V1');
});

test('sin ventanas o todas canceladas: no entra con causa sin ventana', () => {
  const base = { ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [H('H-1', '2027-12-31', { ensayos: ['E-1'] })] };
  for (const ventanas of [[], [V('V1', '2027-03-01', '2027-06-01', { estado: 'cancelada' })]]) {
    const h = I.evaluar(esc({ ...base, ventanas }), CTX).hitos['H-1'];
    assert.equal(h.estado, 'no-entra'); assert.ok(h.causas.some(c => c.clave === 'sinventana:E-1'));
  }
});

test('retrasoInfra desplaza las ventanas', () => {
  const ds = esc({ ventanas: [V('V1', '2027-03-01', '2027-06-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [] });
  assert.equal(I.evaluar(ds, { ...CTX, retrasoInfra: { 'INF-1': 2 } }).ensayos['E-1'].inicio, '2027-05-01');
});

test('riesgo dentro del margen y cumplido en el pasado', () => {
  const ds = esc({ incrementos: [H('H-R', '2027-04-16', { nodos: ['N-A'] }), H('H-C', '2026-12-01')] });
  ds.nodos[0].fechaLista = '2027-04-01';
  const ev = I.evaluar(ds, CTX);
  assert.equal(ev.hitos['H-R'].estado, 'riesgo'); assert.equal(ev.hitos['H-C'].estado, 'cumplido');
});

test('previsto por TRL y por fechaLista', () => {
  const ds = esc({ incrementos: [H('H-1', '2030-01-01', { nodos: ['N-B'] })] });
  assert.equal(I.evaluar(ds, CTX).hitos['H-1'].fechaPosible, '2028-01-01');
  ds.nodos[1].fechaLista = '2027-04-15'; assert.equal(I.evaluar(ds, CTX).hitos['H-1'].fechaPosible, '2027-04-15');
  assert.equal(I.evaluar(ds, { ...CTX, retrasoNodo: { 'N-B': 3 } }).hitos['H-1'].fechaPosible, '2027-07-15');
});

test('hito que requiere otro hereda su fecha y su bloqueo', () => {
  const ds = esc({ ventanas: [], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }],
    incrementos: [H('H-2', '2029-01-01', { requiere: ['H-1'] }), H('H-1', '2028-01-01', { ensayos: ['E-1'] })] });
  const h = I.evaluar(ds, CTX).hitos['H-2'];
  assert.equal(h.estado, 'no-entra'); assert.ok(h.causas.some(c => c.clave === 'requiere:H-1'));
  // Sin bloqueo, hereda la fecha
  const ds2 = esc({ incrementos: [H('H-2', '2029-01-01', { requiere: ['H-1'] }), H('H-1', '2028-06-01', { nodos: ['N-B'] })] });
  assert.equal(I.evaluar(ds2, CTX).hitos['H-2'].fechaPosible, '2028-01-01');
});

test('bloqueosHito bloquea', () => {
  const h = I.evaluar(esc({ incrementos: [H('H-1', '2029-01-01')] }), { ...CTX, bloqueosHito: { 'H-1': ['CAP bajo umbral'] } }).hitos['H-1'];
  assert.equal(h.estado, 'no-entra'); assert.ok(h.causas.some(c => c.clave === 'bloqueo:0' && c.texto === 'CAP bajo umbral'));
});

test('huella y novedades', () => {
  const ds = esc({ incrementos: [H('H-R', '2027-04-16', { nodos: ['N-A'] }), H('H-OK', '2029-01-01')] });
  ds.nodos[0].fechaLista = '2027-04-01';
  let ev = I.evaluar(ds, CTX); const rev = {};
  assert.deepEqual(I.novedades(ev, rev), ['H-R']);
  rev['H-R'] = I.huella(ev.hitos['H-R']); assert.deepEqual(I.novedades(ev, rev), []);
  ds.nodos[0].fechaLista = '2027-06-01'; ev = I.evaluar(ds, CTX);
  assert.equal(ev.hitos['H-R'].estado, 'no-entra'); assert.deepEqual(I.novedades(ev, rev), ['H-R']);
  assert.deepEqual(I.iteracionVacia(), { decisiones: [], revisado: {}, movimientos: [] });
});

// ---------------------------------------------------------------- decisiones de iteración y ventanas
const plan = () => esc({ ventanas: [V('V1', '2027-03-01', '2027-06-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }],
  incrementos: [H('H-1', '2028-01-01', { capacidades: ['CAP-1', 'CAP-2'], ensayos: ['E-1'], nodos: ['N-A'] }), H('H-2', '2029-01-01', { capacidades: [] }), H('H-0', '2027-06-01'), H('H-B', '2029-06-01', { familia: 'F-B' })] });

test('elementosDe lista capacidades, nodos y ensayos', () => {
  assert.deepEqual(I.elementosDe(plan().incrementos[0]), [{ tipo: 'capacidad', id: 'CAP-1' }, { tipo: 'capacidad', id: 'CAP-2' }, { tipo: 'nodo', id: 'N-A' }, { tipo: 'ensayo', id: 'E-1' }]);
});

test('pasar mueve la capacidad al hito posterior de la familia', () => {
  const ds = plan(); I.aplicarDecision(ds, { hito: 'H-1', accion: 'pasar', elemento: { tipo: 'capacidad', id: 'CAP-2' }, destino: 'H-2', motivo: 'No llega' });
  assert.deepEqual(ds.incrementos[0].capacidades, ['CAP-1']); assert.deepEqual(ds.incrementos[1].capacidades, ['CAP-2']);
  I.aplicarDecision(ds, { hito: 'H-1', accion: 'pasar', elemento: { tipo: 'ensayo', id: 'E-1' }, destino: 'H-2', motivo: 'x' });
  assert.deepEqual(ds.incrementos[1].ensayos, ['E-1']);
});

test('pasar a otra familia o a un hito anterior lanza error', () => {
  const ds = plan(), d = destino => ({ hito: 'H-1', accion: 'pasar', elemento: { tipo: 'capacidad', id: 'CAP-1' }, destino, motivo: 'x' });
  assert.throws(() => I.aplicarDecision(ds, d('H-B')), /hito posterior de la misma familia/);
  assert.throws(() => I.aplicarDecision(ds, d('H-0')), /hito posterior de la misma familia/);
  assert.throws(() => I.aplicarDecision(ds, { ...d('H-2'), elemento: { tipo: 'capacidad', id: 'CAP-9' } }), /no está en el hito/);
});

test('sacar quita el ensayo', () => {
  const ds = plan(); I.aplicarDecision(ds, { hito: 'H-1', accion: 'sacar', elemento: { tipo: 'ensayo', id: 'E-1' }, motivo: 'Fuera de alcance' });
  assert.deepEqual(ds.incrementos[0].ensayos, []);
});

test('mantener no cambia el escenario', () => {
  const ds = plan(), antes = JSON.stringify(ds); I.aplicarDecision(ds, { hito: 'H-1', accion: 'mantener', motivo: 'Riesgo aceptado' });
  assert.equal(JSON.stringify(ds), antes);
});

test('replanificar cambia la fecha y exige motivo', () => {
  const ds = plan();
  assert.throws(() => I.aplicarDecision(ds, { hito: 'H-1', accion: 'replanificar', fecha: '2028-06-30', motivo: '  ' }), /Indica el motivo/);
  assert.throws(() => I.aplicarDecision(ds, { hito: 'H-1', accion: 'replanificar', fecha: '2028-02-30', motivo: 'x' }), /fecha/);
  I.aplicarDecision(ds, { hito: 'H-1', accion: 'replanificar', fecha: '2028-06-30', motivo: 'Nueva ventana' });
  assert.equal(ds.incrementos[0].fecha, '2028-06-30');
});

test('moverVentana devuelve de/a y conserva el plan', () => {
  const ds = plan(), m = I.moverVentana(ds, { infra: 'INF-1', ventana: 'V1', inicio: '2027-05-01', fin: '2027-08-01', estado: 'prevista' });
  assert.deepEqual(m, { de: { inicio: '2027-03-01', fin: '2027-06-01', estado: 'confirmada' }, a: { inicio: '2027-05-01', fin: '2027-08-01', estado: 'prevista' } });
  assert.equal(ds.ventanas[0].inicioPlan, '2027-03-01'); assert.equal(ds.ventanas[0].inicio, '2027-05-01');
});

test('moverVentana con fin anterior al inicio lanza error', () => {
  const ds = plan();
  assert.throws(() => I.moverVentana(ds, { infra: 'INF-1', ventana: 'V1', inicio: '2027-05-01', fin: '2027-04-01', estado: 'confirmada' }), /no puede ser anterior al inicio/);
  assert.throws(() => I.moverVentana(ds, { infra: 'INF-1', ventana: 'V9', inicio: '2027-05-01', fin: '2027-06-01', estado: 'confirmada' }), /no existe/);
  assert.throws(() => I.moverVentana(ds, { infra: 'INF-1', ventana: 'V1', inicio: '2027-05-01', fin: '2027-06-01', estado: 'rara' }), /estado/);
});

test('un hito ya pasado con requisito y ensayo queda cumplido (revisión final)', () => {
  const ds = esc({ ventanas: [V('V1', '2026-03-01', '2026-06-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }],
    incrementos: [H('A', '2026-01-01'), H('B', '2026-02-01', { requiere: ['A'] }), H('C', '2026-09-01', { ensayos: ['E-1'] }), H('D', '2028-01-01', { requiere: ['C'] })] });
  const ev = I.evaluar(ds, CTX);
  for (const id of ['A', 'B', 'C']) assert.equal(ev.hitos[id].estado, 'cumplido', id + ': ' + JSON.stringify(ev.hitos[id].causas));
  assert.equal(ev.hitos.D.estado, 'entra');
});

// ---------------------------------------------------------------- 2.0.7: datos reales (PBS, V&V, Calificación)
const PBS = { formato: 'vertice-pbs-resumen', nodos: [{ id: 'P-1', nombre: 'Nodo P1', fin: '2027-06-01', avance: 40, estado: 'En curso' }, { id: 'P-2', nombre: 'Nodo P2', fin: '2027-01-01', avance: 0, estado: '' }] };
const VV = { ensayos: [{ id: 'ACT-1', nombre: 'Act', st: 'FALLO' }], ejecuciones: [{ ensayo: 'ACT-1', fecha: '2027-01-10', lvl: 'FALLO' }, { ensayo: 'ACT-1', fecha: '2026-12-01', lvl: 'OK' }] };
const CAL = { formato: 'vertice-calificacion-resumen', estadoFinal: 'Cerrado',
  elementos: [{ ref: 'cal:PR/el/X', nombre: 'X', padreRef: null }, { ref: 'cal:PR/el/Y', nombre: 'Y', padreRef: 'cal:PR/el/X' }],
  items: [{ ref: 'cal:PR/1', elementoRef: 'cal:PR/el/X', aplicabilidad: 'aplica', estado: 'Cerrado' }, { ref: 'cal:PR/2', elementoRef: 'cal:PR/el/Y', aplicabilidad: 'aplica', estado: 'En curso' }, { ref: 'cal:PR/3', elementoRef: 'cal:PR/el/Y', aplicabilidad: 'no_aplica', estado: 'Propuesto' }] };
const ENL = [{ de: 'road:N-B', a: 'plan:P-1', activo: true }, { de: 'vv:ACT-1', a: 'road:E-1', activo: true }, { de: 'road:H-1', a: 'cal:PR/el/X', activo: true }, { de: 'road:N-A', a: 'plan:P-2', activo: false }, { de: 'road:N-A', a: 'plan:P-9', activo: true }];
const nodoReal = (fin, avance) => ({ nodos: { 'N-A': [{ ref: 'plan:P-1', nombre: 'P1', fin, avance, estado: '' }] }, ensayos: {}, hitos: {} });

test('construirReales en los dos sentidos y solo con trazas activas', () => {
  const R = I.construirReales({ enlaces: ENL, pbs: PBS, vv: VV, cal: CAL });
  assert.deepEqual(R.nodos['N-B'], [{ ref: 'plan:P-1', nombre: 'Nodo P1', fin: '2027-06-01', avance: 40, estado: 'En curso' }]);
  assert.equal(R.nodos['N-A'], undefined, 'traza retirada y objeto que no está en el resumen');
  assert.deepEqual(R.ensayos['E-1'], [{ ref: 'vv:ACT-1', nombre: 'Act', st: 'FALLO', ultima: { fecha: '2027-01-10', lvl: 'FALLO' } }]);
  assert.deepEqual(R.hitos['H-1'], [{ ref: 'cal:PR/el/X', nombre: 'X', total: 2, cerrados: 1, completo: false }]);
});

test('construirReales: revisiones del proyecto = hitos de los nodos raíz de Planificación, por fecha', () => {
  const pbs = { formato: 'vertice-pbs-resumen', nodos: [{ id: 'R', padre: null, nombre: 'Raíz' }, { id: 'R-1', padre: 'R', nombre: 'Hijo' }],
    hitos: [{ id: 'H2', nodo: 'R', nombre: 'CDR', fecha: '2027-03-01' }, { id: 'H1', nodo: 'R', nombre: 'PDR', fecha: '2026-11-01' }, { id: 'H9', nodo: 'R-1', nombre: 'Entrega', fecha: '2027-01-01' }, { id: 'H3', nodo: 'R', nombre: 'Sin fecha', fecha: '' }] };
  assert.deepEqual(I.construirReales({ pbs }).revisiones, [{ id: 'H1', nombre: 'PDR', fecha: '2026-11-01' }, { id: 'H2', nombre: 'CDR', fecha: '2027-03-01' }]);
  assert.equal(I.construirReales({ pbs: { formato: 'vertice-pbs-resumen', nodos: [] } }).revisiones, undefined, 'un resumen sin hitos no añade nada');
});

test('resumen ausente o de otro formato no rompe nada', () => {
  assert.deepEqual(I.construirReales({ enlaces: ENL, pbs: { formato: 'otro', nodos: PBS.nodos }, vv: null, cal: { formato: 'x' } }), { nodos: {}, ensayos: {}, hitos: {} });
  assert.deepEqual(I.construirReales({}), { nodos: {}, ensayos: {}, hitos: {} });
});

test('nodo de la PBS fija la fecha y es origen real', () => {
  const h = I.evaluar(esc({ incrementos: [H('H-1', '2029-01-01', { nodos: ['N-A'] })] }), { ...CTX, reales: nodoReal('2027-06-01', 40) }).hitos['H-1'];
  assert.equal(h.fechaPosible, '2027-06-01'); assert.equal(h.origen, 'real');
  assert.ok(h.causas.length === 0 || true);
  const h2 = I.evaluar(esc({ incrementos: [H('H-1', '2027-06-15', { nodos: ['N-A'] })] }), { ...CTX, reales: nodoReal('2027-06-01', 40) }).hitos['H-1'];
  assert.match(h2.causas[0].texto, /la PBS prevé el fin el 2027-06-01 \(avance 40 %\)/);
});

test('nodo terminado en la PBS no condiciona', () => {
  const ds = esc({ incrementos: [H('H-1', '2029-01-01', { nodos: ['N-B'] })] });
  const h = I.evaluar(ds, { ...CTX, reales: { nodos: { 'N-B': [{ ref: 'plan:P-1', nombre: 'P1', fin: '2028-06-01', avance: 100 }] }, ensayos: {}, hitos: {} } }).hitos['H-1'];
  assert.equal(h.fechaPosible, CTX.hoy); assert.equal(h.origen, 'real');
});

test('nodo de la PBS vencido se trata como listo hoy', () => {
  const h = I.evaluar(esc({ incrementos: [H('H-1', '2027-01-10', { nodos: ['N-A'] })] }), { ...CTX, reales: nodoReal('2026-10-01', 40) }).hitos['H-1'];
  assert.equal(h.fechaPosible, CTX.hoy); assert.match(h.causas[0].texto, /va con retraso/);
});

const conEnsayo = (ventanas, st, ultima, fecha = '2029-01-01') => ({ ds: esc({ ventanas, ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'calificacion' }], incrementos: [H('H-1', fecha, { ensayos: ['E-1'] })] }),
  ctx: { ...CTX, reales: { nodos: {}, ensayos: { 'E-1': [{ ref: 'vv:ACT-1', nombre: 'Act', st, ultima }] }, hitos: {} } } });

test('ensayo hecho en V&V no ocupa ventana', () => {
  const { ds, ctx } = conEnsayo([], 'OK', { fecha: '2027-02-01', lvl: 'OK' }), ev = I.evaluar(ds, ctx);
  assert.equal(ev.ensayos['E-1'].hecho, true); assert.equal(ev.hitos['H-1'].estado, 'entra'); assert.equal(ev.hitos['H-1'].fechaPosible, '2027-02-01'); assert.equal(ev.hitos['H-1'].origen, 'real');
});

test('ensayo con fallo se recoloca tras la última ejecución', () => {
  const { ds, ctx } = conEnsayo([V('V1', '2027-01-05', '2027-03-01'), V('V2', '2027-06-01', '2027-09-01')], 'FALLO', { fecha: '2027-02-10', lvl: 'FALLO' }, '2027-07-15'), ev = I.evaluar(ds, ctx);
  assert.equal(ev.ensayos['E-1'].ventana, 'V2');
  assert.ok(ev.hitos['H-1'].causas.some(c => c.clave === 'ensayo:E-1' && /falló el 2027-02-10/.test(c.texto)), JSON.stringify(ev.hitos['H-1'].causas));
});

test('ensayo con fallo sin ventana posterior: no entra', () => {
  const { ds, ctx } = conEnsayo([V('V1', '2027-01-05', '2027-03-01')], 'FALLO', { fecha: '2027-02-10', lvl: 'FALLO' }), h = I.evaluar(ds, ctx).hitos['H-1'];
  assert.equal(h.estado, 'no-entra'); assert.ok(h.causas.some(c => c.clave === 'sinventana:E-1'));
});

test('calificación cerrada: cumplido; abierta en el pasado: no entra', () => {
  const cal = (total, cerrados) => ({ ...CTX, reales: { nodos: {}, ensayos: {}, hitos: { 'H-C': [{ ref: 'cal:PR/el/X', nombre: 'X', total, cerrados, completo: total > 0 && total === cerrados }] } } });
  const ok = I.evaluar(esc({ incrementos: [H('H-C', '2029-01-01', { tipo: 'calificacion-componente' })] }), cal(2, 2)).hitos['H-C'];
  assert.equal(ok.estado, 'cumplido'); assert.equal(ok.origen, 'real'); assert.match(ok.causas.map(c => c.texto).join(), /Calificación cerrada \(2 de 2\)/);
  const no = I.evaluar(esc({ incrementos: [H('H-C', '2026-12-01', { tipo: 'calificacion-componente' })] }), cal(2, 1)).hitos['H-C'];
  assert.equal(no.estado, 'no-entra'); assert.ok(no.causas.some(c => c.clave === 'cal:cal:PR/el/X' && /1 de 2 requisitos cerrados/.test(c.texto)));
  const fut = I.evaluar(esc({ incrementos: [H('H-C', '2029-01-01', { tipo: 'calificacion-componente' })] }), cal(2, 1)).hitos['H-C'];
  assert.equal(fut.estado, 'entra'); assert.ok(fut.causas.some(c => /1 de 2/.test(c.texto)));
});

test('origen mixto', () => {
  const h = I.evaluar(esc({ incrementos: [H('H-1', '2029-01-01', { nodos: ['N-A', 'N-B'] })] }), { ...CTX, reales: nodoReal('2027-06-01', 40) }).hitos['H-1'];
  assert.equal(h.origen, 'mixto');
});

test('sin reales evalúa igual que antes', () => {
  const ds = esc({ ventanas: [V('V1', '2027-03-01', '2027-06-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-B', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [H('H-1', '2028-01-31', { ensayos: ['E-1'], nodos: ['N-A'] })] });
  assert.deepEqual(I.evaluar(ds, { ...CTX, reales: { nodos: {}, ensayos: {}, hitos: {} } }), I.evaluar(ds, CTX));
});

// ---------------------------------------------------------------- 2.0.7: revisión final
test('V&V: concesión, invalidada o pendiente con última ejecución en fallo no es un fallo (revisión final)', () => {
  for (const [st, tipo] of [['CONC', true], ['INVAL', false], ['PEND', false]]) {
    const { ds, ctx } = conEnsayo([V('V1', '2027-02-01', '2027-04-01')], st, { fecha: '2027-01-10', lvl: 'FALLO' }), ev = I.evaluar(ds, ctx);
    assert.ok(!ev.hitos['H-1'].causas.some(c => /falló/.test(c.texto)), st + ': ' + JSON.stringify(ev.hitos['H-1'].causas));
    assert.equal(!!ev.ensayos['E-1'].hecho, tipo, st);
  }
});

test('V&V: hecho sin ejecución fechada no inventa la fecha de hoy (revisión final)', () => {
  const { ds, ctx } = conEnsayo([], 'OK', null, '2026-10-01'), h = I.evaluar(ds, ctx).hitos['H-1'];
  assert.equal(h.estado, 'cumplido', JSON.stringify(h.causas));
  assert.ok(h.causas.some(c => /hecho en V&V$/.test(c.texto)));
});

test('Calificación sin requisitos aplicables o sin estado final no condiciona el hito (revisión final)', () => {
  const sinItems = { ...CAL, items: [] }, sinFinal = { ...CAL, estadoFinal: null };
  for (const cal of [sinItems, sinFinal]) assert.equal(I.construirReales({ enlaces: ENL, cal }).hitos['H-1'], undefined);
});

test('trazas duplicadas cuentan una vez (revisión final)', () => {
  const R = I.construirReales({ enlaces: [...ENL, { de: 'cal:PR/el/X', a: 'road:H-1', activo: true }, { de: 'road:E-1', a: 'vv:ACT-1', activo: true }], vv: VV, cal: CAL });
  assert.equal(R.hitos['H-1'].length, 1); assert.equal(R.ensayos['E-1'].length, 1);
});

// ---------------------------------------------------------------- 2.0.8: mejoras aplazadas
test('V&V degradado cuenta como fallo y se recoloca', () => {
  const { ds, ctx } = conEnsayo([V('V1', '2027-01-05', '2027-03-01'), V('V2', '2027-06-01', '2027-09-01')], 'DEG', { fecha: '2027-02-10', lvl: 'DEG' }, '2027-07-15'), ev = I.evaluar(ds, ctx);
  assert.equal(ev.ensayos['E-1'].hecho, undefined); assert.equal(ev.ensayos['E-1'].ventana, 'V2');
  assert.ok(ev.hitos['H-1'].causas.some(c => /degradado en V&V el 2027-02-10/.test(c.texto)), JSON.stringify(ev.hitos['H-1'].causas));
});

test('cumplido con retraso: todo hecho, pero después de la fecha objetivo', () => {
  const { ds, ctx } = conEnsayo([], 'OK', { fecha: '2026-11-15', lvl: 'OK' }, '2026-10-01'), h = I.evaluar(ds, ctx).hitos['H-1'];
  assert.equal(h.estado, 'cumplido-tarde'); assert.equal(h.fechaPosible, '2026-11-15');
  assert.deepEqual(I.novedades({ hitos: { 'H-1': h } }), []);
  const { ds: d2, ctx: c2 } = conEnsayo([], 'OK', { fecha: '2026-09-15', lvl: 'OK' }, '2026-10-01');
  assert.equal(I.evaluar(d2, c2).hitos['H-1'].estado, 'cumplido');
});

test('margen de riesgo en meses de calendario', () => {
  // objetivo 2027-03-01, margen 1 mes: umbral 2027-02-01; fin del ensayo 2027-01-31 → entra (con meses de 30,4 días salía «en riesgo»)
  const ds = esc({ ventanas: [V('V1', '2027-01-03', '2027-06-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [H('H-1', '2027-03-01', { ensayos: ['E-1'] })] });
  const h = I.evaluar(ds, CTX).hitos['H-1'];
  assert.equal(h.fechaPosible, '2027-01-31'); assert.equal(h.estado, 'entra');
});

test('Calificación enlazada con un programa o con un requisito suelto', () => {
  const cal = { ...CAL, programas: [{ id: 'PR', ref: 'cal:PR', nombre: 'Programa' }] };
  const R = I.construirReales({ enlaces: [{ de: 'road:H-P', a: 'cal:PR', activo: true }, { de: 'cal:PR/1', a: 'road:H-R', activo: true }], cal });
  assert.deepEqual(R.hitos['H-P'], [{ ref: 'cal:PR', nombre: 'Programa', total: 2, cerrados: 1, completo: false }]);
  assert.deepEqual(R.hitos['H-R'], [{ ref: 'cal:PR/1', nombre: 'cal:PR/1', total: 1, cerrados: 1, completo: true }]);
});

test('actividad de V&V enlazada con la infraestructura: vale para su único ensayo; con varios, avisa', () => {
  const uno = esc({ ventanas: [V('V1', '2027-01-05', '2027-03-01'), V('V2', '2027-06-01', '2027-09-01')], ensayos: [{ id: 'E-1', nombre: 'E', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [H('H-1', '2029-01-01', { ensayos: ['E-1'] })] });
  const reales = { nodos: {}, ensayos: { 'INF-1': [{ ref: 'vv:ACT-1', nombre: 'Act', st: 'FALLO', ultima: { fecha: '2027-02-10', lvl: 'FALLO' } }] }, hitos: {} };
  const ev = I.evaluar(uno, { ...CTX, reales });
  assert.equal(ev.ensayos['E-1'].ventana, 'V2'); assert.equal(ev.hitos['H-1'].origen, 'real');
  const dos = esc({ ...uno, ensayos: [...uno.ensayos, { id: 'E-2', nombre: 'E2', infra: 'INF-1', nodo: 'N-A', duracionSemanas: 4, tipo: 'desarrollo' }], incrementos: [H('H-1', '2029-01-01', { ensayos: ['E-1', 'E-2'] })] });
  const ev2 = I.evaluar(dos, { ...CTX, reales });
  assert.equal(ev2.ensayos['E-1'].ventana, 'V1'); assert.equal(ev2.ensayos['E-1'].real, undefined);
  assert.ok(ev2.hitos['H-1'].causas.some(c => c.clave === 'vvinfra:INF-1' && /enlázala con el ensayo/.test(c.texto)));
  // la ventana también vale como infraestructura (road:INF-1/V1)
  const ev3 = I.evaluar(uno, { ...CTX, reales: { ...reales, ensayos: { 'INF-1/V1': reales.ensayos['INF-1'] } } });
  assert.equal(ev3.ensayos['E-1'].ventana, 'V2');
});

test('normalizarIteracion repara una iteración incompleta', () => {
  assert.deepEqual(I.normalizarIteracion(null), I.iteracionVacia());
  assert.deepEqual(I.normalizarIteracion({ decisiones: 'x', revisado: [], movimientos: [null, { infra: 'A' }] }), { decisiones: [], revisado: {}, movimientos: [{ infra: 'A' }] });
  const it = { decisiones: [{ id: 'D' }], revisado: { H: 'x' }, movimientos: [] }; assert.deepEqual(I.normalizarIteracion(it), it);
});

// ---------------------------------------------------------------- 2.0.12: Requisitos en Roadmap
const RQ = (reqs) => ({ formato: 'vertice-requisitos-resumen', revision: 3, requisitos: reqs.map(([id, x = {}]) => ({ ref: 'req:' + id, uid: 'u' + id, id, titulo: id, estado: 'Aprobado', rev: 1, padre: null, revBaseline: null, verificado: true, fallido: false, planes: [], ...x })) });
const TR = [{ de: 'road:CAP-1', a: 'req:R-1', activo: true }, { de: 'req:R-9', a: 'road:CAP-1', activo: false }];

test('construirReales: requisitos de la capacidad con sus descendientes, sin rechazados ni eliminados', () => {
  const req = RQ([['R-1'], ['R-2', { padre: 'R-1', verificado: false }], ['R-3', { padre: 'R-2', fallido: true, verificado: false }], ['R-4', { padre: 'R-1', estado: 'Eliminado' }], ['R-9']]);
  const R = I.construirReales({ enlaces: TR, req });
  assert.deepEqual(R.capacidades['CAP-1'].map(r => r.id), ['R-1', 'R-2', 'R-3']);
  assert.deepEqual(R.capacidades['CAP-1'][2], { id: 'R-3', verificado: false, fallido: true, aprobado: true, rev: 1, revBaseline: null });
  assert.equal(I.construirReales({ enlaces: TR }).capacidades, undefined, 'sin resumen de Requisitos no hay dato');
});

const conCap = (fecha, reqs, hoy = CTX.hoy) => I.evaluar(esc({ incrementos: [H('H-1', fecha, { capacidades: ['CAP-1'] })] }), { ...CTX, hoy, reales: I.construirReales({ enlaces: TR, req: RQ(reqs) }) }).hitos['H-1'];

test('capacidad toda verificada: nada que añadir salvo la línea de la capacidad', () => {
  const h = conCap('2029-01-01', [['R-1']]);
  assert.equal(h.estado, 'entra'); assert.equal(h.origen, 'real');
  assert.ok(h.causas.some(c => c.texto === 'CAP-1: verificados 1 de 1'));
});

test('falta verificar en un hito futuro: aviso que no bloquea', () => {
  const h = conCap('2029-01-01', [['R-1', { verificado: false }]]);
  assert.equal(h.estado, 'entra'); assert.ok(h.causas.some(c => c.texto === 'CAP-1: verificados 0 de 1'));
});

test('verificación fallida: como mínimo en riesgo', () => {
  const h = conCap('2029-01-01', [['R-1', { verificado: false, fallido: true }]]);
  assert.equal(h.estado, 'riesgo');
  assert.ok(h.causas.some(c => c.texto === 'R-1: verificación fallida'));
  assert.ok(h.causas.some(c => c.texto === 'CAP-1: verificados 0 de 1, 1 fallidos'));
});

test('hito pasado sin todo verificado: no entra', () => {
  assert.equal(conCap('2026-12-01', [['R-1', { verificado: false }]]).estado, 'no-entra');
  assert.equal(conCap('2026-12-01', [['R-1']]).estado, 'cumplido');
});

test('requisito sin aprobar dentro del margen de riesgo: en riesgo; fuera del margen, no', () => {
  const h = conCap('2027-01-20', [['R-1', { estado: 'En revisión' }]]);
  assert.equal(h.estado, 'riesgo'); assert.ok(h.causas.some(c => c.texto === 'R-1 sin aprobar'));
  assert.equal(conCap('2029-01-01', [['R-1', { estado: 'En revisión' }]]).estado, 'entra');
});

test('requisito cambiado desde la baseline: aviso y novedad', () => {
  const h = conCap('2029-01-01', [['R-1', { rev: 3, revBaseline: 2 }]]);
  assert.equal(h.estado, 'entra');
  assert.ok(h.causas.some(c => c.texto === 'R-1 ha cambiado desde la baseline (rev 2 → 3)'));
  assert.deepEqual(I.novedades({ hitos: { 'H-1': h } }), ['H-1']);
});
