// Configuración (Árbitro SWaP dentro de Modular). Genera, a partir de src/:
//   dist/modulo/index.html                   página del módulo para Vértice (cabecera común, almacén e identidad del motor:
//                                            modulo/js/vertice.js). SIN ACTIVAR: no está en app/modulos; ver README.md
//   dist/swap.html                           el Árbitro independiente, sobre el que corren sus pruebas (test/run.mjs)
// El CSS de Tailwind ya compilado está en src/arbitro.css (no hace falta Tailwind para compilar).
// Uso: node build.mjs [--sin-pruebas]
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { temaModular } from './tema-modular.mjs';

const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const css = leer('src/arbitro.css');
const js = readdirSync(new URL('src/js', import.meta.url)).filter(f => f.endsWith('.js')).sort().map(f => leer('src/js/' + f)).join('');
const base = leer('src/index.html').replace('/*@@TAILWIND@@*/', () => css).replace('/*@@JS@@*/\n', () => js);

mkdirSync(new URL('dist', import.meta.url), { recursive: true });
writeFileSync(new URL('dist/swap.html', import.meta.url), base);

const POLITICA = leer('../app/motor/politica-seguridad.txt').split(/\s+/).join(' ').trim();
const PUENTE = `<script>
/* Modular: el Árbitro espera el almacén del motor y la identidad del proyecto, que pone js/vertice.js (módulo). */
window.ARBITRO_ALMACEN = new Promise(r => { window.__resolverAlmacen = r; });
window.VERTICE_CFG = { equipo: () => (window.__VCFG || {}).equipo || [], activa: () => (window.__VCFG || {}).activa || null,
  esCCB: () => !!(window.__VCFG || {}).ccb, puedeEditar: () => !!(window.__VCFG || {}).editar,
  topes: () => window.__VCFG?.topes?.() ?? null, vinculos: () => window.__VCFG?.vinculos?.() || {}, candidatos: c => window.__VCFG?.candidatos?.(c) || [], vincular: (c, r) => window.__VCFG.vincular(c, r),
  solicitar: l => window.__VCFG.solicitar(l), respuesta: u => window.__VCFG.respuesta(u), cerrar: (u, r) => window.__VCFG.cerrar(u, r), pedido: e => window.__VCFG.pedido(e),
  recursosSinElemento: () => window.__VCFG?.recursosSinElemento?.() ?? null, elementosConRecurso: () => window.__VCFG?.elementosConRecurso?.() ?? null, enlazarRecurso: (u, r) => window.__VCFG.enlazarRecurso(u, r),
  montarTrazas: (el, u) => window.__VCFG?.montarTrazas?.(el, u), adrs: () => window.__VCFG?.adrs?.() ?? null };
</script>
`;
const TEMA = temaModular(css) + `html.vx-modular .btn.peligro{color:var(--fail);border-color:color-mix(in srgb,var(--fail) 45%,var(--line))} html.vx-modular .btn{font-size:12.5px} @media (min-width:1280px){html.vx-modular [data-ebom-grid]{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}}
html.vx-modular .eb{display:inline-block;padding:1px 7px;border-radius:5px;font:600 10.5px var(--mono);letter-spacing:.02em;white-space:nowrap}
html.vx-modular .eb-ASSEMBLY{background:color-mix(in srgb,var(--accent) 16%,var(--surface));color:var(--accent)}
html.vx-modular .eb-HW_CUSTOM{background:color-mix(in srgb,var(--pend) 16%,var(--surface));color:var(--pend)}
html.vx-modular .eb-HW_COTS{border:1px solid var(--line);color:var(--muted)}
html.vx-modular .eb-SW_FW,html.vx-modular .eb-COTS_MOD{background:color-mix(in srgb,var(--warn) 16%,var(--surface));color:var(--warn)}
html.vx-modular .eb-DOC{background:var(--surface2);color:var(--muted)}
html.vx-modular .eb-FUNC{border:1px dashed var(--muted);color:var(--muted)}
html.vx-modular .eb-MAKE{background:color-mix(in srgb,var(--pend) 16%,var(--surface));color:var(--pend)}
html.vx-modular .eb-BUY{background:color-mix(in srgb,var(--ok) 16%,var(--surface));color:var(--ok)}
html.vx-modular .ebna td{color:color-mix(in srgb,var(--muted) 70%,var(--surface))} html.vx-modular .ebpn{font-family:var(--mono)} html.vx-modular .ebsn{color:var(--accent)}
html.vx-modular .ebtag,html.vx-modular .ebuso{background:var(--surface2);color:var(--muted);font-family:var(--mono)} html.vx-modular .ebuso{color:var(--ink);font-family:inherit}
html.vx-modular .ebaviso{color:var(--accent)} html.vx-modular .ebtot{background:color-mix(in srgb,var(--accent) 12%,var(--surface));color:var(--ink)} html.vx-modular .ebtotn{color:var(--accent)}
html.vx-modular .ebsec td{background:var(--surface2);color:var(--ink)} html.vx-modular .ebchip-on{background:var(--accent)!important;border-color:var(--accent)!important;color:#fff!important}`;
const modulo = base
  .replace('<html lang="es" class="dark">', '<html lang="es" class="vx-modular">')
  .replace('</head>', () => `<style>${TEMA}</style>\n</head>`)
  .replace(/<button data-tab="manual">[^<]*<\/button>/, '<a href="../../manuales/configuracion.html" target="_blank" rel="noopener" title="Manual de Configuración de Modular (se abre aparte)">📘 Manual</a>')
  .replace(/<button data-tab="vv">[^<]*<\/button>/, '<button data-tab="vv">V&amp;V</button>')
  .replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n<meta http-equiv="Content-Security-Policy" content="${POLITICA}">`)
  .replace(/<title>[^<]*<\/title>/, '<title>Modular · Configuración</title>\n<link rel="stylesheet" href="../../motor/comun.css">\n<link rel="stylesheet" href="../../motor/interfaz/interfaz.css">\n<link rel="stylesheet" href="css/configuracion.css">')
  .replace(/\s*<button data-tab="proyectos">[^<]*<\/button>/, '')
  .replace(/\s*<section data-vista="proyectos"[^\n]*<\/section>/, '')
  .replace('<div class="sticky top-0 z-30">', '<header class="top" id="cab"></header>\n<div id="ro" class="ro" hidden></div>\n<div class="sticky top-0 z-30">')
  .replace('<script>\n', PUENTE + '<script>\n')
  .replace('</body>', '<div id="toast" role="status" hidden></div>\n<script type="module" src="js/vertice.js"></script>\n</body>');
mkdirSync(new URL('dist/modulo', import.meta.url), { recursive: true });
const salida = new URL('dist/modulo/index.html', import.meta.url);
writeFileSync(salida, modulo);
console.log(`dist/swap.html y dist/modulo/index.html · ${(modulo.length / 1024).toFixed(1)} KB`);
if (!process.argv.includes('--sin-pruebas')) execFileSync(process.execPath, ['test/run.mjs'], { stdio: 'inherit', cwd: new URL('.', import.meta.url) });
