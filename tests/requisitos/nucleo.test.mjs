// Pruebas del núcleo: modelo, roles, decisiones, sincronización entre varios clientes, conflictos,
// desconexión, idempotencia, registro encadenado y restauración. Ejecutar: node --test tests/requisitos/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import { Sincronizador, LocalMemoria, FICHERO } from '../../app/modulos/requisitos/js/sync.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const CARPETA = '//servidor/requisitos';
const ID = n => ({ cuenta: `DOM\\${n}`, usuario: n, dominio: 'DOM', equipo: `PC-${n}`, fuente: 'prueba' });

async function entorno() {
  const kv = new KvMemoria();
  const cliente = async (n, opts = {}) => {
    const io = new IoSimulado(kv, { ident: ID(n), ...opts });
    const s = new Sincronizador({ io, local: new LocalMemoria(), ident: ID(n), carpeta: CARPETA, sondeo: 1e9 });
    s.programar = () => {};             // en las pruebas se publica a mano
    await s.iniciar(); return s;
  };
  const ana = await cliente('ana');
  await ana.crearAlmacen({ nombre: 'Piloto', codigo: 'PIL', nombreUsuario: 'Ana' });
  await ana.usuario('DOM\\luis', { nombre: 'Luis', roles: ['autor', 'validador'], activo: true });
  await ana.usuario('DOM\\eva', { nombre: 'Eva', roles: ['autoridad'], activo: true });
  await ana.usuario('DOM\\ana', { nombre: 'Ana', roles: ['admin', 'autor'], activo: true });
  const sis = M.sistemaNuevo({ codigo: 'UAV', nombre: 'UAV completo' });
  const sub = M.sistemaNuevo({ codigo: 'COM', nombre: 'Comunicaciones', padre: sis.uid });
  await ana.guardar('sistemas', sis); await ana.guardar('sistemas', sub);
  assert.equal((await ana.publicar()).aplicadas, 5);
  const luis = await cliente('luis'), eva = await cliente('eva');
  return { kv, cliente, ana, luis, eva, sis, sub };
}
const nuevoReq = (s, sis, extra = {}) => M.requisitoNuevo(s.vista, { sistema: sis.uid, nivel: 'L0', cuenta: s.ident.cuenta, titulo: 'Autonomía', texto: 'The UAV shall fly ≥ 45 min.', tipo: 'PRE', ...extra });

test('crear almacén: administrador inicial, registro íntegro, revisión 1', async () => {
  const kv = new KvMemoria(); const io = new IoSimulado(kv, { ident: ID('ana') });
  const s = new Sincronizador({ io, local: new LocalMemoria(), ident: ID('ana'), carpeta: CARPETA }); s.programar = () => {};
  await s.iniciar(); assert.equal(s.estado.fase, 'sin-almacen');
  await s.crearAlmacen({ nombre: 'P', codigo: 'P' });
  assert.equal(s.oficial.revision, 1); assert.deepEqual(s.oficial.usuarios['DOM\\ana'].roles, ['admin', 'autor']);
  assert.equal((await M.verificarRegistro(s.oficial)).ok, true);
  await assert.rejects(s.crearAlmacen({ nombre: 'P' }), /Ya existe/);
});

test('flujo de estados con roles: proponer, revisar, aceptar, aprobar; editar devuelve a En progreso', async () => {
  const { ana, luis, eva, sis } = await entorno();
  const r = nuevoReq(ana, sis); await ana.guardar('requisitos', r); await ana.publicar();
  const t = (s, a) => M.transicionesPosibles(s.vista, s.vista.requisitos[r.uid], s.ident.cuenta).find(x => x.a === a);
  await ana.decidir(ana.vista.requisitos[r.uid], t(ana, 'Propuesto'), ''); await ana.publicar();
  await luis.refrescar(); await luis.decidir(luis.vista.requisitos[r.uid], t(luis, 'En revisión'), ''); await luis.publicar();
  await luis.decidir(luis.vista.requisitos[r.uid], t(luis, 'Aceptado'), 'Correcto'); await luis.publicar();
  await eva.refrescar(); assert.equal(t(eva, 'Aprobado').motivo, null);
  await eva.decidir(eva.vista.requisitos[r.uid], t(eva, 'Aprobado'), 'Aprobado en CCB'); await eva.publicar();
  assert.equal(eva.oficial.requisitos[r.uid].estado, 'Aprobado');
  const dec = eva.oficial.registro.filter(e => e.tipo === 'decision');
  assert.deepEqual(dec.map(e => [e.estadoA, e.cuenta, e.rol, e.rev]), [['Propuesto', 'DOM\\ana', 'autor', 1], ['En revisión', 'DOM\\luis', 'validador', 1], ['Aceptado', 'DOM\\luis', 'validador', 1], ['Aprobado', 'DOM\\eva', 'autoridad', 1]]);
  // Editar el contenido de un aprobado: nueva revisión y vuelta a En progreso; la versión anterior queda en revisiones.
  await ana.refrescar(); await ana.guardar('requisitos', { ...ana.vista.requisitos[r.uid], texto: 'The UAV shall fly ≥ 50 min.' }); await ana.publicar();
  const x = ana.oficial.requisitos[r.uid];
  assert.equal(x.rev, 2); assert.equal(x.estado, 'En progreso');
  assert.equal(ana.oficial.revisiones[`${r.uid}@1`].datos.texto, 'The UAV shall fly ≥ 45 min.');
  assert.equal((await M.verificarRegistro(ana.oficial)).ok, true);
});

test('separación de funciones y permisos', async () => {
  const { ana, luis, eva, sis } = await entorno();
  const r = nuevoReq(luis, sis); await luis.guardar('requisitos', r); await luis.publicar();
  await luis.decidir(luis.vista.requisitos[r.uid], { de: 'En progreso', a: 'Propuesto', rol: 'autor' }, ''); await luis.publicar();
  await luis.decidir(luis.vista.requisitos[r.uid], { de: 'Propuesto', a: 'En revisión', rol: 'validador' }, ''); await luis.publicar();
  const t = M.transicionesPosibles(luis.vista, luis.vista.requisitos[r.uid], 'DOM\\luis').find(x => x.a === 'Aceptado');
  assert.match(t.motivo, /Separación de funciones/);
  await luis.decidir(luis.vista.requisitos[r.uid], t, ''); const p = await luis.publicar();
  assert.equal(p.conflictos, 1); assert.match(luis.conflictos[0].motivo, /Separación/);
  // Eva (solo autoridad) no puede guardar requisitos
  await eva.refrescar(); await eva.guardar('requisitos', nuevoReq(eva, sis)); await eva.publicar();
  assert.match(eva.conflictos[0].motivo, /rol de técnico/);
});

test('ediciones simultáneas: campos distintos se combinan; mismos campos → conflicto visible y resolución', async () => {
  const { ana, luis, sis } = await entorno();
  const r = nuevoReq(ana, sis); await ana.guardar('requisitos', r); await ana.publicar(); await luis.refrescar();
  await ana.guardar('requisitos', { ...ana.vista.requisitos[r.uid], titulo: 'Autonomía de misión' });
  await luis.guardar('requisitos', { ...luis.vista.requisitos[r.uid], justificacion: 'Necesidad N-01' });
  await ana.publicar(); const p = await luis.publicar();
  assert.equal(p.conflictos, 0); assert.match(p.avisos[0], /combinaron/);
  const x = luis.oficial.requisitos[r.uid];
  assert.equal(x.titulo, 'Autonomía de misión'); assert.equal(x.justificacion, 'Necesidad N-01'); assert.equal(x.rev, 3);
  // mismo campo
  await ana.refrescar();
  await ana.guardar('requisitos', { ...ana.vista.requisitos[r.uid], texto: 'A: ≥ 50 min' });
  await luis.guardar('requisitos', { ...luis.vista.requisitos[r.uid], texto: 'L: ≥ 55 min' });
  await ana.publicar(); const q = await luis.publicar();
  assert.equal(q.conflictos, 1); assert.equal(luis.estado.fase, 'conflictos');
  const c = luis.pendientes.find(o => o.conflicto);
  assert.deepEqual(c.conflicto.campos, ['texto']); assert.equal(c.conflicto.red.texto, 'A: ≥ 50 min'); assert.equal(c.conflicto.mia.texto, 'L: ≥ 55 min');
  assert.equal(luis.oficial.requisitos[r.uid].texto, 'A: ≥ 50 min', 'la versión de red no se sobrescribe');
  await luis.resolver(c.id, { texto: 'Acordado: ≥ 52 min' }); await luis.publicar();
  assert.equal(luis.oficial.requisitos[r.uid].texto, 'Acordado: ≥ 52 min'); assert.equal(luis.estado.fase, 'sincronizado');
});

test('sin conexión: los pendientes se conservan y se publican al volver, sin duplicar', async () => {
  const { luis, sis } = await entorno();
  luis.io.caida = true;
  const r = nuevoReq(luis, sis); await luis.guardar('requisitos', r);
  await luis.guardar('requisitos', { ...luis.vista.requisitos[r.uid], titulo: 'Editado sin red' });
  assert.equal(luis.pendientes.length, 1, 'dos ediciones del mismo requisito se funden');
  const p = await luis.publicar(); assert.equal(p.publicado, false); assert.equal(luis.estado.fase, 'sin-conexion');
  assert.equal(luis.vista.requisitos[r.uid].titulo, 'Editado sin red', 'se sigue trabajando en local');
  luis.io.caida = false; const rev = (await luis.publicar()).revision;
  assert.equal(luis.oficial.requisitos[r.uid].titulo, 'Editado sin red'); assert.equal(luis.pendientes.length, 0);
  assert.equal(luis.oficial.revision, rev);
});

test('idempotencia: si la publicación llega pero la respuesta se pierde, el reintento no duplica', async () => {
  const { luis, sis } = await entorno();
  const orig = luis.io.publicar.bind(luis.io);
  luis.io.publicar = async (...a) => { await orig(...a); throw new Error('Se perdió la conexión'); };
  const r = nuevoReq(luis, sis); await luis.guardar('requisitos', r);
  await luis.decidir({ ...r, ver: 1 }, { de: 'En progreso', a: 'Propuesto', rol: 'autor' }, '');
  const a = await luis.publicar(); assert.equal(a.publicado, false); assert.equal(luis.pendientes.length, 2);
  luis.io.publicar = orig;
  await luis.refrescar(); assert.equal(luis.pendientes.length, 0, 'las operaciones ya aplicadas salen de la cola');
  const dec = luis.oficial.registro.filter(e => e.tipo === 'decision' && e.requisito === r.uid);
  assert.equal(dec.length, 1); assert.equal(Object.values(luis.oficial.requisitos).filter(x => x.titulo === r.titulo).length, 1);
});

test('decisión sin conexión: se comprueba el rol vigente y la revisión al sincronizar', async () => {
  const { ana, luis, sis } = await entorno();
  const r = nuevoReq(ana, sis); await ana.guardar('requisitos', r); await ana.publicar();
  await ana.decidir(ana.vista.requisitos[r.uid], { de: 'En progreso', a: 'Propuesto', rol: 'autor' }, ''); await ana.publicar();
  await luis.refrescar(); luis.io.caida = true;
  await luis.decidir(luis.vista.requisitos[r.uid], { de: 'Propuesto', a: 'En revisión', rol: 'validador' }, '');
  await ana.usuario('DOM\\luis', { nombre: 'Luis', roles: ['autor'], activo: true }); await ana.publicar();   // le quitan el rol
  luis.io.caida = false; const p = await luis.publicar();
  assert.equal(p.conflictos, 1); assert.match(luis.conflictos[0].motivo, /ya no tiene el rol/);
  // revisión cambiada
  await ana.usuario('DOM\\luis', { nombre: 'Luis', roles: ['autor', 'validador'], activo: true }); await ana.publicar();
  await luis.descartar(luis.pendientes[0].id); await luis.refrescar();
  await luis.decidir(luis.vista.requisitos[r.uid], { de: 'Propuesto', a: 'En revisión', rol: 'validador' }, '');
  await ana.guardar('requisitos', { ...ana.vista.requisitos[r.uid], texto: 'cambio' }); await ana.publicar();
  const q = await luis.publicar(); assert.equal(q.conflictos, 1); assert.match(luis.conflictos[0].motivo, /revisión 1 y el requisito ya está en la revisión 2|ya no está en «Propuesto»/);
});

test('derivar a varios destinos: identidad nueva, enlace al origen, «Pendiente de validar», planes VV copiados', async () => {
  const { ana, luis, sis, sub } = await entorno();
  const r = nuevoReq(ana, sis); await ana.guardar('requisitos', r);
  await ana.guardar('planesVV', M.planNuevo({ requisito: r.uid, cuenta: 'DOM\\ana', metodo: 'T', moc: 6, fase: 'Cualificación', estrategia: 'Vuelo de 50 min' }));
  await ana.publicar();
  const out = M.derivar(ana.vista, r.uid, [{ sistema: sub.uid, nivel: 'L1', padre: r.uid }, { sistema: sub.uid, nivel: 'L2' }], 'DOM\\ana');
  for (const [col, xs] of Object.entries(out)) for (const x of xs) await ana.guardar(col, x);
  await ana.publicar();
  const d = Object.values(ana.oficial.requisitos).filter(x => x.origen?.uid === r.uid);
  assert.equal(d.length, 2); assert.deepEqual(d.map(x => x.id).sort(), ['COM-L1-001', 'COM-L2-001']);
  assert.ok(d.every(x => x.estado === 'Pendiente de validar' && x.pendienteRevision && x.texto === r.texto && x.uid !== r.uid));
  assert.equal(Object.values(ana.oficial.relaciones).filter(l => l.tipo === 'derivado' && l.a === r.uid).length, 2);
  assert.equal(Object.values(ana.oficial.planesVV).filter(p => d.some(x => x.uid === p.requisito) && p.moc === 6).length, 2);
  await luis.refrescar(); await luis.decidir(luis.vista.requisitos[d[0].uid], { de: 'Pendiente de validar', a: 'En progreso', rol: 'validador' }, 'Derivación correcta'); await luis.publicar();
  assert.equal(luis.oficial.requisitos[d[0].uid].estado, 'En progreso'); assert.equal(luis.oficial.requisitos[d[0].uid].pendienteRevision, false);
});

test('identificadores creados a la vez sin conexión: el segundo se renumera', async () => {
  const { ana, luis, sis } = await entorno();
  const a = nuevoReq(ana, sis), b = nuevoReq(luis, sis);
  assert.equal(a.id, b.id);
  await ana.guardar('requisitos', a); await luis.guardar('requisitos', b);
  await ana.publicar(); const p = await luis.publicar();
  assert.match(p.avisos[0], /ya existía/); assert.equal(luis.oficial.requisitos[b.uid].id, 'UAV-L0-002');
});

test('cambios fuera de la aplicación: el registro encadenado los detecta', async () => {
  const { kv, ana } = await entorno();
  const k = CARPETA + '/' + FICHERO, f = await kv.get(k), d = JSON.parse(f.texto);
  d.usuarios['DOM\\eva'].roles.push('admin');                              // alguien se da permisos editando el JSON
  const v = await M.verificarRegistro(d); assert.equal(v.ok, false); assert.match(v.problemas.join(' '), /roles de DOM\\eva/);
  const d2 = JSON.parse(f.texto); d2.registro[1].roles = ['admin'];          // o retoca el registro
  assert.match((await M.verificarRegistro(d2)).problemas.join(' '), /se ha modificado/);
  assert.equal((await M.verificarRegistro(ana.oficial)).ok, true);
});

test('copias y restauración: la revisión avanza y el registro se conserva', async () => {
  const { ana, sis } = await entorno();
  const r = nuevoReq(ana, sis); await ana.guardar('requisitos', r); await ana.publicar();
  const revCon = ana.oficial.revision;
  await ana.guardar('requisitos', { ...ana.vista.requisitos[r.uid], titulo: 'Cambio que hay que deshacer' }); await ana.publicar();
  const copias = await ana.listarCopias(); const c = copias.find(x => x.n.endsWith(`r${String(revCon).padStart(7, '0')}.json`));
  assert.ok(c, 'existe la copia de la revisión anterior');
  await ana.restaurar(c.ruta);
  assert.equal(ana.oficial.requisitos[r.uid].titulo, 'Autonomía'); assert.equal(ana.oficial.revision, revCon + 2);
  assert.equal(ana.oficial.registro.at(-1).tipo, 'restauracion'); assert.equal((await M.verificarRegistro(ana.oficial)).ok, true);
});

test('tres equipos publicando a la vez: ninguna escritura perdida', async () => {
  const { cliente, ana, luis, sis } = await entorno();
  await ana.usuario('DOM\\ines', { nombre: 'Inés', roles: ['autor'], activo: true }); await ana.publicar();
  const ines = await cliente('ines', { latencia: 1 }); await luis.refrescar();
  luis.io.latencia = 1; ana.io.latencia = 1;
  const trabajo = async (s, n) => { for (let i = 0; i < n; i++) { await s.guardar('requisitos', nuevoReq(s, sis, { titulo: `${s.ident.usuario} ${i}` })); await s.publicar(); } };
  await Promise.all([trabajo(ana, 8), trabajo(luis, 8), trabajo(ines, 8)]);
  for (const s of [ana, luis, ines]) { while (s.pendientes.length) { await new Promise(r => setTimeout(r, 5)); await s.publicar(); } }
  await ana.refrescar();
  const titulos = Object.values(ana.oficial.requisitos).map(r => r.titulo);
  assert.equal(titulos.length, 24); assert.equal(new Set(Object.values(ana.oficial.requisitos).map(r => r.id)).size, 24, 'ids únicos');
  assert.equal((await M.verificarRegistro(ana.oficial)).ok, true);
});

test('bloqueo caducado (reloj del servidor) se recupera', async () => {
  let t = 1_000_000; const kv = new KvMemoria(); const reloj = () => t;
  const a = new IoSimulado(kv, { reloj }), b = new IoSimulado(kv, { reloj });
  const x = await a.bloquear('d', 'l', 'A', 'PC1', 30000); assert.ok(x.obtenido);
  assert.equal((await b.bloquear('d', 'l', 'B', 'PC2', 30000)).obtenido, false);
  t += 31000; const y = await b.bloquear('d', 'l', 'B', 'PC2', 30000); assert.ok(y.obtenido); assert.equal(y.roto.cuenta, 'A');
  assert.equal(await a.liberar('d', 'l', x.token), false, 'el antiguo titular ya no libera');
});

test('validaciones del modelo', async () => {
  const { ana, sis, sub } = await entorno();
  const r0 = nuevoReq(ana, sis, { tipo: '' }), r1 = nuevoReq(ana, sub, { nivel: 'L1', padre: null, tipo: 'XXX' });
  await ana.guardar('requisitos', r0); await ana.guardar('requisitos', r1);
  const v = M.validar(ana.vista).map(x => `${x.id}: ${x.msg}`).join('\n');
  assert.match(v, /Falta el tipo/); assert.match(v, /Tipo desconocido: XXX/); assert.match(v, /L1 sin padre/); assert.match(v, /Sin plan VV/);
  assert.equal(M.TIPOS_DEF.length, 13); assert.equal(M.MOC.length, 10); assert.equal(M.MOC[8].nombre, 'Simulación');
});
