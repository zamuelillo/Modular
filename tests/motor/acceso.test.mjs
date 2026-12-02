// Acceso por módulo (rol, solo lectura o sin acceso) y carga de usuarios por CSV.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1';
const [ana, luis, , castillo, , , marta] = PR.DEMO_USUARIOS;
async function demo() { const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true }); return io; }
const registro = io => PR.leerRegistro(io, P);

test('acceso: con rol, solo lectura concedida o sin acceso; el superusuario lo ve todo', async () => {
  const io = await demo(); let R = await registro(io);
  assert.equal(PR.accesoModulo(R, ana.cuenta, 'calificacion'), 'rol');
  assert.equal(PR.accesoModulo(R, luis.cuenta, 'requisitos'), 'rol');
  assert.equal(PR.accesoModulo(R, marta.cuenta, 'vv'), 'lectura', 'en la demo, Marta tiene solo lectura en todo');
  // Quitar la solo lectura a Marta en Calificación: deja de verlo
  const k = PR.usuarioDe(R, marta.cuenta).clave;
  R = await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave: k, lectura: ['requisitos', 'vv', 'planificacion'] }));
  assert.equal(PR.accesoModulo(R, marta.cuenta, 'calificacion'), 'no');
  assert.deepEqual(PR.modulosVisibles(R, marta.cuenta).map(m => m.id), ['requisitos', 'vv', 'planificacion']);
  assert.match(R.registro.at(-1).detalle, /sin acceso a Calificación/);
  // Una cuenta que no está en el registro no ve nada; sin registro (proyecto antiguo), todo en lectura
  assert.equal(PR.accesoModulo(R, 'DEMO\\nadie', 'requisitos'), 'no');
  assert.equal(PR.accesoModulo(null, 'DEMO\\nadie', 'requisitos'), 'lectura');
  // La solo lectura de un módulo la concede su administrador (M. Castillo administra V&V, no Calificación)
  await assert.rejects(PR.modificarRegistro(io, P, castillo, R => PR.guardarUsuario(R, castillo.cuenta, { clave: k, lectura: ['requisitos', 'vv', 'planificacion', 'calificacion'] })), /solo lectura de Calificación/);
  assert.equal(PR.exigirAcceso(R, marta.cuenta, 'calificacion'), false);
  assert.equal(PR.exigirAcceso(R, marta.cuenta, 'vv'), true);
});

test('CSV de usuarios: exportar, analizar con errores por línea, añadir, cambiar y sustituir', async () => {
  const io = await demo(); let R = await registro(io);
  const csv = PR.usuariosACsv(R), cab = csv.split('\n')[0];
  assert.equal(cab, 'cuenta;nombre;superusuario;requisitos;vv;planificacion;calificacion;roadmap;configuracion;cuadro;funciones_vv;funciones_configuracion');
  // Volver a cargar lo exportado no cambia nada
  assert.ok(PR.analizarCsvUsuarios(R, ana.cuenta, csv).filas.every(f => f.accion === 'igual'), 'exportar e importar es estable');
  const nuevo = [cab,
    'DEMO\\pablo;Pablo Ortiz;;Técnico;lectura;;rev|lectura;;;;;',
    'DEMO\\luis;Luis Gómez;;admin|tec;tec;;;;;;resp;',
    ';Piloto externo;;;;;;;;;Piloto;',
    'DEMO\\mal;Mal;;jefe;;;;;;;;',
    ';;;;;;;;;;;'].join('\n');
  const a = PR.analizarCsvUsuarios(R, ana.cuenta, nuevo);
  assert.deepEqual(a.filas.map(f => [f.linea, f.accion]), [[2, 'alta'], [3, 'cambio'], [4, 'alta'], [5, 'error']]);
  assert.match(a.filas[3].errores.join(), /rol desconocido «jefe»/);
  // Con errores no se aplica nada
  await assert.rejects(PR.modificarRegistro(io, P, ana, R => PR.aplicarCsvUsuarios(R, ana.cuenta, nuevo)), /línea 5/);
  const ok = nuevo.split('\n').filter(l => !l.includes('DEMO\\mal')).join('\n');
  R = await PR.modificarRegistro(io, P, ana, R => PR.aplicarCsvUsuarios(R, ana.cuenta, ok));
  assert.deepEqual(PR.rolesEn(R, 'DEMO\\pablo', 'requisitos'), ['autor']);
  assert.equal(PR.accesoModulo(R, 'DEMO\\pablo', 'vv'), 'lectura');
  assert.equal(PR.accesoModulo(R, 'DEMO\\pablo', 'planificacion'), 'no');
  assert.deepEqual(PR.rolesEn(R, 'DEMO\\pablo', 'calificacion'), ['rev']);
  assert.deepEqual(PR.rolesEn(R, luis.cuenta, 'requisitos').sort(), ['admin', 'autor']);
  const piloto = Object.values(R.usuarios).find(u => u.nombre === 'Piloto externo');
  assert.equal(piloto.acceso, false); assert.ok(piloto.vv.length === 1);
  assert.match(R.registro.at(-1).detalle, /\(CSV\)/);
  // Sustituir: solo el superusuario; da de baja a quien no está (nunca a sí mismo)
  const solo = [cab, 'DEMO\\pablo;Pablo Ortiz;;tec;;;;;'].join('\n');
  assert.deepEqual(PR.analizarCsvUsuarios(R, luis.cuenta, solo, { modo: 'sustituir' }).errores, ['Solo un superusuario sustituye la lista de usuarios']);
  const s = PR.analizarCsvUsuarios(R, ana.cuenta, solo, { modo: 'sustituir' });
  assert.ok(s.bajas.length >= 5 && !s.bajas.includes(PR.usuarioDe(R, ana.cuenta).clave));
  R = await PR.modificarRegistro(io, P, ana, R => PR.aplicarCsvUsuarios(R, ana.cuenta, solo, { modo: 'sustituir' }));
  assert.equal(PR.usuarioDe(R, luis.cuenta).activo, false); assert.equal(PR.usuarioDe(R, ana.cuenta).activo, true);
  // Un administrador de módulo solo carga los roles de su módulo
  const ajeno = [cab, 'DEMO\\pablo;Pablo Ortiz;;tec;;;admin;;'].join('\n');
  R = await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave: PR.usuarioDe(R, luis.cuenta).clave, activo: true }));
  assert.match(PR.analizarCsvUsuarios(R, luis.cuenta, ajeno).filas[0].errores.join(), /Calificación/);
});
