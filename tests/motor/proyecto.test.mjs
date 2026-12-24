// Proyecto común: subcarpetas, registro de usuarios (superusuario, gestores por módulo, sin acceso), buzón.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as PR from '../../app/motor/proyecto.js';
import * as MEN from '../../app/motor/mensajes.js';
import * as ENL from '../../app/motor/enlaces.js';
import * as MOD from '../../app/motor/modulos.js';
import * as RQP from '../../app/modulos/requisitos/js/publico.js';
import * as VVP from '../../app/modulos/vv/js/publico.js';
const V = { ...MEN, ...ENL, ...RQP, ...VVP };
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1';
const [ana, luis, eva, castillo, prieto, ferrer, marta] = PR.DEMO_USUARIOS;
async function demo() { const kv = new KvMemoria(), io = new IoSimulado(kv); await PR.asegurarDemo(io, P, { cualquiera: true }); return { io, kv }; }
const cambiar = (io, quien, datos) => PR.modificarRegistro(io, P, quien, R => PR.guardarUsuario(R, quien.cuenta, datos));

test('estructura: requisitos, usuarios, vv, mensajes y enlaces en subcarpetas del proyecto', async () => {
  const { io, kv } = await demo();
  assert.equal(await V.carpetaAlmacen(io, P), P + '/requisitos');
  assert.ok(await io.leer(P + '/requisitos/requisitos.json'));
  assert.ok(await io.leer(P + '/usuarios/usuarios.json'));
  assert.ok(!(await io.leer(P + '/requisitos.json')));
  const doc = await V.leerOficial(io, P); assert.equal(doc.proyecto.codigo, 'UAV-X1');
  await V.escribirResumen(io, P, { ensayos: [] }); await V.enviarMensaje(io, P, { tipo: 'nota', texto: 'x' });
  const dirs = new Set((await kv.keys(P + '/')).map(k => k.slice(P.length + 1).split('/')[0]));
  assert.deepEqual([...dirs].sort(), ['costes', 'mensajes', 'proyecto.json', 'requisitos', 'roadmap', 'usuarios', 'vv']);
});

test('almacén antiguo con requisitos.json en la raíz: se sigue abriendo donde está', async () => {
  const io = new IoSimulado(new KvMemoria());
  await io.escribir(P + '/requisitos.json', JSON.stringify({ formato: M.FORMATO, esquema: 1, revision: 3, proyecto: { codigo: 'X' } }));
  assert.equal(await V.carpetaAlmacen(io, P), P);
  assert.equal((await V.leerOficial(io, P)).revision, 3);
});

test('registro de ejemplo: íntegro, roles estándar por módulo, funciones de V&V, superusuario y personas sin acceso', async () => {
  const { io } = await demo(); const R = await PR.leerRegistro(io, P);
  assert.ok((await PR.verificarRegistro(R)).ok);
  assert.ok(R.vvAdoptado);
  assert.deepEqual(PR.rolesReq(R, ana.cuenta).sort(), Object.keys(M.ROLES).sort(), 'el superusuario tiene todos los roles de Requisitos');
  assert.deepEqual(PR.rolesVV(R, ana.cuenta), ['admin', 'resp', 'tec', 'rev'], 'y los cuatro roles de V&V');
  assert.ok(R.rolesEstandar);
  assert.deepEqual(PR.rolesReq(R, 'demo\\LUIS'), ['autor', 'validador'], 'la cuenta no distingue mayúsculas');
  assert.deepEqual(PR.rolesVV(R, castillo.cuenta), ['admin', 'resp']); assert.deepEqual(PR.funcionesDe(R, PR.usuarioDe(R, castillo.cuenta), 'vv'), ['chief']);
  assert.deepEqual(PR.rolesReq(R, marta.cuenta), []); assert.deepEqual(PR.rolesVV(R, marta.cuenta), []);
  const soler = Object.values(R.usuarios).find(u => u.nombre === 'P. Soler');
  assert.equal(soler.acceso, false); assert.deepEqual(soler.vv, ['pil']);
  assert.deepEqual(PR.personasVV(R).chief, ['M. Castillo']);
  assert.ok(PR.personasVV(R).ing.includes('Luis Gómez'));
});

test('gestores: el administrador de cada módulo solo toca ese módulo (roles y funciones), el superusuario todo', async () => {
  const { io } = await demo(); const R0 = await PR.leerRegistro(io, P), clave = c => PR.usuarioDe(R0, c.cuenta).clave;
  await assert.rejects(cambiar(io, castillo, { clave: clave(marta), req: ['autor'] }), /administrador de Requisitos/);
  await assert.rejects(cambiar(io, luis, { clave: clave(marta), vv: ['ing'] }), /administrador de V&V/);
  await assert.rejects(cambiar(io, luis, { clave: clave(marta), vvr: ['tec'] }), /administrador de V&V/);
  await assert.rejects(cambiar(io, castillo, { clave: clave(marta), nombre: 'Otra' }), /superusuario/);
  await assert.rejects(cambiar(io, marta, { clave: clave(marta), vv: ['ing'] }), /Solo un superusuario/);
  let R = await cambiar(io, castillo, { clave: clave(marta), vv: ['ing'], vvr: ['tec', 'no-existe'] });
  assert.deepEqual(PR.rolesVV(R, marta.cuenta), ['tec']); assert.deepEqual(PR.funcionesDe(R, PR.usuarioDe(R, marta.cuenta), 'vv'), ['ing']); assert.deepEqual(PR.rolesReq(R, marta.cuenta), []);
  R = await cambiar(io, ana, { clave: clave(marta), req: ['autor'], super: true });
  assert.ok(PR.esSuper(R, marta.cuenta));
  R = await cambiar(io, castillo, { nombre: 'Piloto Nuevo', acceso: false, vv: ['pil'] });
  assert.equal(Object.values(R.usuarios).find(u => u.nombre === 'Piloto Nuevo').acceso, false);
  assert.ok((await PR.verificarRegistro(R)).ok); assert.equal(R.revision, 4);
});

test('reglas: nombres y cuentas únicos, siempre un superusuario, sin acceso no es superusuario', async () => {
  const { io } = await demo(); const R0 = await PR.leerRegistro(io, P), clave = c => PR.usuarioDe(R0, c.cuenta).clave;
  await assert.rejects(cambiar(io, ana, { nombre: 'm. castillo', acceso: false }), /nombres identifican/);
  await assert.rejects(cambiar(io, ana, { nombre: 'Otro', cuenta: 'DEMO\\luis' }), /ya es de Luis/);
  await assert.rejects(cambiar(io, ana, { nombre: 'Sin dominio', cuenta: 'pepe' }), /DOMINIO/);
  await assert.rejects(cambiar(io, ana, { clave: clave(ana), super: false }), /al menos un superusuario/);
  await assert.rejects(cambiar(io, ana, { clave: clave(luis), super: true, acceso: false }), /necesita acceso/);
  const R = await PR.leerRegistro(io, P); assert.equal(R.revision, 1, 'nada de lo anterior se ha publicado');
});

test('crear registro desde un almacén: sus usuarios pasan con sus roles y el creador es superusuario', async () => {
  const io = new IoSimulado(new KvMemoria());
  const semilla = { modulo: 'requisitos', usuarios: [{ cuenta: 'D\\a', nombre: 'A', roles: ['admin', 'autor'], activo: true }, { cuenta: 'D\\b', nombre: 'B', roles: ['validador', 'no-existe'], activo: true }] };
  const R = await PR.crearRegistro(io, P, { cuenta: 'D\\a', equipo: 'PC' }, { proyecto: { codigo: 'X', nombre: 'X' }, semilla });
  assert.ok(PR.esSuper(R, 'D\\a')); assert.deepEqual(PR.rolesReq(R, 'D\\b'), ['validador']);
  await assert.rejects(PR.crearRegistro(io, P, { cuenta: 'D\\b' }, { semilla }), /ya tiene registro/);
  // adopción de los roles de V&V por nombre; las personas que faltan entran sin acceso
  const R2 = await PR.modificarRegistro(io, P, { cuenta: 'D\\a' }, R => PR.adoptarRolesVV(R, 'D\\a', [{ id: 'chief', nombre: 'Chief Engineer', personas: ['B'] }, { id: 'pil', nombre: 'Piloto', personas: ['Piloto Uno'] }]));
  assert.ok(R2.vvAdoptado); assert.deepEqual(PR.funcionesDe(R2, PR.usuarioDe(R2, 'D\\b'), 'vv'), ['chief']); assert.deepEqual(PR.rolesVV(R2, 'D\\b'), [], 'las funciones no dan roles en un registro con roles estándar');
  const p1 = Object.values(R2.usuarios).find(u => u.nombre === 'Piloto Uno'); assert.equal(p1.acceso, false); assert.deepEqual(p1.vv, ['pil']);
  assert.ok((await PR.verificarRegistro(R2)).ok);
});

test('el registro alterado fuera de la aplicación se detecta', async () => {
  const { io } = await demo(); const R = await PR.leerRegistro(io, P);
  Object.values(R.usuarios).find(u => u.nombre === 'Marta Sanz').req = ['admin'];
  const v = await PR.verificarRegistro(R); assert.equal(v.ok, false); assert.match(v.problemas.join(), /Marta Sanz/);
});

test('roles de Requisitos desde el registro: el almacén aplica los permisos del registro', async () => {
  const { io } = await demo(); const R = await PR.leerRegistro(io, P), doc = await V.leerOficial(io, P);
  try {
    M.fijarRoles(c => PR.rolesReq(R, c));
    const r = Object.values(doc.requisitos)[0];
    const deMarta = M.op('guardar', { col: 'requisitos', uid: r.uid, base: r, datos: { ...r, titulo: 'x' } }, marta);
    assert.equal(M.aplicar(doc, [deMarta]).conflictos.length, 1, 'sin rol en Requisitos: solo lectura');
    const deLuis = M.op('guardar', { col: 'requisitos', uid: r.uid, base: r, datos: { ...r, titulo: 'x' } }, luis);
    assert.equal(M.aplicar(doc, [deLuis]).aplicadas.length, 1);
    assert.match(M.aplicar(doc, [M.op('usuario', { objetivo: 'D\\x', roles: ['autor'] }, ana)]).conflictos[0].motivo, /registro del proyecto/);
  } finally { M.fijarRoles(null); }
});

test('buzón: comentarios en el hilo, actividad y pendientes por módulo', async () => {
  const { io } = await demo();
  const pet = await V.enviarMensaje(io, P, { tipo: 'peticion', requisito: 'r1', texto: 'Ensayo', por: 'Luis', cuenta: luis.cuenta });
  const cam = await V.enviarMensaje(io, P, { tipo: 'cambio', requisito: 'r1', texto: 'Cambia', por: 'L. Prieto', cuenta: prieto.cuenta });
  await V.comentar(io, P, pet.uid, { texto: 'Lo vemos el lunes', por: 'Marta Sanz', cuenta: marta.cuenta, perfil: 'vv' });
  await V.responder(io, P, cam.uid, { estado: 'aceptada', por: 'Luis', cuenta: luis.cuenta });
  const ms = await V.leerMensajes(io, P), p = ms.find(m => m.uid === pet.uid), c = ms.find(m => m.uid === cam.uid);
  assert.equal(ms.length, 2, 'los comentarios y respuestas no son hilos nuevos');
  assert.equal(p.comentarios.length, 1); assert.equal(V.actividad(p).por, 'Marta Sanz');
  assert.ok(V.pendienteDe(p, 'vv')); assert.ok(!V.pendienteDe(p, 'requisitos')); assert.ok(!V.pendienteDe(c, 'requisitos'));
});

test('novedades por módulo: lo de un módulo avisa a todo el otro hasta que alguien lo lee, responde o comenta', async () => {
  const { io } = await demo();
  const m = await V.enviarMensaje(io, P, { tipo: 'cambio', de: 'vv', requisito: 'r1', texto: 'Cambia', por: 'L. Prieto', cuenta: prieto.cuenta, rol: true });
  let x = (await V.leerMensajes(io, P))[0];
  assert.ok(V.novedadPara(x, 'requisitos')); assert.ok(!V.novedadPara(x, 'vv'), 'no es novedad para quien lo envía');
  // un comentario de alguien sin rol en Requisitos no lo da por atendido
  await new Promise(r => setTimeout(r, 5));
  await V.comentar(io, P, m.uid, { texto: 'Lo miro', por: 'Marta Sanz', cuenta: marta.cuenta, perfil: 'requisitos', rol: false });
  x = (await V.leerMensajes(io, P))[0]; assert.ok(V.novedadPara(x, 'requisitos'));
  assert.ok(V.novedadPara(x, 'vv'), 'el comentario desde Requisitos avisa a V&V');
  // alguien de Requisitos lo marca como leído: deja de ser novedad para todo el módulo
  await new Promise(r => setTimeout(r, 5));
  await V.marcarLeido(io, P, m.uid, { perfil: 'requisitos', por: 'Luis Gómez', cuenta: luis.cuenta });
  x = (await V.leerMensajes(io, P))[0]; assert.ok(!V.novedadPara(x, 'requisitos')); assert.equal(V.leidoPor(x, 'requisitos').por, 'Luis Gómez');
  // V&V comenta: vuelve a ser novedad para Requisitos, y V&V queda atendido
  await new Promise(r => setTimeout(r, 5));
  await V.comentar(io, P, m.uid, { texto: 'Urge', por: 'L. Prieto', cuenta: prieto.cuenta, perfil: 'vv', rol: true });
  x = (await V.leerMensajes(io, P))[0]; assert.ok(V.novedadPara(x, 'requisitos')); assert.ok(!V.novedadPara(x, 'vv'));
  // responder desde Requisitos lo atiende
  await new Promise(r => setTimeout(r, 5));
  await V.responder(io, P, m.uid, { estado: 'aceptada', perfil: 'requisitos', rol: true, por: 'Luis Gómez', cuenta: luis.cuenta });
  x = (await V.leerMensajes(io, P))[0]; assert.ok(!V.novedadPara(x, 'requisitos')); assert.ok(V.novedadPara(x, 'vv'), 'la respuesta es novedad para V&V');
});

test('el proyecto gobierna: un proyecto nuevo nace con los roles de todos los módulos en su registro, sin nada que adoptar', async () => {
  const io = new IoSimulado(new KvMemoria());
  const inf = await PR.crearProyecto(io, 'red/NUEVO', ana, { nombre: 'Nuevo', codigo: 'NV' });
  const R = inf.registro;
  assert.equal(R.vvAdoptado, true); assert.deepEqual(PR.catalogoVV(R).map(r => r.id), PR.ROLES_VV_DEF.map(r => r.id));
  const R2 = await PR.modificarRegistro(io, 'red/NUEVO', ana, R => PR.guardarUsuario(R, ana.cuenta, { nombre: 'Pepe', cuenta: 'DEMO\\pepe', req: ['autor'], vv: ['ing'] }));
  assert.deepEqual(PR.rolesReq(R2, 'DEMO\\pepe'), ['autor']); assert.deepEqual(PR.personasVV(R2).ing, ['Pepe']);
});

test('proyecto nuevo: un módulo puede hacer preguntas (opcionesCrear); sin respuesta válida no se escribe nada', async () => {
  const m = { ...MOD.modulo('requisitos'), opcionesCrear: [{ clave: 'color', nombre: 'Color', ayuda: '', valores: [['r', 'Rojo'], ['v', 'Verde']] }] }, antes = MOD.modulo('requisitos');
  MOD.registrar(m);
  try {
    const kv = new KvMemoria(), io = new IoSimulado(kv), datos = { nombre: 'Nuevo', codigo: 'NV' };
    for (const opciones of [undefined, {}, { requisitos: { color: 'azul' } }]) await assert.rejects(PR.crearProyecto(io, 'red/N', ana, { ...datos, opciones }), /Elige Color de Requisitos/);
    assert.deepEqual(await kv.keys(''), []);
    await PR.crearProyecto(io, 'red/N', ana, { ...datos, opciones: { requisitos: { color: 'v', otra: 'x' }, vv: { y: 1 } } });
    assert.equal((await PR.leerFicha(io, 'red/N')).nombre, 'Nuevo');
    assert.deepEqual(PR.opcionesDeCrear({ requisitos: { color: 'v', otra: 'x' }, vv: { y: 1 } }), { requisitos: { color: 'v' } }, 'solo lo que declara cada módulo');
  } finally { MOD.registrar(antes); }
  assert.deepEqual(PR.opcionesDeCrear({ requisitos: { color: 'v' } }), {});
});

test('ficha del proyecto: la crea el proyecto nuevo, la cambia solo un superusuario y los proyectos antiguos la heredan', async () => {
  const io = new IoSimulado(new KvMemoria());
  const inf = await PR.crearProyecto(io, 'red/F', ana, { nombre: 'Nombre inicial', codigo: 'FI' });
  assert.equal(inf.nombre, 'Nombre inicial'); assert.equal((await PR.leerFicha(io, 'red/F')).revision, 1);
  await PR.modificarRegistro(io, 'red/F', ana, R => PR.guardarUsuario(R, ana.cuenta, { nombre: 'Luis', cuenta: luis.cuenta, req: ['admin'] }));
  await assert.rejects(PR.cambiarFicha(io, 'red/F', luis, { nombre: 'Otro' }), /superusuario/);
  const f = await PR.cambiarFicha(io, 'red/F', ana, { nombre: 'Nombre nuevo', codigo: 'fn2' });
  assert.equal(f.revision, 2); assert.equal((await PR.infoProyecto(io, 'red/F')).nombre, 'Nombre nuevo');
  // Proyecto anterior a la ficha: se hereda del registro
  const { io: io2 } = await demo(); await io2.kv.del(P + '/proyecto.json');
  const h = await PR.leerFicha(io2, P); assert.equal(h.heredada, 'registro'); assert.equal(h.codigo, 'UAV-X1');
  const g = await PR.cambiarFicha(io2, P, ana, { nombre: 'Renombrado' }); assert.equal(g.codigo, 'UAV-X1'); assert.equal(g.revision, 1);
  // Viaja en el paquete y, al reemplazar, sigue numerando
  const paq = await PR.exportarPaquete(io, 'red/F', ana); assert.ok(paq.ficheros.some(x => x.ruta === 'proyecto.json')); assert.equal(paq.proyecto.nombre, 'Nombre nuevo');
  await PR.importarPaquete(io, 'red/F', ana, paq, { reemplazar: true });
  assert.equal((await PR.leerFicha(io, 'red/F')).revision, 3);
});

test('roles estándar: un registro anterior los deduce de las funciones de V&V y un superusuario los normaliza', async () => {
  const { io } = await demo(); const R0 = await PR.leerRegistro(io, P), clave = c => PR.usuarioDe(R0, c.cuenta).clave;
  // registro como los de antes: sin roles estándar de V&V
  // (coherente: la cadena también sin ellos y vuelta a sellar, como la habría escrito una versión anterior)
  const l = await io.leer(P + '/usuarios/usuarios.json'), J = JSON.parse(l.texto); delete J.rolesEstandar; for (const u of Object.values(J.usuarios)) u.vvr = [];
  for (const e of J.registro) { if (e.datos) delete e.datos.vvr; delete e.hash; delete e.prev; } await PR.sellar(J);
  await io.escribir(P + '/usuarios/usuarios.json', JSON.stringify(J));
  let R = await PR.leerRegistro(io, P);
  assert.deepEqual(PR.rolesVV(R, castillo.cuenta).sort(), ['admin', 'resp']); assert.deepEqual(PR.rolesVV(R, luis.cuenta), ['tec']); assert.deepEqual(PR.rolesVV(R, ferrer.cuenta), []);
  assert.ok(PR.puedeGestionar(R, castillo.cuenta, 'vv'));
  await assert.rejects(PR.modificarRegistro(io, P, castillo, R => PR.normalizarRoles(R, castillo.cuenta)), /superusuario/);
  R = await PR.modificarRegistro(io, P, ana, R => PR.normalizarRoles(R, ana.cuenta));
  assert.ok(R.rolesEstandar); assert.deepEqual(PR.usuarioDe(R, castillo.cuenta).vvr.sort(), ['admin', 'resp']);
  assert.ok(R.registro.some(e => e.tipo === 'normalizacion'));
});

test('perfil profesional de Planificación: lo guarda quien gestiona sus roles, se normaliza y no lo cambia otro', async () => {
  const { io } = await demo();
  const R0 = await PR.leerRegistro(io, P);
  const kl = PR.usuarioDe(R0, luis.cuenta).clave;
  assert.equal(PR.usuarioDe(R0, luis.cuenta).planPerfil, '');
  const R1 = await cambiar(io, ana, { clave: kl, planPerfil: '  Ingeniero de sistemas ' });
  assert.equal(R1.usuarios[kl].planPerfil, 'Ingeniero de sistemas');
  assert.match(R1.registro.at(-1).detalle, /perfil de Planificación/);
  await assert.rejects(cambiar(io, castillo, { clave: kl, planPerfil: 'Otro' }), /Planificación/);
});
