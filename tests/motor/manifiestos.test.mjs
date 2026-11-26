// Contrato de módulo: cada carpeta de app/modulos/ tiene un modulo.json válido, el índice está al día,
// el motor no importa código de los módulos y un módulo solo importa de otro su API pública.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as PR from '../../app/motor/proyecto.js';
import * as MOD from '../../app/motor/modulos.js';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const APP = path.join(RAIZ, 'app'), MODULOS = path.join(APP, 'modulos');
const ids = fs.readdirSync(MODULOS, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
const leer = id => JSON.parse(fs.readFileSync(path.join(MODULOS, id, 'modulo.json'), 'utf8'));

test('hay manifiesto en cada módulo, el id coincide con la carpeta y el índice está al día', () => {
  assert.deepEqual(ids, ['requisitos', 'vv']);
  for (const id of ids) assert.equal(leer(id).id, id);
  execFileSync('python3', [path.join(RAIZ, 'herramientas/indice-modulos.py'), '--comprobar'], { stdio: 'pipe' });
  assert.deepEqual(MOD.ids().slice().sort(), ids);
});

test('los manifiestos cumplen el contrato', () => {
  const unicos = { prefijo: new Set(), tecla: new Set(), datos: new Set(), clave: new Set() };
  const unico = (k, v, id) => { assert.ok(!unicos[k].has(v), `${id}: ${k} «${v}» repetido`); unicos[k].add(v); };
  for (const id of ids) {
    const m = leer(id), dir = path.join(MODULOS, id);
    assert.equal(m.formato, 'vertice-modulo'); assert.equal(m.version, 2);
    for (const k of ['nombre', 'descripcion', 'icono', 'entrada', 'datos', 'tecla']) assert.ok(typeof m[k] === 'string' && m[k], `${id}.${k}`);
    for (const f of [m.entrada, m.ganchos, m.publico].filter(Boolean)) assert.ok(fs.existsSync(path.join(dir, f)), `${id}: no existe ${f}`);
    assert.ok(Array.isArray(m.tarjeta?.puntos) && m.tarjeta.puntos.length, `${id}: tarjeta.puntos`);
    assert.ok(m.roles && Object.keys(m.roles).length, `${id}: sin roles`);
    assert.ok(m.roles[m.gestionaRoles], `${id}: gestionaRoles no es un rol del módulo`);
    assert.ok(m.textoGestor, `${id}: textoGestor`);
    assert.ok(/^[a-z]+$/.test(m.registro?.clave || ''), `${id}: registro.clave`);
    assert.ok(/^[a-z]+$/.test(m.trazas.prefijo) && Object.keys(m.trazas.objetos).length, `${id}: trazas`);
    assert.ok(Array.isArray(m.paquete.incluir) && m.paquete.incluir.every(r => r.startsWith(m.datos + '/')), `${id}: el paquete solo incluye su carpeta de datos`);
    for (const d of m.paquete.documentos || []) assert.ok(d.startsWith(m.datos + '/'), `${id}: documento ${d} fuera de su carpeta`);
    for (const [t, d] of Object.entries(m.mensajes || {})) { assert.ok(d.nombre && d.para && ids.includes(d.para) && d.para !== id, `${id}: mensaje ${t}`); assert.notEqual(t, 'nota', 'nota es común'); }
    for (const [t, rs] of Object.entries(m.atienden || {})) { assert.equal(MOD.tipoMensaje(t)?.para, id, `${id}: atiende ${t}, que no va a este módulo`); rs.forEach(r => assert.ok(m.roles[r], `${id}: atiende con un rol que no existe (${r})`)); }
    for (const rs of Object.values(m.demo?.porCuenta || {})) rs.forEach(r => assert.ok(m.roles[r], `${id}: rol de demostración ${r}`));
    for (const r of Object.keys(m.demo?.porNombre || {})) assert.ok(m.roles[r], `${id}: rol de demostración ${r}`);
    unico('prefijo', m.trazas.prefijo, id); unico('tecla', m.tecla, id); unico('datos', m.datos, id); unico('clave', m.registro.clave, id);
  }
});

test('los roles declarados coinciden con los del código', () => {
  assert.deepEqual(leer('requisitos').roles, M.ROLES);
  assert.deepEqual(PR.ROLES_REQ, M.ROLES);
  assert.deepEqual(PR.ROLES_VV_ATIENDEN, ['chief', 'resp', 'ing', 'vv']);
  assert.equal(MOD.tipoMensaje('peticion').para, 'vv'); assert.equal(MOD.tipoMensaje('cambio').para, 'requisitos');
});

/* Importaciones de los ficheros ES (los scripts clásicos de V&V no importan nada). */
function importaciones(f) {
  const s = fs.readFileSync(f, 'utf8'), out = [];
  for (const re of [/(?:^|\n)\s*import\s[^'"]*?from\s*['"]([^'"]+)['"]/g, /(?:^|\n)\s*export\s[^'"]*?from\s*['"]([^'"]+)['"]/g, /import\(\s*['"]([^'"]+)['"]\s*\)/g])
    for (const m of s.matchAll(re)) out.push(path.resolve(path.dirname(f), m[1]));
  return out;
}
const ficheros = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? ficheros(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []);

test('el motor no importa código de los módulos (solo su índice)', () => {
  const malos = [];
  for (const f of ficheros(path.join(APP, 'motor'))) for (const d of importaciones(f))
    if (d.startsWith(MODULOS + path.sep) && d !== path.join(MODULOS, 'indice.js')) malos.push(`${path.relative(APP, f)} → ${path.relative(APP, d)}`);
  assert.deepEqual(malos, []);
});

test('un módulo solo importa de otro su API pública (publico.js)', () => {
  const malos = [];
  for (const id of ids) {
    const otros = ids.filter(x => x !== id), dir = path.join(MODULOS, id);
    for (const f of ficheros(dir)) for (const d of importaciones(f)) for (const o of otros) {
      const pub = path.join(MODULOS, o, leer(o).publico || 'js/publico.js');
      if (d.startsWith(path.join(MODULOS, o) + path.sep) && d !== pub) malos.push(`${path.relative(APP, f)} → ${path.relative(APP, d)}`);
    }
  }
  assert.deepEqual(malos, []);
});

test('comodines del paquete', () => {
  const t = (p, r) => MOD.comodin(p).test(r);
  assert.ok(t('**/*.lock', 'a/b/c.lock') && t('**/*.lock', 'c.lock') && !t('**/*.lock', 'a/c.lockx'));
  assert.ok(t('vv/vertice/conflictos/**', 'vv/vertice/conflictos/x.json') && !t('vv/vertice/conflictos/**', 'vv/vertice/proyectos/x.json'));
  assert.ok(t('**/copia-*', 'requisitos/copia-a.json') && !t('**/copia-*', 'requisitos/x-copia.json'));
  assert.ok(MOD.excluidoDelPaquete('requisitos/prueba-concurrencia') && MOD.excluidoDelPaquete('vv/vertice/conflictos') && !MOD.excluidoDelPaquete('vv/vertice/proyectos/p1.json'));
});
