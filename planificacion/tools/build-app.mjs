// Construye la PBS con Tailwind 3.4 compilado e incluido (sin CDN, funciona sin red) a partir de dist/pbs-dashboard.html:
//   dist/pbs-dashboard.offline.html   copia autónoma (pruebas y uso sin conexión)
//   ../app/modulos/planificacion/index.html   módulo Planificación de Vértice (marca window.PBS_VERTICE)
// Uso: node tools/build-app.mjs [entrada.html] [--sin-vertice]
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
const offline = html.replace(cdn, () => '<style id="tw-compiled">' + css + '</style>');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'pbs-dashboard.offline.html'), offline);
let msg = 'pbs-dashboard.offline.html ' + (offline.length / 1024).toFixed(0) + ' KB (CSS ' + (css.length / 1024).toFixed(0) + ' KB)';
if (!args.includes('--sin-vertice')) {
  // Dentro de Vértice: la marca va antes que cualquier otro script de la página
  // La marca va tras la política de seguridad (que debe preceder a todo script); sin política, tras <head>
  const csp = /(<meta http-equiv="Content-Security-Policy"[^>]*>)/i;
  const app = csp.test(offline) ? offline.replace(csp, m => m + '\n<script>window.PBS_VERTICE = true;</script>') : offline.replace(/<head>/i, () => '<head>\n<script>window.PBS_VERTICE = true;</script>');
  const dst = path.join(root, '..', 'app', 'modulos', 'planificacion', 'index.html');
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, app);
  msg += ' · app/modulos/planificacion/index.html';
}
console.log(msg);
