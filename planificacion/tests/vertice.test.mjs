// Módulo Planificación dentro de Vértice: tarjeta en la pantalla inicial, entrada y vuelta, y guardado con Tauri.
// Sirve la carpeta app/ del repositorio por HTTP (como la sirve el escritorio) y usa el build de app/modulos/planificacion/index.html.
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getBrowser, closeBrowser } from './helpers.mjs';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'app');
const skip = fs.existsSync(path.join(APP, 'modulos', 'planificacion', 'index.html')) && fs.existsSync(path.join(APP, 'inicio.html')) ? false : 'no está app/pbs/index.html (node tools/build-app.mjs) o no hay app/ de Vértice';
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let srv, base;
before(async () => {
  if (skip) return;
  srv = http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(APP, u);
    if (!f.startsWith(APP) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  base = 'http://127.0.0.1:' + srv.address().port + '/';
});
after(async () => { await closeBrowser(); if (srv) srv.close(); });
async function pagina(init) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  return { page, close: () => ctx.close() };
}
const listo = page => page.waitForFunction(() => typeof treeRoots !== 'undefined' && treeRoots.length > 0, null, { timeout: 15000 });

test('vértice: la pantalla inicial ofrece el módulo Planificación y lleva a él; «Cambiar perfil» vuelve', { skip }, async () => {
  const { page, close } = await pagina();
  await page.goto(base + 'inicio.html');
  await page.waitForSelector('.perfil');
  assert.ok(await page.locator('.perfil').count() >= 3);
  assert.match(await page.locator('[data-p="planificacion"] h2').innerText(), /Planificación/);
  await page.locator('[data-p="planificacion"]').click();
  await page.waitForURL(/\/modulos\/planificacion\/index\.html$/); await listo(page);
  assert.equal(await page.evaluate(() => window.PBS_VERTICE), true);
  assert.equal(await page.evaluate(() => !!document.getElementById('tw-compiled')), true, 'estilos incluidos, sin CDN');
  await page.waitForSelector('#vx-perfil'); await page.locator('#vx-perfil').click();
  await page.waitForURL(/inicio\.html\?elegir$/); await page.waitForSelector('.perfil');
  assert.ok(await page.locator('[data-p="planificacion"].ultimo').count(), 'el módulo queda marcado como último usado');
  // con la tecla 3 también se entra
  await page.keyboard.press('3'); await page.waitForURL(/\/modulos\/planificacion\/index\.html$/); await listo(page);
  assert.deepEqual(page.errors.filter(e => !/__TAURI__|invoke/.test(e)), []);
  await close();
});

test('vértice: en el escritorio, las exportaciones usan el diálogo «Guardar como» y DATOS explica dónde están los datos', { skip }, async () => {
  const { page, close } = await pagina(() => {
    if (!/\/planificacion\//.test(location.pathname)) return;
    window.__escritos = [];
    // El diálogo «Guardar como» es una orden de la app (elegir_guardar), que deja permitido ese fichero
    window.__TAURI__ = { core: { invoke: async (cmd, a) => { if (cmd === 'elegir_guardar') return '/Users/ana/Documentos/' + a.nombre; window.__escritos.push({ cmd, ...a }); return null; } } };
  });
  await page.goto(base + 'modulos/planificacion/index.html'); await listo(page);
  assert.equal(await page.evaluate(() => saveFile('prueba.csv', 'a;b\n1;2')), true);
  assert.deepEqual(await page.evaluate(() => window.__escritos), [{ cmd: 'write_text', path: '/Users/ana/Documentos/prueba.csv', text: 'a;b\n1;2' }]);
  await page.evaluate(() => { openConfig(); showTab('data'); document.querySelector('[data-vx-sec=historial]').open = true; });
  await page.waitForTimeout(300);
  const t = await page.locator('#data-body').innerText();
  assert.match(t, /en este equipo/i);
  assert.match(t, /carpeta del proyecto/i);
  assert.equal(await page.locator('#data-body button', { hasText: 'VINCULAR ARCHIVO' }).count(), 0);
  assert.deepEqual(page.errors, []);
  await close();
});

test('vértice: sin copia exportada en 7 días no sale el aviso «solo están en este navegador» (los datos van a la carpeta del proyecto)', { skip }, async () => {
  const { page, close } = await pagina(() => { try { localStorage.setItem('pbs_first_run', String(Date.now() - 30 * 864e5)); localStorage.removeItem('pbs_last_export'); } catch { } });
  await page.goto(base + 'modulos/planificacion/index.html'); await listo(page);
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => typeof dataBanner === 'function' ? dataBanner() : ''), '');
  assert.equal(await page.getByText('solo están en este navegador').count(), 0);
  assert.deepEqual(page.errors, []);
  await close();
});

test('vértice: la web independiente no muestra nada del perfil', { skip }, async () => {
  const { page, close } = await pagina();
  await page.goto('file://' + path.join(path.dirname(fileURLToPath(import.meta.url)), '.build', 'app.html')); await listo(page);
  assert.equal(await page.locator('#vx-perfil').count(), 0);
  assert.equal(await page.evaluate(() => !!window.PBS_VERTICE), false);
  await close();
});
