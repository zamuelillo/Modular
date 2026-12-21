// Las fechas de la PBS (tareas, nodos e hitos) siguen a las predecesoras, como las barras del Gantt.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
const ev = (fn, arg) => page.evaluate(fn, arg);
beforeEach(async () => {
  if (app) await app.close();
  app = await openApp(); page = app.page; assert.equal(await loadCsv(page, fx('mini.csv')), true);
  await ev(() => { if (!editMode) toggleMode(); });
});
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });

// C2-T1 (1–12 mar) depende de C1-T2 (acaba el 26 feb) con 10 días hábiles de desfase: pasa al 15–26 mar
const empujar = lag => ev(lag => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag }]; commitTaskEdits();
  const n = globalNodes.C2, t = n.tasks[0]; return { tarea: [t.s, t.e], nodo: [n.start, n.due], s1: globalNodes.S1.due }; }, lag);

test('una tarea empujada por su predecesora cambia sus fechas en la PBS y las de su nodo', async () => {
  const r = await empujar(10);
  assert.deepEqual(r.tarea, ['2027-03-15', '2027-03-26']);
  assert.deepEqual(r.nodo, ['2027-03-15', '2027-03-26']);
});

test('si la predecesora deja de empujar, la tarea vuelve a su fecha', async () => {
  await empujar(10);
  const r = await empujar(0);
  assert.deepEqual(r.tarea, ['2027-03-01', '2027-03-12']);
  assert.deepEqual(r.nodo, ['2027-03-01', '2027-03-12']);
});

test('una fecha puesta a mano en la PBS después de la que permite la predecesora se respeta', async () => {
  await empujar(10);
  const r = await ev(() => { const t = globalNodes.C2.tasks[0]; t.s = '2027-04-05'; t.e = '2027-04-16'; commitTaskEdits(); return [t.s, t.e]; });
  assert.deepEqual(r, ['2027-04-05', '2027-04-16']);
});

test('un hito con varias predecesoras toma en la PBS la fecha a la que le empujan y el Gantt sigue avisando del retraso', async () => {
  const r = await ev(() => {
    globalNodes.C2.milestones.push({ id: 'HB', title: 'Revisión', date: '2027-03-12' }); syncTaskPlan(false);
    planItems().find(i => i.id === 'HB').pred = [{ id: 'C2-T1', lag: 0 }, { id: 'C1-T2', lag: 0 }];
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 10 }]; commitTaskEdits();
    const sch = schedule(gplan()); return { fecha: globalNodes.C2.milestones.find(m => m.id === 'HB').date, late: sch.res.HB.late, dias: sch.res.HB.lateDays };
  });
  assert.equal(r.fecha, '2027-03-26');
  assert.equal(r.late, true);
});

test('un nodo sin tareas sigue a su actividad cuando la empujan', async () => {
  const r = await ev(() => { planItems().find(i => i.id === 'C3-A').pred = [{ id: 'C2-T1', lag: 60 }]; commitTaskEdits(); return [globalNodes.C3.start, globalNodes.C3.due]; });
  assert.notEqual(r[0], '2027-05-03');
  assert.ok(r[0] > '2027-05-03' && r[1] > '2027-05-31', JSON.stringify(r));
});

// ---- Como MS Project: con predecesoras, la tarea empieza en cuanto lo permiten (se adelanta y se retrasa sola) ----
const fechasC2 = () => ev(() => { const t = globalNodes.C2.tasks[0]; return [t.s, t.e]; });
const acortarC1T2 = () => ev(() => { const t = globalNodes.C1.tasks.find(x => x.id === 'C1-T2'); t.e = '2027-02-12'; commitTaskEdits(); });

test('si la predecesora acaba antes, la tarea se adelanta', async () => {
  await ev(() => { const t = globalNodes.C2.tasks[0]; t.s = '2027-03-15'; t.e = '2027-03-26'; commitTaskEdits(); });   // con hueco de dos semanas
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; commitTaskEdits(); });
  assert.deepEqual(await fechasC2(), ['2027-03-01', '2027-03-12'], 'al enlazarla queda pegada a su predecesora');
  await acortarC1T2();
  assert.deepEqual(await fechasC2(), ['2027-02-15', '2027-02-26']);
});

test('moverla más tarde guarda el hueco como desfase y sigue atada a la predecesora', async () => {
  await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; commitTaskEdits(); });
  const lag = await ev(() => { const it = planItems().find(i => i.id === 'C2-T1'); it.start = '2027-03-15'; itemToTask(it); commitTaskEdits(); return planItems().find(i => i.id === 'C2-T1').pred[0].lag; });
  assert.equal(lag, 10);
  assert.deepEqual(await fechasC2(), ['2027-03-15', '2027-03-26']);
  await acortarC1T2();
  assert.deepEqual(await fechasC2(), ['2027-03-01', '2027-03-12'], 'se adelanta con su predecesora y conserva el hueco');
});

test('una actividad suelta o automática con predecesoras también se pega a ellas', async () => {
  const r = await ev(() => { planItems().find(i => i.id === 'C3-A').pred = [{ id: 'C2-T1', lag: 0 }]; commitTaskEdits();
    return { s: fromDay(schedule(gplan()).res['C3-A'].s), nodo: globalNodes.C3.start }; });
  assert.equal(r.s, '2027-03-15');
  assert.equal(r.nodo, '2027-03-15');
});

test('al abrir una PBS de la 2.0.48 no se pierde el desfase ni se mueve lo que ya estaba empujado', async () => {
  const r = await ev(() => {
    const it = planItems().find(i => i.id === 'C2-T1'), t = globalNodes.C2.tasks[0];
    it.pred = [{ id: 'C1-T2', lag: 10 }]; it.start = '2027-03-01'; it.fp = { s: '2027-03-15', e: '2027-03-26' }; t.s = '2027-03-15'; t.e = '2027-03-26';
    delete cur().asap; syncTaskPlan(false);
    const x = planItems().find(i => i.id === 'C2-T1'); return { lag: x.pred[0].lag, fechas: [t.s, t.e] };
  });
  assert.equal(r.lag, 10);
  assert.deepEqual(r.fechas, ['2027-03-15', '2027-03-26']);
});

// ---- Las predecesoras se leen en pequeño en la lista del Gantt y en la ficha del nodo ----
test('la lista del Gantt y la ficha del nodo dicen las predecesoras de cada tarea', async () => {
  const r = await ev(() => {
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 10 }, { id: 'C1-T1', tipo: 'II', lag: 0 }]; commitTaskEdits();
    openPlan(); const fila = document.querySelector('[data-fila="a:C2-T1"]').textContent;
    const chip = document.querySelector('[data-fila="a:C2-T1"] [data-predchip]'); chip.click();
    const lista = document.getElementById('ms-bubble').textContent;
    goNode('C2'); const ficha = document.body.textContent;
    return { fila, ficha, chip: chip.textContent, lista, txt: predsTxt(planItems().find(i => i.id === 'C2-T1')) };
  });
  assert.equal(r.txt, '← Fabricación +10, Diseño II');
  // En el Gantt, solo un contador; la lista sale al pulsarlo
  assert.doesNotMatch(r.fila, /Fabricación \+10/);
  assert.equal(r.chip.trim(), '← 2');
  assert.match(r.lista, /Fabricación · FI \+10 d/);
  assert.match(r.lista, /Diseño · II/);
  assert.match(r.ficha, /← Fabricación \+10, Diseño II/);
});

// ---- Importar: mandan las fechas del fichero; la diferencia con lo que permiten las predecesoras pasa a desfase, una vez ----
const H = 'ID;Parent_ID;Type;Name;Owner;Start;Due;Progress;Weight;Predecessors';
const CSV = [H, 'P1;;Product;Producto;Ana;;;;;', 'S1;P1;System;Sistema;Ana;;;;;',
  'T1;S1;Task;Diseño;Ana;2027-01-04;2027-01-29;0;1;',
  'T2;S1;Task;Fabricación;Ana;2027-02-01;2027-03-26;0;1;T1',
  'T3;S1;Task;Ensayo;Ana;2027-04-05;2027-04-16;0;1;T2:5',
  'T4;S1;Task;Entrega;Ana;2027-05-03;2027-05-07;0;1;T3'].join('\n');   // T4 empieza dos semanas después de lo que permite T3
const estado = () => ev(() => Object.values(globalNodes).flatMap(n => n.tasks).map(t => `${t.id} ${t.s}..${t.e} ${(planItems().find(i => i.id === t.id).pred || []).map(p => p.id + ':' + (p.lag || 0)).join(',')}`));

test('importar varias veces el mismo CSV de PBS deja siempre las mismas fechas, las del fichero', async () => {
  const esperado = ['T1 2027-01-04..2027-01-29 ', 'T2 2027-02-01..2027-03-26 T1:0', 'T3 2027-04-05..2027-04-16 T2:5', 'T4 2027-05-03..2027-05-07 T3:10'];
  for (let k = 1; k <= 3; k++) { assert.equal(await loadCsv(page, CSV), true); assert.deepEqual(await estado(), esperado, 'importación ' + k); }
});

test('reimportar el CSV que da la propia PBS no cambia nada', async () => {
  await loadCsv(page, CSV);
  const antes = await estado();
  for (let k = 1; k <= 2; k++) { await loadCsv(page, await ev(() => cur().csv)); assert.deepEqual(await estado(), antes, 'reimportación ' + k); }
});

test('un CSV de planificación importado conserva sus fechas y sus predecesoras', async () => {
  const r = await ev(() => {
    const items = parsePlanCsv('ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node\nA1;Uno;Task;2027-06-07;5;;Ana;0;1;C3\nA2;Dos;Task;2027-06-21;5;A1;Ana;0;1;C3', 'C3');
    aplicarActividades(items, false, ['C3'], false);
    const sch = schedule(gplan()), a2 = planItems().find(i => i.id === 'A2');
    return { s: fromDay(sch.res.A2.s), lag: a2.pred[0].lag };
  });
  assert.equal(r.s, '2027-06-21');
  assert.equal(r.lag, 5);
});

// ---- Una tarea sin fecha ni predecesoras empieza con su nodo; si el nodo no tiene fecha, con el primer nodo superior que la tenga ----
test('una tarea sin fecha en un nodo sin fechas empieza con el nodo superior, no hoy', async () => {
  const H2 = 'ID;Parent_ID;Type;Name;Owner;Start;Due;Progress;Weight;Predecessors';
  await loadCsv(page, [H2, 'P1;;Product;Producto;Ana;;;;;', 'S1;P1;System;Sistema;Ana;;;;;', 'C1;S1;Component;Sin fechas;Ana;;;;;',
    'C2;S1;Component;Con fechas;Ana;2027-06-07;2027-06-30;;;', 'T2;C1;Task;Sin fecha;Ana;;;0;1;', 'T5;C2;Task;Sin fecha en C2;Ana;;;0;1;'].join('\n'));
  const r = await ev(() => { const s = schedule(gplan()), f = id => fromDay(s.res[id].s); return { T2: f('T2'), T5: f('T5'), S1: globalNodes.S1.start }; });
  assert.equal(r.T5, '2027-06-07', 'con su nodo');
  assert.equal(r.T2, r.S1, 'con el nodo superior');
  assert.equal(r.T2, '2027-06-07');
});

// ---- Revisión de casos límite (2.0.52) ----
test('desfases muy grandes (positivos o negativos) y un año mal escrito no rompen el cálculo', async () => {
  const r = await ev(() => {
    const out = [], p = id => planItems().find(i => i.id === id);
    p('C2-T1').pred = [{ id: 'C1-T2', lag: -40 }]; commitTaskEdits(); out.push(globalNodes.C2.tasks[0].s);
    p('C2-T1').pred = [{ id: 'C1-T2', lag: 999999 }]; commitTaskEdits(); out.push(globalNodes.C2.tasks[0].s);
    p('C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; const t = globalNodes.C1.tasks[0]; t.s = '0207-01-04'; t.e = '0207-01-15'; commitTaskEdits(); out.push(globalNodes.C2.tasks[0].s);
    openPlan(); return out;
  });
  assert.equal(r[0], '2027-01-04');
  assert.ok(r[1] > '2040-01-01', r[1]);
  assert.equal(r[2], '2027-03-01', 'sigue a su predecesora aunque otra tarea tenga el año mal escrito');
  const v = await ev(() => validateData().R.filter(x => /0207-01-04/.test(x.msg)).length);
  assert.equal(v, 1, 'la validación avisa de la fecha con el año mal escrito');
});

test('una tarea que depende de un hito sin fecha no se va a hoy', async () => {
  const r = await ev(() => { globalNodes.C2.milestones.push({ id: 'HX', title: 'Sin fecha', date: '' }); syncTaskPlan(false);
    planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'HX', lag: 0 }]; commitTaskEdits(); const t = globalNodes.C2.tasks[0]; return [t.s, t.e]; });
  assert.deepEqual(r, ['2027-03-01', '2027-03-12']);
});

test('una predecesora sin fecha no hace que las fechas se retrasen en cada guardado', async () => {
  const r = await ev(() => { const n = globalNodes.C3; n.tasks.push({ id: 'C3-T1', text: 'X', s: '', e: '', pr: 0, w: .5 }, { id: 'C3-T2', text: 'Y', s: '', e: '', pr: 0, w: .5 }); syncTaskPlan(false);
    planItems().find(i => i.id === 'C3-T2').pred = [{ id: 'C3-T1', lag: 0 }]; const out = []; for (let k = 0; k < 3; k++) { commitTaskEdits(); out.push(n.tasks.map(t => t.s).join('/')); } return out; });
  assert.equal(new Set(r).size, 1, JSON.stringify(r));
  assert.ok(r[0].split('/').every(Boolean), 'la predecesora toma su fecha en la PBS');
});

test('mover a mano una tarea enlazada a un sábado la deja el lunes siguiente', async () => {
  const r = await ev(() => { planItems().find(i => i.id === 'C2-T1').pred = [{ id: 'C1-T2', lag: 0 }]; commitTaskEdits();
    const t = globalNodes.C2.tasks[0]; t.s = '2027-03-13'; t.e = '2027-03-26'; commitTaskEdits(); return [t.s, planItems().find(i => i.id === 'C2-T1').pred[0].lag]; });
  assert.deepEqual(r, ['2027-03-15', 10]);
});

test('un hito anclado cuya actividad se borra conserva su fecha y se sigue dibujando', async () => {
  const r = await ev(() => { globalNodes.C2.milestones.push({ id: 'HA', title: 'A', date: '' }); syncTaskPlan(false);
    planItems().find(i => i.id === 'HA').pred = [{ id: 'C2-T1', lag: 0 }]; commitTaskEdits();
    globalNodes.C2.tasks = []; commitTaskEdits(); const h = planItems().find(i => i.id === 'HA'); return [h.start, conFecha(h)]; });
  assert.deepEqual(r, ['2027-03-12', true]);
});

test('en un nodo sin tareas, cambiar sus fechas en la PBS mueve su actividad y mover la actividad cambia las del nodo', async () => {
  const r = await ev(() => { const n = globalNodes.C3; n.start = '2027-06-01'; n.due = '2027-06-30'; commitTaskEdits();
    const x = schedule(gplan()).res['C3-A'], a = [fromDay(x.s), fromDay(x.e - 1)];
    planItems().find(i => i.id === 'C3-A').start = '2027-07-01'; fechasPorPredecesoras(); return { a, nodo: [n.start, n.due] }; });
  assert.deepEqual(r.a, ['2027-06-01', '2027-06-30']);
  assert.deepEqual(r.nodo, ['2027-07-01', '2027-07-30']);
});

// ---- Tareas con avance: inicio real fijado (2.0.53) ----
test('una tarea en curso o terminada conserva su inicio aunque su predecesora acabe después', async () => {
  const r = await ev(() => { const p = id => planItems().find(i => i.id === id);
    p('C1-T2').pred = [{ id: 'C2-T1', lag: 0 }]; p('C1-T1').pred = [{ id: 'C2-T1', lag: 0 }]; commitTaskEdits();
    const sch = schedule(gplan()), a = globalNodes.C1.tasks[1], b = globalNodes.C1.tasks[0];
    return { curso: [a.s, a.e], hecha: [b.s, b.e], conf: sch.res['C1-T2'].conflicto, fija: sch.res['C1-T2'].fija, critHecha: sch.res['C1-T1'].crit, empujan: sch.res['C1-T2'].empujan }; });
  assert.deepEqual(r.curso, ['2027-01-18', '2027-02-26']);
  assert.deepEqual(r.hecha, ['2027-01-04', '2027-01-15']);
  assert.equal(r.fija, true);
  assert.ok(r.conf > 0, 'se marca el conflicto: empezó antes de que acabara su predecesora');
  assert.deepEqual(r.empujan, ['C2-T1']);
  assert.equal(r.critHecha, false, 'una tarea terminada no es crítica');
});

test('con el avance a 0 la tarea vuelve a seguir a su predecesora; moverla a mano con avance no crea desfase', async () => {
  const r = await ev(() => { const p = id => planItems().find(i => i.id === id), t = globalNodes.C1.tasks[1];
    p('C1-T2').pred = [{ id: 'C2-T1', lag: 0 }]; commitTaskEdits();
    t.s = '2027-01-25'; t.e = '2027-03-05'; commitTaskEdits(); const movida = [t.s, p('C1-T2').pred[0].lag];
    t.pr = 0; commitTaskEdits(); return { movida, cero: t.s }; });
  assert.deepEqual(r.movida, ['2027-01-25', 0]);
  assert.equal(r.cero, '2027-03-15');
});

test('en el Gantt: terminada en verde, inicio fijado marcado y el conflicto en ámbar con sus días; en la ficha y en la validación también', async () => {
  const r = await ev(() => { planItems().find(i => i.id === 'C1-T2').pred = [{ id: 'C2-T1', lag: 0 }]; commitTaskEdits(); openPlan();
    const bar = id => document.querySelector(`[data-fila="a:${id}"] [data-drag="move"]`), fila = id => document.querySelector(`[data-fila="a:${id}"]`);
    const out = { hecha: bar('C1-T1').className, fijada: !!bar('C1-T2').querySelector('[data-fijada]'), sinFijar: !!bar('C2-T1').querySelector('[data-fijada]'),
      conf: (fila('C1-T2').querySelector('[data-conflicto]') || {}).textContent || '', borde: bar('C1-T2').className, titulo: bar('C1-T2').title };
    goNode('C1'); out.ficha = (document.querySelector('[data-conflicto-tarea="C1-T2"]') || {}).textContent || '';
    out.val = validateData().R.filter(x => /Fabricación/.test(x.msg) && /antes de que acabara/.test(x.msg)).map(x => x.sev);
    return out; });
  assert.match(r.hecha, /bg-green-500\/30/);
  assert.doesNotMatch(r.hecha, /red/);
  assert.equal(r.fijada, true); assert.equal(r.sinFijar, false);
  assert.match(r.conf, /⚠ \d+ d/);
  assert.match(r.borde, /border-amber-400/); assert.match(r.borde, /border-dashed/);
  assert.match(r.titulo, /Inicio real fijado: 2027-01-18/);
  assert.match(r.titulo, /Empezó antes de que acabara «Pruebas»/);
  assert.match(r.ficha, /⚠/);
  assert.deepEqual(r.val, ['warn']);
});
