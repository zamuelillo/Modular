// Configuración (Árbitro SWaP dentro de Vértice). Genera, a partir de src/:
//   ../app/modulos/configuracion/index.html  página del módulo: cabecera común, almacén e identidad del motor (js/vertice.js)
//   dist/swap.html                           el Árbitro independiente, sobre el que corren sus pruebas (test/run.mjs)
// El CSS de Tailwind ya compilado está en src/arbitro.css (no hace falta Tailwind para compilar).
// Uso: node build.mjs [--sin-pruebas]
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const css = leer('src/arbitro.css');
const js = readdirSync(new URL('src/js', import.meta.url)).filter(f => f.endsWith('.js')).sort().map(f => leer('src/js/' + f)).join('');
const base = leer('src/index.html').replace('/*@@TAILWIND@@*/', () => css).replace('/*@@JS@@*/\n', () => js);

mkdirSync(new URL('dist', import.meta.url), { recursive: true });
writeFileSync(new URL('dist/swap.html', import.meta.url), base);

const POLITICA = leer('../app/motor/politica-seguridad.txt').split(/\s+/).join(' ').trim();
const PUENTE = `<script>
/* Vértice: el Árbitro espera el almacén del motor y la identidad del proyecto, que pone js/vertice.js (módulo). */
window.ARBITRO_ALMACEN = new Promise(r => { window.__resolverAlmacen = r; });
window.VERTICE_CFG = { equipo: () => (window.__VCFG || {}).equipo || [], activa: () => (window.__VCFG || {}).activa || null,
  esCCB: () => !!(window.__VCFG || {}).ccb, puedeEditar: () => !!(window.__VCFG || {}).editar };
</script>
`;
const modulo = base
  .replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n<meta http-equiv="Content-Security-Policy" content="${POLITICA}">`)
  .replace(/<title>[^<]*<\/title>/, '<title>Vértice · Configuración</title>\n<link rel="stylesheet" href="../../motor/comun.css">\n<link rel="stylesheet" href="../../motor/interfaz/interfaz.css">\n<link rel="stylesheet" href="css/configuracion.css">')
  .replace(/\s*<button data-tab="proyectos">[^<]*<\/button>/, '')
  .replace(/\s*<section data-vista="proyectos"[^\n]*<\/section>/, '')
  .replace('<div class="sticky top-0 z-30">', '<header class="top" id="cab"></header>\n<div id="ro" class="ro" hidden></div>\n<div class="sticky top-0 z-30">')
  .replace('<script>\n', PUENTE + '<script>\n')
  .replace('</body>', '<div id="toast" role="status" hidden></div>\n<script type="module" src="js/vertice.js"></script>\n</body>');
const salida = new URL('../app/modulos/configuracion/index.html', import.meta.url);
writeFileSync(salida, modulo);
console.log(`dist/swap.html y app/modulos/configuracion/index.html · ${(modulo.length / 1024).toFixed(1)} KB`);
if (!process.argv.includes('--sin-pruebas')) execFileSync(process.execPath, ['test/run.mjs'], { stdio: 'inherit', cwd: new URL('.', import.meta.url) });
