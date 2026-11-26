// Migración desde la carpeta compartida (formato de Vértice y del Redactor) con informe de discrepancias.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import { Sincronizador, LocalMemoria } from '../../app/modulos/requisitos/js/sync.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { recolectar, leerOrigenes, opcionesPorDefecto, planificar, aplicarMigracion, informeCSV, informeAgrupado } from '../../app/modulos/requisitos/js/migracion.js';

const ORIGEN = '//servidor/Vertice-datos';
const env = (k, d, por = 'DOM\\marta', ts = '2026-10-01T10:00:00Z') => JSON.stringify({ k, v: 3, por, ts, d });

async function carpetaVertice(kv) {
  const io = new IoSimulado(kv);
  const P = ORIGEN + '/vertice/proyectos';
  await io.escribir(P + '/uav.json', env('proyectos/uav', { id: 'uav', proyecto: { nombre: 'UAV-X1' },
    niveles: [{ req: 'N' }, { req: 'S' }, { req: 'SS' }, { req: 'C' }],
    subsistemas: [{ id: 'UAV', nombre: 'UAV-X1', padre: null }, { id: 'GNC', nombre: 'Guiado', padre: 'UAV' }, { id: 'COM', nombre: 'Comunicaciones', padre: 'UAV' }] }));
  const R = (id, nivel, texto, ss, metodo, padre, extra = {}) => io.escribir(`${P}/uav/requisitos/${id}.json`, env('requisitos/' + id, { id, nivel, texto, ss, metodo, padre, crit: 'Alta', rev: 1, hist: [{ rev: 1, fecha: '2026-09-01T08:00:00Z', autor: 'DOM\\marta' }], ...extra }));
  await R('N-01', 'N', 'Realizar misiones de inspección de 45 min', 'UAV', 'T', '');
  await R('S-01', 'S', 'Autonomía ≥ 45 min con 2 kg de carga', 'UAV', 'T', 'N-01');
  await R('S-03', 'S', 'Retorno a casa en ≤ 3 s tras pérdida de enlace', 'GNC', 'T', 'N-01');
  await R('SS-04', 'SS', 'Detección de pérdida de enlace en ≤ 1 s', 'COM', 'T', 'S-03');
  await R('SS-09', 'SS', 'Modelo dinámico validado', 'GNC', 'S', 'S-03');
  await R('SS-10', 'SS', 'Requisito retirado', 'GNC', 'A', 'S-03', { estado: 'retirado' });
  await R('C-01', 'C', 'Latencia del autopiloto ≤ 5 ms', 'NAV', 'A', 'SS-99');
  const A = (id, nombre, entorno, verifica, tipo) => io.escribir(`${P}/uav/ensayos/${id}.json`, env('ensayos/' + id, { id, nombre, entorno, verifica, tipo, nivel: 'I', criterios: [] }));
  await A('I-04', 'Inyección de pérdida de enlace', 'HIL', ['SS-04'], 'ensayo');
  await A('SYS-03', 'Retorno en simulación', 'SIL', ['S-03'], 'ensayo');
  await A('VAL-01', 'Vuelo de autonomía', 'Vuelo', ['S-01', 'N-01'], 'ensayo');
  // un .md del Redactor en otra carpeta y un fichero que no es nada
  await io.escribir(ORIGEN + '/redactor/requisitos/SS-20.md', '---\nesquema: 2\nid: SS-20\nnivel: SS\nsubsistema: COM\nsource_node: S-03\nsource_tipo: req\nmetodo: I\ntexto: "The datalink shall weigh ≤ 0.35 kg."\nestado: Vigente\nactualizado: 2026-11-20T10:00:00Z\n---\n# SS-20\n\n## Justificación\n\nPresupuesto de masa.\n');
  await io.escribir(ORIGEN + '/otros/notas.json', '{"hola":1}');
  return io;
}

test('migración desde la carpeta compartida con informe de discrepancias', async () => {
  const kvOrigen = new KvMemoria(); const ioOrigen = await carpetaVertice(kvOrigen);
  const ficheros = await recolectar(ioOrigen, ORIGEN);
  const O = leerOrigenes(ficheros);
  assert.deepEqual([...O.fuentes].sort(), ['Redactor (.md)', 'Vértice']);
  assert.equal(O.requisitos.length, 8); assert.equal(O.actividades.length, 3);
  const op = opcionesPorDefecto(O);
  assert.deepEqual(op.niveles, { N: 'L0', S: 'L0', SS: 'L1', C: 'L2' });
  // almacén destino
  const kv = new KvMemoria(), ident = { cuenta: 'DOM\\ana', equipo: 'PC1' };
  const s = new Sincronizador({ io: new IoSimulado(kv, { ident }), local: new LocalMemoria(), ident, carpeta: '//srv/req' }); s.programar = () => {};
  await s.iniciar(); await s.crearAlmacen({ nombre: 'UAV', codigo: 'UAV' });
  const { out, informe } = planificar(O, s.oficial, op, ident.cuenta);
  const R = id => out.requisitos.find(r => r.id === id), P = id => out.planesVV.filter(p => p.requisito === R(id).uid);
  assert.equal(out.requisitos.length, 8);
  assert.equal(R('SS-10').estado, 'Eliminado');
  assert.equal(R('SS-04').padre, R('S-03').uid);
  assert.equal(R('S-01').padre, null, 'N-01 y S-01 quedan en L0: no puede ser padre');
  assert.ok(out.relaciones.some(l => l.de === R('S-01').uid && l.a === R('N-01').uid && l.tipo === 'refina'));
  // Simulación → Análisis/MOC 8 (entorno SIL), HIL → MOC 4, Vuelo → MOC 6; S ambigua no se migra
  assert.deepEqual(P('S-03').map(p => [p.metodo, p.moc]), [['A', 8]]);
  assert.deepEqual(P('SS-04').map(p => [p.metodo, p.moc]), [['T', 4]]);
  assert.deepEqual(P('S-01').map(p => [p.metodo, p.moc]), [['T', 6]]);
  assert.equal(P('SS-09').length, 0);
  assert.deepEqual(P('SS-20').map(p => [p.metodo, p.moc]), [['I', 7]]);
  const tipos = new Set(informe.discrepancias.map(d => d.tipo));
  for (const t of ['Método S ambiguo', 'Sin tipo', 'Padre no encontrado', 'Sistema sin definición', 'Simulación → Análisis / MOC 8', 'Fichero ignorado', 'Padre en el mismo nivel'])
    assert.ok(tipos.has(t), 'falta la discrepancia ' + t);
  assert.equal(informe.resumen.simulacionAMOC8, 1);
  assert.match(informeCSV(informe), /^﻿nivel;tipo;requisito;detalle;fichero/);
  assert.equal(informeAgrupado(informe)[0].nivel, 'aviso');
  // Con «S significa Simulación», SS-09 pasa a Análisis/MOC 8
  const p2 = planificar(O, s.oficial, { ...op, sSignificaSimulacion: true }, ident.cuenta);
  assert.deepEqual(p2.out.planesVV.filter(p => p.requisito === p2.out.requisitos.find(r => r.id === 'SS-09').uid).map(p => [p.metodo, p.moc]), [['A', 8]]);
  // Publicar la migración como una revisión, con evento en el registro
  await s.publicarDocumento(async d => aplicarMigracion(d, out), { tipo: 'migracion', detalle: 'Migración de prueba', resumen: informe.resumen });
  assert.equal(Object.keys(s.oficial.requisitos).length, 8); assert.equal(s.oficial.registro.at(-1).tipo, 'migracion');
  assert.equal((await M.verificarRegistro(s.oficial)).ok, true);
  // El origen no se modifica y repetir no duplica
  assert.equal((await recolectar(ioOrigen, ORIGEN)).length, ficheros.length);
  const p3 = planificar(leerOrigenes(ficheros), s.oficial, op, ident.cuenta);
  assert.equal(p3.out.requisitos.length, 0); assert.equal(p3.informe.discrepancias.filter(d => d.tipo === 'Ya existe en el almacén').length, 8);
});
