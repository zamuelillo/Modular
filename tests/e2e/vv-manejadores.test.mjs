// El HTML de V&V no lleva manejadores en línea: sus acciones van en data-accion, data-cambio, data-plegar, data-intro y
// data-tecla, y las ejecuta el delegador del motor con las funciones de V&V. Se recorren sus vistas y fichas y se comprueba
// que no queda ningún atributo on… y que toda acción presente se puede analizar y encuentra sus funciones (si faltara una,
// el botón fallaría al pulsarlo). También que un clic, un cambio y un plegado delegados hacen lo que deben.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('V&V: sin manejadores en línea; todas las acciones delegadas de sus vistas encuentran sus funciones', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await page.modulo('V', 8000);
  const faltan = new Set(), enLinea = new Set(); let total = 0;
  const revisar = async () => {
    const r = await page.evaluate(async () => {
      const V = await import('/modulos/vv/js/vv.js'), A = await import('/motor/interfaz/acciones.js');
      const ATTRS = ['data-accion', 'data-cambio', 'data-entrada', 'data-plegar', 'data-intro', 'data-tecla'];
      const out = [], linea = []; let n = 0;
      document.querySelectorAll('*').forEach(el => {
        for (const a of el.attributes) if (/^on/.test(a.name)) linea.push(`${el.tagName.toLowerCase()} ${a.name}="${a.value.slice(0, 50)}"`);
        for (const at of ATTRS) {
          const src = el.getAttribute(at); if (src == null) continue; n++;
          try { for (const f of A.funcionesDe(src)) if (typeof V[f] !== 'function') out.push(`${f} (${src.slice(0, 60)})`); }
          catch (e) { out.push(`no se puede analizar: ${src.slice(0, 80)} · ${e.message}`); }
        }
      });
      return { n, out, linea };
    });
    total += r.n; r.out.forEach(x => faltan.add(x)); r.linea.forEach(x => enLinea.add(x));
  };
  await revisar();
  const pestanas = await page.evaluate(async () => { const V = await import('/modulos/vv/js/vv.js'); return V.TAB_GROUPS.flatMap(g => g[2].map(t => t[0])); });
  for (const v of pestanas) { await page.evaluate(async v => { const V = await import('/modulos/vv/js/vv.js'); V.go(v); }, v); await page.waitForTimeout(500); await revisar(); }
  for (const [k, id] of [['test', 'I-01'], ['test', 'SYS-04'], ['req', null], ['nc', null]]) {
    await page.evaluate(([k, id]) => { closeDrawer(); const x = id || (k === 'req' ? S.requisitos[0]?.id : S.ncs?.[0]?.id); if (x) select(k, x); }, [k, id]); await page.waitForTimeout(800); await revisar();
  }
  for (const m of ['proyectos', 'sync', 'vinculo']) {
    await page.evaluate(async m => { const V = await import('/modulos/vv/js/vv.js'); V.closeDrawer(); V.openModal(m); }, m); await page.waitForTimeout(600); await revisar();
    await page.evaluate(async () => { const V = await import('/modulos/vv/js/vv.js'); V.closeModal(); });
  }
  assert.ok(total > 300, `pocas acciones revisadas (${total})`);
  assert.deepEqual([...enLinea], [], 'manejadores en línea');
  assert.deepEqual([...faltan], []);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('V&V: un clic, un cambio, un plegado, Intro y una tecla delegados actúan como antes', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('V', 8000);
  const V = (cuerpo, a) => page.evaluate(`(async () => { const V = await import('/modulos/vv/js/vv.js'); const a = ${JSON.stringify(a ?? null)}; ${cuerpo} })()`);
  // Clic: los grupos de pestañas cambian de vista
  await page.locator('[role=tablist] button', { hasText: /Calidad|NC|No conformidades/ }).first().click();
  await page.waitForTimeout(300);
  assert.notEqual(await V(`return V.UI.tab`), 'vista-v', 'el clic en un grupo cambia de vista');
  // Cambio: la fase del proyecto se guarda desde su campo
  await V(`V.go('proyecto')`); await page.waitForTimeout(300);
  const campo = page.locator('[data-cambio^="proyPon([\'proyecto\',\'fase\']"]');
  await campo.fill('Fase de prueba'); await campo.press('Tab'); await page.waitForTimeout(300);
  assert.equal(await V(`return V.S.proyecto.fase`), 'Fase de prueba');
  // Plegado: abrir una aeronave queda recordado en UI.acOpen
  const det = page.locator('details[data-plegar*="acOpen"]').first();
  if (await det.count()) {
    await det.evaluate(d => { d.open = !d.open; }); await page.waitForTimeout(200);
    const sn = (await det.getAttribute('data-plegar')).match(/'acOpen','([^']*)'/)[1];
    assert.equal(await V(`return V.UI.acOpen[a]`, sn), await det.evaluate(d => d.open));
  }
  // Intro en una fila de la lista de actividades la abre; stopPropagation en un botón interior no abre la fila
  await V(`V.closeDrawer(); V.go('ensayos')`); await page.waitForTimeout(400);
  const fila = page.locator('[data-intro^="select(\'test\'"]').first();
  const tid = (await fila.getAttribute('data-intro')).match(/'test','([^']*)'/)[1];
  await fila.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  assert.deepEqual(await V(`return V.UI.sel`), { kind: 'test', id: tid });
  // Tecla: 1-4 en el estado de un punto de la lista de comprobación (chkTecla) cambia el valor y lo guarda
  await V(`V.closeDrawer(); V.select('test', 'SYS-05')`); await page.waitForTimeout(500);
  const est = page.locator('select[data-tecla="chkTecla(event,this)"]:not([disabled])').first();
  if (await est.count()) { await est.focus(); await page.keyboard.press('3'); await page.waitForTimeout(300); assert.equal(await est.inputValue(), 'ko'); }
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
