// Resumen público para otros módulos (Costes): actividades con número EDT, sin hitos y sin el filtro de vista.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);

test('resumen: actividades con EDT, sin hitos y sin filtro de vista', async () => {
  await ev(() => { cur().nodePlans = {}; cur().seeded = {}; });
  assert.ok(await loadCsv(page, fx('mini.csv')));
  const r = await ev(() => { globalNodes.P1.inactive = true; try { return resumenActividades(); } finally { delete globalNodes.P1.inactive; } });
  assert.ok(r.actividades.length > 0, 'hay actividades aunque el producto esté oculto');
  assert.ok(r.actividades.every(a => a.id && a.nodo && a.nombre && /^\d+(\.\d+)+$/.test(a.edt) && a.inicio && a.fin && a.dias >= 1));
  const ms = await ev(() => Object.values(nodePlans()).flat().filter(i => i.type === 'ms').map(i => i.id));
  assert.ok(ms.length > 0, 'la PBS de prueba tiene hitos');
  assert.ok(r.actividades.every(a => !ms.includes(a.id)), 'los hitos no entran');
  assert.equal(r.edtNodos.P1, '1');
  assert.match(r.edtNodos.S1, /^1\.\d+$/, 'misma numeración que la exportación a Project (los hitos también numeran)');
  const c1 = r.actividades.filter(a => a.nodo === 'C1');
  assert.ok(c1.length && c1.every(a => a.edt.startsWith(r.edtNodos.C1 + '.')));
});
test('resumen: con tramos, dias cuenta solo los días de tramo', async () => {
  const r = await ev(() => {
    const it = Object.values(nodePlans()).flat().find(i => i.type !== 'ms');
    aplicarTramos(it, [{ id: 'a', dur: 3, hueco: 0 }, { id: 'b', dur: 2, hueco: 4 }]);
    const a = resumenActividades().actividades.find(x => x.id === it.id); return a.dias;
  });
  assert.equal(r, 5);
});
test('resumen: tramos, calendario laboral y líneas base (sin hitos) para Costes', async () => {
  const r = await ev(() => {
    const it = Object.values(nodePlans()).flat().find(i => i.type !== 'ms' && tramosDe(i));
    cur().calendar = { csv: 'Date;Name;Type\n2027-01-06;Reyes;Holiday\n2027-01-09;Sábado de recuperación;Work' };
    delete cur().lineasBase; const id = guardarLineaBase('Aprobada CDR');
    const ms = Object.values(nodePlans()).flat().filter(i => i.type === 'ms').map(i => i.id);
    const x = resumenActividades();
    try { return { id, it: it.id, ms, a: x.actividades.find(a => a.id === it.id), cal: x.calendario, lb: x.lineasBase }; } finally { delete cur().calendar; delete cur().lineasBase; }
  });
  assert.equal(r.a.tramos.length, 2, 'los tramos de la actividad, con sus fechas');
  assert.ok(r.a.tramos.every(t => /^\d{4}-\d\d-\d\d$/.test(t[0]) && t[0] <= t[1]));
  assert.equal(r.a.tramos[0][0], r.a.inicio); assert.equal(r.a.tramos[1][1], r.a.fin);
  assert.deepEqual(r.cal, { noLaborables: ['2027-01-06'], laborables: ['2027-01-09'] });
  assert.equal(r.lb.length, 1);
  const lb = r.lb[0];
  assert.deepEqual([lb.id, lb.nombre, !!lb.fecha, !!lb.por], [r.id, 'Aprobada CDR', true, true]);
  assert.deepEqual(lb.actividades[r.it].tramos, r.a.tramos);
  assert.equal(lb.actividades[r.it].inicio, r.a.inicio);
  assert.ok(r.ms.length && r.ms.every(m => !lb.actividades[m]), 'sin hitos');
});
test('resumen: subcontratos con PO, proveedor, estado y actividades', async () => {
  const r = await ev(() => {
    const n = treeRoots.flatMap(allNodes).find(x => (nodePlans()[x.id] || []).some(i => i.type === 'task'));
    n.owner = SUBC; const d = subD(n.id); d.offers = [{ prov: 'Acme', st: 'Recibida' }]; subAward(n.id, 0);
    subPo(n.id, 'PO-2026-001'); subSet(n.id, 'st', 'Facturado');
    return { r: resumenActividades(), id: n.id, propias: allNodes(n).flatMap(m => (nodePlans()[m.id] || []).filter(i => i.type === 'task').map(i => i.id)) };
  });
  const s = r.r.subcontratos.find(x => x.id === r.id);
  assert.deepEqual({ po: s.po, proveedor: s.proveedor, estado: s.estado, nodo: s.nodo }, { po: 'PO-2026-001', proveedor: 'Acme', estado: 'Facturado', nodo: r.id });
  assert.deepEqual([...s.actividades].sort(), [...r.propias].sort(), 'nodo entero: las actividades del nodo y sus descendientes');
});
test('resumen: un PO repetido no se guarda', async () => {
  const ok = await ev(() => { const [a, b] = treeRoots.flatMap(allNodes).slice(1, 3); a.owner = b.owner = SUBC; subPo(a.id, 'PO-X'); return [subPo(b.id, 'PO-X'), subPo(b.id, 'PO-Y')]; });
  assert.deepEqual(ok, [false, true]);
});

test('resumen: cada actividad dice si es de la ruta crítica y su holgura', async () => {
  await ev(() => { cur().nodePlans = {}; cur().seeded = {}; });
  assert.ok(await loadCsv(page, fx('mini.csv')));
  const r = await ev(() => { const x = resumenActividades(), sch = schedule(gplan());
    return x.actividades.map(a => ({ critica: a.critica, holgura: a.holgura, crit: !!sch.res[a.id].crit, slack: sch.res[a.id].slack })); });
  assert.ok(r.length && r.every(a => typeof a.critica === 'boolean' && Number.isFinite(a.holgura)));
  assert.ok(r.every(a => a.critica === a.crit && a.holgura === a.slack), 'los mismos que el Gantt');
  assert.ok(r.some(a => a.critica), 'hay alguna actividad crítica');
});
