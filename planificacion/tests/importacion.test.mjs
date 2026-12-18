// P1 · Importador robusto y modelo único de tarea (casos de la revisión 2026-11-26)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser, importarUI } from './helpers.mjs';
after(closeBrowser);
const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description';
const TEAM = [{ name: 'Ana García', role: 'Sistemas' }, { name: 'Luis', role: 'Pruebas' }];
async function app() {
  const o = await openApp();
  await o.page.evaluate(t => { team = t; teamSave(); cur().nodePlans = {}; cur().seeded = {}; }, TEAM);
  return o;
}
const ev = (page, f, a) => page.evaluate(f, a);

test('importación: columnas por su nombre, en cualquier orden y en español; faltan columnas opcionales', async () => {
  const { page, close } = await app();
  const csv = 'Nombre;Código;Padre;Tipo;Inicio;Fin;Responsable\nProducto;P1;;Product;2027-01-01;2027-06-30;ana garcia\nSistema;S1;P1;System;01/02/2027;31/03/2027;Luis';
  const L = await ev(page, c => lintCsv(c), csv);
  assert.deepEqual(L.errors, []);
  assert.equal(await loadCsv(page, csv), true);
  const n = await ev(page, () => Object.values(globalNodes).map(n => [n.id, n.parentId, n.type, n.name, n.start, n.due, n.owner].join('|')));
  // el producto toma las fechas de sus nodos inferiores (regla de la PBS)
  assert.deepEqual(n, ['P1||Product|Producto|2027-02-01|2027-03-31|Ana García', 'S1|P1|System|Sistema|2027-02-01|2027-03-31|Luis']);
  assert.ok(L.warns.some(w => /«ana garcia» se toma como «Ana García»/.test(w.msg)), 'cotejo con el equipo');
  await close();
});

test('importación: formato de Excel en español (fechas dd/mm/aaaa y serie, miles y decimales, comillas, avance en pasos de 25)', async () => {
  const { page, close } = await app();
  const csv = [H, 'P1;;Product;"Radar; banda X, rev. 2";3;;;;;;;Ana García;;;;;;;"Desc, con; punto y coma"', 'S1;P1;System;Sistema;;;;;;;;;;;;;;;',
    'T1;S1;Task;Diseño;;12.500;;60;;;;Ana García;;15/01/2027;28/02/2027;;1.200,50;0,3;', 'T2;S1;Task;Pruebas;;8000,75;;30;;;;Luis;;46447;2027-03-31;;;0,7;'].join('\n');
  const L = await ev(page, c => lintCsv(c), csv);
  assert.deepEqual(L.errors, []);
  assert.ok(L.warns.some(w => /Avance redondeado a pasos de 25 % en 2 fila\(s\)/.test(w.msg)));
  assert.equal(await loadCsv(page, csv), true);
  const r = await ev(page, () => ({ name: globalNodes.P1.name, desc: globalNodes.P1.desc, t: globalNodes.S1.tasks.map(t => [t.id, t.b, t.pr, t.s, t.e, t.ac].join('|')) }));
  assert.equal(r.name, 'Radar; banda X, rev. 2');
  assert.equal(r.desc, 'Desc, con, punto y coma');
  // Budget y Spent ya no se usan: se conservan tal cual, sin convertir
  assert.deepEqual(r.t, ['T1|12.500|50|2027-01-15|2027-02-28|1.200,50', 'T2|8000,75|25|2027-03-01|2027-03-31|']);
  // el nombre con «;» sale entre comillas y vuelve igual
  const back = await ev(page, () => { const c = document.getElementById('csv-input').value; return [c.split('\n').find(l => l.startsWith('P1;')), parsePbs(c).nodes.P1.name]; });
  assert.match(back[0], /^P1;;Product;"Radar; banda X, rev. 2";/);
  assert.equal(back[1], 'Radar; banda X, rev. 2');
  await close();
});

test('importación: el asistente revisa (errores con su línea; los avisos se ven antes de aplicar); padre inexistente es un error', async () => {
  const { page, close } = await app();
  assert.equal(await importarUI(page, [H, 'P1;;Product;P;;;;;;;;;;;;;;;', 'S1;P9;System;Huérfano;;;;;;;;;;;;;;;', 'S2;P1;System;Mala;;;;;;;;;;2027-13-45;;;;;'].join('\n')), false);
  const t = await page.textContent('#asi-body [data-asi-errores]');
  assert.equal((t.match(/✖/g) || []).length, 2); assert.match(t, /Línea 3.*padre inexistente «P9»/); assert.match(t, /Línea 4.*no es una fecha/);
  assert.equal(await ev(page, () => !!globalNodes.S1), false, 'no se carga nada');
  await ev(page, () => closeImport());
  const antes = await ev(page, () => Object.keys(globalNodes).length);
  await importarUI(page, [H, 'P1;;Product;P;;;;;;;;Pepe;;;;;;;'].join('\n'), false);
  assert.match(await page.textContent('#asi-body [data-asi-avisos]'), /«Pepe» no está en el equipo/);
  assert.equal(await ev(page, () => Object.keys(globalNodes).length), antes, 'en la revisión todavía no se carga');
  await page.click('#asi-ok');
  assert.deepEqual(await ev(page, () => Object.keys(globalNodes)), ['P1']);
  // datos ya guardados con un padre que no existe (versiones anteriores): se cargan, como raíz
  assert.equal(await ev(page, h => { document.getElementById('csv-input').value = h + '\nP1;;Product;P;;;;;;;;;;;;;;;\nS1;P9;System;Huérfano;;;;;;;;;;;;;;;'; return processData(false); }, H), true);
  assert.deepEqual(await ev(page, () => treeRoots.map(r => r.id)), ['P1', 'S1']);
  await close();
});

test('importación: archivos de Excel en Windows-1252 y UTF-8 con BOM', async () => {
  const { page, close } = await app();
  const r = await ev(page, () => [decodeText(new Uint8Array([0x44, 0x69, 0x73, 0x65, 0xF1, 0x6F]).buffer), decodeText(new Uint8Array([0xEF, 0xBB, 0xBF, 0x44, 0x69, 0x73, 0x65, 0xC3, 0xB1, 0x6F]).buffer)]);
  assert.deepEqual(r, ['Diseño', 'Diseño']);
  await close();
});

test('importación: si las tareas tienen fechas, avisa de que el peso se calcula por duración', async () => {
  const { page, close } = await app();
  const L = await ev(page, h => lintCsv(h + '\nP1;;Product;P;;;;;;;;;;;;;;;\nT1;P1;Task;A;;;;;;;;;;2027-01-04;2027-01-08;;;0,8;\nT2;P1;Task;B;;;;;;;;;;2027-01-11;2027-01-29;;;0,2;'), H);
  assert.ok(L.warns.some(w => /su peso se calcula por duración/.test(w.msg)));
  await close();
});

test('tarea única: editar fechas y responsable en la ficha cambia la actividad del Gantt', async () => {
  const { page, close } = await app();
  await loadCsv(page, [H, 'P1;;Product;Producto;;;;;;;;;;;;;;;', 'T1;P1;Task;Tarea;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;'].join('\n'));
  await ev(page, () => { setTask('P1', 0, 's', '2027-05-03'); setTask('P1', 0, 'e', '2027-05-28'); setTask('P1', 0, 'o', 'Ana García'); });
  const it = await ev(page, () => { const i = planItems().find(x => x.id === 'T1'); return [i.start, i.dur, i.res.join()]; });
  assert.deepEqual(it, ['2027-05-03', 20, 'Ana García']);
  await close();
});

test('tarea única: mover o editar la actividad en la planificación cambia la tarea, el nodo y el CSV', async () => {
  const { page, close } = await app();
  await loadCsv(page, [H, 'P1;;Product;Producto;;;;;;;;;;;;;;;', 'T1;P1;Task;Tarea;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;'].join('\n'));
  const r = await ev(page, () => {
    const it = planItems().find(x => x.id === 'T1'); it.start = '2027-09-06'; it.dur = 7; it.pr = 50; it.res = ['Ana García', 'Luis'];
    itemToTask(it); commitTaskEdits();
    const t = globalNodes.P1.tasks[0];
    return { t: [t.s, t.e, t.pr, t.o].join('|'), node: [globalNodes.P1.start, globalNodes.P1.due].join('|'), row: document.getElementById('csv-input').value.split('\n').find(l => l.startsWith('T1;')), res: planItems().find(x => x.id === 'T1').res.join() };
  });
  assert.equal(r.t, '2027-09-06|2027-09-14|50|Ana García');
  assert.equal(r.node, '2027-09-06|2027-09-14');
  assert.match(r.row, /^T1;P1;Task;Tarea;;0;;50;;;;Ana García;;2027-09-06;2027-09-14;/);
  assert.equal(r.res, 'Ana García,Luis', 'los recursos adicionales se conservan');
  await close();
});

test('tarea única: borrar una tarea intermedia no desordena las demás (ID estables, dedicaciones y dependencias)', async () => {
  const { page, close } = await app();
  await loadCsv(page, [H, 'P1;;Product;Producto;;;;;;;;;;;;;;;', 'X1;P1;Task;Uno;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;', 'X2;P1;Task;Dos;;0;;0;;;;Luis;;2027-02-01;2027-02-12;;;;', 'X3;P1;Task;Tres;;0;;0;;;;Ana García;;2027-03-01;2027-03-12;;;;'].join('\n'));
  await ev(page, () => { const it = planItems().find(i => i.id === 'X3'); it.alloc = { 'Ana García': 50 }; it.pred = [{ id: 'X2', lag: 0 }, { id: 'X1', lag: 2 }]; dbSave(); });
  await ev(page, () => delTask('P1', 1));
  const r = await ev(page, () => planItems().map(i => `${i.id}|${i.name}|${i.start}|${JSON.stringify(i.alloc)}|${i.pred.map(p => p.id + ':' + p.lag).join(',')}`));
  // X3 depende de X1 (+2 d háb.): empieza en cuanto lo permite (como MS Project), el miércoles tras el fin de X1
  assert.deepEqual(r, ['X1|Uno|2027-01-04|{}|', 'X3|Tres|2027-01-20|{"Ana García":50}|X1:2']);
  const ids = await ev(page, () => document.getElementById('csv-input').value.split('\n').filter(l => /;Task;/.test(l)).map(l => l.split(';')[0]));
  assert.deepEqual(ids, ['X1', 'X3']);
  // una tarea nueva toma un ID libre que no cambia
  await ev(page, () => update('P1', n => n.tasks.push({ text: 'Nueva', pr: 0, w: 0, b: 0, ac: 0, o: 'Luis', s: '2027-04-05', e: '2027-04-09' })));
  assert.deepEqual(await ev(page, () => globalNodes.P1.tasks.map(t => t.id)), ['X1', 'X3', 'P1-T1']);
  await close();
});

test('tarea única: borrar la actividad de una tarea desde la planificación borra la tarea (con confirmación)', async () => {
  const { page, close } = await app();
  await loadCsv(page, [H, 'P1;;Product;Producto;;;;;;;;;;;;;;;', 'X1;P1;Task;Uno;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;', 'X2;P1;Task;Dos;;0;;0;;;;Luis;;2027-02-01;2027-02-12;;;;'].join('\n'));
  await ev(page, () => { openPlan(); openAct('X2'); delAct(); });
  assert.match(await page.textContent('#confirm-modal'), /Dos.*tarea de «Producto»/s);
  await ev(page, () => cfClose(true));
  assert.deepEqual(await ev(page, () => [globalNodes.P1.tasks.map(t => t.id), planItems().map(i => i.id)]), [['X1'], ['X1']]);
  await close();
});

test('dependencias: columna Predecessors al importar, en la planificación y al exportar', async () => {
  const { page, close } = await app();
  const csv = [H + ';Predecessors', 'P1;;Product;Producto;;;;;;;;;;;;;;;;', 'X1;P1;Task;Uno;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;;', 'X2;P1;Task;Dos;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;;X1', 'X3;P1;Task;Tres;;0;;0;;;;Luis;;2027-01-04;2027-01-08;;;;;X1:2|X2|NOEXISTE'].join('\n');
  const L = await ev(page, c => lintCsv(c), csv);
  assert.ok(L.warns.some(w => /depende de «NOEXISTE», que no está en el CSV/.test(w.msg)));
  assert.equal(await loadCsv(page, csv), true);
  const r = await ev(page, () => {
    const p = gplan(), s = schedule(p), d = id => fromDay(s.res[id].s);
    return { pred: planItems().map(i => i.id + '=' + i.pred.map(x => x.id + ':' + x.lag).join(',')), x2: d('X2'), x3: d('X3'), out: document.getElementById('csv-input').value.split('\n').filter(l => /;Task;/.test(l)).map(l => l.split(';').pop()) };
  });
  assert.deepEqual(r.pred, ['X1=', 'X2=X1:0', 'X3=X1:2,X2:0']);
  assert.equal(r.x2, '2027-01-18'); assert.equal(r.x3, '2027-02-01');
  assert.deepEqual(r.out, ['', 'X1', 'X1:2|X2']);
  // al recargar los datos guardados se conservan
  await page.reload(); await page.waitForFunction(() => typeof globalNodes !== 'undefined' && globalNodes.P1);
  assert.deepEqual(await ev(page, () => planItems().map(i => i.pred.length)), [0, 1, 2]);
  await close();
});

test('migración: los datos guardados con versiones anteriores conservan dedicaciones y dependencias', async () => {
  const { page, close } = await app();
  // CSV de 19 columnas y actividades con ID por posición (NODO-Tn), como los guardaba la 1.1
  await ev(page, h => {
    const d = cur(); d.csv = h + '\nP1;;Product;Producto;;;;;;;;;;;;;;;\nP1-T1;P1;Task;Uno;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;0;0.5;\nP1-T2;P1;Task;Dos;;0;;0;;;;Luis;;2027-01-18;2027-01-29;;0;0.5;';
    d.nodePlans = { P1: [{ id: 'P1-T1', nodeId: 'P1', name: 'Uno', type: 'task', start: '2027-01-04', dur: 10, pred: [], res: ['Luis'], alloc: { Luis: 60 }, pr: 0, w: 0.5 },
      { id: 'P1-T2', nodeId: 'P1', name: 'Dos', type: 'task', start: '2027-01-18', dur: 10, pred: [{ id: 'P1-T1', lag: 0 }], res: ['Luis'], pr: 0, w: 0.5 },
      { id: 'H1', nodeId: 'P1', name: 'Revisión', type: 'ms', start: '', dur: 0, pred: [{ id: 'P1-T2', lag: 0 }], res: [], pr: 0, w: 1 }] };
    d.seeded = { 'P1-T1': 1, 'P1-T2': 1 }; dbSave();
  }, H);
  await page.reload(); await page.waitForFunction(() => typeof globalNodes !== 'undefined' && globalNodes.P1);
  const r = await ev(page, () => planItems().map(i => `${i.id}|${!!i.tk}|${JSON.stringify(i.alloc || {})}|${(i.pred || []).map(p => p.id).join()}`));
  assert.deepEqual(r, ['P1-T1|true|{"Luis":60}|', 'P1-T2|true|{}|P1-T1', 'H1|false|{}|P1-T2']);
  await close();
});

// ---------- 2.0.18: los cuatro tipos de relación en el CSV y en MS Project
const CSV4 = [H + ';Predecessors', 'P1;;Product;Producto;;;;;;;;;;;;;;;;', 'X1;P1;Task;Uno;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;;', 'X2;P1;Task;Dos;;0;;0;;;;Luis;;2027-01-04;2027-01-15;;;;;',
  'X3;P1;Task;Tres;;0;;0;;;;Luis;;2027-01-04;2027-01-08;;;;;X2:2:II|X1:0:FF', 'X4;P1;Task;Cuatro;;0;;0;;;;Luis;;2027-01-04;2027-01-08;;;;;X1:1:SS|X2:-1:SF|X3:0:FS'].join('\n');
const predsDe = page => ev(page, () => Object.fromEntries(planItems().map(i => [i.id, i.pred])));
test('CSV: ida y vuelta con los cuatro tipos', async () => {
  const { page, close } = await app();
  assert.equal(await loadCsv(page, CSV4), true);
  const a = await predsDe(page);
  assert.deepEqual(a.X3, [{ id: 'X2', lag: 2, tipo: 'II' }, { id: 'X1', lag: 0, tipo: 'FF' }]);
  const out = await ev(page, () => document.getElementById('csv-input').value);
  assert.match(out, /;X2:2:II\|X1:0:FF(;|$)/m);
  await ev(page, () => { cur().nodePlans = {}; cur().seeded = {}; });
  assert.equal(await loadCsv(page, out), true);
  assert.deepEqual(await predsDe(page), a);
  await close();
});
test('CSV: Predecessors en inglés', async () => {
  const { page, close } = await app();
  assert.equal(await loadCsv(page, CSV4), true);
  assert.deepEqual((await predsDe(page)).X4, [{ id: 'X1', lag: 1, tipo: 'II' }, { id: 'X2', lag: -1, tipo: 'IF' }, { id: 'X3', lag: 0 }]);
  await close();
});
test('MS Project: exporta el tipo e importa los cuatro sin convertir', async () => {
  const { page, close } = await app();
  assert.equal(await loadCsv(page, CSV4), true);
  const r = await ev(page, () => {
    const xml = planToMspdi(), tipos = [...xml.matchAll(/<Type>(\d)<\/Type><LinkLag>(-?\d+)<\/LinkLag>/g)].map(m => [+m[1], +m[2] / 4800]);
    const an = analizarProject(leerMspdi(xml), { modo: 'nodos', nodo: 'P1' });
    const de = id => { const o = an.ops.find(x => x.it && x.it.id === id); return o.pred.map(p => [p.q.it.id, p.lag, p.tipo]); };
    return { tipos, avisos: an.avisos.filter(t => /convertida|no se admite/.test(t)), x3: de('X3'), x4: de('X4') };
  });
  assert.deepEqual(r.tipos, [[3, 2], [0, 0], [3, 1], [2, -1], [1, 0]]);
  assert.deepEqual(r.avisos, []);
  assert.deepEqual(r.x3, [['X2', 2, 'II'], ['X1', 0, 'FF']]);
  assert.deepEqual(r.x4, [['X1', 1, 'II'], ['X2', -1, 'IF'], ['X3', 0, 'FI']]);
  await close();
});
test('MS Project: una tarea con tramos sale entera y con los tramos en las notas', async () => {
  const { page, close } = await app();
  assert.equal(await loadCsv(page, CSV4), true);
  const r = await ev(page, () => {
    const it = planItems().find(i => i.id === 'X1'); aplicarTramos(it, [{ nombre: 'Diseño', dur: 3 }, { nombre: 'Retrofit', dur: 2, hueco: 5 }]);
    const xml = planToMspdi(), t = [...xml.matchAll(/<Task>.*?<\/Task>/gs)].map(m => m[0]).find(x => x.includes('Actividad X1'));
    return [(t.match(/<Notes>(.*?)<\/Notes>/) || [])[1], (t.match(/<Duration>(.*?)<\/Duration>/) || [])[1]];
  });
  assert.match(r[0], /Tramos: Diseño 3 d · hueco 5 d · Retrofit 2 d/);
  assert.equal(r[1], 'PT80H0M0S');
  await close();
});
