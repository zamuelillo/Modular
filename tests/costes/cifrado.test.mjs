// Cifrado opcional del fichero de costes: AES-GCM con clave PBKDF2 de una frase de paso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cifrar, descifrar, esSobre } from '../../app/modulos/costes/js/cifrado.js';

test('cifrado: ida y vuelta con la frase correcta', async () => {
  const s = await cifrar('{"tarifas":["ING-SR"]}', 'frase larga de prueba');
  assert.ok(esSobre(s));
  assert.equal(s.formato, 'vertice-costes-cifrado'); assert.equal(s.alg, 'AES-GCM');
  assert.deepEqual({ ...s.kdf, sal: undefined }, { nombre: 'PBKDF2', hash: 'SHA-256', iteraciones: 310000, sal: undefined });
  assert.equal(await descifrar(s, 'frase larga de prueba'), '{"tarifas":["ING-SR"]}');
});
test('cifrado: frase incorrecta → frase-incorrecta', async () => {
  const s = await cifrar('x', 'buena');
  await assert.rejects(descifrar(s, 'mala'), e => e.code === 'frase-incorrecta');
});
test('cifrado: sal e iv nuevos en cada cifrado y sin texto en claro', async () => {
  const a = await cifrar('ING-SR Ingeniero senior', 'f'), b = await cifrar('ING-SR Ingeniero senior', 'f');
  assert.notEqual(a.iv, b.iv); assert.notEqual(a.kdf.sal, b.kdf.sal);
  assert.ok(!JSON.stringify(a).includes('ING-SR'));
  assert.equal(esSobre({ formato: 'vertice-costes' }), false); assert.equal(esSobre(null), false);
});

test('cifrado: un sobre manipulado con un número de iteraciones absurdo se rechaza sin intentar derivar la clave', async () => {
  const s = await cifrar('{"a":1}', 'frase larga de prueba');
  for (const n of [1e12, 1, '310000']) {
    const t = Date.now();
    await assert.rejects(descifrar({ ...s, kdf: { ...s.kdf, iteraciones: n } }, 'frase larga de prueba'), e => e.code === 'iteraciones' && /iteraciones/.test(e.message), String(n));
    assert.ok(Date.now() - t < 1000, 'no se queda calculando');
  }
});

test('CSV de tasas: una celda con la marca anti-fórmula se lee sin ella', async () => {
  const { celdas } = await import('../../app/modulos/costes/js/tarifas.js');
  assert.deepEqual(celdas("T1;'=Ingeniero;'-x;normal"), ['T1', '=Ingeniero', '-x', 'normal']);
});
