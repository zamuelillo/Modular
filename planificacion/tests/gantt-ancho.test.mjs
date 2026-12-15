// Gantt: la columna de nombres a la izquierda se ensancha o estrecha arrastrando su borde (o con ← →), se recuerda
// en el equipo y con doble clic vuelve al ancho automático. Un nombre que no cabe se corta y se ve entero al pasar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; assert.equal(await loadCsv(page, fx('mini.csv')), true); });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const plan = async () => { await ev(() => { storeSet('pbs_plan_escala', 'meses'); openPlan(); }); await page.waitForTimeout(400); };
const anchos = () => ev(() => {
  const sc = document.getElementById('gantt-scroll'), col = [...sc.querySelectorAll('[data-fila] .sticky')].map(c => Math.round(c.getBoundingClientRect().width));
  const cal = sc.querySelector('[data-fila] [data-tn]').getBoundingClientRect(), cab = sc.querySelector('[data-lwdrag]').closest('.sticky').getBoundingClientRect();
  return { col: col[0], iguales: col.every(w => w === col[0]), cab: Math.round(cab.width), cal: Math.round(cal.left - sc.querySelector('[data-fila]').getBoundingClientRect().left) };
});

test('arrastrar el borde de la columna de nombres la ensancha y la estrecha, en todas las filas, y se recuerda', async () => {
  await ev(() => storeSet('pbs_plan_lw', '')); await plan();
  const a0 = await anchos(); assert.ok(a0.iguales && a0.cab === a0.col && a0.cal === a0.col, JSON.stringify(a0));
  const h = await page.locator('#gantt-scroll [data-lwdrag]').boundingBox();
  const x = h.x + h.width / 2, y = h.y + 8;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 120, y, { steps: 6 });
  const durante = await anchos(); assert.ok(durante.col >= a0.col + 100, `se ensancha mientras se arrastra (${a0.col} → ${durante.col})`);
  await page.mouse.up(); await page.waitForTimeout(400);
  const a1 = await anchos(); assert.ok(a1.col >= a0.col + 100 && a1.iguales && a1.cab === a1.col && a1.cal === a1.col, JSON.stringify(a1));
  assert.ok(+(await ev(() => storeGet('pbs_plan_lw'))) > 0, 'se guarda en el equipo');
  await plan(); assert.equal((await anchos()).col, a1.col, 'al volver a abrir sigue igual');
  // Estrecharla mucho: tiene un mínimo y los nombres se cortan sin pisar las barras
  const h2 = await page.locator('#gantt-scroll [data-lwdrag]').boundingBox();
  await page.mouse.move(h2.x + h2.width / 2, y); await page.mouse.down(); await page.mouse.move(h2.x - 2000, y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
  const a2 = await anchos(); assert.ok(a2.col < a0.col && a2.col > 60, `mínimo (${a2.col})`);
  assert.equal(await ev(() => [...document.querySelectorAll('#gantt-scroll [data-fila] .sticky')].every(c => getComputedStyle(c).overflow === 'hidden')), true, 'los nombres no se salen de su columna');
  assert.equal(await ev(() => [...document.querySelectorAll('#gantt-scroll [data-fila="a:C1-T1"] .sticky')].every(c => c.title.length > 0)), true, 'el nombre entero al pasar');
});

test('con el teclado: ← → cambian el ancho; doble clic vuelve al automático', async () => {
  await ev(() => storeSet('pbs_plan_lw', '')); await plan();
  const a0 = await anchos();
  await page.focus('#gantt-scroll [data-lwdrag]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400);
  const a1 = await anchos(); assert.ok(a1.col > a0.col, `→ ensancha (${a0.col} → ${a1.col})`);
  await page.focus('#gantt-scroll [data-lwdrag]'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(400);
  assert.ok((await anchos()).col < a1.col, '← estrecha');
  await page.dblclick('#gantt-scroll [data-lwdrag]'); await page.waitForTimeout(400);
  assert.equal((await anchos()).col, a0.col, 'doble clic: automático'); assert.ok(!(await ev(() => storeGet('pbs_plan_lw'))));
});
