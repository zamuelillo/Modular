// Manual integrado: contenido, enlaces, búsqueda y ayuda contextual
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, closeBrowser } from './helpers.mjs';
after(closeBrowser);

test('el manual incluye todas las secciones y sus enlaces internos apuntan a secciones que existen', async () => {
  const { page, close } = await openApp();
  const r = await page.evaluate(() => {
    const ids = new Set(MANUAL.flatMap(s => [s.id, ...s.subs]));
    const links = MANUAL.flatMap(s => [...s.html.matchAll(/openManual\('([\w-]+)'\)/g)].map(m => m[1]));
    return { secs: MANUAL.map(s => s.id), broken: links.filter(l => !ids.has(l)), nLinks: links.length };
  });
  for (const id of ['introduccion', 'primeros-pasos', 'inicio', 'nodo', 'alta', 'planificacion', 'contrataciones', 'subcontratacion', 'informes', 'validacion', 'asistente', 'csv', 'datos', 'tema', 'limitaciones'])
    assert.ok(r.secs.includes(id), 'falta la sección ' + id);
  assert.ok(r.nLinks > 3); assert.deepEqual(r.broken, []);
  await close();
});

test('los botones «?» de la app apuntan a secciones del manual', async () => {
  const { page, close } = await openApp();
  const r = await page.evaluate(() => {
    const ids = new Set(MANUAL.flatMap(s => [s.id, ...s.subs])), used = new Set();
    const src = [...document.scripts].map(s => s.textContent).join('\n') + document.body.innerHTML;
    for (const m of src.matchAll(/(?:helpBtn|openManual)\(\\?'([\w-]+)\\?'/g)) used.add(m[1]);
    return [...used].filter(u => !ids.has(u) && u !== '$1');
  });
  assert.deepEqual(r, []);
  await close();
});

test('el formato CSV del manual documenta las 20 columnas', async () => {
  const { page, close } = await openApp();
  const t = await page.evaluate(() => MANUAL.find(s => s.id === 'csv').text);
  for (const c of 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description;Predecessors'.split(';')) assert.ok(t.includes(c), 'falta ' + c);
  await close();
});

test('abrir el manual, navegar, buscar, ayuda contextual, F1 y Escape', async () => {
  const { page, close } = await openApp();
  await page.click('#vx-top button:has-text("Manual")');
  assert.match(await page.textContent('#man-body h1'), /Introducción/);
  await page.click('#man-nav button:has-text("Planificación")');
  assert.match(await page.textContent('#man-body h1'), /Planificación/);
  await page.click('#man-body button:has-text("Contrataciones →")');
  assert.match(await page.textContent('#man-body h1'), /Contrataciones/);
  await page.fill('#man-q', 'headhunter');
  assert.match(await page.textContent('#man-body'), /Contrataciones/);
  await page.click('#man-body button:has-text("Contrataciones")');
  assert.match(await page.textContent('#man-body h1'), /Contrataciones/);
  await page.keyboard.press('Escape');
  assert.equal(await page.isHidden('#man-modal'), true);
  // ayuda contextual desde la planificación
  await page.click('button[onclick="openPlan()"]'); await page.waitForTimeout(300);
  await page.click('#plan-container button[aria-label="Ayuda"]');
  assert.match(await page.textContent('#man-body h1'), /Planificación/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('F1');
  assert.equal(await page.isVisible('#man-modal'), true);
  // ancla interna: «Editar» dentro de la ficha de un nodo
  await page.evaluate(() => openManual('edicion'));
  assert.match(await page.textContent('#man-body h1'), /Ficha de un nodo/);
  assert.deepEqual(page.errors, []);
  await close();
});
