// Tipos de dependencia (FI, II, FF, IF), tramos, dependencias entre nodos, línea base y fecha límite (2.0.18).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; await page.evaluate(() => storeSet('pbs_plan_deps', 'todas')); });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const fresh = async (csv = fx('mini.csv')) => { await ev(() => { cur().nodePlans = {}; cur().seeded = {}; delete cur().lineasBase; delete cur().lineaBaseActiva; }); assert.equal(await loadCsv(page, csv), true); };
/* C2-T1 con un inicio y unas predecesoras; devuelve [inicio, último día] de C2-T1. */
const conPred = (start, pred) => ev(([start, pred]) => {
  const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = start; it.pred = pred;
  const s = schedule(gplan()).res['C2-T1']; return [fromDay(s.s), fromDay(s.e - 1)];
}, [start, pred]);

// ---------- Task 1: tipos de relación
test('II con desfase 2: la sucesora empieza 2 días hábiles después del inicio de la predecesora', async () => {
  await fresh();
  assert.deepEqual((await conPred('2027-01-04', [{ id: 'C1-T2', lag: 2, tipo: 'II' }]))[0], '2027-01-20');
});
test('FF: la sucesora acaba con la predecesora', async () => {
  await fresh();
  assert.deepEqual(await conPred('2027-01-04', [{ id: 'C1-T2', lag: 0, tipo: 'FF' }]), ['2027-02-15', '2027-02-26']);
});
test('IF: la sucesora acaba cuando empieza la predecesora', async () => {
  await fresh();
  assert.deepEqual(await conPred('2026-12-01', [{ id: 'C1-T2', lag: 0, tipo: 'IF' }]), ['2027-01-04', '2027-01-15']);
});
test('FF encadena el camino crítico', async () => {
  await fresh();
  const r = await ev(() => { nodePlans().C3 = []; const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = ''; it.pred = [{ id: 'C1-T2', lag: 0, tipo: 'FF' }]; const s = schedule(gplan()).res; return [s['C1-T2'].crit, s['C2-T1'].crit]; });   // sin la actividad de C3, que acaba más tarde
  assert.deepEqual(r, [true, true]);
});
test('II: holgura de la sucesora y la predecesora sigue en el camino crítico', async () => {
  await fresh();
  const r = await ev(() => { nodePlans().C3 = []; const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = ''; it.pred = [{ id: 'C1-T2', lag: 0, tipo: 'II' }]; const s = schedule(gplan()).res; return [s['C1-T2'].crit, s['C2-T1'].slack, fromDay(s['C2-T1'].s)]; });
  assert.deepEqual(r, [true, 20, '2027-01-18']);
});
test('sin tipo es fin-inicio (PBS de antes)', async () => {
  await fresh();
  const r = await ev(() => {
    const foto = () => { const s = schedule(gplan()).res; return JSON.stringify(Object.keys(s).sort().map(k => [k, s[k].es, s[k].ef, s[k].slack, s[k].crit])); };
    const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = ''; it.pred = [{ id: 'C1-T2', lag: 1 }]; const a = foto();
    it.pred = [{ id: 'C1-T2', lag: 1, tipo: 'FI' }]; return [a, foto()];
  });
  assert.equal(r[0], r[1]);
});
test('tipoDep acepta las formas inglesas', async () => {
  const r = await ev(() => [tipoDep({ tipo: 'SS' }), tipoDep({ tipo: 'SF' }), tipoDep({ tipo: 'FS' }), tipoDep({}), tipoDep({ tipo: 'FF' }), TIPOS_DEP.join()]);
  assert.deepEqual(r, ['II', 'IF', 'FI', 'FI', 'FF', 'FI,II,FF,IF']);
});

// ---------- Task 2: tramos
const T2 = [{ id: 't1', nombre: 'Diseño', dur: 3, hueco: 0 }, { id: 't2', nombre: 'Pruebas', dur: 2, hueco: 5 }];
/* C2-T1 con inicio, tramos y predecesoras; devuelve los tramos calculados [[inicio, último día], …] y dur. */
const conTramos = (start, tramos, pred = []) => ev(([start, tramos, pred]) => {
  const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = start; it.pred = pred; aplicarTramos(it, tramos);
  const r = schedule(gplan()).res['C2-T1']; return { dur: it.dur, tramos: (r.tramos || []).map(t => [fromDay(t.s), fromDay(t.e - 1)]), s: fromDay(r.s), u: fromDay(r.e - 1) };
}, [start, tramos, pred]);
test('tramos: hueco mínimo entre tramos', async () => {
  await fresh();
  const r = await conTramos('2027-03-01', T2);
  assert.equal(r.dur, 10);
  assert.deepEqual(r.tramos, [['2027-03-01', '2027-03-03'], ['2027-03-11', '2027-03-12']]);
  assert.deepEqual([r.s, r.u], ['2027-03-01', '2027-03-12']);
});
test('un enlace a un tramo lo retrasa sin mover los anteriores', async () => {
  await fresh();
  const r = await conTramos('2027-02-01', T2, [{ id: 'C1-T2', lag: 0, tipo: 'FI', a: 't2' }]);
  assert.deepEqual(r.tramos, [['2027-02-01', '2027-02-03'], ['2027-03-01', '2027-03-02']]);
});
test('un enlace desde un tramo', async () => {
  await fresh();
  await conTramos('2027-02-01', T2);
  const r = await ev(() => {
    nodeItems('C3').push({ id: 'A9', type: 'task', name: 'Retrofit pieza', start: '', dur: 2, pred: [{ id: 'C2-T1', lag: 0, tipo: 'FI', de: 't1' }], res: [], alloc: {} });
    return fromDay(schedule(gplan()).res.A9.s);
  });
  assert.equal(r, '2027-02-04');
});
test('la carga de recursos cuenta solo los días de tramo', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  const n = await ev(() => { const p = gplan(), s = schedule(p), o = resInfo(p, s).Luis; return Object.keys(o.load).filter(d => o.list.some(x => x.i.id === 'C2-T1' && d >= x.r.es && d < x.r.ef)).length; });
  assert.equal(n, 5);
});
test('un enlace a un tramo que ya no existe cuenta como a la tarea entera', async () => {
  await fresh();
  const a = await conTramos('2027-02-01', T2, [{ id: 'C1-T2', lag: 0, tipo: 'FI', a: 't9' }]);
  const b = await conTramos('2027-02-01', T2, [{ id: 'C1-T2', lag: 0, tipo: 'FI' }]);
  assert.deepEqual(a, b);
  assert.deepEqual(a.tramos[0], ['2027-03-01', '2027-03-03']);
});
test('quitar hasta un tramo deshace la división', async () => {
  await fresh();
  const r = await ev(() => { const it = nodeItems('C2').find(i => i.id === 'C2-T1'); aplicarTramos(it, [{ id: 't1', nombre: 'Diseño', dur: 3, hueco: 0 }, { id: 't2', nombre: 'P', dur: 2, hueco: 1 }]); aplicarTramos(it, [{ id: 't1', nombre: 'X', dur: 4, hueco: 0 }]); return [!!it.tramos, it.dur, tramosDe(it)]; });
  assert.deepEqual(r, [false, 4, null]);
});
test('otra tarea de la misma persona en el hueco no es sobrecarga de la tarea con tramos', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  const r = await ev(() => {
    nodeItems('C3').push({ id: 'A8', type: 'task', name: 'En el hueco', start: '2027-03-05', dur: 3, pred: [], res: ['Luis'], alloc: { Luis: 100 } });
    nodeItems('C2').find(i => i.id === 'C2-T1').res = ['Luis'];
    const p = gplan(), s = schedule(p), o = resInfo(p, s).Luis; return [o.over, isOver(o, o.list.find(x => x.i.id === 'C2-T1'))];
  });
  assert.deepEqual(r, [0, false]);
});

// ---------- Task 3: dependencias entre cualquier actividad de la PBS
test('la ficha ofrece predecesoras de cualquier nodo', async () => {
  await fresh();
  const r = await ev(() => { openAct(null, 'task', 'C3'); const o = actCtx.others.slice(); closeAct(); return o; });
  assert.ok(r.includes('C1-T1') && r.includes('C2-T1'), r.join());
});
test('mover una actividad a otro nodo conserva sus dependencias', async () => {
  await fresh();
  const r = await ev(() => { const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.pred = [{ id: 'C1-T2', lag: 0 }]; moverActividad('C2-T1', 'n:C3'); const x = planItems().find(i => i.id === 'C2-T1'); return [x.nodeId, x.pred.map(p => p.id)]; });
  assert.deepEqual(r, ['C3', ['C1-T2']]);
});
test('MS Project: una dependencia con una tarea de otro nodo se conserva', async () => {
  await fresh();
  const r = await ev(() => {
    const a = nodeItems('C3').find(i => i.id === 'C3-A'); a.pred = [{ id: 'C1-T2', lag: 0 }];
    const an = analizarProject(leerMspdi(planToMspdi()), { modo: 'nodos', nodo: 'P1' });
    const o = an.ops.find(x => x.it && x.it.id === 'C3-A');
    return { avisos: an.avisos.filter(t => /no está en su nodo/.test(t)), pred: o.pred.map(p => p.q.it && p.q.it.id) };
  });
  assert.deepEqual(r, { avisos: [], pred: ['C1-T2'] });
});

// ---------- Task 4: ficha de actividad
/* Abre la ficha de `id`, ejecuta `fn(k)` (k = posición de `predId` en la lista) y guarda; devuelve la actividad y el error. */
const enFicha = (id, predId, fn) => ev(([id, predId, fn]) => {
  openAct(id); const k = actCtx.others.indexOf(predId);
  const set = (sel, v) => { const e = document.getElementById(sel); if (e.type === 'checkbox') e.checked = v; else e.value = v; };
  new Function('k', 'set', fn)(k, set);
  saveAct(); const err = document.getElementById('act-err').textContent; closeAct();
  return { it: JSON.parse(JSON.stringify(planItems().find(i => i.id === id))), err };
}, [id, predId, fn]);
test('la ficha guarda tipo y desfase', async () => {
  await fresh();
  const { it } = await enFicha('C2-T1', 'C1-T2', `set('ap-' + k, true); set('at-' + k, 'II'); set('al-' + k, '3');`);
  assert.deepEqual(it.pred, [{ id: 'C1-T2', lag: 3, tipo: 'II' }]);
  const { it: b } = await enFicha('C2-T1', 'C1-T2', `set('at-' + k, 'FI');`);
  assert.deepEqual(b.pred, [{ id: 'C1-T2', lag: 3 }]);
});
test('dividir en tramos desde la ficha', async () => {
  await fresh();
  const n = await ev(() => { openAct('C2-T1'); const d = +document.getElementById('ac-dur').value; dividirTramos(); const t = [0, 1].map(k => +document.getElementById('tr-d-' + k).value); closeAct(); return [d, t[0] + t[1], document.querySelectorAll('[id^="tr-n-"]').length]; });
  assert.equal(n[0], n[1]); assert.equal(n[2], 2);
  const { it } = await enFicha('C2-T1', 'C1-T2', `dividirTramos(); set('tr-n-0', 'Diseño'); set('tr-d-0', '3'); set('tr-n-1', 'Pruebas'); set('tr-d-1', '2'); set('tr-h-1', '5');`);
  assert.deepEqual(it.tramos.map(t => [t.nombre, t.dur, t.hueco]), [['Diseño', 3, 0], ['Pruebas', 2, 5]]);
  assert.equal(it.dur, 10);
  const { it: b } = await enFicha('C2-T1', 'C1-T2', `quitarTramo(1);`);
  assert.equal(b.tramos, undefined);
});
test('la fecha límite se guarda', async () => {
  await fresh();
  const { it } = await enFicha('C2-T1', 'C1-T2', `set('ac-lim', '2027-03-05');`);
  assert.equal(it.limite, '2027-03-05');
  const { it: b } = await enFicha('C2-T1', 'C1-T2', `set('ac-lim', '');`);
  assert.equal('limite' in b, false);
});
test('II en bucle se rechaza como circular', async () => {
  await fresh();
  await ev(() => { nodeItems('C2').find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0, tipo: 'II' }]; });
  const { it, err } = await enFicha('C1-T2', 'C2-T1', `set('ap-' + k, true); set('at-' + k, 'II');`);
  assert.match(err, /circular/);
  assert.deepEqual(it.pred || [], (await ev(() => planItems().find(i => i.id === 'C1-T2').pred || [])));
  assert.equal((it.pred || []).some(p => p.id === 'C2-T1'), false);
});

// ---------- Task 5: Gantt
const gantt = () => ev(() => { openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
test('una tarea con tramos se dibuja con un bloque por tramo', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  await gantt();
  const r = await ev(() => [...document.querySelectorAll('[data-fila="a:C2-T1"] [data-tramo]')].map(e => [e.dataset.tramo, e.title]));
  assert.deepEqual(r.map(x => x[0]), ['t1', 't2']);
  assert.match(r[0][1], /Diseño/); assert.match(r[1][1], /Pruebas/);
});
test('las líneas salen y llegan por el extremo de su tipo', async () => {
  await fresh();
  const r = await ev(() => {
    const it = id => planItems().find(i => i.id === id);
    it('C2-T1').pred = [{ id: 'C1-T2', lag: 0, tipo: 'II' }, { id: 'C1-T1', lag: 0, tipo: 'FF' }];
    it('C3-A').pred = [{ id: 'C2-T1', lag: 0, tipo: 'IF' }, { id: 'C1-T2', lag: 0 }];
    openPlan(); ganttOf = treeRoots[0].id; refreshPlanView();
    const g = d => { const e = document.querySelector(`[data-dep="${d}"]`); return e && [e.dataset.tipo, e.dataset.sale, e.dataset.llega]; };
    return [g('C1-T2>C2-T1'), g('C1-T1>C2-T1'), g('C2-T1>C3-A'), g('C1-T2>C3-A')];
  });
  assert.deepEqual(r, [['II', 'inicio', 'inicio'], ['FF', 'fin', 'fin'], ['IF', 'inicio', 'fin'], ['FI', 'fin', 'inicio']]);
});
test('la fecha límite sobrepasada se marca y la validación avisa', async () => {
  await fresh();
  const r = await ev(() => {
    const it = planItems().find(i => i.id === 'C2-T1'), e = schedule(gplan()).res['C2-T1'].e;
    it.limite = fromDay(e - 3);
    openPlan(); ganttOf = treeRoots[0].id; refreshPlanView();
    const m = document.querySelector('[data-fila="a:C2-T1"] [data-limite]');
    return [!!m, m && m.classList.contains('bg-red-500'), validateData().R.filter(x => /fecha límite/.test(x.msg) && x.msg.includes(it.name)).length];
  });
  assert.deepEqual(r, [true, true, 1]);
  const ok = await ev(() => { const it = planItems().find(i => i.id === 'C2-T1'); it.limite = '2099-01-01'; refreshPlanView(); return [document.querySelector('[data-fila="a:C2-T1"] [data-limite]').classList.contains('bg-red-500'), validateData().R.filter(x => /fecha límite/.test(x.msg) && x.msg.includes(it.name)).length]; });
  assert.deepEqual(ok, [false, 0]);
});

// ---------- Task 6: crear dependencias arrastrando
test('crearDependencia deduce el tipo de los extremos', async () => {
  await fresh();
  const r = await ev(() => { const o = crearDependencia('C1-T2', 'inicio', 'C2-T1', 'fin'); return [o.ok, planItems().find(i => i.id === 'C2-T1').pred]; });
  assert.equal(r[0], true);
  assert.deepEqual(r[1].find(p => p.id === 'C1-T2'), { id: 'C1-T2', lag: 0, tipo: 'IF' });
  const t = await ev(() => [['fin', 'inicio'], ['inicio', 'inicio'], ['fin', 'fin']].map(([a, b]) => { crearDependencia('C1-T1', a, 'C3-A', b); const p = planItems().find(i => i.id === 'C3-A').pred.filter(x => x.id === 'C1-T1'); return [p.length, p[0].tipo || 'FI']; }));
  assert.deepEqual(t, [[1, 'FI'], [1, 'II'], [1, 'FF']]);
});
test('crearDependencia rechaza ciclos', async () => {
  await fresh();
  const r = await ev(() => {
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }];
    const antes = JSON.stringify(planItems().find(i => i.id === 'C1-T2').pred || []);
    const o = crearDependencia('C2-T1', 'fin', 'C1-T2', 'inicio');
    return [o.ok, JSON.stringify(planItems().find(i => i.id === 'C1-T2').pred || []) === antes, document.body.textContent.includes('crearía una dependencia circular')];
  });
  assert.deepEqual(r, [false, true, true]);
});
test('arrastrar del asa de fin a la barra de otra actividad crea FI', async () => {
  await fresh();
  await ev(() => { if (!editMode) toggleMode(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  await page.hover('[data-fila="a:C1-T1"]');
  const a = await page.locator('[data-id="C1-T1"][data-asa="fin"]').boundingBox();
  const b = await page.locator('[data-id="C2-T1"][data-asa="inicio"]').boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y + 30, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await page.mouse.up();
  const r = await ev(() => { const p = (planItems().find(i => i.id === 'C2-T1').pred || []).find(x => x.id === 'C1-T1'); const out = [p, document.getElementById('act-modal').classList.contains('hidden')]; if (editMode) toggleMode(); return out; });
  assert.deepEqual(r, [{ id: 'C1-T1', lag: 0 }, true]);
});

// ---------- Task 7: línea base
const barra = id => ev(id => { const b = document.querySelector(`[data-fila="a:${id}"] [data-drag="move"]`), lb = document.querySelector(`[data-fila="a:${id}"] [data-lb]`), f = document.querySelector(`[data-fila="a:${id}"]`);
  return { bar: b && b.className.match(/\b(top|h)-\S+/g).join(' '), lb: lb && lb.className.match(/\b(top|h)-\S+/g).join(' '), fila: f.classList.contains('h-8'), desvio: (document.querySelector(`[data-fila="a:${id}"] [data-desvio]`) || {}).textContent }; }, id);
test('guardar una línea base y verla a media altura', async () => {
  await fresh(); await gantt();
  assert.deepEqual(await barra('C2-T1'), { bar: 'top-2 h-4', lb: null, fila: true, desvio: undefined });
  const lb = await ev(() => { const id = guardarLineaBase('Aprobada'); elegirLineaBase(id); const x = cur().lineasBase.find(l => l.id === id); return [x.nombre, !!x.fecha, !!x.por, x.items['C2-T1']]; });
  assert.deepEqual(lb.slice(0, 3), ['Aprobada', true, true]);
  assert.deepEqual(lb[3], { s: '2027-03-01', e: '2027-03-12' });
  assert.deepEqual(await barra('C2-T1'), { bar: 'top-2 h-2', lb: 'top-4 h-2', fila: true, desvio: '0' });
});
test('el desvío cuenta días hábiles de retraso', async () => {
  await fresh(); await gantt();
  await ev(() => { elegirLineaBase(guardarLineaBase('Aprobada')); planItems().find(i => i.id === 'C2-T1').start = '2027-03-04'; refreshPlanView(); });
  assert.equal(await ev(() => desvioDe('C2-T1')), 3);
  assert.equal((await barra('C2-T1')).desvio, '+3');
});
test('actividades nuevas o borradas tras la línea base', async () => {
  await fresh(); await gantt();
  const r = await ev(() => {
    elegirLineaBase(guardarLineaBase('Aprobada'));
    nodeItems('C3').push({ id: 'NUEVA', type: 'task', name: 'Nueva', start: '', dur: 2, pred: [], res: [] });
    Object.keys(nodePlans()).forEach(k => { nodePlans()[k] = nodePlans()[k].filter(i => i.id !== 'C1-T1'); });
    refreshPlanView();
    return [desvioDe('NUEVA'), !!document.querySelector('[data-fila="a:NUEVA"] [data-lb]'), (document.querySelector('[data-fila="a:NUEVA"] [data-desvio]') || {}).textContent];
  });
  assert.deepEqual(r, ['nueva', false, 'nueva']);
});
test('borrar la línea base activa vuelve a la barra entera', async () => {
  await fresh(); await gantt();
  await ev(() => { const id = guardarLineaBase('Aprobada'); elegirLineaBase(id); borrarLineaBase(id); });
  assert.deepEqual(await barra('C2-T1'), { bar: 'top-2 h-4', lb: null, fila: true, desvio: undefined });
  assert.deepEqual(await ev(() => [cur().lineasBase.length, cur().lineaBaseActiva]), [0, undefined]);
});
test('la línea base guarda los tramos', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  const r = await ev(() => { const id = guardarLineaBase('Con tramos'); return cur().lineasBase.find(l => l.id === id).items['C2-T1']; });
  assert.deepEqual(r, { s: '2027-03-01', e: '2027-03-12', tramos: [['2027-03-01', '2027-03-03'], ['2027-03-11', '2027-03-12']] });
});
test('un hito con una sola predecesora que es FF o IF (o va a un tramo) no está anclado', async () => {
  await fresh();
  const r = await ev(() => { const h = { id: 'H9', type: 'ms', name: 'H', start: '', dur: 0, pred: [{ id: 'C1-T2', lag: 0, tipo: 'FF' }], res: [] }; const a = ancla(h); h.pred = [{ id: 'C1-T2', lag: 0 }]; return [a, !!ancla(h)]; });
  assert.deepEqual(r, [null, true]);
});
test('cambiar las fechas de la tarea en la PBS no descuadra sus tramos', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  const r = await ev(() => {
    const it = planItems().find(i => i.id === 'C2-T1'); itemToTask(it); commitTaskEdits();
    const t = globalNodes.C2.tasks.find(x => x.id === 'C2-T1'); t.e = '2027-04-30'; commitTaskEdits();
    const x = planItems().find(i => i.id === 'C2-T1'); return [x.dur, (x.tramos || []).map(t => t.dur), t.e];
  });
  assert.deepEqual(r, [10, [3, 2], '2027-03-12']);
});

// ---------- Correcciones tras la primera validación: hitos anclados a inicio o fin, fecha límite, %, tramos, ficha desde el nodo
const conHito = pred => ev(pred => { nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '', dur: 0, pred, res: [], pr: 0, w: 1 }); const s = schedule(gplan()); const h = planItems().find(i => i.id === 'H9'); return { dia: fromDay(s.res.H9.s), idx: s.res.H9.es - s.b0, ancla: !!ancla(h), txt: anclaTxt(h) }; }, pred);
test('hito anclado al inicio de una tarea, también con desfase negativo', async () => {
  await fresh();
  const a = await conHito([{ id: 'C2-T1', lag: 0, tipo: 'II' }]);
  assert.deepEqual([a.dia, a.ancla], ['2027-03-01', true]);
  assert.match(a.txt, /inicio de «?Pruebas/);
  await fresh();
  const b = await conHito([{ id: 'C2-T1', lag: -2, tipo: 'II' }]);
  assert.equal(b.dia, '2027-02-25');
});
test('hito anclado al fin con desfase negativo (fin − 10 d)', async () => {
  await fresh();
  const a = await conHito([{ id: 'C2-T1', lag: 0 }]);
  await fresh();
  const b = await conHito([{ id: 'C2-T1', lag: -10 }]);
  assert.equal(a.idx - b.idx, 10);
  assert.equal(b.ancla, true);
  assert.match(b.txt, /fin de «?Pruebas.*− ?10/);
});
test('arrastrar un hito anclado al inicio: a la derecha cambia el desfase; antes del inicio se desancla (reglas de siempre)', async () => {
  await fresh();
  await conHito([{ id: 'C2-T1', lag: 0, tipo: 'II' }]);
  const r = await ev(() => {
    const d0 = schedule(gplan()).res.H9.s;
    moverHito({ kind: 'plan', id: 'H9', d: d0, delta: 2, destino: null });
    const a = JSON.parse(JSON.stringify(planItems().find(i => i.id === 'H9').pred));
    moverHito({ kind: 'plan', id: 'H9', d: schedule(gplan()).res.H9.s, delta: -6, destino: null });
    const h = planItems().find(i => i.id === 'H9'); return [a, h.pred, h.start];
  });
  assert.deepEqual(r, [[{ id: 'C2-T1', lag: 2, tipo: 'II' }], [], '2027-02-25']);
});
test('arrastrar antes de lo que permiten sus predecesoras avisa', async () => {
  await fresh();
  await conHito([{ id: 'C2-T1', lag: 0 }, { id: 'C1-T2', lag: 0 }]);
  const r = await ev(() => { const d0 = schedule(gplan()).res.H9.s; moverHito({ kind: 'plan', id: 'H9', d: d0, delta: -7, destino: null }); return [...document.querySelectorAll('body > div.fixed.bottom-4')].map(t => t.textContent).join(' | '); });
  assert.match(r, /predecesoras/);
});
test('la ficha del hito ancla a inicio o fin con desfase', async () => {
  await fresh();
  await conHito([]);
  const r = await ev(() => {
    openAct('H9'); const t = document.getElementById('ah-t'), x = document.getElementById('ah-x'), l = document.getElementById('ah-l');
    t.value = 'C2-T1'; x.value = 'inicio'; l.value = '-2'; saveAct();
    const a = planItems().find(i => i.id === 'H9').pred;
    openAct('H9'); const pre = [document.getElementById('ah-t').value, document.getElementById('ah-x').value, document.getElementById('ah-l').value];
    document.getElementById('ah-x').value = 'fin'; saveAct();
    return [a, pre, planItems().find(i => i.id === 'H9').pred];
  });
  assert.deepEqual(r, [[{ id: 'C2-T1', lag: -2, tipo: 'II' }], ['C2-T1', 'inicio', '-2'], [{ id: 'C2-T1', lag: -2 }]]);
});
test('la fecha límite es un triángulo arriba de la fila: media fila, un cuarto con línea base', async () => {
  await fresh();
  const r = await ev(() => {
    planItems().find(i => i.id === 'C2-T1').limite = '2027-03-05';
    openPlan(); ganttOf = treeRoots[0].id; refreshPlanView();
    const m = () => { const e = document.querySelector('[data-fila="a:C2-T1"] [data-limite]'); return [e.getBoundingClientRect().height, e.style.clipPath.replace(/\s/g, ''), e.classList.contains('bg-red-500'), e.getBoundingClientRect().top - e.closest('[data-fila]').getBoundingClientRect().top]; };
    const a = m(); elegirLineaBase(guardarLineaBase('LB')); const b = m(); return [a, b];
  });
  assert.deepEqual(r[0], [16, 'polygon(0%0%,100%0%,50%100%)', true, 0]);
  assert.equal(r[1][0], 8);
});
test('el % de avance se lee fuera de la barra con línea base o con tramos; los tramos no llevan rótulo', async () => {
  await fresh();
  await conTramos('2027-03-01', T2);
  const r = await ev(() => {
    planItems().find(i => i.id === 'C2-T1').pr = 50; openPlan(); ganttOf = treeRoots[0].id; refreshPlanView();
    const fila = () => document.querySelector('[data-fila="a:C2-T1"]');
    const a = [[...fila().querySelectorAll('[data-tramo]')].map(e => e.textContent).join(''), fila().querySelector('[data-pct]')?.textContent];
    nodeItems('C2').find(i => i.id === 'C2-T1').tramos = undefined; aplicarTramos(planItems().find(i => i.id === 'C2-T1'), []); elegirLineaBase(guardarLineaBase('LB'));
    return [a, fila().querySelector('[data-pct]')?.textContent, fila().querySelectorAll('[data-drag="move"] ~ span.h-2, [data-drag="move"] ~ span.h-4').length];
  });
  assert.deepEqual(r, [['', '50%'], '50%', 0]);
});
test('la ficha de una tarea se abre desde la vista del nodo (en visualización, de solo lectura)', async () => {
  await fresh();
  await conHito([{ id: 'C2-T1', lag: 0 }]);
  const r = await ev(() => {
    commitTaskEdits(); if (editMode) toggleMode(); goNode('C2');   // el hito de la planificación es un hito del nodo
    const b = document.querySelector('[data-ficha="C2-T1"]'), h = document.querySelector('[data-ficha="H9"]'); if (!b) return 'sin botón';
    b.click(); const m = document.getElementById('act-modal');
    const out = [!m.classList.contains('hidden'), document.getElementById('ac-name').disabled, document.getElementById('act-save').classList.contains('hidden'), !!h];
    closeAct(); return out;
  });
  assert.deepEqual(r, [true, true, true, true]);
});

// ---------- 2.0.19: enlaces desde y hacia tramos intermedios, tramos que se arrastran y se fusionan, hitos del nodo
const T3 = [{ id: 't1', nombre: 'Diseño', dur: 3, hueco: 0 }, { id: 't2', nombre: 'Montaje', dur: 2, hueco: 3 }, { id: 't3', nombre: 'Ensayo', dur: 2, hueco: 3 }];
const tramosDeC2 = () => ev(() => { const it = planItems().find(i => i.id === 'C2-T1'), r = schedule(gplan()).res['C2-T1']; return { start: it.start, dur: it.dur, tramos: (it.tramos || null) && it.tramos.map(t => [t.id, t.nombre, t.dur, t.hueco]), fechas: (r.tramos || []).map(t => [fromDay(t.s), fromDay(t.e - 1)]) }; });
test('cada tramo tiene sus asas; las de los extremos de la tarea son las de la tarea entera', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  const r = await ev(() => { if (!editMode) toggleMode(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); const a = [...document.querySelectorAll('[data-asa][data-id="C2-T1"]')].map(e => e.dataset.asa + ':' + (e.dataset.tr || '')); toggleMode(); return a; });
  assert.deepEqual(r, ['inicio:', 'fin:t1', 'inicio:t2', 'fin:t2', 'inicio:t3', 'fin:']);
});
test('crearDependencia desde o hacia un tramo intermedio guarda de / a', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  const r = await ev(() => {
    crearDependencia('C2-T1', 'fin', 'C3-A', 'inicio', 't2');
    crearDependencia('C1-T2', 'fin', 'C2-T1', 'inicio', null, 't3');
    crearDependencia('C2-T1', 'inicio', 'C3-A', 'inicio', 't1');   // inicio del primer tramo = inicio de la tarea
    const p = id => JSON.parse(JSON.stringify(planItems().find(i => i.id === id).pred));
    return [p('C3-A'), p('C2-T1').find(x => x.id === 'C1-T2')];
  });
  assert.deepEqual(r, [[{ id: 'C2-T1', lag: 0, tipo: 'II' }], { id: 'C1-T2', lag: 0, a: 't3' }]);
});
test('arrastrar desde el asa de fin de un tramo intermedio crea la dependencia desde ese tramo', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => { if (!editMode) toggleMode(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  await page.hover('[data-fila="a:C2-T1"]');
  const a = await page.locator('[data-id="C2-T1"][data-asa="fin"][data-tr="t2"]').boundingBox();
  await page.hover('[data-fila="a:C3-A"]');
  const b = await page.locator('[data-id="C3-A"][data-asa="inicio"]').boundingBox();
  await page.hover('[data-fila="a:C2-T1"]');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(a.x + 30, a.y + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await page.mouse.up();
  const r = await ev(() => { const p = planItems().find(i => i.id === 'C3-A').pred; if (editMode) toggleMode(); return JSON.parse(JSON.stringify(p)); });
  assert.deepEqual(r, [{ id: 'C2-T1', lag: 0, de: 't2' }]);
});
test('mover un tramo cambia sus huecos con el anterior y el siguiente; los demás no se mueven', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => moverTramo('C2-T1', 't2', 1));
  assert.deepEqual(await tramosDeC2(), { start: '2027-03-01', dur: 13, tramos: [['t1', 'Diseño', 3, 0], ['t2', 'Montaje', 2, 4], ['t3', 'Ensayo', 2, 2]], fechas: [['2027-03-01', '2027-03-03'], ['2027-03-10', '2027-03-11'], ['2027-03-16', '2027-03-17']] });
});
test('mover el primer tramo cambia el inicio de la tarea sin mover los demás', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => moverTramo('C2-T1', 't1', 2));
  const r = await tramosDeC2();
  assert.deepEqual([r.start, r.tramos.map(t => t[3]), r.fechas], ['2027-03-03', [0, 1, 3], [['2027-03-03', '2027-03-05'], ['2027-03-09', '2027-03-10'], ['2027-03-16', '2027-03-17']]]);
});
test('un tramo que se solapa con el anterior se fusiona con él (nombre del primero)', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => moverTramo('C2-T1', 't2', -4));
  assert.deepEqual((await tramosDeC2()).tramos, [['t1', 'Diseño', 4, 0], ['t3', 'Ensayo', 2, 7]]);
});
test('un tramo que se solapa con el siguiente se fusiona y las dependencias del absorbido pasan al fusionado', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  const r = await ev(() => {
    planItems().find(i => i.id === 'C3-A').pred = [{ id: 'C2-T1', lag: 0, de: 't3' }];
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0, a: 't3' }];
    moverTramo('C2-T1', 't2', 4);
    return [planItems().find(i => i.id === 'C3-A').pred[0].de, planItems().find(i => i.id === 'C2-T1').pred[0].a];
  });
  assert.deepEqual((await tramosDeC2()).tramos, [['t1', 'Diseño', 3, 0], ['t2', 'Montaje', 3, 7]]);
  assert.deepEqual(r, ['t2', 't2']);
});
test('si al fusionar queda un solo tramo, la tarea vuelve a ser continua', async () => {
  await fresh(); await conTramos('2027-03-01', T2);
  const r = await ev(() => { planItems().find(i => i.id === 'C3-A').pred = [{ id: 'C2-T1', lag: 0, de: 't2' }]; moverTramo('C2-T1', 't2', -5); return JSON.parse(JSON.stringify(planItems().find(i => i.id === 'C3-A').pred)); });
  const t = await tramosDeC2();
  assert.deepEqual([t.tramos, t.dur, r], [null, 5, [{ id: 'C2-T1', lag: 0 }]]);
});
test('arrastrar un tramo en el Gantt lo mueve sin mover la tarea', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => { if (!editMode) toggleMode(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const b = await page.locator('[data-fila="a:C2-T1"] [data-tramo="t2"]').boundingBox();
  const ppd = await ev(() => { const w = document.querySelector('[data-fila="a:C2-T1"] [data-tn]'); return w.getBoundingClientRect().width / +w.dataset.tn; });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + ppd * 0.5, b.y + b.height / 2, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2 + ppd * 1.1, b.y + b.height / 2, { steps: 3 }); await page.mouse.up();
  await ev(() => { if (editMode) toggleMode(); });
  const r = await tramosDeC2();
  assert.deepEqual([r.start, r.tramos.map(t => t[3])], ['2027-03-01', [0, 4, 2]]);
});

const hitoDe = (nodo, id) => ev(([nodo, id]) => { const m = globalNodes[nodo].milestones.find(x => x.id === id); return m ? { title: m.title, date: m.date } : null; }, [nodo, id]);
test('los hitos de la PBS son hitos de la planificación (uno solo por hito)', async () => {
  await fresh();
  const r = await ev(() => { const m = globalNodes.P1.milestones[0], it = planItems().find(i => i.id === m.id); return it && [it.type, it.nodeId, it.name, it.start, !!it.mk]; });
  assert.deepEqual(r, ['ms', 'P1', 'Hito final', '2027-06-30', true]);
});
test('un hito creado en la planificación aparece en los hitos del nodo', async () => {
  await fresh();
  await ev(() => { nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '2027-04-01', dur: 0, pred: [], res: [], pr: 0, w: 1 }); commitTaskEdits(); });
  assert.deepEqual(await hitoDe('C2', 'H9'), { title: 'Kick-off', date: '2027-04-01' });
  assert.equal(await ev(() => planItems().filter(i => i.id === 'H9').length), 1);
});
test('un hito anclado lleva su fecha a la PBS; cambiar la fecha en la PBS lo desancla', async () => {
  await fresh();
  await ev(() => { nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '', dur: 0, pred: [{ id: 'C2-T1', lag: 0 }], res: [], pr: 0, w: 1 }); commitTaskEdits(); });
  assert.deepEqual(await hitoDe('C2', 'H9'), { title: 'Kick-off', date: '2027-03-12' });
  const r = await ev(() => { setMilestone('C2', globalNodes.C2.milestones.findIndex(m => m.id === 'H9'), 'date', '2027-05-03'); const h = planItems().find(i => i.id === 'H9'); return [h.pred, h.start]; });
  assert.deepEqual(r, [[], '2027-05-03']);
});
test('borrar el hito en la PBS lo quita de la planificación, y borrarlo en la planificación lo quita de la PBS', async () => {
  await fresh();
  const r = await ev(() => {
    nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '2027-04-01', dur: 0, pred: [], res: [], pr: 0, w: 1 });
    nodeItems('C3').find(i => i.id === 'C3-A').pred = [{ id: 'H9', lag: 0 }]; commitTaskEdits();
    delMilestone('C2', globalNodes.C2.milestones.findIndex(m => m.id === 'H9'));
    const a = [planItems().some(i => i.id === 'H9'), planItems().find(i => i.id === 'C3-A').pred.length];
    const id = globalNodes.P1.milestones[0].id; openAct(id); delAct();
    return [...a, globalNodes.P1.milestones.length, planItems().some(i => i.id === id)];
  });
  assert.deepEqual(r, [false, 0, 0, false]);
});
test('el hito sigue siendo el mismo al recargar la PBS (se reconoce por su nombre en el nodo)', async () => {
  await fresh();
  const r = await ev(() => {
    nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '', dur: 0, pred: [{ id: 'C2-T1', lag: 2 }], res: [], pr: 0, w: 1 }); commitTaskEdits();
    globalNodes.C2.milestones.forEach(m => delete m.id); syncTaskPlan(false);
    return [globalNodes.C2.milestones[0].id, JSON.parse(JSON.stringify(planItems().find(i => i.id === 'H9').pred))];
  });
  assert.deepEqual(r, ['H9', [{ id: 'C2-T1', lag: 2 }]]);
});
test('los hitos no tienen fila propia: el rombo va en la fila de su nodo, y las líneas llegan a él', async () => {
  await fresh();
  const r = await ev(() => {
    nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '', dur: 0, pred: [{ id: 'C2-T1', lag: 0 }], res: [], pr: 0, w: 1 }); commitTaskEdits();
    openPlan(); ganttOf = treeRoots[0].id; refreshPlanView();
    const filas = [...document.querySelectorAll('[data-fila]')].map(f => f.dataset.fila), k = filas.indexOf('n:C2'), c = document.querySelector('[data-dep="C2-T1>H9"] .dep-f');
    return [filas.includes('a:H9'), !!document.querySelector('[data-fila="n:C2"] [data-hito="H9"]'), !!document.querySelector(`[data-fila="n:P1"] [data-hito="${globalNodes.P1.milestones[0].id}"]`), document.querySelectorAll('[data-msdrag="pbs"]').length, c && Math.abs(+c.getAttribute('points').split(/[ ,]/)[1] - (k * 32 + 16)) < 1];
  });
  assert.deepEqual(r, [false, true, true, 0, true]);
});
test('con línea base, el rombo base va en la fila del nodo, más abajo, y el desvío del hito en su tooltip', async () => {
  await fresh();
  const r = await ev(() => {
    nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '', dur: 0, pred: [{ id: 'C2-T1', lag: 0 }], res: [], pr: 0, w: 1 }); commitTaskEdits();
    openPlan(); ganttOf = treeRoots[0].id; elegirLineaBase(guardarLineaBase('LB'));
    planItems().find(i => i.id === 'H9').pred[0].lag = 3; commitTaskEdits(); refreshPlanView();
    const h = document.querySelector('[data-fila="n:C2"] [data-hito="H9"]'), lb = document.querySelector('[data-fila="n:C2"] [data-lb]');
    return [!!lb && lb.getBoundingClientRect().top > h.getBoundingClientRect().top, /Desvío: \+3/.test(h.title)];
  });
  assert.deepEqual(r, [true, true]);
});
test('soltar un hito en una actividad: a partir del fin se ancla y sigue en su nodo; antes del fin, fecha fija', async () => {
  await fresh();
  const r = await ev(() => {
    nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '2027-04-01', dur: 0, pred: [], res: [], pr: 0, w: 1 }); commitTaskEdits();
    const fin = schedule(gplan()).res['C1-T2'].e - 1, d0 = schedule(gplan()).res.H9.s;
    moverHito({ kind: 'plan', id: 'H9', d: d0, delta: fin + 3 - d0, destino: 'a:C1-T2' });   // lunes 1 de marzo: 1 día hábil tras el fin
    const h = planItems().find(i => i.id === 'H9'), a = [h.nodeId, JSON.parse(JSON.stringify(h.pred)), globalNodes.C2.milestones.some(m => m.id === 'H9')];
    moverHito({ kind: 'plan', id: 'H9', d: schedule(gplan()).res.H9.s, delta: -14, destino: 'a:C1-T2' });
    const b = planItems().find(i => i.id === 'H9'); return [a, [b.nodeId, b.pred, b.start]];
  });
  assert.deepEqual(r, [['C2', [{ id: 'C1-T2', lag: 0 }], true], ['C2', [], '2027-02-12']]);
});
test('soltar un hito en la fila de otro nodo lo lleva a ese nodo, también en la PBS', async () => {
  await fresh();
  const r = await ev(() => {
    nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '2027-04-01', dur: 0, pred: [], res: [], pr: 0, w: 1 }); commitTaskEdits();
    moverHito({ kind: 'plan', id: 'H9', d: schedule(gplan()).res.H9.s, delta: 0, destino: 'n:C1' });
    return [planItems().find(i => i.id === 'H9').nodeId, globalNodes.C1.milestones.map(m => m.id), globalNodes.C2.milestones.length];
  });
  assert.deepEqual(r, ['C1', ['H9'], 0]);
});
test('arrastrar el rombo en la fila del nodo cambia la fecha del hito', async () => {
  await fresh();
  await ev(() => { if (!editMode) toggleMode(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const id = await ev(() => globalNodes.P1.milestones[0].id);
  const b = await page.locator(`[data-fila="n:P1"] [data-hito="${id}"]`).boundingBox();
  const ppd = await ev(() => { const w = document.querySelector('[data-fila="n:P1"] [data-tn]'); return w.getBoundingClientRect().width / +w.dataset.tn; });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + ppd * 3, b.y + b.height / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2 + ppd * 5, b.y + b.height / 2, { steps: 4 }); await page.mouse.up();
  await ev(() => { if (editMode) toggleMode(); });
  assert.deepEqual(await hitoDe('P1', id), { title: 'Hito final', date: '2027-07-05' });   // 30 jun (mié) + 5 días = 5 jul (lun)
});
test('la vista del nodo tiene la ficha de cada hito', async () => {
  await fresh();
  const r = await ev(() => { if (editMode) toggleMode(); goNode('P1'); const id = globalNodes.P1.milestones[0].id; return [!!document.querySelector(`[data-ficha="${id}"]`), document.body.textContent.split('Hito final').length > 1]; });
  assert.deepEqual(r, [true, true]);
});

// ---------- 2.0.20: las líneas salen y llegan por fuera de los extremos, con flecha, y se resaltan al pasar el ratón
/* Geometría de una dependencia, relativa al SVG: puntos de la línea, punta de la flecha y base, y bordes de las barras. */
const geo = (k, de, a) => ev(([k, de, a]) => {
  const s = document.querySelector('svg[data-lineas]').getBoundingClientRect(), g = document.querySelector(`[data-dep="${k}"]`); if (!g) return null;
  const pts = g.querySelector('.dep-l').getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
  const fl = g.querySelector('.dep-f').getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number));
  const caja = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left - s.left, r: r.right - s.left, cx: r.left + r.width / 2 - s.left, cy: r.top + r.height / 2 - s.top }; };
  return { pts, punta: fl[0], base: (fl[1][0] + fl[2][0]) / 2, de: caja(de), a: caja(a), titulo: (g.querySelector('title') || {}).textContent };
}, [k, de, a]);
const cerca = (x, y, t = 1.5) => Math.abs(x - y) <= t;
test('FI: la línea sale por la derecha del fin, por fuera de la barra, y entra con flecha en el inicio', async () => {
  await fresh();
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const g = await geo('C1-T2>C2-T1', '[data-fila="a:C1-T2"] [data-drag="move"]', '[data-fila="a:C2-T1"] [data-drag="move"]');
  assert.ok(cerca(g.pts[0][0], g.de.r) && cerca(g.pts[0][1], g.de.cy), 'sale del borde derecho, a media altura de la barra');
  assert.ok(cerca(g.pts[1][0], g.de.r + 8) && cerca(g.pts[1][1], g.de.cy), 'primero 8 px en horizontal, hacia fuera');
  assert.ok(cerca(g.punta[0], g.a.l) && cerca(g.punta[1], g.a.cy), 'la punta toca el inicio de la sucesora');
  assert.ok(g.base < g.punta[0], 'la flecha apunta a la derecha');
});
test('FF e II: salen y llegan por el lado de su extremo, y la flecha apunta hacia él', async () => {
  await fresh();
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T1', lag: 0, tipo: 'FF' }, { id: 'C1-T2', lag: 0, tipo: 'II' }]; openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const ff = await geo('C1-T1>C2-T1', '[data-fila="a:C1-T1"] [data-drag="move"]', '[data-fila="a:C2-T1"] [data-drag="move"]');
  assert.ok(cerca(ff.pts[0][0], ff.de.r) && cerca(ff.pts[1][0], ff.de.r + 8), 'FF sale por la derecha');
  assert.ok(cerca(ff.punta[0], ff.a.r) && ff.base > ff.punta[0], 'FF llega al fin con la flecha hacia la izquierda');
  const ii = await geo('C1-T2>C2-T1', '[data-fila="a:C1-T2"] [data-drag="move"]', '[data-fila="a:C2-T1"] [data-drag="move"]');
  assert.ok(cerca(ii.pts[0][0], ii.de.l) && cerca(ii.pts[1][0], ii.de.l - 8), 'II sale por la izquierda');
  assert.ok(cerca(ii.punta[0], ii.a.l) && ii.base < ii.punta[0], 'II llega al inicio con la flecha hacia la derecha');
});
test('si la sucesora empieza antes del fin, la línea rodea por el borde entre filas sin cruzar la barra de origen', async () => {
  await fresh();
  await ev(() => { const it = planItems().find(i => i.id === 'C2-T1'); it.start = '2027-01-04'; it.pred = [{ id: 'C1-T1', lag: -5 }]; openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const g = await geo('C1-T1>C2-T1', '[data-fila="a:C1-T1"] [data-drag="move"]', '[data-fila="a:C2-T1"] [data-drag="move"]');
  const filas = await ev(() => { const s = document.querySelector('svg[data-lineas]').getBoundingClientRect().top; return [...document.querySelectorAll('[data-fila]')].map(f => f.getBoundingClientRect().top - s); });
  assert.equal(g.pts.length, 6);
  assert.ok(filas.some(y => cerca(g.pts[2][1], y)), 'el tramo horizontal de vuelta va por el borde de una fila');
  assert.ok(cerca(g.punta[0], g.a.l) && g.base < g.punta[0]);
});
test('con línea base, la línea va a media altura de la barra actual (mitad superior)', async () => {
  await fresh();
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; openPlan(); ganttOf = treeRoots[0].id; elegirLineaBase(guardarLineaBase('LB')); });
  const g = await geo('C1-T2>C2-T1', '[data-fila="a:C1-T2"] [data-drag="move"]', '[data-fila="a:C2-T1"] [data-drag="move"]');
  assert.ok(cerca(g.pts[0][1], g.de.cy) && cerca(g.punta[1], g.a.cy));
});
test('a un hito: la flecha llega al borde del rombo, no a su centro', async () => {
  await fresh();
  await ev(() => { nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '', dur: 0, pred: [{ id: 'C2-T1', lag: 0 }], res: [], pr: 0, w: 1 }); commitTaskEdits(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const g = await geo('C2-T1>H9', '[data-fila="a:C2-T1"] [data-drag="move"]', '[data-hito="H9"]');
  const d = g.a.cx - g.punta[0];
  assert.ok(d > 5 && d < 10, 'a la izquierda del centro del rombo: ' + d);
  assert.ok(cerca(g.punta[1], g.a.cy));
});
test('al pasar el ratón la línea se resalta y dice tipo, actividades y desfase', async () => {
  await fresh();
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 2 }]; openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const g = await geo('C1-T2>C2-T1', '[data-fila="a:C1-T2"] [data-drag="move"]', '[data-fila="a:C2-T1"] [data-drag="move"]');
  assert.match(g.titulo, /^FI · «Fabricación» → «Pruebas» · desfase \+2 d háb\./);
  const color = () => ev(() => getComputedStyle(document.querySelector('[data-dep="C1-T2>C2-T1"] .dep-l')).stroke);
  const antes = await color();
  const box = await ev(() => { const s = document.querySelector('svg[data-lineas]').getBoundingClientRect(); const p = document.querySelector('[data-dep="C1-T2>C2-T1"] .dep-l').getAttribute('points').trim().split(/\s+/).map(q => q.split(',').map(Number)); return { x: s.left + p[2][0], y: s.top + (p[1][1] + p[2][1]) / 2 }; });
  await page.mouse.move(box.x, box.y);
  const durante = await color();
  await page.mouse.move(5, 5);
  assert.notEqual(antes, durante);
});

// ---------- Alargar y acortar tramos tirando de sus bordes
const arrastrarBorde = async (tramo, lado, dias) => {
  await ev(() => { if (!editMode) toggleMode(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView(); });
  const sel = `[data-fila="a:C2-T1"] [data-tramo="${tramo}"] [data-drag="${lado}"]`;
  const ppd = await ev(s => { const w = document.querySelector(s).closest('[data-tn]'); return w.getBoundingClientRect().width / +w.dataset.tn; }, sel);
  const b = await page.locator(sel).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + dias * ppd * 0.5, y, { steps: 3 }); await page.mouse.move(x + dias * ppd, y, { steps: 3 }); await page.mouse.up();
  await ev(() => { if (editMode) toggleMode(); });
};
test('cada tramo tiene bordes para alargar o acortar (y la barra con tramos no tiene los de la tarea entera)', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  const r = await ev(() => { if (!editMode) toggleMode(); openPlan(); ganttOf = treeRoots[0].id; refreshPlanView();
    const f = document.querySelector('[data-fila="a:C2-T1"]'), a = [...f.querySelectorAll('[data-tramo] [data-drag]')].map(e => e.closest('[data-tramo]').dataset.tramo + ':' + e.dataset.drag);
    const sueltos = f.querySelectorAll('[data-drag="move"] > [data-drag="l"], [data-drag="move"] > [data-drag="r"]').length; toggleMode(); return [a, sueltos]; });
  assert.deepEqual(r, [['t1:tl', 't1:tr', 't2:tl', 't2:tr', 't3:tl', 't3:tr'], 0]);
});
test('tirar del borde derecho de un tramo lo alarga y acorta el hueco con el siguiente', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await arrastrarBorde('t2', 'tr', 1);
  assert.deepEqual((await tramosDeC2()).tramos, [['t1', 'Diseño', 3, 0], ['t2', 'Montaje', 3, 3], ['t3', 'Ensayo', 2, 2]]);
});
test('tirar del borde izquierdo de un tramo intermedio lo alarga hacia atrás', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await arrastrarBorde('t3', 'tl', -1);
  const r = await tramosDeC2();
  assert.deepEqual([r.tramos, r.fechas[2]], [[['t1', 'Diseño', 3, 0], ['t2', 'Montaje', 2, 3], ['t3', 'Ensayo', 3, 2]], ['2027-03-15', '2027-03-17']]);
});
test('redimensionar tramos: primer tramo por la izquierda, último por la derecha, mínimo 1 día y fusión al tocarse', async () => {
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => redimTramo('C2-T1', 't1', 'tl', 1));
  let r = await tramosDeC2();
  assert.deepEqual([r.start, r.tramos, r.fechas[1]], ['2027-03-02', [['t1', 'Diseño', 2, 0], ['t2', 'Montaje', 2, 3], ['t3', 'Ensayo', 2, 3]], ['2027-03-09', '2027-03-10']]);
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => redimTramo('C2-T1', 't3', 'tr', 2));
  r = await tramosDeC2(); assert.deepEqual([r.dur, r.tramos[2]], [15, ['t3', 'Ensayo', 4, 3]]);
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => redimTramo('C2-T1', 't2', 'tr', -5));
  assert.deepEqual((await tramosDeC2()).tramos.slice(1), [['t2', 'Montaje', 1, 3], ['t3', 'Ensayo', 2, 4]]);
  await fresh(); await conTramos('2027-03-01', T3);
  await ev(() => redimTramo('C2-T1', 't1', 'tr', 3));
  assert.deepEqual((await tramosDeC2()).tramos, [['t1', 'Diseño', 8, 0], ['t3', 'Ensayo', 2, 3]]);
});

test('ficha: las predecesoras activas se ven arriba; marcar una la sube y desmarcarla la devuelve a su nodo; los recursos van plegados', async () => {
  await fresh();
  const r = await ev(() => {
    if (!editMode) toggleMode();
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 3 }]; commitTaskEdits(); openAct('C2-T1');
    const arriba = () => [...document.querySelectorAll('#ac-pact [data-pred] span[title]')].map(e => e.title);
    const a = arriba(), k = actCtx.others.indexOf('C1-T1'), c = document.getElementById('ap-' + k);
    c.checked = true; moverPred(c); const b = arriba();
    saveAct(); const guardadas = planItems().find(i => i.id === 'C2-T1').pred.map(p => p.id);
    openAct('C2-T1'); const c2 = document.getElementById('ap-' + actCtx.others.indexOf('C1-T2')); c2.checked = false; moverPred(c2);
    const enSuNodo = !!c2.closest('#ac-pcand'), plegado = !document.getElementById('ac-recursos').open; closeAct();
    return { a, b, guardadas, enSuNodo, plegado };
  });
  assert.deepEqual(r.a, ['Fabricación']);
  assert.deepEqual(r.b, ['Fabricación', 'Diseño']);
  assert.deepEqual(r.guardadas.sort(), ['C1-T1', 'C1-T2']);
  assert.equal(r.enSuNodo, true);
  assert.equal(r.plegado, true);
});
