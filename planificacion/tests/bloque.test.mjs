// Cambios en bloque (2.0.31): toda la PBS → Administrador / superusuario; una rama → su responsable (Owner).
// mini.csv: Ana es Owner de P1, S1 y C1; Luis de C2 y C3.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const fresh = async rol => {
  await ev(() => { if (window.__bloqueRol0) bloqueRol = window.__bloqueRol0; });
  await ev(() => { cur().nodePlans = {}; cur().seeded = {}; }); assert.equal(await loadCsv(page, fx('mini.csv')), true);
  await ev(r => { window.__bloqueRol0 = window.__bloqueRol0 || bloqueRol; bloqueRol = () => r; }, rol);
};
const confirmAbierto = () => ev(() => !document.getElementById('confirm-modal').classList.contains('hidden'));

test('sin roles (fuera de Vértice) todo se permite', async () => {
  await fresh(null);
  assert.deepEqual(await ev(() => [puedeBloque(null), puedeBloque('C2')]), [true, true]);
});

test('el responsable de un nodo puede su rama y nada más', async () => {
  await fresh({ todo: false, nombre: 'Luis' });
  assert.deepEqual(await ev(() => [puedeBloque('C2'), puedeBloque('C3'), puedeBloque('S1'), puedeBloque('C1'), puedeBloque(null)]), [true, true, false, false, false]);
  assert.deepEqual(await ev(() => alcancesBloque().map(a => a.id)), ['C2', 'C3']);
  await fresh({ todo: false, nombre: 'Ana' });
  assert.equal(await ev(() => puedeBloque('C1')), true, 'por ser Owner de un antecesor');
  assert.deepEqual(await ev(() => alcancesBloque().map(a => a.id)), ['P1'], 'sin repetir lo que cuelga de otro');
});

test('el Administrador (o superusuario) puede toda la PBS', async () => {
  await fresh({ todo: true, nombre: 'X' });
  assert.equal(await ev(() => puedeBloque(null)), true);
  assert.equal(await ev(() => alcancesBloque()[0].id), null);
});

test('sin alcance, las acciones en bloque se niegan', async () => {
  await fresh({ todo: false, nombre: 'Nadie' });
  const csv = await ev(() => document.getElementById('csv-input').value);
  await ev(() => clearPlan('C1')); assert.equal(await confirmAbierto(), false);
  await ev(() => clearMemory()); assert.equal(await confirmAbierto(), false);
  await ev(() => loadSample()); assert.equal(await ev(() => document.getElementById('csv-input').value), csv);
  assert.equal(await ev(() => importCsv()), false);
  assert.match(await ev(() => document.body.textContent), /cambios en bloque/);
  await fresh({ todo: false, nombre: 'Luis' });
  await ev(() => clearPlan('C2')); assert.equal(await confirmAbierto(), true, 'en su rama, sí');
  await ev(() => cfClose(false));
  await ev(() => { if (window.__bloqueRol0) bloqueRol = window.__bloqueRol0; });
});
