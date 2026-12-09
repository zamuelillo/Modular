// Requisitos nuevos por CSV (no de DOORS): plantilla, columnas, análisis y aplicación. Entran como Propuesto.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../../app/modulos/requisitos/js/csv-nuevos.js';
import * as D from '../../app/modulos/requisitos/js/doors.js';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as PR from '../../app/motor/proyecto.js';
import * as RQP from '../../app/modulos/requisitos/js/publico.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1', ana = PR.DEMO_USUARIOS[0];
async function demo() { const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true }); return RQP.leerOficial(io, P); }
const leer = csv => D.leerCsv(csv);
const analizar = (d, csv) => { const c = leer(csv); return N.analizar(d, c.filas, N.proponerColumnas(c.cabeceras)); };
const nuevos = (d0, d) => Object.values(d.requisitos).filter(r => !d0.requisitos[r.uid]);

test('plantilla: cabeceras, BOM, separador ; y ejemplos con sistemas del proyecto que se importan sin error', async () => {
  const d = await demo(), t = N.plantilla(d);
  assert.ok(t.startsWith('﻿'));
  const c = leer(D.decodificar(t));
  assert.deepEqual(c.cabeceras, ['Texto*', 'Sistema*', 'Nivel*', 'Título', 'Tipo', 'Padre', 'Métodos', 'Justificación', 'Notas']);
  assert.equal(c.filas.length, 2);
  const codigos = Object.values(d.sistemas).map(s => s.codigo);
  for (const f of c.filas) assert.ok(codigos.includes(f.celdas['Sistema*']));
  const a = N.analizar(d, c.filas, N.proponerColumnas(c.cabeceras));
  assert.equal(a.resumen.errores, 0); assert.equal(a.resumen.nuevos, 2);
});

test('proponerColumnas: con asterisco, sin tildes y en inglés', () => {
  const c = N.proponerColumnas(['Texto*', 'SISTEMA', 'nivel', 'Titulo', 'Metodos', 'Justificacion', 'Parent', 'Type', 'Notes']);
  assert.deepEqual(c, { texto: 'Texto*', sistema: 'SISTEMA', nivel: 'nivel', titulo: 'Titulo', tipo: 'Type', padre: 'Parent', metodos: 'Metodos', justificacion: 'Justificacion', notas: 'Notes' });
  assert.deepEqual(Object.keys(N.proponerColumnas(['Requirement', 'System', 'Level'])).sort(), [...N.CAMPOS].sort());
  assert.equal(N.proponerColumnas(['Requirement', 'System', 'Level']).texto, 'Requirement');
});

test('importar: Propuesto, autor quien importa, ID de Vértice, EARS, padre y planes por método', async () => {
  const d0 = await demo(), padre = Object.values(d0.requisitos).find(r => r.estado !== 'Eliminado' && r.sistema);
  const sis = Object.values(d0.sistemas).find(s => s.uid === padre.sistema);
  const csv = `Texto*;Sistema*;Nivel*;Título;Padre;Métodos;Notas\nWhen the link is lost, the UAV shall return home.;${sis.codigo};l1;Retorno;${padre.id};T, Analysis;del cliente\nEl equipo debe pesar poco.;${sis.nombre};L2;;;;\n`;
  const a = analizar(d0, csv);
  assert.deepEqual([a.resumen.nuevos, a.resumen.errores, a.resumen.planes], [2, 0, 2]);
  const d = N.aplicar(M.clone(d0), a, { cuenta: ana.cuenta, fichero: 'cliente.csv' });
  const [r1, r2] = nuevos(d0, d).sort((x, y) => x.titulo === 'Retorno' ? -1 : 1);
  assert.equal(r1.estado, 'Propuesto'); assert.equal(r2.estado, 'Propuesto');
  assert.equal(r1.autor, ana.cuenta); assert.equal(r1.rev, 1); assert.equal(r1.ver, 1);
  assert.equal(r1.nivel, 'L1'); assert.equal(r1.sistema, sis.uid); assert.equal(r1.padre, padre.uid);
  assert.match(r1.id, new RegExp(`^${sis.codigo}-L1-\\d{3}$`)); assert.notEqual(r1.id, r2.id);
  assert.equal(r1.modo, 'ears'); assert.equal(r2.modo, 'libre');
  assert.equal(r1.notas, 'del cliente'); assert.equal(r1.doors, undefined);
  assert.equal(r2.titulo, 'El equipo debe pesar poco.');
  const planes = M.planesDe(d, r1.uid);
  assert.deepEqual(planes.map(p => p.metodo).sort(), ['A', 'T']);
  assert.ok(planes.every(p => p.estadoVV === 'No probado' && p.fase === d0.config.fases[0] && p.moc === 4));
  const regs = d.registro.filter(e => e.tipo === 'importacion-csv-requisito');
  assert.deepEqual(regs.map(e => e.id).sort(), [r1.id, r2.id].sort());
  assert.ok(regs.every(e => e.estadoA === 'Propuesto' && /cliente\.csv/.test(e.detalle) && e.cuenta === ana.cuenta));
});

test('errores y avisos: falta texto, sistema/nivel/padre desconocidos, tipo y método ignorados, duplicados', async () => {
  const d0 = await demo(), ex = Object.values(d0.requisitos).find(r => r.estado !== 'Eliminado' && r.texto && r.sistema);
  const sis = Object.values(d0.sistemas).find(s => s.uid === ex.sistema).codigo;
  const csv = `Texto;Sistema;Nivel;Tipo;Padre;Métodos\n;${sis};L0;;;\nUno.;NOEXISTE;L0;;;\nDos.;${sis};L7;;;\nTres.;${sis};L0;;XX-L0-999;\nCuatro.;${sis};L0;Raro;;T,Z\n"${ex.texto}";${sis};L1;;;\nCinco.;${sis};L0;;;\ncinco. ;${sis};L0;;;\n`;
  const a = analizar(d0, csv), f = a.filas;
  assert.match(f[0].errores.join(), /Falta el texto/);
  assert.match(f[1].errores.join(), /Sistema desconocido: NOEXISTE/);
  assert.match(f[2].errores.join(), /Nivel desconocido: L7/);
  assert.match(f[3].errores.join(), /Padre inexistente: XX-L0-999/);
  assert.equal(f[4].accion, 'nuevo'); assert.match(f[4].avisos.join(), /Tipo desconocido: Raro/); assert.match(f[4].avisos.join(), /Método desconocido: Z/);
  assert.deepEqual(f[4].planes.map(p => p.metodo), ['T']);
  assert.match(f[5].avisos.join(), new RegExp(`Posible duplicado de ${ex.id}`));
  assert.match(f[7].avisos.join(), /Posible duplicado de la línea 8/);
  assert.equal(a.resumen.errores, 4);
  assert.throws(() => N.aplicar(M.clone(d0), a, { cuenta: ana.cuenta }), /no se importa nada/);
});

test('informe CSV de la vista previa', async () => {
  const d0 = await demo(), sis = Object.values(d0.sistemas)[0].codigo;
  const inf = N.informe(analizar(d0, `Texto;Sistema;Nivel\nA "x";${sis};L0\n;${sis};L0\n`));
  assert.ok(inf.startsWith('﻿'));
  const c = leer(D.decodificar(inf));
  assert.deepEqual(c.cabeceras, ['linea', 'accion', 'titulo', 'errores', 'avisos']);
  assert.deepEqual(c.filas.map(x => x.celdas.accion), ['Nuevo', 'Error']);
});

test('quién importa: Técnico, Responsable y Administrador', () => {
  assert.equal(N.puedeImportar(['autor']), true);
  assert.equal(N.puedeImportar(['autoridad']), true);
  assert.equal(N.puedeImportar(['admin']), true);
  assert.equal(N.puedeImportar(['validador']), false);
  assert.equal(N.puedeImportar([]), false);
});
