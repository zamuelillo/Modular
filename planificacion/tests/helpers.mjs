import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
import http from 'http';
// Planificación solo existe como módulo de Vértice: las pruebas sirven app/ por HTTP (como el escritorio) y abren el
// módulo sobre el proyecto de demostración del navegador (carpeta simulada en IndexedDB), con Ana (superusuaria).
const RAIZ = path.join(here, '..', '..', 'app');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
let srv, base;
export async function servidor() {
  if (base) return base;
  srv = http.createServer((q, r) => {
    let f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith(path.sep)) f += 'index.html';
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); srv.unref();
  return base = 'http://127.0.0.1:' + srv.address().port + '/';
}
export const appUrl = async (usuario = 'DEMO\\ana') => (await servidor()) + 'modulos/planificacion/index.html?usuario=' + encodeURIComponent(usuario);
export const fx = name => fs.readFileSync(path.join(here, 'fixtures', name), 'utf8');
let browser;
export async function getBrowser() { return browser || (browser = await chromium.launch()); }
export async function closeBrowser() { if (browser) await browser.close(); browser = null; }
// Página limpia (almacenamiento vacío) con la app cargada; recoge errores de JS
export async function openApp(opts = {}) {
  const b = await getBrowser();
  const { usuario, ...ctxOpts } = opts;
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true, ...ctxOpts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto(await appUrl(opts.usuario));
  await page.waitForFunction(() => typeof VX !== 'undefined' && VX.estado === 'ok' && typeof treeRoots !== 'undefined' && treeRoots.length > 0, null, { timeout: 20000 });
  return { page, ctx, close: () => ctx.close() };
}
// Carga un CSV como lo haría la carga de datos (devuelve true/false)
export const loadCsv = (page, csv, manual = true) => page.evaluate(([c, m]) => { document.getElementById('csv-input').value = c; return processData(m); }, [csv, manual]);
// Importa un CSV pegado por el asistente de importación (Configuración › IMPORTAR… › pegar › Siguiente › Revisión).
// aplicar = false se queda en la revisión. Devuelve si se ha aplicado.
export async function importarUI(page, csv, aplicar = true) {
  await page.evaluate(() => { toggleModal(true); showTab('base'); });
  await page.click('[data-importar]');
  await page.fill('#asi-texto', csv);
  await page.click('#asi-body button:has-text("USAR EL TEXTO PEGADO")');
  await page.click('#asi-pie button:has-text("SIGUIENTE")');
  if (!aplicar || await page.locator('#asi-ok').isDisabled()) return false;
  await page.click('#asi-ok');
  return true;
}
