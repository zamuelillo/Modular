// Entorno de las pruebas en navegador: sirve app/ en un puerto libre y abre Chromium (Playwright).
// Cada prueba usa un contexto nuevo: su propio almacenamiento, es decir, su propia «carpeta de red» simulada.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
export const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../app');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };

export async function arrancar(opciones = {}) {
  const srv = http.createServer((q, r) => {
    let f = path.join(APP, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!f.startsWith(APP) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/`, navegador = await chromium.launch(opciones);
  return { base, navegador, async cerrar() { await navegador.close(); await new Promise(ok => srv.close(ok)); } };
}

/* Página nueva que recoge errores de JavaScript, de consola y de la política de seguridad.
   Las fuentes de Google se sirven vacías (las pruebas no dependen de internet). */
export async function pagina(E, { ancho = 1400, alto = 900 } = {}) {
  const ctx = await E.navegador.newContext({ viewport: { width: ancho, height: alto } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  const page = await ctx.newPage(), errores = [];
  page.on('pageerror', e => errores.push('error: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errores.push('consola: ' + m.text().slice(0, 300)); });
  page.errores = errores;
  page.ir = async (ruta, espera = 0) => { await page.goto(E.base + ruta); if (espera) await page.waitForTimeout(espera); };
  /* Pantalla inicial → módulo por su tecla (R Requisitos, V V&V, P Planificación, C Calificación…). */
  page.modulo = async (tecla, espera = 6000) => { await page.ir('inicio.html?elegir', 1500); await page.keyboard.press(tecla.toLowerCase()); await page.waitForSelector('#vx-buscar', { timeout: 20000 }); await page.waitForTimeout(espera); };
  page.cerrar = () => ctx.close();
  return page;
}
/* Errores sin el ruido de recursos que las pruebas no sirven. */
export const erroresReales = page => page.errores.filter(e => !/favicon|ERR_FAILED|net::/.test(e));
