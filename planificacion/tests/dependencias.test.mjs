// Tipos de dependencia (FI, II, FF, IF), tramos, dependencias entre nodos, línea base y fecha límite (2.0.18).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; });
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
const conHito = pred => ev(pred => { nodeItems('C2').push({ id: 'H9', nodeId: 'C2', type: 'ms', name: 'Kick-off', start: '', dur: 0, pred, res: [], pr: 0, w: 1 }); const s = schedule(gplan()); const h = planItems().find(i => i.id === 'H9'); return { dia: fromDay(s.res.H9.s), idx: s.days.indexOf(s.res.H9.s), ancla: !!ancla(h), txt: anclaTxt(h) }; }, pred);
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
    if (editMode) toggleMode(); goNode('C2');
    const b = document.querySelector('[data-ficha="C2-T1"]'), h = document.querySelector('[data-ficha="H9"]'); if (!b) return 'sin botón';
    b.click(); const m = document.getElementById('act-modal');
    const out = [!m.classList.contains('hidden'), document.getElementById('ac-name').disabled, document.getElementById('act-save').classList.contains('hidden'), !!h];
    closeAct(); return out;
  });
  assert.deepEqual(r, [true, true, true, true]);
});
