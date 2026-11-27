// Construye el HTML único a partir de src/.
//   node tools/build.mjs → dist/pbs-dashboard.html (y dist/pbs-dashboard.dev.html solo si la plantilla usa @include-dev)
// Directivas en src/index.html (una por línea):
//   <!-- @include ruta -->       inserta el archivo tal cual
//   <!-- @include-dev ruta -->   solo en la variante de desarrollo
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = p => path.join(root, 'src', p);
const tpl = fs.readFileSync(src('index.html'), 'utf8');
// Manual: docs/manual.md → secciones HTML (cada «# Título {#id}» es una sección; «## … {#id}» un ancla interna)
const { importPkg } = await import('./resolve.mjs');
const { marked } = await importPkg('marked', 'lib/marked.esm.js');
function manualJs(file) {
  const md = fs.readFileSync(path.join(root, file), 'utf8').replace(/^---[\s\S]*?---\n/, '');
  const secs = []; let curS = null;
  for (const line of md.split('\n')) {
    const m = line.match(/^# (.+?)\s*\{#([\w-]+)\}\s*$/);
    if (m) { curS = { id: m[2], title: m[1].replace(/^PBS Dashboard · /, ''), md: '' }; secs.push(curS); continue; }
    if (curS) curS.md += line + '\n';
  }
  const out = secs.map(s => {
    const subs = [];
    let html = marked.parse('# ' + s.title + '\n' + s.md.replace(/^(#{2,3}) (.+?)\s*\{#([\w-]+)\}\s*$/gm, (_, h, t, id) => { subs.push(id); return `${h} ${t} <!--id:${id}-->`; }));
    html = html.replace(/<(h[23])>(.*?) <!--id:([\w-]+)--><\/h[23]>/g, '<$1 id="m-$3">$2</$1>')
      .replace(/<a href="#([\w-]+)">/g, `<a href="#" onclick="openManual('$1');return false">`);
    const text = html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
    return { id: s.id, title: s.title, html, text, subs };
  });
  return '        const MANUAL = ' + JSON.stringify(out).replace(/<\/script/gi, '<\\/script') + ';\n';
}
function build(dev) {
  return tpl.replace(/^<!-- @manual (\S+) -->\n/gm, (_, f) => manualJs(f)).replace(/^<!-- @include(-dev)? (\S+) -->\n/gm, (_, isDev, file) => (isDev && !dev) ? '' : fs.readFileSync(src(file), 'utf8'));
}
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const variants = /<!-- @include-dev /.test(tpl) ? [[false, 'pbs-dashboard.html'], [true, 'pbs-dashboard.dev.html']] : [[false, 'pbs-dashboard.html']];
for (const [dev, name] of variants) {
  const html = build(dev);
  if (/<!-- @include/.test(html)) throw new Error('Directiva sin resolver en ' + name);
  if (!dev && /dbg-module|DEBUG-MODULE/.test(html)) throw new Error('El build de producción contiene el módulo debug');
  fs.writeFileSync(path.join(root, 'dist', name), html);
  console.log(name, (html.length / 1024).toFixed(0) + ' KB');
}
