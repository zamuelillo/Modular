import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const APP = 'file://' + path.join(here, '.build', 'app.html');
export const fx = name => fs.readFileSync(path.join(here, 'fixtures', name), 'utf8');
let browser;
export async function getBrowser() { return browser || (browser = await chromium.launch()); }
export async function closeBrowser() { if (browser) await browser.close(); browser = null; }
// Página limpia (almacenamiento vacío) con la app cargada; recoge errores de JS
export async function openApp(opts = {}) {
  const b = await getBrowser();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  await page.goto(APP);
  await page.waitForFunction(() => typeof treeRoots !== 'undefined' && treeRoots.length > 0, null, { timeout: 15000 });
  return { page, ctx, close: () => ctx.close() };
}
// Carga un CSV como lo haría la carga de datos (devuelve true/false)
export const loadCsv = (page, csv, manual = true) => page.evaluate(([c, m]) => { document.getElementById('csv-input').value = c; return processData(m); }, [csv, manual]);
