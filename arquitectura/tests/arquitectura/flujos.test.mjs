import test from 'node:test';
import assert from 'node:assert/strict';
import { extremosFlujo, needlineDe, extremosConexion, catalogoFlujos, coberturaFlujos, impactoConexiones, bloqueantes, enlacesDirectos }
  from '../../app/modulos/arquitectura/js/flujos.js';

/* Constructor de modelos a mano: n('N1'), f('F1', {…}), k('K1', {…}), r(tipo, de, a). */
function constructor() {
  const elementos = new Map(), relaciones = new Map(), vistas = new Map();
  let nr = 0;
  const el = (tipo, id, atributos = {}, extra = {}) => { elementos.set(id, { id, tipo, codigo: id, nombre: id, descripcion: '', capaC3: '', estado: 'Propuesto', atributos, ...extra }); return id; };
  const B = {
    M: { elementos, relaciones, vistas },
    n: (id, extra) => el('nodo', id, {}, extra),
    f: (id, at = {}, extra) => el('informacion', id, { contenido: 'Órdenes', sentido: 'unidireccional', criticidad: 'Media', clasificacion: 'SIN CLASIFICAR', escenario: 'E1', horizonte: 'Actual y objetivo', ...at }, extra),
    k: (id, at = {}) => el('conexion', id, { medio: 'SATCOM', horizonte: 'Actual y objetivo', ...at }),
    rec: (id, tipo = 'recurso') => el(tipo, id),
    r: (tipo, de, a) => { const id = 'REL-' + (++nr); relaciones.set(id, { id, tipo, de, a, descripcion: '' }); return id; },
    flujo: (id, de, a, at) => { B.f(id, at); B.r('emite', de, id); B.r('recibe', id, a); return id; },
    cnx: (id, x, y, at) => { B.k(id, at); B.r('conecta', x, id); B.r('conecta', id, y); return id; },
    vista: (id, codigoNaf, elementos) => { vistas.set(id, { id, codigoNaf, elementos, posiciones: {} }); },
  };
  return B;
}
const reglas = M => bloqueantes(M).map(b => b.regla + ':' + b.elemento).sort();

test('catálogo: una fila por flujo con origen, destino, atributos y needline en cualquier sentido', () => {
  const B = constructor(); B.n('N1'); B.n('N2'); B.n('N3');
  const nl = B.r('intercambia', 'N2', 'N1');
  B.flujo('F1', 'N1', 'N2', { criticidad: 'Crítica', latencia: '< 1 s' }); B.flujo('F2', 'N1', 'N3');
  assert.deepEqual(extremosFlujo(B.M, 'F1'), { emisores: ['N1'], receptores: ['N2'] });
  assert.equal(needlineDe(B.M, 'F1'), nl); assert.equal(needlineDe(B.M, 'F2'), null);
  const [a, b] = catalogoFlujos(B.M);
  assert.deepEqual([a.id, a.origen.id, a.destino.id, a.needline, a.criticidad, a.latencia, a.contenido, a.sentido, a.escenario, a.horizonte],
    ['F1', 'N1', 'N2', nl, 'Crítica', '< 1 s', 'Órdenes', 'unidireccional', 'E1', 'Actual y objetivo']);
  assert.equal(b.needline, null);
});

test('cobertura: sin asignar, una ruta y rutas redundantes', () => {
  const B = constructor(); B.n('N1'); B.n('N2'); B.rec('R1'); B.rec('R2');
  B.flujo('F1', 'N1', 'N2'); B.flujo('F2', 'N1', 'N2', { contenido: 'Pistas' }); B.flujo('F3', 'N1', 'N2', { contenido: 'Voz' });
  B.cnx('K1', 'R1', 'R2'); B.cnx('K2', 'R1', 'R2');
  assert.deepEqual(extremosConexion(B.M, 'K1').sort(), ['R1', 'R2']);
  B.r('transporta', 'K1', 'F2'); B.r('transporta', 'K1', 'F3'); B.r('transporta', 'K2', 'F3');
  assert.deepEqual(coberturaFlujos(B.M).map(c => [c.flujo.id, c.enlaces.map(e => e.id), c.estado]),
    [['F1', [], 'SIN ASIGNAR'], ['F2', ['K1'], '1 ruta'], ['F3', ['K1', 'K2'], '2 rutas (redundante)']]);
});

test('impacto: conexión huérfana, «si cae» con los flujos de ruta única y recursos huérfanos de una P3', () => {
  const B = constructor(); B.n('N1'); B.n('N2'); ['R1', 'R2', 'R3', 'R4'].forEach(x => B.rec(x));
  B.flujo('F1', 'N1', 'N2', { criticidad: 'Media' }); B.flujo('F2', 'N1', 'N2', { contenido: 'Pistas', criticidad: 'Crítica' }); B.flujo('F3', 'N1', 'N2', { contenido: 'Voz' });
  B.cnx('K1', 'R1', 'R2'); B.cnx('K2', 'R1', 'R2'); B.cnx('K3', 'R3', 'R2');
  B.r('transporta', 'K1', 'F1'); B.r('transporta', 'K1', 'F2'); B.r('transporta', 'K1', 'F3'); B.r('transporta', 'K2', 'F3');
  B.vista('V1', 'P3', ['R1', 'R2', 'R3', 'R4', 'K1', 'K2', 'K3']);
  const I = impactoConexiones(B.M), por = id => I.conexiones.find(c => c.conexion.id === id);
  assert.deepEqual(por('K1').siCae.map(f => f.id), ['F2', 'F1']);      // Crítica primero; F3 tiene otra ruta
  assert.deepEqual(por('K2').siCae, []); assert.equal(por('K2').huerfano, false);
  assert.equal(por('K3').huerfano, true); assert.deepEqual(por('K1').flujos.map(f => f.id), ['F1', 'F2', 'F3']);
  assert.deepEqual(I.recursosHuerfanos.map(e => e.id), ['R3', 'R4']);   // R3 solo está en una conexión sin flujos
});

test('bloqueantes: nodo aislado, sin dueño, duplicado, contradictorio, horizonte y conexión mal formada', () => {
  const B = constructor(); ['N1', 'N2', 'N3', 'N4', 'N9'].forEach(x => B.n(x)); B.rec('R1'); B.rec('R2');
  B.r('intercambia', 'N1', 'N2');
  B.vista('L', 'L3', ['N1', 'N2', 'N3']);                                     // N3 aislado; N4 y N9 no están en ninguna L3
  B.f('F1'); B.r('emite', 'N1', 'F1');                                       // sin receptor
  B.f('F2'); B.r('emite', 'N1', 'F2'); B.r('recibe', 'F2', 'N2'); B.r('recibe', 'F2', 'N4');   // dos receptores
  B.flujo('F3', 'N1', 'N2', { contenido: 'Órdenes' }); B.flujo('F4', 'N1', 'N2', { contenido: ' ordenes ' });   // duplicados
  B.flujo('F5', 'N1', 'N2', { contenido: 'Pistas', clasificacion: 'SECRETO' }); B.flujo('F6', 'N1', 'N2', { contenido: 'Pistas' });   // contradictorios
  B.flujo('F7', 'N1', 'N2', { contenido: 'Voz', sentido: 'bidireccional' }); B.flujo('F8', 'N2', 'N1', { contenido: 'Voz' });   // duplicado cruzado
  B.flujo('F9', 'N1', 'N2', { contenido: 'Datos', horizonte: 'Actual' }); B.cnx('K1', 'R1', 'R2', { horizonte: 'Objetivo' }); B.r('transporta', 'K1', 'F9');
  B.flujo('F10', 'N1', 'N2', { contenido: 'Futuro', horizonte: 'Objetivo' }); B.cnx('K2', 'R1', 'R2', { horizonte: 'Actual' }); B.r('transporta', 'K2', 'F10');
  B.k('K3'); B.r('conecta', 'R1', 'K3');                                     // un solo extremo
  B.flujo('F11', 'N1', 'N9', { contenido: 'Retirado' }, ); B.M.elementos.get('F11').estado = 'Retirado'; B.f('F12', {}, { estado: 'Retirado' });
  assert.deepEqual(reglas(B.M), ['conexion-mal-formada:K3', 'flujo-contradictorio:F6', 'flujo-duplicado:F4', 'flujo-duplicado:F8',
    'flujo-sin-dueno:F1', 'flujo-sin-dueno:F2', 'horizonte-incoherente:F9', 'nodo-aislado:N3']);
  const d = bloqueantes(B.M).find(b => b.regla === 'flujo-duplicado' && b.elemento === 'F4');
  assert.deepEqual(d.relacionados.sort(), ['F3', 'N1', 'N2']); assert.equal(d.nivel, 'error');
  assert.match(d.texto, /F4.*F3/);
});

test('enlaces directos: se listan las «se conecta con» entre recursos', () => {
  const B = constructor(); B.rec('R1'); B.rec('P1', 'plataforma'); B.rec('R2');
  const x = B.r('conecta', 'R1', 'P1'); B.cnx('K1', 'R1', 'R2');
  assert.deepEqual(enlacesDirectos(B.M).map(r => r.id), [x]);
});

test('rendimiento: 300 flujos y 60 conexiones en menos de 200 ms', () => {
  const B = constructor();
  for (let i = 0; i < 40; i++) B.n('N' + i);
  for (let i = 0; i < 61; i++) B.rec('R' + i);
  for (let i = 0; i < 60; i++) B.cnx('K' + i, 'R' + i, 'R' + (i + 1));
  for (let i = 0; i < 300; i++) { B.flujo('F' + i, 'N' + (i % 40), 'N' + ((i + 7) % 40), { contenido: 'C' + i }); B.r('transporta', 'K' + (i % 60), 'F' + i); }
  B.vista('L', 'L3', [...Array(40).keys()].map(i => 'N' + i)); B.vista('P', 'P3', [...Array(61).keys()].map(i => 'R' + i));
  const t = performance.now();
  catalogoFlujos(B.M); coberturaFlujos(B.M); impactoConexiones(B.M); bloqueantes(B.M);
  assert.ok(performance.now() - t < 200, `${Math.round(performance.now() - t)} ms`);
});

/* ---- Operaciones con deshacer (Task 3) ---- */
import { afterEach } from 'node:test';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { crearDisposicion } from '../../app/modulos/arquitectura/js/barra.js';
import { crearFlujo, asignarConexiones, convertirEnlacesDirectos } from '../../app/modulos/arquitectura/js/flujos.js';

const abiertos = [];
afterEach(() => { abiertos.splice(0).forEach(x => x.parar()); });
async function almacen() {
  const A = await abrirModelo(new IoSimulado(new KvMemoria()), 'Z:/p', { quien: () => 'DEMO\\luis', cliente: 'A', sondeoMs: 50 });
  abiertos.push(A);
  const D = crearDisposicion({ almacen: A, colocacion: () => ({}), quien: () => 'DEMO\\luis' });
  const nuevo = (tipo, codigo, atributos) => A.crearElemento({ tipo, codigo, nombre: codigo, atributos }).then(e => e.id);
  return { A, D, nuevo, cuenta: tipo => [...A.modelo().relaciones.values()].filter(r => r.tipo === tipo).length };
}
const datosFlujo = { codigo: 'IE-1', nombre: 'Órdenes', atributos: { contenido: 'Órdenes', criticidad: 'Crítica' } };

test('crear un flujo crea su needline si falta, y deshacer lo quita todo en un paso', async () => {
  const { A, D, nuevo, cuenta } = await almacen();
  const n1 = await nuevo('nodo', 'N1'), n2 = await nuevo('nodo', 'N2');
  const { flujo, cambios } = await crearFlujo(A, { datos: datosFlujo, emisor: n1, receptor: n2 });
  assert.equal(cambios.length, 4);
  assert.equal(flujo.estado, 'Propuesto'); assert.equal(flujo.atributos.criticidad, 'Crítica');
  assert.deepEqual([cuenta('emite'), cuenta('recibe'), cuenta('intercambia')], [1, 1, 1]);
  await D.anotar('nuevo flujo', cambios);
  assert.equal(await D.deshacer(), true);
  assert.equal(A.modelo().elementos.has(flujo.id), false); assert.equal(A.modelo().relaciones.size, 0);
  const otra = await crearFlujo(A, { datos: { ...datosFlujo, codigo: 'IE-2' }, emisor: n2, receptor: n1 });
  assert.equal(otra.cambios.length, 4);
  const tercera = await crearFlujo(A, { datos: { ...datosFlujo, codigo: 'IE-3' }, emisor: n1, receptor: n2 });
  assert.equal(tercera.cambios.length, 3, 'con needline previa no crea otra');
});

test('asignar quita y pone «transporta»; deshacer y rehacer conservan los ids; si otro cambió, no se toca nada', async () => {
  const { A, D, nuevo } = await almacen();
  const n1 = await nuevo('nodo', 'N1'), n2 = await nuevo('nodo', 'N2'), r1 = await nuevo('recurso', 'R1'), r2 = await nuevo('recurso', 'R2');
  const k1 = await nuevo('conexion', 'K1'), k2 = await nuevo('conexion', 'K2');
  const { flujo } = await crearFlujo(A, { datos: datosFlujo, emisor: n1, receptor: n2 });
  const ts = () => [...A.modelo().relaciones.values()].filter(r => r.tipo === 'transporta').map(r => r.de + '>' + r.id).sort();
  await D.anotar('asignar', (await asignarConexiones(A, flujo.id, [k1, k2])).cambios);
  const antes = ts(); assert.equal(antes.length, 2);
  await D.anotar('asignar', (await asignarConexiones(A, flujo.id, [k2])).cambios);
  assert.deepEqual(ts().map(x => x.split('>')[0]), [k2]);
  assert.equal(await D.deshacer(), true); assert.deepEqual(ts(), antes);
  assert.equal(await D.rehacer(), true); assert.deepEqual(ts().map(x => x.split('>')[0]), [k2]);
  /* Otro usuario borra a mano la «transporta» de K2. Deshacer el paso 2 (reponer K1) sí se puede; deshacer el paso 1
     (quitar K1 y K2) ya no, porque K2 no está como se dejó: no se toca nada y K1 sigue. */
  const rk2 = [...A.modelo().relaciones.values()].find(r => r.tipo === 'transporta');
  await A.borrarRelacion(rk2.id);
  assert.equal(await D.deshacer(), true);
  assert.deepEqual(ts().map(x => x.split('>')[0]), [k1]);
  assert.equal(await D.deshacer(), false);
  assert.deepEqual(ts().map(x => x.split('>')[0]), [k1]);
  void r1; void r2;
});

test('convertir enlaces directos: una conexión con dos extremos por enlace, en la P3; deshacer lo devuelve como estaba', async () => {
  const { A, D, nuevo, cuenta } = await almacen();
  const r1 = await nuevo('recurso', 'R1'), r2 = await nuevo('recurso', 'R2'), p1 = await nuevo('plataforma', 'P1');
  await nuevo('conexion', 'CNX-1');
  const v = await A.crearVista({ codigoNaf: 'P3' }); await A.guardarVista({ ...A.modelo().vistas.get(v.id), elementos: [r1, r2, p1] });
  /* Formato anterior: se escriben como restauraciones porque crearRelacion ya no las admite. */
  const directa = id => A.restaurar('relaciones', { id, tipo: 'conecta', de: r1, a: id === 'REL-0100' ? r2 : p1, descripcion: '' });
  await directa('REL-0100'); await directa('REL-0101');
  assert.equal(enlacesDirectos(A.modelo()).length, 2);
  const { creados, cambios } = await convertirEnlacesDirectos(A, { quien: () => 'DEMO\\luis' });
  assert.deepEqual(creados.map(e => e.codigo), ['CNX-2', 'CNX-3']);
  const M = A.modelo();
  assert.equal(enlacesDirectos(M).length, 0);
  for (const k of creados) assert.equal(extremosConexion(M, k.id).length, 2);
  assert.ok(creados.every(k => M.vistas.get(v.id).elementos.includes(k.id)));
  await D.anotar('convertir', cambios);
  assert.equal(await D.deshacer(), true);
  assert.deepEqual(enlacesDirectos(A.modelo()).map(r => r.id), ['REL-0100', 'REL-0101']);
  assert.equal(cuenta('conecta'), 2);
  assert.ok(creados.every(k => !A.modelo().elementos.has(k.id) && !A.modelo().vistas.get(v.id).elementos.includes(k.id)));
});

test('convertir: la conexión entra en todas las P3 que tienen sus dos extremos', async () => {
  const { A, D } = await almacen();
  const r1 = await A.crearElemento({ tipo: 'recurso', codigo: 'R1', nombre: 'R1' }), r2 = await A.crearElemento({ tipo: 'recurso', codigo: 'R2', nombre: 'R2' });
  const vista = async els => { const v = await A.crearVista({ codigoNaf: 'P3' }); await A.guardarVista({ ...A.modelo().vistas.get(v.id), elementos: els }); return v.id; };
  const v1 = await vista([r1.id, r2.id]), v2 = await vista([r1.id, r2.id]), v3 = await vista([r1.id]);
  await A.restaurar('relaciones', { id: 'REL-0200', tipo: 'conecta', de: r1.id, a: r2.id, descripcion: '' });
  const { creados: [k], cambios } = await convertirEnlacesDirectos(A);
  const en = id => A.modelo().vistas.get(id).elementos.includes(k.id);
  assert.deepEqual([en(v1), en(v2), en(v3)], [true, true, false]);
  await D.anotar('convertir', cambios);
  assert.equal(await D.deshacer(), true); assert.deepEqual([en(v1), en(v2)], [false, false]);
  assert.equal(await D.rehacer(), true); assert.deepEqual([en(v1), en(v2), en(v3)], [true, true, false]);
});

test('software ↔ CNX ↔ software: dos extremos y no está mal formada', () => {
  const B = constructor(); B.rec('W1', 'software'); B.rec('W2', 'software'); B.cnx('K1', 'W1', 'W2');
  assert.deepEqual(extremosConexion(B.M, 'K1'), ['W1', 'W2']); assert.deepEqual(reglas(B.M), []);
});

test('una conexión de energía sin flujos no es huérfana ni lo son sus extremos', () => {
  const B = constructor(); B.rec('R1'); B.rec('R2'); B.rec('R3'); B.cnx('K1', 'R1', 'R2', { naturaleza: 'Energía' }); B.cnx('K2', 'R2', 'R3'); B.vista('V', 'P3', ['R1', 'R2', 'R3', 'K1', 'K2']);
  const imp = impactoConexiones(B.M);
  assert.deepEqual(imp.conexiones.map(c => c.huerfano), [false, true]); assert.deepEqual(imp.recursosHuerfanos.map(e => e.id), ['R3']);
});
