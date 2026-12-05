// Indicador de estado común (2.0.14): mismas fases y textos en todos los módulos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FASES, textoEstado, htmlEstado } from '../../app/motor/interfaz/estado.js';

test('estado: fases comunes', () => {
  assert.deepEqual(Object.keys(FASES).sort(), ['conflicto', 'error', 'guardando', 'inicio', 'ok', 'pendiente', 'sin-conexion', 'sin-datos', 'solo-lectura'].sort());
  assert.equal(FASES.ok, 'Sincronizado');
});
test('estado: texto con revisión, pendientes y conflictos', () => {
  assert.equal(textoEstado({ fase: 'ok', revision: 40 }), 'Sincronizado · r40');
  assert.equal(textoEstado({ fase: 'pendiente', revision: 3, pendientes: 1 }), 'Cambios sin publicar · r3 · 1 pendiente');
  assert.equal(textoEstado({ fase: 'pendiente', pendientes: 2 }), 'Cambios sin publicar · 2 pendientes');
  assert.equal(textoEstado({ fase: 'ok', revision: 2, conflictos: 1 }), 'Sincronizado · r2 · 1 conflicto');
  assert.equal(textoEstado({ fase: 'ok', conflictos: 3 }), 'Sincronizado · 3 conflictos');
  assert.equal(textoEstado({ fase: 'sin-datos', texto: 'El proyecto aún no tiene PBS' }), 'El proyecto aún no tiene PBS');
  assert.equal(textoEstado({ fase: 'rara' }), 'rara');
});
test('estado: html con la fase y el error escapado', () => {
  const h = htmlEstado({ fase: 'error', error: 'a<b "c"' });
  assert.match(h, /class="vx-estado"/); assert.match(h, /data-fase="error"/);
  assert.match(h, /title="a&lt;b &quot;c&quot;"/); assert.match(h, />Error</);
});
