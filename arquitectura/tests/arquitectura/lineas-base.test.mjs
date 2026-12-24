import test from 'node:test';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { FORMATO_LB, rutaLineasBase, foto, listar, proponer, cerrar, verificar, comparar, modeloDe } from '../../app/modulos/arquitectura/js/lineas-base.js';
import { elementosDeVista, relacionesDeVista } from '../../app/modulos/arquitectura/js/modelo.js';

const P = 'Z:/proyecto';
const hoy = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

/* L3 con dos nodos y un flujo, P3 con dos recursos y una conexión, más un nodo suelto fuera de toda vista. */
function modelo() {
  const elementos = new Map(), relaciones = new Map(), vistas = new Map();
  let nr = 0;
  const el = (tipo, id, atributos = {}) => elementos.set(id, { id, tipo, codigo: id, nombre: 'Nombre ' + id, descripcion: '', capaC3: '', estado: 'Propuesto', atributos, rev: 1 });
  const r = (tipo, de, a) => { const id = 'REL-' + (++nr); relaciones.set(id, { id, tipo, de, a, descripcion: '' }); return id; };
  el('nodo', 'N1'); el('nodo', 'N2'); el('nodo', 'N9'); el('informacion', 'F1', { criticidad: 'Alta' });
  el('recurso', 'R1'); el('recurso', 'R2'); el('conexion', 'K1', { medio: 'SATCOM' });
  r('intercambia', 'N1', 'N2'); r('emite', 'N1', 'F1'); r('recibe', 'F1', 'N2'); r('intercambia', 'N1', 'N9');
  r('conecta', 'R1', 'K1'); r('conecta', 'K1', 'R2'); r('transporta', 'K1', 'F1');
  vistas.set('VIS-1', { id: 'VIS-1', codigoNaf: 'L3', nombre: 'L3 demo', proposito: '', supuestos: '', estado: 'Aprobado', rev: 2, elementos: ['N1', 'N2'], posiciones: { N1: { x: 0, y: 0 } } });
  vistas.set('VIS-2', { id: 'VIS-2', codigoNaf: 'P3', nombre: 'P3 demo', proposito: '', supuestos: '', estado: 'Propuesto', rev: 1, elementos: ['R1', 'R2', 'K1'], posiciones: {} });
  vistas.set('VIS-3', { id: 'VIS-3', codigoNaf: 'L3', nombre: 'Vieja', proposito: '', supuestos: '', estado: 'Retirado', rev: 1, elementos: ['N9'], posiciones: {} });
  return { elementos, relaciones, vistas };
}
const LISTO = { perfil: 'Estándar', estado: 'LISTO', sinLeer: [], bloqueos: [], avisos: [], eximidos: [] };
const reqs = new Map([['F1', { refs: ['req:R-1'] }], ['N9', { refs: ['req:R-9'] }]]);

test('foto: vistas, sus elementos, flujos de sus nodos, relaciones internas y trazas', () => {
  const M = modelo(), f = foto(M, ['VIS-1'], reqs);
  assert.deepEqual(f.vistas.map(v => v.id), ['VIS-1']);
  assert.deepEqual(f.elementos.map(e => e.id), ['F1', 'N1', 'N2']);
  assert.deepEqual(f.relaciones.map(r => r.tipo).sort(), ['emite', 'intercambia', 'recibe']);
  assert.deepEqual(f.trazas, { F1: ['req:R-1'] });
  f.elementos[0].nombre = 'otro';
  assert.equal(M.elementos.get('F1').nombre, 'Nombre F1', 'la foto es una copia');
});

test('proponer: vistas no retiradas, id normalizado con fecha y regenerar conserva «creada»', async () => {
  const io = new IoSimulado(new KvMemoria()), M = modelo();
  const a = await proponer(io, P, M, { nombre: 'Hito 1', descripcion: 'd', por: 'DEMO\\eva', reqs });
  assert.equal(a.formato, FORMATO_LB); assert.equal(a.estado, 'propuesta');
  assert.equal(a.id, 'Hito-1-' + hoy());
  assert.deepEqual(a.vistas.map(v => v.id), ['VIS-1', 'VIS-2']);
  await new Promise(r => setTimeout(r, 5));
  const b = await proponer(io, P, M, { nombre: 'Hito 1', por: 'DEMO\\ana', reqs });
  assert.equal(b.creada, a.creada); assert.notEqual(b.actualizada, a.actualizada);
  const l = await listar(io, P);
  assert.equal(l.length, 1); assert.equal(l[0].por, 'DEMO\\ana');
  assert.ok(rutaLineasBase(P).endsWith('/arquitectura/lineas-base'));
});

test('cerrar: solo aprobadas, excluidas, hash que verifica; tocar el fichero lo delata', async () => {
  const io = new IoSimulado(new KvMemoria()), M = modelo();
  const p = await proponer(io, P, M, { nombre: 'Hito 1', por: 'DEMO\\eva', reqs });
  const c = await cerrar(io, P, M, p.id, { por: 'DEMO\\eva', comentario: 'ok', reqs, informe: LISTO });
  assert.equal(c.estado, 'cerrada'); assert.equal(c.cerradaPor, 'DEMO\\eva'); assert.equal(c.comentario, 'ok');
  assert.deepEqual(c.vistas.map(v => v.id), ['VIS-1']);
  assert.deepEqual(c.excluidas, [{ id: 'VIS-2', nombre: 'P3 demo', estado: 'Propuesto' }]);
  assert.match(c.hash, /^[0-9a-f]{64}$/);
  const [leida] = await listar(io, P);
  assert.equal(await verificar(leida), true);
  leida.elementos[0].nombre = 'cambiado a mano';
  assert.equal(await verificar(leida), false);
  assert.equal(await verificar({ ...leida, hash: undefined }), false, 'una cerrada sin hash no es íntegra');
});

test('cerrar sin aprobadas, o tocar una cerrada, falla', async () => {
  const io = new IoSimulado(new KvMemoria()), M = modelo();
  M.vistas.get('VIS-1').estado = 'En revisión';
  const p = await proponer(io, P, M, { nombre: 'X', por: 'a', reqs });
  await assert.rejects(cerrar(io, P, M, p.id, { por: 'a', reqs, informe: LISTO }), /No hay vistas aprobadas que congelar/);
  M.vistas.get('VIS-1').estado = 'Aprobado';
  await cerrar(io, P, M, p.id, { por: 'a', reqs, informe: LISTO });
  await assert.rejects(cerrar(io, P, M, p.id, { por: 'b', reqs, informe: LISTO }), /Esa línea base está cerrada/);
  await assert.rejects(proponer(io, P, M, { nombre: 'X', por: 'b', reqs }), /Esa línea base está cerrada/);
  await assert.rejects(cerrar(io, P, M, 'no-existe', { por: 'a', reqs, informe: LISTO }), /No existe esa línea base/);
});

test('nombre con caracteres raros: id seguro; ficheros ajenos o dañados se ignoran', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv), M = modelo();
  const p = await proponer(io, P, M, { nombre: '../<b>x', por: 'a', reqs });
  assert.match(p.id, /^[A-Za-z0-9._-]+$/); assert.ok(!p.id.startsWith('.'));
  await io.escribir(rutaLineasBase(P) + '/roto.json', '{no');
  await io.escribir(rutaLineasBase(P) + '/otro.json', '{"formato":"otra-cosa"}');
  assert.deepEqual((await listar(io, P)).map(x => x.id), [p.id]);
  assert.deepEqual(await listar(new IoSimulado(new KvMemoria()), P), []);
});

async function cerrada(M = modelo()) {
  const io = new IoSimulado(new KvMemoria());
  const p = await proponer(io, P, M, { nombre: 'H', por: 'a', reqs });
  return { M, lb: await cerrar(io, P, M, p.id, { por: 'a', reqs, informe: LISTO }) };
}

test('comparar: sin cambios, y mover cajas no cuenta', async () => {
  const { M, lb } = await cerrada();
  M.vistas.get('VIS-1').posiciones = { N1: { x: 200, y: 40 } };
  const d = comparar(lb, M, reqs);
  assert.equal(d.iguales, true);
  assert.deepEqual(d.vistas, []); assert.deepEqual(d.nuevasAprobadas, []);
});

test('comparar: campos y atributos cambiados, relación y traza añadidas', async () => {
  const { M, lb } = await cerrada();
  Object.assign(M.elementos.get('N1'), { nombre: 'Otro' });
  M.elementos.get('F1').atributos = { criticidad: 'Crítica' };
  M.relaciones.set('REL-99', { id: 'REL-99', tipo: 'intercambia', de: 'N2', a: 'N1', descripcion: '' });
  const r2 = new Map([...reqs, ['N1', { refs: ['req:R-2'] }]]);
  const d = comparar(lb, M, r2);
  assert.equal(d.iguales, false);
  assert.deepEqual(d.elementos.cambiados.map(c => [c.id, c.campos]), [['F1', ['atributos.criticidad']], ['N1', ['nombre']]]);
  assert.deepEqual(d.relaciones.anadidas.map(r => r.id), ['REL-99']); assert.deepEqual(d.relaciones.quitadas, []);
  assert.deepEqual(d.trazas, [{ id: 'N1', anadidas: ['req:R-2'], quitadas: [] }]);
});

test('comparar: vista cambiada, retirada o borrada; elemento quitado; aprobadas nuevas', async () => {
  let { M, lb } = await cerrada();
  M.vistas.get('VIS-1').supuestos = 'nuevo';
  M.vistas.get('VIS-1').elementos = ['N1'];
  M.vistas.get('VIS-2').estado = 'Aprobado';
  let d = comparar(lb, M, reqs);
  assert.deepEqual(d.vistas, [{ id: 'VIS-1', nombre: 'L3 demo', cambio: 'cambiada', campos: ['supuestos', 'elementos'] }]);
  assert.deepEqual(d.elementos.quitados.map(e => e.id), ['N2']);
  assert.deepEqual(d.nuevasAprobadas, [{ id: 'VIS-2', nombre: 'P3 demo' }]);
  ({ M, lb } = await cerrada());
  M.vistas.get('VIS-1').estado = 'En revisión';
  assert.deepEqual(comparar(lb, M, reqs).vistas, [{ id: 'VIS-1', nombre: 'L3 demo', cambio: 'estado', de: 'Aprobado', a: 'En revisión' }]);
  M.vistas.get('VIS-1').estado = 'Retirado';
  assert.equal(comparar(lb, M, reqs).vistas[0].cambio, 'eliminada');
  M.vistas.delete('VIS-1');
  d = comparar(lb, M, reqs);
  assert.equal(d.vistas[0].cambio, 'eliminada');
  assert.deepEqual(d.elementos.quitados.map(e => e.id), ['F1', 'N1', 'N2']);
});

test('modeloDe: la vista congelada se reconstruye aunque el elemento ya no exista', async () => {
  const { M, lb } = await cerrada();
  M.elementos.delete('N2');
  const C = modeloDe(lb);
  assert.deepEqual(elementosDeVista(C, 'VIS-1').map(e => e.nombre), ['Nombre N1', 'Nombre N2']);
  assert.equal(relacionesDeVista(C, 'VIS-1').length, 1);
  assert.ok(C.elementos.get('F1'), 'el flujo va en la foto para la etiqueta «N flujos»');
});

test('regenerar por id en otro día escribe el mismo fichero', async () => {
  const io = new IoSimulado(new KvMemoria()), M = modelo();
  await io.escribir(rutaLineasBase(P) + '/Hito-20200101.json', JSON.stringify({ formato: FORMATO_LB, id: 'Hito-20200101', nombre: 'Hito', estado: 'propuesta', creada: '2020-01-01T00:00:00.000Z', vistas: [] }));
  const b = await proponer(io, P, M, { id: 'Hito-20200101', nombre: 'Hito', por: 'a', reqs });
  assert.equal(b.id, 'Hito-20200101'); assert.equal(b.creada, '2020-01-01T00:00:00.000Z');
  assert.equal((await listar(io, P)).length, 1);
  await assert.rejects(proponer(io, P, M, { id: '../x', nombre: 'Hito', por: 'a', reqs }), /No existe esa línea base/);
});

test('comparar sin trazas leídas (reqs null): no inventa requisitos quitados', async () => {
  const { M, lb } = await cerrada();
  const d = comparar(lb, M, null);
  assert.deepEqual(d.trazas, []); assert.equal(d.trazasComparadas, false); assert.equal(d.iguales, true);
  assert.equal(comparar(lb, M, reqs).trazasComparadas, true);
});

test('cerrar exige un informe LISTO, y si no lo está no escribe nada', async () => {
  const io = new IoSimulado(new KvMemoria()), M = modelo(), p = await proponer(io, P, M, { nombre: 'H', por: 'a', reqs });
  const con = informe => cerrar(io, P, M, p.id, { por: 'a', reqs, informe });
  await assert.rejects(con(undefined), /comprobar/);
  await assert.rejects(con({ ...LISTO, estado: 'NO LISTO', bloqueos: [{ texto: 'Uno.' }, { texto: 'Dos.' }] }), /2 bloqueos.*Uno\./);
  await assert.rejects(con({ ...LISTO, estado: 'SIN COMPROBAR', sinLeer: ['requisitos', 'trazas'] }), /No se han podido leer: requisitos, trazas/);
  assert.equal((await listar(io, P))[0].estado, 'propuesta');
});

test('la línea base congela perfil, avisos y excepciones dentro del hash; las anteriores siguen íntegras', async () => {
  const io = new IoSimulado(new KvMemoria()), M = modelo(), p = await proponer(io, P, M, { nombre: 'H', por: 'a', reqs });
  const fila = { regla: 'capacidad-sin-requisito', elemento: 'C1', texto: 'Falta', bloque: 'Trazabilidad', vistas: ['VIS-1'], eximible: true };
  const lb = await cerrar(io, P, M, p.id, { por: 'a', reqs, informe: { ...LISTO, avisos: [{ ...fila, regla: 'sin-capa-c3' }], eximidos: [{ ...fila, excepcion: { motivo: 'm', por: 'eva', fecha: '2027-01-31', textos: ['Falta'], historial: [] } }] } });
  assert.deepEqual(lb.listo, { perfil: 'Estándar', avisos: [{ regla: 'sin-capa-c3', elemento: 'C1', texto: 'Falta', bloque: 'Trazabilidad' }],
    eximidos: [{ regla: 'capacidad-sin-requisito', elemento: 'C1', texto: 'Falta', bloque: 'Trazabilidad', motivo: 'm', por: 'eva', fecha: '2027-01-31' }] });
  assert.ok(await verificar(lb));
  const mala = structuredClone(lb); mala.listo.eximidos[0].motivo = 'otro'; assert.ok(!await verificar(mala));
  const { createHash } = await import('node:crypto'), { canon } = await import('../../app/motor/util.js');
  const { vistas, elementos, relaciones, trazas } = lb, vieja = { ...lb, listo: undefined, hash: createHash('sha256').update(canon({ vistas, elementos, relaciones, trazas })).digest('hex') };
  assert.ok(await verificar(vieja), 'cerrada antes de los perfiles');
});

test('la notación se congela dentro del hash; sin notación, el contenido es el de siempre', async () => {
  const io = new IoSimulado(new KvMemoria()), M = modelo();
  const { id } = await proponer(io, P, M, { nombre: 'Uno', por: 'ana', reqs });
  const lb = await cerrar(io, P, M, id, { por: 'eva', reqs, informe: LISTO, notacion: 'uml' });
  assert.equal(lb.notacion, 'uml'); assert.ok(await verificar(lb)); assert.ok(!await verificar({ ...lb, notacion: 'archimate' }));
  const otra = await cerrar(io, P, M, (await proponer(io, P, M, { nombre: 'Dos', por: 'ana', reqs })).id, { por: 'eva', reqs, informe: LISTO, notacion: null });
  assert.ok(!('notacion' in otra)); assert.ok(await verificar(otra)); assert.ok(!await verificar({ ...otra, notacion: 'uml' }));
});
