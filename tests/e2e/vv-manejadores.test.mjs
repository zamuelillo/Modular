// V&V publica en window solo lo que usan sus manejadores en línea (globales.js). Se recorren sus vistas y fichas y se
// comprueba que todo nombre que usa un manejador presente en la página existe (si faltara, el botón fallaría al pulsarlo).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('V&V: todos los manejadores en línea de sus vistas encuentran sus funciones en window', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await page.modulo(2, 8000);
  const faltan = new Set(); let total = 0;
  const revisar = async () => {
    const r = await page.evaluate(() => {
      const KW = new Set('if else return true false null undefined this event new typeof void var let const function in of instanceof delete do while for window document Math JSON Number String Object Array Date parseInt parseFloat isNaN confirm alert setTimeout console location localStorage Boolean Set Map Promise encodeURIComponent'.split(' '));
      const out = []; let n = 0;
      document.querySelectorAll('*').forEach(el => { for (const a of el.attributes) {
        if (!/^on/.test(a.name)) continue; n++;
        const code = a.value.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, '""');
        // Variables propias del manejador: const/let/var y parámetros de funciones flecha
        const locales = new Set([...code.matchAll(/\b(?:const|let|var)\s+([\w$]+)/g), ...code.matchAll(/([\w$]+)\s*=>/g)].map(m => m[1]));
        for (const m of code.matchAll(/\(([^()]*)\)\s*=>/g)) m[1].split(',').forEach(p => locales.add(p.trim()));
        for (const m of code.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$])(?!\s*:(?!:))/g)) { const k = m[1]; if (!KW.has(k) && !locales.has(k) && typeof window[k] === 'undefined' && !(k in el)) out.push(`${k} (${a.value.slice(0, 60)})`); }
      } });
      return { n, out };
    });
    total += r.n; r.out.forEach(x => faltan.add(x));
  };
  await revisar();
  const grupos = await page.$$eval('nav button, .tabs button', bs => bs.map(b => b.textContent.trim()).filter(Boolean));
  for (const g of grupos) {
    await page.locator('nav button, .tabs button', { hasText: g }).first().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(700); await revisar();
  }
  for (const [k, id] of [['test', 'I-01'], ['test', 'SYS-04'], ['req', null], ['nc', null]]) {
    await page.evaluate(([k, id]) => { closeDrawer(); const x = id || (k === 'req' ? S.requisitos[0]?.id : S.ncs?.[0]?.id); if (x) select(k, x); }, [k, id]); await page.waitForTimeout(800); await revisar();
  }
  assert.ok(total > 300, `pocos manejadores revisados (${total})`);
  assert.deepEqual([...faltan], []);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
