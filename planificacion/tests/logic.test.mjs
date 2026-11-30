// Tests de caracterización de la lógica (se ejecutan dentro de la página real)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;
before(async () => { app = await openApp(); page = app.page; });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
// Cada test parte de una planificación vacía y del CSV indicado
const fresh = async (csv = fx('mini.csv')) => { await ev(() => { cur().nodePlans = {}; cur().seeded = {}; }); assert.equal(await loadCsv(page, csv), true); };

// ---------- CSV: lectura, separadores y validación
test('detecta el separador ; , y tabulador', async () => {
  const r = await ev(() => [detectSep('a;b;c\n1;2;3'), detectSep('a,b,c\n1,2,3'), detectSep('a\tb\tc\n1\t2\t3')]);
  assert.deepEqual(r, [';', ',', '\t']);
});

test('lee el CSV mini: nodos, tareas por filas Task y jerarquía', async () => {
  await fresh();
  const r = await ev(() => ({ nodes: Object.keys(globalNodes).sort(), roots: treeRoots.map(n => n.id), tasks: Object.fromEntries(Object.values(globalNodes).map(n => [n.id, n.tasks.map(t => t.text)])), s1kids: globalNodes.S1.children.map(c => c.id) }));
  assert.deepEqual(r.nodes, ['C1', 'C2', 'C3', 'P1', 'S1']);
  assert.deepEqual(r.roots, ['P1']);
  assert.deepEqual(r.tasks.C1, ['Diseño', 'Fabricación']);
  assert.deepEqual(r.tasks.C2, ['Pruebas']);
  assert.deepEqual(r.s1kids, ['C1', 'C2', 'C3']);
});

test('el mismo CSV separado por comas da el mismo resultado', async () => {
  await fresh(fx('mini-comas.csv'));
  const n = await ev(() => [Object.keys(globalNodes).length, globalNodes.C1.tasks.length, globalNodes.C1.tasks[1].s]);
  assert.deepEqual(n, [5, 2, '2027-01-18']);
});

for (const [file, why, line] of [
  ['err-duplicado.csv', 'ID repetido', 3],
  ['err-tarea-sin-nodo.csv', 'nodo inexistente', 3],
  ['err-ciclo.csv', 'ciclo', null],
  ['err-padre-propio.csv', 'padre propio', null],
  ['err-cabecera.csv', 'sin cabecera', null],
  ['err-id-vacio.csv', 'ID vacío', null],
]) {
  test(`rechaza CSV no válido (${why})`, async () => {
    const msg = await ev(c => { try { parsePbs(c); return null; } catch (e) { return e.message; } }, fx(file));
    assert.ok(msg, 'debería lanzar error');
    if (line) assert.match(msg, new RegExp('Línea ' + line));
  });
}

test('una carga no válida no cambia los datos (rollback)', async () => {
  await fresh();
  const before = await ev(() => Object.keys(globalNodes).length);
  assert.equal(await loadCsv(page, fx('err-duplicado.csv')), false);
  const r = await ev(() => [Object.keys(globalNodes).length, !!globalNodes.P1, document.getElementById('csv-err').textContent]);
  assert.equal(r[0], before); assert.equal(r[1], true); assert.match(r[2], /No se han cargado/);
});

test('exporta con ; y cabecera completa; ida y vuelta sin pérdidas', async () => {
  await fresh();
  const r = await ev(() => {
    const csv = document.getElementById('csv-input').value, snap = nodes => Object.values(nodes).map(n => n.id + ':' + n.tasks.map(t => [t.text, t.pr, t.b, t.o, t.s, t.e, t.ac, Math.round(t.w * 1000)].join('/')).join('|')).sort().join('\n');
    return { head: csv.split('\n')[0], a: snap(globalNodes), b: snap(parsePbs(csv).nodes), taskRows: csv.split('\n').filter(l => l.split(';')[2] === 'Task').length };
  });
  assert.equal(r.head, 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors;Active');
  assert.equal(r.taskRows, 3);
  assert.equal(r.a, r.b);
});

test('formato antiguo (columna Tasks) se lee y se exporta como filas Task equivalentes', async () => {
  await fresh(fx('ejemplo-formato-antiguo.csv'));
  const r = await ev(() => {
    const csv = document.getElementById('csv-input').value, snap = nodes => Object.values(nodes).map(n => n.id + ':' + n.tasks.map(t => [t.text, t.pr, t.b, t.o].join('/')).join('|')).sort().join('\n');
    return { same: snap(globalNodes) === snap(parsePbs(csv).nodes), tasks: Object.values(globalNodes).reduce((a, n) => a + n.tasks.length, 0), nodes: Object.keys(globalNodes).length };
  });
  assert.equal(r.same, true);
  assert.equal(r.nodes, 34); assert.equal(r.tasks, 86);
});

// ---------- Pesos, avance y fechas
test('pesos por duración cuando todas las tareas tienen fechas', async () => {
  await fresh();
  const w = await ev(() => globalNodes.C1.tasks.map(t => +t.w.toFixed(3)));
  assert.deepEqual(w, [0.25, 0.75]); // 10 y 30 días hábiles
});

test('avance del nodo = Σ peso × avance de sus tareas', async () => {
  await fresh();
  const r = await ev(() => [pctOf(agg(globalNodes.C1)), pctOf(agg(globalNodes.C2))]);
  assert.deepEqual(r, [63, 0]); // 0.25·100 + 0.75·50 = 62.5
});

test('sin fechas en todas las tareas se respetan los pesos del CSV', async () => {
  const csv = fx('mini.csv').replace('C2-T1;C2;Task;Pruebas;;2000;;0;;;;Luis;;2027-03-01;2027-03-12;;0;1', 'C2-T1;C2;Task;Pruebas;;2000;;100;;;;Luis;;;;;0;0.2\nC2-T2;C2;Task;Informe;;0;;0;;;;Luis;;;;;0;0.8');
  await fresh(csv);
  const r = await ev(() => [globalNodes.C2.tasks.map(t => +t.w.toFixed(2)), pctOf(agg(globalNodes.C2))]);
  assert.deepEqual(r, [[0.2, 0.8], 20]);
});

test('fechas: cada nodo toma el mínimo y máximo de sus tareas y nodos inferiores', async () => {
  await fresh();
  const r = await ev(() => Object.fromEntries(['C1', 'C2', 'C3', 'S1', 'P1'].map(id => [id, [globalNodes[id].start, globalNodes[id].due]])));
  assert.deepEqual(r.C1, ['2027-01-04', '2027-02-26']);
  assert.deepEqual(r.C2, ['2027-03-01', '2027-03-12']);
  assert.deepEqual(r.C3, ['2027-05-03', '2027-05-31']); // sin tareas: conserva las suyas
  assert.deepEqual(r.S1, ['2027-01-04', '2027-05-31']);
  assert.deepEqual(r.P1, ['2027-01-04', '2027-05-31']);
});

test('cambiar una fecha de tarea sube por el árbol', async () => {
  await fresh();
  const r = await ev(() => { update('C2', n => { n.tasks[0].e = '2027-09-30'; }); return [globalNodes.C2.due, globalNodes.S1.due, globalNodes.P1.due]; });
  assert.deepEqual(r, ['2027-09-30', '2027-09-30', '2027-09-30']);
});

test('fechas calculadas se marcan como derivadas', async () => {
  await fresh();
  const r = await ev(() => ['C1', 'C3', 'S1'].map(id => datesDerived(globalNodes[id])));
  assert.deepEqual(r, [true, false, true]);
});

// ---------- Planificación
test('al cargar un CSV las tareas pasan a la planificación con sus fechas', async () => {
  await fresh();
  const r = await ev(() => planItems().filter(i => i.type === 'task').map(i => [i.id, i.start, i.dur, i.pr]));
  assert.deepEqual(r, [['C1-T1', '2027-01-04', 10, 100], ['C1-T2', '2027-01-18', 30, 50], ['C2-T1', '2027-03-01', 10, 0], ['C3-A', '2027-05-03', 21, 0]]);
});

test('calendario: la duración cuenta días hábiles (salta fines de semana)', async () => {
  await fresh();
  const r = await ev(() => { const s = schedule(gplan()).res['C2-T1']; return [fromDay(s.s), fromDay(s.e - 1)]; });
  assert.deepEqual(r, ['2027-03-01', '2027-03-12']);
});

test('predecesora fin-inicio retrasa la sucesora', async () => {
  await fresh();
  const r = await ev(() => { const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.start = '2027-01-04'; it.pred = [{ id: 'C1-T2', lag: 0 }]; const s = schedule(gplan()).res; return [fromDay(s['C1-T2'].e - 1), fromDay(s['C2-T1'].s)]; });
  assert.deepEqual(r, ['2027-02-26', '2027-03-01']);
});

test('sobrecarga: dos tareas solapadas de la misma persona al 100 %', async () => {
  await fresh();
  const r = await ev(() => {
    const a = nodeItems('C2'); a.push({ id: 'X1', nodeId: 'C2', name: 'X1', type: 'task', start: '2027-03-01', dur: 10, pred: [], res: ['Luis'], pr: 0, w: 1 });
    nodeItems('C2').find(i => i.id === 'C2-T1').res = ['Luis'];
    const p = gplan(), s = schedule(p); return resInfo(p, s).Luis.over > 0;
  });
  assert.equal(r, true);
});

test('una tarea completada no cuenta para sobrecargas ni conserva recursos', async () => {
  await fresh();
  const r = await ev(() => {
    const mk = (id, pr) => ({ id, nodeId: 'C2', name: id, type: 'task', start: '2027-06-01', dur: 10, pred: [], res: ['Luis'], pr, w: 1 });
    nodeItems('C2').push(mk('D1', 100), mk('D2', 100), mk('D3', 0));
    const p = gplan(), s = schedule(p), ri = resInfo(p, s);
    return { over: ri.Luis.over, d1res: nodeItems('C2').find(i => i.id === 'D1').res.length, by: nodeItems('C2').find(i => i.id === 'D1').by };
  });
  assert.equal(r.over, 0); assert.equal(r.d1res, 0); assert.equal(r.by, 'Luis');
});

test('una tarea completada de la PBS guarda quién la hizo dentro de la tarea', async () => {
  await fresh();
  const r = await ev(() => { globalNodes.C1.tasks[0].o = ''; const it = nodeItems('C1').find(i => i.id === 'C1-T1'); it.res = ['Ana']; planItems(); return [it.res.length, globalNodes.C1.tasks[0].o]; });
  assert.deepEqual(r, [0, 'Ana']);
});

test('saneado de datos dañados: fecha inválida y duración no numérica', async () => {
  await fresh();
  const r = await ev(() => { const it = nodeItems('C2')[0]; it.start = 'xx'; it.dur = 'abc'; planItems(); return [it.start, it.dur]; });
  assert.deepEqual(r, ['', 1]);
});

test('cada tarea tiene siempre su actividad; la actividad propia de un nodo sin tareas, borrada, no reaparece salvo en carga manual', async () => {
  await fresh();
  const r = await ev(() => {
    const arr = nodeItems('C1'); arr.splice(arr.findIndex(i => i.id === 'C1-T2'), 1);
    syncTaskPlan(false); const tareas = nodeItems('C1').map(i => i.id);
    nodePlans().C3 = []; syncTaskPlan(false); const auto = nodeItems('C3').map(i => i.id);
    syncTaskPlan(true); const manual = nodeItems('C3').map(i => i.id);
    return { tareas, auto, manual };
  });
  assert.deepEqual(r.tareas, ['C1-T1', 'C1-T2']); assert.deepEqual(r.auto, []); assert.deepEqual(r.manual, ['C3-A']);
});

test('carga manual quita del Gantt las actividades de tareas eliminadas del CSV', async () => {
  await fresh();
  const csv = fx('mini.csv').replace(/^C1-T2;.*\n/m, '');
  assert.equal(await loadCsv(page, csv), true);
  const r = await ev(() => nodeItems('C1').map(i => i.id));
  assert.deepEqual(r, ['C1-T1']);
});

test('carga manual reescribe fechas/avance de la tarea en el Gantt; conserva recursos', async () => {
  await fresh();
  const r = await ev(() => { const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.dur = 3; it.res = ['Luis']; processData(); const j = nodeItems('C2').find(i => i.id === 'C2-T1'); return [j.dur, j.res]; });
  assert.deepEqual(r, [10, ['Luis']]);
});

// ---------- Contrataciones
test('contrataciones: una tarea pendiente con perfil de contratación cuenta; una completada no', async () => {
  await fresh();
  const r = await ev(() => {
    const H = HIRE_PREFIX + 'Ing. Pruebas #1';
    nodeItems('C2').push({ id: 'H1', nodeId: 'C2', name: 'H1', type: 'task', start: '2027-06-01', dur: 5, pred: [], res: [H], pr: 0, w: 1 },
      { id: 'H2', nodeId: 'C2', name: 'H2', type: 'task', start: '2027-07-01', dur: 5, pred: [], res: [HIRE_PREFIX + 'Ing. Hecho #1'], pr: 100, w: 1 });
    const p = gplan(), act = hireTasks(p, schedule(p)).filter(x => !x.done);
    return Object.keys(currentHires(act));
  });
  assert.deepEqual(r, ['Ing. Pruebas']); // agrupado por rol; la completada (Ing. Hecho) no aparece
});

test('proponer reparto ignora tareas completadas', async () => {
  await fresh();
  const r = await ev(() => {
    const mk = (id, pr) => ({ id, nodeId: 'C2', name: id, type: 'task', start: '2027-06-01', dur: 10, pred: [], res: ['Luis'], pr, w: 1 });
    nodeItems('C2').push(mk('E1', 100), mk('E2', 100));
    proposeAlloc(); const n = pendingAlloc.length; closeList(); return n;
  });
  assert.equal(r, 0);
});

// ---------- Rendimiento
test('caso grande (111 nodos, 400 tareas) carga y planifica en menos de 3 s', async () => {
  const t = await ev(c => { const t0 = performance.now(); document.getElementById('csv-input').value = c; processData(); const p = gplan(); schedule(p); return [performance.now() - t0, planItems().length]; }, fx('grande.csv'));
  assert.ok(t[0] < 3000, 'tardó ' + Math.round(t[0]) + ' ms');
  assert.equal(t[1], 400);
});

test('sin datos económicos: el avance de cada nivel pondera a los hijos por su Weight (vacío = 1) y conserva Budget/Spent/RDI', async () => {
  const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description';
  const csv = [H, 'P;;Product;P;3;500000;On Track;;;;;;;;;RDI;12000;;', 'A;P;System;A;;900000;;;;;;;;;;;;3;', 'B;P;System;B;;10;;;;;;;;;;;;;',
    'A-T1;A;Task;Hecha;;7000;;100;;;;;;;;;;1;', 'B-T1;B;Task;Pendiente;;5;;0;;;;;;;;;;1;'].join('\n');
  await fresh(csv);
  const r = await ev(() => ({ p: pctOf(agg(globalNodes.P)), w: [globalNodes.A.weight, globalNodes.B.weight], csv: document.getElementById('csv-input').value }));
  assert.equal(r.p, 75, 'A pesa 3 y B pesa 1 (sin Weight): 3·100 % + 1·0 % = 75 %, sin importar los presupuestos');
  assert.deepEqual(r.w, [3, null]);
  const fila = id => r.csv.split('\n').find(l => l.startsWith(id + ';')).split(';');
  assert.deepEqual([fila('P')[5], fila('P')[15], fila('P')[16], fila('A')[17], fila('A-T1')[5]], ['500000', 'RDI', '12000', '3', '7000'], 'los datos económicos antiguos se conservan al guardar');
  const t = await ev(() => document.body.innerText);
  assert.doesNotMatch(t, /€|Línea base|valor ganado|I\+D\+I/i);
});
