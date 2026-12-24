import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { matrizActividades, matrizNodos, huecos, opcionesCelda, asignarActividad, asignarNodo } from '../../app/modulos/arquitectura/js/asignacion.js';
import { coberturaFlujos } from '../../app/modulos/arquitectura/js/flujos.js';
import { validar } from '../../app/modulos/arquitectura/js/validacion.js';
import { informe, bloqueosDeVista } from '../../app/modulos/arquitectura/js/rigor.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { crearDisposicion } from '../../app/modulos/arquitectura/js/barra.js';

const PREFIJO = { A: 'actividad', F: 'funcion', R: 'recurso', W: 'software', P: 'plataforma', S: 'servicio', N: 'nodo', K: 'conexion', I: 'informacion' };
/* modelo('A1 R1 N1*', 'realiza R1 A1', …): el tipo sale de la letra; «*» = externo, «!» = retirado. */
function modelo(ids, ...rels) {
  const elementos = new Map(), relaciones = new Map();
  for (const x of ids.split(' ')) { const id = x.replace(/[*!]/, ''); elementos.set(id, { id, codigo: id, nombre: id, tipo: PREFIJO[id[0]], estado: x.endsWith('!') ? 'Retirado' : 'Propuesto', capaC3: 'SMC', atributos: x.endsWith('*') ? { ambito: 'Externo' } : {} }); }
  rels.forEach((r, i) => { const [tipo, de, a] = r.split(' '); relaciones.set('r' + i, { id: 'r' + i, tipo, de, a }); });
  return { elementos, relaciones, vistas: new Map() };
}
const lista = M => huecos(M).map(h => h.regla + ':' + h.elemento).sort();
const celdas = f => f.celdas.map(c => [c.funciones.map(e => e.id).join('+'), c.directa, c.servicios.map(e => e.id).join('+')]);
const flujo = (id, de, a, ...ks) => [`emite ${de} ${id}`, `recibe ${id} ${a}`, ...ks.map(k => `transporta ${k} ${id}`)];
const cnx = (k, x, y) => [`conecta ${x} ${k}`, `conecta ${k} ${y}`];

test('celda: función, directa y servicio a la vez; lo retirado no cuenta', () => {
  const M = modelo('A1 A2 A3! R1 R2 R3! F1 F2! S1', 'ejecuta R1 F1', 'realiza F1 A1', 'realiza R1 A1', 'implementa R1 S1', 'soporta S1 A1', 'ejecuta R2 F2', 'realiza F2 A1', 'realiza R3 A2');
  const m = matrizActividades(M);
  assert.deepEqual(m.recursos.map(r => r.id), ['R1', 'R2']);
  assert.deepEqual(m.filas.map(f => [f.actividad.id, f.hueco]), [['A1', false], ['A2', true]]);
  assert.deepEqual(celdas(m.filas[0]), [['F1', true, 'S1'], ['', false, '']]);
  const n = matrizNodos(modelo('N1 N2 R1 P1', 'asigna N1 P1'));
  assert.deepEqual([n.recursos.map(r => r.id), n.filas.map(f => [f.nodo.id, f.celdas, f.hueco])], [['P1', 'R1'], [['N1', [true, false], false], ['N2', [false, false], true]]]);
});

test('cada hueco salta en su caso y calla en el contrario', () => {
  assert.deepEqual(lista(modelo('A1 R1 N1', 'asigna N1 R1')), ['actividad-sin-recurso:A1']);
  assert.deepEqual(lista(modelo('A1 R1 S1', 'implementa R1 S1', 'soporta S1 A1')), []);
  assert.deepEqual(lista(modelo('A1 R1 F1', 'ejecuta R1 F1', 'realiza F1 A1')), []);
  assert.deepEqual(lista(modelo('N1 R1')), ['nodo-sin-recurso:N1', 'recurso-sin-servicio:R1']);
  assert.deepEqual(lista(modelo('N1 R1', 'asigna N1 R1')), []);
  assert.deepEqual(lista(modelo('A1 R1 F1', 'realiza F1 A1', 'realiza R1 A1')), ['funcion-incompleta:F1', 'realizacion-directa:A1']);
  assert.deepEqual(lista(modelo('R1 F1', 'ejecuta R1 F1')), ['funcion-incompleta:F1']);
  assert.deepEqual(lista(modelo('A1 R1 F1', 'realiza F1 A1', 'ejecuta R1 F1', 'realiza R1 A1')), [], 'directa y además por función: no se avisa');
  assert.deepEqual(lista(modelo('N1 N2 R1 R2 I1 K1', ...flujo('I1', 'N1', 'N2', 'K1'), ...cnx('K1', 'R1', 'R2'), 'asigna N1 R1', 'asigna N2 R2')), []);
  assert.deepEqual(lista(modelo('N1 N2 R1 R2 R3 I1 K1', ...flujo('I1', 'N1', 'N2', 'K1'), ...cnx('K1', 'R1', 'R3'), 'asigna N1 R1', 'asigna N2 R2')), ['flujo-no-llega:I1'], 'R3 es extremo de una conexión con flujos: no es hueco');
});

test('sin recursos en el modelo no hay avisos de actividades ni de nodos', () => {
  assert.deepEqual(lista(modelo('A1 N1 R1!')), []);
  assert.deepEqual(matrizActividades(modelo('A1')).filas.map(f => f.hueco), [false]);
});

test('descomposición: el padre no se comprueba, el hijo hereda y un ciclo termina', () => {
  assert.deepEqual(lista(modelo('A1 A2 A3 R1', 'descompone A1 A2', 'descompone A1 A3', 'realiza R1 A2')), ['actividad-sin-recurso:A3', 'realizacion-directa:A2']);
  assert.deepEqual(lista(modelo('N1 N2 P1 P2 P3', 'descompone N1 N2', 'asigna N1 P1', 'descompone P1 P2', 'descompone P2 P3')), []);
  assert.deepEqual(lista(modelo('A1 A2 A3 R1 N1', 'asigna N1 R1', 'descompone A1 A2', 'descompone A2 A1', 'descompone A2 A3')), ['actividad-sin-recurso:A3']);
});

test('nodo y recurso externos no son huecos', () => assert.deepEqual(lista(modelo('N1* R1*')), []));

test('flujo que no llega: con salto y con componente del conjunto, sí llega', () => {
  const base = ['asigna N1 R1', 'asigna N2 P1'];
  const salto = modelo('N1 N2 R1 R9* P1 I1 K1 K2', ...base, ...flujo('I1', 'N1', 'N2', 'K1', 'K2'), ...cnx('K1', 'R1', 'R9'), ...cnx('K2', 'P1', 'R9'));
  assert.deepEqual(lista(salto), []);
  const terminal = modelo('N1 N2 R1 P1 P2 I1 K1', ...base, 'descompone P1 P2', ...flujo('I1', 'N1', 'N2', 'K1'), ...cnx('K1', 'R1', 'P2'));
  assert.deepEqual(lista(terminal), []);
  const sinNodo = modelo('N1 N2* R1 R2 I1 K1', 'asigna N1 R1', ...flujo('I1', 'N1', 'N2', 'K1'), ...cnx('K1', 'R2', 'R2'));
  assert.deepEqual(lista(sinNodo), [], 'sin recurso en un extremo no se puede saber');
});

test('INTERNO solo sin conexiones y con un recurso común', () => {
  const est = M => coberturaFlujos(M)[0].estado, r = ['asigna N1 R1', 'asigna N2 R1'];
  assert.equal(est(modelo('N1 N2 R1 I1', ...r, ...flujo('I1', 'N1', 'N2'))), 'INTERNO');
  assert.equal(est(modelo('N1 N2 R1 R2 I1', 'asigna N1 R1', 'asigna N2 R2', ...flujo('I1', 'N1', 'N2'))), 'SIN ASIGNAR');
  assert.equal(est(modelo('N1 N2 R1 I1 K1', ...r, ...flujo('I1', 'N1', 'N2', 'K1'))), '1 ruta');
  assert.equal(est(modelo('N1 N2 R1! I1', ...r, ...flujo('I1', 'N1', 'N2'))), 'SIN ASIGNAR', 'un recurso retirado no cuenta');
});

test('los huecos salen en los avisos y no bloquean la revisión', () => {
  const M = modelo('N1 N2 R1 R2 R3 I1 K1', ...flujo('I1', 'N1', 'N2', 'K1'), ...cnx('K1', 'R1', 'R3'), 'asigna N1 R1', 'asigna N2 R2', 'intercambia N1 N2');
  M.vistas.set('V', { id: 'V', codigoNaf: 'L3', elementos: ['N1', 'N2'] });
  const avisos = validar(M);
  assert.ok(avisos.some(a => a.regla === 'flujo-no-llega' && a.nivel === 'aviso'));
  assert.deepEqual(bloqueosDeVista(informe(M, { avisos, perfil: 'Exploración', reqs: new Map(), hoy: '2027-01-01' }), 'V'), []);
});

/* El motor relee solo a los 30 ms de escribir, y `pollNow` no espera a una lectura ya en curso. */
const reposo = () => new Promise(r => setTimeout(r, 80));
const abiertos = [];
afterEach(() => { abiertos.splice(0).forEach(x => x.parar()); });
async function almacen(kv = new KvMemoria(), cliente = 'A') {
  const A = await abrirModelo(new IoSimulado(kv), 'Z:/p', { quien: () => 'DEMO\\luis', cliente, sondeoMs: 3600000 }); abiertos.push(A);
  return { A, kv, el: (tipo, codigo) => A.crearElemento({ tipo, codigo, nombre: codigo }).then(e => e.id), rel: (tipo, de, a) => A.crearRelacion({ tipo, de, a }),
    rels: () => [...A.modelo().relaciones.values()].map(r => [r.tipo, A.modelo().elementos.get(r.de).codigo, A.modelo().elementos.get(r.a).codigo].join(' ')).sort() };
}

test('desmarcar: quita «ejecuta», o «realiza», o nada si es compartida; la función sigue', async () => {
  const { A, el, rel, rels } = await almacen();
  const [a1, a2, r1, r2, f1, f2, f3] = [await el('actividad', 'A1'), await el('actividad', 'A2'), await el('recurso', 'R1'), await el('recurso', 'R2'), await el('funcion', 'F1'), await el('funcion', 'F2'), await el('funcion', 'F3')];
  for (const [t, d, a] of [['ejecuta', r1, f1], ['ejecuta', r2, f1], ['realiza', f1, a1], ['ejecuta', r1, f2], ['realiza', f2, a1], ['realiza', f2, a2], ['ejecuta', r1, f3], ['ejecuta', r2, f3], ['realiza', f3, a1], ['realiza', f3, a2]]) await rel(t, d, a);
  assert.deepEqual(opcionesCelda(A.modelo(), a1, r1).funciones.map(o => [o.funcion.codigo, o.marcada, o.fija, o.otrasActividades.map(e => e.codigo), o.otrosRecursos.map(e => e.codigo)]),
    [['F1', true, false, [], ['R2']], ['F2', true, false, ['A2'], []], ['F3', true, true, ['A2'], ['R2']]]);
  const antes = rels();
  await assert.rejects(asignarActividad(A, { actividad: a1, recurso: r1, quitar: [f1, f3] }), /F3.*otras/);
  assert.deepEqual(rels(), antes, 'o todo o nada');
  await asignarActividad(A, { actividad: a1, recurso: r1, quitar: [f1, f2] });
  assert.deepEqual(rels(), antes.filter(x => !['ejecuta R1 F1', 'realiza F2 A1'].includes(x)));
  assert.equal(A.modelo().elementos.size, 7);
});

test('asignar dos veces, o quitar lo que otro ya quitó, no duplica ni falla', async () => {
  const uno = await almacen(), a1 = await uno.el('actividad', 'A1'), r1 = await uno.el('recurso', 'R1'), f1 = await uno.el('funcion', 'F1'), n1 = await uno.el('nodo', 'N1');
  const dos = await almacen(uno.kv, 'B'), c = { actividad: a1, recurso: r1 };
  await asignarActividad(uno.A, { ...c, poner: [f1], directa: true }); await reposo(); assert.equal((await asignarActividad(dos.A, { ...c, poner: [f1], directa: true })).cambios.length, 0);
  assert.deepEqual(uno.rels(), ['ejecuta R1 F1', 'realiza F1 A1', 'realiza R1 A1']);
  await reposo(); await asignarActividad(dos.A, { ...c, quitar: [f1], directa: false }); await reposo(); assert.equal((await asignarActividad(uno.A, { ...c, quitar: [f1], directa: false })).cambios.length, 0);
  assert.deepEqual(uno.rels(), ['realiza F1 A1']);
  await reposo(); await asignarNodo(uno.A, { nodo: n1, recurso: r1, poner: true }); await reposo(); assert.equal((await asignarNodo(dos.A, { nodo: n1, recurso: r1, poner: true })).cambios.length, 0);
  await asignarNodo(dos.A, { nodo: n1, recurso: r1, poner: false }); await reposo(); assert.equal((await asignarNodo(uno.A, { nodo: n1, recurso: r1, poner: false })).cambios.length, 0);
  assert.deepEqual(uno.rels(), ['realiza F1 A1']);
  await dos.A.borrarElemento(f1); await reposo();
  await assert.rejects(asignarActividad(uno.A, { ...c, poner: [f1] }), /ya no existe/);
});

test('función nueva: una alta de elemento y dos de relación, que se deshacen y rehacen juntas', async () => {
  const { A, el, rels } = await almacen(), a1 = await el('actividad', 'A1'), w1 = await el('software', 'W1');
  const D = crearDisposicion({ almacen: A, colocacion: () => ({}), quien: () => 'DEMO\\luis' });
  const { cambios } = await asignarActividad(A, { actividad: a1, recurso: w1, nueva: { nombre: 'Difundir', capaFuncion: 'Aplicación' } });
  assert.deepEqual(cambios.map(c => c.doc), ['elemento', 'relacion', 'relacion']);
  assert.equal([...A.modelo().elementos.values()].find(e => e.tipo === 'funcion').atributos.capaFuncion, 'Aplicación');
  await D.anotar('asignar', cambios);
  assert.equal(await D.deshacer(), true); assert.equal(A.modelo().elementos.size, 2); assert.deepEqual(rels(), []);
  assert.equal(await D.rehacer(), true); assert.equal(rels().length, 2);
});

test('los extremos de una conexión mecánica cuentan como usados', () => {
  const M = modelo('R1 W1 K1', ...cnx('K1', 'R1', 'W1'));
  assert.deepEqual(lista(M), ['recurso-sin-servicio:R1', 'recurso-sin-servicio:W1']);
  M.elementos.get('K1').atributos.naturaleza = 'Mecánica'; assert.deepEqual(lista(M), []);
});

test('especializa no reparte cobertura: lo asignado al general no cubre al particular, ni al revés', () => {
  assert.deepEqual(lista(modelo('A1 R1 R2 S1', 'realiza R1 A1', 'implementa R1 S1', 'especializa R2 R1')), lista(modelo('A1 R1 R2 S1', 'realiza R1 A1', 'implementa R1 S1')));
  assert.ok(lista(modelo('A1 R1 R2 S1', 'realiza R1 A1', 'implementa R1 S1', 'especializa R2 R1')).some(h => h.endsWith(':R2')));
});
