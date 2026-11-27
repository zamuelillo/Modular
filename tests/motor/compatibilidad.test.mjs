// Un registro de usuarios escrito por Vértice 1.6 (fixture) se verifica íntegro con el registro genérico de Modular
// y se puede seguir modificando sin migrar nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as PR from '../../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const TXT = fs.readFileSync(new URL('./fixtures/usuarios-vertice-1.6.json', import.meta.url), 'utf8');
const [ana, luis, , castillo, , , marta] = PR.DEMO_USUARIOS;

test('registro de Vértice 1.6: íntegro, con sus roles y gestores', async () => {
  const R = PR.normalizar(JSON.parse(TXT)), v = await PR.verificarRegistro(R);
  assert.ok(v.ok, v.problemas.join('; '));
  assert.deepEqual(PR.rolesReq(R, marta.cuenta), ['autor']); assert.deepEqual(PR.rolesVV(R, marta.cuenta), [], 'piloto es una función, no un rol'); assert.deepEqual(PR.funcionesDe(R, PR.usuarioDe(R, marta.cuenta), 'vv'), ['pil']);
  assert.deepEqual(PR.rolesVV(R, castillo.cuenta).sort(), ['admin', 'resp'], 'Chief Engineer: roles deducidos');
  assert.ok(PR.puedeGestionar(R, castillo.cuenta, 'vv') && !PR.puedeGestionar(R, castillo.cuenta, 'requisitos'));
  assert.ok(PR.personasVV(R).seg.includes('Persona Nueva'));
});

test('registro de Vértice 1.6: se modifica con Modular y sigue íntegro', async () => {
  const io = new IoSimulado(new KvMemoria()), P = 'red/P16';
  await io.escribir(P + '/usuarios/usuarios.json', TXT);
  const R0 = await PR.leerRegistro(io, P), clave = PR.usuarioDe(R0, luis.cuenta).clave;
  const R = await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave, vv: ['ing', 'tlm'] }));
  assert.equal(R.revision, R0.revision + 1);
  const v = await PR.verificarRegistro(await PR.leerRegistro(io, P)); assert.ok(v.ok, v.problemas.join('; '));
  assert.deepEqual(Object.keys(R.registro.at(-1).datos).sort(), ['acceso', 'activo', 'cuenta', 'nombre', 'req', 'super', 'vv'], 'la foto es la misma que en 1.6');
});
