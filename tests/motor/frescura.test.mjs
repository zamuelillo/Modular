// Fecha de los datos (2.0.36): cada bloque del Cuadro, el panel de trazas y Conexiones dicen de cuándo son los datos que
// enseñan, y avisan en ámbar cuando tienen más de 3 días.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as F from '../../app/motor/frescura.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { publicarResumen } from '../../app/motor/almacen/resumen.js';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import { carpetaAlmacen } from '../../app/modulos/requisitos/js/publico.js';

globalThis.location = globalThis.location || { search: '' };
const P = PR.CARPETA_DEMO, H = 36e5;

test('fechaDe: «generado» de un resumen o «actualizado» de un documento', () => {
  assert.equal(F.fechaDe({ generado: '2026-12-01T10:00:00.000Z', actualizado: 'x' }), '2026-12-01T10:00:00.000Z');
  assert.equal(F.fechaDe({ actualizado: '2026-12-02T10:00:00.000Z' }), '2026-12-02T10:00:00.000Z');
  assert.equal(F.fechaDe({}), null);
  assert.equal(F.fechaDe(null), null);
});

test('textoFecha: «datos del dd/mm hh:mm» en hora local; sin fecha, «sin fecha»', () => {
  assert.equal(F.textoFecha(new Date(2026, 11, 3, 9, 5).toISOString()), 'datos del 03/12 09:05');
  assert.equal(F.textoFecha(null), 'sin fecha');
  assert.equal(F.textoFecha('no es una fecha'), 'sin fecha');
});

test('antiguo: más de 3 días; una fecha ausente no es antigua', () => {
  const ahora = Date.parse('2026-12-12T12:00:00Z');
  assert.equal(F.UMBRAL_DIAS, 3);
  assert.equal(F.antiguo(new Date(ahora - 72 * H - 1000).toISOString(), ahora), true);
  assert.equal(F.antiguo(new Date(ahora - 71 * H).toISOString(), ahora), false);
  assert.equal(F.antiguo(null, ahora), false);
  assert.equal(F.diasDesde(new Date(ahora - 5 * 24 * H).toISOString(), ahora), 5);
});

test('fechasModulos: resumen publicado de cada módulo, y el documento de Requisitos y de Roadmap', async () => {
  const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true });
  const reqF = '2026-12-05T08:00:00.000Z', roadF = '2026-12-06T08:00:00.000Z';
  await io.escribir((await carpetaAlmacen(io, P)) + '/requisitos.json', JSON.stringify({ formato: M.FORMATO, revision: 3, actualizado: reqF, requisitos: {}, sistemas: {} }));
  const road = JSON.parse((await io.leer(P + '/roadmap/roadmap.json')).texto); road.actualizado = roadF;
  await io.escribir(P + '/roadmap/roadmap.json', JSON.stringify(road));
  await publicarResumen(io, P + '/vv/resumen.json', { formato: 'x', ensayos: [] });
  const f = await F.fechasModulos(io, P);
  assert.equal(f.requisitos, reqF);
  assert.equal(f.roadmap, roadF);
  assert.ok(Date.now() - Date.parse(f.vv) < 60000, 'V&V: el generado de su resumen');
  assert.ok(!('cuadro' in f), 'el Cuadro no publica datos');
});

test('lineaFechas: una entrada por módulo, ámbar las de más de 3 días', () => {
  const ahora = Date.parse('2026-12-12T12:00:00Z');
  const l = F.lineaFechas({ vv: new Date(ahora - 4 * 24 * H).toISOString(), requisitos: new Date(ahora - H).toISOString(), costes: null }, ['requisitos', 'vv', 'costes'], ahora);
  assert.deepEqual(l.map(x => [x.modulo, x.antiguo]), [['requisitos', false], ['vv', true], ['costes', false]]);
  assert.match(l[1].texto, /^datos del \d\d\/\d\d \d\d:\d\d$/);
  assert.equal(l[1].dias, 4);
  assert.equal(l[2].texto, 'sin fecha');
});
