/* Perfiles de rigor: qué bloquea cada uno, qué vista toca cada aviso y el informe «¿Listo?». */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGLAS, bloquea, ambitos, informe, bloqueosDeVista } from '../../app/modulos/arquitectura/js/rigor.js';
import { validar } from '../../app/modulos/arquitectura/js/validacion.js';
import { eximir, firma } from '../../app/modulos/arquitectura/js/excepciones.js';
import { idAsr } from '../../app/modulos/arquitectura/js/decisiones.js';

const HOY = '2027-01-10', mapa = l => new Map(l.map(x => [x.id, x]));
const el = (id, tipo, extra = {}) => ({ id, tipo, codigo: id, nombre: 'N' + id, estado: 'Propuesto', capaC3: 'x', atributos: {}, ...extra });
const vista = (id, codigoNaf, elementos, estado = 'Aprobado') => ({ id, codigoNaf, nombre: 'V' + id, elementos, estado });
const modelo = (elementos, vistas, extra = {}) => ({ elementos: mapa(elementos), relaciones: new Map(), vistas: mapa(vistas), acuerdos: new Map(), decisiones: new Map(), presupuestos: new Map(), excepciones: new Map(), ...extra });
const av = (regla, elemento, extra = {}) => ({ regla, elemento, texto: regla + ' ' + elemento, nivel: REGLAS[regla]?.desde === 'Siempre' ? 'error' : 'aviso', ...extra });
const inf = (M, avisos, perfil = 'Estándar', extra = {}) => informe(M, { avisos, perfil, reqs: new Map(), hoy: HOY, ...extra });
const ids = l => l.map(f => f.regla + ':' + f.elemento);

test('toda regla que emite el validador está clasificada, y ninguna de más', () => {
  const js = f => readFileSync(new URL(`../../app/modulos/arquitectura/js/${f}.js`, import.meta.url), 'utf8'), emitidas = new Set();
  for (const f of ['validacion', 'flujos', 'asignacion', 'acuerdos', 'decisiones', 'presupuestos'])
    for (const m of js(f).matchAll(/(?:poner|reglaEl)\('([a-z0-9]+(?:-[a-z0-9]+)+)'|regla: '([a-z0-9-]+)'/g)) emitidas.add(m[1] || m[2]);
  assert.deepEqual([...emitidas].sort(), Object.keys(REGLAS).sort());
});

test('qué bloquea cada perfil', () => {
  const n = p => Object.keys(REGLAS).filter(r => bloquea(p, r));
  assert.deepEqual(n('Exploración').sort(), ['conexion-mal-formada', 'especializa-en-circulo', 'flujo-contradictorio', 'flujo-duplicado', 'flujo-sin-dueno', 'horizonte-incoherente', 'nodo-aislado', 'relacion-no-permitida']);
  assert.deepEqual(n('Estándar').filter(r => !bloquea('Exploración', r)).sort(), ['actividad-sin-recurso', 'capacidad-sin-requisito', 'frontera-sin-contrato', 'nodo-sin-recurso', 'presupuesto-excedido', 'riesgo-vencido', 'servicio-sin-requisito']);
  for (const r of ['asr-sin-adr', 'acuerdo-sin-aprobar', 'recurso-sin-servicio', 'partida-supera-cuota']) { assert.ok(bloquea('Estricto', r), r); assert.ok(!bloquea('Estándar', r), r); }
  for (const r of ['sin-capa-c3', 'codigo-duplicado', 'servicio-sin-actividad', 'enlace-directo']) assert.ok(!bloquea('Estricto', r), r);
  assert.ok(bloquea('Exploración', 'regla-que-nadie-clasificó'), 'lo desconocido no pasa');
});

test('con un modelo real: la capacidad sin requisito avisa en Exploración y bloquea en Estándar', () => {
  const M = modelo([el('C', 'capacidad')], [vista('V', 'C1', ['C'])]), avisos = validar(M);
  const e = inf(M, avisos, 'Exploración'); assert.equal(e.estado, 'LISTO'); assert.deepEqual(ids(e.avisos), ['capacidad-sin-requisito:C']);
  const s = inf(M, avisos); assert.equal(s.estado, 'NO LISTO'); assert.deepEqual(ids(s.bloqueos), ['capacidad-sin-requisito:C']);
  assert.deepEqual(s.bloqueos[0].vistas, ['V']); assert.equal(s.bloqueos[0].bloque, 'Trazabilidad'); assert.deepEqual(s.noPasarian, ['V']);
});

test('un error bloquea en Exploración cualquier vista que toque, también por sus relacionados', () => {
  const M = modelo([el('N1', 'nodo'), el('N2', 'nodo'), el('F', 'informacion')], [vista('A', 'L2', ['N1'], 'Propuesto'), vista('B', 'L2', ['N2'], 'Propuesto')]);
  const i = inf(M, [av('flujo-sin-dueno', 'F', { relacionados: ['N1'] })], 'Exploración');
  assert.deepEqual(ids(bloqueosDeVista(i, 'A')), ['flujo-sin-dueno:F']); assert.deepEqual(bloqueosDeVista(i, 'B'), []);
});

test('los flujos y las relaciones de una vista también son suyos', () => {
  const M = modelo([el('N1', 'nodo'), el('N2', 'nodo'), el('F', 'informacion')], [vista('L', 'L3', ['N1', 'N2'])], { relaciones: mapa([{ id: 'R1', tipo: 'emite', de: 'N1', a: 'F' }, { id: 'R2', tipo: 'x', de: 'N1', a: 'N2' }, { id: 'R3', tipo: 'x', de: 'N1', a: 'Z' }]) });
  assert.deepEqual([...ambitos(M, new Map()).get('L')].sort(), ['F', 'N1', 'N2', 'R1', 'R2']);
});

test('lo que solo toca vistas sin aprobar queda fuera de la línea base, pero impide aprobarlas', () => {
  const M = modelo([el('A', 'capacidad'), el('B', 'capacidad'), el('S', 'capacidad')], [vista('V', 'C1', ['A']), vista('W', 'C1', ['B'], 'En revisión'), vista('X', 'C1', ['S'], 'Retirado')]);
  const i = inf(M, [av('capacidad-sin-requisito', 'B'), av('capacidad-sin-requisito', 'S')]);
  assert.equal(i.estado, 'LISTO'); assert.deepEqual(ids(i.fuera), ['capacidad-sin-requisito:B', 'capacidad-sin-requisito:S']); assert.deepEqual(ids(bloqueosDeVista(i, 'W')), ['capacidad-sin-requisito:B']);
  assert.deepEqual([i.vistas.aprobadas, i.vistas.total, i.vistas.fuera.map(v => v.id)], [1, 2, ['W']]);
});

test('ASR, ADR y presupuestos tocan las vistas de sus elementos; sueltos cuentan para la línea base', () => {
  const asr = { id: idAsr('req:R1'), clase: 'asr', requisito: 'req:R1' }, adr = { id: 'ADR-0001', clase: 'adr', elementos: ['A'] }, pto = { id: 'PTO-0001', partidas: [{ elemento: 'A' }] };
  const M = modelo([el('A', 'recurso'), el('B', 'recurso')], [vista('V', 'P1', ['A'], 'Propuesto'), vista('W', 'P1', ['B'])], { decisiones: mapa([asr, adr]), presupuestos: mapa([pto]) });
  const avisos = [av('asr-sin-adr', asr.id), av('adr-por-revisar', 'ADR-0001'), av('presupuesto-excedido', 'PTO-0001')];
  const con = inf(M, avisos, 'Estricto', { reqs: new Map([['A', { refs: ['req:R1'] }]]) }); assert.equal(con.bloqueos.length, 0); assert.equal(bloqueosDeVista(con, 'V').length, 3);
  const sin = inf(M, avisos, 'Estricto'); assert.deepEqual(ids(sin.bloqueos), ['asr-sin-adr:' + asr.id]); assert.equal(sin.estado, 'NO LISTO');
});

test('un contrato suelto cuenta aunque su componente ya no exista o no esté en ninguna vista', () => {
  const M = modelo([el('A', 'recurso'), el('B', 'recurso')], [vista('V', 'P1', ['A'])]);
  assert.deepEqual(ids(inf(M, [av('acuerdo-suelto', 'YANO'), av('acuerdo-suelto', 'B')], 'Estricto').bloqueos), ['acuerdo-suelto:YANO', 'acuerdo-suelto:B']);
});

test('excepciones: vigente exime; vencida o cambiada, no; errores y presupuestos no se eximen', () => {
  const M = modelo([el('A', 'capacidad')], [vista('V', 'C1', ['A'])], { presupuestos: mapa([{ id: 'PTO-0001', partidas: [{ elemento: 'A' }] }]) });
  const a = av('capacidad-sin-requisito', 'A'), x = eximir(null, [a], { motivo: 'm', fecha: '2027-01-31', cuenta: 'luis', visto: firma([a]), hoy: HOY }); M.excepciones.set(x.id, x);
  const i = inf(M, [a]); assert.equal(i.estado, 'LISTO'); assert.deepEqual(ids(i.eximidos), ids([a])); assert.equal(i.eximidos[0].excepcion.motivo, 'm'); assert.deepEqual(i.noPasarian, []);
  assert.deepEqual(inf(M, [a], 'Exploración').eximidos, [], 'en Exploración no bloquea: no hay nada que eximir');
  const v = inf(M, [a], 'Estándar', { hoy: '2027-02-01' }); assert.equal(v.estado, 'NO LISTO'); assert.equal(v.bloqueos[0].caducada, 'Vencida');
  assert.equal(inf(M, [{ ...a, texto: 'peor' }]).bloqueos[0].caducada, 'Cambiada');
  for (const r of ['nodo-aislado', 'presupuesto-excedido', 'riesgo-vencido']) { const b = av(r, r === 'nodo-aislado' ? 'A' : 'PTO-0001'), y = eximir(null, [b], { motivo: 'm', fecha: '2027-01-31', cuenta: 'luis', visto: firma([b]), hoy: HOY }); M.excepciones.set(y.id, y); assert.equal(inf(M, [b]).bloqueos.length, 1, r); assert.equal(inf(M, [b]).bloqueos[0].eximible, false); }
});

test('sin vistas aprobadas nunca está listo; sin leer algo, sin comprobar', () => {
  assert.equal(inf(modelo([], [vista('V', 'C1', [], 'Propuesto')]), []).estado, 'NO LISTO');
  const M = modelo([], [vista('V', 'C1', [])]);
  assert.equal(inf(M, []).estado, 'LISTO');
  assert.equal(inf(M, [], 'Estándar', { sinLeer: ['requisitos'] }).estado, 'SIN COMPROBAR');
  assert.equal(inf(M, [], 'Exploración', { sinLeer: ['requisitos'] }).estado, 'LISTO');
  for (const p of ['Exploración', 'Estándar', 'Estricto']) assert.deepEqual(inf(M, [], p, { sinLeer: ['ajustes'] }).sinLeer, ['ajustes']);
});

test('un modelo congelado, sin excepciones ni decisiones, no falla', () => {
  assert.equal(informe({ elementos: new Map(), relaciones: new Map(), vistas: mapa([vista('V', 'C1', [])]) }, { avisos: [], perfil: 'Estricto', reqs: new Map(), hoy: HOY }).estado, 'LISTO');
});

test('rendimiento: 40 vistas y 300 conexiones en menos de 200 ms', () => {
  const es = Array.from({ length: 300 }, (_, i) => el('K' + i, 'conexion')), rs = es.map((e, i) => ({ id: 'R' + i, tipo: 'une', de: e.id, a: 'K' + (i + 1) % 300 }));
  const M = modelo(es, Array.from({ length: 40 }, (_, i) => vista('V' + i, 'P3', es.filter((_, j) => j % 40 >= i).map(e => e.id))), { relaciones: mapa(rs) }), avisos = es.map(e => av('frontera-sin-contrato', e.id));
  const t = performance.now(); inf(M, avisos); const ms = performance.now() - t; assert.ok(ms < 200, ms + ' ms');
});
