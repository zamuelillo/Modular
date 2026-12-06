// Manifiesto de Costes: solo Administrador y Responsable, sin solo lectura, tecla 7 (la 6 está reservada).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const M = JSON.parse(fs.readFileSync(new URL('../../app/modulos/costes/modulo.json', import.meta.url), 'utf8'));
test('costes: manifiesto', () => {
  assert.equal(M.id, 'costes');
  assert.deepEqual(Object.keys(M.roles), ['admin', 'resp']);
  assert.equal(M.acceso, 'rol');
  assert.equal(M.tecla, '7');
  assert.equal(M.datos, 'costes');
  assert.equal(M.registro.clave, 'cos');
  assert.equal(M.trazas.prefijo, 'cos');
  assert.ok(M.trazas.objetos.paquete);
});
