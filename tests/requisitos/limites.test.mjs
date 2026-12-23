import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import { criterioVacio, earsVacio, swapVacio } from '../../app/modulos/requisitos/js/ears.js';
import { leerLimites } from '../../app/modulos/requisitos/js/publico.js';

const swap = v => { const s = swapVacio(); s.on = true; for (const [d, x] of Object.entries(v)) s[d] = { ...s[d], on: true, asignado: x }; return s; };
const criterio = (dir, obj, unidad) => ({ ...criterioVacio(), nombre: 'X', dir, obj, unidad });
const req = (uid, campos = {}) => ({ uid, id: 'R-' + uid, titulo: 'T ' + uid, texto: '', estado: 'Aprobado', rev: 1, ver: 1, tipo: 'PRE', nivel: 'L1', sistema: 's1', modo: 'libre', ears: earsVacio(), criterio: criterioVacio(), swap: swapVacio(), fuenteExterna: '', ...campos });
const doc = (reqs, extra = {}) => ({ formato: M.FORMATO, esquema: M.ESQUEMA, revision: 1, config: {}, usuarios: {}, sistemas: { s1: { uid: 's1', codigo: 'EPS', nombre: 'Potencia' } }, requisitos: Object.fromEntries(reqs.map(r => [r.uid, r])), relaciones: {}, planesVV: {}, revisiones: {}, registro: [], ...extra });
const io = d => ({ leer: async p => d && p.endsWith('/requisitos/requisitos.json') ? { texto: typeof d === 'string' ? d : JSON.stringify(d) } : null });
const leer = async d => leerLimites(io(d), 'P');
const resumen = l => l.map(x => [x.magnitud, x.dir, x.valor, x.unidad, x.swap]);

test('límites en unidades base, con su valor original', async () => {
  const L = await leer(doc([req('a', { swap: swap({ weight: '12', size: '12', power: '2400' }), criterio: criterio('<=', '200', 'ms') }), req('b', { criterio: criterio('<=', '3', 'lb') }), req('c')]));
  const a = L.get('req:R-a');
  assert.deepEqual(resumen(a.limites), [['tiempo', '<=', 0.00333333333333, 'min', false], ['volumen', '<=', 0.012, 'm³', true], ['masa', '<=', 12000, 'g', true], ['potencia', '<=', 2400, 'W', true]]);
  assert.deepEqual(a.limites[2].original, { nombre: 'Masa', obj: 12, unidad: 'kg' });
  assert.equal(a.sistema, 'EPS');
  const b = L.get('req:R-b').limites[0];
  assert.equal(b.magnitud, null); assert.deepEqual(b.original, { nombre: 'X', obj: 3, unidad: 'lb' });
  assert.deepEqual(L.get('req:R-c').limites, []);
});
test('sin almacén o ilegible, null; los eliminados no salen', async () => {
  assert.equal(await leer(null), null); assert.equal(await leer('{'), null);
  assert.equal(await leerLimites({ leer: async () => { throw new Error('x'); } }, 'P'), null);
  assert.equal((await leer(doc([req('a', { estado: 'Eliminado' })]))).size, 0);
});
test('vigente: el último contenido aprobado, aunque el requisito esté en revisión', async () => {
  const s12 = swap({ weight: '12' }), s11 = swap({ weight: '11' }), rev = (estado, sw = s12) => ({ 'a@1': { requisito: 'a', rev: 1, estado, datos: { swap: sw, modo: 'libre', sistema: 's1', criterio: criterioVacio(), ears: earsVacio() } } });
  const masa = async d => { const v = (await leer(d)).get('req:R-a').vigente; return v && [v.rev, v.limites[0].valor]; };
  assert.deepEqual(await masa(doc([req('a', { swap: s12 })])), [1, 12000]);
  assert.deepEqual(await masa(doc([req('a', { swap: s12, estado: 'Aceptado' })])), [1, 12000]);
  assert.deepEqual(await masa(doc([req('a', { rev: 2, estado: 'En revisión', swap: s11 })], { revisiones: rev('Aprobado') })), [1, 12000]);
  /* Reabierto con comentario y editado después: la revisión se guardó como «En progreso»; la aprobación está en el registro. */
  const registro = [{ tipo: 'decision', requisito: 'a', rev: 1, estadoA: 'Aprobado' }, { tipo: 'decision', requisito: 'a', rev: 1, estadoA: 'En progreso' }];
  assert.deepEqual(await masa(doc([req('a', { rev: 2, estado: 'En progreso', swap: s11 })], { revisiones: rev('En progreso'), registro })), [1, 12000]);
  assert.deepEqual(await masa(doc([req('a', { estado: 'En progreso', swap: s12 })], { registro })), [1, 12000], 'reabierto sin editar');
  assert.equal(await masa(doc([req('a', { estado: 'Propuesto', swap: s12 })])), null);
  assert.equal(await masa(doc([req('a', { rev: 2, estado: 'Rechazado', swap: s11 })], { revisiones: rev('Aprobado') })), null);
});
