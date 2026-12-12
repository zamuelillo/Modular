// Tema claro / oscuro: sigue al sistema (como el resto de Vértice) y contraste de los textos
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

test('el tema sigue al sistema aunque quede una elección antigua guardada (pbs_theme)', async () => {
  const { page, close } = await openApp({ colorScheme: 'dark' });
  await page.evaluate(() => localStorage.setItem('pbs_theme', 'light'));
  await page.reload(); await page.waitForFunction(() => typeof treeRoots !== 'undefined' && treeRoots.length);
  assert.equal(await theme(page), 'dark');
  assert.ok(await bgLum(page) < 0.2, 'fondo oscuro');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light');
  assert.ok(await bgLum(page) > 0.85, 'fondo claro al cambiar el sistema');
  assert.equal(await page.locator('#theme-btn').count(), 0, 'sin botón de tema propio');
  assert.deepEqual(page.errors, []);
  await close();
});

test('en claro, el botón ✎ Editar activo se lee bien y los títulos pasan a oscuro', async () => {
  const { page, close } = await openApp({ colorScheme: 'light' });
  await page.evaluate(() => { goNode('AERO-CTL'); toggleMode(); });
  await page.waitForTimeout(500); // transición de color del botón
  const r = await page.evaluate(() => {
    const rgb = c => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number), lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const btn = document.querySelector('#mode-btn'), cs = getComputedStyle(btn), a = lum(rgb(cs.color)), b = lum(rgb(cs.backgroundColor));
    const h = [...document.querySelectorAll('.text-white')].find(e => !/bg-/.test(e.className) && e.offsetParent);
    const L = e => { const m = getComputedStyle(e).color.match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 765; };
    return { cr: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), title: h ? L(h) : null };
  });
  assert.ok(r.cr >= 4.5, 'contraste del botón activo ' + r.cr.toFixed(2));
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
