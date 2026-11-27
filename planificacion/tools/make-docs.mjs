// Genera la documentación entregable (PDF + Markdown) a partir de docs/*.md
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const { chromium } = await import('playwright');
import { execFileSync } from 'child_process';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
import { importPkg, pkgDir } from './resolve.mjs';
const { marked } = await importPkg('marked', 'lib/marked.esm.js');
const MMDC = fs.existsSync(path.join(root, 'node_modules', '.bin', 'mmdc')) ? path.join(root, 'node_modules', '.bin', 'mmdc') : 'mmdc';
const out = path.join(root, 'dist', 'docs'); fs.mkdirSync(out, { recursive: true });
const today = new Date().toISOString().slice(0, 10);
const slug = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
const docs = [['manual.md', 'PBS-Dashboard-Manual-de-uso'], ['diseno.md', 'PBS-Dashboard-Documento-de-diseno'], ['arquitectura.md', 'PBS-Dashboard-Arquitectura', 'generado/inventario.md'],
  ['estructuras-datos.md', 'PBS-Dashboard-Estructuras-de-datos'], ['validacion.md', 'PBS-Dashboard-Validacion-y-pruebas', 'generado/catalogo-pruebas.md']];
const diag = path.join(out, 'diagramas'); fs.mkdirSync(diag, { recursive: true });
const mmdCfg = path.join(out, '.mermaid.json'); fs.writeFileSync(mmdCfg, JSON.stringify({ theme: 'neutral', themeVariables: { fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '13px' }, flowchart: { htmlLabels: true } }));
// Diagrama Mermaid → SVG (se guarda también como archivo en dist/docs/diagramas)
function mermaidSvg(code, name) {
  const src = path.join(diag, name + '.mmd'), dst = path.join(diag, name + '.svg');
  fs.writeFileSync(src, code);
  execFileSync(MMDC, ['-i', src, '-o', dst, '-b', 'white', '-c', mmdCfg, '-I', name], { stdio: 'pipe' });
  fs.unlinkSync(src);
  return fs.readFileSync(dst, 'utf8');
}
const css = `@page { size: A4; margin: 18mm 16mm 20mm; }
body { font: 10.5pt/1.55 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; }
.cover { break-after: page; border-left: 6px solid #0891b2; padding: 70mm 0 70mm 14mm; }
.cover h1 { font-size: 30pt; margin: 0 0 6mm; color: #0f172a; border: 0; } .cover p { color: #475569; margin: 1mm 0; }
.toc { break-after: page; } .toc h2 { margin-top: 0; } .toc a { color: #0e7490; text-decoration: none; } .toc li { margin: 1.2mm 0; }
h1 { font-size: 17pt; color: #0f172a; border-bottom: 2px solid #0891b2; padding-bottom: 2mm; margin: 0 0 4mm; page-break-before: always; }
h1.first { page-break-before: avoid; }
h2 { font-size: 13pt; color: #0e7490; margin: 6mm 0 2mm; } h3 { font-size: 11pt; }
a { color: #0e7490; } code { font: 9pt ui-monospace, Menlo, Consolas, monospace; background: #f1f5f9; padding: 0 1mm; border-radius: 2px; color: #9a3412; }
pre { background: #f8fafc; border: 1px solid #e2e8f0; padding: 3mm; border-radius: 2mm; white-space: pre-wrap; word-break: break-all; } pre code { background: none; color: #0f172a; }
table { border-collapse: collapse; width: 100%; font-size: 9pt; margin: 2mm 0 4mm; page-break-inside: auto; } tr { page-break-inside: avoid; }
th, td { border: 1px solid #cbd5e1; padding: 1.4mm 2mm; text-align: left; vertical-align: top; } th { background: #e2e8f0; }
ul, ol { padding-left: 6mm; } li { margin: .8mm 0; }
.keep { break-inside: avoid; page-break-inside: avoid; } h2, h3 { break-after: avoid; page-break-after: avoid; }
.diag { margin: 3mm 0 5mm; text-align: center; page-break-inside: avoid; } .diag svg { max-width: 100% !important; height: auto; max-height: 215mm; }`;
const b = await chromium.launch();
for (const [file, name, annex] of docs) {
  let md = fs.readFileSync(path.join(root, 'docs', file), 'utf8').replace(/^@include (\S+)$/gm, (_, f) => fs.readFileSync(path.join(root, 'docs', f), 'utf8').trim());
  if (annex) md += '\n\n' + fs.readFileSync(path.join(root, 'docs', annex), 'utf8').replace(/^# (.+?)\s*\{#[\w-]+\}\s*$/m, '## $1');
  const fm = (md.match(/^---\n([\s\S]*?)\n---\n/) || [, ''])[1], meta = Object.fromEntries(fm.split('\n').filter(Boolean).map(l => [l.split(':')[0].trim(), l.split(':').slice(1).join(':').trim()]));
  md = md.replace(/^---[\s\S]*?---\n/, '');
  // Markdown entregable: sin marcas {#id} y con enlaces a los títulos
  const ids = {}; md.replace(/^(#{1,3}) (.+?)\s*\{#([\w-]+)\}\s*$/gm, (_, h, t, id) => { ids[id] = slug(t); });
  const clean = md.replace(/^(#{1,3}) (.+?)\s*\{#([\w-]+)\}\s*$/gm, '$1 $2').replace(/\]\(#([\w-]+)\)/g, (_, id) => `](#${ids[id] || id})`);
  fs.writeFileSync(path.join(out, name + '.md'), `# ${meta.title}\n\nVersión ${meta.version} · ${today}\n\n` + clean.replace(/^\s*# PBS Dashboard · [^\n]+\n+/, ''));
  // PDF: portada + índice + contenido
  let k = 0; const svgs = [];
  const mk = code => { const id = name.replace(/^PBS-Dashboard-/, '').toLowerCase() + '-' + (++k); svgs.push(mermaidSvg(code, id)); return svgs.length - 1; };
  // Un título seguido de un diagrama se mantiene en la misma página que el diagrama
  const forPdf = clean.replace(/^\s*# PBS Dashboard · [^\n]+\n+/, '')
    .replace(/^(#{2,3}) (.+)\n+```mermaid\n([\s\S]*?)```/gm, (_, h, t, code) => `\n<div class="keep"><h${h.length}>${marked.parseInline(t)}</h${h.length}><div class="diag">@@SVG${mk(code)}@@</div></div>\n`)
    .replace(/```mermaid\n([\s\S]*?)```/g, (_, code) => `\n<div class="diag">@@SVG${mk(code)}@@</div>\n`);
  let html = marked.parse(forPdf).replace(/@@SVG(\d+)@@/g, (_, i) => svgs[+i]);
  const heads = []; html = html.replace(/<h1>(.*?)<\/h1>/g, (_, t) => { const id = slug(t.replace(/<[^>]+>/g, '')); heads.push([id, t]); return `<h1 id="${id}"${heads.length === 1 ? ' class="first"' : ''}>${t}</h1>`; });
  const h2 = []; html = html.replace(/<h2>(.*?)<\/h2>/g, (_, t) => { const id = slug(t.replace(/<[^>]+>/g, '')); h2.push([id, t]); return `<h2 id="${id}">${t}</h2>`; });
  if (!heads.length) heads.push(...h2); // documento con secciones de segundo nivel
  const page = await b.newPage();
  await page.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${css}</style></head><body>
    <div class="cover"><h1>${meta.title}</h1><p>Versión ${meta.version}</p><p>${today}</p><p>Ingeniería de Soluciones · herramienta de gestión de ingeniería</p></div>
    <div class="toc"><h2>Índice</h2><ol${/^\d/.test((heads[0] || [, ''])[1]) ? ' style="list-style:none;padding-left:0"' : ''}>${heads.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ol></div>${html}</body></html>`, { waitUntil: 'load' });
  await page.pdf({ path: path.join(out, name + '.pdf'), format: 'A4', printBackground: true, displayHeaderFooter: true,
    headerTemplate: `<div style="font-size:7pt;color:#94a3b8;width:100%;padding:0 16mm;text-align:right">${meta.title}</div>`,
    footerTemplate: '<div style="font-size:7pt;color:#94a3b8;width:100%;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
  await page.close();
  console.log(name, fs.statSync(path.join(out, name + '.pdf')).size, 'bytes');
}
await b.close();
