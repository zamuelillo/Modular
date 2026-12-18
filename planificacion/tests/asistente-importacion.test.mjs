// Asistente único de importación (2.0.31): Archivo → Alcance → Revisión → Aplicar.
// mini.csv: P1 › S1 › C1 (C1-T1 Diseño, C1-T2 Fabricación), C2 (C2-T1 Pruebas), C3.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';

let app, page;

before(async () => { app = await openApp(); page = app.page; });
after(async () => { assert.deepEqual(page.errors, [], 'errores de JavaScript durante los tests'); await app.close(); await closeBrowser(); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const fresh = async () => { await ev(() => { cur().nodePlans = {}; cur().seeded = {}; cur().importaciones = []; }); assert.equal(await loadCsv(page, fx('mini.csv')), true); };
const csv = () => ev(() => document.getElementById('csv-input').value);
const H = 'ID;Parent_ID;Type;Name;Owner;Start;Due;Progress;Weight';

test('reconoce el tipo de fichero', async () => {
  assert.deepEqual(await ev(h => [asiTipo(h + '\nX;;Product;X;;;;;'), asiTipo('ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node\nA1;a;Task;;1;;;0;1;'),
    asiTipo('<?xml version="1.0"?><Project xmlns="x"></Project>'), asiTipo('hola;que;tal')], H), ['pbs', 'plan', 'project', null]);
});

test('CSV de la PBS con alcance de nodo: revisión (nuevo / cambia / se borra / fuera) y solo cambia la rama', async () => {
  await fresh();
  const f = [H, 'C1;S1;Component;Componente 1;Ana;;;;', 'C1-T1;C1;Task;Diseño final;Ana;2027-01-04;2027-01-15;100;1', 'C1-T3;C1;Task;Montaje;Ana;2027-03-01;2027-03-12;0;1',
    'C2-T1;C2;Task;Pruebas cambiadas;Luis;2027-03-01;2027-03-12;0;1'].join('\n');
  const c2 = await ev(() => document.getElementById('csv-input').value.split('\n').find(l => l.startsWith('C2-T1;')));
  await ev(() => openImport('C1'));
  await ev(f => asiCargar(f, 'rama.csv'), f);
  assert.equal(await ev(() => asi.alcance), 'C1');
  await ev(() => asiIr(2));
  const n = k => page.locator(`#asi-body [data-asi="${k}"]`).textContent().then(Number);
  assert.deepEqual([await n('nuevos'), await n('cambian'), await n('borran'), await n('fuera')], [1, 1, 1, 1]);
  assert.match(await page.locator('#asi-body').textContent(), /Nombre: Diseño → Diseño final/);
  assert.equal(await ev(() => asiAplicar()), true);
  assert.deepEqual(await ev(() => globalNodes.C1.tasks.map(t => t.id)), ['C1-T1', 'C1-T3']);
  assert.equal(await ev(() => globalNodes.C1.tasks[0].text), 'Diseño final');
  assert.equal(await ev(() => document.getElementById('csv-input').value.split('\n').find(l => l.startsWith('C2-T1;'))), c2, 'fuera del alcance no se toca');
  assert.deepEqual(await ev(() => [globalNodes.C1.status, globalNodes.C1.family, String(globalNodes.C1.tasks[0].b)]), ['On Track', 'Familia A', '1000'], 'las columnas que no trae el fichero se conservan');
  const reg = await ev(() => cur().importaciones);
  assert.equal(reg.length, 1); assert.equal(reg[0].fichero, 'rama.csv'); assert.match(reg[0].resumen, /1 nuevo/);
});

test('el nodo del alcance conserva su padre aunque el fichero diga otro', async () => {
  await fresh();
  await ev(() => openImport('C1'));
  await ev(f => asiCargar(f, 'x.csv'), [H, 'C1;P1;Component;Componente 1;Ana;;;;', 'C1-T1;C1;Task;Diseño;Ana;2027-01-04;2027-01-15;100;1'].join('\n'));
  await ev(() => asiIr(2)); await ev(() => asiAplicar());
  assert.equal(await ev(() => globalNodes.C1.parentId), 'S1');
});

test('CSV de planificación en modo sustituir: solo cambian las actividades del alcance', async () => {
  await fresh();
  await ev(() => { nodeItems('C2').push({ id: 'X2', name: 'A mano C2', type: 'task', start: '2027-03-01', dur: 2, pred: [], res: [], pr: 0, w: 1 }); nodeItems('C1').push({ id: 'X1', name: 'A mano C1', type: 'task', start: '2027-03-01', dur: 2, pred: [], res: [], pr: 0, w: 1 }); dbSave(); });
  await ev(() => openImport('C1'));
  await ev(() => asiCargar('ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node\nN1;Nueva;Task;2027-04-01;3;;;0;1;C1\nN2;Ajena;Task;2027-04-01;3;;;0;1;C2', 'plan.csv'));
  await ev(() => asiSet('modo', 'sustituir')); await ev(() => asiIr(2));
  assert.equal(await ev(() => asi.rev.fuera), 1);
  await ev(() => asiAplicar());
  assert.deepEqual(await ev(() => [nodeItems('C1').map(i => i.id), nodeItems('C2').map(i => i.id)]), [['C1-T1', 'C1-T2', 'N1'], ['C2-T1', 'X2']]);
});

test('cancelar en la revisión no cambia nada', async () => {
  await fresh();
  const antes = await csv();
  await ev(() => openImport('C1'));
  await ev(f => asiCargar(f, 'x.csv'), [H, 'C1;S1;Component;Otro nombre;Ana;;;;'].join('\n'));
  await ev(() => asiIr(2)); await ev(() => closeImport());
  assert.equal(await csv(), antes);
});

test('un fichero con errores no se aplica', async () => {
  await fresh();
  await ev(() => openImport(null));
  await ev(f => asiCargar(f, 'x.csv'), [H, 'Z1;NOEXISTE;Component;Z;;;;;'].join('\n'));
  await ev(() => asiIr(2));
  assert.equal(await page.locator('#asi-ok').isDisabled(), true);
  assert.equal(await ev(() => asiAplicar()), false);
  await ev(() => closeImport());
});

test('sin alcance, el asistente no se abre', async () => {
  await fresh();
  await ev(() => { window.__r0 = bloqueRol; bloqueRol = () => ({ todo: false, nombre: 'Nadie' }); openImport('C1'); });
  assert.equal(await ev(() => !document.getElementById('asi-modal') || document.getElementById('asi-modal').classList.contains('hidden')), true);
  await ev(() => { bloqueRol = window.__r0; });
});

test('XML de Project con alcance de nodo: lo de otras ramas y el calendario no se tocan', async () => {
  await fresh();
  const nodos = await ev(() => Object.keys(globalNodes).length);
  const r = await ev(() => { window.__b0 = bloqueRol; bloqueRol = () => ({ todo: false, nombre: "Ana" });
    openImport('C1'); asiCargar(planToMspdi(''), 'p.xml'); asiIr(2); const x = { fuera: asi.rev.fuera, ops: asi.rev.an.ops.map(o => o.nodo), dias: asi.rev.an.fest.length }; asiAplicar(); bloqueRol = window.__b0; return x; });
  assert.ok(r.fuera > 0, 'las actividades de otras ramas quedan fuera');
  assert.ok(r.ops.every(n => n === 'C1'), 'solo actividades de C1');
  assert.equal(await ev(() => Object.keys(globalNodes).length), nodos);
});

test('Gantt de un nodo: «Exportar ▾» con CSV, PDF y Project para todos; «Importar…» abre el asistente con el nodo', async () => {
  await fresh();
  await ev(() => { editMode = false; ganttOf = null; showNodePlan('C1'); }); await page.waitForTimeout(200);
  const ops = await page.locator('details[data-exportar] button').allTextContents();
  assert.deepEqual(ops.map(t => t.trim()), ['CSV de la planificación', 'PDF del Gantt', 'Microsoft Project (XML)']);
  assert.equal(await page.locator('[data-importar-plan]').count(), 0, 'sin modo edición no se importa');
  await ev(() => { editMode = true; showNodePlan('C1'); }); await page.waitForTimeout(200);
  await ev(() => document.querySelector('[data-importar-plan]').click());
  assert.equal(await ev(() => !document.getElementById('asi-modal').classList.contains('hidden') && asi.alcance), 'C1');
  await ev(() => { closeImport(); editMode = false; });
});

test('importar varias veces la misma rama con predecesoras deja siempre las fechas del fichero', async () => {
  await fresh();
  const f = [H + ';Predecessors', 'C1;S1;Component;Componente 1;Ana;;;;;', 'C1-T1;C1;Task;Diseño;Ana;2027-01-04;2027-01-15;0;1;',
    'C1-T2;C1;Task;Fabricación;Ana;2027-02-01;2027-02-26;0;1;C1-T1'].join('\n');   // dos semanas después de lo que permite C1-T1
  for (let k = 1; k <= 3; k++) {
    await ev(() => openImport('C1')); await ev(f => asiCargar(f, 'rama.csv'), f); await ev(() => asiIr(2));
    assert.equal(await ev(() => asiAplicar()), true);
    const r = await ev(() => { const t = globalNodes.C1.tasks.find(x => x.id === 'C1-T2'); return [t.s, t.e, planItems().find(i => i.id === 'C1-T2').pred.map(p => p.id + ':' + p.lag).join()]; });
    assert.deepEqual(r, ['2027-02-01', '2027-02-26', 'C1-T1:10'], 'importación ' + k);
  }
});

// ---- Importar la planificación que ya hay no duplica: un ID que existe sustituye a ese elemento ----
const planDe = () => ev(() => { exportPlanCsv(); const t = document.getElementById('txt-out').value; document.getElementById('list-modal').classList.add('hidden'); return t; });
const importar = (texto, alcance, modo) => ev(([t, a, m]) => { openImport(a); asiCargar(t, 'plan.csv'); if (m) asi.modo = m; asiIr(2); const r = asi.rev; asiAplicar(); return { nuevos: r.nuevos.length, cambian: r.cambian.length, duplican: (r.duplican || []).length }; }, [texto, alcance, modo]);
const foto = () => ev(() => ({ items: planItems().map(i => i.id).join(','), hitos: Object.values(globalNodes).flatMap(n => n.milestones.map(m => m.title)).join(','), tareas: Object.values(globalNodes).flatMap(n => n.tasks.map(t => t.id)).join(',') }));

for (const modo of ['anadir', 'sustituir']) test(`reimportar la planificación exportada (${modo}) no duplica tareas, hitos ni actividades`, async () => {
  await fresh();
  const antes = await foto(), plan = await planDe();
  for (let k = 1; k <= 2; k++) { const r = await importar(plan, 'P1', modo); assert.equal(r.nuevos, 0, 'nada nuevo'); assert.deepEqual(await foto(), antes, 'importación ' + k); }
});

test('una fila de planificación con el ID de una tarea la sustituye (fechas y avance a la tarea de la PBS)', async () => {
  await fresh();
  const plan = (await planDe()).replace(/^C2-T1;Pruebas;Task;2027-03-01;10;/m, 'C2-T1;Pruebas;Task;2027-04-05;10;');
  const r = await importar(plan, 'P1', 'anadir');
  assert.equal(r.cambian, 1);
  assert.deepEqual(await ev(() => { const t = globalNodes.C2.tasks[0]; return [t.s, t.e]; }), ['2027-04-05', '2027-04-16']);
});

test('un XML de Project sin las notas de Vértice reimportado no duplica: cada tarea se reconoce por su nombre en su nodo', async () => {
  await fresh();
  const antes = await foto();
  const xml = (await ev(() => planToMspdi())).replace(/<Notes>[^<]*<\/Notes>/g, '');   // como lo deja un fichero hecho en MS Project
  for (let k = 1; k <= 2; k++) {
    const r = await ev(t => { openImport('P1'); asiCargar(t, 'plan.xml'); asiIr(2); const n = asi.rev.nuevos.length; asiAplicar(); return n; }, xml);
    assert.equal(r, 0, 'nada nuevo en la importación ' + k);
    assert.deepEqual(await foto(), antes, 'importación ' + k);
  }
});

// ---- La revisión enseña, en gráfico, la estructura que se carga y qué se sustituye, se duplica o es nuevo ----
test('revisión gráfica de un CSV de planificación: recuadros y árbol con el estado de cada elemento', async () => {
  await fresh();
  const f = ['ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node',
    'C2-T1;Pruebas;Task;2027-04-05;10;;Luis;0;1;C2',          // existe y cambia: se sustituye
    'C1-T1;Diseño;Task;2027-01-04;10;;;100;0.25;C1',          // existe y no cambia
    'X9;Fabricación;Task;2027-02-01;10;;Ana;0;1;C1',          // otro ID con el nombre de una tarea de C1: se duplica
    'N1;Montaje;Task;2027-05-03;5;;Ana;0;1;C1'].join('\n');   // nuevo
  await ev(() => openImport('P1')); await ev(f => asiCargar(f, 'plan.csv'), f); await ev(() => asiIr(2));
  const n = k => page.locator(`#asi-body [data-asi="${k}"]`).textContent().then(Number);
  assert.deepEqual([await n('cambian'), await n('duplican'), await n('nuevos'), await n('estructura')], [1, 1, 1, 4]);
  const filas = await ev(() => [...document.querySelectorAll('#asi-body [data-asi-arbol] [data-fila]')].map(e => e.dataset.fila + '=' + e.dataset.estado));
  assert.deepEqual(filas, ['P1=nodo', 'S1=nodo', 'C1=nodo', 'C1-T1=igual', 'X9=duplica', 'N1=nuevo', 'C2=nodo', 'C2-T1=sustituye']);
  assert.match(await page.locator('#asi-body [data-asi-arbol]').textContent(), /Inicio: 2027-03-01 → 2027-04-05/);
  assert.match(await page.locator('#asi-body [data-asi-arbol]').textContent(), /ya hay «Fabricación»/);
  await ev(() => closeImport());
});

test('revisión gráfica de un CSV de la PBS: la rama que se carga con nuevos, sustituidos y lo que se borra', async () => {
  await fresh();
  const f = [H, 'C1;S1;Component;Componente 1;Ana;;;;', 'C1-T1;C1;Task;Diseño final;Ana;2027-01-04;2027-01-15;100;1', 'C1-T3;C1;Task;Montaje;Ana;2027-03-01;2027-03-12;0;1'].join('\n');
  await ev(() => openImport('C1')); await ev(f => asiCargar(f, 'rama.csv'), f); await ev(() => asiIr(2));
  const filas = await ev(() => [...document.querySelectorAll('#asi-body [data-asi-arbol] [data-fila]')].map(e => e.dataset.fila + '=' + e.dataset.estado));
  assert.deepEqual(filas, ['C1=igual', 'C1-T1=sustituye', 'C1-T3=nuevo', 'C1-T2=borra']);
  await ev(() => closeImport());
});

test('la revisión del CSV de planificación avisa de predecesoras que no existen y de ciclos', async () => {
  const av = await ev(() => { openImport(''); asiCargar('ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node\nC2-T1;Pruebas;Task;2027-03-01;10;C1-T2|ZZ9;;0;1;C2\nC1-T2;Fabricación;Task;2027-01-18;30;C2-T1;;50;1;C1', 'plan.csv'); asiIr(2); return asi.rev.avisos; });
  assert.ok(av.some(a => /«ZZ9», que no está/.test(a)), JSON.stringify(av));
  assert.ok(av.some(a => /dependencia circular/.test(a)), JSON.stringify(av));
  await ev(() => closeImport && closeImport());
});
