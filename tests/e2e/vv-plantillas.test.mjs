// V&V: plantillas de checklist con nombre (editar puntos y subpuntos, asignar a una actividad, PDF), criterios
// cualitativos y adjuntos (ficheros y enlaces) en actividades y ejecuciones.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const V = (page, cuerpo, a) => page.evaluate(`(async () => { const V = await import('/modulos/vv/js/vv.js'); const a = ${JSON.stringify(a ?? null)}; ${cuerpo} })()`);

test('V&V: plantilla con nombre editable, asignada a una actividad y copiada en su ejecución; PDF para imprimir', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo(2, 8000);
  await V(page, `V.go('checklists')`); await page.waitForTimeout(400);
  const env = await V(page, `return Object.keys(V.S.plantillas).find(k => V.S.plantillas[k].some(i => (V.subDefault(i) || []).length > 1))`);
  // Duplicar la predeterminada → plantilla con nombre
  await V(page, `V.tplNueva(a, a)`, env); await page.waitForTimeout(300);
  const L = await V(page, `const l = V.S.listas[V.S.listas.length - 1]; return { id: l.id, n: l.items.length }`);
  await page.fill(`#ln-L_${L.id}`, 'SIL · ensayo #02'); await page.locator(`#ln-L_${L.id}`).press('Tab'); await page.waitForTimeout(300);
  assert.equal(await V(page, `return V.S.listas.find(l => l.id === a).nombre`, L.id), 'SIL · ensayo #02');
  // Editar un punto (texto) y quitar un subpunto
  const k = 'L:' + L.id;
  const it = await V(page, `const i = V.itemsDe(a).find(i => (V.subDefault(i) || []).length > 1); return { id: i.id, subs: V.subDefault(i).length }`, k);
  await V(page, `V.tplEditar(a[0], a[1])`, [k, it.id]); await page.waitForTimeout(300);
  await page.fill('#te-txt', 'Punto editado en la plantilla'); await page.click(`[data-accion^="tplGuardarPunto("]`); await page.waitForTimeout(300);
  await page.click(`[data-accion="tplQuitarSub('${k}','${it.id}',0)"]`); await page.waitForTimeout(300);
  const tras = await V(page, `const i = V.itemsDe(a[0]).find(i => i.id === a[1]); return { t: i.texto, subs: V.subDefault(i).length }`, [k, it.id]);
  assert.deepEqual(tras, { t: 'Punto editado en la plantilla', subs: it.subs - 1 });
  // La predeterminada no cambia
  assert.notEqual(await V(page, `return V.S.plantillas[a[0]].find(i => i.id === a[1]).texto`, [env, it.id]), 'Punto editado en la plantilla');
  // PDF para imprimir
  const dl = page.waitForEvent('download', { timeout: 15000 });
  await V(page, `await V.tplPdf(a)`, k);
  assert.match((await dl).suggestedFilename(), /^Checklist-.*\.pdf$/);
  // Asignarla a una actividad del entorno y registrar una ejecución: copia esa plantilla
  const tid = await V(page, `return V.S.ensayos.find(t => t.entorno === a && V.tipoOf(t) === 'ensayo').id`, env);
  await V(page, `V.openTestEditor(a)`, tid); await page.waitForTimeout(400);
  await page.selectOption('#ft-lista', L.id); await page.waitForTimeout(100);
  await V(page, `V.saveTest()`); await page.waitForTimeout(400);
  assert.equal(await V(page, `return V.S.ensayos.find(t => t.id === a).lista`, tid), L.id);
  const ck = await V(page, `return V.newChecklist(a[0], 'pend', a[1]).map(i => i.texto)`, [env, L.id]);
  assert.ok(ck.includes('Punto editado en la plantilla'));
  // Eliminar la plantilla: la actividad vuelve a la predeterminada
  await page.evaluate(() => { window.__autoConfirm = true; });
  await V(page, `await V.tplBorrarLista(a)`, L.id); await page.waitForTimeout(300);
  assert.equal(await V(page, `return V.S.ensayos.find(t => t.id === a).lista ?? null`, tid), null);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('V&V: criterio cualitativo (cumple / no cumple) y adjuntos de actividad y ejecución', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo(2, 8000);
  const tid = await V(page, `return V.S.ensayos.find(t => V.tipoOf(t) === 'ensayo' && V.execsOf(t.id).length).id`);
  // Criterio cualitativo: el editor lo guarda sin umbrales y la evaluación sigue cumple / con observaciones / no cumple
  await V(page, `V.openTestEditor(a); V.fcritAdd(); const i = V.UI.form.criterios.length - 1; V.fcritTipo(i, 'cual'); V.fcrit(i, 'nombre', 'El paracaídas se despliega correctamente')`, tid);
  await page.waitForTimeout(300);
  if (await page.locator('#ft-mo').count()) await page.fill('#ft-mo', 'Criterio de despliegue');
  await V(page, `V.saveTest()`); await page.waitForTimeout(400);
  const c = await V(page, `const t = V.S.ensayos.find(t => t.id === a); return t.criterios[t.criterios.length - 1]`, tid);
  assert.deepEqual(c, { id: c.id, tipo: 'cual', nombre: 'El paracaídas se despliega correctamente' });
  assert.deepEqual(await V(page, `return ['cumple', 'obs', 'no', ''].map(v => V.evalCrit(a, v))`, c), ['OK', 'DESV', 'FALLO', null]);
  assert.equal(await V(page, `return V.umbral(a, 'obj') + '|' + V.medidoTxt(a, 'obs')`, c), 'Cumple|Con observaciones');
  // Adjuntos: un enlace en la actividad y un fichero en la ejecución (demostración: carpeta simulada)
  await V(page, `V.select('test', a)`, tid); await page.waitForTimeout(500);
  await page.locator('.adjuntos').first().locator('[data-accion^="uiPon(\'adjEnlace\'"]').click(); await page.waitForTimeout(200);
  await page.fill('#adj-url', 'https://ejemplo.org/video-vuelo.mp4'); await page.fill('#adj-nom', 'Vídeo del vuelo');
  await page.click('[data-accion^="adjGuardarEnlace("]'); await page.waitForTimeout(300);
  assert.deepEqual(await V(page, `return V.S.ensayos.find(t => t.id === a).adjuntos.map(x => [x.tipo, x.nombre, x.url])`, tid), [['enlace', 'Vídeo del vuelo', 'https://ejemplo.org/video-vuelo.mp4']]);
  const eid = await V(page, `const ex = V.execsOf(a); return ex[ex.length - 1].id`, tid);
  const bloq = await page.locator(`.adjuntos[data-adj="ej:${eid}"] [data-accion^="adjFicheros("]`).count();
  if (bloq) {
    const fc = page.waitForEvent('filechooser');
    await page.locator(`.adjuntos[data-adj="ej:${eid}"] [data-accion^="adjFicheros("]`).click();
    await (await fc).setFiles({ name: 'telemetria.log', mimeType: 'text/plain', buffer: Buffer.from('t=0 alt=0\nt=1 alt=12\n') });
    await page.waitForTimeout(800);
    const a = await V(page, `return V.S.ejecuciones.find(e => e.id === a).adjuntos[0]`, eid);
    assert.equal(a.nombre, 'telemetria.log'); assert.equal(a.bytes, 21); assert.match(a.sha256, /^[0-9a-f]{64}$/); assert.match(a.ruta, /^vv\/adjuntos\/ejecuciones\//);
    const dl = page.waitForEvent('download', { timeout: 10000 });
    await page.click(`.adjuntos[data-adj="ej:${eid}"] [data-accion^="adjAbrir("]`);
    assert.equal((await dl).suggestedFilename(), 'telemetria.log');
  }
  await page.evaluate(() => { window.__autoConfirm = true; });
  await V(page, `await V.adjQuitar('act', a, 0)`, tid); await page.waitForTimeout(200);
  assert.equal(await V(page, `return V.S.ensayos.find(t => t.id === a).adjuntos.length`, tid), 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
