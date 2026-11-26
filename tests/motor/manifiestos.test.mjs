// Contrato de módulo: cada carpeta de app/modulos/ tiene un modulo.json válido y coherente con el código.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as PR from '../../app/motor/proyecto.js';

const MODULOS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../app/modulos');
const ids = fs.readdirSync(MODULOS, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
const leer = id => JSON.parse(fs.readFileSync(path.join(MODULOS, id, 'modulo.json'), 'utf8'));

test('hay manifiesto en cada módulo y el id coincide con la carpeta', () => {
  assert.deepEqual(ids, ['requisitos', 'vv']);
  for (const id of ids) assert.equal(leer(id).id, id);
});

test('los manifiestos cumplen el contrato', () => {
  const prefijos = new Set(), teclas = new Set(), datos = new Set();
  for (const id of ids) {
    const m = leer(id);
    assert.equal(m.formato, 'vertice-modulo'); assert.equal(m.version, 1);
    for (const k of ['nombre', 'descripcion', 'icono', 'entrada', 'datos']) assert.ok(typeof m[k] === 'string' && m[k], `${id}.${k}`);
    assert.ok(fs.existsSync(path.join(MODULOS, id, m.entrada)), `${id}: no existe ${m.entrada}`);
    assert.ok(m.roles && Object.keys(m.roles).length, `${id}: sin roles`);
    assert.ok(m.roles[m.gestionaRoles], `${id}: gestionaRoles no es un rol del módulo`);
    assert.ok(/^[a-z]+$/.test(m.trazas.prefijo) && Object.keys(m.trazas.objetos).length, `${id}: trazas`);
    assert.ok(Array.isArray(m.paquete.incluir) && m.paquete.incluir.every(r => r.startsWith(m.datos + '/')), `${id}: el paquete solo incluye su carpeta de datos`);
    for (const [t, d] of Object.entries(m.mensajes)) assert.ok(d.nombre && d.para, `${id}: mensaje ${t}`);
    for (const [s, v] of [[prefijos, m.trazas.prefijo], [teclas, m.tecla], [datos, m.datos]]) { assert.ok(!s.has(v), `${id}: ${v} repetido`); s.add(v); }
  }
});

test('los roles declarados coinciden con los del código', () => {
  assert.deepEqual(leer('requisitos').roles, M.ROLES);
  assert.deepEqual(leer('vv').roles, Object.fromEntries(PR.ROLES_VV_DEF.map(r => [r.id, r.nombre])));
  assert.deepEqual(leer('vv').atienden.peticion, PR.ROLES_VV_ATIENDEN);
});
