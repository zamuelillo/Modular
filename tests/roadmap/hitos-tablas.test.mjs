// Roadmap: la tabla de tipos y categorías de hito está dos veces (js/iteraciones.js, módulo, y js/sinermap.js, script
// clásico que no puede importarla). Esta prueba comprueba que dicen lo mismo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { HITOS, CATEGORIAS_HITO } from '../../app/modulos/roadmap/js/iteraciones.js';

const SM = fs.readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../app/modulos/roadmap/js/sinermap.js'), 'utf8');
/* Valor literal de «const NOMBRE=…;» en sinermap.js (solo datos: arrays y objetos con cadenas). */
function literal(nombre) {
  const m = new RegExp(`const ${nombre}=(\\[[\\s\\S]*?\\]|\\{[\\s\\S]*?\\});`).exec(SM);
  assert.ok(m, `sinermap.js define ${nombre}`);
  return Function(`"use strict";return (${m[1]});`)();
}

test('las categorías de hito son las mismas, en el mismo orden', () => {
  assert.deepEqual(literal('CAT_HITO'), CATEGORIAS_HITO.map(c => [c.id, c.nombre]));
});

test('los tipos de hito, su nombre y su categoría son los mismos, en el mismo orden', () => {
  assert.deepEqual(literal('HITOS'), Object.fromEntries(Object.entries(HITOS).map(([k, v]) => [k, [v.nombre, v.cat]])));
  assert.deepEqual(Object.keys(literal('HITOS')), Object.keys(HITOS));
});

test('cada tipo de hito es de una categoría que existe', () => {
  const cats = new Set(CATEGORIAS_HITO.map(c => c.id));
  for (const [k, v] of Object.entries(HITOS)) assert.ok(cats.has(v.cat), `${k}: ${v.cat}`);
});
