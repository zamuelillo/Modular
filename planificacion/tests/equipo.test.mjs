// Equipo: cambiar el nombre de una persona actualiza todas sus asignaciones
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, fx, closeBrowser } from './helpers.mjs';
after(closeBrowser);
async function setup(page) {
  await loadCsv(page, fx('mini.csv'));
  await page.evaluate(() => {
    team = [{ name: 'Ana', role: 'Ing. Sistemas' }, { name: 'Luis', role: 'Ing. Pruebas' }]; teamSave();
    const it = nodeItems('C2').find(i => i.id === 'C2-T1'); it.res = ['Luis']; it.alloc = { Luis: 60 };
    nodeItems('C2').push({ id: 'D1', nodeId: 'C2', name: 'Hecha', type: 'task', start: '2027-06-01', dur: 5, pred: [], res: [], pr: 100, w: 1, by: 'Luis' });
    dbSave();
  });
}
const refs = (page, nm) => page.evaluate(nm => {
  const csv = document.getElementById('csv-input').value, items = Object.values(cur().nodePlans).flat();
  return { csv: csv.split(/[;|\n]/).filter(x => x === nm).length, owners: Object.values(globalNodes).filter(n => n.owner === nm).length, teams: Object.values(globalNodes).filter(n => n.team.includes(nm)).length,
    tasks: Object.values(globalNodes).flatMap(n => n.tasks).filter(t => t.o === nm).length, res: items.filter(i => (i.res || []).includes(nm)).length, alloc: items.filter(i => i.alloc && nm in i.alloc).length, by: items.filter(i => i.by === nm).length };
}, nm);

test('renombrar desde la lista del equipo actualiza nodos, tareas, CSV y planificación', async () => {
  const { page, close } = await openApp();
  await setup(page);
  const before = await refs(page, 'Luis');
  assert.ok(before.owners && before.tasks && before.res && before.alloc && before.by, 'el caso de prueba tiene referencias de todo tipo');
  await page.evaluate(() => { openConfig(); showTab('team'); });
  const inp = page.locator('#team-body input[aria-label="Nombre"]').nth(1);
  await inp.fill('Luis Pérez'); await inp.press('Enter'); await inp.blur();
  await page.waitForTimeout(200);
  const old = await refs(page, 'Luis'), nw = await refs(page, 'Luis Pérez');
  assert.deepEqual(old, { csv: 0, owners: 0, teams: 0, tasks: 0, res: 0, alloc: 0, by: 0 });
  assert.deepEqual(nw, before);
  assert.equal(await page.evaluate(() => team.map(m => m.name).join(',')), 'Ana,Luis Pérez');
  // persiste tras recargar
  await page.reload(); await page.waitForFunction(() => typeof globalNodes !== 'undefined' && globalNodes.C2);
  assert.equal(await page.evaluate(() => globalNodes.C2.tasks[0].o), 'Luis Pérez');
  assert.deepEqual(page.errors, []);
  await close();
});

test('no permite un nombre vacío ni repetido', async () => {
  const { page, close } = await openApp();
  await setup(page);
  const r = await page.evaluate(() => { renameMember(1, '  '); const a = team[1].name; renameMember(1, 'Ana'); return [a, team[1].name, globalNodes.C2.owner]; });
  assert.deepEqual(r, ['Luis', 'Luis', 'Luis']);
  await close();
});

test('CSV de equipo en modo sustituir: un nombre cambiado en la misma posición se trata como cambio de nombre', async () => {
  const { page, close } = await openApp();
  await setup(page);
  await page.evaluate(() => { openConfig(); showTab('team'); document.getElementById('team-csv').value = 'Name;Role\nAna;Ing. Sistemas\nLuis Pérez;Ing. Pruebas'; applyTeamCsv('replace'); });
  assert.match(await page.textContent('#cf-msg'), /«Luis» → «Luis Pérez»/);
  await page.click('#confirm-modal button:has-text("ACEPTAR")');
  await page.waitForTimeout(200);
  assert.deepEqual(await refs(page, 'Luis'), { csv: 0, owners: 0, teams: 0, tasks: 0, res: 0, alloc: 0, by: 0 });
  assert.equal(await page.evaluate(() => globalNodes.C2.tasks[0].o), 'Luis Pérez');
  assert.deepEqual(page.errors, []);
  await close();
});
