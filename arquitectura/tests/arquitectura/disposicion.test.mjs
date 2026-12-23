import test from 'node:test';
import assert from 'node:assert/strict';
import { disponer, colocarVista, recolocarSeleccion } from '../../app/modulos/arquitectura/js/disposicion.js';

function sinSolapes(r) {
  const c = [...r.nodos.entries()];
  for (let i = 0; i < c.length; i++) {
    for (let j = i + 1; j < c.length; j++) {
      const [ia, a] = c[i]; const [ib, b] = c[j];
      const solapa = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      assert.ok(!solapa, `solape entre ${ia} y ${ib}`);
    }
  }
}
const n = (...ids) => ids.map((id) => ({ id }));
const e = (id, de, a, jerarquia = true) => ({ id, de, a, jerarquia });

test('árbol: raíz centrada sobre sus hijos, hijos en la misma fila', () => {
  const r = disponer({ nodos: n('R', 'A', 'B', 'C'), aristas: [e('1', 'R', 'A'), e('2', 'R', 'B'), e('3', 'R', 'C')], modo: 'arbol' });
  const R = r.nodos.get('R'), A = r.nodos.get('A'), C = r.nodos.get('C');
  assert.equal(R.x + R.w / 2, (A.x + A.w / 2 + C.x + C.w / 2) / 2);
  assert.equal(r.nodos.get('B').y, A.y);
  assert.equal(C.y, A.y);
  assert.ok(A.y > R.y);
  assert.equal(R.x >= 0 && R.y >= 0, true);
  sinSolapes(r);
});

test('árbol de 3 niveles sin solapes y con rutas ortogonales entre bordes', () => {
  const r = disponer({
    nodos: n('R', 'A', 'B', 'A1', 'A2', 'B1', 'Z'),
    aristas: [e('1', 'R', 'A'), e('2', 'R', 'B'), e('3', 'A', 'A1'), e('4', 'A', 'A2'), e('5', 'B', 'B1'), e('6', 'A1', 'B1', false), e('7', 'A', 'X')],
    modo: 'arbol',
  });
  sinSolapes(r);
  assert.equal(r.aristas.length, 6);
  for (const a of r.aristas) {
    assert.ok(a.puntos.every((p, i) => !i || p.x === a.puntos[i - 1].x || p.y === a.puntos[i - 1].y), 'ortogonal');
    const enBorde = (p, c) => (p.x === c.x || p.x === c.x + c.w) && p.y >= c.y && p.y <= c.y + c.h || (p.y === c.y || p.y === c.y + c.h) && p.x >= c.x && p.x <= c.x + c.w;
    assert.ok(enBorde(a.puntos[0], r.nodos.get(a.de)) && enBorde(a.puntos.at(-1), r.nodos.get(a.a)), 'extremos en los bordes');
  }
  assert.ok(r.nodos.get('Z').y > r.nodos.get('A1').y);
  assert.ok(r.ancho > 0 && r.alto > 0);
});

test('árbol: varios padres y ciclo jerárquico no cuelgan', () => {
  const r = disponer({ nodos: n('A', 'B', 'C'), aristas: [e('1', 'A', 'B'), e('2', 'B', 'C'), e('3', 'C', 'A'), e('4', 'A', 'C')], modo: 'arbol' });
  assert.equal(r.aristas.length, 4);
  assert.equal(r.nodos.size, 3);
  sinSolapes(r);
});

test('capas: ciclo A→B→C→A termina y dibuja 3 aristas', () => {
  const r = disponer({ nodos: n('A', 'B', 'C'), aristas: [e('1', 'A', 'B', false), e('2', 'B', 'C', false), e('3', 'C', 'A', false)], modo: 'capas' });
  assert.equal(r.aristas.length, 3);
  sinSolapes(r);
  assert.ok(r.nodos.get('B').y > r.nodos.get('A').y);
});

test('capas: 60 nodos aleatorios con semilla fija', () => {
  let s = 12345;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const nodos = Array.from({ length: 60 }, (_, i) => ({ id: 'N' + String(i).padStart(2, '0') }));
  const aristas = [];
  for (let i = 0; i < 90; i++) {
    aristas.push(e('E' + i, nodos[Math.floor(rnd() * 60)].id, nodos[Math.floor(rnd() * 60)].id, false));
  }
  const r = disponer({ nodos, aristas, modo: 'capas' });
  assert.equal(r.nodos.size, 60);
  assert.equal(r.aristas.length, 90);
  sinSolapes(r);
  const r2 = disponer({ nodos, aristas, modo: 'capas' });
  assert.equal(JSON.stringify([...r.nodos]), JSON.stringify([...r2.nodos]));
});

test('aristas a ids desconocidos se descartan; aislados en fila final', () => {
  const r = disponer({ nodos: n('A', 'B', 'Z', 'Y'), aristas: [e('1', 'A', 'B', false), e('2', 'A', 'Q', false)], modo: 'capas' });
  assert.equal(r.aristas.length, 1);
  const maxY = Math.max(r.nodos.get('A').y, r.nodos.get('B').y);
  assert.ok(r.nodos.get('Y').y > maxY);
  assert.equal(r.nodos.get('Y').y, r.nodos.get('Z').y);
  assert.ok(r.nodos.get('Y').x < r.nodos.get('Z').x);
  sinSolapes(r);
});

test('determinista', () => {
  const entrada = { nodos: n('R', 'A', 'B'), aristas: [e('1', 'R', 'A'), e('2', 'R', 'B')], modo: 'arbol' };
  assert.equal(JSON.stringify(disponer(entrada), (k, v) => (v instanceof Map ? [...v] : v)),
    JSON.stringify(disponer(entrada), (k, v) => (v instanceof Map ? [...v] : v)));
});

test('árbol: nodo solo con arista no jerárquica va a la fila final y su arista se dibuja', () => {
  const r = disponer({ nodos: n('R', 'A', 'X', 'S'), aristas: [e('1', 'R', 'A'), e('2', 'X', 'A', false), e('3', 'S', 'S')], modo: 'arbol' });
  const prof = Math.max(r.nodos.get('R').y, r.nodos.get('A').y);
  assert.ok(r.nodos.get('X').y > prof);
  assert.equal(r.nodos.get('S').y, r.nodos.get('X').y);
  assert.equal(r.aristas.length, 3);
  sinSolapes(r);
});

test('el orden de entrada no cambia la disposición (árbol y capas, 60 nodos)', () => {
  let s = 777;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const nodos = Array.from({ length: 60 }, (_, i) => ({ id: 'N' + String(i).padStart(2, '0') }));
  const arbol = nodos.slice(1).map((x, i) => e('T' + i, nodos[Math.floor(rnd() * (i + 1))].id, x.id));
  const capas = Array.from({ length: 90 }, (_, i) => e('E' + i, nodos[Math.floor(rnd() * 60)].id, nodos[Math.floor(rnd() * 60)].id, false));
  const barajar = l => { const c = l.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
  const firma = r => JSON.stringify([...r.nodos].sort(([a], [b]) => a < b ? -1 : 1));
  for (const [modo, aristas] of [['arbol', arbol], ['capas', capas]]) {
    const r = disponer({ nodos, aristas, modo });
    sinSolapes(r);
    assert.equal(firma(disponer({ nodos: barajar(nodos), aristas: barajar(aristas), modo })), firma(r), modo);
  }
});

/* ---- Fase 2: posiciones guardadas ---- */
test('colocarVista sin posiciones coloca igual que disponer', () => {
  const args = { nodos: n('A', 'B', 'C'), aristas: [e('1', 'A', 'B'), e('2', 'A', 'C')], modo: 'arbol' };
  const r = colocarVista({ ...args, posiciones: {} }), d = disponer(args);
  assert.deepEqual([...r.nodos], [...d.nodos]);
  assert.equal(r.minX, 0); assert.equal(r.minY, 0);
});

test('colocarVista: las cajas con posición van en ella y las demás en un bloque debajo, sin solapes', () => {
  const r = colocarVista({ nodos: n('A', 'B', 'C', 'D'), aristas: [e('1', 'A', 'C')], modo: 'capas',
    posiciones: { A: { x: 500, y: 40, ts: 't' }, B: { x: 100, y: 200, ts: 't' } } });
  assert.deepEqual([r.nodos.get('A').x, r.nodos.get('A').y], [500, 40]);
  assert.deepEqual([r.nodos.get('B').x, r.nodos.get('B').y], [100, 200]);
  const fondo = Math.max(40 + r.nodos.get('A').h, 200 + r.nodos.get('B').h);
  assert.ok(r.nodos.get('C').y >= fondo && r.nodos.get('D').y >= fondo);
  assert.ok(r.nodos.get('C').x >= 100);
  sinSolapes(r);
  assert.equal(r.aristas.length, 1);
});

test('colocarVista: una posición negativa queda dentro del rectángulo', () => {
  const r = colocarVista({ nodos: n('A', 'B'), aristas: [], modo: 'capas', posiciones: { A: { x: -300, y: -50, ts: 't' } } });
  assert.ok(r.minX <= -300 && r.minY <= -50);
  for (const c of r.nodos.values()) { assert.ok(c.x >= r.minX && c.x + c.w <= r.minX + r.ancho); assert.ok(c.y >= r.minY && c.y + c.h <= r.minY + r.alto); }
});

test('recolocarSeleccion: solo devuelve la selección, en su esquina de antes', () => {
  const cajas = new Map([['A', { x: 0, y: 0, w: 180, h: 64 }], ['B', { x: 400, y: 300, w: 180, h: 64 }], ['C', { x: 900, y: 120, w: 180, h: 64 }]]);
  const r = recolocarSeleccion({ nodos: n('A', 'B', 'C'), aristas: [e('1', 'B', 'C'), e('2', 'A', 'B')], modo: 'arbol', cajas, seleccion: ['B', 'C'] });
  assert.deepEqual(Object.keys(r).sort(), ['B', 'C']);
  assert.equal(Math.min(r.B.x, r.C.x), 400); assert.equal(Math.min(r.B.y, r.C.y), 120);
  assert.ok(r.C.y > r.B.y);    // B→C en árbol: C debajo de B
});

test('colocarVista acota coordenadas absurdas de un fichero dañado', () => {
  const r = colocarVista({ nodos: n('A', 'B'), aristas: [e('1', 'A', 'B')], modo: 'capas', posiciones: { A: { x: 1e9, y: -1e9, ts: 't' } } });
  assert.deepEqual([r.nodos.get('A').x, r.nodos.get('A').y], [20000, -20000]);
});

test('colocarVista sin rutas (para alinear, distribuir y guardar) no traza aristas', () => {
  const r = colocarVista({ nodos: n('A', 'B'), aristas: [e('1', 'A', 'B')], modo: 'capas', rutas: false });
  assert.deepEqual(r.aristas, []);
  assert.equal(r.nodos.size, 2);
});

test('capas: un nodo con solo un bucle propio va a la fila de los aislados', () => {
  const r = disponer({ nodos: n('A', 'B', 'C'), aristas: [e('1', 'A', 'B', false), e('2', 'C', 'C', false)], modo: 'capas' });
  assert.ok(r.nodos.get('C').y > r.nodos.get('B').y, `C en y ${r.nodos.get('C').y}, B en y ${r.nodos.get('B').y}`);
});
