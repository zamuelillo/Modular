// Conexiones del proyecto: grafo (trazas + «cuelga»), impacto de un cambio y reglas de «sin conectar».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../app/motor/proyecto.js';
import { grafo, impacto, sinConectar, REGLAS, columnas } from '../../app/motor/conexiones.js';

globalThis.location = globalThis.location || { search: '' };
const o = (ref, tipo, x = {}) => ({ ref, tipo, titulo: ref, ...x });
let n = 0; const t = (de, a, x = {}) => ({ uid: 'l' + (++n), de, a, ts: String(n).padStart(4, '0'), activo: true, ...x });
const O = [o('req:A', 'requisito'), o('req:A1', 'requisito', { cuelgaDe: ['req:A', 'req:sis/S'] }), o('req:B', 'requisito'), o('req:sis/S', 'sistema'),
  o('req:R', 'requisito', { estado: 'Rechazado' }), o('vv:T1', 'actividad'), o('plan:P', 'nodo'), o('plan:P1', 'nodo', { cuelgaDe: ['plan:P'] }),
  o('cal:q', 'programa'), o('cal:q/el/e', 'elemento', { cuelgaDe: ['cal:q'] }), o('cal:q/b1', 'requisito', { cuelgaDe: ['cal:q/el/e'] }), o('cos:K', 'paquete', { cuelgaDe: ['plan:P1'] })];
const E = [t('req:A', 'vv:T1'), t('req:B', 'vv:T1'), t('vv:T1', 'cal:q/b1'), t('req:A', 'plan:P'), t('cal:q/el/e', 'plan:P'), t('req:B', 'vv:BORRADO'), t('req:R', 'plan:P1'),
  t('req:B', 'plan:P', { activo: false })];

test('impacto: trazas en los dos sentidos, cuelga solo hacia abajo y regla de parada', () => {
  const r = impacto(grafo(E, O), 'req:A'), s = Object.fromEntries(r.map(x => [x.ref, x.saltos]));
  assert.deepEqual(s, { 'req:A1': 1, 'vv:T1': 1, 'plan:P': 1, 'plan:P1': 2, 'cal:q/b1': 2, 'cal:q/el/e': 2, 'cos:K': 3 });
  assert.ok(!('req:B' in s), 'desde T1 no se vuelve a requisitos'); assert.ok(!('req:sis/S' in s), 'no sube');
  assert.deepEqual(r.find(x => x.ref === 'cal:q/b1').camino.map(c => c.ref), ['req:A', 'vv:T1', 'cal:q/b1']);
  assert.deepEqual(r.find(x => x.ref === 'cos:K').camino.map(c => c.clase), [null, 'traza', 'baja', 'baja']);
  assert.deepEqual(r.map(x => x.saltos), [...r.map(x => x.saltos)].sort((a, b) => a - b), 'ordenado por saltos');
});
test('impacto: un sistema afecta a lo que cuelga de él', () => {
  assert.ok(impacto(grafo(E, O), 'req:sis/S').some(x => x.ref === 'req:A1'));
});
test('impacto: lo alcanzado por cuelga vuelve a cruzar trazas con normalidad', () => {
  const O2 = [o('req:P', 'requisito'), o('req:H', 'requisito', { cuelgaDe: ['req:P'] }), o('vv:X', 'actividad'), o('req:Z', 'requisito')];
  const r = impacto(grafo([t('req:H', 'vv:X'), t('vv:X', 'req:Z')], O2), 'req:P').map(x => x.ref);
  assert.ok(r.includes('vv:X')); assert.ok(!r.includes('req:Z'), 'X se alcanzó por traza desde un requisito');
});
test('impacto: profundidad', () => {
  const r = impacto(grafo(E, O), 'req:A', { profundidad: 1 }); assert.ok(r.length && r.every(x => x.saltos === 1));
});
test('impacto: objeto borrado se informa y no se expande', () => {
  const x = impacto(grafo(E, O), 'req:B').find(x => x.ref === 'vv:BORRADO'); assert.equal(x.existe, false); assert.equal(x.saltos, 1);
});
test('grafo: ocultos quita Costes; Rechazado fuera; trazas retiradas fuera', () => {
  const G = grafo(E, O, { ocultos: ['costes'] });
  assert.ok(!impacto(G, 'req:A').some(x => x.ref.startsWith('cos:')));
  assert.equal(G.existe('req:R'), false); assert.ok(!G.vecinos('plan:P1').some(v => v.ref === 'req:R'), 'la traza a un Rechazado se quita');
  assert.ok(!G.vecinos('req:B').some(v => v.ref === 'plan:P'));
  assert.equal(G.tipo('req:A1'), 'requisitos:requisito'); assert.equal(G.tipo('nada:x'), null);
  assert.ok(!G.modulosConDatos.has('costes'));
});
test('grafo: la traza queda por revisar en sus dos extremos si uno cambió de versión, y dice cuál', () => {
  const O2 = [o('req:A', 'requisito', { version: 'rev 2' }), o('vv:T1', 'actividad')];
  const G = grafo([t('vv:T1', 'req:A', { versiones: { 'req:A': 'rev 1' } })], O2);
  const desdeVV = impacto(G, 'vv:T1')[0], desdeReq = impacto(G, 'req:A')[0];
  assert.equal(desdeVV.porRevisar, true); assert.deepEqual(desdeVV.cambio, ['req:A']);
  assert.equal(desdeReq.porRevisar, true, 'desde el requisito que cambió también se ve'); assert.deepEqual(desdeReq.cambio, ['req:A']);
  const igual = impacto(grafo([t('vv:T1', 'req:A', { versiones: { 'req:A': 'rev 2' } })], O2), 'req:A')[0];
  assert.equal(igual.porRevisar, false); assert.deepEqual(igual.cambio, []);
});
test('impacto: ciclo en cuelga termina', () => {
  const r = impacto(grafo([], [o('plan:X', 'nodo', { cuelgaDe: ['plan:Y'] }), o('plan:Y', 'nodo', { cuelgaDe: ['plan:X'] })]), 'plan:X');
  assert.deepEqual(r.map(x => x.ref), ['plan:Y']);
});
test('sinConectar: herencias y omitidas', () => {
  const { sueltos, omitidas } = sinConectar(grafo(E, O)), de = id => sueltos.filter(s => s.regla === id).map(s => s.ref).sort();
  assert.deepEqual(de('fuera-pbs'), ['req:B']);
  assert.deepEqual(de('sin-verificar'), ['req:A1']);
  assert.deepEqual(de('nodo-sin-requisitos'), ['plan:P1']);
  assert.deepEqual(de('elemento-fuera-pbs'), []);
  assert.deepEqual(de('sin-evidencia'), []);
  assert.deepEqual(de('actividad-sin-objeto'), []);
  assert.ok(omitidas.includes('capacidad-sin-definir'));
  assert.equal(REGLAS.length, 7);
});
test('sinConectar: un padre con todos los hijos verificados cuenta como verificado; si falta uno, no', () => {
  const O2 = [o('req:H', 'requisito'), o('req:H1', 'requisito', { cuelgaDe: ['req:H'] }), o('req:H2', 'requisito', { cuelgaDe: ['req:H'] }), o('vv:T', 'actividad')];
  const suel = E2 => sinConectar(grafo(E2, O2)).sueltos.filter(s => s.regla === 'sin-verificar').map(s => s.ref).sort();
  assert.deepEqual(suel([t('req:H1', 'vv:T'), t('req:H2', 'vv:T')]), []);
  assert.deepEqual(suel([t('req:H1', 'vv:T')]), ['req:H', 'req:H2']);
});
test('sinConectar: la herencia hacia arriba sobrevive a ciclos', () => {
  const O2 = [o('req:X', 'requisito', { cuelgaDe: ['req:Y'] }), o('req:Y', 'requisito', { cuelgaDe: ['req:X'] }), o('vv:T', 'actividad'), o('plan:N', 'nodo')];
  const r = sinConectar(grafo([], O2)).sueltos.map(s => s.regla + ' ' + s.ref).sort();
  assert.ok(r.includes('sin-verificar req:X') && r.includes('fuera-pbs req:Y'));
});
test('sinConectar: sin datos de V&V se omiten sus reglas', () => {
  const { omitidas, sueltos } = sinConectar(grafo([], [o('req:A', 'requisito'), o('plan:P', 'nodo'), o('cal:q/b1', 'requisito')]));
  for (const id of ['sin-verificar', 'sin-evidencia', 'actividad-sin-objeto']) assert.ok(omitidas.includes(id), id);
  assert.ok(sueltos.some(s => s.regla === 'fuera-pbs'));
});
test('sinConectar: una traza a un objeto borrado no conecta', () => {
  const r = sinConectar(grafo([t('req:A', 'vv:NO')], [o('req:A', 'requisito'), o('vv:T', 'actividad')])).sueltos;
  assert.ok(r.some(s => s.ref === 'req:A' && s.regla === 'sin-verificar'));
});
test('rendimiento: 1.000 elementos y 3.000 trazas en menos de 300 ms', () => {
  const ob = [], en = []; let k = 0; const tl = (de, a) => ({ uid: 'p' + (++k), de, a, ts: String(k), activo: true });
  for (let i = 0; i < 400; i++) ob.push(o('req:R' + i, 'requisito', { cuelgaDe: i >= 20 ? ['req:R' + (i % 20)] : [] }));
  for (let i = 0; i < 200; i++) ob.push(o('plan:N' + i, 'nodo', { cuelgaDe: i >= 10 ? ['plan:N' + (i % 10)] : [] }));
  for (let i = 0; i < 300; i++) ob.push(o('vv:V' + i, 'actividad'));
  for (let i = 0; i < 100; i++) ob.push(o('cal:p/b' + i, 'requisito'));
  for (let i = 0; i < 3000; i++) { const a = ob[(i * 7) % 1000].ref, b = ob[(i * 13 + 500) % 1000].ref; if (a !== b) en.push(tl(a, b)); }
  const t0 = performance.now(), G = grafo(en, ob); impacto(G, 'req:R0'); sinConectar(G); const ms = performance.now() - t0;
  assert.ok(ms < 300, `${ms.toFixed(0)} ms`);
});

test('tieneFicha: los sistemas de Requisitos y los programas de Calificación no abren ficha con ?ir=', async () => {
  const { tieneFicha } = await import('../../app/motor/conexiones.js');
  const G = grafo([], [o('req:A', 'requisito'), o('req:sis/S', 'sistema'), o('cal:q', 'programa'), o('cal:q/el/e', 'elemento')]);
  assert.deepEqual(['req:A', 'req:sis/S', 'cal:q', 'cal:q/el/e', 'vv:NO'].map(r => tieneFicha(G, r)), [true, false, false, true, false]);
});
test('llamar: si el gancho de un módulo falla, los demás siguen respondiendo', async () => {
  const MOD = await import('../../app/motor/modulos.js'), err = console.error; console.error = () => { };
  MOD.registrar({ id: 'roto', nombre: 'Roto', tecla: 'z', ganchos: '../../../tests/motor/fixtures/gancho-roto.mjs', trazas: { prefijo: 'roto', objetos: { x: 'x' } } });
  try {
    const r = await MOD.llamar('objetosTrazables', null, 'P');
    assert.ok(!('roto' in r)); assert.ok(Object.keys(r).length > 0, 'responden los demás');
  } finally { MOD.olvidar('roto'); console.error = err; }
});

test('impacto: con un origen que ya no existe, la regla de parada frena por su módulo', () => {
  const O2 = [o('vv:T', 'actividad'), o('req:Y', 'requisito'), o('plan:P', 'nodo')];
  const r = impacto(grafo([t('req:BORRADO', 'vv:T'), t('vv:T', 'req:Y'), t('vv:T', 'plan:P')], O2), 'req:BORRADO').map(x => x.ref);
  assert.ok(r.includes('vv:T') && r.includes('plan:P')); assert.ok(!r.includes('req:Y'), 'no se salta a otros requisitos');
});
test('volverSeguro: solo páginas .html de la propia app', async () => {
  const { volverSeguro } = await import('../../app/motor/util.js');
  assert.equal(volverSeguro('inicio.html?elegir'), 'inicio.html?elegir');
  assert.equal(volverSeguro('modulos/vv/index.html'), 'modulos/vv/index.html');
  for (const m of ['//evil.example/x.html', '/\\evil.example/x.html', 'https://x.html', 'javascript:x.html', '../../x.html', null, '']) assert.equal(volverSeguro(m), null, String(m));
});

/* Recorrido por columnas de saltos (gráfico de la página Conexiones). */
const it = (ref, saltos, x = {}) => ({ ref, saltos, camino: [], porRevisar: false, ...x });
test('columnas: una por salto, con su total, en el orden del impacto', () => {
  const c = columnas([it('req:A', 1), it('vv:T1', 1), it('plan:P', 2)]);
  assert.deepEqual(c.cols.map(x => [x.saltos, x.total, x.nodos.map(n => n.ref)]), [[1, 2, ['req:A', 'vv:T1']], [2, 1, ['plan:P']]]);
  assert.equal(c.fuera, 0);
});
test('columnas: lo que no cabe se agrupa por módulo sin pasar del máximo de filas, y lo «por revisar» se queda', () => {
  const xs = [...Array(14)].map((_, i) => it('vv:T' + String(i).padStart(2, '0'), 1)).concat([it('req:Z', 1, { porRevisar: true }), it('plan:Q', 1)]);
  const [col] = columnas(xs, { maxFilas: 11 }).cols;
  assert.equal(col.total, 16);
  assert.ok(col.nodos.length + col.grupos.length <= 11, 'no pasa de 11 filas');
  assert.ok(col.nodos.some(n => n.ref === 'req:Z'), 'el por revisar se dibuja');
  assert.equal(col.nodos.length + col.grupos.reduce((s, g) => s + g.n, 0), 16, 'no se pierde ninguno');
  assert.ok(col.grupos.every(g => g.n > 0 && g.modulo));
});
test('columnas: a partir del máximo de columnas, el resto cuenta como fuera del gráfico', () => {
  const c = columnas([it('a:1', 1), it('a:2', 2), it('a:3', 3), it('a:4', 4)], { maxCol: 3 });
  assert.deepEqual(c.cols.map(x => x.saltos), [1, 2, 3]);
  assert.equal(c.fuera, 1);
});
