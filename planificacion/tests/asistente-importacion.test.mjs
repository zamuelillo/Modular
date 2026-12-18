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
