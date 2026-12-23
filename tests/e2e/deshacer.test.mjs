// Deshacer y rehacer (↶ ↷ de la cabecera común y Ctrl+Z / Ctrl+Y) en cada módulo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const esperar = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 15000 });

// ---------------------------------------------------------------- Costes
async function abrirCostes(page) {
  await page.modulo('P', 4000); await page.waitForTimeout(2500);
  await page.ir('modulos/costes/index.html');
  await page.waitForSelector('#tabs, #frase-card, #sin-edt', { timeout: 20000 });
  if (await page.locator('[data-vista="presupuesto"]').count() && !(await page.locator('#edt').count())) { await page.click('[data-vista="presupuesto"]'); await page.waitForSelector('#edt'); }
}
const euros = t => Number(t.replace(/[^\d,-]/g, '').replace(',', '.'));
const bac = async page => euros(await page.locator('tr.nodo[data-nodo="AERO-FUS"]').first().locator('td.num').innerText());
async function lineaNueva(page) {
  await page.locator('tr.act[data-act="AERO-FUS-T3"] [data-abrir]').click();
  await page.locator('[data-nueva="horas"]').click();
  const f = page.locator('#lineas tr[data-linea]').last();
  await f.locator('[data-c="tarifa"]').selectOption('ING-JR'); await f.locator('[data-c="horas"]').fill('10'); await f.locator('[data-c="horas"]').dispatchEvent('change');
  await page.locator('[data-guardar-lineas]').click(); await page.waitForSelector('#ventana', { state: 'detached' });
}

test('Costes: deshacer y rehacer un presupuesto, con botones y con Ctrl+Z / Ctrl+Y', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  assert.equal(await page.isDisabled('#vx-deshacer'), true); assert.equal(await page.isDisabled('#vx-rehacer'), true);
  const antes = await bac(page);
  await lineaNueva(page);
  assert.equal(await bac(page), antes + 420);
  assert.match(await page.getAttribute('#vx-deshacer', 'title'), /Deshacer: Presupuesto guardado/);
  await page.click('#vx-deshacer');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes);
  assert.equal(await page.isDisabled('#vx-rehacer'), false);
  await page.click('#vx-rehacer');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes + 420);
  await page.locator('body').click({ position: { x: 5, y: 5 } }); await page.keyboard.press('Control+z');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes);
  await page.keyboard.press('Control+y');
  await esperar(page, n => [...document.querySelectorAll('tr.nodo[data-nodo="AERO-FUS"] td.num')][0]?.innerText.replace(/[^\d,-]/g, '').replace(',', '.') == n, antes + 420);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Costes: si otra persona cambia lo mismo después, no se deshace y se avisa', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirCostes(page);
  await lineaNueva(page);
  const tras = await bac(page);
  await page.evaluate(async () => { const C = await import('/modulos/costes/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    await C.guardar(io, await PR.carpetaProyecto(io), { cuenta: 'otra', equipo: 'X' }, d => { d.partidas['AERO-FUS-T3'] = [...d.partidas['AERO-FUS-T3'], { ...d.partidas['AERO-FUS-T3'].at(-1) }]; }); });
  await page.click('#vx-deshacer');
  await esperar(page, () => /No se puede deshacer: esos datos han cambiado después/.test(document.querySelector('#toast')?.textContent || ''));
  assert.notEqual(await bac(page), tras - 420, 'no se ha deshecho');
  assert.equal(await page.isDisabled('#vx-deshacer'), true, 'el paso se descarta');
  await page.cerrar();
});

// ---------------------------------------------------------------- Calificación
test('Calificación: deshacer y rehacer mover un elemento; con cambio posterior de otro, no', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C', 7000);
  await page.evaluate(() => { S.view = 'producto'; render(); }); await page.waitForTimeout(400);
  const { id, destino, origen } = await page.evaluate(() => { const p = prog(), n = p.nodos.find(x => x.tipo === 'subsistema' && hijos(p, x.id).length === 0) || p.nodos.find(x => x.tipo === 'equipo');
    const d = p.nodos.find(x => x.tipo === 'rama' && x.id !== n.parentId && !descendientes(p, n.id).includes(x.id)); return { id: n.id, destino: d.id, origen: n.parentId }; });
  const enDisco = () => page.evaluate(async i => JSON.parse((await Store.io.leer(Store.dir + '/programas/' + prog().id + '.json')).texto).nodos.find(n => n.id === i).parentId, id);
  await page.locator(`.tree-row[data-nodo="${id}"]`).dragTo(page.locator(`.tree-row[data-nodo="${destino}"]`)); await page.waitForTimeout(800);
  assert.equal(await enDisco(), destino);
  await page.waitForSelector('#vx-deshacer:not([disabled])');
  await page.click('#vx-deshacer'); await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(i => nodo(prog(), i).parentId, id), origen); assert.equal(await enDisco(), origen);
  await page.click('#vx-rehacer'); await page.waitForTimeout(1200);
  assert.equal(await enDisco(), destino);
  // Otra persona cambia el programa: no se deshace
  await page.evaluate(async () => { const r = Store.dir + '/programas/' + prog().id + '.json', p = JSON.parse((await Store.io.leer(r)).texto); p.nombre += ' (otro)'; p.modificadoPor = 'Otra persona'; await Store.io.escribir(r, JSON.stringify(p)); });
  await page.click('#vx-deshacer'); await page.waitForTimeout(1200);
  assert.match(await page.evaluate(() => document.body.innerText), /No se puede deshacer: esos datos han cambiado después \(Otra persona\)/);
  assert.equal(await enDisco(), destino);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

// ---------------------------------------------------------------- Requisitos
test('Requisitos: deshacer y rehacer la edición de un requisito; una decisión vacía la pila', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo('R', 5000);
  const leer = uid => page.evaluate(async u => { const PR = await import('/motor/proyecto.js'), RQ = await import('/modulos/requisitos/js/publico.js'), io = await PR.abrirIo(PR.identidadDemo());
    return (await RQ.leerOficial(io, PR.CARPETA_DEMO)).requisitos[u].titulo; }, uid);
  const r = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), RQ = await import('/modulos/requisitos/js/publico.js'), io = await PR.abrirIo(PR.identidadDemo());
    const d = await RQ.leerOficial(io, PR.CARPETA_DEMO), x = Object.values(d.requisitos).find(r => !r.doors && r.estado === 'En progreso' && document.querySelector(`#arbol .node[data-sel="${r.uid}"]`)); return x && x.uid; });
  assert.ok(r, 'hay un requisito En progreso en el árbol');
  await page.click(`#arbol .node[data-sel="${r}"]`); await page.waitForTimeout(500);
  const titulo = await page.inputValue('[data-c=titulo]');
  await page.fill('[data-c=titulo]', titulo + ' (cambiado)'); await page.click('#guardar'); await page.waitForTimeout(3000);
  assert.equal(await leer(r), titulo + ' (cambiado)');
  await page.click('#vx-deshacer'); await page.waitForTimeout(3000);
  assert.equal(await leer(r), titulo);
  await page.click('#vx-rehacer'); await page.waitForTimeout(3000);
  assert.equal(await leer(r), titulo + ' (cambiado)');
  await page.waitForSelector('[data-dec]:not([disabled])'); await page.click('[data-dec]:not([disabled])'); await page.click('#ok'); await page.waitForTimeout(800);
  assert.equal(await page.isDisabled('#vx-deshacer'), true, 'una decisión vacía la pila');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

// ---------------------------------------------------------------- V&V
const vv = (page, cuerpo, a) => page.evaluate(`(async () => { const V = await import('/modulos/vv/js/vv.js'); const a = ${JSON.stringify(a ?? null)}; ${cuerpo} })()`);
async function abrirVV(page) {
  await page.modulo('V', 8000);
  await page.waitForFunction(() => window.S && S.vinculo && S.ensayos?.length && S.requisitos?.length, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
}
const nombreEnsayo = page => vv(page, `return V.S.ensayos[0].nombre`);

test('V&V: deshacer y rehacer el cambio de una actividad; si otra persona la cambia después, se avisa', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await abrirVV(page);
  const antes = await nombreEnsayo(page);
  await vv(page, `V.S.ensayos[0].nombre = 'Nombre cambiado'; V.persist();`);
  await esperar(page, () => !document.querySelector('#vx-deshacer').disabled);
  assert.match(await page.getAttribute('#vx-deshacer', 'title'), /Deshacer: .+/);
  await page.click('#vx-deshacer');
  await esperar(page, n => window.S.ensayos[0].nombre === n, antes);
  assert.equal(await page.isDisabled('#vx-rehacer'), false);
  await page.click('#vx-rehacer');
  await esperar(page, () => window.S.ensayos[0].nombre === 'Nombre cambiado');
  // Lo cambia otra persona (llega por la carpeta y se aplica sobre S): el paso ya no se deshace
  await vv(page, `V.S.ensayos[0].nombre = 'De otra persona';`);
  await page.click('#vx-deshacer');
  await esperar(page, () => /No se puede deshacer: esos datos han cambiado después/.test(document.querySelector('#toast')?.textContent || ''));
  assert.equal(await nombreEnsayo(page), 'De otra persona');
  assert.equal(await page.isDisabled('#vx-deshacer'), true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

// ---------------------------------------------------------------- Roadmap
const docRoadmap = page => page.evaluate(async () => { const P = await import('/modulos/roadmap/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()); return P.leer(io, PR.CARPETA_DEMO); });
const nombreFamilia = async page => (await docRoadmap(page))?.escenario?.familias?.[0]?.nombre;

test('Roadmap: deshacer y rehacer un cambio del escenario guardado', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('O', 6000);
  await page.waitForFunction(() => window.SINERMAP?.S?.data?.familias?.length, null, { timeout: 20000 });
  const antes = await page.evaluate(() => window.SINERMAP.S.data.familias[0].nombre);
  await page.evaluate(() => { const S = window.SINERMAP.S; S.data.familias[0].nombre = 'Familia cambiada'; S.commit(); });
  await esperar(page, () => !document.querySelector('#vx-deshacer').disabled);
  assert.equal(await nombreFamilia(page), 'Familia cambiada');
  await page.click('#vx-deshacer');
  await esperar(page, n => window.SINERMAP.S.data.familias[0].nombre === n, antes);
  await page.waitForTimeout(1500);
  assert.equal(await nombreFamilia(page), antes, 'se guarda lo deshecho');
  await page.click('#vx-rehacer');
  await esperar(page, () => window.SINERMAP.S.data.familias[0].nombre === 'Familia cambiada');
  await page.waitForTimeout(1500);
  assert.equal(await nombreFamilia(page), 'Familia cambiada');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

// ---------------------------------------------------------------- Planificación
test('Planificación: deshacer y rehacer un cambio de la PBS (desactivar un producto)', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  await page.waitForSelector('#vx-deshacer', { timeout: 20000 });
  const activo = () => page.evaluate(() => !/;no\s*$/m.test(document.getElementById('csv-input').value));
  assert.equal(await activo(), true);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  await page.locator('#home-container > * >> text=PROD-TAC').first().locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]').locator('input[type=checkbox]').uncheck();
  await page.waitForTimeout(400);
  assert.equal(await activo(), false);
  await esperar(page, () => !document.querySelector('#vx-deshacer').disabled);
  assert.match(await page.getAttribute('#vx-deshacer', 'title'), /Deshacer: .*PROD-TAC/);
  await page.click('#vx-deshacer');
  await esperar(page, () => !/;no\s*$/m.test(document.getElementById('csv-input').value));
  assert.equal(await page.evaluate(() => !globalNodes['PROD-TAC'].inactive), true);
  await page.click('#vx-rehacer');
  await esperar(page, () => /;no\s*$/m.test(document.getElementById('csv-input').value));
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
