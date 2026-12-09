// Escritorio: la página solo tiene los permisos mínimos y pasa por las órdenes propias que comprueban el ámbito
// (diálogos de elegir, abrir con su programa). Cada orden que invoca la página existe en src-tauri/src/lib.rs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const R = new URL('../../', import.meta.url).pathname;
const leer = r => readFileSync(join(R, r), 'utf8');
function ficheros(dir, out = []) {
  for (const n of readdirSync(join(R, dir))) {
    const r = join(dir, n);
    if (/vendor|node_modules/.test(r)) continue;
    if (statSync(join(R, r)).isDirectory()) ficheros(r, out); else if (/\.(js|html)$/.test(n)) out.push(r);
  }
  return out;
}
const fuentes = [...ficheros('app'), ...ficheros('planificacion/src')];

test('permisos de la ventana: sin diálogos ni abrir rutas desde la página', () => {
  const c = JSON.parse(leer('escritorio/src-tauri/capabilities/default.json'));
  assert.deepEqual(c.permissions, ['core:default', 'opener:allow-open-url', 'opener:allow-default-urls']);
});

test('la página no usa el plugin de diálogos ni abre rutas con el opener', () => {
  const malos = fuentes.filter(f => /__TAURI__\??\.dialog|\bT\??\.dialog\b|opener\??\.openPath|plugin:dialog|plugin:opener\|open_path/.test(leer(f)));
  assert.deepEqual(malos, []);
});

test('cada orden que invoca la página está registrada en la app de escritorio', () => {
  const lib = leer('escritorio/src-tauri/src/lib.rs');
  const reg = new Set(lib.slice(lib.indexOf('generate_handler!')).split(']')[0].match(/[a-z_]+(?=\s*[,\n\]])/g).filter(Boolean));
  const usadas = new Set();
  for (const f of fuentes) for (const m of leer(f).matchAll(/(?:invoke|inv|call)\(\s*['"]([a-z_]+)['"]/g)) usadas.add(m[1]);
  assert.ok(usadas.has('elegir_guardar') && usadas.has('abrir_ruta'), [...usadas].join(' '));
  assert.deepEqual([...usadas].filter(o => !reg.has(o)), []);
});
