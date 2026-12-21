// Gantt: capa de fondo (hoy, no laborables) alineada con las barras, nombres por encima de flechas y fondo y
// no laborables según la escala (2.0.31).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; assert.equal(await loadCsv(page, fx('mini.csv')), true); });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const plan = async escala => { await ev(e => { storeSet('pbs_plan_escala', e); storeSet('pbs_plan_deps', 'todas'); openPlan(); }, escala); await page.waitForTimeout(400); };

/* Dónde está la línea de hoy y dónde debería estar según el calendario de las filas ([data-tn]). */
const hoy = () => ev(() => {
  const l = document.querySelector('#gantt-scroll [title="Hoy"]'), cal = document.querySelector('#gantt-scroll [data-tn]');
  if (!l || !cal) return null;
  const c = cal.getBoundingClientRect(), t0 = +cal.dataset.t0, tn = +cal.dataset.tn;
  return { es: l.getBoundingClientRect().left, debe: c.left + (todayDay() - t0) / tn * c.width };
});

for (const escala of ['dias', 'semanas', 'meses', 'ajustar']) test(`la línea de hoy cae en el día de hoy (${escala})`, async () => {
  // una actividad que cruce hoy para que la línea salga en el Gantt
  await ev(() => { const it = nodeItems('C1').find(i => i.id === 'C1-T1'); it.start = fromDay(todayDay() - 20); it.dur = 60; });
  await plan(escala);
  const r = await hoy(); assert.ok(r, 'hay línea de hoy');
  assert.ok(Math.abs(r.es - r.debe) <= 1.5, `línea en ${r.es.toFixed(1)}, debe estar en ${r.debe.toFixed(1)}`);
});

test('con el Gantt desplazado, la columna de nombres tapa flechas, hitos y fondo', async () => {
  await ev(() => { const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = ''; it.pred = [{ id: 'C1-T2', lag: 0 }]; planItems().filter(i => i.type === 'ms').forEach(i => { i.start = '2027-02-10'; delete i.pred; }); });
  await plan('dias');
  const r = await ev(async () => {
    const sc = document.getElementById('gantt-scroll'); let malos = 0, vistos = 0;
    for (let left = 0; left < sc.scrollWidth; left += 150) {
      sc.scrollLeft = left; await new Promise(r => requestAnimationFrame(r));
      const col = sc.querySelector('[data-fila] .sticky').getBoundingClientRect();
      sc.querySelectorAll('[data-hito], [data-msdrag]').forEach(h => { const b = h.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
        if (x < col.left + 2 || x > col.right - 2 || y < 0 || y > window.innerHeight) return;
        vistos++; const el = document.elementFromPoint(x, y); if (el && el.closest('[data-hito], [data-msdrag]')) { malos++; window.__malo = window.__malo || { hito: h.outerHTML.slice(0, 80) }; } });
      sc.querySelectorAll('svg[data-lineas] polyline.dep-l').forEach(p => {
        const svg = p.ownerSVGElement.getBoundingClientRect(), pts = p.getAttribute('points').split(' ').map(x => x.split(',').map(Number));
        for (let k = 1; k < pts.length; k++) for (let f = 0; f <= 1; f += 0.1) {
          const x = svg.left + pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, y = svg.top + pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f;
          if (x < col.left + 2 || x > col.right - 2 || y < col.top - 400 || y > window.innerHeight) continue;
          vistos++; const el = document.elementFromPoint(x, y); if (el && (el.closest('svg[data-lineas]') || el.closest('[data-fondo]'))) { malos++; window.__malo = window.__malo || { x, y, left, fila: (() => { const f = document.elementsFromPoint(x, y).find(e => e.dataset && e.dataset.fila); return f ? f.dataset.fila + ' ' + f.children[0].className + ' ' + JSON.stringify(f.children[0].getBoundingClientRect()) : 'sin fila'; })(), pila: document.elementsFromPoint(x, y).slice(0, 6).map(e => e.tagName + '[' + String(e.className.baseVal ?? e.className).slice(0, 60) + '] z=' + getComputedStyle(e).zIndex + ' pos=' + getComputedStyle(e).position), col: [col.left, col.right] }; }
        }
      });
    }
    return { malos, vistos, ej: window.__malo };
  });
  assert.ok(r.vistos > 0, 'alguna flecha pasa por detrás de la columna de nombres');
  assert.equal(r.malos, 0, JSON.stringify(r.ej));
});

test('no laborables según la escala: días, semanas y meses sí; trimestres y ajustar no; festivos marcados', async () => {
  const n = {};
  // un festivo del calendario laboral, un martes dentro del Gantt
  const fest = await ev(() => { let x = toDay(nodeItems('C1').find(i => i.id === 'C1-T1').start) + 7; while (new Date(x * DAY).getUTCDay() !== 2) x++; const f = fromDay(x); cur().calendar = { csv: f + ';Fiesta local' }; return f; });
  const festivo = {};
  for (const e of ['dias', 'semanas', 'meses', 'trimestres', 'ajustar']) { await plan(e); n[e] = await ev(() => document.querySelectorAll('#gantt-scroll [data-nolab]').length); festivo[e] = await ev(() => document.querySelectorAll('#gantt-scroll [data-nolab="festivo"]').length); }
  assert.ok(n.dias > 0 && n.semanas > 0 && n.meses > 0, JSON.stringify(n));
  assert.equal(n.trimestres, 0); assert.equal(n.ajustar, 0);
  assert.ok(festivo.semanas === 1 && festivo.meses === 1, 'el festivo se distingue: ' + JSON.stringify(festivo) + ' ' + fest);
});
