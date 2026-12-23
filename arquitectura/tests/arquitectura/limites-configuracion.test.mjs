/* Topes que Configuración asume de Requisitos (configuracion/modulo/js/limites.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidatos, vigentes } from '../../app/modulos/configuracion/js/limites.js';

const lim = (magnitud, valor, dir = '<=', swap = true) => ({ magnitud, dir, valor, swap });
const req = (id, limites, { sistema = '', vigente = limites, estado = 'Aprobado', rev = 3, origen = '' } = {}) => ['req:' + id, { ref: 'req:' + id, id, titulo: id, estado, rev, sistema, origen, limites, vigente: vigente && { rev: 2, sistema, limites: vigente } }];
const enlace = (de, a, activo = true) => ({ de, a, activo });
const elementos = [{ uid: 'E1', codigo: 'EST' }, { uid: 'E21', codigo: 'ENE' }, { uid: 'E22', codigo: 'EPS' }, { uid: 'E23', codigo: 'ENE-2' }];
const V = (reqs, o = {}) => vigentes({ limites: new Map(reqs), vinculos: {}, enlaces: [], elementos, ...o });

test('aeronave: vale el último valor aprobado del requisito vinculado', () => {
  const v = V([req('U', [lim('masa', 11000)], { vigente: [lim('masa', 12000)], estado: 'En revisión', origen: 'N-01' })], { vinculos: { mtow_g: 'req:U' } });
  assert.deepEqual(v.aeronave, { mtow_g: { ref: 'req:U', id: 'U', rev: 2, valor: 12000, origen: 'N-01' } });
  assert.deepEqual(v.avisos, []);
});
test('aeronave: sin aprobar, sin esa magnitud o desaparecido, no hay tope y se avisa', () => {
  const v = V([req('A', [lim('masa', 1)], { vigente: null }), req('B', [lim('masa', 1)])], { vinculos: { mtow_g: 'req:A', volumenMax_m3: 'req:B', autonomia_min: 'req:Z' } });
  assert.deepEqual(v.aeronave, {});
  assert.deepEqual(v.avisos.map(a => [a.clave, a.ref]), [['mtow_g', 'req:A'], ['volumenMax_m3', 'req:B'], ['autonomia_min', 'req:Z']]);
  assert.match(v.avisos[0].texto, /aprob/); assert.match(v.avisos[2].texto, /ya no está/);
});
test('sin leer Requisitos no se decide nada', () => assert.equal(vigentes({ limites: null, vinculos: { mtow_g: 'req:U' }, enlaces: [], elementos }), null));
test('sistemas: la traza manda sobre el código; sin traza, el mismo código', () => {
  const r = [req('E', [lim('masa', 4200), lim('volumen', 0.0045)], { sistema: 'EPS' })];
  assert.deepEqual(V(r).sistemas.map(s => [s.sistema, s.nodos]), [['EPS', ['EPS']]]);
  const s = V(r, { enlaces: [enlace('cfg:E21', 'req:sis/EPS'), enlace('req:sis/EPS', 'cfg:E1', false)] }).sistemas;
  assert.deepEqual(s.map(x => x.nodos), [['ENE']]);
  assert.deepEqual([s[0].topes.masa.valor, s[0].topes.volumen.valor, s[0].topes.masa.id], [4200, 0.0045, 'E']);
  assert.deepEqual(V(r, { enlaces: [enlace('cfg:E21', 'req:sis/EPS'), enlace('cfg:E23', 'req:sis/EPS')] }).sistemas[0].nodos, ['ENE', 'ENE-2']);
});
test('sistemas: el más estricto, solo márgenes SWaP, y no repite el vinculado a la aeronave', () => {
  const r = [req('A', [lim('masa', 5000)], { sistema: 'EST' }), req('B', [lim('masa', 4000)], { sistema: 'EST' }), req('C', [lim('masa', 3, '<=', false)], { sistema: 'EST' }), req('D', [lim('masa', 9)], { sistema: 'NADA' })];
  assert.deepEqual(V(r).sistemas.map(s => [s.sistema, s.topes.masa.id]), [['EST', 'B']]);
  assert.deepEqual(V(r, { vinculos: { mtow_g: 'req:B' } }).sistemas.map(s => s.topes.masa.id), ['A']);
});
test('candidatos: por magnitud y sentido', () => {
  const L = new Map([req('M', [lim('masa', 1)]), req('P', [lim('tiempo', 0.05, '<=', false)]), req('T', [lim('tiempo', 45, '>=', false)]), req('X', [lim(null, null)]), req('N', [], { vigente: null })]);
  assert.deepEqual(candidatos(L, 'mtow_g').map(c => c.id), ['M']);
  assert.deepEqual(candidatos(L, 'autonomia_min').map(c => [c.id, c.valor]), [['T', 45]]);
  assert.deepEqual(candidatos(null, 'mtow_g'), []);
});
