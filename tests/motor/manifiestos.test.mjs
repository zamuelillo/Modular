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
  assert.deepEqual(ids, ['calificacion', 'costes', 'cuadro', 'planificacion', 'requisitos', 'roadmap', 'vv'].filter(x => fs.existsSync(path.join(MODULOS, x))));
  for (const id of ids) assert.equal(leer(id).id, id);
  execFileSync('python3', [path.join(RAIZ, 'herramientas/indice-modulos.py'), '--comprobar'], { stdio: 'pipe' });
  assert.deepEqual(MOD.ids().slice().sort(), ids);
});

test('la tecla de cada módulo es la primera letra libre de su nombre, por orden', () => {
  assert.equal(MOD.modulos().filter(m => ids.includes(m.id)).map(m => m.id + ' ' + m.tecla).join(', '), 'requisitos R, vv V, planificacion P, calificacion C, roadmap O, costes S, cuadro U');
  const otro = (id, nombre) => { MOD.registrar({ id, nombre, orden: 90 }); return MOD.modulo(id).tecla; };
  assert.equal(otro('x1', 'Árbol'), 'A', 'sin tilde'); assert.equal(otro('x2', 'V&V'), '', 'sin letras libres no hay tecla');
  assert.equal(MOD.modulo('costes').tecla, 'S', 'añadir un módulo detrás no cambia las demás'); MOD.olvidar('x1'); MOD.olvidar('x2');
});

test('los manifiestos cumplen el contrato', () => {
  const unicos = { prefijo: new Set(), orden: new Set(), datos: new Set(), clave: new Set() };
  const unico = (k, v, id) => { assert.ok(!unicos[k].has(v), `${id}: ${k} «${v}» repetido`); unicos[k].add(v); };
  const STD = Object.keys(MOD.ROLES_ESTANDAR);
  for (const id of ids) {
    const m = leer(id), dir = path.join(MODULOS, id);
    assert.equal(m.formato, 'vertice-modulo'); assert.equal(m.version, 3);
    for (const k of ['nombre', 'descripcion', 'icono', 'entrada', 'datos']) assert.ok(typeof m[k] === 'string' && m[k], `${id}.${k}`);
    for (const f of [m.entrada, m.ganchos, m.publico].filter(Boolean)) assert.ok(fs.existsSync(path.join(dir, f)), `${id}: no existe ${f}`);
    assert.ok(Array.isArray(m.tarjeta?.puntos) && m.tarjeta.puntos.length, `${id}: tarjeta.puntos`);
    // Roles: los estándar, y solo esos (el manifiesto dice con qué id los guarda). Todos los cuatro, salvo un módulo solo
    // para quien tiene rol (acceso «rol», p. ej. Costes) o de solo lectura (soloLectura, p. ej. el Cuadro de mando), que
    // puede usar menos; siempre con Administrador. nombresRoles: nombre propio de un rol que el módulo tiene.
    for (const e of Object.keys(m.nombresRoles || {})) assert.ok(m.roles[e], `${id}: nombresRoles.${e} sin rol`);
    if (m.acceso === 'rol' || m.soloLectura) assert.ok(Object.keys(m.roles).every(r => STD.includes(r)) && m.roles.admin, `${id}: roles estándar con Administrador`);
    else assert.deepEqual(Object.keys(m.roles).sort(), [...STD].sort(), `${id}: roles estándar (admin, resp, tec, rev)`);
    assert.ok([undefined, 'rol', 'lectura'].includes(m.acceso), `${id}: acceso «rol» o «lectura»`);
    assert.equal(new Set(Object.values(m.roles)).size, Object.keys(m.roles).length, `${id}: ids de rol repetidos`);
    for (const e of Object.keys(m.ayudaRoles || {})) assert.ok(STD.includes(e), `${id}: ayudaRoles.${e}`);
    for (const k of ['gestionaRoles', 'textoGestor']) assert.ok(!(k in m), `${id}: ${k} ya no se usa (el administrador gestiona)`);
    assert.ok(/^[a-z]+$/.test(m.registro?.clave || ''), `${id}: registro.clave`);
    if (m.funciones) { assert.ok(/^[a-z]+$/.test(m.registro.claveFunciones || ''), `${id}: registro.claveFunciones`); for (const f of Object.keys(m.funciones)) assert.ok(!/\s/.test(f), `${id}: función ${f}`); }
    for (const [f, es] of Object.entries(m.registro?.derivarDeFunciones || {})) { assert.ok(m.funciones?.[f], `${id}: deriva de una función que no existe (${f})`); es.forEach(e => assert.ok(STD.includes(e), `${id}: deriva un rol no estándar (${e})`)); }
    assert.ok(/^[a-z]+$/.test(m.trazas.prefijo) && Object.keys(m.trazas.objetos).length, `${id}: trazas`);
    assert.ok(Array.isArray(m.paquete.incluir) && m.paquete.incluir.every(r => r.startsWith(m.datos + '/')), `${id}: el paquete solo incluye su carpeta de datos`);
    for (const d of m.paquete.documentos || []) assert.ok(d.startsWith(m.datos + '/'), `${id}: documento ${d} fuera de su carpeta`);
    for (const [t, d] of Object.entries(m.mensajes || {})) { assert.ok(d.nombre && d.para && ids.includes(d.para) && d.para !== id, `${id}: mensaje ${t}`); assert.notEqual(t, 'nota', 'nota es común'); }
    for (const [t, rs] of Object.entries(m.atienden || {})) { assert.equal(MOD.tipoMensaje(t)?.para, id, `${id}: atiende ${t}, que no va a este módulo`); rs.forEach(r => assert.ok(STD.includes(r), `${id}: atiende con un rol no estándar (${r})`)); }
    for (const rs of Object.values(m.demo?.porCuenta || {})) rs.forEach(r => assert.ok(STD.includes(r), `${id}: rol de demostración ${r}`));
    for (const f of Object.keys(m.demo?.porNombre || {})) assert.ok(m.funciones?.[f], `${id}: función de demostración ${f}`);
    for (const o of m.opcionesCrear || []) assert.ok(/^[a-z]+$/i.test(o.clave) && o.nombre && o.valores.length > 1 && o.valores.every(v => v.length === 2 && v.every(x => typeof x === 'string' && x)), `${id}: opcionesCrear.${o.clave}`);
    unico('prefijo', m.trazas.prefijo, id); assert.ok(Number.isInteger(m.orden), `${id}.orden`); unico('orden', m.orden, id); unico('datos', m.datos, id); unico('clave', m.registro.clave, id);
    if (m.registro.claveFunciones) unico('clave', m.registro.claveFunciones, id);
  }
});

test('los roles declarados coinciden con los del código', () => {
  assert.deepEqual(M.ROLES, { autor: 'Técnico', validador: 'Revisor', autoridad: 'Responsable', admin: 'Administrador' });
  assert.deepEqual(PR.ROLES_REQ, { admin: 'Administrador', autoridad: 'Responsable', autor: 'Técnico', validador: 'Revisor' });
  assert.deepEqual(PR.ROLES_VV_ATIENDEN, ['resp', 'tec']);
  assert.deepEqual(MOD.atienden('cambio'), ['autor']);
  assert.equal(MOD.tipoMensaje('peticion').para, 'vv'); assert.equal(MOD.tipoMensaje('cambio').para, 'requisitos');
  assert.ok(PR.ROLES_VV_DEF.some(f => f.id === 'chief') && PR.ROLES_VV_DEF.some(f => f.id === 'claves'), 'las funciones de ensayo de V&V');
});

/* Importaciones de los ficheros ES (también los de V&V, que importan del módulo central js/vv.js). */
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
