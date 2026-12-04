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
