// Reparto de cada línea del presupuesto en los días hábiles de su actividad (calendario y tramos de Planificación).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PERFILES, repartoLinea, repartoActividad } from '../../app/modulos/costes/js/reparto.js';
import { laborableEn } from '../../app/modulos/costes/js/calendario.js';

const TARIFAS = [
  { codigo: 'ING', unidad: 'hora', importe: 50, desde: '', hasta: '2026-12-31' },
  { codigo: 'ING', unidad: 'hora', importe: 60, desde: '2027-01-01', hasta: '' },
  { codigo: 'TALLER', unidad: 'día', importe: 320, desde: '', hasta: '' },
  { codigo: 'X', unidad: 'hora', importe: 10, desde: '', hasta: '2026-12-31' },
  { codigo: 'X', unidad: 'hora', importe: 12, desde: '2027-01-05', hasta: '' }];
const lab = laborableEn({ noLaborables: ['2027-01-06'], laborables: [] });
const ACT = { inicio: '2026-12-28', fin: '2027-01-08' };   // 9 días hábiles: 28-31 dic, 1, 4, 5, 7 y 8 ene
const H = (tarifa, horas) => ({ id: 'h', tipo: 'horas', categoria: 'mano de obra', concepto: '', tarifa, horas });
const I = (importe, perfil, fechaReparto) => ({ id: 'i', tipo: 'importe', categoria: 'material', concepto: '', importe, ...(perfil ? { perfil } : {}), ...(fechaReparto ? { fechaReparto } : {}) });
const suma = dias => dias.reduce((s, d) => s + d[1], 0);

test('reparto: perfiles', () => assert.deepEqual(PERFILES, ['uniforme', 'inicio', 'fin', 'fecha']));
test('reparto: horas con la tarifa de cada día', () => {
  const r = repartoLinea(H('ING', 90), ACT, TARIFAS, lab);
  assert.equal(r.importe, 5000, '4 días a 50 € y 5 a 60 €, 10 h al día');
  assert.equal(r.dias.length, 9); assert.deepEqual(r.dias[0], ['2026-12-28', 50000]); assert.deepEqual(r.dias.at(-1), ['2027-01-08', 60000]);
  assert.equal(r.incidencia, null);
});
test('reparto: tarifa por día cuenta horas/8', () => assert.equal(repartoLinea(H('TALLER', 72), ACT, TARIFAS, lab).importe, 2880));
test('reparto: hueco de tarifa a mitad de actividad → sin importe con la fecha', () => {
  const r = repartoLinea(H('X', 9), ACT, TARIFAS, lab);
  assert.equal(r.importe, null); assert.match(r.incidencia, /2027-01-01/); assert.deepEqual(r.dias, []);
});
test('reparto: perfiles de importe', () => {
  const u = repartoLinea(I(1000), ACT, TARIFAS, lab);
  assert.equal(u.dias.length, 9); assert.equal(suma(u.dias), 100000); assert.equal(u.dias[0][1], 11112); assert.equal(u.dias[1][1], 11111);
  assert.deepEqual(repartoLinea(I(1000, 'inicio'), ACT, TARIFAS, lab).dias, [['2026-12-28', 100000]]);
  assert.deepEqual(repartoLinea(I(1000, 'fin'), ACT, TARIFAS, lab).dias, [['2027-01-08', 100000]]);
  assert.deepEqual(repartoLinea(I(1000, 'fecha', '2027-01-06'), ACT, TARIFAS, lab).dias, [['2027-01-07', 100000]], 'festivo: al siguiente laborable');
  const fuera = repartoLinea(I(1000, 'fecha', '2027-02-15'), ACT, TARIFAS, lab);
  assert.equal(fuera.importe, 1000); assert.ok(fuera.nota); assert.deepEqual(fuera.dias, [['2027-02-15', 100000]]);
  const sin = repartoLinea(I(1000, 'fecha'), ACT, TARIFAS, lab);
  assert.equal(sin.importe, null); assert.ok(sin.incidencia);
});
test('reparto: actividad sin días hábiles', () => {
  const r = repartoLinea(I(500), { inicio: '2027-01-06', fin: '2027-01-06' }, TARIFAS, lab);
  assert.equal(r.importe, null); assert.match(r.incidencia, /días hábiles/);
});
test('reparto: con tramos, solo los días de tramo', () => {
  const r = repartoLinea(I(1000), { ...ACT, tramos: [['2026-12-28', '2026-12-29'], ['2027-01-07', '2027-01-08']] }, TARIFAS, lab);
  assert.deepEqual(r.dias, [['2026-12-28', 25000], ['2026-12-29', 25000], ['2027-01-07', 25000], ['2027-01-08', 25000]]);
});
test('reparto: actividad suma sus líneas por día', () => {
  const a = repartoActividad([H('ING', 90), I(900)], ACT, TARIFAS, lab);
  assert.equal(a.c, 590000); assert.equal(a.incompleto, false);
  assert.equal(a.diario.get('2026-12-28'), 50000 + 10000);
  assert.deepEqual(a.lineas.map(l => l.importe), [5000, 900]);
  assert.equal(repartoActividad([H('X', 9), I(900)], ACT, TARIFAS, lab).incompleto, true);
});
test('reparto: horas que no se dividen exacto suman el importe exacto', () => {
  const r = repartoLinea(H('ING', 10), { inicio: '2026-12-28', fin: '2026-12-30' }, TARIFAS, lab);
  assert.equal(r.importe, 500); assert.equal(suma(r.dias), 50000);
  const m = repartoLinea(H('ING', 10), { inicio: '2026-12-31', fin: '2027-01-04' }, TARIFAS, lab);   // 3 días: 1 a 50 €, 2 a 60 €
  assert.equal(m.importe, 566.67); assert.equal(suma(m.dias), 56667);
});
test('reparto: un importe negativo (abono) reparte el resto en los primeros días con su signo', () => {
  const r = repartoLinea(I(-1, 'uniforme'), { inicio: '2027-01-11', fin: '2027-01-13' }, TARIFAS, lab);
  assert.deepEqual(r.dias.map(d => d[1]), [-34, -33, -33]); assert.equal(suma(r.dias), -100);
});
test('reparto: una fecha de reparto mal formada da incidencia, no un error', () => {
  const r = repartoLinea(I(100, 'fecha', 'abc'), ACT, TARIFAS, lab);
  assert.equal(r.importe, null); assert.match(r.incidencia, /abc/);
  assert.equal(repartoLinea(I(100, 'fecha', '2027-02-31'), ACT, TARIFAS, lab).importe, null, 'fecha inexistente');
});
test('reparto: sin ningún día hábil por delante, incidencia en vez de quedarse colgado', () => {
  const nunca = () => false;
  const r = repartoLinea(I(100, 'fecha', '2027-01-11'), ACT, TARIFAS, nunca);
  assert.equal(r.importe, null); assert.match(r.incidencia, /día hábil/);
});
