import test from 'node:test';
import assert from 'node:assert/strict';
import { cortarNombre } from '../../app/modulos/arquitectura/js/dibujo.js';

test('cortarNombre: cada línea cabe en la caja (≤ 22 caracteres) y corta por palabras', () => {
  assert.deepEqual(cortarNombre('Mando Componente Marítimo (MCC)'), ['Mando Componente', 'Marítimo (MCC)']);
  assert.deepEqual(cortarNombre('Nodo de red desplegable del LCC'), ['Nodo de red', 'desplegable del LCC']);
  for (const n of ['Cuartel General Conjunto (JFHQ)', 'Servicio de imagen operativa común para la coalición'])
    assert.ok(cortarNombre(n).every(l => l.length <= 22), n);
});
