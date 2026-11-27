// Capturas de las pantallas principales en ambos temas (revisión visual)
import { openApp, closeBrowser, fx, loadCsv } from '../tests/helpers.mjs';
const out = process.argv[2] || '/tmp/claude-0/shots';
const views = [
  ['inicio', () => goHome()],
  ['nodo', () => goNode('AERO-CTL')],
  ['nodo-edicion', () => { goNode('AERO-CTL'); toggleMode(); }],
  ['gantt', () => { if (editMode) toggleMode(); openPlan(); }],
  ['contrataciones', () => openHires()],
  ['subcontratacion', () => openSub()],
  ['config', () => openConfig()],
  ['datos', () => { closeList && closeList(); document.querySelectorAll('.fixed.inset-0').forEach(e => e.classList.add('hidden')); toggleModal(true); }],
];
for (const theme of ['dark', 'light']) {
  const { page, close } = await openApp();
  await page.evaluate(t => { localStorage.setItem('pbs_theme', t); applyTheme(t); }, theme);
  await page.evaluate(() => { Object.keys(globalNodes).forEach(id => planFromNode(id, false).forEach(i => { if (!nodeItems(id).some(x => x.id === i.id)) nodeItems(id).push(i); })); });
  for (const [n, f] of views) { await page.evaluate(f); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/${theme}-${n}.png` }); }
  if (page.errors.length) console.log(theme, page.errors);
  await close();
}
await closeBrowser();
console.log('ok');
