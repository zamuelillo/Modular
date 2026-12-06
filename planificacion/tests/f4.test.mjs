// Validación de datos (antes módulo debug) y asistente de datos
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';
after(closeBrowser);
const ready = p => p.waitForFunction(() => typeof treeRoots !== 'undefined' && treeRoots.length > 0);

// ---------- Validación
test('validación: detecta errores en datos aún no cargados (fechas, avance, responsables)', async () => {
  const { page, close } = await openApp();
  const r = await page.evaluate(c => {
    const csv = c.replace('C2-T1;C2;Task;Pruebas;;2000;;0;;;;Luis;;2027-03-01;2027-03-12;;0;1', 'C2-T1;C2;Task;Pruebas;;2000;;0;;;;Pepe;;2027-03-12;2027-03-01;;0;1');
    const V = validateData({ GN: parsePbs(csv, { lenient: true }).nodes, team: [{ name: 'Ana', role: 'Ing.' }, { name: 'Luis', role: '' }] });
    return V.R.map(x => x.sev + '|' + x.area + '|' + x.msg);
  }, fx('mini.csv'));
  assert.ok(r.some(x => /^error\|Fechas\|.*Pruebas.*termina antes de empezar/.test(x)), 'tarea con fin antes de inicio');
  assert.ok(r.some(x => /^warn\|Asignaciones\|.*responsable «Pepe» no está en el equipo/.test(x)), 'responsable desconocido');
  assert.ok(r.some(x => /^warn\|Equipo\|Sin perfil\/rol: Luis/.test(x)), 'persona sin rol');
  await close();
});

test('validación: en datos reales revisa también la planificación (sobrecargas, recursos inexistentes)', async () => {
  const { page, close } = await openApp();
  await loadCsv(page, fx('mini.csv'));
  const r = await page.evaluate(() => {
    nodeItems('C2').push({ id: 'Z1', nodeId: 'C2', name: 'Z1', type: 'task', start: '2027-03-01', dur: 10, pred: [{ id: 'NOEXISTE', lag: 0 }], res: ['Fantasma'], pr: 0, w: 1 });
    return validateData().R.filter(x => x.sev === 'error').map(x => x.msg);
  });
  assert.ok(r.some(m => /predecesora inexistente «NOEXISTE»/.test(m)));
  assert.ok(r.some(m => /recurso «Fantasma» no existe/.test(m)));
  await close();
});

test('validación: ventana con contadores, pestañas, inspector y enlace al nodo; atajo Ctrl+Shift+D', async () => {
  const { page, close } = await openApp();
  await page.click('#val-btn');
  assert.match(await page.textContent('#val-counts'), /\d+ errores · \d+ avisos · \d+ info/);
  for (const t of ['Recursos', 'Datos', 'Errores', 'Inspector']) { await page.click(`#val-tabs button:has-text("${t}")`); await page.waitForTimeout(50); }
  await page.fill('#val-ins', 'AERO-CTL'); await page.press('#val-ins', 'Enter');
  assert.match(await page.textContent('#val-body pre'), /"nodo"[\s\S]*Superficies de Control/);
  await page.click('#val-tabs button:has-text("Comprobaciones")');
  const go = page.locator('#val-body button:has-text("ir")').first();
  if (await go.count()) { await go.click(); assert.equal(await page.isHidden('#val-modal'), true); }
  await page.keyboard.press('Control+Shift+D');
  assert.equal(await page.isVisible('#val-modal'), true);
  assert.deepEqual(page.errors, []);
  await close();
});

test('validación: el botón de la cabecera muestra el número de errores', async () => {
  const { page, close } = await openApp();
  await loadCsv(page, fx('mini.csv'));
  await page.evaluate(() => { nodeItems('C2').push({ id: 'Z1', nodeId: 'C2', name: 'Z1', type: 'task', start: '2027-03-01', dur: 10, pred: [], res: ['Fantasma'], pr: 0, w: 1 }); dbSave(); });
  await page.waitForTimeout(500);
  const b = await page.evaluate(() => { const e = document.getElementById('val-badge'); return [e.textContent, e.className.includes('bg-red-600')]; });
  assert.ok(+b[0] >= 1 && b[1], 'contador rojo con errores');
  await close();
});

test('la validación está en producción (no depende del build de desarrollo)', async () => {
  const { page, close } = await openApp();
  assert.equal(await page.evaluate(() => typeof validateData === 'function' && !!document.getElementById('val-btn')), true);
  await close();
});

// ---------- Revisión previa de CSV
test('importación: lista todos los errores del CSV con su línea', async () => {
  const { page, close } = await openApp();
  const csv = fx('mini.csv') + 'C1;S1;Component;Duplicado;5;0;On Track;0\nX1;NADA;Component;Huérfano;5;0;On Track;0\nC1-T9;C1;Task;Mala fecha;;abc;;150;;;;;;2027-13-45;;;;\n';
  const L = await page.evaluate(c => lintCsv(c), csv);
  const msgs = L.errors.map(e => e.line + ':' + e.msg).join('\n');
  assert.match(msgs, /^10:ID «C1» repetido \(ya está en la línea 4\)/m);
  assert.match(msgs, /^11:.*padre inexistente «NADA»/m);
  assert.match(msgs, /^12:Start «2027-13-45»|^12:.*no es una fecha/m);
  assert.match(msgs, /^12:Progress «150» no es un número entre 0 y 100/m);
  assert.doesNotMatch(msgs, /Budget/, 'las columnas económicas antiguas no se validan: se conservan tal cual');
  await close();
});

test('importación guiada: CSV con errores no deja importar; CSV válido crea un dashboard nuevo', async () => {
  const { page, close } = await openApp();
  await page.click('#wiz-btn');
  await page.click('button:has-text("Importar un CSV guiado")');
  await page.fill('#wiz-csv', fx('err-duplicado.csv'));
  await page.click('#wiz-foot button:has-text("Siguiente")');
  assert.match(await page.textContent('#wiz-body'), /Línea 3/);
  assert.equal(await page.isDisabled('#wiz-foot button:has-text("Importar")'), true);
  await page.click('#wiz-foot button:has-text("Anterior")');
  await page.fill('#wiz-csv', fx('mini.csv'));
  await page.fill('#wiz-body input[onchange^="wizSet(\'title\'"]', 'Importado de prueba');
  await page.click('#wiz-foot button:has-text("Siguiente")');
  assert.match(await page.textContent('#wiz-body'), /Producto Mini/);
  const n0 = await page.evaluate(() => DB.list.length);
  await page.click('#wiz-foot button:has-text("Importar")');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => [DB.list.length, cur().title, Object.keys(globalNodes).length, planItems().length, DB.wizard]);
  assert.deepEqual(r, [n0 + 1, 'Importado de prueba', 5, 5, null]);   // 3 tareas, la actividad de C3 y el hito «Hito final» (2.0.19: los hitos del nodo están en la planificación)
  assert.deepEqual(page.errors, []);
  await close();
});

// ---------- Asistente: creación desde cero
test('asistente: crea un dashboard completo paso a paso y el borrador sobrevive a una recarga', async () => {
  const { page, close } = await openApp();
  await page.evaluate(() => openWizard('create'));
  await page.fill('#wiz-body input', 'Programa Alfa');
  await page.click('#wiz-foot button:has-text("Siguiente")');
  await page.fill('#wiz-body textarea >> nth=0', 'Ana García;Ing. Sistemas\nLuis Pérez;Ing. Pruebas');
  await page.fill('#wiz-body textarea >> nth=1', 'Familia Alfa');
  await page.click('#wiz-foot button:has-text("Siguiente")');
  // Árbol: producto con un sistema
  await page.click('#wiz-body button:has-text("Añadir producto")');
  await page.fill('#wiz-body input[placeholder="Nombre"]', 'Producto Alfa');
  await page.locator('#wiz-body input[placeholder="Nombre"]').press('Tab');
  await page.click('#wiz-body button:has-text("+ sub")');
  await page.locator('#wiz-body input[placeholder="Nombre"]').nth(1).fill('Sistema Uno');
  await page.locator('#wiz-body input[placeholder="Nombre"]').nth(1).press('Tab');
  // Recarga a mitad: el borrador sigue ahí
  await page.waitForTimeout(600);
  await page.reload(); await ready(page);
  await page.evaluate(() => openWizard());
  assert.equal(await page.evaluate(() => [DB.wizard.step, DB.wizard.nodes.map(n => n.name).join(',')].join('|')), '3|Producto Alfa,Sistema Uno');
  await page.click('#wiz-foot button:has-text("Siguiente")');
  // Tareas del sistema
  const sys = await page.evaluate(() => DB.wizard.nodes.find(n => n.name === 'Sistema Uno').id);
  await page.evaluate(id => wizList('tasks', id, true), sys);
  await page.fill('#wiz-body input[placeholder="Tarea"]', 'Diseño');
  await page.locator('#wiz-body input[placeholder="Tarea"]').press('Tab');
  await page.evaluate(id => { wizItem('tasks', id, 0, 's', '2027-01-04'); wizItem('tasks', id, 0, 'e', '2027-01-29'); wizItem('tasks', id, 0, 'o', 'Luis Pérez'); }, sys);
  await page.click('#wiz-foot button:has-text("Siguiente")');
  await page.evaluate(id => { wizList('ms', id, true); wizItem('ms', id, 0, 'title', 'Revisión de diseño'); wizItem('ms', id, 0, 'date', '2027-02-01'); }, sys);
  await page.click('#wiz-foot button:has-text("Siguiente")');
  assert.match(await page.textContent('#wiz-body'), /Producto Alfa[\s\S]*Sistema Uno/);
  await page.click('#wiz-foot button:has-text("Crear")');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const p = treeRoots[0], s = p.children[0];
    return { title: cur().title, prod: p.name, fam: p.family, sys: s.name, task: s.tasks[0].text, owner: s.tasks[0].o, dates: [s.start, s.due, p.start], ms: s.milestones.map(m => m.title), team: team.map(m => m.name), plan: planItems().filter(i => i.type === 'task').length, wiz: DB.wizard };
  });
  assert.deepEqual(r, { title: 'Programa Alfa', prod: 'Producto Alfa', fam: '', sys: 'Sistema Uno', task: 'Diseño', owner: 'Luis Pérez', dates: ['2027-01-04', '2027-01-29', '2027-01-04'], ms: ['Revisión de diseño'], team: ['Ana García', 'Luis Pérez'], plan: 1, wiz: null });
  assert.deepEqual(page.errors, []);
  await close();
});

test('asistente: no avanza sin título ni con nodos sin nombre', async () => {
  const { page, close } = await openApp();
  await page.evaluate(() => openWizard('create'));
  await page.click('#wiz-foot button:has-text("Siguiente")');
  assert.equal(await page.evaluate(() => DB.wizard.step), 1);
  await page.evaluate(() => { wizSet('title', 'X'); wizGo(2); wizGo(3); wizAddNode(''); wizGo(4); });
  assert.equal(await page.evaluate(() => DB.wizard.step), 3);
  await close();
});
