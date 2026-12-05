// Contrato común de almacén (2.0.14): la misma batería contra el motor documento (modos operaciones y directo) y el
// motor colección. Compatibilidad: el modo directo escribe roadmap.json igual que guardar() de Roadmap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirAlmacen } from '../../app/motor/almacen/almacen.js';
import { crearSondeo } from '../../app/motor/sondeo.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { LocalMemoria } from '../../app/motor/almacen/documento.js';
import { FASES } from '../../app/motor/interfaz/estado.js';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import { Sincronizador } from '../../app/modulos/requisitos/js/sync.js';
import * as RM from '../../app/modulos/roadmap/js/publico.js';
import { fusionar3 } from '../../app/motor/almacen/fusion.js';

const P = 'red/X', ID = n => ({ cuenta: `DOM\\${n}`, usuario: n, dominio: 'DOM', equipo: `PC-${n}`, fuente: 'prueba' });
const MODELO = { aplicar: M.aplicar, sellar: M.sellar, migrarEsquema: M.migrarEsquema, documentoNuevo: M.documentoNuevo, op: M.op };
const UID = 'sis-1';
let marca = 1e12; const vivos = []; test.afterEach(() => { vivos.splice(0).forEach(a => a.parar()); });

/* Copia local del módulo en memoria (la PBS usa la del dashboard). */
const copiaMemoria = () => ({ v: null, leer() { return this.v && JSON.parse(JSON.stringify(this.v)); }, escribir(x) { this.v = JSON.parse(JSON.stringify(x)); } });

/* Cada motor: preparar la carpeta, abrir un almacén, poner «el valor» y leerlo. */
const MOTORES = {
  operaciones: {
    async preparar(kv) {
      const s = new Sincronizador({ io: new IoSimulado(kv, { ident: ID('ana') }), local: new LocalMemoria(), ident: ID('ana'), carpeta: P + '/requisitos' });
      s.programar = () => {}; await s.iniciar(); await s.crearAlmacen({ nombre: 'UAV', codigo: 'UAV' });
      await s.guardar('sistemas', { ...M.sistemaNuevo({ codigo: 'S1', nombre: 'v0' }), uid: UID }); await s.publicar();
    },
    opciones: { motor: 'documento', modo: 'operaciones', carpeta: P + '/requisitos', fichero: 'requisitos.json', modelo: MODELO },
    async poner(a, v) { const base = a.leer().sistemas[UID]; await a.cambiar(M.op('guardar', { col: 'sistemas', uid: UID, base: M.clone(base), datos: { ...M.clone(base), nombre: v } }, a.ident)); await a.sincronizar(); },
    valor: async a => a.leer()?.sistemas[UID]?.nombre,
  },
  directo: {
    async preparar(kv) { await RM.guardar(new IoSimulado(kv, { ident: ID('ana') }), P, ID('ana'), d => { d.escenario = { valor: 'v0' }; }); },
    opciones: { motor: 'documento', modo: 'directo', carpeta: P + '/roadmap', fichero: 'roadmap.json', vacio: RM.documentoVacio, copias: 50 },
    async poner(a, v) { await a.cambiar(d => { d.escenario = { valor: v }; }, { base: a.estado.revision }); },
    valor: async a => a.leer()?.escenario?.valor,
  },
  copia: {
    async preparar(kv) { await new IoSimulado(kv, { ident: ID('ana') }).escribir(P + '/pbs/pbs.json', JSON.stringify({ formato: 'prueba', revision: 1, dash: { valor: 'v0' } })); },
    opciones: { motor: 'documento', modo: 'copia', carpeta: P + '/pbs', fichero: 'pbs.json', copias: 50, fusionar: (b, l, r) => fusionar3(b, l, r), extraer: d => d.dash, envolver: (dash, { revision, ident }) => ({ formato: 'prueba', revision, publicadoPor: { cuenta: ident.cuenta }, dash }) },
    extra: () => ({ copia: copiaMemoria() }),
    async poner(a, v) { const c = a.copia.leer(); a.copia.escribir({ ...c, contenido: { ...c.contenido, valor: v } }); await a.cambiar(); },
    valor: async a => a.leer()?.valor,
  },
  coleccion: {
    async preparar(kv) { const io = new IoSimulado(kv, { ident: ID('ana') }); await io.escribir(P + '/vv/vertice/cosas/x.json', JSON.stringify({ k: 'cosas/x', v: 1, por: 'DOM\\ana', ts: '2026-12-01T10:00:00Z', d: { valor: 'v0' } })); },
    opciones: { motor: 'coleccion', carpeta: P + '/vv', colecciones: ['cosas'] },
    async poner(a, v) { await a.cambiar({ ruta: 'cosas/x', datos: { valor: v } }); },
    valor: async a => (await a.leer().doc('cosas/x').get()).data()?.valor,
  },
};

async function entorno(X) {
  const kv = new KvMemoria(), reloj = { t: 0 }; await X.preparar(kv);
  const abrir = async (n, mas = {}) => {
    const io = new IoSimulado(kv, { ident: ID(n), reloj: () => ++marca });   // cada escritura con su propia fecha de modificación
    const a = abrirAlmacen({ io, P, modulo: 'prueba', ident: ID(n), local: new LocalMemoria(), rutaResumen: P + '/prueba/resumen.json', ...X.opciones, ...(X.extra?.() || {}), sondeo: { intervalo: 5000, ahora: () => reloj.t, oculto: () => false }, ...mas });
    if (a.sincronizador) a.sincronizador.programar = () => {};
    vivos.push(a); await a.iniciar(); return a;
  };
  return { kv, reloj, abrir };
}

for (const [nombre, X] of Object.entries(MOTORES)) {
  test(`${nombre}: leer tras iniciar`, async () => {
    const { abrir } = await entorno(X), a = await abrir('ana');
    assert.equal(await X.valor(a), 'v0');
    assert.equal(a.estado.fase, 'ok'); assert.ok(FASES[a.estado.fase]);
  });
  test(`${nombre}: cambiar y leer`, async () => {
    const { abrir } = await entorno(X), a = await abrir('ana');
    await X.poner(a, 'v1');
    assert.equal(await X.valor(a), 'v1'); assert.equal(a.estado.fase, 'ok'); assert.equal(a.estado.pendientes, 0);
    assert.equal(await X.valor(await abrir('ana')), 'v1', 'otro equipo lo lee de la carpeta');
  });
  test(`${nombre}: cambio de otro se ve tras el sondeo`, async () => {
    const { abrir, reloj } = await entorno(X), a = await abrir('ana'), b = await abrir('ana');
    let avisos = 0; a.on('cambio', () => avisos++);
    await X.poner(b, 'v2');
    reloj.t += 10000; await a.sondeo.tick();
    assert.equal(await X.valor(a), 'v2'); assert.ok(avisos > 0, 'avisa del cambio');
  });
  test(`${nombre}: conflicto`, async () => {
    const { abrir } = await entorno(X), a = await abrir('ana'), b = await abrir('ana');
    await X.valor(b);   // b ha leído la versión de partida
    let avisos = 0; b.on('conflicto', () => avisos++);
    await X.poner(a, 'A'); await X.poner(b, 'B');
    assert.equal(b.estado.fase, 'conflicto'); assert.equal(avisos, 1);
    assert.equal(b.conflictos.length, 1);
    assert.deepEqual(Object.keys(b.conflictos[0]).sort(), ['fecha', 'id', 'mia', 'modulo', 'por', 'que', 'suya']);
    assert.equal(b.conflictos[0].modulo, 'prueba');
    assert.equal(await X.valor(await abrir('ana')), 'A', 'no pisa el cambio del otro');
    await b.resolver(b.conflictos[0].id, { nombre: 'B' });
    assert.equal(b.conflictos.length, 0); assert.notEqual(b.estado.fase, 'conflicto');
  });
  test(`${nombre}: sin conexión y vuelta`, async () => {
    const { abrir, reloj } = await entorno(X), a = await abrir('ana');
    a.io.caida = true; reloj.t += 10000; await a.sondeo.tick();
    assert.equal(a.estado.fase, 'sin-conexion'); assert.ok(a.estado.error);
    a.io.caida = false; reloj.t += 60000; await a.sondeo.tick();
    assert.equal(a.estado.fase, 'ok'); assert.equal(a.estado.error, null);
  });
  test(`${nombre}: publicarResumen no reescribe si es igual`, async () => {
    const { abrir } = await entorno(X), a = await abrir('ana');
    assert.equal(await a.publicarResumen({ n: 1 }), true);
    assert.equal(await a.publicarResumen({ n: 1 }), false);
    assert.equal(await a.publicarResumen({ n: 2 }), true);
  });
}

test('directo: sin conexión al guardar → el error llega y el estado pasa a sin conexión', async () => {
  const { abrir } = await entorno(MOTORES.directo), a = await abrir('ana');
  a.io.caida = true;
  await assert.rejects(MOTORES.directo.poner(a, 'x'));
  assert.equal(a.estado.fase, 'sin-conexion'); assert.ok(a.estado.error);
});
test('directo: un JSON ilegible es un error (no sin conexión) y se recupera al arreglarse', async () => {
  const { abrir, reloj } = await entorno(MOTORES.directo), a = await abrir('ana'), f = P + '/roadmap/roadmap.json', bueno = (await a.io.leer(f)).texto;
  await a.io.escribir(f, '{ a medio'); reloj.t += 10000; await a.sondeo.tick();
  assert.equal(a.estado.fase, 'error'); assert.equal(await MOTORES.directo.valor(a), 'v0', 'conserva la última versión buena');
  await a.io.escribir(f, bueno); reloj.t += 60000; await a.sondeo.tick();
  assert.equal(a.estado.fase, 'ok');
});

test('copia: con cambios propios sin publicar, el cambio de otro en otra clave se fusiona', async () => {
  const { abrir, reloj } = await entorno(MOTORES.copia), a = await abrir('ana'), b = await abrir('ana');
  const c = a.copia.leer(); a.copia.escribir({ ...c, contenido: { ...c.contenido, otro: 'mío' } });
  assert.equal(a.estado.pendientes, 0, 'aún no lo sabe'); 
  await MOTORES.copia.poner(b, 'B');
  reloj.t += 10000; await a.sondeo.tick();
  assert.deepEqual(a.leer(), { valor: 'B', otro: 'mío' }); assert.equal(a.conflictos.length, 0);
  const n = await abrir('ana'); assert.deepEqual(n.leer(), { valor: 'B', otro: 'mío' }); assert.equal(n.estado.revision, 3);
});

for (const [nombre, X] of Object.entries(MOTORES)) {
  test(`${nombre}: sondeo externo — la tarea detecta el cambio de otro`, async () => {
    const { abrir } = await entorno(X), a = await abrir('ana', { sondeoExterno: true }), b = await abrir('ana');
    assert.equal(a.sondeo, undefined, 'no crea su propio sondeo');
    let t = 0, avisos = 0; a.on('cambio', () => avisos++);
    const so = crearSondeo({ intervalo: 5000, ahora: () => t, oculto: () => false, tareas: [a.tareaSondeo()] });
    await X.poner(b, 'v9'); t = 10000; await so.tick();
    assert.equal(await X.valor(a), 'v9'); assert.ok(avisos > 0);
    assert.equal(so.estado('prueba').error, '');
  });
}
test('operaciones: usa el sincronizador que se le pasa', async () => {
  const kv = new KvMemoria(); await MOTORES.operaciones.preparar(kv);
  const io = new IoSimulado(kv, { ident: ID('ana') }), s = new Sincronizador({ io, local: new LocalMemoria(), ident: ID('ana'), carpeta: P + '/requisitos' }); s.programar = () => {};
  const a = abrirAlmacen({ io, P, modulo: 'requisitos', ident: ID('ana'), motor: 'documento', modo: 'operaciones', sincronizador: s, sondeoExterno: true });
  vivos.push(a); await a.iniciar();
  assert.equal(a.sincronizador, s); assert.equal(a.leer().sistemas[UID].nombre, 'v0'); assert.equal(a.estado.fase, 'ok');
});

test('compatibilidad: directo escribe el mismo fichero que guardar() de Roadmap, y se alternan sin perder cambios', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv, { ident: ID('ana') }), Q = 'red/Y';
  const esc = { familias: [{ id: 'F1' }], nodos: [] }, r = { t: 0 };
  await RM.guardar(io, P, ID('ana'), d => { d.escenario = esc; });
  const a = abrirAlmacen({ io, P: Q, modulo: 'roadmap', ident: ID('ana'), ...MOTORES.directo.opciones, carpeta: Q + '/roadmap', sondeo: { intervalo: 5000, ahora: () => r.t, oculto: () => false } });
  vivos.push(a); await a.iniciar();
  await a.cambiar(d => { d.escenario = esc; }, { base: a.estado.revision });
  const limpio = d => { const { actualizado, publicadoPor, ...r } = d; return { ...r, publicadoPor: { ...publicadoPor, sello: '' } }; };
  assert.deepEqual(limpio(await RM.leer(io, Q)), limpio(await RM.leer(io, P)));
  // Alternando: guardar() de la versión anterior, contrato, guardar() otra vez
  await RM.guardar(io, Q, ID('ana'), d => { d.escenario.nodos.push('n1'); });
  r.t += 10000; await a.sondeo.tick(); assert.equal(a.estado.revision, 2);
  await a.cambiar(d => { d.escenario.nodos.push('n2'); }, { base: a.estado.revision });
  await RM.guardar(io, Q, ID('ana'), d => { d.escenario.nodos.push('n3'); });
  const fin = await RM.leer(io, Q);
  assert.deepEqual(fin.escenario.nodos, ['n1', 'n2', 'n3']); assert.equal(fin.revision, 4);
});

/* ---- Motor colección con la cola de escritura dentro (2.0.16) ---- */
const sobre = async (kv, ruta) => { const l = await new IoSimulado(kv, { ident: ID('x') }).leer(P + '/vv/vertice/' + ruta + '.json'); return l && JSON.parse(l.texto); };
/* Escrituras caídas con la lectura disponible. */
function cortarEscritura(a) {
  const io = a.io, esc = io.escribir.bind(io), bor = io.borrar.bind(io), s = { caida: true };
  io.escribir = async (...x) => { if (s.caida) throw new Error('No se puede escribir en la carpeta (simulado)'); return esc(...x); };
  io.borrar = async (...x) => { if (s.caida) throw new Error('No se puede escribir en la carpeta (simulado)'); return bor(...x); };
  return s;
}
test('colección: un cambio con la carpeta caída queda pendiente y se guarda al volver', async () => {
  const { kv, abrir } = await entorno(MOTORES.coleccion), a = await abrir('ana', { sondeoExterno: true });
  a.io.caida = true;
  await a.cambiar({ ruta: 'cosas/a', datos: { n: 1 } });
  assert.equal(a.estado.pendientes, 1); assert.equal(a.estado.fase, 'sin-conexion'); assert.ok(a.estado.error);
  a.io.caida = false; await a.tareaSondeo().leer();
  assert.equal(a.estado.pendientes, 0); assert.equal(a.estado.fase, 'ok'); assert.equal(a.estado.error, null);
  assert.equal((await sobre(kv, 'cosas/a')).d.n, 1);
});
test('colección: lo pendiente no lo pisa el cambio de otro', async () => {
  const { abrir } = await entorno(MOTORES.coleccion), a = await abrir('ana', { sondeoExterno: true }), b = await abrir('bea', { sondeoExterno: true });
  await a.tareaSondeo().leer(); await b.tareaSondeo().leer();   // los dos han leído la versión de partida
  const corte = cortarEscritura(a), vistos = [];
  a.on('cambio', e => (e?.cambios || []).forEach(c => vistos.push([c.doc.id, c.doc.data()])));
  await a.cambiar({ ruta: 'cosas/x', datos: { valor: 'mio' } });
  assert.equal(a.estado.pendientes, 1);
  await b.cambiar({ ruta: 'cosas/x', datos: { valor: 'suyo' } });
  await a.coleccion.pollNow();   // la lectura del sondeo, con lo mío aún sin escribir
  assert.deepEqual(vistos.filter(([id, d]) => id === 'x' && d.valor === 'suyo'), [], 'no llega el valor del otro sobre lo pendiente');
  assert.equal(a.cola.pendiente('cosas/x').datos.valor, 'mio');
  corte.caida = false; await a.tareaSondeo().leer();
  assert.equal(a.estado.pendientes, 0); assert.equal(a.estado.fase, 'conflicto', 'al escribir, lo mío va a conflictos: no pisa al otro');
  assert.equal((await a.leer().doc('cosas/x').get()).data().valor, 'suyo');
});
test('colección: alEscribir y alConflicto reciben lo del módulo', async () => {
  const esc = [], conf = [];
  const { abrir } = await entorno(MOTORES.coleccion);
  const a = await abrir('ana', { sondeoExterno: true }), b = await abrir('bea', { sondeoExterno: true, alEscribir: x => esc.push(x), alConflicto: r => conf.push(r) });
  await a.tareaSondeo().leer(); await b.leer().doc('cosas/x').get();
  await b.cambiar({ ruta: 'cosas/a', datos: { n: 1 } });
  assert.deepEqual(esc[0], { op: 'guardar', ruta: 'cosas/a', ok: true });
  await a.cambiar({ ruta: 'cosas/x', datos: { valor: 'A' } }); await b.cambiar({ ruta: 'cosas/x', datos: { valor: 'B' } });
  assert.equal(conf.length, 1);
  assert.equal(conf[0].k, 'cosas/x'); assert.equal(conf[0].accion, 'guardar'); assert.equal(conf[0].suyaPor, 'DOM\\ana');
  assert.equal(b.conflictos[0].que, 'cosas/x');
});
test('colección: resolver borra el registro de conflictos/', async () => {
  const { kv, abrir } = await entorno(MOTORES.coleccion), a = await abrir('ana'), b = await abrir('bea');
  await b.leer().doc('cosas/x').get();
  await a.cambiar({ ruta: 'cosas/x', datos: { valor: 'A' } }); await b.cambiar({ ruta: 'cosas/x', datos: { valor: 'B' } });
  const dir = P + '/vv/vertice/conflictos', io = new IoSimulado(kv, { ident: ID('x') });
  assert.equal((await io.listar(dir)).length, 1);
  await b.resolver(b.conflictos[0].id);
  assert.equal(b.conflictos.length, 0);
  assert.equal((await io.listar(dir)).length, 0);
});

/* ---- Detalles (2.0.17) ---- */
test('directo: un error dentro del cambio (no de la carpeta) no marca sin conexión', async () => {
  const { abrir } = await entorno(MOTORES.directo), a = await abrir('ana');
  await assert.rejects(a.cambiar(() => { throw new Error('Dato no válido'); }), /Dato no válido/);
  assert.equal(a.estado.fase, 'ok'); assert.equal(a.estado.error, null);
});
test('operaciones: una lectura sin novedades no avisa de cambio', async () => {
  const { abrir } = await entorno(MOTORES.operaciones), a = await abrir('ana', { sondeoExterno: true });
  await a.tareaSondeo().leer();
  let cambios = 0; a.on('cambio', () => cambios++);
  await a.tareaSondeo().leer(); await a.tareaSondeo().leer();
  assert.equal(cambios, 0);
});
test('colección: una lectura sin novedades no avisa de estado', async () => {
  const { abrir } = await entorno(MOTORES.coleccion), a = await abrir('ana', { sondeoExterno: true });
  await a.tareaSondeo().leer();
  let avisos = 0; a.on('estado', () => avisos++);
  await a.tareaSondeo().leer(); await a.tareaSondeo().leer();
  assert.equal(avisos, 0);
  await a.cambiar({ ruta: 'cosas/b', datos: { n: 1 } });
  assert.ok(avisos > 0, 'un cambio propio sí avisa');
});
test('colección: si solo falla la escritura, la lectura no espera más (la tarea no falla)', async () => {
  const { abrir } = await entorno(MOTORES.coleccion), a = await abrir('ana', { sondeoExterno: true });
  await a.tareaSondeo().leer();
  const corte = cortarEscritura(a);
  await a.cambiar({ ruta: 'cosas/b', datos: { n: 1 } });
  await a.tareaSondeo().leer();   // no lanza: el sondeo no alarga la espera y la cola se reintenta en cada pasada
  assert.equal(a.estado.fase, 'sin-conexion'); assert.equal(a.estado.pendientes, 1); assert.ok(a.estado.error);
  corte.caida = false; await a.tareaSondeo().leer();
  assert.equal(a.estado.fase, 'ok'); assert.equal(a.estado.pendientes, 0);
});
