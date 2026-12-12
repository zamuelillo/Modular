// Productos: descripción breve y coherencia entre la ventana de nuevo producto y el CSV
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';
after(closeBrowser);
const csvRows = (page, prefix) => page.evaluate(p => document.getElementById('csv-input').value.split('\n').filter(l => l.startsWith(p)).map(l => l.split(';')), prefix);
const HEAD = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description', HEAD20 = HEAD + ';Predecessors';

test('descripción: se lee de la columna Description, se exporta y vuelve igual; CSV antiguo sin columna sigue cargando', async () => {
  const { page, close } = await openApp();
  const csv = fx('mini.csv').replace('ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight', HEAD)
    .replace('P1;;Product;Producto Mini;5;0;On Track;0;;Hito final:2027-06-30;Familia A;Ana;Ana|Luis;;;;;', 'P1;;Product;Producto Mini;5;0;On Track;0;;Hito final:2027-06-30;Familia A;Ana;Ana|Luis;;;;;;Misil de prueba, versión mini');
  assert.equal(await loadCsv(page, csv), true);
  const r = await page.evaluate(() => { const out = document.getElementById('csv-input').value; return [globalNodes.P1.desc, out.split('\n')[0], parsePbs(out).nodes.P1.desc, globalNodes.C1.desc]; });
  assert.deepEqual(r, ['Misil de prueba, versión mini', HEAD20 + ';Active', 'Misil de prueba, versión mini', '']);
  assert.equal(await loadCsv(page, fx('ejemplo-formato-antiguo.csv')), true);
  await close();
});

test('descripción: sin «;» ni saltos de línea y límite de 400 caracteres al editar', async () => {
  const { page, close } = await openApp();
  await loadCsv(page, fx('mini.csv'));
  const r = await page.evaluate(() => { setField('P1', 'desc', 'Uno; dos\nTres'); const a = globalNodes.P1.desc; setField('P1', 'desc', 'x'.repeat(450)); return [a, globalNodes.P1.desc.length]; });
  assert.deepEqual(r, ['Uno, dos Tres', 400]);
  await close();
});

test('descripción: visible en la tarjeta del inicio y en la ficha; editable en modo edición', async () => {
  const { page, close } = await openApp();
  await loadCsv(page, fx('mini.csv'));
  await page.evaluate(() => { setField('P1', 'desc', 'Producto de demostración'); goHome(); });
  assert.match(await page.textContent('body'), /Producto de demostración/);
  await page.evaluate(() => goNode('C1'));
  await page.click('#mode-btn');
  await page.fill('#dashboard-content textarea[maxlength="400"]', 'Componente con descripción');
  await page.locator('#dashboard-content textarea[maxlength="400"]').press('Tab');
  await page.click('#mode-btn');
  assert.match(await page.textContent('#dashboard-content'), /Componente con descripción/);
  assert.deepEqual(page.errors, []);
  await close();
});

test('validación: producto sin descripción es un aviso; más de 400 caracteres, error', async () => {
  const { page, close } = await openApp();
  await loadCsv(page, fx('mini.csv'));
  const r = await page.evaluate(() => { const a = validateData().R.filter(x => x.area === 'Descripción').map(x => x.sev + ':' + x.msg); globalNodes.C1.desc = 'x'.repeat(401); const b = validateData().R.filter(x => x.area === 'Descripción' && x.sev === 'error').length; return [a, b]; });
  assert.deepEqual(r[0], ['warn:Producto Mini: producto sin descripción']);
  assert.equal(r[1], 1);
  await close();
});

test('nuevo producto: la ventana muestra las columnas del CSV y lo que se introduce coincide con el CSV exportado', async () => {
  const { page, close } = await openApp();
  await page.evaluate(() => { goHome(); openNewNode(''); });
  // dentro de Vértice el equipo es el del registro de usuarios del proyecto
  const [jefe, otra] = await page.evaluate(() => [...document.querySelectorAll('#nn-owner option')].map(o => o.value).filter(Boolean));
  const labels = await page.evaluate(() => [...document.querySelectorAll('#nn-body .font-mono')].map(e => e.textContent.trim()));
  for (const c of ['ID', 'Type', 'Name', 'Description', 'Parent_ID', 'Family', 'Owner', 'Status', 'Team', 'TRL', 'Start', 'Due', 'Milestones'])
    assert.ok(labels.includes(c), 'falta la columna ' + c + ' en la ventana');
  for (const c of ['RDI', 'Budget', 'Spent']) assert.ok(!labels.includes(c), 'sin datos económicos: ' + c);
  assert.equal(await page.locator('#nn-rdi, #nn-budget, #nn-spent, #nn-tb').count(), 0);
  await page.fill('#nn-name', 'Misil Beta');
  assert.equal(await page.textContent('#nn-idp'), 'PROD-MISIL-BETA');
  await page.fill('#nn-desc', 'Misil de corto alcance; segunda iteración');
  await page.selectOption('#nn-parent', '');
  await page.selectOption('#nn-family', { index: 1 });
  await page.selectOption('#nn-owner', jefe);
  await page.selectOption('#nn-status', 'At Risk');
  await page.click(`#nn-team button[data-n="${otra}"]`);
  await page.selectOption('#nn-trl', '4');
  await page.fill('#nn-start', '2027-01-04'); await page.dispatchEvent('#nn-start', 'change');
  await page.fill('#nn-due', '2027-06-30'); await page.dispatchEvent('#nn-due', 'change');
  await page.fill('#nn-task', 'Requisitos');
  await page.fill('#nn-ms', 'PDR');
  const fam = await page.evaluate(() => document.getElementById('nn-family').value);
  await page.click('#node-modal button:has-text("CREAR")');
  await page.waitForTimeout(300);
  const [p] = await csvRows(page, 'PROD-MISIL-BETA;'), [t] = await csvRows(page, 'PROD-MISIL-BETA-T1;');
  assert.deepEqual([p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[9], p[10], p[11], p[12], p[13], p[14], p[15], p[16], p[18]],
    ['PROD-MISIL-BETA', '', 'Product', 'Misil Beta', '4', '', 'At Risk', 'PDR:2027-06-30', fam, jefe, jefe + '|' + otra, '2027-01-04', '2027-06-30', '', '', 'Misil de corto alcance, segunda iteración']);
  assert.deepEqual([t[1], t[2], t[3], t[5], t[11], t[13], t[14]], ['PROD-MISIL-BETA', 'Task', 'Requisitos', '', jefe, '2027-01-04', '2027-06-30']);
  // la tarea inicial aparece en el Gantt con esas fechas
  const it = await page.evaluate(() => { const i = planItems().find(x => x.id === 'PROD-MISIL-BETA-T1'); return [i.start, fromDay(schedule(gplan()).res[i.id].e - 1)]; });
  assert.deepEqual(it, ['2027-01-04', '2027-06-30']);
  assert.deepEqual(page.errors, []);
  await close();
});

test('nuevo producto desde CSV: plantilla, revisión con errores por línea, IDs renombrados y alta', async () => {
  const { page, close } = await openApp();
  await page.evaluate(() => { goHome(); openNewNode(''); document.querySelector('#node-modal details').open = true; });
  const tpl = await page.evaluate(() => nnTemplate());
  assert.match(tpl.split('\n')[0], /;Weight;Description$/);
  // con errores: línea 3 apunta a un padre inexistente dentro del CSV pegado
  await page.fill('#nn-csv', tpl.replace('NUEVO-1-1;NUEVO-1;', 'NUEVO-1-1;NUEVO-1;').replace('NUEVO-1-1-T2;NUEVO-1-1;Task;Pruebas;;;;0', 'NUEVO-1-1-T2;NUEVO-1-1;Task;Pruebas;;;;cinco'));
  await page.click('#node-modal button:has-text("REVISAR")');
  assert.match(await page.textContent('#nn-review'), /Línea 5 · Progress «cinco» no es un número/);
  assert.equal(await page.isDisabled('#nn-imp'), true);
  // válido: se añade
  await page.fill('#nn-csv', tpl);
  await page.click('#node-modal button:has-text("REVISAR")');
  assert.match(await page.textContent('#nn-review'), /2 nodo\(s\) y 2 tarea\(s\) listos/);
  await page.click('#nn-imp');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => !!globalNodes['NUEVO-1'] && globalNodes['NUEVO-1-1'].tasks.length === 2 && globalNodes['NUEVO-1'].desc.startsWith('Descripción breve')), true);
  // otra vez la misma plantilla: los ID se renombran y se avisa
  await page.evaluate(() => { openNewNode(''); document.querySelector('#node-modal details').open = true; });
  await page.fill('#nn-csv', tpl);
  await page.click('#node-modal button:has-text("REVISAR")');
  assert.match(await page.textContent('#nn-review'), /NUEVO-1 → NUEVO-1-2/);
  assert.deepEqual(page.errors, []);
  await close();
});

test('importación: avisa de columnas de más y de Progress que se recalcula; Budget ya no se usa', async () => {
  const { page, close } = await openApp();
  const csv = HEAD + '\nP;;Product;P;5;90000;On Track;40;;;;;;;;;;;Con ; dentro;extra\nP-T1;P;Task;T;;1000;;0;;;;;;;;;;;\n';
  const L = await page.evaluate(c => lintCsv(c), csv);
  const w = L.warns.map(x => x.line + ':' + x.msg).join('\n');
  assert.match(w, /^2:Tiene 21 columnas/m);
  assert.doesNotMatch(w, /Budget/);
  assert.match(w, /^2:Progress de «P» \(40\) se recalcula/m);
  assert.deepEqual(L.errors, []);
  await close();
});

test('asistente: la descripción de cada nodo llega al dashboard creado', async () => {
  const { page, close } = await openApp();
  const r = await page.evaluate(() => {
    openWizard('create'); wizSet('title', 'Con descripciones'); wizGo(3); wizAddNode('');
    const n = DB.wizard.nodes[0]; wizNode(n.id, 'name', 'Producto D'); wizNode(DB.wizard.nodes[0].id, 'desc', 'Descripción; del producto');
    return lintCsv(wizCsv()).errors.length === 0 && wizCsv().split('\n')[1].split(';')[18];
  });
  assert.equal(r, 'Descripción, del producto');
  await close();
});
