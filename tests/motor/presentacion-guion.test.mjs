// Guion de la presentación en vídeo: ocho pasos del ciclo y la comprobación de la fecha del proyecto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GUION, comprobarFecha } from '../../herramientas/presentacion/guion.mjs';
import { historia } from '../../herramientas/presentacion/historia.mjs';

test('el guion tiene los ocho pasos del ciclo, en orden y con ids únicos', () => {
  assert.deepEqual(GUION.map(g => g.id), ['1-roadmap', '2-requisitos', '3-planificacion', '4-presupuesto', '5-vv', '6-calificacion', '7-seguimiento', '8-conexiones']);
  const H = historia('2026-12-07');
  for (const g of GUION) {
    assert.ok(g.titulo && g.mensaje, g.id); assert.equal(typeof g.pasos, 'function', g.id);
    const d = g.datos(H); assert.ok(Array.isArray(d) && d.length >= 2 && d.every(x => typeof x === 'string' && x), g.id);
  }
});
const paq = f => ({ ficheros: [{ ruta: 'proyecto.json', texto: JSON.stringify({ codigo: 'ATALAYA-200', presentacion: { fechaRef: f } }) }] });
test('comprobarFecha: el proyecto tiene que haberse generado hoy', () => {
  assert.deepEqual(comprobarFecha(paq('2026-12-07'), '2026-12-07').ok, true);
  const r = comprobarFecha(paq('2026-12-01'), '2026-12-07');
  assert.equal(r.ok, false); assert.match(r.texto, /2026-12-01/); assert.match(r.texto, /regenéralo/);
});
