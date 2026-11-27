// Tema claro / oscuro: preferencia del sistema, botón, recuerdo y contraste de los textos
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, closeBrowser } from './helpers.mjs';
import { CONTRAST_FN } from '../tools/contrast.mjs';
after(closeBrowser);
const theme = page => page.evaluate(() => document.documentElement.getAttribute('data-theme'));
const bgLum = page => page.evaluate(() => { const m = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 765; });

test('sin elección guardada sigue la preferencia del sistema', async () => {
  for (const scheme of ['light', 'dark']) {
    const { page, close } = await openApp({ colorScheme: scheme });
    assert.equal(await theme(page), scheme);
    await close();
  }
});

test('el botón ☀/☾ cambia el tema y la elección se recuerda al recargar', async () => {
  const { page, close } = await openApp({ colorScheme: 'dark' });
  assert.equal(await page.textContent('#theme-btn'), '☀');
  const dark = await bgLum(page);
  await page.click('#theme-btn');
  assert.equal(await theme(page), 'light');
  assert.equal(await page.textContent('#theme-btn'), '☾');
  assert.ok(await bgLum(page) > 0.85 && dark < 0.2, 'fondo claro en tema claro y oscuro en oscuro');
  await page.reload(); await page.waitForFunction(() => typeof treeRoots !== 'undefined' && treeRoots.length);
  assert.equal(await theme(page), 'light');
  assert.deepEqual(page.errors, []);
  await close();
});

test('una elección guardada manda sobre la preferencia del sistema', async () => {
  const { page, close } = await openApp({ colorScheme: 'light' });
  await page.click('#theme-btn'); // pasa a oscuro y lo guarda
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload(); await page.waitForFunction(() => typeof treeRoots !== 'undefined' && treeRoots.length);
  assert.equal(await theme(page), 'dark');
  await close();
});

test('en claro, los botones de color mantienen el texto blanco y los títulos pasan a oscuro', async () => {
  const { page, close } = await openApp({ colorScheme: 'light' });
  await page.evaluate(() => { goNode('AERO-CTL'); toggleMode(); });
  await page.waitForTimeout(500); // transición de color del botón
  const r = await page.evaluate(() => {
    const btn = document.querySelector('#mode-btn'), h = [...document.querySelectorAll('.text-white')].find(e => !/bg-/.test(e.className) && e.offsetParent);
    const L = e => { const m = getComputedStyle(e).color.match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 765; };
    return { btn: L(btn), title: h ? L(h) : null };
  });
  assert.ok(r.btn > 0.9, 'texto del botón activo en blanco');
  assert.ok(r.title !== null && r.title < 0.3, 'títulos oscuros sobre fondo claro');
  await close();
});

for (const t of ['dark', 'light']) {
  test(`contraste suficiente en todas las pantallas principales (${t})`, async () => {
    const { page, close } = await openApp({ colorScheme: t });
    const views = [() => goHome(), () => goNode('AERO-CTL'), () => { goNode('AERO-CTL'); toggleMode(); }, () => { if (editMode) toggleMode(); openPlan(); }, () => openHires(), () => openSub(), () => openConfig()];
    const bad = [];
    for (const f of views) { await page.evaluate(f); await page.waitForTimeout(400); bad.push(...(await page.evaluate(CONTRAST_FN)).bad); }
    assert.deepEqual(bad, [], 'textos con contraste < 2,2:1');
    assert.deepEqual(page.errors, []);
    await close();
  });
}
