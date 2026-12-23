/* Trazador de rutas ortogonales: rodea las cajas, lados de salida y llegada, lazos, aristas paralelas y respaldo. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { trazarRutas, rutaSimple } from '../../app/modulos/arquitectura/js/rutas.js';

const caja = (x, y, w = 120, h = 48) => ({ x, y, w, h });
const mapa = o => new Map(Object.entries(o));

/* ¿Algún segmento entra en el interior (abierto) de la caja? */
function cruzaCaja(puntos, c) {
  for (let i = 1; i < puntos.length; i++) {
    const p = puntos[i - 1], q = puntos[i];
    const x1 = Math.min(p.x, q.x), x2 = Math.max(p.x, q.x), y1 = Math.min(p.y, q.y), y2 = Math.max(p.y, q.y);
    if (x1 < c.x + c.w && x2 > c.x && y1 < c.y + c.h && y2 > c.y) return true;
  }
  return false;
}
const ortogonal = puntos => puntos.every((p, i) => !i || p.x === puntos[i - 1].x || p.y === puntos[i - 1].y);

test('dos cajas en horizontal: sale por la derecha del origen y llega por la izquierda del destino', () => {
  const cajas = mapa({ A: caja(0, 0), B: caja(400, 0) });
  const [r] = trazarRutas({ cajas, aristas: [{ id: 'R', de: 'A', a: 'B' }] });
  const ini = r.puntos[0], fin = r.puntos.at(-1);
  assert.equal(ini.x, 120); assert.ok(ini.y > 0 && ini.y < 48);
  assert.equal(fin.x, 400); assert.ok(fin.y > 0 && fin.y < 48);
  assert.ok(ortogonal(r.puntos));
});

test('una caja en medio: la ruta la rodea', () => {
  const cajas = mapa({ A: caja(0, 0), C: caja(200, -20, 120, 88), B: caja(400, 0) });
  const [r] = trazarRutas({ cajas, aristas: [{ id: 'R', de: 'A', a: 'B' }] });
  assert.ok(ortogonal(r.puntos));
  assert.equal(cruzaCaja(r.puntos, cajas.get('C')), false);
  assert.equal(cruzaCaja(r.puntos, cajas.get('A')), false);
  assert.equal(cruzaCaja(r.puntos, cajas.get('B')), false);
});

test('vertical: sale por abajo y llega por arriba', () => {
  const cajas = mapa({ A: caja(0, 0), B: caja(40, 300) });
  const [r] = trazarRutas({ cajas, aristas: [{ id: 'R', de: 'A', a: 'B' }] });
  assert.equal(r.puntos[0].y, 48); assert.equal(r.puntos.at(-1).y, 300);
});

test('lazo A→A: bucle por la esquina superior derecha, fuera de la caja', () => {
  const A = caja(100, 100), cajas = mapa({ A });
  const [r] = trazarRutas({ cajas, aristas: [{ id: 'L', de: 'A', a: 'A' }] });
  const enBorde = p => (p.x === A.x || p.x === A.x + A.w) && p.y >= A.y && p.y <= A.y + A.h || (p.y === A.y || p.y === A.y + A.h) && p.x >= A.x && p.x <= A.x + A.w;
  assert.ok(enBorde(r.puntos[0])); assert.ok(enBorde(r.puntos.at(-1)));
  assert.equal(cruzaCaja(r.puntos, A), false);
  assert.ok(r.puntos.some(p => p.x > A.x + A.w && p.y < A.y));
  assert.ok(ortogonal(r.puntos));
});

test('dos aristas A→B salen por puntos distintos', () => {
  const cajas = mapa({ A: caja(0, 0), B: caja(400, 0) });
  const [r1, r2] = trazarRutas({ cajas, aristas: [{ id: 'R1', de: 'A', a: 'B' }, { id: 'R2', de: 'A', a: 'B' }] });
  assert.notDeepEqual(r1.puntos[0], r2.puntos[0]);
  assert.ok(Math.abs(r1.puntos[0].y - r2.puntos[0].y) >= 8);
  assert.notDeepEqual(r1.puntos.at(-1), r2.puntos.at(-1));
});

test('una arista hacia un id sin caja no aparece', () => {
  const cajas = mapa({ A: caja(0, 0) });
  assert.deepEqual(trazarRutas({ cajas, aristas: [{ id: 'R', de: 'A', a: 'X' }] }), []);
});

test('caja encerrada: devuelve una ruta de respaldo sin colgarse', () => {
  const cajas = mapa({ A: caja(200, 200, 40, 40), N: caja(150, 150, 140, 50), S: caja(150, 240, 140, 50), O: caja(150, 200, 50, 40), E: caja(240, 200, 50, 40), B: caja(600, 600) });
  const rs = trazarRutas({ cajas, aristas: [{ id: 'R', de: 'A', a: 'B' }] });
  assert.equal(rs.length, 1);
  assert.ok(rs[0].puntos.length >= 2);
  assert.deepEqual(rutaSimple(cajas.get('A'), cajas.get('B')).length, 4);
});

test('determinista', () => {
  const cajas = mapa({ A: caja(0, 0), C: caja(200, -20, 120, 88), B: caja(400, 0), D: caja(200, 300) });
  const aristas = [{ id: 'R1', de: 'A', a: 'B' }, { id: 'R2', de: 'D', a: 'A' }, { id: 'R3', de: 'B', a: 'D' }];
  assert.equal(JSON.stringify(trazarRutas({ cajas, aristas })), JSON.stringify(trazarRutas({ cajas, aristas })));
});

test('60 cajas y 90 aristas: ninguna cruza cajas ajenas y en menos de 1000 ms', () => {
  const cajas = new Map();
  for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) cajas.set(`N${i}-${j}`, caja(i * 200, j * 128));
  const ids = [...cajas.keys()];
  let s = 12345; const azar = n => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  const aristas = [];
  while (aristas.length < 90) { const de = ids[azar(60)], a = ids[azar(60)]; if (de !== a) aristas.push({ id: 'R' + aristas.length, de, a }); }
  const t0 = performance.now();
  const rs = trazarRutas({ cajas, aristas });
  const ms = performance.now() - t0;
  assert.equal(rs.length, 90);
  for (const r of rs) {
    assert.ok(ortogonal(r.puntos), r.id + ' no es ortogonal');
    for (const [id, c] of cajas) if (id !== r.de && id !== r.a) assert.equal(cruzaCaja(r.puntos, c), false, `${r.id} cruza ${id}`);
  }
  assert.ok(ms < 1000, `tardó ${ms.toFixed(0)} ms`);
});

test('una caja muy lejos: rutas en poco tiempo (respaldo simple) sin agotar memoria', () => {
  const cajas = mapa({ A: caja(0, 0), B: caja(400, 0), L: caja(60000, 60000) });
  const t0 = performance.now();
  const rs = trazarRutas({ cajas, aristas: [{ id: 'R', de: 'A', a: 'B' }, { id: 'S', de: 'A', a: 'L' }] });
  assert.ok(performance.now() - t0 < 300, 'tardó demasiado');
  assert.equal(rs.length, 2);
});
