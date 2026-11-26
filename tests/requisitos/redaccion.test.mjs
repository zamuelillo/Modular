// Redacción EARS, criterio de Vértice, márgenes SWaP y origen externo en el gestor.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as E from '../../app/modulos/requisitos/js/ears.js';
import { leerOrigenes, planificar, opcionesPorDefecto } from '../../app/modulos/requisitos/js/migracion.js';

const base = () => {
  const d = M.documentoNuevo({ nombre: 'P', codigo: 'P', cuenta: 'DOM\\ana' });
  const s = M.sistemaNuevo({ codigo: 'UAV', nombre: 'UAV-X1 (sistema completo)' }); d.sistemas[s.uid] = s;
  return { d, s };
};

test('EARS: frase, patrón y lectura inversa', () => {
  const e = { ...E.earsVacio(), while: 'in autonomous flight', when: 'the C2 link is lost', the: 'datalink', accion: 'detect the loss', conector: 'within', op: '≤', valor: '1', unidad: 's' };
  const t = E.earsTexto(e);
  assert.equal(t, 'While in autonomous flight, when the C2 link is lost, the datalink shall detect the loss within ≤ 1 s.');
  assert.equal(E.patron(e), 'Complex');
  assert.deepEqual(E.parseEars(t), e);
  assert.equal(E.earsTexto({ ...E.earsVacio(), accion: 'land' }, 'UAV-X1'), 'The UAV-X1 shall land.');
  assert.equal(E.patron({ ...E.earsVacio(), if: 'x' }), 'Unwanted behaviour');
});

test('criterio: la restricción EARS genera objetivo, aceptable y límite (auto o manual)', () => {
  const r = E.completar({ modo: 'ears', ears: { the: 'UAV', accion: 'fly for', op: '≥', valor: '45', unidad: 'min' } });
  let c = E.criterioDe(r);
  assert.deepEqual([c.dir, c.obj, c.acc, c.lim, c.unidad, c.nombre], ['>=', 45, 40.5, 33.75, 'min', 'Fly for']);
  r.criterio.acc = '42'; r.criterio.nombre = 'Endurance'; c = E.criterioDe(r);
  assert.equal(c.acc, 42); assert.equal(c.accAuto, false); assert.equal(c.nombre, 'Endurance');
  r.criterio.lim = '43'; assert.match(E.comprobar(r).errs.join(), /objetivo ≥ aceptable ≥ límite/);
  const l = E.completar({ modo: 'libre', texto: 'The UAV shall fly.', criterio: { dir: '<=', obj: '10', unidad: 'kg' } });
  assert.deepEqual([E.criterioDe(l).acc, E.criterioDe(l).lim], [11, 12.5]);
});

test('SWaP: criterio ≤, margen por madurez y reparto a los hijos', () => {
  const p = E.completar({ modo: 'ears', ears: { accion: 'x' }, swap: { on: true, weight: { on: true, asignado: '4.2', actual: '3.7', madurez: 'Calculado' } } });
  const sc = E.criterioSwap(p, 'weight');
  assert.deepEqual([sc.nombre, sc.dir, sc.obj, sc.acc, sc.lim, sc.unidad], ['Mass', '<=', 4.2, 4.41, 4.62, 'kg']);
  const k = E.calculoSwap(p, 'weight');
  assert.equal(E.fmt(k.prev), '4.07'); assert.ok(k.margen > 0);
  const h = E.completar({ swap: { on: true, weight: { on: true, asignado: '4.4' } } });
  assert.ok(E.sobrerrepartido(p, [h]));
  assert.match(E.comprobar(p, { hijos: [h] }).avisos.join(), /los hijos tienen asignados 4.4 kg/);
  assert.match(E.comprobar(E.completar({ swap: { on: true, size: { on: true } } })).errs.join(), /falta la asignación/);
});

test('modelo: requisito nuevo lee EARS del texto, origen externo y validaciones', () => {
  const { d, s } = base();
  const a = M.requisitoNuevo(d, { sistema: s.uid, cuenta: 'DOM\\ana', titulo: 'A', texto: 'When the C2 link is lost, the UAV shall initiate return-to-home within ≤ 3 s.', tipo: 'SEG' });
  assert.equal(a.modo, 'ears'); assert.equal(a.ears.when, 'the C2 link is lost'); assert.equal(a.ears.valor, '3');
  const b = M.requisitoNuevo(d, { sistema: s.uid, cuenta: 'DOM\\ana', titulo: 'B', texto: 'Texto en castellano', tipo: 'FUN' });
  assert.equal(b.modo, 'libre');
  const c = M.requisitoNuevo(d, { sistema: s.uid, nivel: 'L1', cuenta: 'DOM\\ana', titulo: 'C', tipo: 'FUN', fuenteExterna: 'ADR-0004', ears: { the: 'nav', accion: 'limit drift to', op: '≤', valor: '' } });
  d.requisitos[a.uid] = a; d.requisitos[c.uid] = c;
  const msgs = M.validar(d).filter(p => p.uid === c.uid).map(p => p.msg).join(' | ');
  assert.doesNotMatch(msgs, /sin padre/); assert.match(msgs, /operador pero no valor/);
  c.fuenteExterna = ''; assert.match(M.validar(d).filter(p => p.uid === c.uid).map(p => p.msg).join(), /sin padre ni origen externo/);
  assert.equal(M.sujetoDe(d, a), 'UAV-X1');
});

test('editar EARS, SWaP u origen externo sube la revisión; derivar copia la redacción', () => {
  let { d, s } = base();
  const r = M.requisitoNuevo(d, { sistema: s.uid, cuenta: 'DOM\\ana', titulo: 'A', texto: 'The UAV shall fly for ≥ 45 min.', tipo: 'PRE' });
  const ID = { cuenta: 'DOM\\ana', equipo: 'PC' };
  d = M.aplicar(d, [M.op('guardar', { col: 'requisitos', uid: r.uid, base: null, datos: r }, ID)]).doc;
  const cur = d.requisitos[r.uid], rev = cur.rev;
  const mod = M.clone(cur); mod.swap.on = true; mod.swap.power = { ...mod.swap.power, on: true, asignado: '2400' };
  d = M.aplicar(d, [M.op('guardar', { col: 'requisitos', uid: r.uid, base: M.clone(cur), datos: mod }, ID)]).doc;
  assert.equal(d.requisitos[r.uid].rev, rev + 1);
  const s2 = M.sistemaNuevo({ codigo: 'EPS', nombre: 'Potencia' }); d.sistemas[s2.uid] = s2;
  const out = M.derivar(d, r.uid, [{ sistema: s2.uid, nivel: 'L1', padre: r.uid }], 'DOM\\ana');
  assert.equal(out.requisitos[0].swap.power.asignado, '2400'); assert.equal(out.requisitos[0].ears.valor, '45');
  out.requisitos[0].swap.power.asignado = '1'; assert.equal(d.requisitos[r.uid].swap.power.asignado, '2400');
});

test('migración: EARS, criterio, SWaP y nodo externo del Redactor se conservan', () => {
  const copia = { formato: 'vertice-redactor-copia-1', cfg: { niveles: [{ req: 'N' }, { req: 'S' }, { req: 'SS' }, { req: 'C' }], subsistemas: [{ id: 'GNC', nombre: 'GNC' }] },
    reqs: [{ id: 'SS-07', nivel: 'SS', ss: 'GNC', modo: 'ears', source: { tipo: 'ext', id: 'ADR-0004' }, estado: 'Vigente',
      ears: { if: 'GNSS is unavailable', the: 'navigation function', accion: 'limit position drift to', op: '≤', valor: '1', unidad: 'm/min' },
      criterio: { nombre: 'Position drift', acc: '1.2' }, swap: { on: true, power: { on: true, asignado: '6', actual: '5.2', madurez: 'Medido' } } }] };
  const md = `---\nid: S-01\nnivel: S\nsubsistema: GNC\nsource_node: \nsource_tipo: req\nmodo: ears\nears: ${JSON.stringify({ the: 'UAV', accion: 'achieve an endurance of', op: '≥', valor: '45', unidad: 'min' })}\ncriterio: {"nombre":"Endurance"}\nswap: {"on":true,"weight":{"on":true,"asignado":"12"}}\n---\n# S-01\n`;
  const O = leerOrigenes([{ rel: 'redactor/copia.json', texto: JSON.stringify(copia) }, { rel: 'redactor/S-01.md', texto: md }]);
  const { d } = base();
  const { out: P, informe } = planificar(O, d, opcionesPorDefecto(O), 'DOM\\ana');
  const ss = P.requisitos.find(r => r.id === 'SS-07'), s1 = P.requisitos.find(r => r.id === 'S-01');
  assert.equal(ss.fuenteExterna, 'ADR-0004'); assert.equal(ss.modo, 'ears'); assert.equal(ss.ears.if, 'GNSS is unavailable');
  assert.equal(ss.criterio.acc, '1.2'); assert.equal(ss.swap.power.asignado, '6'); assert.equal(ss.swap.size.on, false);
  assert.match(ss.texto, /^If GNSS is unavailable, then the navigation function shall limit position drift to ≤ 1 m\/min\.$/);
  assert.ok(!informe.discrepancias.some(x => x.id === 'SS-07' && x.tipo === 'Sin padre'));
  assert.equal(s1.ears.valor, '45'); assert.equal(s1.criterio.nombre, 'Endurance'); assert.equal(s1.swap.weight.asignado, '12');
});
