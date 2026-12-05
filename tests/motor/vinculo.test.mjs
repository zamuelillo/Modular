// Vínculo entre perfiles: enlaces, mensajes, resumen, conversión a V&V y sugerencia de estado VV.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as MEN from '../../app/motor/mensajes.js';
import * as ENL from '../../app/motor/enlaces.js';
import * as RQP from '../../app/modulos/requisitos/js/publico.js';
import * as VVP from '../../app/modulos/vv/js/publico.js';
const V = { ...MEN, ...ENL, ...RQP, ...VVP };
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const P = 'red/UAV-X1';
const io = () => new IoSimulado(new KvMemoria());

test('enlaces: crear, retirar con fichero aparte y leer activos', async () => {
  const x = io();
  const a = await V.crearEnlace(x, P, { ensayo: 'I-02', requisito: 'r1', requisitoId: 'EPS-L1-001', plan: 'v1', por: 'Ana', perfil: 'requisitos' });
  const b = await V.crearEnlace(x, P, { ensayo: 'U-06', requisito: 'r1', por: 'Luis', perfil: 'vv' });
  await V.retirarEnlace(x, P, b.uid, { por: 'Luis', perfil: 'vv', motivo: 'No aplica' });
  const L = await V.leerEnlaces(x, P);
  assert.equal(L.length, 2);
  assert.deepEqual(V.activos(L).map(e => e.uid), [a.uid]);
  assert.equal(L.find(e => e.uid === b.uid).baja.motivo, 'No aplica');
  assert.deepEqual((await x.listar(P + '/enlaces')).map(f => f.n).sort(), [`${a.uid}.json`, `${b.uid}.baja.json`, `${b.uid}.json`].sort());
});

test('mezcla a tres bandas de asignaciones vistas desde V&V', () => {
  // conocidos: A, B, C · V&V quita B y añade D · la carpeta retira C y añade E
  const r = V.mezclarPares(['A', 'C', 'D'], ['A', 'B', 'C'], ['A', 'B', 'E']);
  assert.deepEqual(r.resultado.sort(), ['A', 'D', 'E']);
  assert.deepEqual(r.crear, ['D']);
  assert.deepEqual(r.retirar, ['B']);
  // los dos añaden lo mismo: no se duplica
  assert.deepEqual(V.mezclarPares(['X'], [], ['X']), { resultado: ['X'], crear: [], retirar: [] });
});

test('mensajes: petición y respuesta en ficheros distintos', async () => {
  const x = io();
  const m = await V.enviarMensaje(x, P, { tipo: 'cambio', de: 'vv', requisito: 'r1', requisitoId: 'EPS-L1-001', texto: 'Rebajar a 920 Wh', por: 'R. Gil' });
  let L = await V.leerMensajes(x, P); assert.equal(L[0].respuesta, null);
  await V.responder(x, P, m.uid, { estado: 'aceptada', texto: 'En la rev 3', por: 'Ana' });
  L = await V.leerMensajes(x, P); assert.equal(L[0].respuesta.estado, 'aceptada'); assert.equal(L[0].texto, 'Rebajar a 920 Wh');
});

test('requisitos para V&V: niveles, sistemas, criterios EARS y SWaP, sin eliminados', () => {
  const d = M.documentoNuevo({ nombre: 'P', codigo: 'P', cuenta: 'D\\a' });
  const u = M.sistemaNuevo({ codigo: 'UAV', nombre: 'UAV' }); d.sistemas[u.uid] = u;
  const e = M.sistemaNuevo({ codigo: 'EPS', nombre: 'Potencia', padre: u.uid }); d.sistemas[e.uid] = e;
  const r0 = M.requisitoNuevo(d, { sistema: u.uid, cuenta: 'D\\a', titulo: 'A', texto: 'The UAV shall fly for ≥ 45 min.', alias: 'S-01' }); d.requisitos[r0.uid] = r0;
  const r1 = M.requisitoNuevo(d, { sistema: e.uid, nivel: 'L1', padre: r0.uid, cuenta: 'D\\a', titulo: 'B', texto: 'The battery shall deliver ≥ 900 Wh.', swap: { on: true, weight: { on: true, asignado: '4.2' } } }); d.requisitos[r1.uid] = r1;
  const r2 = M.requisitoNuevo(d, { sistema: e.uid, nivel: 'L1', cuenta: 'D\\a', titulo: 'C', texto: 'x' }); r2.estado = 'Eliminado'; d.requisitos[r2.uid] = r2;
  const p = M.planNuevo({ requisito: r1.uid, cuenta: 'D\\a', metodo: 'A' }); d.planesVV[p.uid] = p;
  const out = V.requisitosParaVV(d, [{ req: 'N' }, { req: 'S' }, { req: 'SS' }, { req: 'C' }]);
  assert.deepEqual(out.map(r => [r.id, r.nivel, r.ss, r.padre]), [['EPS-L1-001', 'SS', 'EPS', 'UAV-L0-001'], ['UAV-L0-001', 'S', 'UAV', null]]);
  const b = out[0]; assert.equal(b.metodo, 'A'); assert.equal(b.planes[0].uid, p.uid);
  assert.deepEqual(b.criterios.map(c => [c.nombre, c.dir, c.obj, c.fuente]), [['Deliver', '>=', 900, 'EARS'], ['Mass', '<=', 4.2, 'SWaP-Weight']]);
  assert.equal(out[1].alias, 'S-01');
  assert.deepEqual(V.sistemasParaVV(d), [{ id: 'UAV', nombre: 'UAV', padre: null }, { id: 'EPS', nombre: 'Potencia', padre: 'UAV' }]);
  assert.deepEqual(V.mapaNiveles([{ req: 'S' }, { req: 'SS' }]), { L0: 'S', L1: 'SS', L2: 'SS' });
});

test('ensayos de un plan y estado VV sugerido', () => {
  const plan = { uid: 'v1', requisito: 'r1', metodo: 'T' }, planA = { uid: 'v2', requisito: 'r1', metodo: 'A' };
  const resumen = { ensayos: [{ id: 'I-02', tipo: 'ensayo', st: 'DEG' }, { id: 'AN-03', tipo: 'analisis', st: 'OK' }, { id: 'U-06', tipo: 'ensayo', st: 'OK' }] };
  const enl = [{ uid: 'a', ensayo: 'I-02', requisito: 'r1', plan: 'v1' }, { uid: 'b', ensayo: 'AN-03', requisito: 'r1', plan: null }, { uid: 'c', ensayo: 'U-06', requisito: 'r2', plan: null }];
  const it = V.ensayosDePlan(plan, enl, resumen), itA = V.ensayosDePlan(planA, enl, resumen);
  assert.deepEqual(it.map(x => x.ensayo.id), ['I-02']); assert.deepEqual(itA.map(x => x.ensayo.id), ['AN-03']);
  assert.equal(V.sugerenciaVV(it).estado, 'Fallido'); assert.equal(V.sugerenciaVV(itA).estado, 'Aprobado');
  assert.equal(V.sugerenciaVV([{ ensayo: { st: 'NOEJEC' } }]).estado, 'Preparado');
  assert.equal(V.sugerenciaVV([]), null);
});

test('mapaNiveles: la columna «Requisitos L» de los niveles de la V manda sobre el orden', () => {
  const nv = [{ req: 'N' }, { req: 'S' }, { req: 'SS' }, { req: 'C' }];
  assert.deepEqual(V.mapaNiveles(nv), { L0: 'S', L1: 'SS', L2: 'C' });
  assert.deepEqual(V.mapaNiveles([{ req: 'N', nivelReq: 'L0' }, { req: 'S', nivelReq: 'L1' }, { req: 'SS', nivelReq: 'L2' }, { req: 'C' }]), { L0: 'N', L1: 'S', L2: 'SS' });
});

test('mensajes y enlaces: un fichero que no se puede leer no tapa los demás (2.0.9)', async () => {
  const x = io();
  const a = await V.enviarMensaje(x, P, { tipo: 'peticion', de: 'requisitos', requisito: 'r1', texto: 'Uno', por: 'Ana' });
  const b = await V.enviarMensaje(x, P, { tipo: 'peticion', de: 'requisitos', requisito: 'r2', texto: 'Dos', por: 'Ana' });
  const e1 = await V.crearEnlace(x, P, { ensayo: 'I-02', requisito: 'r1', por: 'Ana', perfil: 'requisitos' });
  const e2 = await V.crearEnlace(x, P, { ensayo: 'I-03', requisito: 'r2', por: 'Ana', perfil: 'requisitos' });
  // OneDrive: un fichero a medio bajar hace fallar la lectura
  const leer = x.leer.bind(x); x.leer = async f => { if (f.endsWith(a.uid + '.json') || f.endsWith(e1.uid + '.json')) throw new Error('El fichero no está disponible'); return leer(f); };
  assert.deepEqual((await V.leerMensajes(x, P)).map(m => m.uid), [b.uid]);
  assert.deepEqual((await V.leerEnlaces(x, P)).map(e => e.uid), [e2.uid]);
});

test('petición atendida por su traza aunque falte la respuesta (2.0.10)', async () => {
  const x = io();
  const m = await V.enviarMensaje(x, P, { tipo: 'peticion', de: 'requisitos', requisito: 'r1', texto: 'Uno', por: 'Ana' });
  let L = await V.leerMensajes(x, P), E = await V.leerEnlaces(x, P);
  assert.ok(V.pendienteDe(L[0], 'vv', E));
  await V.crearEnlace(x, P, { ensayo: 'I-02', requisito: 'r1', peticion: m.uid, por: 'Luis', perfil: 'vv' });
  E = await V.leerEnlaces(x, P);
  assert.ok(V.atendida(L[0], E)); assert.ok(!V.pendienteDe(L[0], 'vv', E));
  assert.ok(V.pendienteDe(L[0], 'vv'), 'sin las trazas se sigue viendo pendiente');
});

test('estado de un plan: según V&V con actividades asignadas, declarado sin ellas (2.0.10)', () => {
  const p = { uid: 'v1', requisito: 'r1', metodo: 'T', estadoVV: 'Aprobado' };
  assert.deepEqual(V.estadoPlan(p, []), { estado: 'Aprobado', origen: 'declarado', confirmado: true });
  const it = st => st.map(s => ({ enlace: {}, ensayo: { st: s } }));
  assert.deepEqual(V.estadoPlan(p, it(['OK', 'CONC'])), { estado: 'Aprobado', origen: 'vv', confirmado: true });
  assert.deepEqual(V.estadoPlan(p, it(['OK', 'DEG'])), { estado: 'Fallido', origen: 'vv', confirmado: false });
  assert.equal(V.estadoPlan({ ...p, estadoVV: 'Eliminado' }, it(['OK'])), null);
});
