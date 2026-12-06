// Resumen público para otros módulos (Costes): actividades con número EDT, sin hitos y sin el filtro de vista.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);

test('resumen: actividades con EDT, sin hitos y sin filtro de vista', async () => {
  await ev(() => { cur().nodePlans = {}; cur().seeded = {}; });
  assert.ok(await loadCsv(page, fx('mini.csv')));
  const r = await ev(() => { globalNodes.P1.inactive = true; try { return resumenActividades(); } finally { delete globalNodes.P1.inactive; } });
  assert.ok(r.actividades.length > 0, 'hay actividades aunque el producto esté oculto');
  assert.ok(r.actividades.every(a => a.id && a.nodo && a.nombre && /^\d+(\.\d+)+$/.test(a.edt) && a.inicio && a.fin && a.dias >= 1));
  const ms = await ev(() => Object.values(nodePlans()).flat().filter(i => i.type === 'ms').map(i => i.id));
  assert.ok(ms.length > 0, 'la PBS de prueba tiene hitos');
  assert.ok(r.actividades.every(a => !ms.includes(a.id)), 'los hitos no entran');
  assert.equal(r.edtNodos.P1, '1');
  assert.match(r.edtNodos.S1, /^1\.\d+$/, 'misma numeración que la exportación a Project (los hitos también numeran)');
  const c1 = r.actividades.filter(a => a.nodo === 'C1');
  assert.ok(c1.length && c1.every(a => a.edt.startsWith(r.edtNodos.C1 + '.')));
});
test('resumen: con tramos, dias cuenta solo los días de tramo', async () => {
  const r = await ev(() => {
    const it = Object.values(nodePlans()).flat().find(i => i.type !== 'ms');
    aplicarTramos(it, [{ id: 'a', dur: 3, hueco: 0 }, { id: 'b', dur: 2, hueco: 4 }]);
    const a = resumenActividades().actividades.find(x => x.id === it.id); return a.dias;
  });
  assert.equal(r, 5);
});
