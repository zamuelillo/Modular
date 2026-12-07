/* Graba un vídeo por paso del guion (herramientas/presentacion/guion.mjs) sobre la app real con ATALAYA-200 cargado
   desde el botón de Inicio. Deja <dir>/<id>.webm y <dir>/guion.json (ids, títulos, mensajes y datos). Los vídeos no se
   versionan: se regeneran con cada versión.
   Usa ffmpeg (si está) para quitar del vídeo la carga del proyecto. El navegador va en español (LANG), para que los
   campos de fecha salgan como dd/mm/aaaa.
   Uso: node herramientas/grabar-presentacion.mjs --salida <dir> [--solo <id>]
   Falla si app/demo/ATALAYA-200.vertice no se generó hoy o si hay errores en la consola de la app. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { arrancar, erroresReales, APP } from '../tests/e2e/entorno.mjs';
import { GUION, comprobarFecha } from './presentacion/guion.mjs';
import { historia } from './presentacion/historia.mjs';

const TAM = { width: 1280, height: 720 };
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const dir = arg('--salida'), solo = arg('--solo');
if (!dir) { console.error('Uso: node herramientas/grabar-presentacion.mjs --salida <dir> [--solo <id>]'); process.exit(2); }
const paq = JSON.parse(fs.readFileSync(path.join(APP, 'demo', 'ATALAYA-200.vertice'), 'utf8')), hoy = new Date().toISOString().slice(0, 10);
const f = comprobarFecha(paq, hoy); if (!f.ok) { console.error(f.texto); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const H = historia(hoy), E = await arrancar({ env: { ...process.env, LANG: 'es_ES.UTF-8', LANGUAGE: 'es' } }), errores = [];
try {
  for (const g of GUION.filter(x => !solo || x.id === solo)) {
    const tmp = fs.mkdtempSync(path.join(dir, '.' + g.id + '-'));
    const tc = Date.now(), ctx = await E.navegador.newContext({ viewport: TAM, locale: 'es-ES', timezoneId: 'Europe/Madrid', recordVideo: { dir: tmp, size: TAM } });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage(); page.errores = [];
    page.on('pageerror', e => page.errores.push('error: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') page.errores.push('consola: ' + m.text().slice(0, 300)); });
    page.ir = async (ruta, espera = 0) => { await page.goto(E.base + ruta); if (espera) await page.waitForTimeout(espera); };
    // Inicio → botón del proyecto de presentación (se graba, y luego se recorta)
    await page.ir('inicio.html?elegir', 1500);
    await Promise.all([page.waitForEvent('load'), page.click('#p-presentacion')]);
    await page.waitForFunction(() => /ATALAYA-200/.test(document.querySelector('#proy')?.textContent || ''), null, { timeout: 20000 });
    const t0 = Date.now(); await g.pasos(page); const s = Math.round((Date.now() - t0) / 1000);
    const v = page.video(); await ctx.close();
    // Fuera la carga del proyecto: el vídeo empieza en el primer paso (ffmpeg; sin él, el vídeo entero)
    const bruto = await v.path(), dst = path.join(dir, g.id + '.webm'), desde = ((t0 - tc) / 1000).toFixed(2);
    try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', desde, '-i', bruto, '-c:v', 'libvpx', '-b:v', '2M', '-an', dst]); }
    catch { console.warn(`${g.id}: sin ffmpeg, se deja el vídeo con la carga`); fs.copyFileSync(bruto, dst); }
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const e of erroresReales(page)) errores.push(`${g.id}: ${e}`);
    console.log(`${g.id}.webm (${s} s de guion)`);
  }
} finally { await E.cerrar(); }
fs.writeFileSync(path.join(dir, 'guion.json'), JSON.stringify(GUION.map(g => ({ id: g.id, titulo: g.titulo, mensaje: g.mensaje, datos: g.datos(H) })), null, 1));
for (const e of errores) console.error('Error en la app: ' + e);
process.exit(errores.length ? 1 : 0);
