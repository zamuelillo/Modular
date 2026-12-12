// Construye el módulo Planificación de Vértice (../app/modulos/planificacion/index.html) con Tailwind 3.4 compilado e
// incluido (sin CDN, funciona sin red) a partir de dist/pbs-dashboard.html, que genera tools/build.mjs.
// Planificación solo existe dentro de Vértice: no hay versión independiente.
// Uso: node tools/build-app.mjs [entrada.html]
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), inp = args.find(a => !a.startsWith('--')) || path.join(root, 'dist', 'pbs-dashboard.html');
const html = fs.readFileSync(inp, 'utf8');
const cdn = /<script src="https:\/\/cdn\.tailwindcss\.com\/3\.4\.17"><\/script>/;
if (!cdn.test(html)) throw new Error('No se encontró el script de Tailwind CDN en ' + inp);
// Tailwind 3.4: el del proyecto (npm install) o, si no está, uno instalado globalmente
let cli;
for (const base of [root, ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean).map(p => path.dirname(p))]) {
  try { cli = createRequire(path.join(base, 'package.json')).resolve('tailwindcss/lib/cli.js'); break; } catch (e) { }
}
if (!cli) throw new Error('Falta Tailwind 3.4: ejecuta «npm install» en pbs/');
const ver = JSON.parse(fs.readFileSync(path.join(path.dirname(cli), '..', 'package.json'), 'utf8')).version;
if (!/^3\.4\./.test(ver)) throw new Error('Se necesita Tailwind 3.4 (encontrado ' + ver + ')');
// Configuración de Tailwind = la misma que usa la página (paleta enlazada a las variables de tema)
const win = {}; new Function('window', 'tailwind', fs.readFileSync(path.join(root, 'src', 'head', 'tailwind-config.js'), 'utf8').replace(/^window\.tailwind = window\.tailwind \|\| \{\};/m, ''))(win, win);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pbs-tw-'));
fs.writeFileSync(path.join(tmp, 'page.html'), html);
fs.writeFileSync(path.join(tmp, 'in.css'), '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
fs.writeFileSync(path.join(tmp, 'tailwind.config.cjs'), 'module.exports = ' + JSON.stringify({ content: [path.join(tmp, 'page.html')], theme: win.config.theme }) + ';');
execFileSync(process.execPath, [cli, '-c', path.join(tmp, 'tailwind.config.cjs'), '-i', path.join(tmp, 'in.css'), '-o', path.join(tmp, 'out.css'), '--minify'], { stdio: 'pipe' });
const css = fs.readFileSync(path.join(tmp, 'out.css'), 'utf8');
fs.rmSync(tmp, { recursive: true, force: true });
const app = html.replace(cdn, () => '<style id="tw-compiled">' + css + '</style>');
const dst = path.join(root, '..', 'app', 'modulos', 'planificacion', 'index.html');
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, app);
console.log('app/modulos/planificacion/index.html ' + (app.length / 1024).toFixed(0) + ' KB (CSS ' + (css.length / 1024).toFixed(0) + ' KB)');
