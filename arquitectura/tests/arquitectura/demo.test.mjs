import test from 'node:test';
import { leerAjustes, guardarAjustes } from '../../app/modulos/arquitectura/js/ajustes.js';
import assert from 'node:assert/strict';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { sembrarDemo } from '../../app/modulos/arquitectura/js/demo.js';

const P = 'Z:/proyecto', usuarios = [{ cuenta: 'DEMO\\ana', nombre: 'Ana' }];
const contar = async kv => { const A = await abrirModelo(new IoSimulado(kv), P, { sondeoMs: 3600000 }); const n = { e: A.modelo().elementos.size, v: A.modelo().vistas.size }; A.parar(); return n; };

test('sembrarDemo siembra una vez y no duplica', async () => {
  const kv = new KvMemoria();
  assert.equal(await sembrarDemo(new IoSimulado(kv), P, usuarios), true);
  const n = await contar(kv);
  assert.equal(n.v, 7);
  assert.equal(await sembrarDemo(new IoSimulado(kv), P, usuarios), false);
  assert.deepEqual(await contar(kv), n);
});

test('sembrarDemo no duplica si una siembra anterior se cortó antes de crear las vistas', async () => {
  const kv = new KvMemoria(), A = await abrirModelo(new IoSimulado(kv), P, { sondeoMs: 3600000 });
  await A.crearElemento({ tipo: 'capacidad', nombre: 'a medias' }); A.parar();
  assert.equal(await sembrarDemo(new IoSimulado(kv), P, usuarios), false);
  assert.deepEqual(await contar(kv), { e: 1, v: 0 });
});

import { matrizActividades, huecos } from '../../app/modulos/arquitectura/js/asignacion.js';
import { esExterno } from '../../app/modulos/arquitectura/js/catalogo.js';
import { coberturaFlujos, impactoConexiones, bloqueantes } from '../../app/modulos/arquitectura/js/flujos.js';
test('la demo trae una L3 con flujos y una P3 con conexiones que enseñan cada caso', async () => {
  const kv = new KvMemoria();
  await sembrarDemo(new IoSimulado(kv), P, usuarios);
  const A = await abrirModelo(new IoSimulado(kv), P, { sondeoMs: 3600000 }), M = A.modelo(); A.parar();
  const vista = c => [...M.vistas.values()].find(v => v.codigoNaf === c), tipos = v => v.elementos.map(id => M.elementos.get(id).tipo).sort();
  assert.deepEqual(tipos(vista('L3')), ['nodo', 'nodo', 'nodo', 'nodo']);
  assert.deepEqual(tipos(vista('P3')), ['conexion', 'conexion', 'conexion', 'interfazRecurso', 'interfazRecurso', 'plataforma', 'recurso', 'recurso', 'recurso']);
  assert.equal([...M.elementos.values()].filter(e => e.tipo === 'informacion').length, 6);
  const cob = coberturaFlujos(M);
  assert.equal(cob.filter(c => c.estado === 'SIN ASIGNAR').length, 1);
  assert.equal(cob.filter(c => c.estado.includes('redundante')).length, 1);
  assert.equal(impactoConexiones(M).conexiones.filter(c => c.huerfano).length, 1);
  assert.deepEqual(bloqueantes(M).map(b => b.regla), ['flujo-duplicado']);
  /* L4-P4: una actividad por función, otra directa y otra solo por servicio; J2 sin recurso; el MCC y su buque, externos. */
  assert.deepEqual(tipos(vista('L4-P4')), ['actividad', 'actividad', 'actividad', 'funcion', 'recurso', 'software', 'software']);
  const formas = matrizActividades(M).filas.map(f => f.celdas.map(c => (c.funciones.length ? '●' : '') + (c.directa ? '○' : '') + (c.servicios.length ? '◇' : '')).filter(Boolean));
  assert.deepEqual(formas, [['●◇'], ['○◇'], ['◇']]);
  assert.deepEqual([...M.elementos.values()].filter(esExterno).map(e => e.codigo).sort(), ['L3-3', 'P3-4']);
  assert.deepEqual(huecos(M).map(h => [h.regla, M.elementos.get(h.elemento).codigo]), [['nodo-sin-recurso', 'L3-4'], ['realizacion-directa', 'L4-2']]);
});

import { componentes, fronteras, cambios } from '../../app/modulos/arquitectura/js/acuerdos.js';
test('demo: los seis casos de ICD y contratos', async () => {
  const kv = new KvMemoria(); await sembrarDemo(new IoSimulado(kv), P, usuarios);
  const A = await abrirModelo(new IoSimulado(kv), P, { sondeoMs: 3600000 }), M = A.modelo(), sin = () => []; A.parar();
  const icd = new Map(componentes(M, sin).map(c => [c.componente.codigo, c])), ctr = fronteras(M, sin).map(f => [f.lados.map(l => l.map(e => e.codigo).join('+')).join(' '), f.estado]);
  assert.equal(icd.get('P3-1').estado, 'Aprobado v1, con cambios'); assert.equal(icd.get('P3-1').interfaces.length, 2); assert.equal(icd.get('P3-3').estado, 'SIN ICD');
  assert.match(icd.get('P3-4').estado, /^DEL PROVEEDOR · ICD-NAV-07 ed\. 3$/);
  assert.deepEqual(ctr, [['P3-1 P3-4', 'Aprobado v1, con cambios'], ['P3-1+P3-3 P3-4', 'SIN DEFINIR'], ['P3-1 P3-2', 'Borrador'], ['P3-2 P3-3', 'SIN CONTRATO']]);
  assert.deepEqual(cambios(M, icd.get('P3-1').acuerdo, sin), ['IFR-1 · Capacidad: 4 Mbit/s → 8 Mbit/s']);
});

import * as PR from '../../app/motor/proyecto.js';
import { listaPresupuestos } from '../../app/modulos/arquitectura/js/presupuestos.js';
import { listaAsr, listaAdr } from '../../app/modulos/arquitectura/js/decisiones.js';
import { leerRequisitos } from '../../app/modulos/arquitectura/js/trazas.js';
test('demo: los casos de ASR y ADR, también sin Requisitos', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv); await PR.asegurarDemo(io, P, { cualquiera: true });
  const abrir = async (i) => { const A = await abrirModelo(i, P, { sondeoMs: 3600000 }); A.parar(); return A.modelo(); }, M = await abrir(io), Q = await leerRequisitos(io, P), asrs = listaAsr(M, Q), adrs = listaAdr(M, Q);
  assert.deepEqual(asrs.map(a => [a.estado, !!a.porRevisar]).sort(), [['Confirmado', false], ['Confirmado', true], ['Propuesto', false]]);
  assert.deepEqual(adrs.map(a => [a.id, a.estado, a.porRevisar.length, a.elementosPorRevisar.length]), [['ADR-0001', 'Sustituido', 0, 0], ['ADR-0002', 'Aceptado', 0, 1], ['ADR-0003', 'En revisión', 0, 0]]);
  assert.equal(adrs[1].adr.asrs.length, 1); assert.deepEqual(bloqueantes(M).map(b => b.regla), ['flujo-duplicado']);
  assert.deepEqual(listaPresupuestos(M, Q).map(f => [f.id, f.estado, !!f.porRevisar]), [['PTO-0001', 'Dentro', false], ['PTO-0002', 'Excedido', false], ['PTO-0003', 'Riesgo aceptado', false], ['PTO-0004', 'Dentro', true]]);
  const kv2 = new KvMemoria(); await sembrarDemo(new IoSimulado(kv2), P, usuarios); const M2 = await abrir(new IoSimulado(kv2));
  assert.equal(listaAsr(M2, null).length, 0); assert.deepEqual(listaAdr(M2, null).map(a => a.estado), ['Sustituido', 'Aceptado', 'En revisión']); assert.equal(M2.presupuestos.size, 0);
});

test('la demo usa UML, lleva un ejemplo de «especializa» y no pisa unos ajustes que ya estén', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv);
  await sembrarDemo(io, P, [{ cuenta: 'DEMO\\ana' }]); assert.equal((await leerAjustes(io, P)).notacion, 'uml');
  const A = await abrirModelo(io, P, { sondeoMs: 3600000 }), M = A.modelo(); A.parar();
  assert.deepEqual([...M.relaciones.values()].filter(r => r.tipo === 'especializa').map(r => [M.elementos.get(r.de).codigo, M.elementos.get(r.a).codigo]), [['S1-1', 'S1-4'], ['S1-3', 'S1-4']]);
  assert.ok([...M.vistas.values()].find(v => v.codigoNaf === 'S1').elementos.includes([...M.elementos.values()].find(e => e.codigo === 'S1-4').id));
  const otro = new IoSimulado(new KvMemoria()); await guardarAjustes(otro, P, { notacion: 'archimate', perfil: 'Estricto' }, { por: 'x' });
  await sembrarDemo(otro, P, [{ cuenta: 'DEMO\\ana' }]); assert.deepEqual(await leerAjustes(otro, P).then(a => [a.notacion, a.perfil]), ['archimate', 'Estricto']);
});
