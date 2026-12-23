import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../../app/modulos/arquitectura/js/decisiones.js';
import { validar } from '../../app/modulos/arquitectura/js/validacion.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const TIPO = { R: 'recurso', K: 'conexion', N: 'nodo' };
function modelo(ids = '') {
  const elementos = new Map(ids.split(' ').filter(Boolean).map(id => [id, { id, codigo: id, nombre: 'n' + id, tipo: TIPO[id[0]], estado: 'Propuesto', capaC3: 'SMC', atributos: {} }]));
  return { elementos, relaciones: new Map(), vistas: new Map(), acuerdos: new Map(), decisiones: new Map() };
}
/* reqs('A:1', 'B:2:SEG:Rechazado') → Map<ref, requisito> */
const reqs = (...xs) => new Map(xs.map(x => { const [id, n, tipoReq = 'PRE', estado = 'Aprobado'] = x.split(':'), ref = 'req:' + id; return [ref, { ref, titulo: 't' + id, version: 'rev ' + n, estado, tipoReq }]; }));
const poner = (M, d) => { M.decisiones.set(d.id, d); return d; };
const propuesto = (M, Q, id, previo = null) => poner(M, D.proponer(previo, { requisito: Q.get('req:' + id), driver: 'Rendimiento', motivo: 'porque sí' }, 'ana'));
const confirmado = (M, Q, id) => { const a = M.decisiones.get(D.idAsr('req:' + id)) || propuesto(M, Q, id), requisito = Q.get('req:' + id); return poner(M, D.confirmar(a, { requisito, visto: D.firmaAsr(a, requisito), cuenta: 'eva' })); };
const TEXTO = { titulo: 'Bus', contexto: 'c', alternativas: 'a', decision: 'd', consecuencias: 'q', riesgos: '' };
const borrador = (M, id, datos = {}) => poner(M, { ...D.adrNuevo({ ...TEXTO, ...datos }, 'ana'), id });
const enRevision = (M, id, datos) => poner(M, D.aRevisionAdr(M.decisiones.get(id) || borrador(M, id, datos), 'ana'));
const aceptado = (M, Q, id, datos) => { const d = enRevision(M, id, datos); return poner(M, D.aceptar(M, d, { cuenta: 'eva', visto: D.firmaAdr(d), requisitos: Q })); };
const asr = (M, Q, id) => D.listaAsr(M, Q).find(f => f.ref === 'req:' + id);
const adr = (M, Q, id) => D.listaAdr(M, Q).find(f => f.id === id);
const reglas = (M, Q) => D.avisosDecisiones(M, Q).map(a => a.regla + ':' + a.elemento).sort();

test('ASR: proponer, confirmar con la revisión y no confirmarse a uno mismo', () => {
  const M = modelo(), Q = reqs('A:1'), a = propuesto(M, Q, 'A'), requisito = Q.get('req:A'), visto = D.firmaAsr(a, requisito);
  assert.deepEqual([a.id, asr(M, Q, 'A').estado, asr(M, Q, 'A').requisito.titulo], ['ASR.A', 'Propuesto', 'tA']);
  assert.throws(() => D.confirmar(a, { requisito, visto, cuenta: 'ana' }), /propusiste/);
  const c = D.confirmar(a, { requisito, visto, cuenta: 'eva' }); assert.deepEqual([c.estado, c.version, c.historial.map(h => [h.que, h.por])], ['Confirmado', 'rev 1', [['Propuesto', 'ana'], ['Confirmado', 'eva']]]);
  assert.throws(() => D.confirmar(c, { requisito, visto, cuenta: 'eva' }), /ya está confirmado/);
  assert.throws(() => D.proponer(null, { requisito, driver: 'Otro', motivo: 'x' }, 'ana'), /driver/); assert.throws(() => D.proponer(null, { requisito, driver: 'Coste', motivo: ' ' }, 'ana'), /por qué/);
  assert.equal(D.proponer(c, { requisito, driver: 'Coste', motivo: 'x' }, 'ana').estado, 'Propuesto', 'corregirlo pide confirmarlo otra vez');
  assert.equal(D.retirarAsr(a, 'ana').estado, 'Retirado'); assert.throws(() => D.retirarAsr(c, 'ana'), /propuesta/);
  assert.throws(() => D.descartar(a, { requisito, motivo: '', cuenta: 'eva' }), /motivo/); assert.throws(() => D.descartar(a, { requisito, motivo: 'x', cuenta: 'ana' }), /propusiste/);
});

test('el requisito cambia, se rechaza o se elimina: el ASR queda por revisar y se reconfirma', () => {
  const M = modelo(), Q = reqs('A:1'), c = confirmado(M, Q, 'A'); assert.equal(asr(M, Q, 'A').porRevisar, '');
  const Q2 = reqs('A:2'), requisito = Q2.get('req:A'); assert.match(asr(M, Q2, 'A').porRevisar, /rev 1 → rev 2/);
  assert.match(asr(M, reqs('A:1:PRE:Rechazado'), 'A').porRevisar, /rechazado/); assert.match(asr(M, reqs(), 'A').porRevisar, /ya no existe/);
  assert.throws(() => D.confirmar(c, { requisito: undefined, visto: '', cuenta: 'eva' }), /ya no existe/);
  poner(M, D.confirmar(c, { requisito, visto: D.firmaAsr(c, requisito), cuenta: 'eva' })); assert.equal(asr(M, Q2, 'A').porRevisar, '');
  assert.equal(D.descartar(c, { requisito: undefined, motivo: 'eliminado', cuenta: 'eva' }).estado, 'No es ASR');
});

test('candidatos: por traza o por tipo; un «No es ASR» vuelve si cambia el requisito', () => {
  const M = modelo(), Q = reqs('A:1', 'B:1:FUN', 'C:1:FUN', 'D:1:SEG:Rechazado', 'E:1:NOR'), ids = q => D.candidatos(M, q, new Set(['req:B'])).map(c => c.requisito.ref.slice(4));
  assert.deepEqual(ids(Q), ['A', 'B', 'E']); propuesto(M, Q, 'A'); assert.deepEqual(ids(Q), ['B', 'E']);
  poner(M, D.descartar(null, { requisito: Q.get('req:B'), motivo: 'no', cuenta: 'ana' })); assert.deepEqual(ids(Q), ['E']); assert.equal(asr(M, Q, 'B').estado, 'No es ASR');
  const Q2 = reqs('A:1', 'B:2:FUN', 'E:1:NOR'); assert.deepEqual(ids(Q2), ['B', 'E']); assert.equal(asr(M, Q2, 'B'), undefined, 'está en candidatos, no en los dos sitios');
  poner(M, D.retirarAsr(M.decisiones.get('ASR.A'), 'ana')); assert.deepEqual(ids(Q), ['A', 'E']); assert.equal(asr(M, Q, 'A'), undefined);
  assert.deepEqual(D.candidatos(M, null, new Set(['req:B'])), []);
});

test('no se confirma algo distinto de lo que se tenía en pantalla', () => {
  const M = modelo(), Q = reqs('A:1'), a = propuesto(M, Q, 'A'), visto = D.firmaAsr(a, Q.get('req:A'));
  assert.throws(() => D.confirmar(a, { requisito: reqs('A:2').get('req:A'), visto, cuenta: 'eva' }), /ha cambiado/);
  assert.throws(() => D.confirmar({ ...a, driver: 'Coste' }, { requisito: Q.get('req:A'), visto, cuenta: 'eva' }), /ha cambiado/);
});

test('ADR: sin título, contexto, alternativas, decisión o consecuencias no va a revisión', () => {
  const M = modelo(); for (const k of ['titulo', 'contexto', 'alternativas', 'decision', 'consecuencias']) assert.throws(() => D.aRevisionAdr(borrador(M, 'ADR-0001', { [k]: ' ' }), 'ana'), /Falta/, k);
  const r = D.aRevisionAdr(borrador(M, 'ADR-0001'), 'ana'); assert.equal(r.estado, 'En revisión'); assert.throws(() => D.aRevisionAdr(r, 'ana'), /Ya está/);
  assert.equal(D.vistoBuenoAdr(r, 'nico').vistoBueno.por, 'nico'); assert.throws(() => D.vistoBuenoAdr(borrador(M, 'ADR-0002'), 'nico'), /revisión/);
  const e = D.editarAdr(D.vistoBuenoAdr(r, 'nico'), { titulo: 'Otro' }, 'luis'); assert.deepEqual([e.titulo, e.contexto, e.estado, e.vistoBueno, e.porUltimo], ['Otro', 'c', 'Propuesto', null, 'luis']);
});

test('ADR: no lo acepta quien lo editó, ni con un ASR sin confirmar o por revisar, ni si cambió al leerlo', () => {
  const M = modelo(), Q = reqs('A:1'); propuesto(M, Q, 'A'); const d = enRevision(M, 'ADR-0001', { asrs: ['req:A'] }), visto = D.firmaAdr(d), ac = (o = {}, x = d) => D.aceptar(M, x, { cuenta: 'eva', visto, requisitos: Q, ...o });
  assert.throws(() => ac(), /A .*confirmado/); confirmado(M, Q, 'A'); assert.throws(() => ac({ cuenta: 'ana' }), /editaste/);
  assert.throws(() => ac({ requisitos: reqs('A:2') }), /A: .*rev 2/); assert.throws(() => ac({}, { ...d, decision: 'otra' }), /ha cambiado/); assert.throws(() => ac({ requisitos: null }), /leer los requisitos/);
  assert.throws(() => ac({}, borrador(M, 'ADR-0002')), /revisión/);
  const a = ac(); assert.deepEqual([a.estado, a.base, a.historial.at(-1).que], ['Aceptado', { 'req:A': 'rev 1' }, 'Aceptado']);
  assert.equal(aceptado(M, null, 'ADR-0003').estado, 'Aceptado', 'sin ASR no hace falta leer los requisitos');
});

test('un ADR aceptado o rechazado no se edita', () => {
  const M = modelo(), a = aceptado(M, reqs(), 'ADR-0001'); assert.throws(() => D.editarAdr(a, { titulo: 'x' }, 'ana'), /sustitúyelo/); assert.throws(() => D.rechazar(a, { motivo: 'x', cuenta: 'eva' }), /Solo/);
  assert.throws(() => D.rechazar(borrador(M, 'ADR-0002'), { motivo: '', cuenta: 'eva' }), /motivo/);
  const r = D.rechazar(borrador(M, 'ADR-0002'), { motivo: 'caro', cuenta: 'eva' }); assert.deepEqual([r.estado, r.historial.at(-1).motivo], ['Rechazado', 'caro']); assert.throws(() => D.editarAdr(r, {}, 'ana'), /no se edita/);
});

test('sustituir: el antiguo sigue vigente hasta aceptar el nuevo; de dos sustitutos solo se acepta uno', () => {
  const M = modelo('R1'), Q = reqs(), uno = aceptado(M, Q, 'ADR-0001', { elementos: ['R1'] }), nuevo = id => poner(M, { ...D.sustituir(M, uno, 'ana'), id });
  assert.deepEqual([nuevo('ADR-0002').decision, M.decisiones.get('ADR-0002').estado, M.decisiones.get('ADR-0002').sustituye], ['d', 'Propuesto', 'ADR-0001']); nuevo('ADR-0003'); assert.equal(adr(M, Q, 'ADR-0001').estado, 'Aceptado');
  aceptado(M, Q, 'ADR-0002'); assert.deepEqual([adr(M, Q, 'ADR-0001').estado, adr(M, Q, 'ADR-0001').sustituidoPor], ['Sustituido', 'ADR-0002']);
  assert.throws(() => aceptado(M, Q, 'ADR-0003'), /ya lo sustituye ADR-0002/); assert.throws(() => D.sustituir(M, uno, 'ana'), /ya lo sustituye/);
  assert.throws(() => D.sustituir(M, M.decisiones.get('ADR-0003'), 'ana'), /aceptado/);
});

test('cambia un ASR: por revisar solo los ADR que lo resuelven; «Sigue valiendo» exige el ASR al día', () => {
  const M = modelo(), Q = reqs('A:1', 'B:1'), Q2 = reqs('A:2', 'B:1'); confirmado(M, Q, 'A'); confirmado(M, Q, 'B');
  const d = aceptado(M, Q, 'ADR-0001', { asrs: ['req:A'] }); aceptado(M, Q, 'ADR-0002', { asrs: ['req:B'] }); const mal = q => D.listaAdr(M, q).filter(f => f.porRevisar.length).map(f => f.id);
  assert.deepEqual(mal(Q), []); assert.deepEqual(mal(Q2), ['ADR-0001']); const ok = (m = 'vale') => D.sigueValiendo(M, d, { motivo: m, cuenta: 'eva', requisitos: Q2 });
  assert.throws(ok, /rev 2/); assert.throws(() => D.sigueValiendo(M, d, { motivo: 'x', cuenta: 'eva', requisitos: Q }), /No está por revisar/);
  confirmado(M, Q2, 'A'); assert.deepEqual(mal(Q2), ['ADR-0001'], 'confirmado otra vez, falta ratificar el ADR'); assert.throws(() => ok(''), /motivo/);
  poner(M, ok()); assert.deepEqual(mal(Q2), []); assert.equal(M.decisiones.get('ADR-0001').historial.at(-1).que, 'Sigue valiendo');
  poner(M, D.descartar(M.decisiones.get('ASR.B'), { requisito: Q.get('req:B'), motivo: 'x', cuenta: 'eva' })); assert.deepEqual(mal(Q2), ['ADR-0002']);
});

test('sustituir marca los elementos del antiguo y del nuevo; el primer ADR no marca nada', () => {
  const M = modelo('R1 R2 R3 R4'), Q = reqs(), uno = aceptado(M, Q, 'ADR-0001', { elementos: ['R1', 'R2'] }); assert.deepEqual(adr(M, Q, 'ADR-0001').elementosPorRevisar, []);
  poner(M, { ...D.editarAdr(D.sustituir(M, uno, 'ana'), { elementos: ['R2', 'R3'] }, 'ana'), id: 'ADR-0002' }); assert.deepEqual(D.adrsDe(M, 'R1').map(a => [a.id, a.porRevisar]), [['ADR-0001', false]]);
  let dos = aceptado(M, Q, 'ADR-0002'); assert.deepEqual(adr(M, Q, 'ADR-0002').elementosPorRevisar, ['R1', 'R2', 'R3']); assert.deepEqual(D.adrsDe(M, 'R1').map(a => [a.id, a.porRevisar]), [['ADR-0002', true]]); assert.deepEqual(D.adrsDe(M, 'R4'), []);
  dos = poner(M, D.elementoRevisado(M, dos, 'R2', 'ana')); assert.deepEqual(adr(M, Q, 'ADR-0002').elementosPorRevisar, ['R1', 'R3']); assert.match(dos.historial.at(-1).motivo, /R2/); assert.throws(() => D.elementoRevisado(M, dos, 'R2', 'ana'), /revisado/);
  M.elementos.get('R3').estado = 'Retirado'; assert.deepEqual(adr(M, Q, 'ADR-0002').elementosPorRevisar, ['R1']);
  poner(M, { ...D.editarAdr(D.sustituir(M, dos, 'ana'), { elementos: ['R4'] }, 'ana'), id: 'ADR-0003' }); aceptado(M, Q, 'ADR-0003'); assert.deepEqual(adr(M, Q, 'ADR-0003').elementosPorRevisar, ['R1', 'R2', 'R4'], 'lo que quedó sin revisar no se pierde');
});

test('sin leer los requisitos: nada por revisar y ninguna decisión', () => {
  const M = modelo(), Q = reqs('A:1'); const c = confirmado(M, Q, 'A'); aceptado(M, Q, 'ADR-0001', { asrs: ['req:A'] });
  assert.equal(asr(M, null, 'A').porRevisar, ''); assert.equal(asr(M, null, 'A').estado, 'Confirmado'); assert.deepEqual(adr(M, null, 'ADR-0001').porRevisar, []); assert.deepEqual(reglas(M, null), []);
  assert.throws(() => D.sigueValiendo(M, M.decisiones.get('ADR-0001'), { motivo: 'x', cuenta: 'eva', requisitos: null }), /leer los requisitos/); assert.ok(c);
});

test('avisos: cada uno en su caso; ninguno bloquea; un recurso con ADR vigente no sale sin asignación', () => {
  const M = modelo('R1 R2'), Q = reqs('A:1', 'B:1'), Q2 = reqs('A:2', 'B:1'), sin = () => validar(M, { requisitos: Q }).filter(a => a.regla === 'recurso-sin-servicio').map(a => a.elemento);
  propuesto(M, Q, 'B'); confirmado(M, Q, 'A'); assert.deepEqual(reglas(M, Q), ['asr-sin-adr:ASR.A']); assert.deepEqual(sin(), ['R1', 'R2']);
  const uno = aceptado(M, Q, 'ADR-0001', { asrs: ['req:A'], elementos: ['R1'] }); assert.deepEqual(reglas(M, Q), []); assert.deepEqual(sin(), ['R2']);
  assert.deepEqual(reglas(M, Q2), ['adr-por-revisar:ADR-0001', 'asr-por-revisar:ASR.A']);
  poner(M, { ...D.editarAdr(D.sustituir(M, uno, 'ana'), { elementos: [] }, 'ana'), id: 'ADR-0002' }); aceptado(M, Q, 'ADR-0002'); assert.deepEqual(reglas(M, Q), ['elemento-por-revisar:R1']); assert.deepEqual(sin(), ['R1', 'R2']);
  assert.ok(validar(M, { requisitos: Q2 }).filter(a => /asr|adr|por-revisar/.test(a.regla)).every(a => a.nivel === 'aviso' && a.texto));
});

test('sin decisiones (línea base): ningún aviso nuevo', () => {
  const { decisiones, ...M } = modelo('R1'); assert.deepEqual(reglas(M, reqs('A:1')), []); assert.deepEqual([D.listaAsr(M, null), D.listaAdr(M, null), D.adrsDe(M, 'R1')], [[], [], []]); assert.ok(validar(M, {}).length);
});

/* ---- Con almacén ---- */
const reposo = () => new Promise(r => setTimeout(r, 80)), abiertos = [];
afterEach(() => { abiertos.splice(0).forEach(A => A.parar()); });
async function almacen(kv = new KvMemoria(), cliente = 'A', conflictos = []) {
  const A = await abrirModelo(new IoSimulado(kv), 'Z:/p', { quien: () => cliente, cliente, sondeoMs: 3600000, alConflicto: c => conflictos.push(c) }); abiertos.push(A); return { A, kv, conflictos };
}

test('dos usuarios: un ASR por requisito y dos ADR con código distinto', async () => {
  const uno = await almacen(), dos = await almacen(uno.kv, 'B'), Q = reqs('SIS/A:1', 'C:1'), de = q => D.proponer(null, { requisito: Q.get('req:SIS/A'), driver: 'Coste', motivo: 'x' }, q);
  const r = await Promise.allSettled([uno.A.guardarDecision(de('A')), dos.A.guardarDecision(de('B'))]); assert.deepEqual(r.map(x => x.status).sort(), ['fulfilled', 'rejected']); assert.match(r.find(x => x.reason).reason.message, /Otro usuario/);
  const adrs = await Promise.all([uno, dos].map(x => x.A.guardarDecision(D.adrNuevo(TEXTO, 'x')))); assert.deepEqual(adrs.map(a => a.id).sort(), ['ADR-0001', 'ADR-0002']);
  await reposo(); await uno.A.pollNow(); await dos.A.pollNow(); assert.deepEqual([...uno.A.modelo().decisiones.keys()].sort(), [...dos.A.modelo().decisiones.keys()].sort()); assert.equal(dos.A.modelo().decisiones.size, 3);
  assert.equal(D.listaAsr(dos.A.modelo(), Q)[0].ref, 'req:SIS/A');
});

test('«Aplicar mi versión» no cambia el texto de un ADR aceptado y devuelve el resto a Propuesto', async () => {
  const uno = await almacen(), a = await uno.A.guardarDecision(D.aRevisionAdr(D.adrNuevo(TEXTO, 'A'), 'A')), dos = await almacen(uno.kv, 'B'), M = uno.A.modelo(); await reposo();
  await uno.A.guardarDecision(D.editarAdr(a, { titulo: 'de A' }, 'A')); await reposo(); await dos.A.pollNow();
  await assert.rejects(dos.A.guardarDecision(D.editarAdr(a, { titulo: 'de B' }, 'B')), /Otro usuario/); await reposo(); await dos.A.aplicarMiVersion(dos.conflictos[0]);
  assert.deepEqual([dos.A.modelo().decisiones.get(a.id).titulo, dos.A.modelo().decisiones.get(a.id).estado], ['de B', 'Propuesto']);
  await reposo(); await uno.A.pollNow(); let d = await uno.A.guardarDecision(D.aRevisionAdr(M.decisiones.get(a.id), 'A')); await reposo();
  await uno.A.guardarDecision(D.aceptar(M, d, { cuenta: 'E', visto: D.firmaAdr(d), requisitos: null })); await reposo(); await dos.A.pollNow();
  await assert.rejects(dos.A.aplicarMiVersion(dos.conflictos[0]), /aceptado/); await assert.rejects(uno.A.guardarDecision({ ...M.decisiones.get(a.id), titulo: 'z' }), /aceptado/);
  assert.deepEqual([dos.A.modelo().decisiones.get(a.id).titulo, dos.A.modelo().decisiones.get(a.id).estado], ['de B', 'Aceptado']);
});

test('un elemento nuevo no hereda el ADR de uno borrado', async () => {
  const { A } = await almacen(), nuevo = () => A.crearElemento({ tipo: 'recurso', codigo: 'x', nombre: 'x' }).then(e => e.id), r1 = await nuevo(); await A.guardarDecision(D.adrNuevo({ ...TEXTO, elementos: [r1] }, 'A'));
  await A.borrarElemento(r1); assert.notEqual(await nuevo(), r1);
});

test('500 ASR, 300 ADR y 1000 elementos: listas y avisos en menos de 200 ms', () => {
  const n = k => Array.from({ length: k }, (_, i) => i + 1), M = modelo(n(1000).map(i => 'R' + i).join(' ')), Q = reqs(...n(500).map(i => `A${i}:1`)); n(500).forEach(i => confirmado(M, Q, 'A' + i));
  n(300).forEach(i => poner(M, { ...D.adrNuevo({ ...TEXTO, asrs: ['req:A' + i], elementos: ['R' + i, 'R' + (i + 300), 'R' + (i + 600)] }, 'a'), id: 'ADR-' + String(i).padStart(4, '0'), estado: 'Aceptado', base: {}, sustituye: i > 1 && i < 100 ? 'ADR-' + String(i - 1).padStart(4, '0') : null }));
  const t = performance.now(); D.listaAsr(M, Q); D.listaAdr(M, Q); D.candidatos(M, Q, new Set()); D.avisosDecisiones(M, Q); const ms = performance.now() - t; assert.ok(ms < 200, ms + ' ms');
});

import { adrMarkdown } from '../../app/modulos/arquitectura/js/exportar.js';
import { ficherosPaquete } from '../../app/modulos/arquitectura/js/paquete.js';
import { contenidoDocumento } from '../../app/modulos/arquitectura/js/documento.js';
/* V1 tiene R1 y V2 tiene R2. ADR-0001 (R1) lo sustituye ADR-0002 (R1); ADR-0003 gobierna R2, ADR-0004 nada y ADR-0005 está rechazado. */
function paraSalidas() {
  const M = modelo('R1 R2'), Q = reqs('A:1', 'B:1'); confirmado(M, Q, 'A'); propuesto(M, Q, 'B');
  for (const [id, r] of [['V1', 'R1'], ['V2', 'R2']]) M.vistas.set(id, { id, codigoNaf: 'P2', nombre: id, proposito: '', supuestos: '', estado: 'Aprobado', elementos: [r] });
  aceptado(M, Q, 'ADR-0001', { elementos: ['R1'] }); const s = poner(M, { ...D.sustituir(M, M.decisiones.get('ADR-0001'), 'ana'), id: 'ADR-0002', asrs: ['req:A'], contexto: 'uno <b>\n\n# dos' });
  const r = poner(M, D.aRevisionAdr(s, 'ana')); poner(M, D.aceptar(M, r, { cuenta: 'eva', visto: D.firmaAdr(r), requisitos: Q }));
  borrador(M, 'ADR-0003', { elementos: ['R2'] }); borrador(M, 'ADR-0004'); poner(M, D.rechazar(borrador(M, 'ADR-0005'), { motivo: 'no', cuenta: 'eva' }));
  return { M, Q };
}

test('ficha md de un ADR: secciones, ASR con su revisión, elementos, sustituciones e historial', () => {
  const { M, Q } = paraSalidas(), t = adrMarkdown(M, 'ADR-0002', { requisitos: Q });
  for (const x of ['# ADR-0002 · Bus', '**Estado:** Aceptado', 'Sustituye a:** ADR-0001', '## Contexto', '## Alternativas descartadas', '## Decisión', '## Consecuencias', '| A | tA | rev 1 |', '| R1 | nR1 |', '## Elementos por revisar', '## Historial', 'uno &lt;b&gt;']) assert.ok(t.includes(x), x + '\n' + t);
  assert.ok(!t.includes('## Riesgos') && !t.includes('<b>') && !/^# dos/m.test(t), 'sin secciones vacías, HTML ni títulos colados');
  assert.match(adrMarkdown(M, 'ADR-0001', { requisitos: Q }), /\*\*Estado:\*\* Sustituido por ADR-0002/);
  assert.match(adrMarkdown(M, 'ADR-0002', { requisitos: reqs('A:2') }), /por revisar[^]*rev 1 → rev 2/);
  assert.match(adrMarkdown(M, 'ADR-0002', { requisitos: null }), /No se han podido leer los requisitos/); assert.equal(adrMarkdown(M, 'ADR-9', { requisitos: Q }), '');
});

test('paquete: adr/ con los de las vistas y los que no gobiernan nada; sin rechazados; tabla de ASR en LEEME', () => {
  const { M, Q } = paraSalidas(), de = (vistas, m = M) => ficherosPaquete(m, { vistas, proyecto: 'x', fecha: 'y', origen: 'z', requisitos: Q }).ficheros, adrs = fs => fs.map(f => f.ruta).filter(r => r.startsWith('adr/'));
  assert.deepEqual(adrs(de(['V1'])), ['adr/ADR-0001.md', 'adr/ADR-0002.md', 'adr/ADR-0004.md']); assert.deepEqual(adrs(de(['V2'])), ['adr/ADR-0003.md', 'adr/ADR-0004.md']);
  const leeme = de(['V1'])[0].texto; for (const x of ['](adr/ADR-0002.md)', '| ADR-0001 | Bus | Sustituido |', '| A | tA | Rendimiento | Confirmado | ADR-0002 |', '| B | tB | Rendimiento | Propuesto | — |']) assert.ok(leeme.includes(x), x + '\n' + leeme);
  const congelado = { ...M, decisiones: undefined }; assert.deepEqual(adrs(de(['V1'], congelado)), []); assert.ok(!/ASR|ADR/.test(de(['V1'], congelado)[0].texto));
});

test('PDF: anexo «ASR y decisiones» con las mismas reglas; en una línea base no sale', () => {
  const { M, Q } = paraSalidas(), a = contenidoDocumento(M, { vistas: ['V1'], requisitos: Q }).anexos.at(-1); assert.match(a.titulo, /^Anexo [DE]\. ASR y decisiones$/);
  assert.deepEqual(a.filas.map(f => [f[0], f[2]]), [['ASR A', 'Confirmado'], ['ASR B', 'Propuesto'], ['ADR-0001', 'Sustituido'], ['ADR-0002', 'Aceptado · por revisar'], ['ADR-0004', 'Propuesto']]); assert.ok(a.filas.every(f => f.length === a.cabecera.length));
  const lb = { id: 'H', nombre: 'H', vistas: [...M.vistas.values()], elementos: [...M.elementos.values()], relaciones: [], trazas: {}, excluidas: [] };
  assert.ok(!contenidoDocumento(M, { origen: { tipo: 'linea', lb }, requisitos: Q }).anexos.some(x => /ASR/.test(x.titulo)));
  assert.match(contenidoDocumento(M, { vistas: ['V1'], requisitos: null }).anexos.at(-1).filas[0][2], /sin comprobar/);
});
