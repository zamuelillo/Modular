// Cuadro de mando (2.0.37): umbrales del administrador, alertas agrupadas por tipo con tope, plurales y fechas
// dd/mm/aaaa; estados de Planificación en español desde el origen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../../app/modulos/cuadro/js/bloques.js';
import * as PL from '../../app/modulos/planificacion/js/publico.js';

const AHORA = Date.parse('2026-12-12T12:00:00Z');
const nodo = (id, o = {}) => ({ id, nombre: 'Nodo ' + id, estado: 'En plazo', avance: 20, fin: '2026-11-01', ...o });

test('umbrales: los del administrador sobre los de partida; un valor fuera de rango se ignora', () => {
  assert.deepEqual(B.umbrales(null), B.UMBRALES);
  assert.deepEqual(B.UMBRALES, { diasDatos: 3, diasFin: 30, diasPnr: 90, porGrupo: 5 });
  const u = B.umbrales({ umbrales: { diasDatos: 7, diasFin: -2, porGrupo: 'x', diasPnr: 60 } });
  assert.deepEqual(u, { diasDatos: 7, diasFin: 30, diasPnr: 60, porGrupo: 5 });
});

test('fecha dd/mm/aaaa y plurales', () => {
  assert.equal(B.fd('2027-01-04'), '04/01/2027');
  assert.equal(B.fd('2027-01-04T10:00:00Z'), '04/01/2027');
  assert.equal(B.fd(''), '');
  assert.equal(B.pl(1, 'producto'), '1 producto');
  assert.equal(B.pl(2, 'producto'), '2 productos');
  assert.equal(B.pl(0, 'decisión', 'decisiones'), '0 decisiones');
});

test('Planificación: vencidos con fecha dd/mm/aaaa, plural y fin en N días del umbral', () => {
  const pbs = { avance: 40, productos: 1, nodos: [nodo('A'), nodo('B', { fin: '2026-12-20' }), nodo('C', { fin: '2027-02-01' })] };
  let b = B.bloquePBS(pbs, { ahora: AHORA, u: B.UMBRALES });
  assert.equal(b.kpis[0][2], '1 producto');
  assert.equal(b.kpis[2][0], 'Fin en 30 días');
  assert.equal(b.kpis[2][1], 1);
  const v = b.alertas.find(a => a.tipo === 'Vencidos');
  assert.equal(v.texto, 'Nodo A: vencido el 01/11/2026 (20 %)');
  b = B.bloquePBS(pbs, { ahora: AHORA, u: { ...B.UMBRALES, diasFin: 60 } });
  assert.equal(b.kpis[2][0], 'Fin en 60 días');
  assert.equal(b.kpis[2][1], 2);
});

test('alertas agrupadas por módulo y tipo, de lo más grave a lo menos, con tope por grupo', () => {
  const al = [...Array(8)].map((_, i) => ({ mod: 'Planificación', nivel: 'rojo', tipo: 'Vencidos', texto: 'v' + i, href: 'x' }))
    .concat([{ mod: 'Planificación', nivel: 'ambar', tipo: 'En riesgo', texto: 'r', href: 'y' }, { mod: 'V&V', nivel: 'rojo', tipo: 'Fallos', texto: 'f', href: 'z' }]);
  const g = B.agrupar(al, 5);
  assert.deepEqual(g.map(x => [x.mod, x.tipo, x.nivel, x.total, x.items.length, x.resto]),
    [['Planificación', 'Vencidos', 'rojo', 8, 5, 3], ['V&V', 'Fallos', 'rojo', 1, 1, 0], ['Planificación', 'En riesgo', 'ambar', 1, 1, 0]]);
});

test('Costes: solo para Dirección y Administrador del cuadro (y el superusuario)', () => {
  assert.equal(B.veCostes({ super: false, roles: ['rev'] }), true);
  assert.equal(B.veCostes({ super: false, roles: ['admin'] }), true);
  assert.equal(B.veCostes({ super: true, roles: [] }), true);
  assert.equal(B.veCostes({ super: false, roles: [] }), false, 'solo lectura no ve Costes');
});

test('Costes: fin previsto y corte en dd/mm/aaaa', () => {
  const r = { estado: 'ok', bac: 1000, nodos: [], indicadores: { cpi: 1.1, spit: 0.8, finPrevisto: '2027-03-15', eac: 900, vac: 100, corte: '2026-12-01', ac: 10, ev: 11 } };
  const b = B.bloqueCostes(r, null, { ahora: AHORA, u: B.UMBRALES, href: '../costes/index.html' });
  assert.match(b.kpis[2][2], /fin previsto 15\/03\/2027/);
  assert.match(b.alertas.find(a => a.tipo === 'Plazo').texto, /fin previsto 15\/03\/2027/);
});

test('Planificación publica los estados en español; un resumen anterior en inglés se lee en español', () => {
  assert.equal(PL.estadoES('At Risk'), 'En riesgo');
  assert.equal(PL.estadoES('Delayed'), 'Retrasado');
  assert.equal(PL.estadoES('On Track'), 'En plazo');
  assert.equal(PL.estadoES(''), '');
  assert.equal(PL.estadoES('Otro'), 'Otro');
  const H = 'ID;Parent_ID;Type;Name;Status';
  assert.equal(PL.nodos({ dash: { csv: [H, 'A;;Product;Dron;At Risk'].join('\n') } })[0].estado, 'En riesgo');
  assert.deepEqual(PL.normalizarResumen({ formato: PL.FORMATO_RESUMEN, nodos: [{ id: 'A', estado: 'Delayed' }] }).nodos[0].estado, 'Retrasado');
});

test('Costes: los indicadores dicen cuántas actividades cubren; si no son todas, aviso (el plazo de las demás no cuenta)', () => {
  const r = { estado: 'ok', bac: 1000, nodos: [], cobertura: { conPresupuesto: 5, actividades: 86 }, indicadores: { cpi: 1, spit: 1.45, finPrevisto: '2026-12-11', ev: 1000, ac: 1000, eac: 1000, vac: 0 } };
  const b = B.bloqueCostes(r, null, { href: null });
  assert.match(b.kpis[2][2], /sobre 5 de 86 actividades/);
  const a = b.alertas.find(x => x.tipo === 'Cobertura');
  assert.equal(a.nivel, 'ambar');
  assert.equal(a.texto, 'Los indicadores de Costes solo cubren 5 de 86 actividades (las que tienen presupuesto): el plazo de las demás no cuenta en el SPI');
  const todas = B.bloqueCostes({ ...r, cobertura: { conPresupuesto: 86, actividades: 86 } }, null, { href: null });
  assert.ok(!todas.alertas.some(x => x.tipo === 'Cobertura'));
  assert.doesNotMatch(todas.kpis[2][2], /sobre/);
  assert.ok(!B.bloqueCostes({ ...r, cobertura: undefined }, null, { href: null }).alertas.some(x => x.tipo === 'Cobertura'), 'resumen anterior sin cobertura');
});
