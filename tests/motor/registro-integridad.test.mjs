// El registro de usuarios se comprueba al leerlo: lo editado a mano fuera de Vértice no da permisos. Se aplican los
// últimos permisos registrados en la cadena; si la cadena se rompe, lo de después no cuenta hasta que un
// superusuario repara el registro (las entradas descartadas se conservan aparte).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as PR from '../../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const TXT = fs.readFileSync(new URL('./fixtures/usuarios-vertice-1.6.json', import.meta.url), 'utf8');
const [ana, luis, , , , , marta] = PR.DEMO_USUARIOS;
const F = 'usuarios/usuarios.json';

async function proyecto(manipular) {
  const io = new IoSimulado(new KvMemoria()), P = 'red/P' + Math.random().toString(36).slice(2, 7);
  const d = JSON.parse(TXT); if (manipular) manipular(d);
  await io.escribir(P + '/' + F, JSON.stringify(d));
  return { io, P };
}
const crudo = async (io, P) => JSON.parse((await io.leer(P + '/' + F)).texto);
const deMarta = d => Object.values(d.usuarios).find(u => String(u.cuenta).toLowerCase() === marta.cuenta.toLowerCase());

test('un registro íntegro se lee igual y dice que está íntegro', async () => {
  const { io, P } = await proyecto();
  const R = await PR.leerRegistro(io, P);
  assert.equal(R.integridad.ok, true);
  assert.deepEqual(PR.rolesReq(R, marta.cuenta), ['autor']);
});

test('darse permisos editando usuarios.json a mano no sirve: valen los últimos registrados', async () => {
  const { io, P } = await proyecto(d => { const m = deMarta(d); m.super = true; m.req = ['admin', 'autor']; });
  const R = await PR.leerRegistro(io, P);
  assert.equal(R.integridad.ok, false);
  assert.match(R.integridad.problemas.join(' '), /Marta/);
  assert.equal(R.integridad.roto, null, 'la cadena está bien; solo no coincide la persona');
  assert.equal(PR.esSuper(R, marta.cuenta), false);
  assert.deepEqual(PR.rolesReq(R, marta.cuenta), ['autor']);
  assert.equal(PR.esSuper(R, ana.cuenta), true, 'los demás no cambian');
});

test('una persona añadida a mano, sin alta registrada, no tiene acceso ni roles', async () => {
  const { io, P } = await proyecto(d => { d.usuarios['intrusa'] = { clave: 'intrusa', cuenta: 'DEMO\\intrusa', nombre: 'Intrusa', acceso: true, activo: true, super: true, req: ['admin'], vv: ['admin'], lectura: [] }; });
  const R = await PR.leerRegistro(io, P);
  assert.equal(R.integridad.ok, false);
  assert.equal(PR.esSuper(R, 'DEMO\\intrusa'), false);
  assert.deepEqual(PR.rolesReq(R, 'DEMO\\intrusa'), []);
  assert.equal(PR.accesoModulo(R, 'DEMO\\intrusa', 'requisitos') === 'edicion', false);
});

test('al guardar desde Vértice, lo editado a mano no se blanquea: el fichero vuelve a ser íntegro', async () => {
  const { io, P } = await proyecto(d => { deMarta(d).super = true; });
  const R0 = await PR.leerRegistro(io, P), clave = PR.usuarioDe(R0, luis.cuenta).clave;
  await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave, vv: ['ing'] }));
  const d = await crudo(io, P);
  assert.equal(deMarta(d).super, false, 'lo escrito es lo registrado');
  assert.equal(d.integridad, undefined, 'el resultado de la comprobación no se guarda');
  const v = await PR.verificarRegistro(PR.normalizar(d)); assert.ok(v.ok, v.problemas.join('; '));
});

test('cadena rota: lo de después no cuenta, no se puede seguir modificando y un superusuario la repara', async () => {
  const { io, P } = await proyecto();
  // Un cambio legítimo (Luis gana un rol) y después alguien manipula a mano la entrada de ese cambio
  const clave = PR.usuarioDe(await PR.leerRegistro(io, P), luis.cuenta).clave;
  await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave, vv: ['ing', 'tlm'] }));
  const d = await crudo(io, P), ul = d.registro.at(-1), n = ul.n;
  ul.datos.super = true; d.usuarios[clave].super = true;   // retocado sin rehacer la cadena
  await io.escribir(P + '/' + F, JSON.stringify(d));

  const R = await PR.leerRegistro(io, P);
  assert.equal(R.integridad.ok, false);
  assert.equal(R.integridad.roto, n);
  assert.equal(PR.esSuper(R, luis.cuenta), false, 'la entrada manipulada no cuenta');
  assert.ok(!PR.usuarioDe(R, luis.cuenta).vv.includes('tlm'), 'ni lo que cambió desde la rotura');

  await assert.rejects(PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave, vv: ['ing'] })), /dañado|repar/i);
  await assert.rejects(PR.repararRegistro(io, P, marta), /superusuario/i);

  await PR.repararRegistro(io, P, ana);
  const R2 = await PR.leerRegistro(io, P);
  assert.equal(R2.integridad.ok, true, R2.integridad.problemas.join('; '));
  assert.equal(PR.esSuper(R2, luis.cuenta), false);
  assert.equal(R2.registro.at(-1).tipo, 'integridad');
  assert.ok(R2.registro.at(-1).n > n, 'la numeración no se repite');
  assert.ok((R2.descartado || []).some(e => e.n === n), 'la entrada manipulada se conserva aparte');
  await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave, vv: ['ing', 'tlm'] }));
  assert.ok(PR.usuarioDe(await PR.leerRegistro(io, P), luis.cuenta).vv.includes('tlm'), 'después de reparar se sigue trabajando');
});

test('reparar cuando lo manipulado es el alta de una persona: queda registrada sin acceso y el registro, íntegro', async () => {
  const { io, P } = await proyecto();
  await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { cuenta: 'DEMO\\nueva', nombre: 'Persona Recién Llegada', acceso: true, req: ['autor'] }));
  const d = await crudo(io, P); d.registro.at(-1).detalle = 'retocado';
  await io.escribir(P + '/' + F, JSON.stringify(d));
  const R = await PR.leerRegistro(io, P);
  assert.notEqual(R.integridad.roto, null);
  assert.equal(PR.accesoModulo(R, 'DEMO\\nueva', 'requisitos') === 'edicion', false, 'su alta no cuenta');
  await PR.repararRegistro(io, P, ana);
  const R2 = await PR.leerRegistro(io, P);
  assert.equal(R2.integridad.ok, true, R2.integridad.problemas.join('; '));
  const u = PR.usuarioDe(R2, 'DEMO\\nueva') || Object.values(R2.usuarios).find(x => x.nombre === 'Persona Recién Llegada');
  assert.ok(u && !u.acceso, 'sigue en la lista, sin acceso, para volver a darla de alta');
});
