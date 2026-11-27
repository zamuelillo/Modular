// App de escritorio (variante con CSS incluido + integración con archivos). Puente nativo simulado en el navegador.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getBrowser, closeBrowser, fx } from './helpers.mjs';
after(closeBrowser);
const here = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP_FILE = path.join(here, '..', 'dist', 'pbs-dashboard.offline.html'), DESKTOP = 'file://' + DESKTOP_FILE;
const skip = fs.existsSync(DESKTOP_FILE) ? false : 'falta dist/pbs-dashboard.offline.html (node tools/build-app.mjs)';
const MOCK = () => {
  window.__files = JSON.parse(localStorage.getItem('__files') || '{}'); window.__log = [];
  const keep = () => localStorage.setItem('__files', JSON.stringify(window.__files));
  window.pbsDesktop = {
    isDesktop: true, platform: 'darwin',
    open: async p => { const f = p || window.__nextOpen; if (!f || !(f in window.__files)) return null; return { path: f, name: f.split('/').pop(), text: window.__files[f] }; },
    save: async (f, text) => { window.__files[f] = text; keep(); window.__log.push('save:' + f); return { path: f, name: f.split('/').pop() }; },
    saveAs: async (text, name) => { const f = '/Documentos/' + (window.__nextSaveAs || name); window.__files[f] = text; keep(); window.__log.push('saveAs:' + f); return { path: f, name: f.split('/').pop() }; },
    exportFile: async (n, d) => { window.__log.push('export:' + n + ':' + String(d).length); return true; },
    recents: async () => Object.keys(window.__files), pending: async () => '',
    setState: s => { window.__state = s; }, closeNow: () => window.__log.push('close'), onMenu: cb => { window.__menu = cb; }
  };
};
async function openDesk(init, arg) {
  const b = await getBrowser(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const page = await ctx.newPage(); page.errors = []; page.net = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await ctx.route(/^https?:/, r => { page.net.push(r.request().url()); r.abort(); }); // sin red
  if (init) await ctx.addInitScript(init, arg); // antes del puente simulado, que lee los archivos guardados
  await ctx.addInitScript(MOCK);
  await page.goto(DESKTOP);
  await page.waitForFunction(() => typeof treeRoots !== 'undefined' && treeRoots.length > 0 && window.__state);
  return { page, ctx, close: () => ctx.close() };
}
const menu = (page, cmd, arg) => page.evaluate(([c, a]) => window.__menu(c, a), [cmd, arg]);

test('escritorio: funciona sin red con los estilos incluidos (sin CDN) y en ambos temas', { skip }, async () => {
  const { page, close } = await openDesk();
  const r = await page.evaluate(() => [!!document.getElementById('tw-compiled'), getComputedStyle(document.body).backgroundColor, document.documentElement.classList.contains('is-desktop')]);
  assert.deepEqual(r, [true, 'rgb(15, 23, 42)', true]);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#theme-btn')).borderStyle), 'solid', 'utilidades de Tailwind aplicadas');
  await page.click('#theme-btn');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(241, 245, 249)');
  assert.deepEqual(page.net.filter(u => /tailwind/.test(u)), [], 'no se pide Tailwind a la red');
  assert.deepEqual(page.errors, []);
  await close();
});

test('escritorio: proyecto sin título → Guardar pide ubicación; después se guarda solo al editar', { skip }, async () => {
  const { page, close } = await openDesk();
  assert.equal(await page.evaluate(() => window.__state.name), 'Sin título');
  await page.evaluate(() => setField('AERO-CTL', 'desc', 'Cambio 1'));
  assert.equal(await page.evaluate(() => window.__state.dirty), true);
  await page.evaluate(() => { window.__nextSaveAs = 'Misiles.pbs.json'; }); await menu(page, 'save');
  await page.waitForFunction(() => window.__state.name === 'Misiles.pbs.json' && !window.__state.dirty);
  const saved = await page.evaluate(() => JSON.parse(window.__files['/Documentos/Misiles.pbs.json']));
  assert.equal(saved.app, 'pbs-dashboard'); assert.ok(saved.db.list.length >= 1);
  await page.evaluate(() => setField('AERO-CTL', 'desc', 'Cambio 2'));
  assert.equal(await page.evaluate(() => window.__state.dirty), true);
  await page.waitForFunction(() => !window.__state.dirty, null, { timeout: 4000 }); // autoguardado
  assert.match(await page.evaluate(() => window.__files['/Documentos/Misiles.pbs.json']), /Cambio 2/);
  assert.deepEqual(page.errors, []);
  await close();
});

test('escritorio: abrir un proyecto sustituye los datos y muestra su nombre; Nuevo proyecto abre el asistente', { skip }, async () => {
  const { page, close } = await openDesk();
  const other = await page.evaluate(c => { const d = mkDash({ title: 'Proyecto Mini', csv: c }); return JSON.stringify({ app: 'pbs-dashboard', schema: 1, savedAt: Date.now(), db: { current: d.id, list: [d] } }); }, fx('mini.csv'));
  await page.evaluate(t => { window.__files['/Documentos/Mini.pbs.json'] = t; }, other);
  await menu(page, 'open-path', '/Documentos/Mini.pbs.json');
  await page.waitForFunction(() => window.__state.name === 'Mini.pbs.json');
  assert.deepEqual(await page.evaluate(() => [cur().title, Object.keys(globalNodes).sort().join(','), window.__state.dirty]), ['Proyecto Mini', 'C1,C2,C3,P1,S1', false]);
  // un archivo que no es un proyecto no cambia nada
  await page.evaluate(() => { window.__files['/Documentos/otro.json'] = '{"hola":1}'; });
  await menu(page, 'open-path', '/Documentos/otro.json'); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => cur().title), 'Proyecto Mini');
  await menu(page, 'new'); await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => [DB.list.length, cur().title, Object.keys(globalNodes).length, window.__state.name, !document.getElementById('wiz-modal').classList.contains('hidden')]), [1, 'Nuevo proyecto', 0, 'Sin título', true]);
  assert.deepEqual(page.errors, []);
  await close();
});

test('escritorio: exportaciones con el diálogo nativo, pestaña DATOS propia y guardar antes de cerrar', { skip }, async () => {
  const { page, close } = await openDesk();
  await menu(page, 'export-csv'); await page.evaluate(() => exportBackup()); await page.waitForTimeout(200);
  const log = await page.evaluate(() => window.__log);
  assert.ok(log.some(l => /^export:.+\.csv:\d+/.test(l)) && log.some(l => /^export:pbs-portfolio-.+\.pbs\.json/.test(l)), log.join(' | '));
  await page.evaluate(() => { openConfig(); showTab('data'); });
  assert.equal(await page.locator('button:visible:has-text("GUARDAR COMO…")').count() > 0, true);
  assert.equal(await page.locator('button:has-text("VINCULAR ARCHIVO DE PROYECTO")').count(), 0);
  await page.evaluate(() => { window.__nextSaveAs = 'Cierre.pbs.json'; }); await menu(page, 'save-then-close'); await page.waitForTimeout(300);
  assert.deepEqual((await page.evaluate(() => window.__log)).slice(-2), ['saveAs:/Documentos/Cierre.pbs.json', 'close']);
  assert.deepEqual(page.errors, []);
  await close();
});

test('escritorio: al arrancar reabre el último proyecto; si el archivo es más reciente, carga el archivo', { skip }, async () => {
  const csv = fx('mini.csv');
  const { page, close } = await openDesk(c => {
    if (localStorage.getItem('__seeded')) return;
    const d = { id: 'dX', title: 'Desde archivo', families: [], team: [], csv: c };
    localStorage.setItem('__files', JSON.stringify({ '/Documentos/Ultimo.pbs.json': JSON.stringify({ app: 'pbs-dashboard', schema: 1, savedAt: Date.now() + 864e5, db: { current: 'dX', savedAt: Date.now() + 864e5, list: [d] } }) }));
    localStorage.setItem('pbs_desktop_file', '/Documentos/Ultimo.pbs.json'); localStorage.setItem('__seeded', '1');
  }, csv);
  await page.waitForFunction(() => window.__state && window.__state.name === 'Ultimo.pbs.json', null, { timeout: 5000 });
  assert.deepEqual(await page.evaluate(() => [cur().title, Object.keys(globalNodes).length]), ['Desde archivo', 5]);
  assert.deepEqual(page.errors, []);
  await close();
}, { skip: false });
