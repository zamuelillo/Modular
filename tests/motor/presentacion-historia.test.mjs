// Coherencia de la historia del proyecto de presentación ATALAYA-200 (antes de convertirla en datos de cada módulo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { historia, ESTRELLA } from '../../herramientas/presentacion/historia.mjs';
import { SUELTOS_PREVISTOS } from '../../herramientas/presentacion/excepciones.mjs';

const F = '2026-12-07', H = historia(F);
const dias = f => Math.round((Date.parse(f + 'T12:00:00Z') - Date.parse(F + 'T12:00:00Z')) / 864e5);

test('todo requisito tiene método y una actividad de V&V del tipo que pide su método', () => {
  for (const r of H.requisitos) {
    assert.match(r.metodo, /^[TDAI]$/, r.id);
    const acts = H.vv.filter(a => a.requisitos.includes(r.id));
    assert.ok(acts.length, `${r.id} sin actividad`);
    if (r.metodo === 'A') assert.ok(acts.some(a => a.tipo === 'analisis'), `${r.id} (A) sin análisis`);
    if (r.metodo === 'I') assert.ok(acts.some(a => a.tipo === 'inspeccion'), `${r.id} (I) sin inspección`);
  }
});
test('padres y sistemas existen, y el volumen es el del diseño', () => {
  const ids = new Set(H.requisitos.map(r => r.id)), sis = new Set(H.sistemas.map(s => s.codigo));
  for (const r of H.requisitos) { assert.ok(!r.padre || ids.has(r.padre), r.id); assert.ok(sis.has(r.sistema), r.id); }
  assert.ok(H.requisitos.length >= 30 && H.requisitos.length <= 50, String(H.requisitos.length));
  assert.ok(H.pbs.length >= 18 && H.pbs.length <= 30, String(H.pbs.length));
  assert.ok(H.vv.length >= 10 && H.vv.some(a => a.tipo === 'analisis') && H.vv.some(a => a.tipo === 'inspeccion'));
  assert.ok(H.calificacion.requisitos.length >= 20 && H.calificacion.requisitos.length <= 40);
});
test('todo nodo hoja de la PBS tiene requisitos y todo requisito está en algún nodo', () => {
  const padres = new Set(H.pbs.map(n => n.padre).filter(Boolean));
  for (const n of H.pbs) if (!padres.has(n.id)) assert.ok(n.requisitos.length, `hoja ${n.id} sin requisitos`);
  const asignados = new Set(H.pbs.flatMap(n => n.requisitos));
  for (const r of H.requisitos) assert.ok(asignados.has(r.id), `${r.id} sin nodo`);
});
test('las partidas son de actividades de la EDT y las actividades de nodos de la PBS', () => {
  const edt = new Set(H.edt.map(t => t.id)), nodos = new Set(H.pbs.map(n => n.id));
  for (const k of Object.keys(H.costes.partidas)) assert.ok(edt.has(k), k);
  for (const t of H.edt) assert.ok(nodos.has(t.nodo), t.id);
  for (const r of H.costes.reales) assert.ok(edt.has(r.actividad) && r.fecha <= F, JSON.stringify(r));
  const rep = H.costes.reales.filter(r => r.actividad === 'ATA-VUE-T1' && r.categoria === 'subcontratación');
  assert.ok(rep.some(r => /Repetición/.test(r.concepto) && r.importe >= 15000), 'la repetición del vuelo se ve en Costes');
});
test('la normativa se demuestra con actividades de V&V y los elementos cuelgan de la PBS', () => {
  const acts = new Set(H.vv.map(a => a.id)), els = new Set(H.calificacion.elementos.map(e => e.id)), nodos = new Set(H.pbs.map(n => n.id));
  for (const q of H.calificacion.requisitos) { assert.ok(acts.has(q.actividad), q.titulo); assert.ok(els.has(q.elemento), q.titulo); }
  for (const e of H.calificacion.elementos) assert.ok(nodos.has(e.nodoPbs), e.id);
  for (const a of H.vv) assert.ok(a.requisitos.length || H.calificacion.requisitos.some(q => q.actividad === a.id), `${a.id} no verifica nada`);
});
test('capacidades con requisitos salvo las previstas sueltas', () => {
  const sueltas = new Set(SUELTOS_PREVISTOS.filter(s => s.regla === 'capacidad-sin-definir').map(s => s.ref.replace(/^road:/, '')));
  for (const c of H.roadmap.capacidades) assert.equal(c.requisitos.length === 0, sueltas.has(c.id), c.id);
});
test('la historia del requisito estrella: falla el vuelo, cambia el requisito, se repite el vuelo', () => {
  assert.equal(H.cambio.requisito, ESTRELLA);
  const sys1 = H.vv.find(a => a.id === 'SYS-01').ejecuciones;
  assert.deepEqual(sys1.map(e => e.resultado), ['FALLO', 'OK']);
  assert.ok(sys1[0].fecha < H.cambio.fecha && H.cambio.fecha < sys1[1].fecha);
  assert.ok(H.lineaBaseRequisitos.fecha < sys1[0].fecha, 'la línea base es anterior al cambio');
});
test('determinista y con fechas dentro de ±200 días', () => {
  assert.deepEqual(historia(F), H);
  const fechas = JSON.stringify(H).match(/\d{4}-\d{2}-\d{2}/g);
  for (const f of fechas) assert.ok(Math.abs(dias(f)) <= 200, f);
});
