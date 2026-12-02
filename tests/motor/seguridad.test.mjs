// Seguridad: la política de seguridad de contenido (CSP) es la misma en todas las páginas y en la app de escritorio,
// no permite scripts ni conexiones externas, y el código no carga nada de internet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const POLITICA = fs.readFileSync(path.join(RAIZ, 'app/motor/politica-seguridad.txt'), 'utf8').trim().split(/\s+/).join(' ');
const reglas = Object.fromEntries(POLITICA.split(';').map(x => x.trim().split(/\s+/)).filter(x => x[0]).map(([k, ...v]) => [k, v]));

test('la política está al día en todas las páginas, en Planificación compilada y en Tauri', () => {
  execFileSync('python3', [path.join(RAIZ, 'herramientas/aplicar-csp.py'), '--comprobar'], { stdio: 'pipe' });
  const paginas = [...fs.readdirSync(path.join(RAIZ, 'app')).filter(f => f.endsWith('.html')).map(f => 'app/' + f),
    ...fs.readdirSync(path.join(RAIZ, 'app/modulos'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => `app/modulos/${d.name}/index.html`)];
  for (const p of paginas) {
    const html = fs.readFileSync(path.join(RAIZ, p), 'utf8'), i = html.indexOf('Content-Security-Policy'), primerScript = html.search(/<script/i);
    assert.ok(i > 0 && html.includes(POLITICA), `${p}: sin la política común`);
    assert.ok(primerScript < 0 || i < primerScript, `${p}: la política debe ir antes del primer script`);
  }
  const tauri = JSON.parse(fs.readFileSync(path.join(RAIZ, 'escritorio/src-tauri/tauri.conf.json'), 'utf8')).app.security;
  assert.equal(tauri.csp, POLITICA); assert.equal(tauri.dangerousDisableAssetCspModification, true);
});

test('la política no permite scripts, conexiones, objetos ni marcos externos', () => {
  assert.deepEqual(reglas['default-src'], ["'self'"]);
  assert.deepEqual(reglas['script-src'], ["'self'", "'unsafe-inline'"], 'sin eval ni orígenes externos');
  assert.deepEqual(reglas['object-src'], ["'none'"]); assert.deepEqual(reglas['frame-src'], ["'none'"]); assert.deepEqual(reglas['form-action'], ["'none'"]);
  for (const o of reglas['connect-src']) assert.ok(["'self'", 'ipc:', 'http://ipc.localhost', 'http://localhost:*', 'http://127.0.0.1:*'].includes(o), `connect-src no admite ${o}`);
});

test('el código no carga scripts ni librerías de internet (solo app/vendor)', () => {
  const malos = [], ir = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!['vendor', 'node_modules'].includes(e.name)) ir(p); return; }
    if (!/\.(js|html)$/.test(e.name)) return;
    const t = fs.readFileSync(p, 'utf8');
    for (const m of t.matchAll(/https?:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|cdn\.tailwindcss\.com|code\.jquery\.com)[^\s'"`)]*/g)) malos.push(`${path.relative(RAIZ, p)}: ${m[0]}`); });
  ir(path.join(RAIZ, 'app'));
  // Las constantes con el nombre del fichero (CDN_JSPDF…) se usan solo por su nombre: loadScript lo busca en vendor/
  const permitidos = malos.filter(m => !/modulos\/vv\/js\/(24-matriz|35-exportacion|36-informes)\.js/.test(m));
  assert.deepEqual(permitidos, []);
  const vv = fs.readFileSync(path.join(RAIZ, 'app/modulos/vv/js/35-exportacion.js'), 'utf8');
  assert.match(vv, /export async function loadScript\(src\)\{return loadScript1\(\(window\.VERTICE_VENDOR\|\|"\.\.\/\.\.\/vendor\/"\)\+src\.split\("\/"\)\.pop\(\)\);\}/, 'V&V solo carga sus librerías de vendor/');
});

test('V&V publica en window solo lo que usan sus manejadores en línea (lista generada al día)', () => {
  execFileSync('python3', [path.join(RAIZ, 'herramientas/globales-vv.py'), '--comprobar'], { stdio: 'pipe' });
});

test('Escritorio: arrastrar y soltar de la página activo (dragDropEnabled false; si no, en Windows no llega el «drop» al HTML)', () => {
  const ventanas = JSON.parse(fs.readFileSync(path.join(RAIZ, 'escritorio/src-tauri/tauri.conf.json'), 'utf8')).app.windows;
  assert.ok(ventanas.length && ventanas.every(v => v.dragDropEnabled === false), JSON.stringify(ventanas));
});

test('Manuales de la app (app/manuales) generados a partir de docs/ y al día', () => {
  execFileSync('python3', [path.join(RAIZ, 'herramientas/manuales.py'), '--comprobar'], { stdio: 'pipe' });
});
