// Comprueba el contraste de los textos visibles en ambos temas (pantallas principales)
import { openApp, closeBrowser } from '../tests/helpers.mjs';
export const CONTRAST_FN = () => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const toRgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; }; // normaliza oklab/color-mix
  const lum = c => { const m = toRgb(c).match(/[\d.]+/g).map(Number); const [r, g, b] = m.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const alpha = c => { const m = c.match(/[\d.]+/g); return m.length > 3 ? +m[3] : 1; };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (alpha(c) > 0.5) return c; } return getComputedStyle(document.body).backgroundColor; };
  const bad = [];
  let n = 0;
  document.querySelectorAll('body *').forEach(el => {
    if (!el.offsetParent || ![...el.childNodes].some(t => t.nodeType === 3 && t.textContent.trim())) return;
    const st = getComputedStyle(el); if (st.visibility === 'hidden' || +st.opacity < .5 || st.textShadow !== 'none') return; // con sombra: etiqueta sobre barra de color
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.bottom < 0 || r.top > innerHeight) return;
    n++;
    const L1 = lum(st.color), L2 = lum(bgOf(el)), cr = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    if (cr < 2.2) bad.push({ t: el.textContent.trim().slice(0, 30), cr: +cr.toFixed(2), c: el.className.toString().slice(0, 60) });
  });
  return { n, bad };
};
if (process.argv[1].endsWith('contrast.mjs')) {
  const views = [['inicio', () => goHome()], ['nodo', () => goNode('AERO-CTL')], ['edicion', () => { goNode('AERO-CTL'); toggleMode(); }], ['gantt', () => { if (editMode) toggleMode(); openPlan(); }], ['config', () => openConfig()]];
  for (const theme of ['dark', 'light']) {
    const { page, close } = await openApp();
    await page.evaluate(t => applyTheme(t), theme);
    for (const [v, f] of views) { await page.evaluate(f); await page.waitForTimeout(200); const r = await page.evaluate(CONTRAST_FN); console.log(theme, v, r.n, 'bajos:', r.bad.length, JSON.stringify(r.bad.slice(0, 6))); }
    await close();
  }
  await closeBrowser();
}
